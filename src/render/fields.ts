import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HALF, PITCH, type Tile } from './city';
import { PLOT_AT } from '../content/land';
import type { Part } from './assembly';
import { lively } from './breeze';
import { canvas, lettering, seeded, texture } from './textures';

type Block = readonly [number, number];
/** What land looks like before anybody builds on it: one plot for every block that is still to come. */
export interface Fields { root: THREE.Group; plots: Tile[]; lawn: THREE.MeshStandardMaterial }

/** How high open land lies: under the streets, above the sea. */
export const LAND = -0.62;
const SAND = -0.9;
const WHITE = 0xf8f3e6, WOOD = 0xa9713f, DARK = 0x3a3230, ORANGE = 0xff7a2a, STRAW = 0xe8bf5a;
const PETALS = [0xffffff, 0xffd84a, 0xff7f9c, 0xe8503a, 0xb79af0];

/** Every plain thing on a plot, melted into one mesh with its colors painted on. */
export class Heap {
  private readonly parts: THREE.BufferGeometry[] = [];
  /** How many things are on it, which is also the order they went on in. */
  get size(): number { return this.parts.length; }
  add(g: THREE.BufferGeometry, color: number, x: number, y: number, z: number, ry = 0, rx = 0): void {
    const part = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')).setPosition(x, y, z)), n = part.attributes['position']!.count, c = new THREE.Color(color), paint = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(paint, i * 3);
    part.deleteAttribute('uv'); part.setAttribute('color', new THREE.BufferAttribute(paint, 3)); this.parts.push(part); g.dispose();
  }
  mesh(m: THREE.Material): THREE.Mesh { const o = new THREE.Mesh(mergeGeometries(this.parts), m); o.castShadow = o.receiveShadow = true; o.userData['parts'] = this.parts.map((g, turn): Part => ({ corners: g.attributes['position']!.count, turn })); return o; }
}
export const box = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d), rod = (r: number, h: number, n = 6): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, h, n), ball = (r: number, sx = 1, sy = 1, sz = 1): THREE.BufferGeometry => new THREE.SphereGeometry(r, 10, 7).scale(sx, sy, sz);

/** Soft patches, brush strokes and nothing with an edge, almost white so the season can color it. */
const turf = (): HTMLCanvasElement => canvas(1024, 1024, (c) => {
  const rnd = seeded(41); c.fillStyle = '#e4e8da'; c.fillRect(0, 0, 1024, 1024);
  const wrapped = (x: number, y: number, r: number, draw: (x: number, y: number) => void): void => { for (const a of [-1024, 0, 1024]) for (const b of [-1024, 0, 1024]) if (x + a > -r && x + a < 1024 + r && y + b > -r && y + b < 1024 + r) draw(x + a, y + b); };
  for (let i = 0; i < 90; i++) { const r = 50 + rnd() * 130, ink = rnd() < 0.5 ? '255,255,236' : '168,186,140', a = 0.16 + rnd() * 0.2; wrapped(rnd() * 1024, rnd() * 1024, r, (x, y) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${ink},${a})`); g.addColorStop(1, `rgba(${ink},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }); }
  // Clover, dry corners and a few thousand daisies.
  for (let i = 0; i < 34; i++) { const r = 60 + rnd() * 120, ink = ['120,190,150', '255,226,120', '150,200,90'][i % 3]!, a = 0.16 + rnd() * 0.16; wrapped(rnd() * 1024, rnd() * 1024, r, (x, y) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${ink},${a})`); g.addColorStop(0.7, `rgba(${ink},${a * 0.7})`); g.addColorStop(1, `rgba(${ink},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }); }
  c.lineCap = 'round'; for (let i = 0; i < 5200; i++) { const h = 5 + rnd() * 9, lean = (rnd() - 0.5) * 6; c.strokeStyle = rnd() < 0.5 ? '#ffffff55' : '#7f9a5a44'; c.lineWidth = 1.5 + rnd() * 1.6; wrapped(rnd() * 1024, rnd() * 1024, 16, (x, y) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x + lean, y - h); c.stroke(); }); }
  for (let i = 0; i < 70; i++) { const cx = rnd() * 1024, cy = rnd() * 1024; for (let k = 0; k < 12; k++) { const a = rnd() * 6.28, d = rnd() * 34; wrapped(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 4, (x, y) => { c.fillStyle = '#fffdf4'; c.beginPath(); c.arc(x, y, 2.3, 0, 6.3); c.fill(); c.fillStyle = '#ffd23a'; c.beginPath(); c.arc(x, y, 0.9, 0, 6.3); c.fill(); }); } }
});
const SIGNS = ['COMING SOON', 'WATCH THIS SPACE', 'SHEEP, FOR NOW', 'YOURS, ONE DAY'];
const boards = (): HTMLCanvasElement => canvas(512, 512, (c) => SIGNS.forEach((text, i) => { c.fillStyle = i % 2 ? '#ffc531' : '#f0452e'; c.fillRect(0, i * 128, 512, 128); c.strokeStyle = '#fffaf0'; c.lineWidth = 8; c.strokeRect(12, i * 128 + 12, 488, 104); const w = lettering(text, 420, 74, i % 2 ? '#1d2230' : '#fffaf0', null); c.drawImage(w, 46, i * 128 + 27, 420, 74); }));

