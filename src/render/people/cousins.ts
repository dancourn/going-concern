import * as THREE from 'three';
import { ParametricGeometry } from 'three/examples/jsm/geometries/ParametricGeometry.js';
import type { Face, Look, Spot } from '../figures';
import { seeded } from '../textures';
import type people from './people.json';

// Everybody in Costa Plenty is somebody's cousin from Lowside: a relative's head on other clothes,
// in other colors, with an expression and a hat of their own. No new bodies, so there is nothing new to download.

export type Baked = keyof typeof people;
type Pen = CanvasRenderingContext2D;
/** New colors for a picture, darkest to lightest, spread over the brightness it really has. `print` draws the pattern on top. */
export interface Dye { shades: string[]; range: [number, number]; print?: (g: Pen, W: number) => void }
/** What a cousin gets dressed with. Everything hangs on the head, measured from the top of the neck. */
export interface Kit {
  head: THREE.Object3D; chest: THREE.Object3D; at: Face; gap: number;
  add: (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, parent?: THREE.Object3D) => THREE.Mesh;
  gloss: (color: THREE.ColorRepresentation, roughness?: number) => THREE.MeshPhysicalMaterial;
  cloth: (color: THREE.ColorRepresentation, map?: THREE.Texture) => THREE.MeshPhysicalMaterial;
  hairline: (path: THREE.Vector3[], thick: (u: number) => number) => THREE.BufferGeometry;
  /** A point of the skin, `off` in front of it. */
  skin: (x: number, y: number, off?: number) => THREE.Vector3;
}
export interface Cousin {
  /** Whose head, whose hair, whose clothes, and how much the clothes shrink to fit that neck. */
  head: Baked; mane: Baked; body: Baked; fit: number;
  look: Partial<Look>;
  /** Width, height and depth of the skull and the size of the nose, next to the relative's. */
  skull: Spot; nose: number;
  /** One corner of the mouth up, tired lids, one eyebrow up. All from 0 to 1. */
  smirk: number; droop: number; cock: number;
  hair?: Dye; cloth: Dye;
  /** Moves the hair out of the way, into a hat. */
  comb?: (p: THREE.Vector3) => void;
  /** Lines and freckles, drawn into the skin. */
  marks?: (g: Pen, X: (x: number) => number, Y: (y: number) => number, G: number, at: Face) => void;
  wear: (kit: Kit) => void;
}

// ---- hats ----

/** Where a hat sits: its height, how far forward, half its width and depth, and how it leans back and sideways. */
interface Seat { y: number; z: number; rx: number; rz: number; back: number; side: number }
const seated = (s: Seat): THREE.Matrix4 => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-s.back, 0, s.side)).setPosition(0, s.y, s.z);
const hat = (s: Seat, head: THREE.Object3D): THREE.Group => { const o = new THREE.Group(); o.applyMatrix4(seated(s)); head.add(o); return o; };
const smooth = (a: number, b: number, v: number): number => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
/** A surface spun around the head. `cut` walks along it at angle `a` (0 is the front): how far out as a share of the band, plus metres, and how high. */
const spin = (s: Seat, cut: (v: number, a: number) => [number, number, number], reach = Math.PI, around = 96, along = 28): THREE.BufferGeometry => new ParametricGeometry((u, v, p) => { const a = (u * 2 - 1) * reach, [k, d, h] = cut(v, a); p.set(Math.sin(a) * (s.rx * k + d), h, Math.cos(a) * (s.rz * k + d)); }, around, along);
/** The outline of something flat with a round edge: under it, around the rim, back over it. */
const slab = (v: number, wide: number, thick: number): [number, number] => { const e = 0.44; if (v < e) return [(wide * v) / e, -thick]; if (v > 1 - e) return [(wide * (1 - v)) / e, thick]; const q = ((v - e) / (1 - 2 * e)) * Math.PI; return [wide + Math.sin(q) * thick, -Math.cos(q) * thick]; };
/** Presses the hair under a hat into it. */
const under = (s: Seat, tall: number) => (p: THREE.Vector3): void => {
  const m = seated(s); p.applyMatrix4(m.clone().invert()); const k = smooth(-0.05, -0.004, p.y), r = Math.hypot(p.x / s.rx, p.z / s.rz) / 0.95, tight = r > 1 ? 1 + (1 / r - 1) * k : 1;
  p.x *= tight; p.z *= tight; if (p.y > 0) { const t = Math.min(1, p.y / tall), in_ = 1 - 0.22 * t; p.x *= in_; p.z *= in_; p.y = Math.min(p.y, tall * 0.86); } p.applyMatrix4(m);
};

