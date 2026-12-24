import * as THREE from 'three';
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';

// ---- people: light that passes through skin, and light that catches their edges ----

/** The two lights behind whoever is on screen. Directions are fixed to the camera, so the edge never fades. */
const RIMS = { rimL: { value: new THREE.Color() }, rimR: { value: new THREE.Color() } };
export function setRims(left: THREE.ColorRepresentation, right: THREE.ColorRepresentation, power: number): void {
  RIMS.rimL.value.set(left).multiplyScalar(power);
  RIMS.rimR.value.set(right).multiplyScalar(power);
}

const chunk = THREE.ShaderChunk as Record<string, string>;
const swap = (text: string, from: string, to: string): string => { if (!text.includes(from)) throw new Error(`Shader has no "${from}"`); return text.replaceAll(from, to); };
/** The stock light loop, with scattered light added for every lamp. */
const LIGHTS = ((): string => {
  let t = chunk['lights_fragment_begin']!;
  for (const kind of ['Point', 'Spot', 'Directional']) { const l = kind.toLowerCase(); t = swap(t, `get${kind}LightInfo( ${l}Light, ${kind === 'Directional' ? '' : 'geometryPosition, '}directLight );`, `get${kind}LightInfo( ${l}Light, ${kind === 'Directional' ? '' : 'geometryPosition, '}directLight ); openLight = directLight.color;`); }
  return swap(t, 'RE_Direct( directLight,', 'reflectedLight.directDiffuse += scattered( directLight, geometryNormal, geometryViewDir ) * BRDF_Lambert( material.diffuseColor ); RE_Direct( directLight,');
})();
const LIVING = `
uniform vec3 rimL, rimR, scatter; vec3 openLight;
vec3 scattered( const in IncidentLight l, const in vec3 n, const in vec3 v ) {
  float d = dot( n, l.direction ); vec3 soft = clamp( ( d + scatter ) / ( 1. + scatter ), 0., 1. ); soft *= soft;
  float thin = pow( 1. - saturate( dot( n, v ) ), 2. ), through = pow( saturate( dot( v, - normalize( l.direction + n * .35 ) ) ), 3. );
  return max( soft - saturate( d ), 0. ) * mix( l.color, openLight, .55 ) + scatter * thin * through * openLight * 1.6;
}`;
const EDGE = `
{ float edge = pow( 1. - saturate( dot( normal, normalize( vViewPosition ) ) ), 2.4 );
  reflectedLight.directSpecular += edge * ( smoothstep( -.05, .75, dot( normal, normalize( vec3( -.86, .3, -.42 ) ) ) ) * rimL + smoothstep( -.05, .75, dot( normal, normalize( vec3( .86, .24, -.42 ) ) ) ) * rimR ); }`;

/** Hair is combed: up close it keeps some of its strands, from further off it is one smooth shape, and the light lies across it in two soft bands, as on a sculpted head in an animated film. */
const COMBED = `
{ vec4 mass = texture2D( map, vMapUv, 5. ); diffuseColor.rgb = mix( mass.rgb / max( mass.a, .35 ), diffuseColor.rgb, .28 ); diffuseColor.a = mix( diffuseColor.a, texture2D( map, vMapUv, 2.6 ).a, .8 ); }`;
const BANDS = `
{ vec3 v = normalize( vViewPosition ), t = normalize( cross( normal, cross( vec3( .12, - 1., .1 ), normal ) ) + normal * .12 ); float a = dot( t, normalize( v + vec3( .35, .85, .4 ) ) ), b = dot( t, normalize( v + vec3( - .5, .5, .2 ) ) );
  reflectedLight.directSpecular += ( pow( sqrt( max( 1. - a * a, 0. ) ), 60. ) * .34 + pow( sqrt( max( 1. - b * b, 0. ) ), 22. ) * .1 ) * ( diffuseColor.rgb * .75 + .12 ) * smoothstep( - .1, .5, dot( normal, v ) ); }`;

