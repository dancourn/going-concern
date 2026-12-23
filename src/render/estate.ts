import * as THREE from 'three';
import type { BuildId, Plot } from '../sim/types';
import { PLOT_AT } from '../content/land';
import { PITCH } from './city';
import { Heap, LAND, ball, box, rod } from './fields';

const WALL = 0xf4e6c8, RED = 0xd6402c, ROOF = 0x8a4a3a, WHITE = 0xfaf6ec, DARK = 0x3a3230, WOOD = 0xa9713f, GLASS = 0x8fd0e8, LIT = 0xffdf8a, LEAF = 0x5f9a3a, GREY = 0x8a90a4, YOLK = 0xffc531;
const cone = (r: number, h: number, n = 12): THREE.BufferGeometry => new THREE.ConeGeometry(r, h, n);
/** A roof with two slopes, `w` wide, `d` deep. */
const gable = (w: number, h: number, d: number): THREE.BufferGeometry => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2); };
const windows = (h: Heap, x: number, z: number, w: number, d: number, from: number, floors: number): void => { for (let f = 0; f < floors; f++) for (let k = -1; k <= 1; k++) { const y = from + f * 2.2, c = (f + k) % 2 ? LIT : GLASS; h.add(box(w * 0.18, 1.2, 0.12), c, x + k * w * 0.3, y, z + d / 2 + 0.05); h.add(box(0.12, 1.2, d * 0.18), c, x + w / 2 + 0.05, y, z + k * d * 0.3); } };
const tree = (h: Heap, x: number, z: number, s = 1): void => { h.add(rod(0.2 * s, 2 * s), WOOD, x, s, z); h.add(ball(1.5 * s), LEAF, x, 3 * s, z); h.add(ball(s), 0x74b04a, x + 0.8 * s, 2.5 * s, z + 0.5 * s); };
const pig = (h: Heap, x: number, z: number, ry: number): void => { h.add(ball(0.75, 1.3, 0.95, 0.95), 0xffa9b8, x, 0.85, z, ry); h.add(ball(0.42), 0xffc0cb, x + Math.cos(ry), 1, z - Math.sin(ry)); };
/** Something that keeps turning once it's built. */
interface Spin { at: THREE.Vector3; parts: Heap; speed: number }

