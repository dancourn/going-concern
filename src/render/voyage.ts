import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { settings } from '../settings';
import type { CityId, Outfit } from '../sim/types';
import { setRims } from './cinema';
import { figure, type Figure } from './figures';
import { LEVEL, type Sea } from './sea';
import { canvas, texture } from './textures';

export type Style = 0 | 1 | 2;
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ---- the shipyard ----
type Stuff = 'paint' | 'metal' | 'glow' | 'sign';
const box = (w: number, h: number, d: number, r = 0.12): THREE.BufferGeometry => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), rod = (r: number, h: number, n = 8, top = r): THREE.BufferGeometry => new THREE.CylinderGeometry(top, r, h, n), ring = (r: number, t: number, n = 20): THREE.BufferGeometry => new THREE.TorusGeometry(r, t, 8, n), ball = (r: number): THREE.BufferGeometry => new THREE.SphereGeometry(r, 12, 10);
/** A side view (forward, up), made solid. */
const side = (points: [number, number][], w: number, b = 0.1): THREE.BufferGeometry => new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth: w - b * 2, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2 }).translate(0, 0, -w / 2 + b).rotateY(-Math.PI / 2);
/** Collects painted parts. However many go in, one piece comes out for each kind of stuff. */
class Kit {
  private readonly piles: Record<Stuff, THREE.BufferGeometry[]> = { paint: [], metal: [], glow: [], sign: [] };
  /** `tone` is a color, or a way to pick one for each point. */
  add(stuff: Stuff, g: THREE.BufferGeometry, tone: number | ((p: THREE.Vector3, c: THREE.Color) => void), x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): this {
    const o = g.index ? g.toNonIndexed() : g, at = o.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1))).attributes['position']!, tint = new Float32Array(at.count * 3), c = new THREE.Color(), p = V(0, 0, 0);
    for (let i = 0; i < at.count; i++) { if (typeof tone === 'number') c.setHex(tone); else tone(p.fromBufferAttribute(at, i), c); c.toArray(tint, i * 3); }
    o.setAttribute('color', new THREE.BufferAttribute(tint, 3)); if (stuff !== 'sign') o.deleteAttribute('uv'); this.piles[stuff].push(o); return this;
  }
  /** The same thing on both sides. */
  pair(stuff: Stuff, g: () => THREE.BufferGeometry, tone: number, x: number, y: number, z: number): this { return this.add(stuff, g(), tone, x, y, z).add(stuff, g(), tone, -x, y, z); }
  build(m: Partial<Record<Stuff, THREE.Material>>, root: THREE.Object3D): void { for (const [stuff, pile] of Object.entries(this.piles) as [Stuff, THREE.BufferGeometry[]][]) { if (!pile.length) continue; const o = new THREE.Mesh(mergeGeometries(pile), m[stuff]!); o.castShadow = stuff !== 'sign'; o.receiveShadow = true; root.add(o); } }
}
/** A net of points, made into a smooth surface. */
function sheet(rows: THREE.Vector3[][], flip: boolean): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry().setFromPoints(rows.flat()), n = rows[0]!.length, idx: number[] = [];
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; if (flip) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1); }
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** The bow points to +z and the water stands at 0. `mid` is how high the side is, `bow` and `stern` how much it climbs at the ends, `deck` how high you stand. Each coat of paint goes up `to` a height that may depend on the rim. */
interface Hull { long: number; wide: number; mid: number; bow: number; stern: number; deck: number; rake: number; planks: number; rim: number; coats: [tone: number, to: (rim: number) => number][]; rust?: boolean }
const RUST = new THREE.Color(0x8a4a26);
function hull(k: Kit, h: Hull): void {
  const half = (t: number): number => (h.wide / 2) * (t > 0.52 ? Math.max(0.02, 1 - ((t - 0.52) / 0.48) ** 2.5) : t < 0.1 ? 0.84 + 0.16 * Math.sqrt(1 - ((0.1 - t) / 0.1) ** 2) : 1), rim = (t: number): number => h.mid + h.bow * Math.max(0, (t - 0.45) / 0.55) ** 2 + h.stern * Math.max(0, (0.3 - t) / 0.3) ** 2;
  const at = (t: number, y: number, s: number, inset = 0): THREE.Vector3 => { const up = Math.min(1, Math.max(0, (y + 1) / (rim(t) + 1))), lean = 0.1 + 0.55 * t ** 4; return V(s * Math.max(0.01, half(t) * (1 - lean * (1 - up) ** 1.6) - inset), y, -h.long / 2 + h.long * t + h.rake * up * t ** 8 - inset * t ** 8 * 1.5); };
  const ts = Array.from({ length: 41 }, (_, i) => 1 - (1 - i / 40) ** 1.25), coat = (color: number) => (p: THREE.Vector3, c: THREE.Color): void => { c.setHex(color); if (h.rust) c.lerp(RUST, Math.max(0, Math.min(0.85, Math.sin(p.z * 1.7 + 0.8) * Math.sin(p.z * 4.1 + p.y * 3 + p.x) * 1.5 - 0.35 + Math.max(0, 0.5 - p.y) * 0.5))); };
  let lo = (_: number): number => -1;
  for (const [color, hi] of h.coats) {
    for (const s of [-1, 1]) k.add('paint', sheet(ts.map((t) => Array.from({ length: 5 }, (_, j) => at(t, lo(rim(t)) + ((hi(rim(t)) - lo(rim(t))) * j) / 4, s))), s > 0), coat(color));
    k.add('paint', sheet([-1, -0.5, 0, 0.5, 1].map((s) => [lo, hi].map((y) => { const p = at(0, y(rim(0)), 1); return V(p.x * s, p.y, p.z); })), true), coat(color)); lo = hi;
  }
  const edge = (t: number, s: number, inset: number, y = rim(t) + 0.03): THREE.Vector3 => at(t, rim(t), s, inset).setY(y);
  for (const s of [-1, 1]) k.add('paint', sheet(ts.map((t) => [edge(t, s, 0), edge(t, s, 0.2)]), s > 0), h.rim).add('paint', sheet(ts.map((t) => [edge(t, s, 0.2), edge(t, s, 0.2, h.deck)]), s > 0), h.rim);
  k.add('paint', sheet(ts.map((t) => [edge(t, -1, 0.2, h.deck), edge(t, 1, 0.2, h.deck)]), false), h.planks).add('paint', box(half(0) * 2 - 0.1, rim(0) - h.deck + 0.06, 0.2, 0.05), h.rim, 0, (rim(0) + h.deck) / 2, -h.long / 2 + 0.14);
}
/** Posts and two bars through these points. */
function rail(k: Kit, stuff: Stuff, tone: number, high: number, points: [number, number, number][]): void {
  points.forEach(([x, y, z], i) => {
    k.add(stuff, rod(0.05, high, 6), tone, x, y + high / 2, z); const q = points[i + 1]; if (!q) return;
    const a = V(x, y, z), b = V(...q), mid = a.clone().add(b).multiplyScalar(0.5), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()));
    for (const [up, r] of [[high, 0.07], [high * 0.5, 0.04]] as const) k.add(stuff, rod(r, a.distanceTo(b), 6), tone, mid.x, mid.y + up, mid.z, e.x, e.y, e.z);
  });
}
/** A string of little flags between two points. */
function bunting(k: Kit, a: THREE.Vector3, b: THREE.Vector3, n: number, sag: number): void {
  const mid = a.clone().add(b).multiplyScalar(0.5), line = new THREE.QuadraticBezierCurve3(a, mid.setY(mid.y - sag * 2), b); k.add('paint', new THREE.TubeGeometry(line, 12, 0.025, 4), 0x3a3a44);
  for (let i = 0; i < n; i++) { const p = line.getPoint((i + 0.5) / n); k.add('paint', new THREE.ConeGeometry(0.2, 0.42, 3).scale(1, 1, 0.12).rotateX(Math.PI), [0xf0452e, 0xffc531, 0x2f9fb0, 0xfff3dc, 0x6fae4a][i % 5]!, p.x, p.y - 0.22, p.z, 0, Math.PI / 2, 0); }
}
/** The family crest. It lies along z. */
function hotdog(k: Kit, stuff: Stuff, tones: [number, number, number], size: number, x: number, y: number, z: number): void {
  const lie = (r: number, l: number): THREE.BufferGeometry => new THREE.CapsuleGeometry(r * size, l * size, 6, 14).rotateX(Math.PI / 2);
  for (const s of [-1, 1]) k.add(stuff, lie(0.3, 1), tones[0], x + s * 0.2 * size, y, z, 0, 0, s * 0.3); k.add(stuff, lie(0.2, 1.35), tones[1], x, y + 0.2 * size, z);
  k.add(stuff, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 11 }, (_, i) => V(Math.sin(i * 1.57) * 0.11 * size, 0, (i / 10 - 0.5) * 1.5 * size))), 40, 0.055 * size, 6), tones[2], x, y + 0.4 * size, z);
}

