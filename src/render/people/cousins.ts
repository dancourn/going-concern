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
  /** Whose head, whose clothes, and how much the clothes shrink to fit that neck. */
  head: Baked; body: Baked; fit: number;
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
const straw = (base: string, dark: string, light: string): THREE.CanvasTexture => sheet(256, (g) => {
  const rnd = seeded(7); g.fillStyle = base; g.fillRect(0, 0, 256, 256); g.lineCap = 'round';
  for (let row = 0; row < 8; row++) { g.globalAlpha = 0.5; g.fillStyle = dark; g.fillRect(0, row * 32, 256, 4); for (let i = 0; i < 32; i++) { g.globalAlpha = 0.2 + rnd() * 0.4; g.strokeStyle = rnd() < 0.5 ? dark : light; g.lineWidth = 3; const x = i * 8, y = row * 32 + 7, lean = row % 2 ? 7 : -7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + lean, y + 20); g.stroke(); } }
});

/** A white captain's hat: soft crown, black band with gold cord, dark peak, and an anchor on the front. */
function captainsHat({ head, add, gloss, cloth }: Kit, s: Seat): void {
  const o = hat(s, head), white = cloth(0xfaf8f2), black = cloth(0x10131c), gold = gloss(0xffbe3a, 0.24), peak = gloss(0x0c0e14, 0.12), put = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => add(g, m, x, y, z, o); gold.metalness = 0.55;
  const rise = (a: number): number => 0.058 + 0.03 * Math.cos(a), swell = 0.036;
  // The crown leaves the band outwards, turns over a soft edge and closes flat on top.
  put(spin(s, (v, a) => { const h = rise(a); if (v < 0.4) { const q = (v / 0.4) * (Math.PI / 2); return [1, swell * Math.sin(q) ** 0.9, 0.03 + (h - 0.03) * (1 - Math.cos(q) ** 1.15)]; } const q = Math.min(0.9999, (v - 0.4) / 0.6) * (Math.PI / 2), c = Math.cos(q) ** 0.5; return [c, swell * c, h + (0.024 + 0.012 * Math.sin(q)) * Math.sin(q) ** 0.75]; }, Math.PI, 96, 40), white);
  put(spin(s, (v) => { const q = v * Math.PI; return [1, 0.002 + 0.0035 * Math.sin(q) ** 0.4, 0.007 - 0.026 * Math.cos(q)]; }, Math.PI, 96, 18), black);
  // The peak drops away from the band and is deepest in the middle.
  const reach = 1.12; put(spin(s, (v, a) => { const wide = 0.082 * (1 - (a / reach) ** 2) ** 0.62, [d, t] = slab(v, wide, 0.0032), q = d / 0.082; return [1, d, -0.013 + t - 0.03 * q ** 1.25 - 0.012 * q * (1 - Math.cos(a))]; }, reach * 0.9999, 64, 36), peak);
  for (const k of [0, 1]) put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 73 }, (_, i) => { const a = (i / 36 - 1) * 1.08, w = i * 1.9 + k * Math.PI, d = 0.008 + 0.0026 * Math.cos(w); return new THREE.Vector3(Math.sin(a) * (s.rx + d), -0.004 + 0.0026 * Math.sin(w), Math.cos(a) * (s.rz + d)); })), 150, 0.0032, 6), gold);
  for (const a of [-1.1, 1.1]) put(new THREE.SphereGeometry(0.009, 20, 14), gold, Math.sin(a) * (s.rx + 0.005), -0.004, Math.cos(a) * (s.rz + 0.005)).scale.set(0.8, 1, 1);
  const badge = new THREE.Group(); badge.position.set(0, 0.043, s.rz + 0.023); badge.rotation.x = 0.42; badge.scale.setScalar(1.05); o.add(badge); anchor(badge, add, gold, gloss(0x18305e, 0.3));
}
/** A gold anchor on a blue shield. */
function anchor(o: THREE.Object3D, add: Kit['add'], gold: THREE.Material, blue: THREE.Material): void {
  add(new THREE.SphereGeometry(0.0285, 32, 20).scale(0.92, 1.08, 0.22), blue, 0, 0, 0, o); add(new THREE.TorusGeometry(0.0285, 0.0032, 10, 44).scale(0.92, 1.08, 1), gold, 0, 0, 0.001, o);
  add(new THREE.TorusGeometry(0.0046, 0.0017, 8, 20), gold, 0, 0.0185, 0.0068, o); add(new THREE.CapsuleGeometry(0.0021, 0.026, 6, 12), gold, 0, -0.001, 0.0072, o); add(new THREE.CapsuleGeometry(0.0018, 0.013, 6, 10).rotateZ(Math.PI / 2), gold, 0, 0.0085, 0.0076, o);
  add(new THREE.TorusGeometry(0.0125, 0.0023, 8, 24, Math.PI).rotateZ(Math.PI), gold, 0, -0.0045, 0.0068, o); for (const x of [-1, 1]) add(new THREE.ConeGeometry(0.0046, 0.0082, 12), gold, x * 0.0128, -0.0022, 0.0068, o).rotation.z = -x * 0.35;
}