/** Every building, `n` sizes big, around the middle of its plot with the ground at zero. */
const RAISE: Record<BuildId, (h: Heap, n: number) => Spin[]> = {
  farm: (h, n) => { for (let i = 0; i < n; i++) { const x = -5 + i * 6.5, z = -5; h.add(box(5.4, 4.4, 7), RED, x, 2.2, z); h.add(gable(6.4, 2.8, 7.6), WHITE, x, 4.4, z); h.add(box(2.4, 3, 0.2), WHITE, x, 1.5, z + 3.55); h.add(box(1.9, 2.6, 0.25), ROOF, x, 1.4, z + 3.6); } h.add(rod(1.6, 7, 14), 0xc9d2de, 9, 3.5, -8); h.add(ball(1.6, 1, 0.8), GREY, 9, 7, -8); for (let i = 0; i < 4 + n * 3; i++) pig(h, -7 + (i % 5) * 3.4, 3 + Math.floor(i / 5) * 3, i * 1.7); for (const s of [1.6, 11]) h.add(box(20, 0.2, 0.2), WHITE, 0, 0.9, s); for (let x = -10; x <= 10; x += 2.5) for (const s of [1.6, 11]) h.add(box(0.25, 1.4, 0.25), WHITE, x, 0.7, s); return []; },
  park: (h, n) => { h.add(new THREE.CylinderGeometry(4, 4, 0.3, 28), 0x5fc0e0, -3, 0.12, 2); h.add(new THREE.TorusGeometry(4, 0.35, 6, 28).rotateX(Math.PI / 2), WHITE, -3, 0.3, 2); for (let i = 0; i < 4 + n * 4; i++) { const a = i * 2.4, r = 7 + (i % 3) * 2.2; tree(h, Math.cos(a) * r, Math.sin(a) * r, 0.9 + (i % 4) * 0.2); } for (const x of [3, 6]) { h.add(box(2, 0.2, 0.8), WOOD, x, 0.8, 4); h.add(box(2, 0.7, 0.15), WOOD, x, 1.3, 3.6); } if (n > 1) { h.add(rod(2.6, 0.5, 8), WHITE, 6, 0.3, -5); for (let i = 0; i < 6; i++) h.add(rod(0.14, 3), WHITE, 6 + Math.cos(i * 1.05) * 2.2, 1.9, -5 + Math.sin(i * 1.05) * 2.2); h.add(cone(3.2, 1.8, 8), RED, 6, 4.2, -5); } return []; },
  flats: (h, n) => { for (let i = 0; i < 1 + n; i++) { const x = [-5, 4, 0, 8][i]!, z = [-4, -6, 5, 5][i]!, floors = 3 + n + (i % 2), tall = floors * 2.2 + 0.8; h.add(box(6.6, tall, 6.6), [0xe8b08a, 0x9fc4cc, 0xf0d08a, 0xd89aa0][i]!, x, tall / 2, z); h.add(box(7, 0.4, 7), WHITE, x, tall, z); h.add(box(1.6, 1.2, 1.6), GREY, x + 1, tall + 0.6, z - 1); windows(h, x, z, 6.6, 6.6, 1.8, floors); } tree(h, -8, 7); tree(h, -4, 9, 0.8); return []; },
  works: (h, n) => { for (let i = 0; i < 2 + n; i++) { const x = -7 + i * 4.6; h.add(box(4.6, 4.6, 11), 0xc9824a, x, 2.3, -2); const saw = new THREE.Shape(); saw.moveTo(-2.3, 0); saw.lineTo(2.3, 0); saw.lineTo(2.3, 2.2); saw.closePath(); h.add(new THREE.ExtrudeGeometry(saw, { depth: 11, bevelEnabled: false }).translate(0, 0, -5.5), ROOF, x, 4.6, -2); h.add(box(2.4, 1.2, 0.15), LIT, x, 2.8, 3.6); } for (let i = 0; i < n; i++) { h.add(new THREE.CylinderGeometry(0.7, 1, 10, 12), 0xb8604a, -7 + i * 3, 5, -9.5); h.add(rod(0.85, 0.9, 12), WHITE, -7 + i * 3, 9.6, -9.5); } h.add(ball(2, 1.5, 0.75, 1), 0xf0b45a, 4, 1.6, 8); h.add(box(5, 0.5, 2), DARK, 4, 0.3, 8); return []; },
  fair: (h, n) => { const r = 4.6 + n * 1.3; for (const e of [-1, 1]) for (const l of [-0.5, 0.5]) { const leg = rod(0.22, r * 1.5); h.add(leg, WHITE, -4 + l * r * 0.75, r * 0.62, -5 + e * 1.2, 0, 0); } h.add(rod(0.25, 3).rotateX(Math.PI / 2), DARK, -4, r + 1.2, -5); const wheel = new Heap(); wheel.add(new THREE.TorusGeometry(r, 0.22, 6, 36), RED, 0, 0, 0); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; wheel.add(box(r, 0.14, 0.14).translate(r / 2, 0, 0).rotateZ(a), YOLK, 0, 0, 0); wheel.add(box(1.3, 1.2, 1.3), [0x2f8fb0, YOLK, 0x63b04a, 0xff7f9c, 0xa58be8][i % 5]!, Math.cos(a) * r, Math.sin(a) * r, 0); }
    const ride = new Heap(); ride.add(cone(3.4, 2, 12), RED, 0, 4.4, 0); ride.add(rod(3.2, 0.4, 20), WHITE, 0, 0.4, 0); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ride.add(rod(0.1, 3.4), YOLK, Math.cos(a) * 2.4, 2, Math.sin(a) * 2.4); ride.add(ball(0.55, 1.4, 0.8, 0.7), i % 2 ? WHITE : 0xff9ab0, Math.cos(a) * 2.4, 1.6, Math.sin(a) * 2.4, -a); }
    for (let i = 0; i < n + 1; i++) { h.add(box(2.6, 2, 2), WALL, -8 + i * 4, 1, 8.5); h.add(cone(2.1, 1.3, 4), i % 2 ? 0x2f8fb0 : RED, -8 + i * 4, 2.7, 8.5, Math.PI / 4); } return [{ at: new THREE.Vector3(-4, r + 1.2, -5), parts: wheel, speed: 0.35 }, { at: new THREE.Vector3(6, 0, 1.5), parts: ride, speed: 1.1 }]; },
  cinema: (h, n) => { const w = 9 + n * 2.4, y = 3 + n * 0.7; h.add(box(w, w * 0.52, 0.6), WHITE, -5, y + 2, -6, Math.PI / 4); h.add(box(w * 0.92, w * 0.44, 0.7), 0x36508a, -4.93, y + 2, -5.93, Math.PI / 4); h.add(ball(w * 0.13, 1, 1, 0.3), LIT, -4.7, y + 2, -5.7, Math.PI / 4); for (const e of [-0.36, 0.36]) h.add(rod(0.3, y + 1), DARK, -5.2 + e * w * 0.7, (y + 1) / 2, -6.2 - e * w * 0.7); for (let i = 0; i < 4 + n * 3; i++) { const k = i % 4, row = Math.floor(i / 4), a = -3 + k * 2.6 + row * 2.4, b = 7 - k * 2.6 + row * 2.4; h.add(box(1.7, 0.8, 2.9), [RED, 0x2f8fb0, YOLK, 0x63b04a, 0xff9ab0][i % 5]!, a, 0.7, b, Math.PI / 4); h.add(box(1.4, 0.6, 1.5), GLASS, a, 1.4, b, Math.PI / 4); } return []; },
  school: (h, n) => { const w = 10 + n * 2; h.add(box(w, 5, 7), WALL, 0, 2.7, -4); h.add(gable(w + 1.4, 3, 8.4), RED, 0, 5.2, -4); for (let x = -w / 2 + 1; x <= w / 2 - 0.5; x += 2) h.add(rod(0.35, 4.6, 10), WHITE, x, 2.5, 0.2); h.add(box(w + 1, 0.5, 2.6), WHITE, 0, 0.25, 0.4); h.add(box(1.8, 3, 0.3), ROOF, 0, 1.7, -0.4); h.add(rod(0.12, 5), DARK, 0, 9.6, -2); h.add(box(2, 1.1, 0.08), YOLK, 1.05, 11.4, -2); if (n > 1) { h.add(box(5, 4, 9), WALL, -9, 2, 5); h.add(box(5.4, 0.4, 9.4), RED, -9, 4.2, 5); windows(h, -9, 5, 5, 9, 2, 1); } if (n > 2) { h.add(box(3, 9, 3), WALL, 8.4, 4.5, 5); h.add(cone(2.8, 2.6, 4), RED, 8.4, 10.2, 5, Math.PI / 4); h.add(ball(0.9, 1, 1, 0.3), WHITE, 8.4, 7, 6.5); } tree(h, 5, 8); tree(h, -3, 9, 0.8); return []; },
  wind: (h, n) => Array.from({ length: 1 + n }, (_, i): Spin => { const x = [-6, 5, -1, 8][i]!, z = [-5, -2, 7, 8][i]!, tall = 9 + (i % 2) * 2; h.add(new THREE.CylinderGeometry(0.28, 0.6, tall, 10), WHITE, x, tall / 2, z); h.add(box(0.8, 0.8, 1.6), WHITE, x, tall, z); const blades = new Heap(); for (let k = 0; k < 3; k++) blades.add(box(0.7, 4.6, 0.12).translate(0, 2.5, 0).rotateZ((k * Math.PI * 2) / 3), WHITE, 0, 0, 0); blades.add(ball(0.5), RED, 0, 0, 0.1); return { at: new THREE.Vector3(x, tall, z + 1), parts: blades, speed: 1.4 + i * 0.25 }; }),
};

