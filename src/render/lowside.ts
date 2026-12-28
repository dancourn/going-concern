import * as THREE from 'three';
import { haze, cloud, halos, paints, picture, box, rod, ball, ring, lathe, rope, frond, type At, type Brush, type Kit, type Room } from './seaside';
import { FACE, canvas, lettering, marble, texture, wood } from './textures';

/**
 * The places in Lowside where people come to talk to you. Everything here is seen out of focus, over somebody's shoulder,
 * so what counts is big shapes, clear light and things that move. The streets are half the size they should be: that way more of them fits in the picture.
 * On a phone the picture is about a third as wide as it is far away, and only the part around eye height (1.62 m) is ever seen.
 */
export type LowsideId = 'attic' | 'alley' | 'office' | 'bank' | 'penthouse' | 'loft' | 'counter' | 'table' | 'studio';
type Ctx = CanvasRenderingContext2D;
type Ink = THREE.ColorRepresentation;
const std = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial(o);
const hot = (color: Ink, power: number): THREE.Color => new THREE.Color(color).multiplyScalar(power);
const pick = <T>(k: Kit, all: readonly T[]): T => all[Math.floor(k.rnd() * all.length)]!;

/** Moves a handful of pieces as if they were one. */
function put(parts: THREE.Object3D[], x: number, y: number, z: number, ry = 0, s = 1): void { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s)); for (const o of parts) o.applyMatrix4(m); }
/** The same, for something that will keep moving. */
function loose(k: Kit, parts: THREE.Object3D[]): THREE.Group { const g = new THREE.Group(); g.add(...parts); k.scene.add(g); return g; }
type Paints = ReturnType<typeof paints> & { lit: Brush };
function tins(k: Kit): Paints { const m = new THREE.MeshBasicMaterial({ vertexColors: true }), p = paints(k); return { ...p, lit: (color, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = p.dull(color, g, x, y, z, rx, ry, rz); o.material = m; o.castShadow = false; return o; } }; }

// ---- the sky and what is far away ----
/** The sky, 90 m away: `low` is the color at the horizon. */
function sky({ add, rnd }: Kit, top: string, mid: string, low: string, body: string, lit: string, power: number, draw?: (c: Ctx) => void): void {
  const map = texture(canvas(1024, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, top); g.addColorStop(0.55, mid); g.addColorStop(0.8, low); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.setTransform(w / 8, 0, 0, -w / 8, w / 2, h); for (let i = 0; i < 13; i++) cloud(c, rnd, (rnd() - 0.5) * 8, 1.15 + rnd() * 2.6, 0.7 + rnd() * 1.3, body, lit); draw?.(c);
  }), true);
  const o = add(new THREE.PlaneGeometry(120, 60), new THREE.MeshBasicMaterial({ map, color: hot(0xffffff, power) }), 0, 18, -90); o.castShadow = false;
}

// ---- a street ----
const WALLS = ['#e8b48a', '#d9775a', '#f0d9a8', '#a9c4b0', '#e7a0a0', '#c9b6d8', '#f2c46a', '#8fb7c9', '#d8c3a5'] as const, SHUT = ['#2f7f7a', '#c8452f', '#3a5f9a', '#4c8a4a', '#8a3f5c'] as const;
interface House { w: number; floors: number; wall: Ink; tone: Ink; sign?: string; glowing: number }
/** One house, 1.3 m of shop with floors of 0.95 m on top, looking towards +z. */
function house(k: Kit, p: Paints, { w, floors, wall, tone, sign, glowing }: House): THREE.Object3D[] {
  const { dull, shiny, lit } = p, H = 1.36 + floors * 0.95, trim = new THREE.Color(wall).lerp(new THREE.Color(0xfff6e6), 0.7), out: THREE.Object3D[] = [dull(wall, box(w, H, 1.6), 0, H / 2, -0.8), dull(trim, box(w + 0.12, 0.14, 0.2), 0, H, 0.04), dull(trim, box(w + 0.04, 0.07, 0.12), 0, 1.36, 0.03), dull(new THREE.Color(tone).multiplyScalar(0.8), box(w - 0.1, 1.3, 0.05), 0, 0.65, 0.01)];
  const add = (o: THREE.Object3D) => { out.push(o); };
  add(lit(hot(0xffc476, 0.9 + glowing * 0.9), box(w * 0.56, 0.66, 0.03), -w * 0.14, 0.62, 0.035)); add(lit(hot(0xffb060, 0.5 + glowing * 0.7), box(w * 0.18, 0.9, 0.03), w * 0.32, 0.47, 0.035)); for (const x of [-0.42, -0.14, 0.14]) add(dull(trim, box(0.035, 0.7, 0.04), w * x, 0.62, 0.05));
  if (sign) { const o = picture(k, lettering(sign, 512, 96, '#fff6e2', '#' + new THREE.Color(tone).multiplyScalar(0.62).getHexString()), w * 0.8, 0.24, 0, 1.18, 0.075, 1.15); out.push(o); }
  const n = Math.round(w / 0.26); for (let i = 0; i < n; i++) add(dull(i % 2 ? 0xfff6e8 : tone, box((w * 0.94) / n, 0.022, 0.52), (i + 0.5 - n / 2) * ((w * 0.94) / n), 0.98, 0.27, 0.52)), add(dull(i % 2 ? 0xfff6e8 : tone, box((w * 0.94) / n, 0.1, 0.018), (i + 0.5 - n / 2) * ((w * 0.94) / n), 0.8, 0.495));
  const cols = Math.max(2, Math.round(w / 0.62)), boxes = k.rnd() < 0.6;
  for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
    const x = (c + 0.5 - cols / 2) * (w / cols), y = 1.36 + 0.95 * f + 0.48, on = k.rnd() < glowing; add(dull(trim, box(0.36, 0.62, 0.05), x, y, 0.01)); add(on ? lit(hot(0xffc87c, 1.5), box(0.28, 0.54, 0.03), x, y, 0.03) : shiny(pick(k, ['#6fa3b8', '#8fc0cc', '#5b8ba4']), box(0.28, 0.54, 0.03), x, y, 0.03)); add(dull(trim, box(0.03, 0.54, 0.04), x, y, 0.04));
    if (boxes) { add(dull(tone, box(0.12, 0.6, 0.03), x - 0.25, y, 0.02)); add(dull(tone, box(0.12, 0.6, 0.03), x + 0.25, y, 0.02)); } if (k.rnd() < 0.45) { add(dull('#7a4a30', box(0.36, 0.08, 0.1), x, y - 0.34, 0.08)); for (let i = 0; i < 4; i++) add(dull(pick(k, ['#e8505a', '#ffd04a', '#ff8ab0', '#4f9a44', '#4f9a44']), ball(0.055, 7), x - 0.13 + i * 0.09, y - 0.28, 0.1)); }
  }
  if (k.rnd() < 0.5) { add(dull('#8a5a3c', rod(0.2, 0.22, 0.42), w * 0.2, H + 0.45, -0.6)); add(dull('#5f8a80', new THREE.ConeGeometry(0.26, 0.2, 14), w * 0.2, H + 0.76, -0.6)); for (const s of [-1, 1]) add(dull('#3a3430', box(0.03, 0.3, 0.03), w * 0.2 + s * 0.14, H + 0.14, -0.5)); } else add(dull('#a8604a', box(0.22, 0.5, 0.22), -w * 0.25, H + 0.25, -0.5));
  return out;
}
/** A tree in full leaf: light on top, darker underneath. */
function tree(k: Kit, p: Paints, tall: number, leaves: readonly string[] = ['#5f9a3c', '#7bb548', '#4a8438']): THREE.Object3D[] {
  const out = [p.dull('#6b4a32', rod(0.035, 0.06, tall * 0.6, 8), 0, tall * 0.3, 0)];
  for (let i = 0; i < 15; i++) { const a = i * 2.4, up = k.rnd(), r = tall * 0.3 * Math.sin(Math.PI * (0.18 + up * 0.72)); out.push(p.dull(new THREE.Color(pick(k, leaves)).multiplyScalar(0.72 + up * 0.5), new THREE.IcosahedronGeometry(tall * (0.13 + k.rnd() * 0.06), 1), Math.cos(a) * r, tall * (0.52 + up * 0.42), Math.sin(a) * r)); }
  return out;
}
/** Somebody going somewhere, 80 cm tall because the street is half size. */
function passer(k: Kit, p: Paints): THREE.Group {
  const top = pick(k, ['#e2574a', '#3f7fb5', '#f0b83c', '#f3ece0', '#4d9a6a', '#8a5fa8', '#e98ab0']), legs = pick(k, ['#33415f', '#5c4a3c', '#27303c', '#8a8f98']), skin = pick(k, ['#f0c09a', '#c98a5c', '#7a4a30', '#e8a67c']), hair = pick(k, ['#2a1c16', '#7a4a28', '#d8a850', '#b8b4b4']);
  return loose(k, [p.dull(legs, box(0.07, 0.34, 0.08), -0.045, 0.17, 0), p.dull(legs, box(0.07, 0.34, 0.08), 0.045, 0.17, 0.03), p.dull(top, new THREE.CapsuleGeometry(0.105, 0.17, 4, 10), 0, 0.47, 0), p.dull(top, new THREE.CapsuleGeometry(0.032, 0.2, 3, 6), -0.135, 0.45, 0.01, 0.15), p.dull(top, new THREE.CapsuleGeometry(0.032, 0.2, 3, 6), 0.135, 0.45, 0.01, -0.15), p.dull(skin, ball(0.088, 12), 0, 0.735, 0), p.dull(hair, ball(0.092, 12), 0, 0.76, -0.018)]);
}
function car(k: Kit, p: Paints, tone: Ink): THREE.Group {
  const parts: THREE.Object3D[] = [p.shiny(tone, box(0.62, 0.24, 1.36, 0.08), 0, 0.27, 0), p.shiny(tone, box(0.52, 0.06, 0.62, 0.025), 0, 0.59, -0.06), p.shiny('#2a3f4c', box(0.54, 0.22, 0.74, 0.06), 0, 0.47, -0.06), p.lit(hot(0xfff0c8, 3), box(0.12, 0.07, 0.02), -0.2, 0.29, 0.68), p.lit(hot(0xfff0c8, 3), box(0.12, 0.07, 0.02), 0.2, 0.29, 0.68), p.lit(hot(0xff3a28, 1.8), box(0.12, 0.06, 0.02), -0.2, 0.3, -0.68), p.lit(hot(0xff3a28, 1.8), box(0.12, 0.06, 0.02), 0.2, 0.3, -0.68)];
  for (const x of [-0.29, 0.29]) for (const z of [-0.42, 0.42]) parts.push(p.dull('#1c1c20', rod(0.12, 0.12, 0.09, 14), x, 0.12, z, 0, 0, Math.PI / 2)); return loose(k, parts);
}
/** Walks or drives up and down a line for ever. `from` and `to` are on the ground. */
function route({ move }: Kit, who: THREE.Group, from: [number, number], to: [number, number], secs: number, late: number, bob = 0): void {
  const far = Math.hypot(to[0] - from[0], to[1] - from[1]); who.rotation.y = Math.atan2(to[0] - from[0], to[1] - from[1]);
  move((t) => { const u = (t / secs + late) % 1; who.position.set(from[0] + (to[0] - from[0]) * u, Math.abs(Math.sin(u * far * 9)) * bob, from[1] + (to[1] - from[1]) * u); who.rotation.z = Math.sin(u * far * 9) * bob * 1.6; });
}
/** Small bulbs on wires from house to house. */
function garland(k: Kit, p: Paints, a: At, b: At, sag: number, n: number): void {
  const at = (u: number): At => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * sag, a[2] + (b[2] - a[2]) * u], spots = Array.from({ length: n }, (_, i) => at((i + 0.5) / n));
  p.dull('#4a3a30', rope(Array.from({ length: 9 }, (_, i) => at(i / 8)), 0.008, 20)); for (const [x, y, z] of spots) p.lit(hot(0xffc070, 5), ball(0.045, 8), x, y - 0.05, z); halos(k, spots.map(([x, y, z]): At => [x, y - 0.05, z + 0.03]), 0.5, 0xffa850, 0.5);
}
const SHOPS = ['BAKERY', 'FLOWERS', 'BOOKS', 'SHOES', 'CAFE', 'PIANOS', 'CHEESE', 'BARBER'] as const;
/** Two rows of houses running away from you. `mid` is the middle of the road, `half` how far the houses stand from it. */
function avenue(k: Kit, p: Paints, mid: number, half: number, from: number, to: number, glowing: number): void {
  let n = 0; for (const s of [-1, 1]) for (let z = from + (s > 0 ? 0.8 : 0); z > to; ) { const w = 1.9 + k.rnd() * 0.9, floors = 1 + Math.floor(k.rnd() * 2.6); put(house(k, p, { w, floors, wall: WALLS[(n * 4 + 1) % WALLS.length]!, tone: SHUT[(n * 3) % SHUT.length]!, glowing, ...(n % 2 ? {} : { sign: SHOPS[(n / 2) % SHOPS.length]! }) }), mid + s * half, 0, z - w / 2, (-s * Math.PI) / 2); z -= w + 0.04; n++; }
}