const sheet = (size: number, draw: (g: Pen) => void): THREE.CanvasTexture => { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
/** Braided straw: rows of short slanted stitches. */
const straw = (): THREE.CanvasTexture => sheet(256, (g) => {
  const rnd = seeded(7), [base, dark, light] = ['#f0dcae', '#c6a468', '#fff3d2'] as const; g.fillStyle = base; g.fillRect(0, 0, 256, 256); g.lineCap = 'round';
  for (let row = 0; row < 8; row++) { g.globalAlpha = 0.5; g.fillStyle = dark; g.fillRect(0, row * 32, 256, 4); for (let i = 0; i < 32; i++) { g.globalAlpha = 0.2 + rnd() * 0.4; g.strokeStyle = rnd() < 0.5 ? dark : light; g.lineWidth = 3; const x = i * 8, y = row * 32 + 7, lean = row % 2 ? 7 : -7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + lean, y + 20); g.stroke(); } }
});

/** Closes a hat from below, so nobody looks through the gap beside the hair. */
const lining = (o: THREE.Object3D, add: Kit['add'], m: THREE.MeshPhysicalMaterial, s: Seat): void => { m.side = THREE.DoubleSide; add(spin(s, (v) => [0.02 + 0.98 * v, 0, 0.006], Math.PI, 48, 1), m, 0, 0, 0, o); };