/** Lets light through a material (red travels furthest in skin) and gives it a lit edge. */
export function alive(m: THREE.MeshPhysicalMaterial, scatter: [number, number, number], hair = false): void {
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, RIMS, { scatter: { value: new THREE.Vector3(...scatter) } });
    let f = swap(shader.fragmentShader, '#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${LIVING}`);
    f = swap(f, '#include <lights_fragment_begin>', LIGHTS);
    if (hair) f = swap(f, '#include <map_fragment>', `#include <map_fragment>\n${COMBED}`);
    shader.fragmentShader = swap(f, '#include <lights_fragment_end>', `#include <lights_fragment_end>\n${EDGE}${hair ? BANDS : ''}`);
  };
  m.customProgramCacheKey = () => (hair ? 'alive hair' : 'alive');
}

// ---- the air: bounced light, contact shadow and fog with real beams in it ----

export interface Air {
  light: THREE.DirectionalLight | THREE.SpotLight;
  /** Colour of the light in the fog, and of the fog where no light reaches. */
  beam: THREE.Color; shade: THREE.Color;
  density: number; /** Fog thins out by this height. */ height: number; /** How quickly patches drift past, and their size. */ patch: number;
  /** How far bounced light and contact shadows reach, in metres. */
  reach: number; strength: number;
}

const COMMON = `
uniform sampler2D tDepth; uniform mat4 unproject, world; varying vec2 u;
vec3 view( vec2 p ) { vec4 q = unproject * vec4( vec3( p, texture2D( tDepth, p ).r ) * 2. - 1., 1. ); return q.xyz / q.w; }
float dither( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( .06711056, .00583715 ) ) ) ); }`;
const VERTEX = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4( position.xy, 0., 1. ); }';

/** Looks around each point: what blocks the light there, and what colour bounces back off it. */
const BOUNCE = `${COMMON}
uniform sampler2D tDiffuse; uniform float reach, zoom, aspect;
void main() {
  vec3 p = view( u ), n = normalize( cross( dFdx( p ), dFdy( p ) ) ); float r = min( reach * zoom / -p.z, .12 ), turn = dither( gl_FragCoord.xy ) * 6.283, dark = 0.; vec3 lit = vec3( 0. );
  for ( int i = 0; i < 10; i ++ ) {
    float a = float( i ) * 2.4 + turn, k = sqrt( ( float( i ) + .5 ) / 10. ); vec2 at = u + vec2( cos( a ) / aspect, sin( a ) ) * r * k;
    vec3 v = view( at ) - p; float d = length( v ), b = max( dot( n, v ) / max( d, 1e-4 ) - .12, 0. ) * smoothstep( reach * 2., reach * .3, d );
    dark += b; lit += min( texture2D( tDiffuse, at ).rgb, vec3( 2. ) ) * b;
  }
  gl_FragColor = vec4( lit * .1, dark * .1 );
}`;