/** What stands on your land. Each plot is rebuilt when it changes, and only then. */
export class Estate {
  readonly root = new THREE.Group();
  private readonly paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  private readonly up: { key: string; root: THREE.Group; age: number }[] = [];
  private readonly turning: { mesh: THREE.Object3D; speed: number; at: number }[] = [];
  /** Shows this land. Whatever is new grows out of the ground, unless it was there when you arrived. */
  sync(land: Plot[], fresh: boolean): void {
    land.forEach((x, i) => {
      const key = `${x.build}${x.size}`, had = this.up[i];
      if (had?.key === key) return;
      if (had) { this.root.remove(had.root); had.root.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); for (let k = this.turning.length - 1; k >= 0; k--) if (this.turning[k]!.at === i) this.turning.splice(k, 1); }
      const root = new THREE.Group(), h = new Heap(), [a, b] = PLOT_AT[i]!; root.position.set(a * PITCH, LAND, b * PITCH);
      for (const s of RAISE[x.build](h, x.size)) { const mesh = s.parts.mesh(this.paint); mesh.position.copy(s.at); root.add(mesh); this.turning.push({ mesh, speed: s.speed * (x.build === 'fair' && s.at.y < 1 ? -1 : 1), at: i }); mesh.userData['flat'] = x.build === 'fair' && s.at.y < 1; }
      root.add(h.mesh(this.paint)); this.root.add(root); this.up[i] = { key, root, age: fresh ? 0 : 1 };
    });
  }
  tick(dt: number): void {
    for (const x of this.up) if (x.age < 1) { x.age = Math.min(1, x.age + dt / 0.9); const k = x.age - 1, e = 1 + 2.7 * k ** 3 + 1.7 * k ** 2; x.root.scale.set(1, Math.max(0.01, e), 1); }
    for (const t of this.turning) if (t.mesh.userData['flat']) t.mesh.rotation.y += dt * t.speed; else t.mesh.rotation.z += dt * t.speed;
  }
}
