import * as THREE from 'three';
import { Heap, box, rod } from './fields';
import { puff, texture } from './textures';

const YELLOW = 0xffc531, STEEL = 0xaab4bc, DARK = 0x3a3230, WOOD = 0xc08a4c, RED = 0xf0452e;
const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
const smooth = (x: number): number => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

/** Four posts and the zigzag between them, standing up. */
function lattice(h: Heap, x: number, y: number, z: number, wide: number, tall: number): void {
  for (const a of [-1, 1]) for (const b of [-1, 1]) h.add(box(0.2, tall, 0.2), YELLOW, x + (a * wide) / 2, y + tall / 2, z + (b * wide) / 2);
  const step = wide * 1.15, lean = Math.hypot(wide, step), tilt = Math.atan2(wide, step);
  for (let k = 0; k * step < tall - 0.1; k++) { const s = k % 2 ? 1 : -1, at = y + (k + 0.5) * step; for (const b of [-1, 1]) { h.add(box(0.11, lean, 0.11).rotateZ(s * tilt), YELLOW, x, at, z + (b * wide) / 2); h.add(box(0.11, lean, 0.11).rotateX(s * tilt), YELLOW, x + (b * wide) / 2, at, z); } }
}

/** Everything that stands around something being built: a crane, scaffolding, and the dust. */
export class Works {
  readonly root = new THREE.Group();
  private readonly crane = new THREE.Group(); private readonly jib = new THREE.Group(); private readonly line = new THREE.Group(); private readonly frame: THREE.Mesh | null = null;
  private readonly rope: THREE.Mesh; private readonly load: THREE.Mesh;
  private readonly clouds: { at: THREE.Vector2; age: number; big: number; o: THREE.Sprite }[] = [];
  private next = 0;