function sheep(h: Heap, x: number, z: number, ry: number, s: number): void {
  const at = (ox: number, oz: number): [number, number] => [x + (Math.cos(ry) * ox + Math.sin(ry) * oz) * s, z + (-Math.sin(ry) * ox + Math.cos(ry) * oz) * s], y = LAND;
  for (const [ox, oz] of [[-0.3, -0.45], [0.3, -0.45], [-0.3, 0.45], [0.3, 0.45]] as const) { const [a, b] = at(ox, oz); h.add(rod(0.09 * s, 0.7 * s), DARK, a, y + 0.35 * s, b); }
  for (const [ox, oy, oz, r] of [[0, 1, 0, 0.78], [0.25, 1.25, -0.45, 0.5], [-0.25, 1.22, -0.4, 0.5], [0.25, 1.25, 0.3, 0.52], [-0.28, 1.2, 0.35, 0.5]] as const) { const [a, b] = at(ox, oz); h.add(ball(r * s, 1, 0.9, 1.1), WHITE, a, y + oy * s, b); }
  const [a, b] = at(0, 1.05); h.add(ball(0.36 * s, 0.85, 0.95, 1.2), DARK, a, y + 1.1 * s, b, ry); for (const e of [-1, 1]) { const [c, d] = at(e * 0.36, 0.92); h.add(ball(0.17 * s, 1.5, 0.6, 0.8), DARK, c, y + 1.25 * s, d, ry); }
}
/** Somebody has already parked the digger. */
function digger(h: Heap, x: number, z: number): void {
  const y = LAND, Y = 0xf6b21f; for (const e of [-1, 1]) h.add(box(3.6, 0.8, 0.8), DARK, x, y + 0.4, z + e * 1.05);
  h.add(box(3, 1, 2.2), Y, x - 0.1, y + 1.35, z); h.add(box(1.3, 1.5, 1.3), 0x9fd3e4, x + 0.35, y + 2.5, z + 0.35); h.add(box(1.5, 0.16, 1.5), Y, x + 0.35, y + 3.3, z + 0.35);
  const arm = box(0.4, 3.4, 0.45); arm.rotateZ(-0.75); h.add(arm, Y, x + 2.3, y + 2.7, z - 0.5); const fore = box(0.34, 2.8, 0.4); fore.rotateZ(0.5); h.add(fore, Y, x + 4.1, y + 2.7, z - 0.5); h.add(box(0.9, 0.7, 1.1), DARK, x + 4.8, y + 1.3, z - 0.5);
  h.add(new THREE.ConeGeometry(2, 1.5, 9), 0x9a6b42, x + 6.4, y + 0.6, z + 1); for (const [a, b] of [[-3, 2.6], [1, 3.4], [4.4, 3.2]] as const) { h.add(new THREE.ConeGeometry(0.32, 0.9, 8), ORANGE, x + a, y + 0.45, z + b); }
}
function bales(h: Heap, x: number, z: number, rnd: () => number): void {
  for (let i = 0; i < 5; i++) { const g = rod(1, 1.7, 14); g.rotateZ(Math.PI / 2); h.add(g, STRAW, x + (i % 3) * 3.6 - 3 + rnd(), LAND + 1, z + Math.floor(i / 3) * 4.4 - 2 + rnd(), rnd() * 0.8); }
  // A scarecrow in a tie. It is on its lunch break.
  h.add(rod(0.09, 3.4), WOOD, x + 5.6, LAND + 1.7, z - 3); h.add(box(2.6, 0.7, 0.5), 0x3f6fb8, x + 5.6, LAND + 2.3, z - 3, 0.7); h.add(box(1, 1.3, 0.55), 0x3f6fb8, x + 5.6, LAND + 1.9, z - 3, 0.7); h.add(box(0.2, 0.9, 0.6), 0xe0392c, x + 5.62, LAND + 2, z - 2.94, 0.7); h.add(ball(0.42), 0xf0cf94, x + 5.6, LAND + 3.2, z - 3); h.add(rod(0.75, 0.1, 12), STRAW, x + 5.6, LAND + 3.5, z - 3); h.add(rod(0.4, 0.45, 12), STRAW, x + 5.6, LAND + 3.7, z - 3);
}
const boat = (h: Heap, x: number, z: number): void => { const hull = new THREE.SphereGeometry(1.5, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1.9, 0.7, 0.85); h.add(hull, 0x2f8fb0, x, LAND + 1.05, z, 0.5, 0.16); h.add(box(0.4, 0.12, 2.1), WOOD, x, LAND + 0.95, z, 0.5); const oar = rod(0.07, 3.6); oar.rotateZ(1.2); h.add(oar, WOOD, x + 1.6, LAND + 0.7, z + 1.8, 0.4); };