/** A white captain's hat: soft crown, black band with gold cord, dark peak, and an anchor on the front. */
function captainsHat({ head, add, gloss, cloth }: Kit, s: Seat): void {
  const o = hat(s, head), white = cloth(0xfaf8f2), black = cloth(0x10131c), gold = gloss(0xffbe3a, 0.24), peak = gloss(0x0a0c12, 0.3), put = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => add(g, m, x, y, z, o); gold.metalness = 0.55; peak.clearcoat = 0.45; peak.envMapIntensity = 0.4;
  const rise = (a: number): number => 0.058 + 0.03 * Math.cos(a), swell = 0.036;
  // The crown leaves the band outwards, turns over a soft edge and closes flat on top.
  put(spin(s, (v, a) => { const h = rise(a); if (v < 0.4) { const q = (v / 0.4) * (Math.PI / 2); return [1, swell * Math.sin(q) ** 0.9, 0.03 + (h - 0.03) * (1 - Math.cos(q) ** 1.15)]; } const q = Math.min(0.9999, (v - 0.4) / 0.6) * (Math.PI / 2), c = Math.cos(q) ** 0.5; return [c, swell * c, h + (0.024 + 0.012 * Math.sin(q)) * Math.sin(q) ** 0.75]; }, Math.PI, 96, 40), white);
  put(spin(s, (v) => { const q = v * Math.PI; return [1, 0.002 + 0.0035 * Math.sin(q) ** 0.4, 0.007 - 0.026 * Math.cos(q)]; }, Math.PI, 96, 18), black);
  // The peak drops away from the band and is deepest in the middle.
  const reach = 1.12; put(spin(s, (v, a) => { const wide = 0.082 * (1 - (a / reach) ** 2) ** 0.62, [d, t] = slab(v, wide, 0.0032), q = d / 0.082; return [1, d, -0.013 + t - 0.03 * q ** 1.25 - 0.012 * q * (1 - Math.cos(a))]; }, reach * 0.9999, 64, 36), peak);
  for (const k of [0, 1]) put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 73 }, (_, i) => { const a = (i / 36 - 1) * 1.08, w = i * 1.9 + k * Math.PI, d = 0.008 + 0.0026 * Math.cos(w); return new THREE.Vector3(Math.sin(a) * (s.rx + d), -0.004 + 0.0026 * Math.sin(w), Math.cos(a) * (s.rz + d)); })), 150, 0.0032, 6), gold);
  for (const a of [-1.1, 1.1]) put(new THREE.SphereGeometry(0.009, 20, 14), gold, Math.sin(a) * (s.rx + 0.005), -0.004, Math.cos(a) * (s.rz + 0.005)).scale.set(0.8, 1, 1);
  lining(o, add, cloth(0x10131c), s); const badge = new THREE.Group(); badge.position.set(0, 0.043, s.rz + 0.023); badge.rotation.x = 0.42; badge.scale.setScalar(1.05); o.add(badge); anchor(badge, add, gold, gloss(0x18305e, 0.3));
}
/** A gold anchor on a blue shield. */
function anchor(o: THREE.Object3D, add: Kit['add'], gold: THREE.Material, blue: THREE.Material): void {
  add(new THREE.SphereGeometry(0.0285, 32, 20).scale(0.92, 1.08, 0.22), blue, 0, 0, 0, o); add(new THREE.TorusGeometry(0.0285, 0.0032, 10, 44).scale(0.92, 1.08, 1), gold, 0, 0, 0.001, o);
  add(new THREE.TorusGeometry(0.0046, 0.0017, 8, 20), gold, 0, 0.0185, 0.0068, o); add(new THREE.CapsuleGeometry(0.0021, 0.026, 6, 12), gold, 0, -0.001, 0.0072, o); add(new THREE.CapsuleGeometry(0.0018, 0.013, 6, 10).rotateZ(Math.PI / 2), gold, 0, 0.0085, 0.0076, o);
  add(new THREE.TorusGeometry(0.0125, 0.0023, 8, 24, Math.PI).rotateZ(Math.PI), gold, 0, -0.0045, 0.0068, o); for (const x of [-1, 1]) add(new THREE.ConeGeometry(0.0046, 0.0082, 12), gold, x * 0.0128, -0.0022, 0.0068, o).rotation.z = -x * 0.35;
}