// ---- the rooms ----
/** Out on your corner, an hour before the lamps come on. This is where most people find you. */
const counter: Room = (k) => {
  const p = tins(k), { add, move } = k, { dull, shiny, metal, lit } = p, MID = -0.55, HALF = 1.75;
  sky(k, '#3f8fd0', '#8cc4e4', '#ffe2b0', '255,246,232', '255,206,160', 1.12);
  add(new THREE.PlaneGeometry(80, 100), std({ color: 0xc9a98a, roughness: 0.95 }), 0, -0.02, -40, -Math.PI / 2); add(new THREE.PlaneGeometry(2.3, 90), std({ color: 0x6d6a72, roughness: 0.9 }), MID, 0, -40, -Math.PI / 2); for (let z = -4; z > -44; z -= 1.6) dull('#ffe9b8', box(0.07, 0.01, 0.8), MID, 0.01, z);
  avenue(k, p, MID, HALF, -4.4, -40, 0.42);
  // Where the street ends: the station with its clock, and hills.
  put(house(k, p, { w: 3.4, floors: 1, wall: '#f0dcb4', tone: '#2f7f7a', glowing: 0.6 }), MID - 0.2, 0, -45); dull('#f0dcb4', box(1.1, 5.4, 1), MID - 1.1, 2.7, -45.6); dull('#5fae98', new THREE.ConeGeometry(0.95, 1.5, 4).rotateY(Math.PI / 4), MID - 1.1, 6.1, -45.6); lit(hot(0xfff4d8, 1.5), rod(0.4, 0.4, 0.05, 24), MID - 1.1, 4.6, -45.05, Math.PI / 2); dull('#3a3430', box(0.05, 0.3, 0.02), MID - 1.1, 4.72, -45); dull('#3a3430', box(0.22, 0.05, 0.02), MID - 1, 4.6, -45);
  for (const [x, y, s, c] of [[-16, -4, 12, '#8fb58a'], [6, -5, 13, '#a3c08c'], [26, -6, 16, '#7fa98c']] as const) dull(c, new THREE.SphereGeometry(s, 24, 12), x, y, -72);
  for (const [i, z] of [-7, -11.5, -16, -21, -27, -34].entries()) for (const s of [-1, 1]) if (i % 2 === (s > 0 ? 1 : 0)) put(tree(k, p, 1.9 + k.rnd() * 0.4), MID + s * (HALF - 0.42), 0, z); else { const x = MID + s * (HALF - 0.4); metal('#3a4448', rod(0.022, 0.035, 1.8, 8), x, 0.9, z); lit(hot(0xffd090, 3.4), ball(0.12, 12), x, 1.88, z); halos(k, [[x, 1.88, z + 0.1]], 1.5, 0xffb060, 0.45); }
  garland(k, p, [MID - HALF, 2.5, -6.4], [MID + HALF, 2.65, -7.2], 0.35, 11); garland(k, p, [MID - HALF, 2.6, -11], [MID + HALF, 2.5, -12], 0.4, 11); garland(k, p, [MID - HALF, 2.6, -18], [MID + HALF, 2.6, -19], 0.4, 9);
  for (const [i, tone] of ['#f2b52c', '#e2574a', '#4f9fc0', '#f4eee2'].entries()) route(k, car(k, p, tone), i % 2 ? [MID + 0.55, -44] : [MID - 0.55, -4.6], i % 2 ? [MID + 0.55, -4.6] : [MID - 0.55, -44], 19, i * 0.27 + 0.1);
  for (let i = 0; i < 9; i++) { const x = MID + (i % 2 ? 1 : -1) * (HALF - 0.34 - k.rnd() * 0.3), up = i % 3 > 0; route(k, passer(k, p), [x, up ? -30 : -4.8], [x, up ? -4.8 : -30], 44 + k.rnd() * 14, k.rnd(), 0.02); }
  const birds = loose(k, [0, 1, 2, 3].flatMap((i) => [-1, 1].map((s) => dull('#5c6a78', box(0.26, 0.02, 0.07), s * 0.11 + i * 0.7, (i % 2) * 0.3, 0, 0, 0, s * 0.35)))); move((t) => { birds.position.set(((t * 0.55 + 4) % 13) - 7, 5.1 + Math.sin(t * 0.6) * 0.15, -34); });
  k.sun(0xffe0b4, 4.7, [-9, 13, 5], [1, 0.6, -15], 0.62); k.spot(0xff9a50, 5, [3, 3, -3], [-2, 1.4, -8], 0.6); k.spot(0x9cc4ff, 4, [-4, 4, 2], [1, 1, -7], 0.6); k.point(0xffb060, 3, MID, 2.4, -7, 7); k.fill(0xcfe4ff, 0xc09a78, 1.35);
  // Your own cart: the edge of its roof, a bottle of each sauce, and steam.
  const roof: THREE.Object3D[] = []; for (let i = 0; i < 9; i++) { const tone = i % 2 ? hot(0xffeed4, 0.8) : hot(0xe03c2c, 0.95); roof.push(lit(tone, box(0.12, 0.22, 0.03, 0.01), (i - 4) * 0.12, 0.1, 0), lit(tone, rod(0.06, 0.06, 0.03, 18), (i - 4) * 0.12, -0.01, 0, Math.PI / 2)); } k.edge(loose(k, roof), { side: 0, top: true, size: 1.12, tall: 0.5 });
  const sauce = (color: Ink, x: number, s: number) => [shiny(color, rod(0.085 * s, 0.095 * s, 0.36 * s, 20), x, 0.18 * s - 0.3, 0), shiny(color, new THREE.ConeGeometry(0.05 * s, 0.2 * s, 16), x, 0.46 * s - 0.3, 0)]; k.edge(loose(k, [...sauce('#d8281e', 0.08, 1.15), ...sauce('#ffbe1e', -0.17, 1), metal('#d8dcde', box(1, 0.05, 0.3), 0, -0.33, 0)]), { side: 1, size: 0.8, tall: 0.62 });
  return { env: 0.35, bounce: 0xb8a590, look: { left: 0xffc890, right: 0x9cc8ff, air: 0.05, beam: 0xffdca8 }, tilt: 0.8 };
};

