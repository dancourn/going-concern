import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

// What a long lens does to everything that isn't the person it is pointed at.

const VERTEX = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4( position.xy, 0., 1. ); }';
/** Spreads every point out into a disc, wider the further it is behind `focus`. A sharp thing never smears onto what lies behind it, and bright lamps become round lights. */
const BLUR = `uniform sampler2D tDiffuse, tDepth; uniform vec2 disc; uniform float near, far, focus, only; varying vec2 u;
float soft( vec2 p ) { if ( only > 0. ) return only; float z = texture2D( tDepth, p ).r * 2. - 1.; return clamp( 1.12 - focus / ( 2. * near * far / ( far + near - z * ( far - near ) ) ), .06, 1. ); }
void main() {
  float mine = soft( u ), turn = 6.283 * fract( 52.98 * fract( dot( gl_FragCoord.xy, vec2( .0671, .00584 ) ) ) ) * .12; vec4 sum = vec4( min( texture2D( tDiffuse, u ).rgb, 7. ), texture2D( tDiffuse, u ).a ); float n = 1.;
  for ( int i = 1; i < 44; i ++ ) {
    float r = sqrt( float( i ) / 44. ), a = float( i ) * 2.39996 + turn; vec2 at = u + vec2( cos( a ), sin( a ) ) * r * disc; float s = soft( at ), k = smoothstep( r - .16, r + .04, min( s, mine * 1.35 ) );
    vec4 c = texture2D( tDiffuse, at ); sum += vec4( min( c.rgb, 7. ), c.a ) * k; n += k;
  }
  gl_FragColor = sum / n;
}`;
const quad = new FullScreenQuad();
const blur = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: BLUR, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, disc: { value: new THREE.Vector2() }, near: { value: 0 }, far: { value: 0 }, focus: { value: 0 }, only: { value: 0 } } });
const develop = (r: THREE.WebGLRenderer, from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget, size: number, values: Record<string, unknown>): void => {
  const { uniforms } = blur; (uniforms['disc']!.value as THREE.Vector2).set((size * from.height) / from.width, size); uniforms['tDiffuse']!.value = from.texture; for (const [k, v] of Object.entries(values)) uniforms[k]!.value = v;
  quad.material = blur; r.setRenderTarget(to); quad.render(r); r.setRenderTarget(null);
};

/** The room behind a person. It is drawn small and out of focus, and hung up behind them as wide as the screen, so it can be full of life and still cost little. */
export class Behind {
  /** Covers the screen from wherever the camera is, a few metres behind the person. */
  readonly screen: THREE.Mesh;
  private readonly sharp = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1) });
  private readonly soft = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  private shape = 0;
  constructor(private readonly room: THREE.Scene) {
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthWrite: true, toneMapped: false, uniforms: { map: { value: this.soft.texture } },
      vertexShader: 'varying vec2 u; void main(){ u = uv; vec4 at = projectionMatrix * vec4( 0., 0., -9., 1. ); gl_Position = vec4( position.xy, at.z / at.w, 1. ); }',
      fragmentShader: 'uniform sampler2D map; varying vec2 u; void main(){ gl_FragColor = vec4( texture2D( map, u ).rgb, 1. ); }' }));
    this.screen.frustumCulled = false; this.screen.renderOrder = -1;
  }
  /** `focus` is how far away the person stands, `size` how wide the blur gets, as a share of the screen's height. */
  draw(r: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera, focus: number, size: number): void {
    if (this.shape !== cam.aspect) { this.shape = cam.aspect; const h = 640, w = Math.round(h * Math.min(cam.aspect, 2.4)); this.sharp.setSize(w, h); this.soft.setSize(w, h); }
    r.setRenderTarget(this.sharp); r.render(this.room, cam);
    develop(r, this.sharp, this.soft, size, { tDepth: this.sharp.depthTexture, near: cam.near, far: cam.far, focus, only: 0 });
  }
  dispose(): void { this.sharp.depthTexture!.dispose(); this.sharp.dispose(); this.soft.dispose(); (this.screen.material as THREE.Material).dispose(); this.screen.geometry.dispose(); }
}

/** Something right in front of the lens, at the edge of the picture. It is photographed once, out of focus, and is a flat cut-out from then on. */
export function cutout(r: THREE.WebGLRenderer, room: THREE.Scene, thing: THREE.Object3D, size: number): THREE.WebGLRenderTarget {
  const N = 320, make = (depthBuffer: boolean): THREE.WebGLRenderTarget => new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, samples: depthBuffer ? 4 : 0, depthBuffer }), raw = make(true), done = make(false), eye = new THREE.OrthographicCamera(-size / 2, size / 2, size / 2, -size / 2, 0.1, 10), was = room.background, others = room.children.filter((o) => o !== thing && !(o instanceof THREE.Light) && o.visible), clear = r.getClearAlpha();
  eye.position.copy(thing.position).add(new THREE.Vector3(0, 0.12, 4)); eye.lookAt(thing.position); eye.updateMatrixWorld();
  for (const o of others) o.visible = false; thing.visible = true; room.background = null; r.setClearAlpha(0); r.setRenderTarget(raw); r.clear(); r.render(room, eye);
  develop(r, raw, done, 0.045, { only: 1 }); r.setClearAlpha(clear); for (const o of others) o.visible = true; thing.visible = false; room.background = was; raw.dispose(); return done;
}