/** The name and the flag share one picture: the name on top, the flag below it. */
const NAMES = ['PROBABLY FINE', 'S.S. SOLVENT', 'WIENER TAKES ALL'] as const;
function signs(style: Style): THREE.CanvasTexture {
  return texture(canvas(1024, 512, (c) => {
    const [back, ink] = ([['#efe2c4', '#b8321f'], ['#1f2f57', '#ffd27a'], ['#fffaf0', '#1f2f57']] as const)[style], font = (size: number): string => `${size}px ${style === 1 ? '"Alfa Slab One"' : '"Bagel Fat One"'}`; c.fillStyle = back; c.fillRect(0, 0, 1024, 192); c.fillStyle = ink; c.textBaseline = 'middle';
    c.font = font(150); c.font = font(150 * Math.min(1, 940 / c.measureText(NAMES[style]).width)); let x = (1024 - c.measureText(NAMES[style]).width) / 2;
    // The ferry's name was painted by hand, on a windy day.
    for (const [i, ch] of [...NAMES[style]].entries()) { const w = c.measureText(ch).width; c.save(); c.translate(x + w / 2, 100); if (style === 0) { c.rotate(Math.sin(i * 2.7) * 0.09); c.translate(0, Math.sin(i * 4.1) * 9); } c.fillText(ch, -w / 2, 0); c.restore(); x += w; }
    c.fillStyle = '#ffc531'; c.fillRect(0, 192, 512, 320); c.lineCap = 'round'; const bun = (tone: string, w: number, y: number, l: number): void => { c.strokeStyle = tone; c.lineWidth = w; c.beginPath(); c.moveTo(256 - l, y); c.quadraticCurveTo(256, y + 26, 256 + l, y); c.stroke(); };
    bun('#b86a2c', 112, 356, 120); bun('#d8893f', 88, 366, 118); bun('#c8372a', 54, 338, 142); c.strokeStyle = '#fff3a0'; c.lineWidth = 14; c.beginPath(); for (let i = 0; i <= 40; i++) c.lineTo(122 + i * 6.7, 342 + Math.sin(i * 0.9) * 13); c.stroke();
  }), true);
}
const NAMEPLATE = [0, 0.625, 1, 1] as const, BANNER = [0, 0, 0.5, 0.625] as const;
const plate = (w: number, h: number, [u0, v0, u1, v1]: readonly [number, number, number, number], nx = 1, ny = 1): THREE.BufferGeometry => { const g = new THREE.PlaneGeometry(w, h, nx, ny), uv = g.attributes['uv']!; for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i)); return g; };

/** Where you stand, where the luggage goes, where the smoke comes out and where the flag flies. */
interface Fit { stand: THREE.Vector3; hold: THREE.Vector3; funnels: THREE.Vector3[]; pole: THREE.Vector3 }
const CREAM = 0xfff3dc, WHITE = 0xf8f6f0, NAVY = 0x1f2f57, RED = 0xe8432e, YELLOW = 0xffc531, TEAL = 0x2f9fb0, TEAK = 0xc88a4c, INK = 0x232946, PANE = 0x35586a, DARK = 0x1d3340, GOLD = 0xf0b848, BRIGHT = 0xffe9b8, CHROME = 0xe8ecf0;
const panes = (k: Kit, x: number, y: number, zs: number[], w: number, h: number): void => { for (const z of zs) k.pair('glow', () => box(0.1, h, w, 0.05), PANE, x, y, z); };