/** The lane behind the shops in the middle of the day: washing, flowers, a mural, and somebody's cat. */
const alley: Room = (k) => {
  const p = tins(k), { add, move } = k, { dull, shiny, metal, lit, leaf } = p, MID = -0.35, HALF = 1.3;
  sky(k, '#2f8ad8', '#7cc4ee', '#dff2f4', '255,255,255', '226,238,246', 1.1);
  const bricks = (base: string, seed: number): THREE.CanvasTexture => texture(canvas(512, 512, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); for (let r = 0; r < 24; r++) for (let i = -1; i < 9; i++) { const v = k.rnd(); c.fillStyle = v < 0.5 ? `rgba(70,20,10,${v * 0.42})` : `rgba(255,220,180,${(v - 0.5) * 0.5})`; c.fillRect((i + (r % 2) / 2) * 60 + 2, (r * h) / 24 + 2, 56, h / 24 - 4); } void seed; }), true, 7, 1.5);
  add(new THREE.PlaneGeometry(60, 60), std({ color: 0xc8b8a4, roughness: 0.95 }), 0, 0, -20, -Math.PI / 2);
  for (const s of [-1, 1]) {
    const shut = s < 0 ? '#3f8f86' : '#4a7fb0', wall = std({ map: bricks(s < 0 ? '#c8694a' : '#d89a6a', s), roughness: 0.95 }), x = MID + s * HALF; add(new THREE.PlaneGeometry(26, 5.4), wall, x, 2.7, -17, 0, (-s * Math.PI) / 2); dull('#f0dcc0', box(0.16, 0.16, 26), x - s * 0.02, 5.4, -17); dull('#e8d8c0', box(0.12, 0.12, 26), x, 1.7, -17); if (s < 0) dull('#c8694a', box(9, 5.4, 0.2), x - 4.5, 2.7, -4); else dull('#d89a6a', box(9, 5.4, 0.2), x + 4.5, 2.7, -4);
    for (let i = 0; i < 8; i++) for (const y of [1.15, 2.45, 3.9]) {
      const z = -5.4 - i * 2.9 - (s > 0 ? 1.1 : 0); if (y < 2 && i % 3 === 1) { const tone = pick(k, SHUT); dull(tone, box(0.06, 1.5, 0.72), x - s * 0.02, 0.75, z); dull('#f4e6cc', box(0.05, 1.62, 0.84), x, 0.8, z); lit(hot(0xffd090, 2.4), ball(0.08, 10), x - s * 0.14, 1.78, z); continue; }
      dull('#f7ead2', box(0.08, 0.86, 0.66), x, y, z); (k.rnd() < 0.3 ? lit(hot(0xffca80, 1.4), box(0.1, 0.74, 0.54), x, y, z) : shiny('#7fb4c8', box(0.1, 0.74, 0.54), x, y, z)); dull('#f7ead2', box(0.12, 0.76, 0.05), x, y, z); for (const e of [-1, 1]) dull(shut, box(0.05, 0.82, 0.24), x - s * 0.06, y, z + e * 0.47);
      dull('#a85a3a', box(0.2, 0.13, 0.66), x - s * 0.14, y - 0.5, z); for (let j = 0; j < 7; j++) dull(pick(k, ['#e8405a', '#ffcf3a', '#ff8ab8', '#5aa348', '#6fb850', '#ffffff']), ball(0.09, 7), x - s * (0.12 + k.rnd() * 0.1), y - 0.4 + k.rnd() * 0.05, z - 0.27 + j * 0.09);
    }
    for (const z of [-9, -18]) { for (const y of [2.95, 4.2]) { metal('#3f5a5a', box(0.6, 0.05, 1.5), x - s * 0.3, y - 1.1, z); for (const e of [-0.7, -0.35, 0, 0.35, 0.7]) metal('#3f5a5a', box(0.02, 0.4, 0.02), x - s * 0.58, y - 0.88, z + e); metal('#3f5a5a', box(0.03, 0.03, 1.5), x - s * 0.58, y - 0.68, z); } }
  }
  // The mural: a hot dog with wings. Nobody knows who painted it.
  const art = canvas(512, 512, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#22b0b0'); g.addColorStop(1, '#ffd24a'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.22)' : 'rgba(255,90,80,.35)'; c.beginPath(); c.moveTo(256, 270); c.arc(256, 270, 500, i * 0.3927, i * 0.3927 + 0.2); c.fill(); } c.fillStyle = '#fff'; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { c.save(); c.translate(256 + s * 90, 220); c.rotate(s * (-0.9 + i * 0.32)); c.beginPath(); c.ellipse(s * 80, 0, 100 - i * 14, 24, 0, 0, 7); c.fill(); c.restore(); } c.lineCap = 'round'; const tube = (ink: string, wide: number, y: number, l: number) => { c.strokeStyle = ink; c.lineWidth = wide; c.beginPath(); c.moveTo(256 - l, y); c.quadraticCurveTo(256, y + 40, 256 + l, y); c.stroke(); }; tube('#e8a040', 110, 290, 120); tube('#d8402e', 66, 268, 150); c.strokeStyle = '#ffe24a'; c.lineWidth = 16; c.beginPath(); for (let i = 0; i <= 40; i++) c.lineTo(110 + i * 7.3, 274 + Math.sin(i * 0.9) * 14 + Math.sin((i / 40) * Math.PI) * 18); c.stroke(); });
  const mural = add(new THREE.PlaneGeometry(3.4, 2.5), std({ map: texture(art, true), roughness: 0.9 }), MID - HALF + 0.05, 2.05, -12.6, 0, Math.PI / 2); mural.castShadow = false; dull('#c8694a', box(0.04, 5.4, 3.4), MID - HALF + 0.03, 2.7, -12.6);
  // Washing that dries from house to house.
  for (const [i, z] of [-7, -10.2, -14, -19].entries()) { const y = 3.15 + (i % 2) * 0.5; dull('#f4ecd8', rope([[MID - HALF, y + 0.12, z], [MID, y - 0.06, z], [MID + HALF, y + 0.12, z]], 0.008, 12)); for (let j = 0; j < 5; j++) { const x = MID - HALF + 0.32 + j * 0.5, h = 0.34 + k.rnd() * 0.26, sheet = loose(k, [dull(pick(k, ['#ffffff', '#ffd04a', '#f27a6a', '#6fc0d0', '#fff2dc', '#9ad08a']), box(0.36, h, 0.015), 0, -h / 2, 0)]); sheet.position.set(x, y + 0.02 - Math.sin((j + 0.6) * 0.6) * 0.06, z); move((t) => { sheet.rotation.x = Math.sin(t * 1.4 + j * 0.8 + i) * 0.22 + 0.08; }); } }
  // The big street at the end, in full sun.
  add(new THREE.PlaneGeometry(40, 3), std({ color: 0x77747c, roughness: 0.9 }), 0, 0.02, -32.5, -Math.PI / 2); for (let i = -4; i <= 4; i++) put(house(k, p, { w: 2.6, floors: 2 + (i & 1), wall: WALLS[(i + 11) % 9]!, tone: SHUT[(i + 9) % 5]!, glowing: 0.2 }), MID + i * 2.65, 0, -35); for (const x of [-1.2, 1.4]) put(tree(k, p, 2.6), MID + x, 0, -34);
  for (const [i, tone] of ['#f2b52c', '#d8402e', '#4f9fc0'].entries()) route(k, car(k, p, tone), i % 2 ? [-9, -32] : [9, -33], i % 2 ? [9, -32] : [-9, -33], 9, i * 0.36); for (let i = 0; i < 6; i++) { const side = i % 2 ? 1 : -1; route(k, passer(k, p), i < 4 ? [MID + side * (0.25 + k.rnd() * 0.5), -30] : [-6 * side, -30.5], i < 4 ? [MID + side * (0.25 + k.rnd() * 0.5), -5] : [6 * side, -30.5], 38 + k.rnd() * 12, k.rnd(), 0.02); }
  for (const [x, z, s] of [[-0.95, -7.4, 1], [0.92, -8.6, 1.2], [-0.98, -16, 1.2], [0.95, -20, 1.4]] as const) { put([shiny('#c8683c', rod(0.16, 0.12, 0.26, 14), 0, 0.13, 0), ...Array.from({ length: 9 }, (_, i) => leaf(['#4f9a44', '#7bc04f', '#3f8440'][i % 3]!, frond(0.5, 0.9, 0.9, k.rnd), 0, 0.26, 0, 0, i * 0.7))], MID + x, 0, z, 0, s); }
  // The cat on the fire escape.
  const cat = loose(k, [dull('#3a3036', new THREE.CapsuleGeometry(0.09, 0.14, 4, 10), 0, 0.13, 0, 0.3), dull('#3a3036', ball(0.085, 12), 0, 0.32, 0.05), ...[-1, 1].map((s) => dull('#3a3036', new THREE.ConeGeometry(0.03, 0.07, 8), s * 0.05, 0.4, 0.05))]), tail = loose(k, [dull('#3a3036', rope([[0, 0, 0], [0.03, -0.16, 0.02], [-0.04, -0.3, 0.03]], 0.025, 12))]); cat.position.set(MID + HALF - 0.42, 1.88, -8.7); tail.position.set(MID + HALF - 0.42, 1.9, -8.6); move((t) => { tail.rotation.z = Math.sin(t * 1.6) * 0.5; cat.rotation.y = Math.sin(t * 0.4) * 0.5 - 0.3; });
  k.sun(0xfff2d8, 5, [-3.2, 16, 1], [0.6, 0, -15], 0.62); k.spot(0xffd8a0, 7, [2, 4, 0], [-1.6, 1.8, -11], 0.5); k.spot(0x9cd0ff, 5, [-3, 5, 1], [1.4, 2, -9], 0.6); k.point(0xffd8b0, 2, MID, 2.6, -8, 8); k.fill(0xd8ecff, 0xd09a78, 1.5);
  const pot = [shiny('#d8683c', rod(0.2, 0.14, 0.3, 20), 0, -0.32, 0), ...Array.from({ length: 13 }, (_, i) => leaf(['#4f9a44', '#8ccc55', '#3f8a48'][i % 3]!, frond(0.52, 1.1, 0.95, k.rnd), 0, -0.2, 0, 0, i * 0.5)), ...Array.from({ length: 7 }, (_, i) => dull(['#ff5a78', '#ffd23e'][i % 2]!, ball(0.05, 10), Math.cos(i * 2.4) * 0.22, 0.12 + (i % 3) * 0.09, 0.2))]; k.edge(loose(k, pot), { side: 1, size: 0.95, tall: 0.8 });
  k.edge(loose(k, Array.from({ length: 16 }, (_, i) => leaf(['#5aa348', '#86c653', '#3f8a48'][i % 3]!, frond(0.42, 0.15, 1.5, k.rnd), -0.3 + (i % 5) * 0.12, 0.28 - (i % 4) * 0.07, 0, 0, i * 0.9))), { side: -1, top: true, size: 0.8, tall: 0.7 });
  return { env: 0.35, bounce: 0xc4aa92, look: { left: 0xfff0d0, right: 0x9cd0ff, air: 0.05, beam: 0xfff0d0 }, tilt: 0.75 };
};

