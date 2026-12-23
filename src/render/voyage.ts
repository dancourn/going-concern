import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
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
  k.add('paint', sheet(ts.map((t) => [edge(t, -1, 0.2, h.deck), edge(t, 1, 0.2, h.deck)]), false), h.planks).add('paint', box(half(0) * 2 - 0.1, rim(0) - h.deck + 0.06, 0.2, 0.05), h.rim, 0, (rim(0) + h.deck) / 2, -h.long / 2 + 0.1);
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
  for (const s of [-1, 1]) k.add('sign', plate(4.4, 0.83, NAMEPLATE), WHITE, s * 2.27, 3.75, 0.9, 0, (s * Math.PI) / 2).add('paint', box(0.1, 0.98, 4.55, 0.04), 0x9a6a3c, s * 2.2, 3.75, 0.9); k.add('sign', plate(3.6, 0.675, NAMEPLATE), WHITE, 0, 1.12, -7.03, 0, Math.PI);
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
  k.add('sign', plate(3.5, 0.656, NAMEPLATE), WHITE, 0, 1.45, -7.53, 0, Math.PI); for (const s of [-1, 1]) k.add('sign', plate(3.4, 0.64, NAMEPLATE), WHITE, s * 1.68, 6.4, 2.4, 0, (s * Math.PI) / 2).add('paint', box(0.1, 0.74, 3.5, 0.04), GOLD, s * 1.6, 6.4, 2.4);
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
  k.add('sign', plate(3.5, 0.656, NAMEPLATE), WHITE, 0, 1.12, -8.03, 0, Math.PI); for (const s of [-1, 1]) k.add('sign', plate(3.1, 0.58, NAMEPLATE), WHITE, s * 2.27, 3.6, -2.1, 0, (s * Math.PI) / 2).add('metal', box(0.08, 0.68, 3.22, 0.03), GOLD, s * 2.2, 3.6, -2.1);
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
    tick(time, light) { m.glow.emissiveIntensity = light * 2.2; for (let i = 0; i < cloth.count; i++) { const far = -flat.getZ(i), sway = Math.sin(far * 3.4 - time * 7) * 0.16 * far; cloth.setX(i, sway); cloth.setY(i, flat.getY(i) - far * 0.12 + sway * 0.3); } cloth.needsUpdate = true; },
    dispose() { root.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); for (const x of Object.values(m)) x.dispose(); map.dispose(); },
  };
}
