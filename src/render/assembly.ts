import * as THREE from 'three';

/** One piece of something that was melted into a single mesh: how many corners it has, and when it is its turn to go up. */
export interface Part { corners: number; turn: number }

const HEAD = '#include <common>\nattribute vec4 bit; uniform float risen;';
/** Every piece drops in from just above its place, stretches up out of it, and settles. Until its turn it is folded up into a single point. */
const MOVE = `#include <begin_vertex>
{ float a = clamp( ( risen * 1.16 - bit.w ) / .16, 0., 1. ), b = a - 1., high = 1. + 2.3 * b * b * b + 1.3 * b * b;
  transformed = a <= 0. ? bit.xyz : bit.xyz + ( transformed - bit.xyz ) * vec3( mix( .3, 1., min( 1., a * 1.8 ) ), high, mix( .3, 1., min( 1., a * 1.8 ) ) ) + vec3( 0., b * b * 6., 0. ); }`;

interface Swap { mesh: THREE.Mesh; own: THREE.MeshStandardMaterial; twin: THREE.MeshStandardMaterial }

/** Takes finished buildings apart again, so they can be watched going up. Give it back with `finish` when they stand. */
export class Assembly {
  private readonly risen = { value: 0 };
  private readonly swaps: Swap[] = [];
  private readonly twins = new Map<THREE.Material, THREE.MeshStandardMaterial>();
  private readonly leaves: { mesh: THREE.InstancedMesh; all: number }[] = [];
  /** Lamps, glows and shadows on the ground. They come on when the rest is done. */
  private readonly lights: THREE.Object3D[] = [];
  private readonly shadow = this.teach(new THREE.MeshDepthMaterial(), new THREE.MeshDepthMaterial());

  constructor(roots: readonly THREE.Object3D[]) {
    for (const root of roots) {
      const last = { turn: 0 };
      root.traverse((o) => { for (const p of (o.userData['parts'] ?? []) as Part[]) last.turn = Math.max(last.turn, p.turn); });
      root.traverse((o) => {
        if (o instanceof THREE.InstancedMesh) this.leaves.push({ mesh: o, all: o.count });
        else if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial) this.take(o as THREE.Mesh, o.material, last.turn);
        else if ((o instanceof THREE.Mesh || o instanceof THREE.Sprite) && o.visible) this.lights.push(o);
      });
    }
    this.set(0);
  }

  private take(mesh: THREE.Mesh, own: THREE.MeshStandardMaterial, last: number): void {
    const at = mesh.geometry.attributes['position'] as THREE.BufferAttribute, bit = new Float32Array(at.count * 4), parts = (mesh.userData['parts'] ?? [{ corners: at.count, turn: last / 2 }]) as Part[];
    let from = 0;
    for (const { corners, turn } of parts) {
      const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
      for (let i = from; i < from + corners; i++) for (let k = 0; k < 3; k++) { const v = at.getComponent(i, k); low[k] = Math.min(low[k]!, v); high[k] = Math.max(high[k]!, v); }
      for (let i = from; i < from + corners; i++) bit.set([(low[0]! + high[0]!) / 2, low[1]!, (low[2]! + high[2]!) / 2, last ? turn / last : 0], i * 4);
      from += corners;
    }
    mesh.geometry.setAttribute('bit', new THREE.BufferAttribute(bit, 4));
    const twin = this.twins.get(own) ?? this.teach(own.clone(), own); this.twins.set(own, twin);
    mesh.material = twin; mesh.customDepthMaterial = this.shadow; this.swaps.push({ mesh, own, twin });
  }
  /** Adds the movement to a material, on top of whatever it could already do. */
  private teach<M extends THREE.Material>(twin: M, own: THREE.Material): M {
    twin.onBeforeCompile = (shader, renderer) => { own.onBeforeCompile(shader, renderer); shader.uniforms['risen'] = this.risen; shader.vertexShader = shader.vertexShader.replace('#include <common>', HEAD).replace('#include <begin_vertex>', MOVE); };
    twin.customProgramCacheKey = () => `${own.customProgramCacheKey()} rising`;
    return twin;
  }

  /** From 0, nothing, to 1, all of it. */
  set(k: number): void {
    this.risen.value = k;
    for (const { mesh, all } of this.leaves) mesh.count = Math.round(all * Math.min(1, Math.max(0, (k - 0.6) / 0.35)));
    for (const o of this.lights) o.visible = k > 0.93;
    for (const { own, twin } of this.swaps) twin.emissiveIntensity = own.emissiveIntensity;
  }
  /** It stands. From here on it is as cheap to draw as anything else. */
  finish(): void {
    this.set(1);
    for (const { mesh, own } of this.swaps) { mesh.material = own; delete mesh.customDepthMaterial; mesh.geometry.deleteAttribute('bit'); }
    for (const m of this.twins.values()) m.dispose();
    this.shadow.dispose();
  }
}