/** Painted walls for everybody who has an office, so no two of them sit in the same one. */
const PAINTED: Partial<Record<string, [wall: string, wood: string]>> = { marge: ['#8fb8a0', '#c88a54'], gil: ['#7f9fc4', '#8a5a3c'], lorraine: ['#d98a8a', '#b8784a'], priya: ['#5fb0b0', '#d89a5a'], quill: ['#c4b48a', '#8a5f40'], 'you-pressed': ['#e0b070', '#a8683c'] };
/** An office with a window, a full bookcase, and more plants than anybody waters. */
const office: Room = (k) => {
  const p = tins(k), { add, move, rnd } = k, { dull, shiny, metal, lit, leaf } = p, [paint, timber] = PAINTED[k.who] ?? ['#8fb8a0', '#c88a54'], BACK = -3.3, WIN = -0.95;
  sky(k, '#3f97dc', '#8fd0f0', '#e4f4f2', '255,255,255', '232,242,248', 1.25);
  // The city outside.
  for (let j = 0; j < 3; j++) for (let i = -7; i < 8; i++) { const h = 2.2 + rnd() * 4.4 - j * 1.1, w = 1.3 + rnd() * 0.9, x = i * 1.75 + j * 0.6, z = -26 + j * 5; dull(new THREE.Color(pick(k, WALLS)).lerp(new THREE.Color('#bcd8ea'), 0.55 - j * 0.2), box(w, h + 4, 1.4), x, h / 2 - 2, z); for (let y = 0; y < h - 0.5; y += 0.55) for (let q = -w / 2 + 0.25; q < w / 2 - 0.1; q += 0.36) shiny('#6f9cb8', box(0.2, 0.32, 0.03), x + q, y, z + 0.71); }
  put(tree(k, p, 3), WIN - 0.9, -0.8, -8); put(tree(k, p, 2.6), WIN + 1.3, -1, -9);
  add(new THREE.PlaneGeometry(24, 12), std({ map: texture(wood('#6a4428', '#c08a58', 3), true, 5, 3), roughness: 0.6 }), 0, 0, 0, -Math.PI / 2);
  // The wall leaves room for the window: 1.3 m wide, from 0.95 to 2.75.
  const L = WIN - 0.62, R = WIN + 0.62; dull(paint, box(9, 4.4, 0.12), L - 4.5, 2, BACK); dull(paint, box(9, 4.4, 0.12), R + 4.5, 2, BACK); dull(paint, box(1.3, 1, 0.12), WIN, 0.4, BACK); dull(paint, box(1.3, 1.4, 0.12), WIN, 3.45, BACK);
  for (const x of [L - 9, L - 3.2, L, R]) dull('#fff4e0', box(0.12, 2, 0.2), x, 1.85, BACK + 0.05); for (const y of [0.92, 2.76]) dull('#fff4e0', box(1.5, 0.12, 0.26), WIN, y, BACK + 0.08); dull('#fff4e0', box(0.05, 1.8, 0.08), WIN, 1.85, BACK); dull('#fff4e0', box(1.3, 0.05, 0.08), WIN, 2.1, BACK);
  const cloth = new THREE.Color(paint).offsetHSL(0.42, 0.1, 0.08); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) dull(cloth, rod(0.055, 0.06, 2.1, 10), WIN + s * (0.74 + i * 0.075), 1.85, BACK + 0.2 + (i % 2) * 0.05); metal('#d8a850', rod(0.02, 0.02, 2.3, 10), WIN, 2.92, BACK + 0.22, 0, 0, Math.PI / 2);
  // Things on the window sill.
  put([shiny('#e8a03c', rod(0.09, 0.065, 0.14, 16), 0, 0.07, 0), ...Array.from({ length: 9 }, (_, i) => leaf(['#5aa348', '#86c653', '#3f8a48'][i % 3]!, frond(0.36, 1.1, 1, rnd), 0, 0.13, 0, 0, i * 0.7))], WIN - 0.36, 0.98, BACK + 0.18); put([shiny('#f4f0e6', rod(0.07, 0.05, 0.12, 16), 0, 0.06, 0), dull('#6fae58', ball(0.085, 12), 0, 0.17, 0), dull('#ff7a9a', ball(0.03, 8), 0.02, 0.26, 0.02)], WIN + 0.34, 0.98, BACK + 0.18);
  // The bookcase, floor to ceiling, going on for as long as the screen is wide.
  const bind = ['#d8503c', '#e8a83c', '#3f8a8a', '#3f5f9a', '#f2e4c4', '#8a4f6a', '#5a9a5a', '#e8785a']; for (let c = 0; c < 6; c++) {
    const x = R + 0.92 + c * 1.24; dull(timber, box(0.07, 3.2, 0.36), x - 0.62, 1.6, BACK + 0.24); dull(new THREE.Color(timber).multiplyScalar(0.55), box(1.2, 3.2, 0.04), x, 1.6, BACK + 0.08);
    for (let r = 0; r < 7; r++) { const y = 0.3 + r * 0.44; dull(timber, box(1.24, 0.05, 0.36), x, y, BACK + 0.24); for (let q = -0.54; q < 0.5; ) { const w = 0.045 + rnd() * 0.055, h = 0.24 + rnd() * 0.12; if (rnd() < 0.1) { q += 0.18; continue; } dull(pick(k, bind), box(w, h, 0.22), x + q + w / 2, y + 0.03 + h / 2, BACK + 0.27, 0, 0, rnd() < 0.08 ? 0.18 : 0); q += w + 0.004; } }
  }
  for (const [x, y, w, h, ink] of [[L - 0.75, 2.2, 0.62, 0.78, '#e8785a'], [L - 0.75, 1.35, 0.62, 0.5, '#3f8a8a'], [L - 1.6, 1.9, 0.7, 0.9, '#e8a83c'], [L - 2.5, 2, 0.6, 0.7, '#3f5f9a']] as const) { dull('#8a5a36', box(w, h, 0.05), x, y, BACK + 0.09); dull('#fff6e4', box(w - 0.1, h - 0.1, 0.05), x, y, BACK + 0.1); dull(ink, box(w - 0.28, h - 0.3, 0.05), x, y, BACK + 0.11); }
  // A ceiling lamp and a fan that never helps.
  metal('#d8a850', rod(0.008, 0.008, 1, 6), 0.72, 2.95, -2.2); const shade = shiny('#f2b84a', lathe([[0.03, 0.2], [0.09, 0.17], [0.24, 0], [0.235, -0.01]].reverse() as [number, number][], 22), 0.72, 2.32, -2.2); shade.castShadow = false; lit(hot(0xffe0a0, 4), ball(0.075, 14), 0.72, 2.32, -2.2); halos(k, [[0.72, 2.3, -2.1]], 1.3, 0xffc070, 0.5);
  const dust = loose(k, Array.from({ length: 7 }, (_, i) => leaf('#fff4d0', box(0.02, 0.02, 0.002), Math.sin(i * 7) * 0.7, (i / 7) * 1.6, Math.cos(i * 5) * 0.4))); dust.position.set(WIN + 0.4, 1, -2.6); move((t) => { dust.rotation.y = t * 0.1; dust.position.y = 1 + Math.sin(t * 0.3) * 0.15; });
  k.sun(0xffeccc, 5.2, [-4.6, 5.8, -12], [0.35, 0.9, -1], 0.36); k.spot(0xffd8a4, 9, [1.6, 3.4, 1.2], [0.6, 1.6, BACK], 0.8); k.spot(0xcfe8ff, 6, [-2.6, 3, 1], [-0.8, 1.8, BACK], 0.7); k.point(0xffc070, 2.6, 0.72, 2.2, -2, 5); k.fill(0xe4f0ff, 0xc89a70, 1.45);
  // The desk lamp, and a stack of files.
  k.edge(loose(k, [shiny('#1f8a62', new THREE.CapsuleGeometry(0.11, 0.3, 8, 22).rotateZ(Math.PI / 2), 0, 0.12, 0), metal('#e0a848', rod(0.018, 0.018, 0.42, 10), 0, -0.1, 0), metal('#e0a848', rod(0.13, 0.15, 0.04, 24), 0, -0.34, 0), lit(hot(0xffe8b0, 2), new THREE.CapsuleGeometry(0.05, 0.24, 6, 16).rotateZ(Math.PI / 2), 0, 0.045, 0.03)]), { side: 1, size: 0.75, tall: 0.66 });
  return { env: 0.4, bounce: 0xc8b298, look: { left: 0xe4f4ff, right: 0xffc484, air: 0.06, beam: 0xfff0d0 }, tilt: 1 };
};