/** Forty years old, twice repaired. */
function ferry(k: Kit): Fit {
  hull(k, { long: 14, wide: 5.2, mid: 1.75, bow: 1.25, stern: 0.3, deck: 1.15, rake: 0.5, planks: 0xb98a5c, rim: CREAM, rust: true, coats: [[0x4a3a40, () => 0.3], [0xd8503a, (r) => r - 0.42], [CREAM, (r) => r]] });
  k.add('paint', box(3.9, 2.1, 5.4, 0.3), CREAM, 0, 2.15, 1).add('paint', box(4.5, 0.26, 6.1, 0.13), TEAL, 0, 3.28, 1).add('paint', box(2.9, 1.8, 2.3, 0.28), 0x8fd0c0, 0, 4.25, 2.1).add('paint', box(3.5, 0.26, 2.9, 0.13), RED, 0, 5.24, 2.15, 0.04, 0, 0.03);
  for (const z of [-0.7, 1, 2.7]) k.pair('paint', () => box(0.08, 1.05, 1.15, 0.04), WHITE, 1.94, 2.35, z); panes(k, 1.96, 2.35, [-0.7, 1, 2.7], 0.95, 0.85); for (const [y, r] of [[2.4, 0.5], [2.3, -0.5]] as const) k.add('paint', box(0.12, 0.24, 1.4, 0.05), 0x9a6a3c, 2.05, y, 1, r);
  for (const x of [-0.7, 0.7]) k.add('glow', box(1.05, 0.85, 0.1, 0.05), PANE, x, 4.45, 3.24); panes(k, 1.45, 4.45, [2.1], 1.3, 0.8); k.add('glow', box(1.5, 0.75, 0.1, 0.05), PANE, 0, 4.45, 0.95);
  k.add('paint', box(1.05, 1.7, 0.1, 0.05), TEAL, 0.75, 2.02, -1.74).add('glow', rod(0.24, 0.1, 18).rotateX(Math.PI / 2), PANE, 0.75, 2.4, -1.78).add('paint', ring(0.42, 0.13), RED, -0.95, 2.35, -1.82);
  k.add('paint', rod(0.86, 2.5, 26, 0.76), YELLOW, 0.35, 4.55, -0.55, -0.12, 0, 0.05).add('paint', rod(0.8, 0.5, 26, 0.82), INK, 0.3, 5.75, -0.69, -0.12, 0, 0.05).add('paint', rod(0.84, 0.34, 26, 0.82), CREAM, 0.35, 4.95, -0.6, -0.12, 0, 0.05).add('paint', box(0.7, 0.6, 0.08, 0.03), 0xb0622e, 0.25, 4.2, -1.36, -0.12, 0, 0.2);
  for (const z of [-4.6, -2.3, 0, 2.3]) k.pair('paint', () => ring(0.42, 0.19, 18).rotateY(Math.PI / 2), 0x24252c, 2.66, 0.95, z);
  k.add('paint', rod(0.09, 3.1, 8, 0.05), 0x7a5236, 0, 6.7, 1.7, -0.06, 0, 0.05).add('glow', ball(0.2), BRIGHT, -0.08, 8.35, 1.6).add('glow', ball(0.2), BRIGHT, 0, 3, -1.9); bunting(k, V(-0.05, 7.9, 1.6), V(0, 3.2, 6.6), 8, 0.35); bunting(k, V(-0.05, 7.9, 1.6), V(0, 3.4, -6.5), 11, 0.7);
  k.add('paint', box(1.3, 1, 1.2, 0.08), 0xb07a44, -0.7, 1.7, 4.6, 0, 0.3).add('paint', ring(0.45, 0.14), 0xe2c48c, 0.9, 1.32, 5.1, Math.PI / 2);
  for (const s of [-1, 1]) k.add('sign', plate(4.4, 0.83, NAMEPLATE), WHITE, s * 2.27, 3.75, 0.9, 0, (s * Math.PI) / 2).add('paint', box(0.1, 0.98, 4.55, 0.04), 0x9a6a3c, s * 2.2, 3.75, 0.9); k.add('sign', plate(3.6, 0.675, NAMEPLATE), WHITE, 0, 1.05, -7.08, 0, Math.PI);
  rail(k, 'paint', WHITE, 0.62, [[2.3, 1.75, -2.4], [2.35, 1.75, -4.4], [2.1, 2, -6.7], [0, 2.05, -6.85], [-2.1, 2, -6.7], [-2.35, 1.75, -4.4], [-2.3, 1.75, -2.4]]);
  return { stand: V(-1, 1.15, -5.3), hold: V(0.95, 1.15, -4.7), funnels: [V(0.28, 6, -0.7)], pole: V(0, 2.1, -6.85) };
}
/** It has a dress code. */
function liner(k: Kit): Fit {
  hull(k, { long: 15, wide: 5.2, mid: 2.35, bow: 1.15, stern: 0.35, deck: 1.85, rake: 0.75, planks: TEAK, rim: WHITE, coats: [[0xc8372a, () => 0.35], [NAVY, (r) => r - 0.5], [WHITE, (r) => r]] });
  for (let i = 0; i < 8; i++) { const z = -5.6 + i * 1.15; k.pair('glow', () => rod(0.2, 0.1, 16).rotateZ(Math.PI / 2), PANE, 2.55, 1.25, z).pair('metal', () => ring(0.23, 0.05, 18).rotateY(Math.PI / 2), GOLD, 2.57, 1.25, z); }
  for (const [w, h, d, z, y] of [[4.5, 1.2, 8.6, 0.4, 2.45], [3.9, 1.15, 6.8, 0.5, 3.8], [3.2, 1.1, 2.4, 2.4, 5.1]] as const) k.add('paint', box(w, h, d, 0.22), WHITE, 0, y, z).add('paint', box(w + 0.55, 0.16, d + 0.6, 0.08), TEAK, 0, y + h / 2 + 0.06, z);
  const row = (n: number, a: number, b: number): number[] => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1)); panes(k, 2.26, 2.5, row(9, -3.2, 4), 0.5, 0.56); panes(k, 1.96, 3.85, row(7, -2.2, 3.2), 0.5, 0.52); panes(k, 1.62, 5.2, [1.9, 2.9], 0.7, 0.5);
  for (const x of [-1, 0, 1]) k.add('glow', box(0.85, 0.55, 0.1, 0.05), PANE, x, 5.2, 3.62); for (const x of [-1.4, 1.4]) k.add('glow', box(0.8, 0.6, 0.1, 0.05), PANE, x, 2.55, -3.92).add('glow', ball(0.17), BRIGHT, x, 3.2, -4.05); k.add('paint', box(1, 1.1, 0.1, 0.05), NAVY, 0, 2.4, -3.94).add('paint', box(3.6, 0.2, 2.7, 0.1), NAVY, 0, 5.75, 2.4);
  const funnels = [0.2, -2.2].map((z) => { k.add('paint', rod(0.8, 2.4, 26, 0.74), RED, 0, 5.5, z, -0.14).add('paint', rod(0.79, 0.36, 26, 0.78), WHITE, 0, 5.95, z - 0.06, -0.14).add('paint', rod(0.76, 0.6, 26, 0.8), INK, 0, 6.6, z - 0.15, -0.14); return V(0, 6.95, z - 0.2); });
  for (const z of [-2, 0.4, 2.8]) k.pair('paint', () => new THREE.CapsuleGeometry(0.36, 1.1, 5, 12).rotateX(Math.PI / 2).scale(1, 0.75, 1), 0xff8a34, 2.38, 4, z).pair('paint', () => box(0.46, 0.12, 1.5, 0.05), WHITE, 2.38, 4.2, z);
  k.add('paint', rod(0.08, 2.6, 8, 0.05), 0xd8b070, 0, 7, 3).add('glow', ball(0.17), BRIGHT, 0, 8.35, 3); bunting(k, V(0, 8, 3), V(0, 3.7, 7.4), 9, 0.3); bunting(k, V(0, 8, 3), V(0, 4.3, -7), 17, 0.5);
  rail(k, 'paint', WHITE, 0.6, [[2.35, 2.35, -4], [2.35, 2.4, -5.6], [2.1, 2.65, -7.15], [0, 2.7, -7.35], [-2.1, 2.65, -7.15], [-2.35, 2.4, -5.6], [-2.35, 2.35, -4]]);
  k.add('sign', plate(3.5, 0.656, NAMEPLATE), WHITE, 0, 1.4, -7.58, 0, Math.PI); for (const s of [-1, 1]) k.add('sign', plate(3.4, 0.64, NAMEPLATE), WHITE, s * 1.68, 6.4, 2.4, 0, (s * Math.PI) / 2).add('paint', box(0.1, 0.74, 3.5, 0.04), GOLD, s * 1.6, 6.4, 2.4);
  return { stand: V(-1, 1.85, -5.9), hold: V(0.95, 1.85, -5.3), funnels, pole: V(0, 2.75, -7.35) };
}
/** Nobody needs this. */
function yacht(k: Kit): Fit {
  hull(k, { long: 16, wide: 5, mid: 1.9, bow: 1.1, stern: 0.1, deck: 1.4, rake: 1.2, planks: 0xd89a58, rim: WHITE, coats: [[NAVY, () => 0.32], [GOLD, () => 0.46], [WHITE, (r) => r]] });
  for (const z of [-3, 0.2]) k.pair('glow', () => box(0.14, 0.42, 2.4, 0.07), DARK, 2.44, 1.2, z);
  k.add('paint', side([[-3.9, 0], [4.4, 0], [2.7, 1.55], [-4.3, 1.55]], 4, 0.2), WHITE, 0, 1.45, 0.4).add('glow', side([[-3.4, 0], [3.75, 0], [2.9, 0.78], [-3.65, 0.78]], 4.12, 0.08), DARK, 0, 1.95, 0.4).add('paint', side([[-4.9, 0], [3.1, 0], [2.8, 0.2], [-5.1, 0.2]], 4.5, 0.08), WHITE, 0, 3.12, 0.4).add('metal', side([[-4.95, 0], [3.2, 0], [3.2, 0.1], [-4.95, 0.1]], 4.56, 0.03), GOLD, 0, 3.05, 0.4);
  k.add('paint', side([[-2.4, 0], [2.3, 0], [1, 1.25], [-2.7, 1.25]], 3, 0.18), WHITE, 0, 3.3, 0.2).add('glow', side([[-2.1, 0], [1.85, 0], [1.15, 0.68], [-2.3, 0.68]], 3.12, 0.08), DARK, 0, 3.65, 0.2).add('paint', side([[-3.5, 0], [1.5, 0], [1.2, 0.18], [-3.6, 0.18]], 3.4, 0.07), WHITE, 0, 4.58, 0.2);
  k.pair('paint', () => side([[-0.5, 0], [0.5, 0], [-0.3, 1.5], [-0.9, 1.5]], 0.28, 0.08), WHITE, 1.3, 4.7, -1.4).add('paint', box(2.9, 0.22, 0.85, 0.1), WHITE, 0, 6.2, -2); hotdog(k, 'metal', [GOLD, 0xffd878, 0xfff0b8], 1.25, 0, 6.72, -1.9);
  k.add('paint', box(2.6, 0.24, 1.6, 0.11), 0xfff0d8, 0, 1.75, 5.4).add('paint', rod(0.05, 2, 6), WHITE, 0, 2.7, 5.2).add('paint', new THREE.ConeGeometry(1.35, 0.6, 10), RED, 0, 3.85, 5.2).add('paint', new THREE.ConeGeometry(0.72, 0.34, 10), CREAM, 0, 4.03, 5.2);
  k.add('paint', rod(0.05, 1.6, 6), WHITE, 0.95, 5.6, 0.6).add('glow', ball(0.15), BRIGHT, 0.95, 6.45, 0.6); for (const x of [-1.5, 0, 1.5]) k.add('glow', ball(0.13), BRIGHT, x, 3.05, -4.3);
  rail(k, 'metal', CHROME, 0.6, [[2.25, 1.9, -4], [2.25, 1.9, -5.8], [2.05, 1.95, -7.6], [0, 1.98, -7.85], [-2.05, 1.95, -7.6], [-2.25, 1.9, -5.8], [-2.25, 1.9, -4]]);
  k.add('sign', plate(3.5, 0.656, NAMEPLATE), WHITE, 0, 1.12, -8.08, 0, Math.PI); for (const s of [-1, 1]) k.add('sign', plate(3.1, 0.58, NAMEPLATE), WHITE, s * 2.27, 3.6, -2.1, 0, (s * Math.PI) / 2).add('metal', box(0.08, 0.68, 3.22, 0.03), GOLD, s * 2.2, 3.6, -2.1);
  return { stand: V(-1.1, 1.4, -6.3), hold: V(0.9, 1.4, -5.7), funnels: [], pole: V(0, 2, -7.85) };
}