/** Walks from the camera to the surface, asking the shadow map at each step whether light reaches the fog there. */
const FOG = `${COMMON}
uniform sampler2DShadow shadowMap; uniform sampler2D cookie; uniform mat4 toLight; uniform bool cone; uniform vec3 eye, beam, shade, toward; uniform float density, height, patch_, time;
float hash( vec3 p ) { p = fract( p * .3183099 + .1 ); p *= 17.; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float noise( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3. - 2. * f ); return mix( mix( mix( hash( i ), hash( i + vec3( 1, 0, 0 ) ), f.x ), mix( hash( i + vec3( 0, 1, 0 ) ), hash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( hash( i + vec3( 0, 0, 1 ) ), hash( i + vec3( 1, 0, 1 ) ), f.x ), mix( hash( i + vec3( 0, 1, 1 ) ), hash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
float reaches( vec3 p ) {
  vec4 c = toLight * vec4( p, 1. ); c.xyz /= c.w; if ( any( lessThan( c.xyz, vec3( 0. ) ) ) || any( greaterThan( c.xyz, vec3( 1. ) ) ) ) return cone ? 0. : 1.;
  float s = texture( shadowMap, vec3( c.xy, c.z - .001 ) ); if ( ! cone ) return s; return s * smoothstep( .5, .3, length( c.xy - .5 ) ) * ( .25 + .75 * texture2D( cookie, c.xy ).r );
}
void main() {
  vec3 end = ( world * vec4( view( u ), 1. ) ).xyz, ray = end - eye; float far = length( ray ); ray /= far; far = min( far, 420. );
  float top = height * 3.5, a = 0., b = far; if ( abs( ray.y ) > 1e-4 ) { float s = ( top - eye.y ) / ray.y, g = ( - .5 - eye.y ) / ray.y; a = max( a, min( s, g ) ); b = min( b, max( s, g ) ); }
  float len = max( b - a, 0. ) / 14., t = a + len * dither( gl_FragCoord.xy + 17. ), through = 1.; vec3 sum = vec3( 0. ); float facing = .55 + .9 * pow( max( dot( ray, toward ), 0. ), 4. );
  for ( int i = 0; i < 14; i ++ ) {
    vec3 p = eye + ray * t; float d = density * exp( - max( p.y, 0. ) / height ) * smoothstep( .1, .85, noise( vec3( p.x, p.y * 1.6, p.z ) * patch_ + vec3( time * .09, - time * .02, time * .05 ) ) );
    float k = exp( - d * len ); sum += through * ( 1. - k ) * ( shade + beam * facing * reaches( p ) ); through *= k; t += len;
  }
  gl_FragColor = vec4( sum, through );
}`;

const MIX = `uniform sampler2D tDiffuse, tBounce, tFog; uniform vec2 px; uniform float strength; uniform bool beams; varying vec2 u;
vec4 soft( sampler2D m ) { vec4 s = vec4( 0. ); for ( int x = 0; x < 3; x ++ ) for ( int y = 0; y < 3; y ++ ) s += texture2D( m, u + ( vec2( x, y ) - 1. ) * px * 1.34 ); return s / 9.; }
void main() {
  vec3 c = texture2D( tDiffuse, u ).rgb; gl_FragColor = vec4( c, 1. ); if ( ! beams ) return;
  vec4 b = soft( tBounce ), f = soft( tFog ); float l = dot( c, vec3( .3, .59, .11 ) );
  c = c * ( 1. - min( b.a * strength, .75 ) ) + b.rgb * ( c / ( l + .25 ) ) * strength * .9;
  gl_FragColor = vec4( c * f.a + f.rgb, 1. );
}`;

/** The finished picture, four times smaller and in every size below that. Blurring starts from here, so it is smooth instead of grainy. */
export class SmallPass extends Pass {
  readonly target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  private readonly copy = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 u; void main(){ gl_FragColor=texture2D(tDiffuse,u); }', depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tDiffuse: { value: null } } });
  private readonly quad = new FullScreenQuad(this.copy);
  constructor() { super(); this.needsSwap = false; }
  override setSize(w: number, h: number): void { this.target.setSize(Math.ceil(w / 4), Math.ceil(h / 4)); }
  override render(r: THREE.WebGLRenderer, _: THREE.WebGLRenderTarget, now: THREE.WebGLRenderTarget): void { this.copy.uniforms['tDiffuse']!.value = now.texture; r.setRenderTarget(this.target); this.quad.render(r); }
}