/** The great hall of the First Reluctant Bank. It is much bigger than it needs to be, on purpose. */
const bank: Room = (k) => {
  const p = tins(k), { add, move } = k, { dull, shiny, metal, lit } = p, MID = -0.3, HALF = 1.5, END = -19;
  const stone = std({ map: texture(marble(4, '#f6eddc', '#c0ac90'), true, 1, 2), roughness: 0.35 }), tiles = std({ map: texture(canvas(256, 256, (c) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#f4ead6' : '#5f8a80'; c.fillRect(i * 128, j * 128, 128, 128); } }), true, 16, 24), roughness: 0.14 }); add(new THREE.PlaneGeometry(24, 36), tiles, MID, 0, -12, -Math.PI / 2);
  dull('#f4e4c4', box(24, 0.2, 30), MID, 5.2, -12); for (let i = 0; i < 9; i++) dull('#fff6e2', box(24, 0.24, 0.3), MID, 5.05, -3 - i * 2.2);
  // Sunlight falls through tall windows between the columns.
  for (const s of [-1, 1]) { dull('#ecd8b4', box(0.2, 5.4, 26), MID + s * (HALF + 1.5), 2.6, -9); for (let i = 0; i < 7; i++) {
    const z = -4.6 - i * 2.2, x = MID + s * HALF; add(new THREE.CylinderGeometry(0.17, 0.2, 3.7, 22), stone, x, 2.1, z); for (const [y, w] of [[0.12, 0.56], [4, 0.6], [4.16, 0.72]] as const) dull('#fff2d8', box(w, 0.16, w), x, y, z); metal('#e8b850', new THREE.TorusGeometry(0.19, 0.03, 8, 24).rotateX(Math.PI / 2), x, 0.34, z); metal('#e8b850', new THREE.TorusGeometry(0.19, 0.04, 8, 24).rotateX(Math.PI / 2), x, 3.84, z);
    const wx = MID + s * (HALF + 1.38), wz = z - 1.1; lit(hot(s < 0 ? 0xfff4d8 : 0xcfe8ff, s < 0 ? 1.9 : 1.2), box(0.04, 2.3, 1), wx, 2.3, wz); lit(hot(s < 0 ? 0xfff4d8 : 0xcfe8ff, s < 0 ? 1.9 : 1.2), rod(0.5, 0.5, 0.04, 24), wx, 3.45, wz, 0, 0, Math.PI / 2); for (const e of [-0.25, 0.25]) dull('#8a6a3c', box(0.08, 2.8, 0.04), wx - s * 0.02, 2.4, wz + e); for (const y of [1.7, 2.5, 3.3]) dull('#8a6a3c', box(0.08, 0.04, 1), wx - s * 0.02, y, wz);
  } dull('#fff2d8', box(0.7, 0.4, 26), MID + s * HALF, 4.4, -9); }
  // The vault at the far end, round and very shut.
  dull('#e8d4b0', box(24, 5.6, 0.3), MID, 2.7, END); const VX = MID, VY = 2.25, face = (r: number, d: number, brush: Brush, ink: Ink, z: number) => brush(ink, rod(r, r, d, 48), VX, VY, END + z, Math.PI / 2); face(2.05, 0.3, metal, '#e0a840', 0.2); face(1.86, 0.4, metal, '#8a98a4', 0.25); face(1.4, 0.5, metal, '#b8c4cc', 0.28); face(0.62, 0.62, metal, '#e0a840', 0.3); for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; metal('#f0c060', ball(0.1, 12), VX + Math.cos(a) * 1.63, VY + Math.sin(a) * 1.63, END + 0.48); }
  const wheel = loose(k, [metal('#f0c060', ring(0.8, 0.06)), ...Array.from({ length: 4 }, (_, i) => metal('#f0c060', rod(0.045, 0.045, 1.9, 10), 0, 0, 0, 0, 0, (i * Math.PI) / 4)), metal('#fff0c0', ball(0.16, 14))]); wheel.position.set(VX, VY, END + 0.8); move((t) => { wheel.rotation.z = t * 0.25; });
  // The clerks' counter on the right, brass and glass, a lamp for everybody. Ropes on the left, for the line.
  dull('#8a5230', box(0.6, 1.05, 11), MID + HALF - 0.6, 0.5, -10.5); shiny('#f4e6cc', box(0.72, 0.07, 11), MID + HALF - 0.62, 1.06, -10.5); for (let i = 0; i < 5; i++) { const z = -5.6 - i * 2.2, x = MID + HALF - 0.62; metal('#e8b850', box(0.04, 0.9, 0.05), x, 1.55, z - 0.7); metal('#e8b850', box(0.05, 0.06, 2.2), x, 2, z); for (let j = -2; j <= 2; j++) metal('#e8b850', rod(0.011, 0.011, 0.86, 6), x, 1.54, z + j * 0.2); shiny('#2f9a6a', new THREE.CapsuleGeometry(0.07, 0.2, 6, 14).rotateX(Math.PI / 2), x - 0.1, 1.4, z + 0.7); lit(hot(0xffe0a0, 3.2), box(0.08, 0.03, 0.24), x - 0.1, 1.33, z + 0.7); const clerk = passer(k, p); clerk.position.set(x + 0.4, 0.82, z); clerk.rotation.y = -Math.PI / 2; move((t) => { clerk.rotation.z = Math.sin(t * 0.7 + i * 2) * 0.05; }); }
  for (let i = 0; i < 6; i++) { const z = -5 - i * 1.5, x = MID - 0.7; metal('#e8b850', rod(0.03, 0.03, 0.8, 10), x, 0.4, z); metal('#f0c868', ball(0.055, 12), x, 0.84, z); dull('#c02838', rope([[x, 0.74, z], [x, 0.58, z - 0.75], [x, 0.74, z - 1.5]], 0.035, 12)); if (i < 5) { const p1 = passer(k, p); p1.position.set(x - 0.32, 0, z - 0.4); p1.rotation.y = Math.PI; move((t) => { p1.rotation.z = Math.sin(t * 0.9 + i * 1.7) * 0.04; }); } }
  for (const z of [-6.4, -11, -15.4]) { metal('#e8b850', rod(0.02, 0.02, 1.4, 8), MID, 4.4, z); metal('#e8b850', new THREE.TorusGeometry(0.42, 0.03, 8, 28).rotateX(Math.PI / 2), MID, 3.7, z); for (let i = 0; i < 8; i++) lit(hot(0xffe2a8, 4), ball(0.07, 10), MID + Math.cos(i * 0.785) * 0.42, 3.8, z + Math.sin(i * 0.785) * 0.42); halos(k, [[MID, 3.8, z + 0.5]], 2.2, 0xffc878, 0.4); }
  route(k, passer(k, p), [MID + 0.1, -18], [MID + 0.25, -4], 30, 0.2, 0.02); route(k, passer(k, p), [MID - 0.2, -4.4], [MID - 0.1, -18], 34, 0.6, 0.02);
  k.sun(0xfff0cc, 5, [-9, 9, -6], [1, 0.6, -10.5], 0.7); k.spot(0xffe4b4, 20, [0, 4.6, -6], [MID, 2, END], 0.7); k.spot(0xcfe4ff, 14, [2, 4, 1], [-2, 2, -8], 0.7); k.point(0xffd090, 7, MID, 3.4, -8, 12); k.fill(0xfff2e2, 0xd8b484, 1.7);
  k.edge(loose(k, [metal('#f0c060', rod(0.05, 0.05, 0.9, 16), 0, -0.42, 0), metal('#ffd878', ball(0.12, 22), 0, 0.1, 0), dull('#d02c3c', rope([[0, -0.08, 0], [0.4, -0.34, 0.05], [0.9, -0.16, 0]], 0.06, 24), 0, 0, 0)]), { side: 1, size: 0.72, tall: 0.6 });
  return { env: 0.45, bounce: 0xd0bc9c, look: { left: 0xfff0d0, right: 0xc4dcff, air: 0.08, beam: 0xfff0cc }, tilt: 0.85 };
};

/** The top floor, late in the afternoon. Everybody down there is very small. */
const penthouse: Room = (k) => {
  const p = tins(k), { add, move, rnd } = k, { dull, shiny, metal, lit, leaf } = p, BACK = -3.4;
  sky(k, '#4a86d8', '#9cc0ea', '#ffd2a0', '255,236,220', '255,178,130', 1.2, (c) => { haze(c, 1.1, 0.95, 1.6, 0.9, '255,238,190', 0.95); });
  // Towers of glass, with the sun on one side of them.
  for (let j = 0; j < 4; j++) for (let i = -9; i < 10; i++) { const h = 1 + rnd() * 5.5 + (rnd() < 0.2 ? 3 : 0) - j * 1.6, w = 1.3 + rnd() * 1.2, x = i * 2.3 + (j % 2) * 1.1, z = -46 + j * 9, tone = new THREE.Color(pick(k, ['#5a9cc4', '#6fb4c8', '#e0a87c', '#8a86c4', '#f0d0a0', '#4f82b4'])).lerp(new THREE.Color('#f4c8b0'), 0.42 - j * 0.13); lit(hot(tone, 0.92), box(w, h + 9, w), x, h / 2 - 3.9, z, 0, 0.5); lit(tone.clone().multiply(new THREE.Color('#9a94c8')), box(0.03, h + 9, w), x - Math.cos(0.5) * (w / 2 + 0.01), h / 2 - 3.9, z + Math.sin(0.5) * (w / 2 + 0.01), 0, 0.5); if (rnd() < 0.3) metal('#d8e0e8', rod(0.03, 0.06, 1.6, 6), x, h + 1.3, z);
    for (let y = -0.6; y < h + 0.3; y += 0.42) { lit(new THREE.Color(tone).multiplyScalar(0.7), box(w + 0.06, 0.06, w + 0.06), x, y, z, 0, 0.5); if (j > 0) for (let q = 0; q < 3; q++) if (rnd() < 0.42) lit(hot(0xffd890, 1.5), box(w * 0.2, 0.24, 0.02), x + (Math.cos(0.5) * (q - 1) * w) / 3.2 + Math.sin(0.5) * (w / 2 + 0.02), y + 0.21, z - (Math.sin(0.5) * (q - 1) * w) / 3.2 + Math.cos(0.5) * (w / 2 + 0.02), 0, 0.5); } }
  const blimp = loose(k, [shiny('#f4f0e6', new THREE.SphereGeometry(1, 24, 14).scale(1.5, 0.55, 0.55)), shiny('#e2574a', new THREE.SphereGeometry(1.01, 24, 14).scale(0.5, 0.56, 0.56)), dull('#e2574a', box(0.5, 0.7, 0.05), -1.45, 0, 0), dull('#e2574a', box(0.5, 0.05, 0.7), -1.45, 0, 0), dull('#5a4a40', box(0.5, 0.18, 0.2), 0, -0.6, 0)]); move((t) => { blimp.position.set(((t * 0.18 + 6) % 16) - 8, 6 + Math.sin(t * 0.3) * 0.15, -34); });
  add(new THREE.PlaneGeometry(24, 9), std({ map: texture(marble(9, '#e8dccc', '#b09a84'), true, 3, 2), roughness: 0.12 }), 0, 0, 0, -Math.PI / 2); dull('#fff0dc', box(24, 0.2, 5), 0, 3.3, BACK + 1.6);
  for (let i = -6; i <= 6; i++) metal('#4a4642', box(0.055, 3.4, 0.09), i * 1.5 - 0.15, 1.7, BACK); for (const y of [0.05, 2.72]) metal('#4a4642', box(20, 0.06, 0.1), 0, y, BACK); for (const s of [-1, 1]) for (let i = 0; i < 8; i++) dull('#fff2e0', rod(0.07, 0.08, 3.4, 10), s * 4.6 + i * 0.12, 1.7, BACK + 0.25 + (i % 2) * 0.06);
  // A sofa nobody sits on, a tree in a pot, a lamp like a bow, and a statue of money.
  put([dull('#d8664a', box(2, 0.4, 0.8, 0.1), 0, 0.42, 0), dull('#d8664a', box(2, 0.62, 0.24, 0.1), 0, 0.82, -0.34), ...[-1, 1].map((s) => dull('#d8664a', box(0.24, 0.6, 0.8, 0.1), s * 0.98, 0.55, 0)), dull('#ffd27a', box(0.42, 0.42, 0.14, 0.06), -0.5, 0.84, -0.1, -0.2, 0, 0.2), dull('#4fa8a4', box(0.42, 0.42, 0.14, 0.06), 0.1, 0.84, -0.1, -0.2, 0, -0.15)], -1.35, 0.42, -2.45, 0.25);
  put([shiny('#fff4e4', rod(0.24, 0.18, 0.46, 24), 0, 0.23, 0), dull('#7a5a40', rod(0.03, 0.045, 0.9, 8), 0, 0.8, 0), ...Array.from({ length: 13 }, (_, i) => leaf(['#3f8a4c', '#5fae52', '#2f7444'][i % 3]!, frond(0.68, 0.75, 1, rnd), 0, 1.22, 0, 0, i * 0.5))], 1.05, 0.2, -2.7);
  metal('#e8b850', rope([[-2.2, 0, -2.9], [-2.1, 1.7, -2.8], [-1.4, 2.5, -2.4], [-0.75, 2.32, -2.1]], 0.02, 40)); metal('#e8b850', lathe([[0.02, 0.2], [0.13, 0.14], [0.19, 0]].reverse() as [number, number][], 22), -0.75, 2.14, -2.1).castShadow = false; lit(hot(0xffdfa0, 4), ball(0.08, 14), -0.75, 2.15, -2.1); halos(k, [[-0.75, 2.13, -2]], 1.2, 0xffc070, 0.5);
  k.sun(0xffcf94, 5.4, [9, 9, -22], [-0.3, 0.4, -1.4], 0.42); k.spot(0xffc890, 12, [3, 3, 1], [-1.4, 0.8, BACK], 0.8); k.spot(0xffe0c4, 7, [-1, 3, 2], [0, 1.4, BACK], 0.8); k.point(0xffc070, 2.4, -0.75, 2, -1.9, 5); k.fill(0xffece0, 0xd09a80, 2);
  k.edge(loose(k, Array.from({ length: 12 }, (_, i) => leaf(['#2f7a48', '#4f9c4e', '#24603c'][i % 3]!, frond(0.72, 0.9, 0.75, rnd), 0.16, -0.42, 0, 0, i * 0.52))), { side: 1, size: 0.95, tall: 0.85 });
  return { env: 0.45, bounce: 0xd8b498, look: { left: 0xaecbff, right: 0xffb070, air: 0.05, beam: 0xffcf9c }, tilt: 0.8 };
};

/** A start-up in an old factory. The rent is most of the business plan. */
const loft: Room = (k) => {
  const p = tins(k), { add, move, rnd } = k, { dull, shiny, metal, lit, leaf } = p, BACK = -4.2;
  sky(k, '#2a2a78', '#7a4fb8', '#ff8ab0', '170,120,210', '255,170,190', 1);
  for (let j = 0; j < 2; j++) for (let i = -7; i < 8; i++) { const h = 1.4 + rnd() * 3.4 - j, w = 1.2 + rnd(), x = i * 1.7 + j * 0.8, z = -24 + j * 7; dull(['#5a4a9a', '#3c3478'][j]!, box(w, h + 4, 1), x, h / 2 - 2, z); for (let y = -0.4; y < h - 0.2; y += 0.38) for (let q = -w / 2 + 0.16; q < w / 2 - 0.1; q += 0.28) if (rnd() < 0.5) lit(hot(pick(k, [0xffd080, 0xff9ac8, 0x8ae0ff]), 1.5), box(0.15, 0.2, 0.02), x + q, y, z + 0.52); }
  add(new THREE.PlaneGeometry(24, 14), std({ color: 0x7a7290, roughness: 0.28 }), 0, 0, 0, -Math.PI / 2);
  const brick = std({ map: texture(canvas(512, 512, (c, w, h) => { c.fillStyle = '#8a5a78'; c.fillRect(0, 0, w, h); for (let r = 0; r < 20; r++) for (let i = -1; i < 7; i++) { c.fillStyle = `hsl(${338 + rnd() * 24},${26 + rnd() * 14}%,${38 + rnd() * 16}%)`; c.fillRect((i + (r % 2) / 2) * 80 + 3, (r * h) / 20 + 3, 74, h / 20 - 6); } }), true, 3, 1.3), roughness: 0.92 }); add(new THREE.BoxGeometry(9, 4.6, 0.2), brick, -4.36, 2.2, BACK); add(new THREE.BoxGeometry(9, 4.6, 0.2), brick, 6.6, 2.2, BACK); add(new THREE.BoxGeometry(2.2, 0.9, 0.2), brick, 1.1, 0.4, BACK); add(new THREE.BoxGeometry(2.2, 1.4, 0.2), brick, 1.1, 3.9, BACK);
  for (let i = 0; i <= 4; i++) metal('#2c2c3c', box(0.05, 2.4, 0.08), 0.15 + i * 0.49, 2, BACK + 0.05); for (let i = 0; i <= 4; i++) metal('#2c2c3c', box(2.1, 0.05, 0.08), 1.12, 0.85 + i * 0.59, BACK + 0.05);
  // The sign, in two lines, so that nobody's head can stand in front of all of it.
  const neon = (word: string, ink: Ink, w: number, x: number, y: number) => { const el = canvas(512, 200, (c, cw, ch) => { c.font = `400 170px ${FACE.display}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 13; c.lineJoin = 'round'; c.strokeStyle = '#fff'; c.shadowColor = '#fff'; c.shadowBlur = 16; c.strokeText(word, cw / 2, ch / 2, cw - 30); }), o = picture(k, el, w, w * 0.39, x, y, BACK + 0.16, 1, true); (o.material as THREE.MeshBasicMaterial).color.copy(hot(ink, 2.1)); return o.material as THREE.MeshBasicMaterial; };
  neon('move', 0xff5ab4, 0.86, -0.62, 2.42); const fast = neon('fast', 0x4ad8ff, 0.86, -0.56, 2.08); move((t) => { fast.opacity = Math.sin(t * 1.9) > -0.93 ? 1 : 0.3; }); halos(k, [[-0.6, 2.42, BACK + 0.3], [-0.56, 2.05, BACK + 0.3]], 1.9, 0xc060ff, 0.42);
  // Bulbs on long cords, desks with too many screens, a plant, and a slide.
  for (const [x, y, z, ink] of [[0.62, 2.45, -2.6, 0xffc070], [1.15, 2.2, -3.1, 0xff8ac0], [-1.5, 2.3, -2.8, 0x7ae0ff], [2.4, 2.5, -2.6, 0xffc070], [-2.6, 2.5, -3, 0xffc070]] as const) { metal('#2a2a34', rod(0.006, 0.006, 2, 6), x, y + 1.05, z); lit(hot(ink, 5), ball(0.075, 14), x, y, z); halos(k, [[x, y, z + 0.08]], 0.95, ink, 0.5); }
  for (const [x, c] of [[-1.3, 0], [1.25, 1], [-3.2, 1], [3.4, 0]] as const) { dull('#e8b480', box(1.5, 0.06, 0.7), x, 1.16, -3.1); for (const e of [-0.34, 0.34]) { shiny('#20222e', box(0.6, 0.4, 0.04), x + e, 1.48, -3.25, 0, -e * 0.5); const line = canvas(128, 80, (g) => { g.fillStyle = c ? '#10203c' : '#2a1038'; g.fillRect(0, 0, 128, 80); g.strokeStyle = c ? '#5affc8' : '#ff8ad0'; g.lineWidth = 6; g.beginPath(); for (let i = 0; i < 9; i++) g.lineTo(6 + i * 14, 66 - i * 6 + (rnd() - 0.5) * 22); g.stroke(); }); const o = picture(k, line, 0.55, 0.35, x + e, 1.48, -3.225, 1.7); o.rotation.y = -e * 0.5; } const nerd = passer(k, p); nerd.position.set(x, 0.62, -3.5); nerd.scale.setScalar(1.3); move((t) => { nerd.position.y = 0.62 + Math.abs(Math.sin(t * 2.2 + x)) * 0.012; nerd.rotation.y = Math.sin(t * 0.5 + x) * 0.4; }); }
  put([shiny('#ffd04a', rod(0.2, 0.16, 0.34, 20), 0, 0.17, 0), ...Array.from({ length: 12 }, (_, i) => leaf(['#3fa068', '#5fc07a', '#2f7f5c'][i % 3]!, frond(0.6, 1.2, 0.95, rnd), 0, 0.3, 0, 0, i * 0.55))], 0.12, 1.05, -3.5);
  k.sun(0xffa0d0, 3.2, [5, 6, -14], [-0.6, 0.8, -1.6], 0.45); k.spot(0xff5ab4, 30, [-1.4, 2.8, -1.8], [-1, 1.8, BACK], 0.8); k.spot(0x5ac8ff, 26, [1.8, 2.6, -1.4], [1, 1.4, BACK], 0.8); k.point(0xffb0e0, 7, 0, 2.3, -2.6, 7); k.fill(0xa8a4ff, 0xb870a0, 1.7);
  k.edge(loose(k, [shiny('#20222e', box(0.72, 0.5, 0.05, 0.02), 0, 0, 0, 0, 0.5), lit(hot(0x7ae8ff, 1.2), box(0.62, 0.4, 0.01), 0, 0.01, 0.03, 0, 0.5), shiny('#ff7ab8', rod(0.09, 0.075, 0.24, 20), -0.42, -0.2, 0.1)]), { side: 1, size: 0.95, tall: 0.62 });
  return { env: 0.3, bounce: 0xa888b8, look: { left: 0xff6ac0, right: 0x5ad4ff, air: 0.08, beam: 0xd0a0ff }, tilt: 0.95 };
};

/** The back room of a restaurant that closed at ten. One lamp, one table, no clock. */
const table: Room = (k) => {
  const p = tins(k), { add, move } = k, { dull, shiny, metal, lit, glass } = p, BACK = -3.6, chips = [0xf0452e, 0xffc531, 0x3f8cff, 0xfff4dc];
  add(new THREE.PlaneGeometry(24, 14), std({ map: texture(wood('#2c1810', '#7a4a2c', 5), true, 5, 5), roughness: 0.4 }), 0, 0, 0, -Math.PI / 2);
  add(new THREE.PlaneGeometry(24, 5), std({ map: texture(canvas(256, 256, (c) => { c.fillStyle = '#1f5a4a'; c.fillRect(0, 0, 256, 256); c.fillStyle = 'rgba(255,214,120,.2)'; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { c.save(); c.translate(i * 64 + (j % 2) * 32, j * 64); c.rotate(Math.PI / 4); c.fillRect(-9, -9, 18, 18); c.restore(); } }), true, 10, 2), roughness: 0.7 }), 0, 2.4, BACK); for (let i = -9; i <= 9; i++) dull('#7a3f24', box(0.92, 1.2, 0.06), i, 0.7, BACK + 0.03); dull('#a85c34', box(24, 0.08, 0.12), 0, 1.34, BACK + 0.05);
  // Brass lamps on the wall, crooked pictures, and a window with somebody else's neon in it.
  for (const x of [-3.4, -0.98, 1.5, 3.8]) { metal('#e0a840', rod(0.03, 0.05, 0.22, 12), x, 1.92, BACK + 0.14); lit(hot(0xffc070, 3), lathe([[0.055, 0], [0.12, 0.16]], 18), x, 2.02, BACK + 0.14); halos(k, [[x, 2.12, BACK + 0.3]], 1.5, 0xff9a40, 0.6); }
  for (const [x, y, w, h, ink] of [[-1.72, 2.05, 0.6, 0.74, '#c8842e'], [0.78, 2.1, 0.62, 0.5, '#b8382a'], [2.3, 2.1, 0.7, 0.8, '#3f7a8a']] as const) { metal('#c8943c', box(w, h, 0.05), x, y, BACK + 0.06, 0, 0, 0.04); dull(ink, box(w - 0.12, h - 0.12, 0.05), x, y, BACK + 0.07, 0, 0, 0.04); }
  const dog = canvas(256, 160, (c) => { c.lineCap = 'round'; c.shadowBlur = 12; const tube = (ink: string, wide: number, path: () => void) => { c.strokeStyle = c.shadowColor = ink; c.lineWidth = wide; c.beginPath(); path(); c.stroke(); }; tube('#ffb040', 10, () => c.roundRect(28, 74, 200, 56, 28)); tube('#ff4a5a', 10, () => c.roundRect(14, 40, 228, 48, 24)); }), sign = picture(k, dog, 0.78, 0.49, -0.35, 2.36, BACK + 0.1, 2.6, true).material as THREE.MeshBasicMaterial; move((t) => { sign.opacity = Math.sin(t * 1.7) > -0.9 ? 1 : 0.35; });
  // Two more players who have been here since Tuesday.
  for (const [x, z, s] of [[-0.95, -1.9, 1.9], [1.05, -2.1, 2]] as const) { const who = passer(k, p); who.scale.setScalar(s); who.position.set(x, 0.18, z); move((t) => { who.rotation.set(0, Math.sin(t * 0.35 + x) * 0.35, Math.sin(t * 0.6 + x * 3) * 0.02); }); }
  add(new THREE.CylinderGeometry(2.1, 2.1, 0.1, 64), std({ map: texture(wood('#5a2c18', '#b8703c', 2), true, 2, 2), roughness: 0.35 }), 0, 1.02, 0.1); shiny('#1f9a68', rod(1.92, 1.92, 0.03, 64), 0, 1.07, 0.1); for (const [x, z, n] of [[-0.72, -0.7, 9], [-0.56, -0.82, 6], [0.62, -0.72, 12], [0.8, -0.66, 7], [0.7, -0.9, 9]] as const) for (let i = 0; i < n; i++) shiny(chips[(i + n) % 4]!, rod(0.062, 0.062, 0.02, 20), x + Math.sin(i * 9) * 0.006, 1.1 + i * 0.021, z);
  glass('#e8902a', rod(0.05, 0.042, 0.13, 18), 0.98, 1.15, -0.5);
  metal('#e0a840', rod(0.01, 0.01, 1, 6), 0.02, 3.4, -0.9); const shade = shiny('#1f9a68', lathe([[0.06, 0.24], [0.16, 0.2], [0.5, 0], [0.49, -0.01]].reverse() as [number, number][], 32), 0.02, 2.62, -0.9); shade.castShadow = false; lit(hot(0xffe0a0, 5), ball(0.1, 16), 0.02, 2.6, -0.9); halos(k, [[0.02, 2.56, -0.8]], 1.7, 0xffc060, 0.5);
  const smoke = Array.from({ length: 5 }, (_, i) => { const o = k.puff(0xffe0b0); return { o, p: i / 5 }; }); move((t) => { for (const { o, p: q } of smoke) { const u = (q + t * 0.05) % 1; o.position.set(-0.5 + Math.sin(u * 5 + q * 7) * 0.4, 1.5 + u * 1.2, -1.4); o.scale.setScalar(0.6 + u); o.material.opacity = Math.sin(u * Math.PI) * 0.14; } });
  k.sun(0xffd89a, 6, [0.02, 5.4, -0.9], [0, 0.8, -1], 0.62); k.spot(0xffa050, 20, [-1, 3, -1.6], [-1.2, 1.6, BACK], 0.8); k.spot(0x4ae0a8, 10, [2, 3, -1], [1.4, 1.6, BACK], 0.8); k.point(0xffc070, 5, 0, 2.3, -1.4, 6); k.fill(0x9ab8a8, 0x8a5a34, 0.75);
  const stack: THREE.Object3D[] = []; for (const [x, n] of [[-0.16, 9], [0.1, 13]] as const) for (let i = 0; i < n; i++) stack.push(shiny(chips[(i * 3 + n) % 4]!, rod(0.12, 0.12, 0.036, 28), x + Math.sin(i * 7) * 0.01, -0.44 + i * 0.038, x)); k.edge(loose(k, stack), { side: 1, size: 0.8, tall: 0.6 });
  return { env: 0.15, bounce: 0x6a5238, look: { left: 0x5af0b0, right: 0xffa850, air: 0.16, beam: 0xffd08a }, tilt: 1 };
};

/** The Deep End: a television studio dressed up as the bottom of the sea. */
const studio: Room = (k) => {
  const p = tins(k), { add, move } = k, { shiny, metal, lit } = p, BACK = -5;
  add(new THREE.PlaneGeometry(24, 16), std({ color: 0x1c3f9a, roughness: 0.08, metalness: 0.2 }), 0, 0, 0, -Math.PI / 2);
  // A curved wall of light, deep blue below and bright above, with waves running along it.
  const water = texture(canvas(512, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5ae0ff'); g.addColorStop(0.45, '#2f86f0'); g.addColorStop(1, '#2a2a9a'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let r = 0; r < 7; r++) { c.strokeStyle = `rgba(220,250,255,${0.5 - r * 0.055})`; c.lineWidth = 7 - r * 0.6; c.beginPath(); for (let x = 0; x <= w; x += 8) c.lineTo(x, 26 + r * 32 + Math.sin((x / w) * Math.PI * 2 * (2 + (r % 3)) + r * 1.7) * 9); c.stroke(); } }), true, 3); const wall = add(new THREE.CylinderGeometry(9, 9, 5.4, 48, 1, true, Math.PI * 0.68, Math.PI * 0.64), new THREE.MeshBasicMaterial({ map: water, side: THREE.BackSide, color: hot(0xffffff, 0.85) }), 0, 2.4, 9 + BACK - 0.6); wall.castShadow = false; move((t) => { water.offset.x = -t * 0.012; });
  for (let i = -8; i <= 8; i++) { const a = (i + 0.5) * 0.13, x = Math.sin(a) * 8.6, z = 9 + BACK - 0.6 - Math.cos(a) * 8.6; metal('#c8d8f0', box(0.1, 5, 0.1), x, 2.4, z, 0, -a); lit(hot(i % 2 ? 0xff5a8a : 0xffd070, 3.4), box(0.045, 4.6, 0.03), x, 2.4, z + 0.07, 0, -a); }
  // The name of the show, stacked beside the chair, and its shark.
  for (const [i, word] of ['THE', 'DEEP', 'END'].entries()) { const o = picture(k, lettering(word, 384, 160, '#fff', null), 0.92, 0.383, -0.78, 2.62 - i * 0.33, BACK + 0.9, 1, true); (o.material as THREE.MeshBasicMaterial).color.copy(hot(0xfff0b8, 1.3)); } halos(k, [[-0.78, 2.3, BACK + 1]], 2.6, 0x9ad8ff, 0.4);
  const fin = new THREE.Shape(); fin.moveTo(-0.5, 0); fin.bezierCurveTo(-0.2, 0.3, 0.1, 0.8, 0.5, 0.9); fin.bezierCurveTo(0.36, 0.6, 0.4, 0.25, 0.56, 0); fin.lineTo(-0.5, 0); const shark = loose(k, [shiny('#dff4ff', new THREE.ExtrudeGeometry(fin, { depth: 0.08, bevelSize: 0.02, bevelThickness: 0.02 }), 0, 0, 0)]); move((t) => { shark.position.set(0.72 + Math.sin(t * 0.35) * 0.25, 1.72 + Math.sin(t * 1.1) * 0.04, BACK + 1.1); shark.rotation.z = Math.sin(t * 1.1) * 0.05; });
  // Lamps up in the rig that sweep about, and a cameraman.
  for (const [i, x] of [-1.7, -0.6, 0.6, 1.7].entries()) { const beam = add(new THREE.ConeGeometry(0.5, 3.6, 20, 1, true).translate(0, -1.8, 0), new THREE.MeshBasicMaterial({ color: hot([0x5ac8ff, 0xff7ac0, 0xffe0a0, 0x7a9cff][i]!, 0.5), transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), x, 4.1, BACK + 1.2), g = loose(k, [beam]); beam.castShadow = false; beam.position.set(0, 0, 0); g.position.set(x, 4.1, BACK + 1.2); move((t) => { g.rotation.set(Math.sin(t * 0.5 + i) * 0.16, 0, Math.sin(t * 0.62 + i * 1.8) * 0.36); }); lit(hot(0xffffff, 5), ball(0.09, 12), x, 4.05, BACK + 1.2); }
  put([metal('#2a2e3c', box(0.3, 0.26, 0.5, 0.03), 0, 1.5, 0), metal('#4a5060', rod(0.08, 0.1, 0.24, 18), 0, 1.5, 0.34, Math.PI / 2), lit(hot(0xff3a30, 4), ball(0.03, 8), 0.12, 1.66, 0.2), ...[-0.5, 0, 0.5].map((a) => metal('#2a2e3c', rod(0.02, 0.02, 1.4, 8), Math.sin(a * 2) * 0.24, 0.68, 0, 0, 0, -a * 0.34))], 1.6, 0.35, -3, -0.5); const crew = passer(k, p); crew.scale.setScalar(2.1); crew.position.set(1.85, 0.1, -3.45); crew.rotation.y = -0.4; move((t) => { crew.rotation.z = Math.sin(t * 0.5) * 0.02; });
  k.orbs(22, [0x5ac8ff, 0xffd8a0, 0xff7ac0], BACK + 0.9, 11, 1.8, 0.2, 1.4);
  k.sun(0xcfe8ff, 3.6, [-3, 8, 2], [0, 1, -3], 0.6); k.spot(0x5a9cff, 34, [-2, 4, -1], [-1, 1.4, BACK], 0.8); k.spot(0xff6aa8, 30, [2, 3.6, -1], [1.4, 1.4, BACK], 0.8); k.point(0x9ad8ff, 5, 0, 2.4, -2.6, 8); k.fill(0x9cc4ff, 0x5a5ac0, 1.5);
  k.edge(loose(k, [metal('#20222e', box(0.5, 0.34, 0.2, 0.03), 0, -0.1, 0), metal('#5a6278', rod(0.15, 0.17, 0.2, 26), -0.32, -0.08, 0, 0, 0, Math.PI / 2), lit(hot(0xff3a30, 5), ball(0.04, 12), 0.1, 0.13, 0.06)]), { side: 1, size: 0.86, tall: 0.55 });
  return { env: 0.3, bounce: 0x7a9cd0, look: { left: 0x4ab4ff, right: 0xff5a90, air: 0.1, beam: 0xa8d4ff }, tilt: 0.9 };
};

/** Morty's attic. Nobody lives there any more, so it is only his grill tongs, turning in the light. */
const attic: Room = (k) => {
  const p = tins(k), { add } = k, { dull, metal, lit } = p, old = std({ map: texture(wood('#4a2c1a', '#b8804c', 9), true, 3, 2), roughness: 0.85 }); add(new THREE.PlaneGeometry(24, 14), old, 0, 0, 0, -Math.PI / 2); add(new THREE.PlaneGeometry(24, 7), old, 0, 3, -3.6);
  lit(hot(0xffe0a0, 2.2), rod(0.5, 0.5, 0.04, 32), -0.7, 2.4, -3.55, Math.PI / 2); for (const r of [0, Math.PI / 2]) dull('#5c3a24', box(1.05, 0.06, 0.06), -0.7, 2.4, -3.5, 0, 0, r); dull('#5c3a24', ring(0.52, 0.05), -0.7, 2.4, -3.5); halos(k, [[-0.7, 2.4, -3.3]], 3, 0xffc070, 0.5);
  for (const [x, y, w, h] of [[-1.9, 1.4, 0.9, 0.7], [-1.8, 1.95, 0.6, 0.45], [1.2, 1.35, 1, 0.8], [1.3, 1.95, 0.6, 0.5], [2.4, 1.4, 0.8, 0.7]] as const) { dull('#b8895a', box(w, h, 0.6), x, y, -3); dull('#e8c890', box(0.12, h + 0.01, 0.61), x, y, -3); } for (const [x, y] of [[0.5, 2.5], [1.6, 2.7]] as const) { metal('#d8a040', box(0.6, 0.76, 0.06), x, y, -3.5); dull('#8a6a4a', box(0.48, 0.64, 0.07), x, y, -3.49); }
  k.sun(0xffe0a8, 6, [1.6, 5, 1.2], [0, 1.3, -1], 0.6); k.spot(0xffc070, 12, [-0.7, 2.6, -1], [-0.7, 2, -3.6], 0.8); k.spot(0x8ab0e8, 8, [2, 3, 0], [1.4, 1.6, -3.6], 0.8); k.point(0xffc070, 3, -0.4, 2.2, -2.6, 6); k.fill(0xffe4c0, 0x8a5a34, 1);
  return { env: 0.3, bounce: 0xa88860, look: { left: 0x8ab4ff, right: 0xffc070, air: 0.2, beam: 0xffcf90 }, tilt: 1 };
};

export const LOWSIDE: Record<LowsideId, Room> = { attic, alley, office, bank, penthouse, loft, counter, table, studio };