export interface Ship { root: THREE.Group; fit: Fit; /** Waves the flag and lights the lamps. `light` runs from 0 by day to 1 at night. */ tick(time: number, light: number): void; dispose(): void }
const paints = (): Record<'paint' | 'metal', THREE.Material> => ({ paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.9 }) });
/** Your ship: 0 a rusty ferry, 1 a proper liner, 2 a yacht. The bow points to +z, and the model's y = 0 is the surface of the water. */
export function ship(style: Style): Ship {
  const root = new THREE.Group(), k = new Kit(), map = signs(style), fit = [ferry, liner, yacht][style]!(k);
  const m = { ...paints(), glow: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, emissive: 0xffb45a, emissiveIntensity: 0 }), sign: new THREE.MeshStandardMaterial({ map, roughness: 0.6, side: THREE.DoubleSide }) };
  k.add('paint', rod(0.06, 2, 8), WHITE, fit.pole.x, fit.pole.y + 0.9, fit.pole.z, -0.22).build(m, root);
  const flag = new THREE.Mesh(plate(1.7, 1.06, BANNER, 10, 2).translate(0.85, 0, 0).rotateY(Math.PI / 2), m.sign), cloth = flag.geometry.attributes['position'] as THREE.BufferAttribute, flat = cloth.clone(); flag.position.set(fit.pole.x, fit.pole.y + 1.35, fit.pole.z - 0.34); flag.frustumCulled = false; root.add(flag);
  return {
    root, fit,
    tick(time, light) { m.glow.emissiveIntensity = light * (style === 2 ? 1 : 2.2); for (let i = 0; i < cloth.count; i++) { const far = -flat.getZ(i), sway = Math.sin(far * 3.4 - time * 7) * 0.16 * far; cloth.setX(i, sway); cloth.setY(i, flat.getY(i) - far * 0.12 + sway * 0.3); } cloth.needsUpdate = true; },
    dispose() { root.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); for (const x of Object.values(m)) x.dispose(); map.dispose(); },
  };
}

// ---- what you take along ----
interface Bag { w: number; h: number; d: number; x: number; y: number; z: number }
/** The better the suit, the more there is to carry. */
const LUGGAGE: Record<Outfit | 'you-linen', { tones: [body: number, trim: number]; bags: Bag[] }> = {
  'you-wrinkled': { tones: [0xc99a5e, 0xe8d3a0], bags: [{ w: 1.1, h: 0.85, d: 0.9, x: 0, y: 0, z: 0 }] },
  'you-pressed': { tones: [0xa8562c, 0x5a3420], bags: [{ w: 1.25, h: 0.9, d: 0.45, x: 0, y: 0, z: 0 }] },
  'you-tailored': { tones: [NAVY, GOLD], bags: [{ w: 1.3, h: 1.1, d: 0.5, x: 0, y: 0, z: 0.35 }, { w: 1.05, h: 0.8, d: 0.45, x: 0.05, y: 0, z: -0.25 }, { w: 0.75, h: 0.5, d: 0.4, x: 0, y: 1.1, z: 0.35 }] },
  'you-linen': { tones: [0xf2dfb8, 0xa8562c], bags: [{ w: 1.6, h: 0.8, d: 1.1, x: 0, y: 0, z: 0 }, { w: 1.45, h: 0.7, d: 1, x: 0.05, y: 0.8, z: 0 }, { w: 1.25, h: 0.62, d: 0.9, x: -0.05, y: 1.5, z: 0 }, { w: 1, h: 0.52, d: 0.75, x: 0.06, y: 2.12, z: 0 }, { w: 0.7, h: 0.42, d: 0.6, x: 0, y: 2.64, z: 0 }] },
};
/** You, in fewer pieces: eyes, brows and teeth become one, because nobody counts eyelashes from a seagull's distance. */
function passenger(outfit: Outfit): Figure {
  const f = figure(outfit), k = new Kit(), paint = paints().paint, loose: THREE.Mesh[] = []; f.root.updateMatrixWorld(true); const home = f.head.matrixWorld.clone().invert();
  f.head.traverse((o) => { if (o instanceof THREE.Mesh) loose.push(o); });
  for (const o of loose) { const m = o.material as THREE.MeshPhysicalMaterial; if (!m.transparent) { const g = (o.geometry as THREE.BufferGeometry).clone().applyMatrix4(home.clone().multiply(o.matrixWorld)); k.add('paint', g, m.color.getHex()); } o.removeFromParent(); o.geometry.dispose(); m.dispose(); }
  k.build({ paint }, f.head); f.root.traverse((o) => { o.castShadow = o instanceof THREE.SkinnedMesh; }); return f;
}