/** A straw hat: creased crown, dark ribbon, brim down in front and up behind. */
function strawHat({ head, add, cloth }: Kit, s: Seat): void {
  const o = hat(s, head), tall = 0.118, crease = 0.032, weave = straw(), flat = weave.clone(), put = (g: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh => add(g, m, 0, 0, 0, o); weave.repeat.set(12, 3); flat.repeat.set(16, 2.4);
  put(spin(s, (v, a) => {
    const q = Math.min(0.9999, Math.max(0, v * 2 - 1)) * (Math.PI / 2), round = Math.cos(q) ** 0.42, side = Math.min(1, v * 2), k = (1 - 0.2 * side ** 1.3) * round, pinch = 1 - 0.1 * Math.exp(-(((Math.abs(a) - 0.62) / 0.3) ** 2)) * smooth(0.2, 0.55, v) * round;
    return [k * pinch, 0, side * (tall - 0.03) + 0.03 * Math.sin(q) ** 0.8 - crease * Math.exp(-(((Math.sin(a) * k) / 0.24) ** 2)) * smooth(0.55, 0.75, v)];
  }, Math.PI, 96, 48), cloth(0xffffff, weave));
  const brim = cloth(0xffffff, flat); brim.emissive.set(0x4a3818); put(spin(s, (v, a) => { const [d, t] = slab(v, 0.07, 0.0034); return [0.985, d, t + (0.016 - 0.034 * Math.cos(a) * (Math.cos(a) > 0 ? 1 : 0.6)) * (d / 0.07) ** 1.7]; }, Math.PI, 120, 40), brim);
  put(spin(s, (v) => { const q = v * Math.PI; return [1 - 0.045 * v, 0.0012 + 0.0035 * Math.sin(q) ** 0.35, 0.021 - 0.018 * Math.cos(q)]; }, Math.PI, 96, 14), cloth(0x1d2740)); lining(o, add, cloth(0xc9a868), s);
}

/** The folded paper hat of somebody who sells hot dogs: tall walls, a red stripe, and a fold along the top. */
function paperHat({ head, add, cloth }: Kit, s: Seat): void {
  const o = hat(s, head), tall = 0.074, stripe = sheet(64, (g) => { g.fillStyle = '#fffaf0'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#e23a24'; g.fillRect(0, 34, 64, 9); g.fillRect(0, 47, 64, 4); });
  add(spin(s, (v, a) => { const up = Math.min(1, v / 0.72), over = Math.max(0, (v - 0.72) / 0.28), end = Math.abs(Math.cos(a)) ** 6; return [(1 + 0.1 * up) * (1 - over), 0, up * (tall + 0.016 * end) - over * (0.03 + 0.016 * end)]; }, Math.PI, 96, 40), cloth(0xffffff, stripe), 0, 0, 0, o);
  lining(o, add, cloth(0xf3ead6), s);
}

// ---- things that are not hats ----

/** A big hibiscus: five ruffled petals and a yellow brush in the middle. */
function flower({ add, cloth, gloss }: Kit, parent: THREE.Object3D, size: number, inks: [string, string, string]): THREE.Group {
  const o = new THREE.Group(); parent.add(o); const paint = sheet(64, (g) => { const f = g.createLinearGradient(0, 64, 0, 0); f.addColorStop(0, inks[0]); f.addColorStop(0.32, inks[1]); f.addColorStop(1, inks[2]); g.fillStyle = f; g.fillRect(0, 0, 64, 64); });
  for (let i = 0; i < 5; i++) {
    const petal = add(new ParametricGeometry((u, v, p) => { const x = u * 2 - 1, wide = Math.sin(Math.PI * Math.min(1, 0.12 + v * 0.74)) ** 0.75 * 0.62, long = v * (1 - 0.13 * x * x); p.set(x * wide, long, 0.3 * Math.sin(v * 2.1) - 0.34 * v * v + 0.12 * x * x + 0.06 * Math.sin(x * 7 + i) * v * v); p.multiplyScalar(size); }, 18, 14), cloth(0xffffff, paint), 0, 0, 0, o); (petal.material as THREE.Material).side = THREE.DoubleSide;
    petal.rotation.z = (i / 5) * Math.PI * 2; petal.position.z = (i % 2) * size * 0.03;
  }
  for (const a of [-1.2, 1.9]) { const leaf = add(new ParametricGeometry((u, v, p) => { const x = u * 2 - 1; p.set(x * Math.sin(Math.PI * v) ** 0.8 * 0.3, v * 1.25, -0.12 - 0.3 * v * v + 0.1 * Math.abs(x)).multiplyScalar(size); }, 10, 12), cloth(0x2f8a4e), 0, 0, 0, o); leaf.rotation.z = a; (leaf.material as THREE.Material).side = THREE.DoubleSide; }
  const yellow = gloss(0xffd23a, 0.5); add(new THREE.CapsuleGeometry(size * 0.05, size * 0.5, 6, 12).rotateX(Math.PI / 2 - 0.25), gloss(0xffa04a, 0.5), 0, size * 0.08, size * 0.34, o); for (let i = 0; i < 9; i++) { const a = i * 2.4; add(new THREE.SphereGeometry(size * 0.055, 10, 8), yellow, Math.cos(a) * size * 0.075, size * (0.14 + 0.012 * i) + Math.sin(a) * size * 0.075, size * (0.46 + i * 0.022), o); }
  return o;
}

/** Sunglasses pushed up on the hair, holding it back. */
function shades({ head, add, gloss }: Kit): void {
  const o = new THREE.Group(), frame = gloss(0xff5a36, 0.22), lens = gloss(0x1f5c8c, 0.06), arm = (x: number) => new THREE.CatmullRomCurve3([[0.115, 0.36, 0.203], [0.129, 0.346, 0.165], [0.148, 0.324, 0.12], [0.161, 0.288, 0.078], [0.161, 0.245, 0.045], [0.152, 0.215, 0.028]].map(([a, b, c]) => new THREE.Vector3(a! * x, b!, c!))); o.position.set(0, 0.352, 0.253); o.rotation.x = -0.62; head.add(o); lens.metalness = 0.7;
  const rim = (w: number, h: number, r: number): THREE.Shape => { const p = new THREE.Shape(), a = w / 2, b = h / 2; p.moveTo(-a + r, b); p.lineTo(a - r, b); p.quadraticCurveTo(a, b, a, b - r); p.bezierCurveTo(a, -b * 0.5, a * 0.72, -b, a * 0.2, -b); p.lineTo(-a * 0.2, -b); p.bezierCurveTo(-a * 0.8, -b, -a, -b * 0.4, -a, b - r); p.quadraticCurveTo(-a, b, -a + r, b); return p; };
  for (const x of [-1, 1]) {
    const side = new THREE.Group(); side.position.set(x * 0.061, 0, -0.012); side.rotation.y = x * 0.3; o.add(side); const outer = rim(0.114, 0.082, 0.02); outer.holes.push(new THREE.Path(rim(0.09, 0.058, 0.014).getPoints(12)));
    add(new THREE.ExtrudeGeometry(outer, { depth: 0.006, bevelSize: 0.0035, bevelThickness: 0.0035, bevelSegments: 4, curveSegments: 14 }), frame, 0, 0, -0.003, side); add(new THREE.ExtrudeGeometry(rim(0.094, 0.062, 0.015), { depth: 0.001, bevelSize: 0.001, bevelThickness: 0.0015, bevelSegments: 2, curveSegments: 14 }), lens, 0, 0, 0, side);
    add(new THREE.TubeGeometry(arm(x), 40, 0.0056, 10), frame, 0, 0, 0); add(new THREE.SphereGeometry(0.0056, 12, 10), frame, x * 0.153, 0.215, 0.028);
  }
  add(new THREE.CapsuleGeometry(0.006, 0.018, 6, 12).rotateZ(Math.PI / 2), frame, 0, 0.014, 0.004, o);
}

// ---- cloth and skin, drawn by hand ----

const block = (g: Pen, W: number, color: string, boxes: [number, number, number, number][]): void => { g.fillStyle = color; for (const [x, y, w, h] of boxes) g.fillRect(x * W, y * W, w * W, h * W); };
/** The shirt, the tie and the buttons of the double-breasted suit lie in the same place for everyone who wears it. */
const SHIRT: [number, number, number, number][] = [[0.43, 0.06, 0.34, 0.05], [0.44, 0.11, 0.16, 0.07], [0.6, 0.11, 0.18, 0.09]], TIE: [number, number, number, number][] = [[0.48, 0.183, 0.08, 0.12]], LAPELS: [number, number, number, number][] = [[0.46, 0.33, 0.088, 0.248], [0.58, 0.277, 0.246, 0.028]];
const button = (g: Pen, W: number, light: string, dark: string): void => { const x = 0.884 * W, y = 0.119 * W, r = 0.068 * W, f = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r * 1.4); f.addColorStop(0, light); f.addColorStop(1, dark); g.fillStyle = f; g.fillRect(x - r * 1.2, y - r * 1.2, r * 2.4, r * 2.4); g.strokeStyle = dark; g.lineWidth = r * 0.14; g.beginPath(); g.arc(x, y, r * 0.62, 0, 7); g.stroke(); };
/** The shirt under Bloom's jacket is one odd triangle, and a strip for the collar. */
const openShirt = (g: Pen, W: number): void => { g.fillStyle = '#86bfe6'; g.beginPath(); for (const [x, y] of [[0.34, 0.012], [0.495, 0.04], [0.495, 0.078], [0.444, 0.1], [0.402, 0.138], [0.362, 0.192], [0.343, 0.19]]) g.lineTo(x! * W, y! * W); g.fill(); g.fillRect(0.326 * W, 0.362 * W, 0.038 * W, 0.098 * W); };
/** Linen: threads running both ways. */
const threads = (g: Pen, W: number, color: string, n: number): void => { const rnd = seeded(3); g.strokeStyle = color; for (let i = 0; i < n; i++) { const x = rnd() * W, y = rnd() * W, l = 10 + rnd() * 34; g.globalAlpha = 0.05 + rnd() * 0.1; g.lineWidth = 1 + rnd(); g.beginPath(); g.moveTo(x, y); if (i % 2) g.lineTo(x + l, y); else g.lineTo(x, y + l); g.stroke(); } g.globalAlpha = 1; };
/** A loud shirt: flowers and leaves on the sea. The jeans in the same picture stay jeans. */
const aloha = (g: Pen, W: number): void => {
  const rnd = seeded(11); g.save(); g.beginPath(); for (const [x, y, w, h] of [[0, 0.56, 1, 0.44], [0.797, 0.2, 0.2, 0.37], [0, 0.262, 0.145, 0.3], [0.436, 0.295, 0.04, 0.27]]) g.rect(x! * W, y! * W, w! * W, h! * W); g.clip(); g.fillStyle = '#12a7a8'; g.fillRect(0, 0, W, W);
  const leaf = (r: number): void => { g.beginPath(); g.ellipse(0, -r * 0.9, r * 0.3, r, 0, 0, 7); g.fill(); };
  for (let i = 0; i < 230; i++) { g.save(); g.translate((((i * 0.6180339) % 1) + (rnd() - 0.5) * 0.02) * W, ((i + 0.5) / 230) * W); g.rotate(rnd() * 6.28); const r = W * (0.013 + rnd() * 0.007);
    if (i % 3 === 0) { g.fillStyle = '#0b7f8c'; for (const a of [-0.7, 0, 0.7]) { g.save(); g.rotate(a); leaf(r * 1.3); g.restore(); } } else { g.fillStyle = i % 3 === 1 ? '#fff6e4' : '#ffd23e'; for (let k = 0; k < 5; k++) { g.save(); g.rotate((k / 5) * 6.283); g.beginPath(); g.ellipse(0, -r * 0.72, r * 0.5, r * 0.72, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = '#ff5a4a'; g.beginPath(); g.arc(0, 0, r * 0.34, 0, 7); g.fill(); } g.restore(); }
  g.restore();
};

const NELL: Seat = { y: 0.258, z: 0.043, rx: 0.14, rz: 0.166, back: 0.07, side: 0.05 }, PAPER: Seat = { y: 0.322, z: 0.05, rx: 0.074, rz: 0.142, back: 0.1, side: 0.1 }, PANAMA: Seat = { y: 0.302, z: 0.074, rx: 0.152, rz: 0.19, back: 0.1, side: -0.06 };
/** Freckles over the nose and the cheeks. */
const freckled: Cousin['marks'] = (g, X, Y, G, { ey, gap }) => { const rnd = seeded(5); g.fillStyle = '#9a4a26'; for (let i = 0; i < 46; i++) { const x = (rnd() - 0.5) * gap * 2.1, y = ey - gap * (0.36 + rnd() * 0.34); g.globalAlpha = 0.18 + rnd() * 0.26; g.beginPath(); g.arc(X(x), Y(y), G * (0.012 + rnd() * 0.014), 0, 7); g.fill(); } g.globalAlpha = 1; };
/** Years in the sun: laughter beside the eyes, around the smile and on the forehead. */
const age = (deep: number): Cousin['marks'] => (g, X, Y, G, { eye, r, ey, lips, gap }) => {
  g.lineCap = 'round'; g.strokeStyle = '#8a4426'; const line = (a: number, wide: number, ...p: [number, number][]) => { g.globalAlpha = a * deep; for (const k of [2, 1]) { g.lineWidth = G * wide * k; g.beginPath(); g.moveTo(X(p[0]![0]), Y(p[0]![1])); g.quadraticCurveTo(X(p[1]![0]), Y(p[1]![1]), X(p[2]![0]), Y(p[2]![1])); g.stroke(); } };
  for (const s of [-1, 1]) {
    const x = s * (eye[0] + r[0] * 1.42), w = s * r[0], [cx, cy] = lips[8 + s * 8]!; for (const k of [-0.42, 0.08, 0.58]) line(0.2, 0.024, [x, ey + r[1] * k * 0.8], [x + w * 0.2, ey + r[1] * k * 1.05], [x + w * 0.4, ey + r[1] * k * 1.5]);
    line(0.15, 0.034, [cx * 1.08, cy + gap * 0.24], [cx + s * gap * 0.3, cy + gap * 0.06], [cx + s * gap * 0.1, cy - gap * 0.2]);
  }
  g.globalAlpha = 1;
};

export const COUSINS: Record<'kiki' | 'nell' | 'skip' | 'coco' | 'sterling' | 'bea' | 'june' | 'you-linen', Cousin> = {
  nell: {
    head: 'edna', mane: 'lorraine', body: 'delphine', fit: 0.83, skull: [0.98, 1.05, 1], nose: 1.12, smirk: 0.6, droop: 0, cock: 0,
    look: { skin: '#dc9a6c', hair: '#5c606a', iris: '#3f8a84', curve: 0.55, brow: 1.05, tilt: -0.14, lips: '#b85a56' },
    hair: { shades: ['#3c404a', '#747a86', '#b4bac4'], range: [0.6, 0.97] },
    cloth: { shades: ['#0e1830', '#1b2b52', '#263a68'], range: [0.2, 0.4], print: (g, W) => { block(g, W, '#f6f5ef', SHIRT); block(g, W, '#0d1018', TIE); button(g, W, '#fff0a8', '#c98a18'); } },
    comb: under(NELL, 0.07), marks: age(0.7),
    wear: (kit) => captainsHat(kit, NELL),
  },
  skip: {
    head: 'dev', mane: 'you-tailored', body: 'rudy', fit: 0.95, skull: [0.98, 1.03, 1], nose: 1.14, smirk: 0.55, droop: 0.34, cock: 0,
    look: { skin: '#a8643a', hair: '#8a5a2a', iris: '#6a4426', curve: 0.66, open: 0.26, brow: 1.05, tilt: 0.2 },
    hair: { shades: ['#8a5a2a', '#c8954c', '#f3d48e'], range: [0.3, 0.42] },
    cloth: { shades: ['#1c3a5c', '#5a8cb4', '#cfe0ea'], range: [0.1, 0.75], print: aloha },
    comb: (p) => { p.y += 0.022 * smooth(0.12, 0.2, p.z) * smooth(0.36, 0.27, p.y); },
    wear: shades,
  },
  coco: {
    head: 'kiki', mane: 'brenda', body: 'priya', fit: 1.02, skull: [1.01, 0.98, 1], nose: 0.95, smirk: 0.1, droop: 0, cock: 0,
    look: { skin: '#b46c3e', hair: '#2a1a14', iris: '#5a3a1e', curve: 0.8, open: 0.3, brow: 0.95, tilt: 0.14, lips: undefined },
    hair: { shades: ['#1c100c', '#38221a', '#5c3a2a'], range: [0.39, 0.48] },
    cloth: { shades: ['#5f9f8a', '#7fbda4', '#d3eadb'], range: [0.5, 0.67] },
    wear: (kit) => { const f = flower(kit, kit.head, 0.062, ['#a01838', '#ff6a5a', '#ffb09a']); f.position.set(0.139, 0.274, 0.163); f.rotation.set(-0.12, 0.72, 0.3); },
  },
  bea: {
    head: 'lorraine', mane: 'priya', body: 'delphine', fit: 0.94, skull: [1.03, 0.98, 1], nose: 1.1, smirk: 0.12, droop: 0.06, cock: 0.1,
    look: { skin: '#c07a4c', hair: '#5a2a1c', iris: '#5a3a1e', curve: 0.85, open: 0.12, brow: 0.95, tilt: 0.1, lips: '#d23a4c' },
    hair: { shades: ['#4a1e14', '#8a4228', '#c97a4c'], range: [0.08, 0.34] },
    cloth: { shades: ['#a83a4e', '#f0788a', '#ffb4b4'], range: [0.2, 0.4], print: (g, W) => { block(g, W, '#fff6e4', SHIRT); block(g, W, '#fff6e4', TIE); button(g, W, '#fff0a8', '#c98a18'); } },
    marks: age(0.6),
    wear: (kit) => { const f = flower(kit, kit.head, 0.05, ['#c8860a', '#ffc531', '#fff0b0']); f.position.set(-0.139, 0.274, 0.163); f.rotation.set(-0.12, -0.72, -0.3); },
  },
  // Herself, in clothes you can still see when she is standing behind a card.
  kiki: {
    head: 'kiki', mane: 'kiki', body: 'toni', fit: 1, skull: [1, 1, 1], nose: 1, smirk: 0, droop: 0, cock: 0,
    look: {},
    cloth: { shades: ['#0d5f6e', '#1fb5b8', '#9af0e2'], range: [0.3, 0.85] },
    wear: () => {},
  },
  june: {
    head: 'priya', mane: 'dale', body: 'toni', fit: 0.98, skull: [1.03, 0.97, 1.01], nose: 0.94, smirk: 0.2, droop: 0, cock: 0.12,
    look: { skin: '#e0a072', hair: '#8a3a1c', iris: '#3f8a5a', curve: 0.9, open: 0.34, brow: 0.9, tilt: 0.16, lips: '#c8604a' },
    hair: { shades: ['#4a180c', '#a8481f', '#e08a4a'], range: [0.2, 0.7] },
    cloth: { shades: ['#8c1b0b', '#e23a24', '#ff7a5a'], range: [0.3, 0.85] },
    marks: freckled,
    wear: (kit) => paperHat(kit, PAPER),
  },
  sterling: {
    head: 'chip', mane: 'sal', body: 'bloom', fit: 1.03, skull: [1.04, 1, 1.01], nose: 1.14, smirk: 0.25, droop: 0.26, cock: 0.3,
    look: { skin: '#d98c58', hair: '#9a9ea8', iris: '#7fa6c4', curve: 0.92, brow: 1.25, tilt: -0.22 },
    hair: { shades: ['#59606c', '#9da3ae', '#e2e6ed'], range: [0.1, 0.23] },
    cloth: { shades: ['#9a8258', '#e2d2ae', '#f6ecd4'], range: [0.55, 0.85], print: openShirt },
    marks: age(1),
    wear: (kit) => { const { add, hairline, skin, at, gap, cloth } = kit, silver = cloth(0x9a9ea8); for (const s of [-1, 1]) add(hairline([0, 1.4, 2.8, 4.2, 5.4, 6.3].map((i) => { const n = Math.floor(i), k = i - n, a = at.lips[8 + s * n]!, b = at.lips[8 + s * (n + 1)]!; return skin(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + gap * (0.15 - 0.012 * i + 0.0035 * i * i), gap * 0.006); }), (u) => gap * 0.092 * Math.sin(Math.PI * (0.3 + u * 0.68)) ** 0.8), silver, 0, 0, 0); const f = flower(kit, kit.chest, 0.026, ['#7a0f22', '#d8263e', '#f0566a']); f.position.set(0.098, -0.155, 0.137).add(kit.head.position); f.rotation.set(-0.35, 0.35, 0.2); },
  },
  'you-linen': {
    head: 'you-tailored', mane: 'you-tailored', body: 'you-tailored', fit: 1, skull: [1, 1, 1], nose: 1, smirk: 0, droop: 0, cock: 0, look: {},
    cloth: { shades: ['#d8c8a4', '#efe3c8', '#f7eed9'], range: [0.19, 0.33], print: (g, W) => { threads(g, W, '#a8946a', 2600); block(g, W, 'rgba(160,130,80,.22)', LAPELS); block(g, W, '#dff0f2', SHIRT); block(g, W, '#ff7a5a', TIE); button(g, W, '#b98a5a', '#6a4426'); } },
    comb: under(PANAMA, 0.115),
    wear: (kit) => strawHat(kit, PANAMA),
  },
};