/** A straw hat with a creased crown and a ribbon. `brim` gives the width and the lift of the edge at angle `a`. */
function strawHat({ head, add, cloth }: Kit, s: Seat, tall: number, crease: number, ribbon: THREE.ColorRepresentation, weave: THREE.Texture, brim: (a: number) => [number, number]): THREE.Group {
  const o = hat(s, head), top = weave.clone(), flat = weave.clone(); top.repeat.set(12, 3); flat.repeat.set(16, 2.4);
  const crown = add(spin(s, (v, a) => { const q = Math.min(0.9999, Math.max(0, (v - 0.5) / 0.5)) * (Math.PI / 2), c = Math.cos(q) ** 0.42, up = v < 0.5 ? (v / 0.5) * (tall - 0.03) : tall - 0.03 + 0.03 * Math.sin(q) ** 0.8, k = (1 - 0.2 * (Math.min(v, 0.5) / 0.5) ** 1.3) * c, x = Math.sin(a) * k, z = Math.cos(a) * k; return [k * (1 - crease * 2.2 * Math.exp(-(((Math.abs(a) - 0.62) / 0.3) ** 2)) * smooth(0.25, 0.6, v) * c), 0, up - crease * Math.exp(-((x / 0.24) ** 2)) * smooth(0.55, 0.75, v) * (0.75 + 0.25 * z)]; }, Math.PI, 96, 48), cloth(0xffffff, top), 0, 0, 0, o); crown.name = 'crown';
  add(spin(s, (v, a) => { const [wide, lift] = brim(a), [d, t] = slab(v, wide, 0.0034), q = d / wide; return [0.985, d, t + lift * q ** 1.7]; }, Math.PI, 120, 40), cloth(0xffffff, flat), 0, 0, 0, o);
  add(spin(s, (v) => { const q = v * Math.PI; return [1 - 0.045 * v, 0.0012 + 0.0035 * Math.sin(q) ** 0.35, 0.021 - 0.018 * Math.cos(q)]; }, Math.PI, 96, 14), cloth(ribbon), 0, 0, 0, o);
  return o;
}

// ---- things that are not hats ----

/** A big hibiscus: five ruffled petals and a yellow brush in the middle. */
function flower({ add, cloth, gloss }: Kit, parent: THREE.Object3D, size: number, inks: [string, string, string]): THREE.Group {
  const o = new THREE.Group(); parent.add(o); const paint = sheet(64, (g) => { const f = g.createLinearGradient(0, 64, 0, 0); f.addColorStop(0, inks[0]); f.addColorStop(0.32, inks[1]); f.addColorStop(1, inks[2]); g.fillStyle = f; g.fillRect(0, 0, 64, 64); });
  for (let i = 0; i < 5; i++) {
    const petal = add(new ParametricGeometry((u, v, p) => { const x = u * 2 - 1, wide = Math.sin(Math.PI * Math.min(1, 0.12 + v * 0.74)) ** 0.75 * 0.62, long = v * (1 - 0.13 * x * x); p.set(x * wide, long, 0.3 * Math.sin(v * 2.1) - 0.34 * v * v + 0.12 * x * x + 0.06 * Math.sin(x * 7 + i) * v * v); p.multiplyScalar(size); }, 18, 14), cloth(0xffffff, paint), 0, 0, 0, o); (petal.material as THREE.Material).side = THREE.DoubleSide;
    petal.rotation.z = (i / 5) * Math.PI * 2; petal.position.z = (i % 2) * size * 0.03;
  }
  const yellow = gloss(0xffd23a, 0.5); add(new THREE.CapsuleGeometry(size * 0.05, size * 0.5, 6, 12).rotateX(Math.PI / 2 - 0.25), gloss(0xffa04a, 0.5), 0, size * 0.08, size * 0.34, o); for (let i = 0; i < 9; i++) { const a = i * 2.4; add(new THREE.SphereGeometry(size * 0.055, 10, 8), yellow, Math.cos(a) * size * 0.075, size * (0.14 + 0.012 * i) + Math.sin(a) * size * 0.075, size * (0.46 + i * 0.022), o); }
  return o;
}