// ---- the film ----
/** The camera orbits a point. `lift` pushes the subject up the screen. */
export interface Shot { at: THREE.Vector3; turn: number; pitch: number; dist: number; fov: number; lift: number }
/** A crossing: who sails where, dressed how, and in what style: 0 ferry, 1 liner, 2 yacht. */
export interface Passage { from: CityId; to: CityId; outfit: Outfit; style: Style }
/** What the stage lends the voyage. */
export interface Helm {
  /** Looks from here until the next call. */
  look(shot: Shot): void;
  /** Where the camera is now, and where it rests in the city that is standing now. */
  now(): Shot; rest(): Shot;
  /** Takes the old city away and puts the new one up. Called once, in the middle of the open sea. Resolves when the new city is ready to be seen. */
  swap(): Promise<void>;
  /** Runs `step` with 0 to 1 for this many seconds, and never finishes before the next frame. A tap makes the whole voyage hurry. */
  tween(seconds: number, step: (k: number) => void): Promise<void>;
  /** The time of day, 0 to 24. */
  hour(h: number): void;
  /** Fits the shadows to this spot, or to the whole city again. */
  shade(spot: { x: number; z: number; radius: number } | null): void;
  /** How much of the street's drifting haze there is, 0 to 1. Out at sea there is none. */
  haze(k: number): void;
  cue(sound: 'horn' | 'gull' | 'splash' | 'bell' | 'anchor'): void;
}

/** Where your ship ties up in Lowside. In Costa it is the shore's BERTH, and the basin below ends exactly there. */
const JETTY = { x: 30, z: 82 };
type Lane = [x: number, z: number][];
/** The way out of each city and the way in. At sea the bow always points a little north of west, so the two halves fit together. */
const COURSE = -Math.PI / 2 - 0.09;
const OUT: Record<CityId, Lane> = { lowside: [[30, 82], [0, 83], [-50, 94], [-110, 102], [-400, 75.9]], costa: [[40, 66], [-20, 68], [-80, 66], [-140, 61], [-430, 34.8]] };
const IN: Record<CityId, Lane> = { lowside: [[250, 104], [160, 93], [80, 83], [30, 82]], costa: [[100, 130], [50, 92], [0, 70], [-60, 64]] };
/** Costa's basin has streets all around it once the port opens. So nobody ever sees the way in: the ship slips between the quay and the open sea while neither is in the picture. To get out of it, the ship falls LAG metres behind the camera. */
const BASIN: Lane = [[-36, -31], [-27.5, -31]], CREEP = 8.5, SLIP_OUT = 2.4, LAG = 66, SLIP_IN = 3.3;
/** Seconds: when the world is swapped, and how long the arrival takes. Going home takes less, because everybody already knows the way. */
const NIGHT = 7, DAWN = 5.6, BRISK = 0.62, CRUISE = 28, FAR = 640;

/** A smooth line through these keys, standing still at both ends. */
const line = (keys: [number, number][]): ((t: number) => number) => {
  const slope = keys.map(([, v], i) => { const a = keys[i - 1], b = keys[i + 1]; if (!a || !b || (v - a[1]) * (b[1] - v) <= 0) return 0; return (b[1] - a[1]) / (b[0] - a[0]); });
  return (t) => { const i = Math.min(keys.length - 2, Math.max(0, keys.findIndex((k) => k[0] > t) - 1)), n = t >= keys.at(-1)![0] ? keys.length - 2 : i, [t0, v0] = keys[n]!, [t1, v1] = keys[n + 1]!, d = t1 - t0, k = Math.min(1, Math.max(0, (t - t0) / d)); return v0 + (3 * k * k - 2 * k ** 3) * (v1 - v0) + (k ** 3 - 2 * k * k + k) * d * slope[n]! + (k ** 3 - k * k) * d * slope[n + 1]!; };
};
const smooth = (a: number, b: number, t: number): number => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); }, mix = (a: number, b: number, k: number): number => a + (b - a) * k;
/** The camera around the ship: seconds, turn, pitch, distance, lens. */
type Look = [t: number, turn: number, pitch: number, dist: number, fov: number];
const track = (keys: Look[]): ((t: number) => [number, number, number, number]) => { const [turn, pitch, dist, fov] = [1, 2, 3, 4].map((i) => line(keys.map((k) => [k[0], i === 3 ? Math.log(k[3]) : k[i]!]))) as [(t: number) => number, (t: number) => number, (t: number) => number, (t: number) => number]; return (t) => [turn(t), pitch(t), Math.exp(dist(t)), fov(t)]; };

const DUSK = line([[0, 14.4], [2.2, 16.4], [3.6, 17.9], [4.8, 19.1], [5.8, 19.8], [NIGHT, 21.6]]), DAY = line([[0, 21.6], [0.7, 27.8], [1.5, 30.8], [2.8, 33], [DAWN, 38.4]]);
const AT_SEA: [number, number, number, number] = [2.2, 0.085, 34, 48];
type Sight = 'whale' | 'fish' | 'duck';
const SIGHTS: Sight[] = ['whale', 'fish', 'duck'];
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), LEAP = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), S = new THREE.Vector3(), PUFFS = 44, GULLS = 6;

