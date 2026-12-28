import * as THREE from 'three';
import { seeded } from './textures';

/** How high the water stands. Land is at 0. */
export const LEVEL = -1.1;

/** One square of water that fits its own neighbours. Red and green lean the surface, blue is a net of light, alpha is froth. */
function water(): THREE.DataTexture {
  const N = 256, rnd = seeded(41), px = new Uint8ClampedArray(N * N * 4);
  const waves = Array.from({ length: 24 }, () => { const a = rnd() * 6.283, k = 2 + rnd() * 9, x = Math.round(Math.cos(a) * k), y = Math.round(Math.sin(a) * k); return { x, y, p: rnd() * 6.283, h: 1 / Math.hypot(x, y) ** 1.15 }; });
  const spots = Array.from({ length: 64 }, (_, i) => [((i % 8) + 0.15 + rnd() * 0.7) / 8, ((i >> 3) + 0.15 + rnd() * 0.7) / 8] as const), grain = [8, 16, 32, 64].map((n) => ({ n, g: Array.from({ length: n * n }, () => rnd()) }));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, i = (y * N + x) * 4; let sx = 0, sy = 0, near = 9, next = 9, froth = 0;
    for (const w of waves) { const s = Math.cos((w.x * u + w.y * v) * 6.283 + w.p) * w.h; sx += w.x * s; sy += w.y * s; }
    for (const [a, b] of spots) { const dx = Math.abs(u - a), dy = Math.abs(v - b), d = Math.hypot(Math.min(dx, 1 - dx), Math.min(dy, 1 - dy)); if (d < near) { next = near; near = d; } else if (d < next) next = d; }
    for (const { n, g } of grain) { const p = u * n, q = v * n, a = Math.floor(p), b = Math.floor(q), s = (p - a) ** 2 * (3 - 2 * (p - a)), t = (q - b) ** 2 * (3 - 2 * (q - b)), at = (k: number, l: number) => g[(l % n) * n + (k % n)]!; froth += ((at(a, b) * (1 - s) + at(a + 1, b) * s) * (1 - t) + (at(a, b + 1) * (1 - s) + at(a + 1, b + 1) * s) * t) * (4 / n); }
    px[i] = 127.5 + sx * 13; px[i + 1] = 127.5 + sy * 13; px[i + 2] = Math.max(0, 1 - (next - near) * 24) * 255; px[i + 3] = (froth / 0.9375) * 255;
  }
  const t = new THREE.DataTexture(new Uint8Array(px.buffer), N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/** Little stars of sunlight that come and go on the water, twice over at two sizes. */
export const GLINT = 'float glint( vec2 p, float t ) { float s = 0.; for ( int i = 0; i < 2; i ++ ) { vec2 g = floor( p ), f = fract( p ) - .5; float h = fract( sin( dot( g, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ), k = fract( h * 71.7 ); vec2 q = abs( f - vec2( h, k ) * .5 + .25 ); s += step( .6, fract( h * 13.1 ) ) * pow( max( 0., sin( t * ( .9 + k ) + h * 44. ) ), 16. ) * ( smoothstep( .13, 0., length( q ) ) + smoothstep( .3, 0., q.x + q.y * 9. ) + smoothstep( .3, 0., q.y + q.x * 9. ) ); p = p * .62 + 17.3; } return min( s, 1.6 ); }';
/** Everything the water looks like. It borrows its reflections from the fog and the sun, so it follows the time of day by itself. */
const HEAD = `
#undef USE_ENVMAP
uniform sampler2D water; uniform float clock; uniform vec2 shift; uniform vec4 keel, wake; varying vec3 vSea;
const mat2 WIDE = mat2( 3., 1., -1., 3. ) / 120., FINE = mat2( -5., 8., 8., 5. ) / 120.;
${GLINT}`;
const WATER = `
vec2 spot = vSea.xz - shift; vec3 gaze = normalize( cameraPosition - vSea ); float away = length( vViewPosition ), out_ = smoothstep( 70., 250., length( vSea.xz ) );
vec4 swell = texture2D( water, WIDE * spot + clock * vec2( .011, .007 ) ), chop = texture2D( water, FINE * spot - clock * vec2( .021, -.013 ) );
vec2 lean = ( ( swell.rg - .5 ) * WIDE * 60. + ( chop.rg - .5 ) * FINE * 13. ) * ( .7 + .5 * out_ );
float froth = 0.;
if ( wake.x > 0. ) {
  vec2 q = vSea.xz - keel.xy; float back = - dot( q, keel.zw ), side = dot( q, vec2( keel.w, - keel.z ) ), b = max( back, 0. ); side -= b * b * ( wake.z + wake.w * b );
  float far_ = back + 6.6, on = step( 0., far_ ) * ( 1. - smoothstep( wake.y - 6., wake.y + 6., back ) ) * wake.x, wing = abs( side ) - ( .5 + max( far_, 0. ) * .3 - .0009 * far_ * far_ ), wide = .5 + max( far_, 0. ) * .035;
  float arm = exp( - wing * wing / ( wide * wide ) ) * exp( - far_ * .022 ) * on, tail = ( 1. - smoothstep( 1. + b * .02, 2.3 + b * .035, abs( side ) ) ) * smoothstep( 5., 8., back ) * exp( - b * .02 ) * on;
  froth = max( arm * 1.25 * smoothstep( 0., 3., far_ + 1. ), tail * 1.1 );
  lean += vec2( keel.w, - keel.z ) * sign( side ) * ( - wing / wide * arm * .55 + sin( wing * 1.7 ) * .16 * on * exp( - far_ * .03 ) * ( 1. - smoothstep( -1.5, .5, wing ) ) );
  froth = smoothstep( .5, .85, froth * .72 + chop.a * .55 - .06 ) * min( froth * 2.4, 1. );
}
froth = max( froth, smoothstep( .74, .8, chop.a * .55 + swell.a * .5 ) * out_ * .7 * ( 1. - smoothstep( 40., 160., away ) ) );
vec3 up = normalize( vec3( - lean.x, 1., - lean.y ) );
diffuseColor.rgb = mix( mix( vec3( .03, .55, .53 ), vec3( .012, .17, .34 ), out_ ), vec3( .32, .88, .8 ), pow( swell.b * chop.b, 1.5 ) * .5 * ( 1. - out_ * .75 ) + max( lean.x + lean.y, 0. ) * .2 );
diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .92, .97, 1. ), froth );`;
const SHINE = `
vec3 sun = inverseTransformDirection( directionalLights[ 0 ].direction, viewMatrix ), bounce = reflect( - gaze, up ), low = normalize( vec3( sun.x, min( sun.y, .15 ), sun.z ) );
float skim = ( .03 + .97 * pow( 1. - max( dot( gaze, up ), 0. ), 5. ) ) * ( 1. - froth * .8 ), aim = max( dot( bounce, low ), 0. );
vec3 sky = mix( fogColor * 1.06, fogColor * vec3( .5, .78, 1.1 ), smoothstep( .0, .7, bounce.y ) );
outgoingLight = mix( outgoingLight, sky, skim * .85 ) + min( directionalLights[ 0 ].color, vec3( 2.6 ) ) * ( pow( aim, 24. ) * .035 + pow( aim, 320. ) * 1.2 + glint( spot * .42, clock ) * smoothstep( .42, .62, swell.a ) * ( 1. - out_ * .6 ) * .55 ) * ( 1. - froth );`;

/** The open sea, everywhere there is no land. It follows the camera, so it never ends. `shift` moves the waves with the world when the world is moved. */
export class Sea {
  readonly mesh: THREE.Mesh<THREE.CircleGeometry, THREE.MeshStandardMaterial>;
  readonly shift = new THREE.Vector2();
  /** Who is ploughing it: where (x, z) and which way (x, z). */
  readonly keel = new THREE.Vector4(0, 0, 0, 1);
  /** How hard it ploughs (0 is not at all), how far back the trail goes, and how the trail bends. */
  readonly wake = new THREE.Vector4(0, 0, 0, 0);
  private readonly clock = { value: 0 };
  private readonly map = water();

  constructor() {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.42 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { water: { value: this.map }, clock: this.clock, shift: { value: this.shift }, keel: { value: this.keel }, wake: { value: this.wake } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSea;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSea = ( modelMatrix * vec4( position, 1. ) ).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <color_fragment>', WATER).replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( ( viewMatrix * vec4( up, 0. ) ).xyz );').replace('#include <opaque_fragment>', `${SHINE}\n#include <opaque_fragment>`);
    };
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(880, 72).rotateX(-Math.PI / 2), m); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.position.y = LEVEL;
  }

  /** What everything afloat moves by. A frame that took too long never makes the waves jump. */
  get time(): number { return this.clock.value; }
  tick(dt: number): void { this.clock.value += Math.min(dt, 0.05); }
  /** Goes where the camera goes, in the same frame. */
  follow(at: THREE.Vector3): void { this.mesh.position.x = at.x; this.mesh.position.z = at.z; }
  dispose(): void { this.map.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