/** Takes the picture, edges smoothed, then adds the air to it. Everything after this only touches a flat picture. */
export class AirPass extends Pass {
  /** What the scene is drawn into. The only target that needs smoothing or depth. */
  readonly shot = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1) });
  scene: THREE.Scene;
  private readonly half = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  private readonly foggy = this.half.clone();
  private readonly quad = new FullScreenQuad();
  private readonly open: THREE.Texture;
  private readonly make = (fragmentShader: string, own: Record<string, unknown>): THREE.ShaderMaterial => new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, uniforms: Object.fromEntries(Object.entries(own).map(([k, value]) => [k, { value }])) });
  private readonly bounce = this.make(BOUNCE, { tDiffuse: null, tDepth: null, unproject: new THREE.Matrix4(), world: new THREE.Matrix4(), reach: 1, zoom: 1, aspect: 1 });
  private readonly fog = this.make(FOG, { tDepth: null, unproject: new THREE.Matrix4(), world: new THREE.Matrix4(), shadowMap: null, cookie: null, toLight: new THREE.Matrix4(), cone: false, eye: new THREE.Vector3(), beam: new THREE.Color(), shade: new THREE.Color(), toward: new THREE.Vector3(), density: 0, height: 1, patch_: 1, time: 0 });
  private readonly mix = this.make(MIX, { tDiffuse: null, tBounce: this.half.texture, tFog: this.foggy.texture, px: new THREE.Vector2(), strength: 1, beams: true });
  air: Air | null = null;
  private time = 0;

  constructor(scene: THREE.Scene, private readonly cam: THREE.PerspectiveCamera) {
    super(); this.scene = scene;
    this.open = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this.open.needsUpdate = true;
  }
  /** `smooth` is how many samples every edge gets. */
  detail(smooth: number, beams: boolean): void { this.shot.samples = smooth; this.shot.dispose(); this.mix.uniforms['beams']!.value = beams; }
  override setSize(w: number, h: number): void { this.shot.setSize(w, h); const x = Math.ceil(w / 2), y = Math.ceil(h / 2); this.half.setSize(x, y); this.foggy.setSize(x, y); (this.mix.uniforms['px']!.value as THREE.Vector2).set(1 / x, 1 / y); }

  override render(r: THREE.WebGLRenderer, write: THREE.WebGLRenderTarget, _read: THREE.WebGLRenderTarget, dt: number): void {
    const air = this.air; if (!air) throw new Error('No air to draw');
    this.time += dt;
    const read = this.shot; r.setRenderTarget(read); r.render(this.scene, this.cam);
    const depth = read.depthTexture, { light } = air, cone = light instanceof THREE.SpotLight, put = (m: THREE.ShaderMaterial, values: Record<string, unknown>) => { for (const [k, v] of Object.entries(values)) m.uniforms[k]!.value = v; };
    const lens = { tDepth: depth, unproject: this.cam.projectionMatrixInverse, world: this.cam.matrixWorld };
    const draw = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => { this.quad.material = m; r.setRenderTarget(to); this.quad.render(r); };
    if (this.mix.uniforms['beams']!.value) {
      put(this.bounce, { ...lens, tDiffuse: read.texture, reach: air.reach, zoom: this.cam.projectionMatrix.elements[5]! / 2, aspect: this.cam.aspect });
      draw(this.bounce, this.half);
      put(this.fog, { ...lens, shadowMap: light.shadow.map!.depthTexture, toLight: light.shadow.matrix, cone, cookie: (cone && light.map) || this.open, beam: air.beam, shade: air.shade, density: air.density, height: air.height, patch_: air.patch, time: this.time, eye: this.cam.getWorldPosition(new THREE.Vector3()), toward: light.position.clone().sub(light.target.position).normalize() });
      draw(this.fog, this.foggy);
    }
    put(this.mix, { tDiffuse: read.texture, strength: air.strength });
    draw(this.mix, this.renderToScreen ? null : write);
  }
}

/** Photographs a room from where the person stands, so the walls, lamps and floor all light them. */
export function roomLight(r: THREE.WebGLRenderer, scene: THREE.Scene, y: number): THREE.WebGLRenderTarget {
  const pm = new THREE.PMREMGenerator(r), light = pm.fromScene(scene, 0.03, 0.05, 40, { size: 128, position: new THREE.Vector3(0, y, 0) });
  pm.dispose();
  return light;
}