/** The whole crossing, from one street to the other, without a cut. */
export class Voyage {
  readonly root = new THREE.Group();
  private readonly boat: Ship; private readonly you: Figure; private readonly afloat = new THREE.Group(); private readonly jetty = new THREE.Group();
  private readonly stuff = { ...paints(), sky: new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, opacity: 0 }), cloud: new THREE.MeshStandardMaterial({ roughness: 1 }) };
  private readonly bags: THREE.InstancedMesh; private readonly puffs: THREE.InstancedMesh; private readonly gulls: THREE.InstancedMesh; private readonly wings: THREE.InstancedMesh; private readonly sight: THREE.InstancedMesh; private readonly moon: THREE.Mesh;
  private readonly kind = SIGHTS[Math.floor(Math.random() * SIGHTS.length)]!;
  private readonly pace: number; private readonly shot: Shot = { at: V(0, 0, 0), turn: 0, pitch: 0, dist: 1, fov: 24, lift: 0 };
  /** How far the world has been slid along with the ship, on top of what the ship really sailed. */
  private readonly slide = new THREE.Vector2(); private readonly shift0: THREE.Vector2;
  private hourNow = 14.4; private push = 0; private rough = 0; private loaded = 0; private clock = -9; private heard = 0;

  constructor(private readonly p: Passage, private readonly sea: Sea) {
    this.pace = p.to === 'lowside' ? BRISK : 1; this.shift0 = sea.shift.clone(); this.boat = ship(p.style); this.you = passenger(p.outfit); setRims(0xffd0a0, 0xa8c4ff, 0.3);
    const { fit } = this.boat, { tones, bags } = LUGGAGE[p.outfit], { w, h, d } = bags[0]!, add = (o: THREE.Object3D, to: THREE.Object3D = this.root) => { o.frustumCulled = false; to.add(o); return o; };
    this.you.root.scale.multiplyScalar(1.22); this.you.root.position.copy(fit.stand); this.you.root.rotation.y = Math.PI - 0.5; this.you.head.rotation.y = 0.25; this.boat.root.add(this.you.root); this.afloat.add(this.boat.root); this.root.add(this.afloat, this.jetty);
    const one = (k: Kit): THREE.BufferGeometry => { const g = new THREE.Group(); k.build(this.stuff, g); return (g.children[0] as THREE.Mesh).geometry; }, many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, shadow: boolean): THREE.InstancedMesh => { const o = new THREE.InstancedMesh(g, m, n); o.castShadow = shadow; o.receiveShadow = true; o.frustumCulled = false; return o; };
    // Every bag is the first one, stretched.
    const bag = new Kit().add('paint', box(w, h, d, 0.1), tones[0], 0, h / 2, 0); for (const x of [-0.3, 0.3]) bag.add('paint', box(0.1, h + 0.05, d + 0.05, 0.03), tones[1], x * w, h / 2, 0); bag.add('paint', box(w * 0.3, 0.1, 0.1, 0.04), tones[1], 0, h + 0.06, 0); this.bags = many(one(bag), this.stuff.paint, bags.length, true); this.boat.root.add(this.bags);
    this.puffs = many(new THREE.IcosahedronGeometry(1, 2), this.stuff.cloud, PUFFS, false); this.afloat.add(this.puffs);
    const wing = new Kit().add('paint', box(1.05, 0.06, 0.4, 0.03), WHITE, 0.5, 0, 0).add('paint', box(0.3, 0.05, 0.3, 0.02), 0x4a5060, 1.08, 0, -0.03); this.wings = many(one(wing), this.stuff.paint, GULLS * 2, false);
    const bird = new Kit().add('paint', new THREE.CapsuleGeometry(0.19, 0.5, 5, 10).rotateX(Math.PI / 2), WHITE).add('paint', ball(0.18), WHITE, 0, 0.1, 0.44).add('paint', new THREE.ConeGeometry(0.07, 0.24, 6).rotateX(Math.PI / 2), 0xffa02a, 0, 0.08, 0.68); this.gulls = many(one(bird), this.stuff.paint, GULLS, false); this.afloat.add(this.gulls, this.wings);
    this.sight = many(one(this.wonder()), this.stuff.paint, this.kind === 'fish' ? 7 : 1, false); this.afloat.add(this.sight);
    this.stuff.sky.map = texture(canvas(256, 256, (c) => { const g = c.createRadialGradient(128, 128, 20, 128, 128, 128); g.addColorStop(0, '#5a6a9a'); g.addColorStop(0.25, '#1c2444'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); c.fillStyle = '#fff6dc'; c.beginPath(); c.arc(128, 128, 34, 0, 7); c.fill(); c.fillStyle = '#e8d8b4'; for (const [x, y, r] of [[116, 118, 8], [138, 136, 6], [134, 112, 4], [118, 140, 5]] as const) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } }), true);
    this.moon = add(new THREE.Mesh(new THREE.PlaneGeometry(150, 150), this.stuff.sky)) as THREE.Mesh;
    // The jetty lies along Lowside's south edge, and the gangway reaches over the side of the ship.
    const j = new Kit(), at = JETTY; j.add('paint', box(24, 0.35, 3.9, 0.08), TEAK, at.x + 2, -0.1, 77); for (let i = 0; i < 23; i++) j.add('paint', box(0.07, 0.02, 3.8, 0.01), 0x8a5a30, at.x - 9 + i, 0.085, 77); for (let i = 0; i < 5; i++) { const x = at.x - 9 + i * 5.5; j.add('paint', rod(0.26, 3.4, 10), 0x7a5236, x, -0.5, 78.8).add('paint', rod(0.3, 0.22, 10), CREAM, x, 1.25, 78.8); }
    const hold = at.x - fit.hold.z; j.add('paint', box(1.5, 0.12, 3.3, 0.05), YELLOW, hold, 0.9, 79.2, -0.18); for (const x of [-0.75, 0.75]) j.add('paint', box(0.08, 0.5, 3.3, 0.04), RED, hold + x, 1.15, 79.2, -0.18); j.build(this.stuff, this.jetty); this.jetty.visible = p.from === 'lowside';
    if (p.from === 'costa') this.pose(this.lane(BASIN), CREEP, 1); else this.pose(this.lane(OUT.lowside), 0, 1); this.tick(0, 0);
  }

  /** The surprise of the night. */
  private wonder(): Kit {
    const k = new Kit(), eye = (x: number, y: number, z: number, r: number): void => { k.pair('paint', () => ball(r), 0x15161c, x, y, z); };
    if (this.kind === 'whale') { k.add('paint', new THREE.SphereGeometry(1, 26, 18).scale(2, 1.7, 4), (q, c) => { c.setHex(q.y < -0.35 ? 0xd8e4ec : 0x4a7294); }).add('paint', new THREE.ConeGeometry(1, 3.4, 16).rotateX(-Math.PI / 2).scale(1, 0.8, 1), 0x4a7294, 0, 0.25, -4.4); k.pair('paint', () => new THREE.SphereGeometry(1, 14, 10).scale(1.3, 0.16, 0.65), 0x3d6282, 1.1, 0.4, -6).pair('paint', () => new THREE.SphereGeometry(1, 14, 10).scale(1.3, 0.16, 0.6), 0x3d6282, 2.3, -0.5, 0.8); eye(1.72, 0.1, 2, 0.17); }
    if (this.kind === 'fish') { k.add('paint', new THREE.SphereGeometry(1, 14, 10).scale(0.3, 0.34, 0.9), (q, c) => { c.setHex(q.y < -0.05 ? 0xe8f4ff : 0x3f9fe0); }).pair('paint', () => box(1, 0.05, 0.4, 0.02), 0xbfe8ff, 0.6, 0.1, 0.1).add('paint', box(0.06, 0.6, 0.3, 0.02), 0x3f9fe0, 0, 0, -0.95); eye(0.24, 0.08, 0.55, 0.08); }
    if (this.kind === 'duck') { k.add('paint', new THREE.SphereGeometry(1, 24, 18).scale(1.7, 1.25, 2.2), YELLOW, 0, 0.7, 0).add('paint', ball(1.15), YELLOW, 0, 2.6, 1).add('paint', new THREE.SphereGeometry(1, 14, 10).scale(0.62, 0.2, 0.5), 0xff7a2a, 0, 2.45, 2.2).add('paint', new THREE.ConeGeometry(0.7, 1.3, 12), YELLOW, 0, 1.5, -2, -0.7); eye(0.5, 2.95, 1.92, 0.17); }
    return k;
  }

  /** A line through the sea: where the ship is after `far` metres, and where its bow points. */
  private lane(spots: Lane): (far: number, out: THREE.Vector4) => void {
    const curve = new THREE.CatmullRomCurve3(spots.map(([x, z]) => V(x, 0, z)), false, 'centripetal'), long = curve.getLength(), a = V(0, 0, 0), d = V(0, 0, 0);
    return (far, out) => { const u = Math.min(1, Math.max(0, far / long)); curve.getPointAt(u, a); curve.getTangentAt(u, d); out.set(a.x, a.z, Math.atan2(d.x, d.z), long); };
  }
  /** What the camera follows: the ship, or where it would be while it hides in the basin. */
  private readonly mark = new THREE.Vector3(); private readonly spot = new THREE.Vector4();
  /** Puts the ship `far` down a lane. `steer` is how much it follows the lane, out of 1. The rest is the open sea's straight course. */
  private pose(lane: (far: number, out: THREE.Vector4) => void, far: number, steer: number): void { lane(far, this.spot); this.afloat.position.set(this.spot.x + this.slide.x, LEVEL, this.spot.y + this.slide.y); const off = this.spot.z - COURSE; this.afloat.rotation.y = COURSE + Math.atan2(Math.sin(off), Math.cos(off)) * steer; this.sea.shift.addVectors(this.shift0, this.slide); }
  /** Points the camera at the ship, and by `free` lets go of it. */
  private film(helm: Helm, look: [number, number, number, number], free: number, to: Shot, hour: number): void {
    const s = this.shot, [turn, pitch, dist, fov] = look, a = this.mark; s.at.set(a.x, 2.2, a.z).lerp(to.at, free); s.turn = turn; s.pitch = pitch; s.dist = dist; s.fov = fov; s.lift = mix(-0.03, to.lift, free);
    this.hourNow = hour % 24; helm.hour(this.hourNow); helm.look(s);
  }
  /** Plays a sound when the film passes it. In a hurry only the last one is heard. */
  private hear(helm: Helm, t: number, cues: [number, Parameters<Helm['cue']>[0]][]): void { const due = cues.filter(([at]) => at > this.heard && at <= t).at(-1); this.heard = t; if (due) helm.cue(due[1]); }

  async sail(helm: Helm): Promise<void> {
    this.sea.mesh.visible = true; if (settings.calm) return this.glance(helm);
    const { from, to } = this.p, { pace, sea, slide } = this, out = this.lane(OUT[from]), start = helm.now(), first = { ...start, at: start.at.clone() }, high = from === 'costa' ? 1 : 0, along = V(Math.sin(COURSE), 0, Math.cos(COURSE)), sound = (t: number, cues: [number, Parameters<Helm['cue']>[0]][]): void => this.hear(helm, t, cues);
    const cam = track([[0, first.turn, first.pitch, first.dist, first.fov], [1, mix(first.turn, 1.36, 0.45), mix(first.pitch, 0.5, 0.5), Math.max(first.dist * 0.86, 110), 30], [2.3, 1.36, 0.3 + high * 0.3, 40 + high * 24, 42], [3.6, 1.5, 0.16 + high * 0.14, 29 + high * 8, 46], [5, 1.85, 0.085, 30, 48], [NIGHT, ...AT_SEA]]);
    // How far the ship has sailed: it leans on its engine at 2 seconds.
    const sailed = (t: number): number => { if (from === 'costa') return CRUISE * pace * Math.max(0, t - 1.2); const s = Math.max(0, t - 2); return CRUISE * pace * (s - 0.9 * (1 - Math.exp(-s / 0.9))); }, basin = this.lane(BASIN);
    await helm.tween(NIGHT * pace, (k) => {
      const t = k * NIGHT, away = Math.max(0, (t - 4.9) / (NIGHT - 4.9)) ** 2; slide.set(along.x, along.z).multiplyScalar(FAR * away); this.pose(out, sailed(t), 1 - smooth(5, 6.6, t)); this.mark.copy(this.afloat.position); if (from === 'costa' && t < SLIP_OUT) this.pose(basin, CREEP * (1 - 0.6 * smooth(0.4, SLIP_OUT, t)), 1); else if (from === 'costa') { const late = LAG * Math.max(0, 1 - (t - SLIP_OUT) / 2.4) ** 2, { x, z } = this.afloat.position, a = this.spot.z; this.afloat.position.set(x - Math.sin(a) * late, LEVEL, z - Math.cos(a) * late); } this.push = from === 'costa' ? (t < SLIP_OUT ? 0 : 1) : smooth(2, 3.8, t); this.rough = smooth(3, 6, t); this.loaded = t; this.clock = t - NIGHT; sea.wake.y = sailed(t);
      if (from === 'lowside') sea.mesh.position.y = LEVEL - 0.7 * (1 - smooth(0.1, 0.9, t));
      this.film(helm, cam(t), 1 - smooth(0.2, 2.2, t), first, DUSK(t)); helm.haze(1 - smooth(4, 5.6, t)); if (t > 5.4) helm.shade({ x: this.afloat.position.x, z: this.afloat.position.z, radius: 24 }); sound(t, [[1.8, 'horn'], [3.6, 'gull'], [NIGHT - 0.4, 'splash']]);
    });

    // The middle of the open sea. The world is moved in the same breath as the old city goes, and the night lasts until the new one is ready.
    const way = this.lane(IN[to]), was = this.afloat.position.clone(), old = sea.shift.clone(); this.jetty.visible = to === 'lowside'; let ready = false; this.heard = 0;
    const swapped = helm.swap(); void swapped.then(() => { ready = true; }, () => { ready = true; });
    way(0, this.spot); const rest = helm.rest(), long = this.spot.w, far = new THREE.Vector2(this.spot.x, this.spot.y).setLength(FAR); slide.copy(far); this.pose(way, 0, 0); const base = new THREE.Vector2(old.x + this.afloat.position.x - was.x - slide.x, old.y + this.afloat.position.z - was.z - slide.y);
    // While it waits, the ship stays where it is and the sea runs past underneath.
    const night = (gone: number): void => { this.shift0.set(base.x - along.x * gone, base.y - along.z * gone); this.pose(way, 0, 0); this.mark.copy(this.afloat.position); this.clock = gone / CRUISE; this.film(helm, AT_SEA, 0, rest, DUSK(NIGHT)); helm.shade({ x: this.afloat.position.x, z: this.afloat.position.z, radius: 24 }); };
    night(0); for (let gone = 0; !ready; gone += CRUISE / 4) await helm.tween(0.25, (k) => night(gone + (CRUISE / 4) * k));
    await swapped;

    const aim = Math.atan2(far.x, far.y), home = track([[0, ...AT_SEA], [1.4, mix(aim, rest.turn, 0.1), 0.1, 44, 48], [2.4, mix(aim, rest.turn, 0.35), 0.17, 66, 46], [3.7, mix(aim, rest.turn, 0.75), 0.42, 142, 33], [DAWN, rest.turn, rest.pitch, rest.dist, rest.fov]]), stop = DAWN - 0.5, quiet = this.clock;
    // Sails in at cruising speed, hurries where nobody is looking, and stops exactly at the quay.
    const nearer = (t: number): number => { const k = Math.min(1, t / stop), v = CRUISE * pace * stop; return v * (k ** 3 - 2 * k * k + k) + long * (3 * k * k - 2 * k ** 3); };
    await helm.tween(DAWN * pace, (k) => {
      const t = k * DAWN; slide.copy(far).multiplyScalar((1 - Math.min(1, t / 3)) ** 3); const slip = to === 'costa' && t > SLIP_IN; this.pose(way, nearer(t), smooth(0, 1.2, t)); this.mark.copy(this.afloat.position); if (to === 'costa') this.pose(way, nearer(t) - LAG * smooth(0.9, SLIP_IN, t), smooth(0, 1.2, t)); if (slip) this.pose(basin, CREEP * smooth(SLIP_IN - 1.5, stop, t), 1); this.push = (slip ? 0.35 : 1) * (1 - smooth(stop - 1.8, stop - 0.2, t)); this.rough = 1 - smooth(1.5, 4, t); this.clock = quiet + t; sea.wake.y = slip ? 6 : 200;
      this.film(helm, home(t), smooth(1.7, DAWN - 0.6, t), rest, DAY(t)); helm.haze(smooth(2, 4, t)); helm.shade(t < 2 ? { x: this.afloat.position.x, z: this.afloat.position.z, radius: 24 } : null); sound(t, [[2.4, 'gull'], [3.7, 'bell'], [stop - 0.1, 'anchor']]);
    });
    this.end(helm, rest);
  }
  /** Less motion: the camera looks up, the sky goes round once, and it looks down on the other city. */
  private async glance(helm: Helm): Promise<void> {
    const from = helm.now(), a = { ...from, at: from.at.clone() }, s = this.shot, blend = (b: Shot, sky: boolean, k: number): void => { const e = k * k * (3 - 2 * k), up = sky ? e : 1 - e; s.at.copy(b.at); s.at.y += 260 * up; s.turn = b.turn; s.pitch = mix(b.pitch, -0.5, up); s.dist = b.dist; s.fov = b.fov; s.lift = b.lift; helm.look(s); };
    const hour = (h: number): void => { this.hourNow = h % 24; helm.hour(this.hourNow); }; this.afloat.visible = this.jetty.visible = false;
    await helm.tween(1.2, (k) => { blend(a, true, k); hour(mix(14.4, 21.6, k)); });
    let ready = false; const swapped = helm.swap(); void swapped.then(() => { ready = true; }, () => { ready = true; }); while (!ready) await helm.tween(0.25, () => {}); await swapped;
    const rest = helm.rest(); await helm.tween(1.5, (k) => { blend(rest, false, k); hour(mix(21.6, 38.4, k)); }); this.end(helm, rest);
  }
  private end(helm: Helm, rest: Shot): void { this.sea.wake.set(0, 0, 0, 0); this.sea.mesh.position.y = LEVEL; helm.haze(1); helm.shade(null); helm.hour(14.4); helm.look(rest); }

  /** Everything that moves by itself: the swell, smoke, spray, gulls, bags, the moon and the surprise. */
  tick(time: number, _dt: number): void {
    const { afloat, boat, push, rough, clock } = this, h = this.hourNow, dark = Math.max(smooth(18.2, 19.3, h), 1 - smooth(5.6, 7, h)), { fit } = boat, a = afloat.position, turn = afloat.rotation.y; boat.tick(time, dark);
    boat.root.position.y = Math.sin(time * 1.3) * (0.05 + rough * 0.13); boat.root.rotation.set(Math.sin(time * 1.1 + 1) * (0.006 + rough * 0.03) - push * 0.025, 0, Math.sin(time * 0.9) * (0.008 + rough * 0.03));
    this.sea.keel.set(a.x, a.z, Math.sin(turn), Math.cos(turn)); this.sea.wake.x = push;
    this.you.head.rotation.x = Math.sin(time * 0.8) * 0.05; this.you.chest.rotation.z = Math.sin(time * 0.9) * -0.02 * rough;
    const { bags } = LUGGAGE[this.p.outfit], b0 = bags[0]!; for (let i = 0; i < bags.length; i++) { const b = bags[i]!, k = this.p.from === 'lowside' ? smooth(0, 1, (this.loaded - 0.9 - i * 0.14) / 0.9) : 1, hop = Math.abs(Math.sin(k * Math.PI * 3)) * 0.5 * (1 - k); this.bags.setMatrixAt(i, M.compose(P.set(mix(-6.2, fit.hold.x, k) + b.x, mix(1.15, fit.hold.y, smooth(0.7, 1, k)) + Math.sin(k * Math.PI) * 0.9 + hop + b.y * k, fit.hold.z + b.z), Q.setFromEuler(E.set(0, 0.2 + i * 0.05, hop * 0.3)), S.set(b.w / b0.w, b.h / b0.h, b.d / b0.d))); } this.bags.instanceMatrix.needsUpdate = true;
    const smoke = fit.funnels.length ? 24 : 0;
    for (let i = 0; i < PUFFS; i++) {
      if (i < smoke) { const f = fit.funnels[i % fit.funnels.length]!, k = (time * 0.42 + i / smoke) % 1, r = Math.sin(Math.PI * Math.min(1, k * 1.15) ** 0.6) * (0.35 + k * 1.1) * (0.4 + push * 0.6); P.set(f.x + Math.sin(i * 2.4 + k * 3) * k * 1.1, f.y + k * (5.5 - push * 1.5), f.z - k * push * 17); S.setScalar(Math.max(0.001, r)); }
      else { const k = (time * 1.5 + i * 0.37) % 1, s = i % 2 ? 1 : -1, z = 6.2 - (i % 5) * 0.5; P.set(s * (0.7 + (i % 5) * 0.2 + k * 2.6), Math.sin(k * Math.PI) * (0.5 + (i % 3) * 0.25) - 0.1, z - k * 5); S.setScalar(Math.max(0.001, Math.sin(k * Math.PI) * (0.14 + (i % 4) * 0.05) * push)); }
      this.puffs.setMatrixAt(i, M.compose(P, Q.identity(), S));
    }
    this.puffs.instanceMatrix.needsUpdate = true;
    const day = 1 - dark;
    for (let i = 0; i < GULLS; i++) { const w = time * 0.5 + i * 1.05, y = 7 + (i % 3) * 1.6 + Math.sin(w * 2) * 0.7, flap = Math.sin(time * 7 + i * 1.9) * 0.5 * (0.35 + 0.65 * smooth(-0.3, 0.6, Math.sin(w * 1.3))), up = Math.max(0.001, day * push); P.set(Math.sin(w) * 5 + (i % 2 ? 3 : -3), y + (1 - up) * 14, -5 - (i % 4) * 2.4 + Math.cos(w * 0.7) * 2); S.setScalar(up); this.gulls.setMatrixAt(i, M.compose(P, Q.setFromEuler(E.set(0, Math.cos(w) * 0.3, 0)), S)); for (let s = 0; s < 2; s++) this.wings.setMatrixAt(i * 2 + s, M.compose(P, Q.setFromEuler(E.set(0, s ? Math.PI : 0, s ? -flap : flap)), S)); }
    this.gulls.instanceMatrix.needsUpdate = this.wings.instanceMatrix.needsUpdate = true;
    // It happens on the far side, left of the ship and under the moon. `across` runs over the screen, and `deep` runs away from the camera.
    for (let i = 0; i < this.sight.count; i++) {
      let across = -9, deep = 22, y = 0, dive = 0, face = -0.85, roll = 0, big = 0.001;
      if (this.kind === 'whale') { const k = (clock + 1.1) / 2.4; across = -15 + k * 10; deep = 44; y = -5 + Math.sin(k * Math.PI) * 9.5; dive = (k - 0.5) * 2; if (k > 0 && k < 1) big = 1.25; }
      if (this.kind === 'fish') { const k = (clock + 1.3) * 0.9 - i * 0.13, j = k - Math.floor(k); across = -11 + j * 8; deep = 26 + (i % 3) * 3; y = Math.sin(j * Math.PI) * 8 - 0.6; dive = (j - 0.5) * 1.7; if (k > 0 && k < 3) big = 1.7; }
      if (this.kind === 'duck') { across = -8.6 - clock * 0.6; deep = 27; y = Math.sin(time * 1.6) * 0.3 - 0.2; dive = Math.sin(time * 1.2) * 0.07; face = -2.4; roll = Math.sin(time * 1.7) * 0.1; if (clock > -1.6 && clock < 1.6) big = Math.max(0.001, 1.9 - 1.9 * smooth(1.1, 1.6, Math.abs(clock))); }
      this.sight.setMatrixAt(i, M.compose(P.set(0.66 * deep - 0.75 * across, y, 0.75 * deep + 0.66 * across), Q.setFromEuler(LEAP.set(dive, face, roll)), S.setScalar(big)));
    }
    this.sight.instanceMatrix.needsUpdate = true;
    const night = Math.min(smooth(20.4, 21.4, h) + (h < 12 ? 1 : 0), h < 12 ? 1 - smooth(3.6, 5.2, h) : 1); this.stuff.sky.opacity = night; this.moon.visible = night > 0; this.moon.position.set(a.x - Math.sin(0.86) * 520, 108, a.z + Math.cos(0.86) * 520); this.moon.rotation.y = Math.PI - 0.86;
  }

  dispose(): void {
    this.you.dispose(); this.you.root.removeFromParent(); this.boat.dispose();
    this.root.traverse((o) => { if (o instanceof THREE.InstancedMesh) o.dispose(); if (o instanceof THREE.Mesh) o.geometry.dispose(); }); this.stuff.sky.map!.dispose(); for (const m of Object.values(this.stuff)) m.dispose();
  }
}