/** Sunglasses pushed up on the hair. */
function shades({ head, add, gloss }: Kit): void {
  const o = new THREE.Group(); o.position.set(0, 0.383, 0.226); o.rotation.x = -0.92; head.add(o); const frame = gloss(0xff5a36, 0.22), lens = gloss(0x1a2a44, 0.05); lens.metalness = 0.75; lens.color.set(0x2a6a9a);
  const rim = (w: number, h: number, r: number, k: number): THREE.Shape => { const p = new THREE.Shape(), a = w / 2, b = h / 2; p.moveTo(-a + r, b); p.lineTo(a - r, b * 1.02); p.quadraticCurveTo(a, b, a, b - r); p.quadraticCurveTo(a * 0.98, -b * 0.4, a * k, -b + r * 0.3); p.quadraticCurveTo(a * 0.3, -b * 1.12, -a * 0.3, -b * 1.1); p.quadraticCurveTo(-a * 0.92, -b, -a, b - r); p.quadraticCurveTo(-a, b, -a + r, b); return p; };
  for (const x of [-1, 1]) {
    const side = new THREE.Group(); side.position.set(x * 0.066, 0, 0); side.rotation.y = x * 0.2; side.scale.x = x; o.add(side); const outer = rim(0.122, 0.092, 0.024, 0.8); outer.holes.push(new THREE.Path(rim(0.098, 0.068, 0.018, 0.8).getPoints(10)));
    add(new THREE.ExtrudeGeometry(outer, { depth: 0.006, bevelSize: 0.0035, bevelThickness: 0.0035, bevelSegments: 4, curveSegments: 12 }), frame, 0, 0, -0.003, side); add(new THREE.ExtrudeGeometry(rim(0.1, 0.07, 0.018, 0.8), { depth: 0.0015, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 2, curveSegments: 12 }), lens, 0, 0, 0, side);
  }
  add(new THREE.CapsuleGeometry(0.0062, 0.02, 6, 12).rotateZ(Math.PI / 2), frame, 0, 0.016, 0.001, o);
  for (const x of [-1, 1]) add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.122, 0.405, 0.2], [0.155, 0.385, 0.16], [0.17, 0.33, 0.09], [0.168, 0.262, 0.03], [0.158, 0.225, 0.0]].map(([a, b, c]) => new THREE.Vector3(a! * x, b!, c!))), 30, 0.0058, 10), frame, 0, 0, 0);
}

// ---- cloth and skin, drawn by hand ----

const block = (g: Pen, W: number, color: string, boxes: [number, number, number, number][]): void => { g.fillStyle = color; for (const [x, y, w, h] of boxes) g.fillRect(x * W, y * W, w * W, h * W); };
/** The shirt, the tie and the buttons of the double-breasted suit lie in the same place for everyone who wears it. */
const SHIRT: [number, number, number, number][] = [[0.43, 0.06, 0.34, 0.05], [0.44, 0.11, 0.16, 0.07], [0.6, 0.11, 0.18, 0.09]], TIE: [number, number, number, number][] = [[0.48, 0.183, 0.08, 0.12]];
const button = (g: Pen, W: number, light: string, dark: string): void => { const x = 0.884 * W, y = 0.119 * W, r = 0.068 * W, f = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r * 1.4); f.addColorStop(0, light); f.addColorStop(1, dark); g.fillStyle = f; g.fillRect(x - r * 1.2, y - r * 1.2, r * 2.4, r * 2.4); g.strokeStyle = dark; g.lineWidth = r * 0.14; g.beginPath(); g.arc(x, y, r * 0.62, 0, 7); g.stroke(); };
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

const NELL: Seat = { y: 0.258, z: 0.043, rx: 0.14, rz: 0.166, back: 0.07, side: 0.05 }, PANAMA: Seat = { y: 0.302, z: 0.074, rx: 0.152, rz: 0.19, back: 0.1, side: -0.06 }, SUNHAT: Seat = { y: 0.292, z: 0.032, rx: 0.15, rz: 0.17, back: 0.2, side: 0.05 };