  /** `half` is half the size of the plot. With `scaffold`, it is wrapped in poles and planks as well. */
  constructor(private readonly half: number, tall: number, scaffold: boolean) {
    const mast = new Heap(), arm = new Heap(), back = half + 1.2, reach = back * 1.42 + 3;
    mast.add(box(3, 0.6, 3), DARK, 0, 0.3, 0); lattice(mast, 0, 0.6, 0, 1.3, tall);
    // The long arm points along +x. The short one carries the weight.
    arm.add(box(2, 1.6, 1.8), RED, 0, 0.9, 1); arm.add(box(1.5, 0.9, 0.1), 0x9fd3e4, 0, 1.1, 1.95); arm.add(box(0.8, 3.4, 0.8), YELLOW, 0, 3, 0);
    for (const z of [-0.5, 0.5]) { arm.add(box(reach, 0.18, 0.18), YELLOW, reach / 2, 1.5, z); arm.add(box(7, 0.18, 0.18), YELLOW, -3.5, 1.5, z); }
    arm.add(box(reach, 0.18, 0.18), YELLOW, reach / 2, 2.5, 0); for (let x = 0.8; x < reach; x += 1.5) { arm.add(box(0.1, 1.5, 0.1).rotateZ((Math.round(x / 1.5) % 2 ? 1 : -1) * 0.8), YELLOW, x, 2, 0.25); arm.add(box(0.1, 0.1, 1), YELLOW, x, 1.5, 0); }
    arm.add(box(1.8, 2, 1.8), 0x6d6a70, -6.2, 0.9, 0);
    for (const [x, y, long, lean] of [[reach * 0.36, 3.6, reach * 0.74, -0.16], [-3.2, 3.1, 6.6, 0.46]] as const) arm.add(box(long, 0.07, 0.07).rotateZ(lean), STEEL, x, y, 0);
    const hook = new Heap(); hook.add(box(2.6, 0.24, 1.2), WOOD, 0, -0.9, 0); for (const y of [-0.62, -0.32]) hook.add(box(2.4, 0.24, 0.9), 0xc4573c, 0, y, 0); for (const x of [-1.1, 1.1]) hook.add(rod(0.05, 1.5).rotateZ(x * 0.62), DARK, x * 0.5, 0, 0);
    this.jib.add(arm.mesh(paint)); this.jib.position.y = tall + 0.6;
    this.rope = new THREE.Mesh(rod(0.06, 1).translate(0, -0.5, 0), new THREE.MeshStandardMaterial({ color: DARK })); this.load = hook.mesh(paint); this.line.add(this.rope, this.load); this.line.position.y = 1.4; this.jib.add(this.line);
    this.crane.add(mast.mesh(paint), this.jib); this.crane.position.set(-back, 0, -back); this.root.add(this.crane);
    if (scaffold) {
      const h = new Heap(), e = half - 0.5, floors = 3; // the two sides you look at stay lower, so there is something to see
      for (const [side, up] of [[0, floors], [1, floors], [2, 1], [3, 1]] as const) for (let k = -2; k <= 2; k++) {
        const a = (k / 2) * e, out = side % 2 ? -e : -e, near = side < 2 ? out : e, [x, z] = side % 2 ? [near, a] : [a, near];
        h.add(rod(0.09, up * 3 + 0.8), STEEL, x, (up * 3 + 0.8) / 2, z);
        if (k < 2) for (let f = 1; f <= up; f++) { const m = a + e / 4, [px, pz] = side % 2 ? [near, m] : [m, near]; h.add(side % 2 ? box(0.9, 0.1, e / 2) : box(e / 2, 0.1, 0.9), WOOD, px, f * 3 - 0.2, pz); h.add(side % 2 ? box(0.06, 0.06, e / 2) : box(e / 2, 0.06, 0.06), RED, px, f * 3 + 0.9, pz); }
      }
      this.frame = h.mesh(paint); this.root.add(this.frame);
    }
    const map = texture(puff(), true);
    for (let i = 0; i < 26; i++) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: 0xe8d2ae, transparent: true, opacity: 0, depthWrite: false })); o.visible = false; this.root.add(o); this.clouds.push({ at: new THREE.Vector2(), age: 1, big: 1, o }); }
  }
  /** Kicks up some dust along the edge, or at a spot in the middle. */
  dust(n: number, spread = this.half): void {
    for (let i = 0; i < n; i++) { const c = this.clouds[this.next++ % this.clouds.length]!, a = Math.random() * 6.283; c.at.set(Math.cos(a) * spread, Math.sin(a) * spread); c.age = 0; c.big = 3 + Math.random() * 4; }
  }
  /** `k` runs from 0 to 1 over the whole job. The crane is up first and gone last. `dark` is how dark it is outside. */
  tick(k: number, time: number, dt: number, dark: number): void {
    const up = smooth(k / 0.1) * (1 - smooth((k - 0.9) / 0.1));
    this.crane.scale.set(1, Math.max(0.001, up), 1); this.crane.visible = up > 0;
    this.jib.rotation.y = -Math.PI / 4 + Math.sin(time * 1.25) * 0.62;
    const out = this.half * (1.15 + Math.sin(time * 0.9 + 1) * 0.45), down = 3 + (0.5 + 0.5 * Math.sin(time * 1.7)) * Math.max(3, this.jib.position.y * 0.5);
    this.line.position.x = out; this.rope.scale.y = down; this.load.position.y = -down; this.load.rotation.y = Math.sin(time * 1.1) * 0.5;
    if (this.frame) { const s = smooth((k - 0.04) / 0.16) * (1 - smooth((k - 0.8) / 0.08)); this.frame.scale.set(1, Math.max(0.001, s), 1); this.frame.visible = s > 0; }
    for (const c of this.clouds) { c.age += dt / 1.3; c.o.visible = c.age < 1; if (c.age >= 1) continue; const out2 = 1 + c.age * 0.35; c.o.position.set(c.at.x * out2, 0.8 + c.age * 3.4, c.at.y * out2); c.o.scale.setScalar(c.big * (0.5 + c.age)); c.o.material.color.setHex(0xe8d2ae).multiplyScalar(1 - dark * 0.78); c.o.material.opacity = Math.sin(Math.PI * Math.sqrt(c.age)) * 0.5; }
  }
  dispose(): void { this.root.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); if (o instanceof THREE.Sprite) o.material.dispose(); }); this.clouds[0]!.o.material.map!.dispose(); }
}