/** Pegs, string and little flags: somebody measured this, and somebody will be back. */
function survey(h: Heap, x: number, z: number): void {
  const e = HALF - 0.6; for (const [a, b] of [[-e, -e], [e, -e], [e, e], [-e, e]] as const) { h.add(rod(0.11, 2.2), WOOD, x + a, LAND + 1.1, z + b); h.add(box(0.9, 0.5, 0.05), ORANGE, x + a + 0.5, LAND + 1.9, z + b, 0.35); }
  for (const s of [-e, e]) { h.add(box(e * 2, 0.06, 0.06), WHITE, x, LAND + 1.2, z + s); h.add(box(0.06, 0.06, e * 2), WHITE, x + s, LAND + 1.2, z); }
}
/** A loop with a wandering edge, for a coast nobody drew with a ruler. */
function coast(halfW: number, halfD: number, cx: number, cz: number, wander: number, steps: number): THREE.Shape {
  const pts: THREE.Vector2[] = []; for (let i = 0; i < steps; i++) { const a = (i / steps) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** 5 + Math.abs(s) ** 5) ** (-1 / 5), w = 1 - wander * (0.5 + 0.25 * Math.sin(a * 5 + 1) + 0.25 * Math.sin(a * 11 + 4)); pts.push(new THREE.Vector2(cx + c * k * w * halfW, -(cz + s * k * w * halfD))); }
  const o = new THREE.Shape(); o.setFromPoints(pts); return o;
}
/** Flat land cut to a shape, with the turf laid by where it is, so it has no seams between plots. */
function land(shape: THREE.Shape, y: number, m: THREE.Material): THREE.Mesh {
  const g = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), at = g.attributes['position']!, uv = g.attributes['uv']!; for (let i = 0; i < uv.count; i++) uv.setXY(i, at.getX(i) / 96, at.getZ(i) / 96);
  const o = new THREE.Mesh(g, m); o.position.y = y; o.receiveShadow = true; return o;
}