export const COUSINS: Record<'nell' | 'skip' | 'coco' | 'sterling' | 'you-linen', Cousin> = {
  nell: {
    head: 'edna', body: 'delphine', fit: 0.88, skull: [0.98, 1.05, 1], nose: 1.12, smirk: 0.5, droop: 0.16, cock: 0,
    look: { skin: '#dc9a6c', hair: '#6a6e78', iris: '#3f8a84', curve: 0.3, brow: 1.05, tilt: -0.16, lips: '#b85a56' },
    hair: { shades: ['#4c515c', '#8d939f', '#c4c9d2'], range: [0.72, 1] },
    cloth: { shades: ['#0e1830', '#1b2b52', '#263a68'], range: [0.2, 0.4], print: (g, W) => { block(g, W, '#f6f5ef', SHIRT); block(g, W, '#0d1018', TIE); button(g, W, '#fff0a8', '#c98a18'); } },
    comb: (p) => { const front = smooth(0.1, 0.15, p.z) * smooth(0.115, 0.075, Math.abs(p.x)); if (p.y < 0.262) p.y += (0.275 - p.y) * front; under(NELL, 0.07)(p); },
    wear: (kit) => { captainsHat(kit, NELL); },
  },
  skip: {
    head: 'dev', body: 'rudy', fit: 0.95, skull: [0.98, 1.03, 1], nose: 1.14, smirk: 0.55, droop: 0.4, cock: 0,
    look: { skin: '#a8643a', hair: '#9a6a34', iris: '#6a4426', curve: 0.62, open: 0.24, brow: 1.05, tilt: 0.26 },
    hair: { shades: ['#7a4c22', '#c08a44', '#f0cf8a'], range: [0.1, 0.14] },
    cloth: { shades: ['#1c3a5c', '#5a8cb4', '#cfe0ea'], range: [0.1, 0.75], print: aloha },
    wear: shades,
  },
  coco: {
    head: 'kiki', body: 'priya', fit: 1.02, skull: [1.01, 0.98, 1], nose: 0.95, smirk: 0.1, droop: 0.16, cock: 0,
    look: { skin: '#b8703f', hair: '#2a1a14', iris: '#5a3a1e', curve: 0.8, open: 0.3, brow: 0.95, tilt: 0.14, lips: '#c4605a' },
    hair: { shades: ['#120b09', '#33201a', '#5e3b2b'], range: [0.19, 0.74] },
    cloth: { shades: ['#d9cdb4', '#f4ecdc', '#fffaf0'], range: [0.5, 0.67] },
    comb: under(SUNHAT, 0.11),
    wear: (kit) => { const o = strawHat(kit, SUNHAT, 0.115, 0, 0xe8604a, straw('#e8c684', '#b98a46', '#fbe6b4'), (a) => [0.112 + 0.02 * Math.abs(Math.sin(a)), 0.02 * Math.cos(a) - 0.05 * Math.abs(Math.sin(a)) + 0.006 * Math.sin(a * 5)]); const f = flower(kit, o, 0.052, ['#a01838', '#ff6a5a', '#ffb09a']); f.position.set(0.118, 0.034, 0.125); f.rotation.set(-0.1, 0.72, 0.3); },
  },
  sterling: {
    head: 'chip', body: 'bloom', fit: 1.03, skull: [1.04, 1, 1.01], nose: 1.14, smirk: 0.25, droop: 0.3, cock: 0.22,
    look: { skin: '#dc9260', hair: '#8f939c', iris: '#7fa6c4', curve: 0.92, brow: 1.25, tilt: -0.24 },
    hair: { shades: ['#7d828d', '#c9cdd6', '#fbfcff'], range: [0.62, 0.95] },
    cloth: { shades: ['#8a7650', '#c9b88f', '#e9dcbf', '#f6ecd4', '#f8f0dc', '#6fb2e6'], range: [0.55, 0.93] },
    wear: ({ add, hairline, skin, at, gap, cloth }) => { const silver = cloth(0xa4a8b0); for (const s of [-1, 1]) add(hairline(Array.from({ length: 6 }, (_, i) => { const [x, y] = at.lips[8 + s * i]!; return skin(x + s * gap * 0.03, y + gap * (0.13 - i * 0.012), gap * 0.004); }), (u) => gap * 0.052 * Math.sin(Math.PI * (0.2 + u * 0.8)) ** 0.7), silver, 0, 0, 0); },
  },
  'you-linen': {
    head: 'you-tailored', body: 'you-tailored', fit: 1, skull: [1, 1, 1], nose: 1, smirk: 0, droop: 0, cock: 0, look: {},
    cloth: { shades: ['#d8c8a4', '#efe3c8', '#f7eed9'], range: [0.19, 0.33], print: (g, W) => { threads(g, W, '#a8946a', 2600); block(g, W, '#dff0f2', SHIRT); block(g, W, '#ff7a5a', TIE); button(g, W, '#b98a5a', '#6a4426'); } },
    comb: under(PANAMA, 0.115),
    wear: (kit) => { strawHat(kit, PANAMA, 0.118, 0.03, 0x1d2740, straw('#f0dcae', '#c6a468', '#fff3d2'), (a) => [0.07, 0.016 - 0.034 * Math.cos(a) * (Math.cos(a) > 0 ? 1 : 0.6)]); },
  },
};