/** Open country around Lowside, or dunes in Costa Plenty. Each plot steps aside when its street arrives. */
export function* buildFields(blocks: readonly Block[], kind: 'meadow' | 'dunes', leaves: THREE.Material): Generator<void, Fields> {
  const root = new THREE.Group(), rnd = seeded(kind === 'meadow' ? 19 : 23), plain = lively(), lawn = new THREE.MeshStandardMaterial({ map: texture(turf(), true), roughness: 1 }), sand = new THREE.MeshStandardMaterial({ color: 0xf0d9a4, roughness: 1 }), paint = new THREE.MeshStandardMaterial({ map: texture(boards(), true), roughness: 0.7 });
  const crowns = (spots: { x: number; z: number; s: number }[], round = 2): THREE.Mesh => { const gs = spots.flatMap(({ x, z, s }) => [[0, 3, 0, 1.5], [0.9, 2.5, 0.5, 1.05], [-0.8, 2.6, -0.4, 1.1], [0.1, 4, -0.1, 0.95]].map(([a, y, b, r]) => new THREE.IcosahedronGeometry(r! * s, round).translate(x + a! * s, LAND + y! * s, z + b! * s))), o = new THREE.Mesh(mergeGeometries(gs), leaves); o.castShadow = o.receiveShadow = true; return o; };
  const trunk = (h: Heap, x: number, z: number, s: number): void => h.add(rod(0.2 * s, 2.4 * s, 7), 0x7d5434, x, LAND + 1.2 * s, z);

  const plots: Tile[] = []; for (const [n, [i, j]] of blocks.entries()) {
    yield;
    const jumpy: [from: number, to: number, hop: number][] = [], t: Tile = { i, j, root: new THREE.Group() }, x = i * PITCH, z = j * PITCH, h = new Heap(), spin = Math.PI / 4;
    survey(h, x, z);
    // The sign faces the camera, near the front corner.
    const sx = x + 5.2, sz = z + 6.4, sign = new THREE.PlaneGeometry(6.4, 1.6), uv = sign.attributes['uv']!, row = n % SIGNS.length; for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (row + 1 - uv.getY(k)) / SIGNS.length);
    for (const e of [-2.3, 2.3]) h.add(rod(0.13, 3.4), WOOD, sx + e * Math.cos(spin), LAND + 1.7, sz - e * Math.sin(spin)); h.add(box(6.8, 2, 0.16), WOOD, sx, LAND + 2.9, sz, spin);
    const face = new THREE.Mesh(sign, paint); face.position.set(sx + 0.09, LAND + 2.9, sz + 0.09); face.rotation.y = spin; t.root.add(face);
    // Flowers grow in bunches, each bunch of one kind, big enough to see from up here.
    for (let k = 0; k < (kind === 'meadow' ? 13 : 3); k++) { const fx = x + (rnd() - 0.5) * 26, fz = z + (rnd() - 0.5) * 26, tone = PETALS[Math.floor(rnd() * PETALS.length)]!; h.add(new THREE.IcosahedronGeometry(0.5, 0).scale(1.2, 0.5, 1.2), 0x4f9438, fx, LAND + 0.08, fz, rnd() * 3); for (let q = 0; q < 5; q++) { const a = q * 1.257 + rnd(), d = q ? 0.42 : 0; h.add(new THREE.IcosahedronGeometry(0.2 + rnd() * 0.06, 0), tone, fx + Math.cos(a) * d, LAND + 0.38 + (q ? 0 : 0.14), fz + Math.sin(a) * d); } }
    if (kind === 'meadow') {
      const what = n % 4; if (what === 0 || what === 2) for (let k = 0; k < 4; k++) { const from = h.size; sheep(h, x - 6 + (k % 2) * 6 + rnd() * 2, z - 5 + Math.floor(k / 2) * 5 + rnd() * 2, rnd() * 6.28, 1.05 + rnd() * 0.25); jumpy.push([from, h.size, 0.1 + n * 0.37 + k * 0.071]); }
      else if (what === 1) digger(h, x - 4, z - 3); else bales(h, x - 2, z - 3, rnd);
      const spots = [[-12.6, -12.4], [12.4, -12.8], [-12.8, 9 + rnd() * 3]].slice(0, 2 + (n % 2)).map(([a, b]) => ({ x: x + a!, z: z + b!, s: 0.95 + rnd() * 0.45 })); for (const p of spots) trunk(h, p.x, p.z, p.s); t.root.add(crowns(spots));
    } else {
      t.root.add(land(coast(17, 17, x, z, 0.06, 48), LAND - 0.02 + n * 0.004, sand), land(coast(12.4, 12.4, x, z, 0.24, 40), LAND + 0.03, lawn));
      for (let k = 0; k < 46; k++) { const a = rnd() * 6.28, r = 5 + rnd() * 8.4, g = new THREE.ConeGeometry(0.1, 1 + rnd() * 0.7, 3); h.add(g, rnd() < 0.5 ? 0xb9b35a : 0x93a24e, x + Math.cos(a) * r, LAND + 0.5, z + Math.sin(a) * r, rnd() * 3, (rnd() - 0.5) * 0.7); }
      if (n % 2) boat(h, x - 4, z - 3); else for (const [a, b, c] of [[-5, -3, 0xf0452e], [-1.4, -5, 0x2f8fb0]] as const) { h.add(box(1.5, 0.12, 3), c, x + a, LAND + 0.2, z + b, 0.4); h.add(ball(0.42), WHITE, x + a + 1.8, LAND + 0.45, z + b); }
    }
    const all = h.mesh(plain), hop = new Float32Array(all.geometry.attributes['position']!.count); let corner = 0; (all.userData['parts'] as Part[]).forEach((p, k) => { hop.fill(jumpy.find(([a, b]) => k >= a && k < b)?.[2] ?? 0, corner, corner + p.corners); corner += p.corners; }); all.geometry.setAttribute('hop', new THREE.BufferAttribute(hop, 1));
    t.root.add(all); root.add(t.root); plots.push(t);
  }
  yield;

  if (kind === 'meadow') {
    // The land itself runs far past the last street, and ends in a beach just before the jetty.
    const cx = -45, cz = -61; root.add(land(coast(166, 139, cx, cz, 0.05, 160), SAND, sand), land(coast(163, 136.6, cx, cz, 0.05, 160), LAND, lawn));
    const spots: { x: number; z: number; s: number }[] = [], h = new Heap(); while (spots.length < 120) { const x = cx + (rnd() - 0.5) * 290, z = cz + (rnd() - 0.5) * 240; if (Math.max(Math.abs(x), Math.abs(z)) > 82 && !PLOT_AT.some(([a, b]) => Math.hypot(x - a * PITCH, z - b * PITCH) < 19) && Math.sin(x * 0.05) + Math.cos(z * 0.06) > -0.1) spots.push({ x, z, s: 1.1 + rnd() * 0.9 }); }
    for (const p of spots) trunk(h, p.x, p.z, p.s); for (let k = 0; k < 14; k++) sheep(h, -96 - rnd() * 40, -20 - rnd() * 70, rnd() * 6.28, 1.3); root.add(crowns(spots, 1), h.mesh(plain));
  }
  return { root, plots, lawn };
}
