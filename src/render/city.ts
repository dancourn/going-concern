import type { Part } from './assembly';
import { dressRoof, dressWalls } from './dressing';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildFields, type Fields } from './fields';
import { BADGES, badges, canvas, facade, flagstones, lettering, seeded, shopfront, streets, texture, type Trade, type Wall } from './textures';
import { blow, glowing, glows, leafy, lived, pool, smoke, smoky, washing, type Vent } from './breeze';
import { awning, balloon, bunting, carousel, ducks, furnish, kite, roofLife, wares } from './street';

/** Blocks sit on a square grid. The camera looks from +x +z, so every block shows its front corner. */
export const PITCH = 30, HALF = 10.5, REACH = 2;
const std = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial(o);

/** One square of the board: a block and its half of the streets around it. */
export interface Tile { i: number; j: number; root: THREE.Group }

/** What the stage needs from any city. Lowside is made here, Costa Plenty in beach.ts. */
export interface CityModel {
  root: THREE.Group; tiles: Tile[];
  /** The stage dims these with the time of day. There are always exactly 4 lamps, so no shader is ever built twice. */
  windows: THREE.MeshStandardMaterial[]; signs: THREE.MeshStandardMaterial[]; halos: THREE.SpriteMaterial[]; lamps: THREE.PointLight[];
  /** Ground that gets wet or snowy, and the colour of the leaves. */
  ground: THREE.MeshStandardMaterial[]; leaves: THREE.MeshStandardMaterial;
  /** The open land where nothing has been built yet: one plot for each block to come, and the grass on it. */
  fields: Fields;
  /** Only Lowside has one, and only once Fränk is in town. */
  blimp: THREE.Group | null;
  /** Everything that moves by itself. Called every frame. `light` is how much the lamps are on, from 0 to 1. */
  tick(time: number, dt: number, light: number): void;
  /** How full the beach is, from 0 (January) to 1 (July). */
  season(busy: number): void;
  /** The old pier lights up. `now`: it has been lit for a while, so no show. */
  wake(now: boolean): void;
  /** Gives every geometry, material and texture back. */
  dispose(): void;
}
/** One part of a city, put on its tiles by a function that finds the tile for a spot. */
export interface Piece { windows: THREE.MeshStandardMaterial[]; signs: THREE.MeshStandardMaterial[]; halos: THREE.SpriteMaterial[]; tick(time: number, dt: number, light: number): void; season(busy: number): void }

export const box = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d), cyl = (a: number, b: number, h: number, n = 20): THREE.BufferGeometry => new THREE.CylinderGeometry(a, b, h, n);

/** A building body with rounded corners: `u` runs round the walls, `v` up them. */
export function prism(w: number, d: number, h: number, r: number, bay: number, floor: number, flare = 0): THREE.BufferGeometry {
  const ring: [number, number, number, number][] = [], seg = 5;
  for (const [cx, cz, a0] of [[w / 2 - r, d / 2 - r, 0], [-w / 2 + r, d / 2 - r, 1], [-w / 2 + r, -d / 2 + r, 2], [w / 2 - r, -d / 2 + r, 3]] as const) for (let i = 0; i <= seg; i++) { const a = ((a0 + i / seg) * Math.PI) / 2; ring.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r, Math.cos(a), Math.sin(a)]); }
  ring.push(ring[0]!);
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = []; let run = 0; const total = ring.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - ring[i - 1]![0], p[1] - ring[i - 1]![1]) : 0), 0), cols = Math.max(4, Math.round(total / bay)) / 4 / total, rows = Math.max(1, Math.round(h / floor)) / 4;
  ring.forEach((p, i) => { if (i) run += Math.hypot(p[0] - ring[i - 1]![0], p[1] - ring[i - 1]![1]); for (const t of [0, 1]) { const k = 1 + flare * t; pos.push(p[0] * k, t * h, p[1] * k); nor.push(p[2], 0, p[3]); uv.push(-run * cols, t * rows); } if (i) { const a = i * 2 - 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
/** A solid rounded slab: ledges, roofs, kerbs. */
export function slab(w: number, d: number, h: number, r: number): THREE.BufferGeometry {
  const s = new THREE.Shape(), x = w / 2, y = d / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 5 }).rotateX(-Math.PI / 2);
}

type Shop = [name: string, tone: string, trade: Trade];
interface Lot { x: number; z: number; w: number; d: number; h: number; wall: Wall; color: string; shop?: Shop; top?: 'garden' | 'tank' | 'pool' | 'board' | 'solar' | 'heli' | 'crown' | 'plain' }

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
/** Runs a slow build to its end in one go. */
export function atOnce(slowly: Generator<void, CityModel>): CityModel { let step = slowly.next(); while (!step.done) step = slowly.next(); return step.value; }
export const buildCity = (): CityModel => atOnce(buildCitySlowly());

/** Builds Lowside a little at a time, so a ship can sail while it does. */
export function* buildCitySlowly(): Generator<void, CityModel> {
  const root = new THREE.Group(), rnd = seeded(77), odds = seeded(91), luck = seeded(17), tiles: Tile[] = [];
  for (let i = -REACH; i <= REACH; i++) for (let j = -REACH; j <= REACH; j++) { const t = { i, j, root: new THREE.Group() }; t.root.visible = false; tiles.push(t); root.add(t.root); }
  const tileAt = (x: number, z: number): THREE.Group => { const i = Math.round(x / PITCH), j = Math.round(z / PITCH), t = tiles.find((o) => o.i === i && o.j === j); if (!t) throw new Error(`Nothing can stand at ${x}, ${z}`); return t.root; };
  const windows: THREE.MeshStandardMaterial[] = [], signs: THREE.MeshStandardMaterial[] = [], halos: THREE.SpriteMaterial[] = [], lamps: THREE.PointLight[] = [];
  const put = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x: number, y: number, z: number, ry = 0, shadow = true): THREE.Mesh => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = shadow; o.receiveShadow = true; tileAt(x, z).add(o); return o; };
  const lit = (o: THREE.MeshStandardMaterialParameters, power: number): THREE.MeshStandardMaterial => { const m = std(o); m.userData = { power }; signs.push(m); return m; };
  const M = {
    kerb: std({ color: 0xe6dcc9, roughness: 0.85 }), trim: std({ color: 0xf1e6d2, roughness: 0.7 }), roof: std({ color: 0x6d6a70, roughness: 0.95 }), roofWarm: std({ color: 0x9a7d6a, roughness: 0.95 }), steel: std({ color: 0xaab4bc, roughness: 0.35, metalness: 0.8 }), iron: std({ color: 0x2f3a4c, roughness: 0.55 }), rail: std({ color: 0x4c6472, roughness: 0.6 }),
    timber: std({ color: 0x9a6236, roughness: 0.8 }), grass: std({ color: 0x74b345, roughness: 0.95 }), path: std({ color: 0xecd2a0, roughness: 0.95 }), paint: std({ color: 0xf4efe0, roughness: 0.75 }), line: std({ color: 0xe4dccb, roughness: 0.85 }), dash: std({ color: 0xf0b434, roughness: 0.85 }), lid: std({ color: 0x6b6872, roughness: 0.9 }), yellow: std({ color: 0xf2b52c, roughness: 0.7 }), red: std({ color: 0xd8402e, roughness: 0.5 }), teal: std({ color: 0x1f8f8a, roughness: 0.5 }), stone: std({ color: 0xe6dcc8, roughness: 0.75 }), gold: std({ color: 0xf0b848, roughness: 0.24, metalness: 0.95 }), bark: std({ color: 0x6b4a30, roughness: 1 }), copper: std({ color: 0x5fae98, roughness: 0.55, metalness: 0.2 }),
  };
  const glass = std({ color: 0x7fc4dc, roughness: 0.08, metalness: 0.55 });
  const pond = pool(), cloth = washing(), vents = new Map<THREE.Group, Vent[]>(), vent = (v: Vent): void => { const t = tileAt(v.x, v.z); vents.set(t, [...(vents.get(t) ?? []), v]); };

  // Ground
  const a = streets(); yield; const p = flagstones(); yield;
  const road = std({ color: 0xdcd8e4, map: texture(a.map, true, 30, 30), roughnessMap: texture(a.rough, false, 30, 30), normalMap: texture(a.normal, false, 180, 180), normalScale: new THREE.Vector2(0.35, 0.35) });
  const walk = std({ map: texture(p.map, true, 0.14, 0.14), roughnessMap: texture(p.rough, false, 0.14, 0.14), normalMap: texture(p.normal, false, 0.14, 0.14) });
  const soil = std({ color: 0xb98d62, roughness: 0.95 });
  const street = (x: number, z: number): void => {
    const top = new THREE.PlaneGeometry(PITCH, PITCH).rotateX(-Math.PI / 2), uv = top.attributes['uv']!, at = top.attributes['position']!; for (let n = 0; n < uv.count; n++) uv.setXY(n, (at.getX(n) + x) / 900 + 0.5, (at.getZ(n) + z) / 900 + 0.5);
    put(top, road, x, 0, z, 0, false); put(box(PITCH, 1.5, PITCH), soil, x, -0.77, z);
    const mark = (w: number, d: number, m: THREE.Material, mx: number, mz: number) => put(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m, x + mx, 0.035, z + mz, 0, false);
    for (const e of [-1, 1]) for (const s of [-6, -2, 2, 6]) { mark(0.17, 2.1, M.dash, e * (PITCH / 2 - 0.085), s); mark(2.1, 0.17, M.dash, s, e * (PITCH / 2 - 0.085)); }
    for (const e of [-1, 1]) for (const f of [-1, 1]) for (const q of [0.6, 1.75, 2.9]) { mark(0.6, 2, M.line, e * (PITCH / 2 - q), f * (HALF - 0.9)); mark(2, 0.6, M.line, f * (HALF - 0.9), e * (PITCH / 2 - q)); }
    // A line to stop at.
    for (const e of [-1, 1]) for (const f of [-1, 1]) { mark(0.34, 3.6, M.line, f * (HALF - 3), e * (PITCH / 2 - 2.1)); mark(3.6, 0.34, M.line, e * (PITCH / 2 - 2.1), f * (HALF - 3)); }
  };

  // Buildings
  const skins = new Map<string, THREE.MeshStandardMaterial>();
  const skin = (wall: Wall, color: string): THREE.MeshStandardMaterial => { const key = wall + color, had = skins.get(key); if (had) return had; const f = facade(wall, color, skins.size * 7 + 5), orm = texture(f.orm, false), m = lived(std({ map: texture(f.map, true), roughnessMap: orm, metalnessMap: orm, normalMap: texture(f.normal, false), emissiveMap: texture(f.lit, true, 0.5, 0.5), emissive: 0xffffff, emissiveIntensity: 0, roughness: 1, metalness: 1 })); skins.set(key, m); windows.push(m); return m; };
  const leafAt = new Map<THREE.Group, { m: THREE.Matrix4; shade: number; tone: readonly number[] }[]>(), q = new THREE.Quaternion(), e = new THREE.Euler(), out = new THREE.Vector3(), front3 = new THREE.Vector3(0, 0, 1), twist = new THREE.Quaternion();
  /** Every leaf faces away from the middle of its tree, and the ones deep inside or underneath are darker, so the light goes round it as round one big soft shape. */
  const bush = (x: number, y: number, z: number, r: number, n: number, tone: readonly number[], dice: () => number) => { const tile = tileAt(x, z), list = leafAt.get(tile) ?? []; leafAt.set(tile, list); for (let i = 0; i < n; i++) { const u = dice() * 6.283, v = Math.acos(1 - 2 * dice()), deep = Math.cbrt(0.35 + dice() * 0.65), s = r * deep; out.set(Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)); q.setFromUnitVectors(front3, out).multiply(twist.setFromEuler(e.set((dice() - 0.5) * 1.1, (dice() - 0.5) * 1.1, dice() * 6))); list.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(x + out.x * s, y + out.y * s * 0.92, z + out.z * s), q, new THREE.Vector3(1, 1, 1).multiplyScalar(0.8 + dice() * 0.75)), shade: (0.5 + 0.62 * (deep - 0.7) / 0.3) * (0.78 + 0.3 * out.y) + 0.12 + odds() * 0.18, tone }); } };
  const tree = (x: number, z: number, s = 1, y = 0.2, dice = luck) => { const tone = GREENS[Math.floor(luck() * GREENS.length)]!; put(cyl(0.14 * s, 0.26 * s, 2.2 * s, 9), M.bark, x, y + 1.1 * s, z); bush(x, y + 3.2 * s, z, 1.5 * s, Math.round(150 * s), tone, dice); bush(x + 0.7 * s, y + 2.7 * s, z + 0.5 * s, 0.95 * s, Math.round(60 * s), tone, dice); };
  /** A tree in the pavement, in a ring of stone with some grass. */
  const planted = (x: number, z: number, s = 1): void => { put(cyl(0.72, 0.78, 0.2, 14), M.kerb, x, 0.28, z); put(cyl(0.56, 0.56, 0.12, 12), M.grass, x, 0.36, z, 0, false); tree(x, z, s); };
  const crown = (l: Lot, y: number) => {
    const { x, z, w, d } = l, kind = l.top ?? 'plain';
    for (let i = 0; i < 2; i++) { const ax = x + (rnd() - 0.5) * w * 0.55, az = z - d * 0.28 + i * 1.8; put(box(1.5, 0.95, 1.2), M.steel, ax, y + 0.5, az); put(cyl(0.42, 0.42, 0.1, 16), M.iron, ax, y + 1, az); }
    if (kind === 'tank') { const tx = x - w * 0.2, tz = z + d * 0.14; for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) put(cyl(0.1, 0.1, 2.2, 8), M.iron, tx + i * 0.9, y + 1.1, tz + j * 0.9); put(cyl(1.55, 1.7, 2.6, 26), M.timber, tx, y + 3.4, tz); for (const k of [2.6, 3.4, 4.2]) put(new THREE.TorusGeometry(1.66, 0.05, 6, 30).rotateX(Math.PI / 2), M.iron, tx, y + k, tz); put(new THREE.ConeGeometry(1.95, 1.5, 26), M.copper, tx, y + 5.4, tz); }
    if (kind === 'garden') { put(slab(w * 0.62, d * 0.62, 0.35, 0.6), M.grass, x + w * 0.08, y, z + d * 0.08); for (let i = 0; i < 4; i++) tree(x + (rnd() - 0.3) * w * 0.45, z + (rnd() - 0.3) * d * 0.45, 0.45 + rnd() * 0.25, y + 0.3, rnd); put(box(2.6, 0.12, 0.7), M.timber, x + w * 0.1, y + 0.8, z + d * 0.28); }
    if (kind === 'pool') { put(slab(w * 0.56, d * 0.42, 0.4, 0.9), M.trim, x, y, z + d * 0.12); put(slab(w * 0.48, d * 0.33, 0.06, 0.8), pond, x, y + 0.4, z + d * 0.12); for (let i = 0; i < 3; i++) { put(new THREE.ConeGeometry(0.9, 0.5, 14), [M.red, M.yellow, M.teal][i]!, x - w * 0.3 + i * w * 0.3, y + 1.9, z - d * 0.2); put(cyl(0.04, 0.04, 1.9, 6), M.steel, x - w * 0.3 + i * w * 0.3, y + 0.9, z - d * 0.2); } }
    if (kind === 'solar') for (let i = 0; i < 6; i++) { const s = put(box(w * 0.26, 0.08, 1.5), glass, x - w * 0.27 + (i % 3) * w * 0.28, y + 0.7, z - 0.5 + Math.floor(i / 3) * 2.6); s.rotation.x = 0.5; }
    if (kind === 'heli') { put(cyl(w * 0.34, w * 0.34, 0.3, 40), M.roof, x, y + 0.2, z); put(new THREE.TorusGeometry(w * 0.28, 0.12, 6, 40).rotateX(Math.PI / 2), M.yellow, x, y + 0.38, z); for (const [bw, bd, bx] of [[0.35, 2.6, -0.8], [0.35, 2.6, 0.8], [1.4, 0.35, 0]] as const) put(box(bw, 0.05, bd), M.paint, x + bx, y + 0.4, z); }
    if (kind === 'crown') { put(cyl(0.12, 0.3, 9, 10), M.steel, x, y + 4.5, z); const b = lit({ color: 0x300808, emissive: 0xff3a2a, emissiveIntensity: 1 }, 5); put(new THREE.SphereGeometry(0.3, 14, 10), b, x, y + 9.1, z); }
    if (kind === 'board') { const art = canvas(768, 320, (c, cw, ch) => { const g = c.createLinearGradient(0, 0, cw, ch); g.addColorStop(0, '#ff5a3c'); g.addColorStop(1, '#ffb02e'); c.fillStyle = g; c.fillRect(0, 0, cw, ch); c.fillStyle = '#ffffff22'; for (let i = 0; i < 14; i++) { c.beginPath(); c.moveTo(cw / 2, ch / 2); c.arc(cw / 2, ch / 2, 700, (i / 14) * 6.283, (i / 14) * 6.283 + 0.22); c.fill(); } c.drawImage(lettering(BOARDS[Math.floor(rnd() * BOARDS.length)]!, cw, ch, '#fff', null), 0, 0); }), t = texture(art, true), m = lit({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.4, roughness: 0.5 }, 1.1); const ry = Math.PI / 4, off = 0.13; for (const s of [-2.4, 2.4]) put(cyl(0.12, 0.12, 2.4, 8), M.iron, x + s * 0.7, y + 1.2, z - s * 0.7); put(box(7.6, 3.3, 0.22), M.iron, x, y + 3.7, z, ry); put(new THREE.PlaneGeometry(7.3, 3.04), m, x + off, y + 3.7, z + off, ry, false); }
  };
  const memo = <T>(make: (...k: string[]) => T): ((...k: string[]) => T) => { const had = new Map<string, T>(); return (...k) => { const key = k.join('|'), old = had.get(key); if (old) return old; const v = make(...k); had.set(key, v); return v; }; };
  const front = memo((name, tone, trade) => { const s = shopfront(name!, tone!, trade as Trade, name!.length * 7 + 1); return lit({ map: texture(s.map, true), emissiveMap: texture(s.lit, true), emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 0.5 }, 1); });
  const sheet = texture(badges(), true), badge = lit({ map: sheet, emissiveMap: sheet, emissive: 0xffffff, emissiveIntensity: 0.4, roughness: 0.6 }, 0.7);
  const wallTone = memo((tone) => std({ color: new THREE.Color(tone).lerp(new THREE.Color(0xffffff), 0.12), roughness: 0.7 }));
  const raise = (l: Lot): void => {
    const y0 = 0.2, base0 = l.shop ? 3.9 : 0, r = l.wall === 'glass' ? 1.6 : 0.9;
    if (l.shop) {
      const [name, tone, trade] = l.shop, m = front(name, tone, trade), hex = new THREE.Color(tone).getHex(); put(slab(l.w, l.d, base0, r), wallTone(tone), l.x, y0, l.z);
      put(new THREE.PlaneGeometry(l.w - r * 2, base0 - 0.1), m, l.x, y0 + base0 / 2, l.z + l.d / 2 + 0.03, 0, false); put(new THREE.PlaneGeometry(l.d - r * 2, base0 - 0.1), m, l.x + l.w / 2 + 0.03, y0 + base0 / 2, l.z, Math.PI / 2, false);
      for (const [span, turn] of [[l.w, 0], [l.d, Math.PI / 2]] as const) { const wide = span - r * 2, at = turn ? [l.x + l.w / 2 + 0.05, l.z] as const : [l.x, l.z + l.d / 2 + 0.05] as const; if (wide < 6) put(awning(wide, hex), PLAIN, at[0], y0 + 2.62, at[1], turn); else for (const e of [-0.37, 0.37]) put(awning(wide * 0.27, hex), PLAIN, at[0] + (turn ? 0 : e * wide), y0 + 2.62, at[1] - (turn ? e * wide : 0), turn); wares(trade, at[0], at[1], wide, turn, put); }
      // The round sign on the corner looks straight at the camera, so everybody can tell from far away what is sold here.
      { const k = Math.SQRT1_2, bx = l.x + l.w / 2 - r * 0.3, bz = l.z + l.d / 2 - r * 0.3, face = new THREE.CircleGeometry(1.12, 28), uv = face.attributes['uv']!, n = BADGES.indexOf(trade); for (let i = 0; i < uv.count; i++) uv.setXY(i, ((n % 4) + 0.5 + (uv.getX(i) - 0.5) * 0.99) / 4, 1 - ((n >> 2) + 0.5 - (uv.getY(i) - 0.5) * 0.99) / 3); put(cyl(1.26, 1.26, 0.26, 28).rotateX(Math.PI / 2), wallTone(tone), bx + 0.95 * k, y0 + base0 + 1.62, bz + 0.95 * k, Math.PI / 4); put(face, badge, bx + 1.1 * k, y0 + base0 + 1.62, bz + 1.1 * k, Math.PI / 4, false); put(box(0.16, 0.16, 1), M.iron, bx + 0.45 * k, y0 + base0 + 1.62, bz + 0.45 * k, Math.PI / 4); }
      put(slab(l.w + 0.5, l.d + 0.5, 0.32, r + 0.2), M.trim, l.x, y0 + base0, l.z);
    }
    const y = y0 + base0, floor = l.wall === 'glass' ? 2.7 : 2.9, bay = l.wall === 'glass' ? 2.2 : 2.6; put(prism(l.w, l.d, l.h, r, bay, floor, l.wall === 'glass' ? -0.05 : 0.03), skin(l.wall, l.color), l.x, y, l.z);
    if (l.wall !== 'glass') for (let k = floor * 2; k < l.h - 1; k += floor * 2) put(slab(l.w * (1 + (0.03 * k) / l.h) + 0.24, l.d * (1 + (0.03 * k) / l.h) + 0.24, 0.16, r), M.trim, l.x, y + k, l.z);
    const k = l.wall === 'glass' ? 0.95 : 1.03, top = y + l.h; put(slab(l.w * k + 0.7, l.d * k + 0.7, 0.5, r + 0.3), M.trim, l.x, top, l.z); put(slab(l.w * k - 0.1, l.d * k - 0.1, 0.06, r), rnd() < 0.5 ? M.roof : M.roofWarm, l.x, top + 0.5, l.z);
    for (const [bw, bd, bx, bz] of [[l.w * k + 0.6, 0.35, 0, 1], [l.w * k + 0.6, 0.35, 0, -1], [0.35, l.d * k + 0.6, 1, 0], [0.35, l.d * k + 0.6, -1, 0]] as const) put(box(bw - 0.6, 0.55, bd - (bz ? 0 : 0.6)), M.trim, l.x + bx * ((l.w * k) / 2 + 0.12), top + 0.75, l.z + bz * ((l.d * k) / 2 + 0.12));
    dressWalls({ ...l, y, r, bay, floor, flare: l.wall === 'glass' ? -0.05 : 0.03 }, M, put, odds); dressRoof({ x: l.x, z: l.z, w: l.w * k, d: l.d * k }, top + 0.56, l.top !== 'plain' && l.top !== 'board' && l.top !== 'tank', M, cloth, put, odds);
    crown(l, top + 0.55); if (l.wall !== 'glass') for (const v of roofLife(l.x, l.z, l.w * k, l.d * k, top + 0.56, l.top === 'plain' || l.top === 'tank', put, luck)) vent(v);
  };

  for (let i = -REACH; i <= REACH; i++) for (let j = -REACH; j <= REACH; j++) {
    yield; const x = i * PITCH, z = j * PITCH, key = `${i},${j}`;
    street(x, z); put(slab(HALF * 2 + 0.5, HALF * 2 + 0.5, 0.16, 2.4), M.kerb, x, 0, z, 0, false); put(slab(HALF * 2, HALF * 2, 0.2, 2.2), walk, x, 0, z, 0, false);
    const own = LOTS[key]; if (own) { for (const l of own) { yield; raise({ ...l, x: x + l.x, z: z + l.z }); } continue; } if (SPECIAL.has(key)) continue;
    const back = Math.max(0, -(i + j)), front = i + j >= 2;
    const cut = rnd() < 0.5 ? [[-4.2, 0, 6.6, 15], [4, 0, 7.8, 15]] : [[0, -4.2, 15, 6.6], [0, 4, 15, 7.8]];
    for (const [lx, lz, w, d] of cut as [number, number, number, number][]) { yield; const wall = (['brick', 'stone', 'concrete', 'glass'] as const)[Math.floor(rnd() * (front ? 2 : 4))]!; raise({ x: x + lx, z: z + lz, w, d, h: (front ? 4 : 9) + back * 5 + rnd() * (6 + back * 5), wall, color: TONES[wall][Math.floor(rnd() * TONES[wall].length)]!, ...(rnd() < 0.7 ? { shop: SHOPS[Math.floor(rnd() * SHOPS.length)]! } : {}), top: (['garden', 'tank', 'pool', 'solar', 'plain', 'board'] as const)[Math.floor(rnd() * 6)]! }); }
  }

  yield; // Station: a glass barrel hall and a clock tower.
  { const x = 0, z = -PITCH; put(slab(15, 11, 5, 0.8), skin('stone', '#f0dcb4'), x - 1, 0.2, z - 2); put(slab(15.8, 11.8, 0.5, 1), M.trim, x - 1, 5.2, z - 2); put(new THREE.CylinderGeometry(5.2, 5.2, 14.4, 40, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.86, 1), glass, x - 1, 5.6, z - 2); for (let k = 0; k < 8; k++) put(new THREE.TorusGeometry(5.25, 0.14, 8, 34, Math.PI).rotateY(Math.PI / 2).scale(1, 0.86, 1), M.copper, x - 8 + k * 2, 5.6, z - 2);
    put(slab(3.6, 3.6, 14, 0.5), skin('stone', '#f0dcb4'), x - 7.2, 0.2, z + 5.4); put(slab(4.4, 4.4, 0.5, 0.6), M.trim, x - 7.2, 14.2, z + 5.4); put(new THREE.ConeGeometry(2.9, 4, 4).rotateY(Math.PI / 4), M.copper, x - 7.2, 16.7, z + 5.4);
    const dial = texture(canvas(256, 256, (c) => { c.fillStyle = '#fff6e0'; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.fill(); c.lineWidth = 14; c.strokeStyle = '#1f3a44'; c.stroke(); c.lineCap = 'round'; for (let t = 0; t < 12; t++) { const q0 = (t / 12) * 6.283; c.lineWidth = 9; c.beginPath(); c.moveTo(128 + Math.cos(q0) * 88, 128 + Math.sin(q0) * 88); c.lineTo(128 + Math.cos(q0) * 102, 128 + Math.sin(q0) * 102); c.stroke(); } c.lineWidth = 13; c.beginPath(); c.moveTo(182, 160); c.lineTo(128, 128); c.lineTo(132, 46); c.stroke(); }), true), face = lit({ map: dial, emissiveMap: dial, emissive: 0xffffff, emissiveIntensity: 0.5 }, 1.2); put(new THREE.CircleGeometry(1.45, 36), face, x - 7.2, 12, z + 7.24, 0, false); put(new THREE.CircleGeometry(1.45, 36), face, x - 5.36, 12, z + 5.4, Math.PI / 2, false);
    const t = texture(lettering('CENTRAL', 768, 128, '#fff4d8', '#1f6f78'), true), m = lit({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.5 }, 1.2); put(box(8, 1.5, 0.2), M.teal, x, 4.1, z + 3.65); put(new THREE.PlaneGeometry(7.7, 1.25), m, x, 4.1, z + 3.77, 0, false); for (let k = 0; k < 6; k++) put(cyl(0.32, 0.38, 3.2, 16), M.stone, x - 6 + k * 2.3, 1.8, z + 4.4); put(box(14.5, 0.35, 1.8), M.trim, x - 0.3, 3.5, z + 4.3); planted(x + 8.4, z - 8.8, 0.9); }
  // Plaza: a fountain in front of glass towers.
  { const x = -PITCH, z = 0; put(cyl(2.7, 2.9, 0.6, 40), M.stone, x + 3.4, 0.5, z + 3.4); put(cyl(2.4, 2.4, 0.1, 40), pond, x + 3.4, 0.79, z + 3.4); put(cyl(0.35, 0.6, 1.8, 20), M.stone, x + 3.4, 1.4, z + 3.4); put(cyl(1.15, 0.5, 0.35, 26), M.stone, x + 3.4, 2.3, z + 3.4); put(new THREE.SphereGeometry(0.42, 20, 14), M.gold, x + 3.4, 2.8, z + 3.4); for (const [tx, tz] of [[8.2, -4], [8.2, -8], [-9.4, 7.4], [9.9, 3.6]] as const) planted(x + tx, z + tz, 0.95); vent({ x: x + 3.4, y: 2.9, z: z + 3.4, size: 0.42 }); }
  yield; // Stadium
  { const x = -PITCH, z = -PITCH, bowl = new THREE.LatheGeometry([[5.2, 0.4], [6.2, 0.7], [8.6, 5.4], [8.9, 5.5]].map(([r, y]) => new THREE.Vector2(r!, y!)), 60), seats = std({ map: texture(canvas(1024, 256, (c) => { const r = seeded(3); c.fillStyle = '#d94f34'; c.fillRect(0, 0, 1024, 256); for (let i = 0; i < 5200; i++) { c.fillStyle = `hsl(${r() * 360},${40 + r() * 50}%,${40 + r() * 40}%)`; c.fillRect(Math.floor(r() * 170) * 6, Math.floor(r() * 42) * 6, 4, 5); } }), true, 3, 1), roughness: 0.9, side: THREE.DoubleSide }); put(bowl, seats, x, 0.2, z);
    // Outside: a wall with arches, a white rim, and a flag for every fan who turned up.
    put(new THREE.LatheGeometry([[8.9, 5.5], [9.6, 5.6], [9.7, 5.1], [9.5, 5], [9.6, 0]].map(([r, y]) => new THREE.Vector2(r!, y!)), 60), M.trim, x, 0.2, z); for (let i = 0; i < 26; i++) { const t = (i / 26) * Math.PI * 2, c = Math.sin(t), s = Math.cos(t); put(box(0.34, 5, 0.4), M.stone, x + c * 9.66, 2.7, z + s * 9.66, t); const m = t + Math.PI / 26, cm = Math.sin(m), sm = Math.cos(m); put(box(1.3, 2.4, 0.1), M.iron, x + cm * 9.62, 1.5, z + sm * 9.62, m, false); put(cyl(0.65, 0.65, 0.1, 14).rotateX(Math.PI / 2), M.iron, x + cm * 9.62, 2.7, z + sm * 9.62, m, false); put(box(1.5, 0.5, 0.12), M.red, x + cm * 9.62, 4.3, z + sm * 9.62, m, false); put(cyl(0.03, 0.03, 1.5, 5), M.steel, x + c * 9.3, 6.5, z + s * 9.3); put(box(0.85, 0.42, 0.03), [M.red, M.yellow, M.teal, M.paint][i % 4]!, x + c * 9.3 + 0.44, 7, z + s * 9.3, 0, false); }
    put(cyl(10, 10.1, 5.2, 60), std({ color: 0xf3e3c4, roughness: 0.7 }), x, 0.25 - 2.6 + 0.2, z); put(cyl(5.4, 5.4, 0.2, 50), M.grass, x, 0.55, z); put(new THREE.TorusGeometry(1.4, 0.07, 6, 40).rotateX(Math.PI / 2), M.paint, x, 0.68, z); put(box(0.14, 0.05, 9.6), M.paint, x, 0.67, z); for (let k = 0; k < 26; k++) { const a0 = (k / 26) * 6.283; put(box(0.35, 5.6, 0.5), M.red, x + Math.cos(a0) * 9.95, 2.9, z + Math.sin(a0) * 9.95, -a0); }
    const bulbs = lit({ color: 0xffffff, emissive: 0xe8f2ff, emissiveIntensity: 1 }, 5); for (const [sx, sz] of [[-7.6, -7.6], [7.6, -7.6], [-7.6, 7.6]] as const) { put(cyl(0.18, 0.28, 13, 10), M.steel, x + sx, 6.5, z + sz); const ry = Math.atan2(-sx, -sz); put(box(3.4, 1.7, 0.3), M.iron, x + sx, 13.2, z + sz, ry); put(box(3.1, 1.4, 0.05), bulbs, x + sx - Math.sign(sx) * 0.14, 13.2, z + sz - Math.sign(sz) * 0.14, ry, false); } }
  yield; // Bank: columns, a pediment and a dome.
  { const x = PITCH, z = -PITCH; put(slab(17, 17, 0.7, 1), M.stone, x - 1, 0.2, z - 1); put(slab(15.6, 15.6, 0.7, 1), M.stone, x - 1, 0.9, z - 1); put(slab(12.4, 12.4, 7.4, 0.4), skin('stone', '#e4dccb'), x - 1.8, 1.5, z - 1.8); for (const f of [0, 1]) for (let k = 0; k < 6; k++) { const t = -6.8 + k * 2.4, px = f ? 5.2 : t, pz = f ? t : 5.2; put(cyl(0.42, 0.52, 6.2, 22), M.trim, x - 0.6 + px, 5.1, z - 0.6 + pz); put(box(1.2, 0.35, 1.2), M.trim, x - 0.6 + px, 8.2, z - 0.6 + pz); put(box(1.2, 0.35, 1.2), M.trim, x - 0.6 + px, 1.95, z - 0.6 + pz); } put(slab(15.2, 15.2, 1.3, 0.4), M.trim, x - 1, 8.4, z - 1); put(slab(16, 16, 0.4, 0.5), M.stone, x - 1, 9.7, z - 1); put(cyl(4.6, 4.9, 1.6, 48), M.trim, x - 1.4, 10.9, z - 1.4); put(new THREE.SphereGeometry(4.5, 48, 24, 0, 6.3, 0, Math.PI / 2), M.copper, x - 1.4, 11.6, z - 1.4); put(cyl(0.7, 0.8, 1.2, 20), M.trim, x - 1.4, 16.5, z - 1.4); put(new THREE.SphereGeometry(0.75, 24, 16), M.gold, x - 1.4, 17.7, z - 1.4);
    const t = texture(lettering('FIRST RELUCTANT BANK', 1024, 96, '#6a4a1c', '#f1e6d2'), true), m = std({ map: t, roughness: 0.6 }); put(new THREE.PlaneGeometry(11.6, 1.08), m, x - 1, 9.05, z + 6.63, 0, false); put(new THREE.PlaneGeometry(11.6, 1.08), m, x + 6.63, 9.05, z - 1, Math.PI / 2, false); }
  // Park
  { const x = 0, z = PITCH; put(slab(18.4, 18.4, 0.12, 2), M.grass, x, 0.2, z, 0, false); for (const [w, d, px, pz] of [[1.7, 18.4, -1, 0], [18.4, 1.7, 0, -1]] as const) put(box(w, 0.06, d), M.path, x + px, 0.33, z + pz, 0, false); put(cyl(5.4, 5.4, 0.06, 40), M.path, x - 1, 0.335, z - 1, 0, false); put(cyl(4, 4.1, 0.14, 48), M.stone, x - 1, 0.36, z - 1); put(cyl(3.5, 3.5, 0.16, 48), pond, x - 1, 0.38, z - 1); for (const [tx, tz, s] of [[-7, -7, 1.15], [-7.4, 0, 1], [-6.4, 6.8, 1.2], [3.4, -7.4, 1], [7.6, 5.4, 1.05], [7.6, -6.8, 0.95]] as const) tree(x + tx, z + tz, s, 0.3); }
  // The Roxy, behind the diner's lot
  { const x = PITCH, z = 0, t = texture(canvas(256, 768, (c) => { c.fillStyle = '#c8302a'; c.fillRect(0, 0, 256, 768); c.fillStyle = '#fff2c8'; c.textAlign = 'center'; c.font = '190px "Lilita One"'; 'ROXY'.split('').forEach((ch, k) => c.fillText(ch, 128, 176 + k * 180)); }), true), m = lit({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.6 }, 1.8); put(box(0.5, 6.6, 2.2), M.red, x - 3, 9.4, z + 2.2); put(new THREE.PlaneGeometry(2.1, 6.3), m, x - 2.74, 9.4, z + 2.2, Math.PI / 2, false); put(new THREE.PlaneGeometry(2.1, 6.3), m, x - 3.26, 9.4, z + 2.2, -Math.PI / 2, false); planted(x + 9.9, z - 9.4, 0.8); }
  yield; // FRÄNK tower
  { const x = -2 * PITCH, z = -2 * PITCH; let y = 0.2; for (const [w, h] of [[17, 30], [13, 20], [9, 13]] as const) { put(prism(w, w, h, 1.6, 2.2, 2.7), skin('glass', '#4a5a78'), x, y, z); y += h; put(slab(w + 0.8, w + 0.8, 0.8, 1.8), M.gold, x, y, z); y += 0.8; } put(new THREE.ConeGeometry(4.4, 14, 4).rotateY(Math.PI / 4), M.gold, x, y + 7, z); const t = texture(lettering('FRÄNK', 1024, 256, '#ffe2a0', null), true), m = lit({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.6, transparent: true }, 2.4); put(new THREE.PlaneGeometry(12, 3), m, x, 44, z + 6.62, 0, false); put(new THREE.PlaneGeometry(12, 3), m, x + 6.62, 44, z, Math.PI / 2, false); }

  yield; // Kerbside
  // Everything on the pavement comes after the buildings, so in the building show it lands on ground that is already there.
  for (const { i, j } of tiles) { yield; furnish(`${i},${j}`, i * PITCH, j * PITCH, { put, tree: planted }); }
  const bulb = lit({ color: 0xffffff, emissive: 0xffcf8a, emissiveIntensity: 1 }, 4), halo = glowing();
  for (const { i, j, root: tile } of tiles) { const at = [[HALF - 0.8, -3], [-3, HALF - 0.8]].map(([dx, dz]) => [i * PITCH + dx!, 4.9, j * PITCH + dz!] as const); for (const [x, , z] of at) { put(cyl(0.1, 0.16, 4.4, 10), M.iron, x, 2.4, z); put(cyl(0.3, 0.36, 0.5, 12), M.iron, x, 0.45, z); put(new THREE.SphereGeometry(0.46, 18, 14), bulb, x, 4.9, z, 0, false); put(new THREE.ConeGeometry(0.56, 0.4, 16), M.iron, x, 5.34, z); } tile.add(glows(at, halo)); } halos.push(halo as unknown as THREE.SpriteMaterial);
  for (const [x, z] of [[12, 12], [14, -20], [-16, 13], [42, 12]] as const) { const l = new THREE.PointLight(0xffb878, 0, 24, 1.6); l.position.set(x, 5, z); root.add(l); lamps.push(l); }
  for (const [x, z] of [[-5.4, 9.9], [-9.6, 3], [-39.8, 10]] as const) planted(x, z, 0.85);
  for (const [x, z] of [[4.6, 9.9], [-20, 1.8], [9.9, 25], [22, 9.9]] as const) { put(cyl(0.28, 0.34, 0.95, 12), M.red, x, 0.65, z); put(new THREE.SphereGeometry(0.3, 12, 8), M.red, x, 1.15, z); put(cyl(0.14, 0.14, 0.92, 8).rotateZ(Math.PI / 2), M.red, x, 0.82, z); }
  // The market is dressed up for every occasion, including none.
  for (const [ax, ay, az, bx, by, bz] of [[32.2, 6.7, 27, 39.7, 4.8, 27], [27, 6.7, 32.2, 27, 4.8, 39.7], [36, 5.3, 36, 39.7, 4.8, 27], [36, 5.3, 36, 27, 4.8, 39.7]] as const) put(bunting(ax - 30, ay, az - 30, bx - 30, by, bz - 30), cloth, 30, 0, 30, 0, false);

  const leaves = leafy(), leafShape = new THREE.CircleGeometry(0.26, 4), tint = new THREE.Color();
  for (const [tile, list] of leafAt) { const leaf = new THREE.InstancedMesh(leafShape, leaves, list.length); list.forEach(({ m, shade, tone }, n) => { leaf.setMatrixAt(n, m); leaf.setColorAt(n, tint.setRGB(shade * tone[0]!, shade * tone[1]!, shade * tone[2]!)); }); leaf.castShadow = leaf.receiveShadow = true; tile.add(leaf); }

  const haze = smoky(); for (const [x, z] of [[15, 5], [-15, -14], [20, -15.6]] as const) { put(cyl(0.7, 0.7, 0.05, 18), M.lid, x, 0.035, z, 0, false); vent({ x, y: 0.1, z, size: 0.9 }); }

  const blimp = new THREE.Group(), hull = new THREE.Mesh(new THREE.SphereGeometry(2.6, 40, 24).scale(2.5, 1, 1), std({ map: texture(canvas(1024, 512, (c) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#1d2230' : '#262c3d'; c.fillRect(0, i * 32, 1024, 32); } c.fillStyle = '#f0b848'; c.fillRect(0, 214, 1024, 84); const w = lettering('ELEVATED TUBES', 460, 84, '#1d2230', null); c.drawImage(w, 26, 214); c.drawImage(w, 538, 214); }), true), roughness: 0.4 })), car = new THREE.Mesh(box(1.8, 0.7, 0.8), M.gold); car.position.y = -2.7; blimp.add(hull, car); for (let k = 0; k < 4; k++) { const fin = new THREE.Mesh(box(1.8, 1.5, 0.12), M.gold); fin.position.set(-5.4, Math.sin((k * Math.PI) / 2) * 1.6, Math.cos((k * Math.PI) / 2) * 1.6); fin.rotation.x = (k * Math.PI) / 2 + Math.PI / 2; blimp.add(fin); } blimp.visible = false; root.add(blimp);
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([-1, 1].flatMap((e) => [0, 0, 0.26, e * 0.62, 0.2, 0.1, 0, 0, -0.2, e * 0.62, 0.2, 0.1, e * 1.15, 0.16, -0.3, 0, 0, -0.2, e * 0.13, 0, -0.1, 0, 0, 0.62, 0, 0.1, 0, e * 0.13, 0, -0.1, 0, 0.1, 0, 0, 0, -0.55, e * 0.13, 0, -0.1, 0, 0, 0.62, 0, 0, -0.55]), 3)); wing.computeVertexNormals(); const birds = new THREE.InstancedMesh(wing, std({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.8 }), 20); birds.frustumCulled = false; root.add(birds);

  for (const tile of tiles) { yield; mergeStatic(tile.root); }
  for (const [tile, list] of vents) tile.add(smoke(list, haze));
  // What moves by itself: a merry-go-round, ducks, a kite, and a balloon that comes over to have a look now and then.
  const mover = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, shadow = false): THREE.Mesh => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; tileAt(x, z).add(o); return o; };
  const ride = carousel(), round = mover(ride.turning, PLAIN, 36, 0.2, 36, true); mover(ride.still, PLAIN, 36, 0.2, 36, true);
  const family = mover(ducks(2.3), PLAIN, -1, 0.46, 29), toy = mover(kite(), cloth, 3, 13, 27), string = mover(cyl(0.035, 0.035, 1, 4).translate(0, 0.5, 0), PLAIN_LINE, 4.4, 0.6, 33.6);
  const aloft = new THREE.Mesh(balloon(), PLAIN); aloft.name = 'balloon'; aloft.scale.setScalar(1.15); root.add(aloft);
  yield; const fields = yield* buildFields(tiles.filter((o) => o.i !== 0 || o.j !== 0).map((o) => [o.i, o.j] as const), 'meadow', leaves); root.add(fields.root);
  const day = new THREE.Color(0xffeccc).lerp(new THREE.Color(0xffbe74), 3 / 7).lerp(new THREE.Color(0xffffff), 0.4).multiplyScalar(0.9), night = new THREE.Color(0x8fa9d8).lerp(new THREE.Color(0xffffff), 0.4).multiplyScalar(0.35), spot = new THREE.Vector3(), size = new THREE.Vector3();
  const tick = (time: number, _dt: number, light: number): void => {
    blow(time); round.rotation.y = time * 0.42; family.rotation.y = time * 0.16; toy.rotation.set(0.25 + Math.sin(time * 0.9) * 0.12, Math.PI / 4 + Math.sin(time * 0.37) * 0.3, Math.sin(time * 0.7) * 0.28); toy.position.set(3 + Math.sin(time * 0.31) * 0.9, 13 + Math.sin(time * 0.53) * 0.6, 27); spot.copy(toy.position).sub(string.position); string.scale.y = spot.length(); string.quaternion.setFromUnitVectors(UP, spot.normalize());
    const off = 12 - 20 * Math.cos(time * 0.045); aloft.position.set(-15 + off, 27 + Math.sin(time * 0.4) * 0.7, -15 - off); aloft.rotation.y = time * 0.08;
    const ba = time * 0.045 + 1.9; blimp.position.set(-8 + Math.cos(ba) * 34, 38 + Math.sin(time * 0.6) * 0.5, -12 + Math.sin(ba) * 30); blimp.rotation.set(0, -ba - Math.PI / 2, Math.sin(time * 0.4) * 0.03);
    // Two flocks: a big one that goes round one way, and a small one that thinks it knows better.
    for (let i = 0; i < birds.count; i++) { const late = i >= 13, n = late ? i - 13 : i, row = Math.ceil(n / 2) * (n % 2 ? 1 : -1), way = late ? -1 : 1, a = way * (time * (late ? 0.17 : 0.22) - Math.abs(row) * 0.05) + (late ? 2 : 0), r = (late ? 17 : 27) + row * 1.5; birds.setMatrixAt(i, M4.compose(spot.set(7 + Math.cos(a) * r, (late ? 25 : 28) + Math.sin(time * 1.1 + i) * 0.4, 2 + Math.sin(a) * r), Q.setFromAxisAngle(UP, -a + (late ? 0 : Math.PI)), size.set(0.95, 0.95 + Math.sin(time * 9 + i * 1.3) * 1.6, 0.95))); } birds.instanceMatrix.needsUpdate = true;
(haze.uniforms['tone']!.value as THREE.Color).lerpColors(day, night, Math.max(0, light - 0.8) / 0.2);
  };
  return { root, tiles, windows, signs, halos, lamps, ground: [road, walk], leaves, fields, blimp, tick, season: () => {}, wake: () => {}, dispose: () => giveBack(root) };
}
/** Hands a whole city's geometry, materials and textures back. The two materials every city shares stay. */
export function giveBack(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (o instanceof THREE.InstancedMesh) o.dispose();
    if (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Line) o.geometry.dispose();
    for (const m of [(o as THREE.Mesh).material ?? []].flat() as THREE.Material[]) { if (m === PLAIN || m === METAL) continue; for (const t of Object.values(m)) if (t instanceof THREE.Texture) t.dispose(); m.dispose(); }
  });
}

const BOARDS = ['BUY MORE', 'SAL & FAMILY', 'MOVE FAST', 'NAP LATER', 'SYNRGY'];
const SHOPS: Shop[] = [['KEYS', '#d8902a', 'keys'], ['NOODLE', '#d6442f', 'noodles'], ['PAWN', '#2f8f64', 'pawn'], ['BOOKS', '#4a5fc0', 'books'], ['GYM (IN THEORY)', '#d86a2c', 'gym'], ['PLANTS', '#4a9f52', 'plants'], ['HATS', '#a24a9c', 'hats'], ['BREAD', '#c8702f', 'bread']];
/** Every tree has a green of its own: grass, lime, sea and honey. */
const GREENS = [[1.04, 1, 0.86], [1.45, 1.12, 0.6], [0.7, 0.98, 1.15], [1.04, 1, 0.86], [1.9, 1.14, 0.5], [0.92, 0.9, 0.8]] as const;
const TONES: Record<Wall, string[]> = { brick: ['#c4573c', '#b8683c', '#a84a4a', '#d0884a'], stone: ['#f0dcb4', '#e8c89a', '#dcd4e0', '#f0c8a8'], concrete: ['#8fb8b0', '#d8a860', '#a8a0c8', '#e0907a'], glass: ['#5a9ab0', '#5a78a8', '#4a8a90'] };
/** Blocks built by hand, relative to the block's centre. */
const LOTS: Record<string, Lot[]> = {
  '0,0': [{ x: -2, z: -2, w: 13, d: 13, h: 12, wall: 'brick', color: '#c4573c', shop: ['LAUNDRY & REGRET', '#1f9088', 'laundry'], top: 'tank' }],
  '-1,0': [{ x: -5, z: -3.6, w: 8, d: 12, h: 30, wall: 'glass', color: '#5a9ab0', shop: ['PLAZA ONE', '#2c5a78', 'offices'], top: 'heli' }, { x: 3.6, z: -6.4, w: 7, d: 6.6, h: 19, wall: 'glass', color: '#5a78a8', top: 'garden' }],
  '1,0': [{ x: -4.6, z: -5, w: 9, d: 9, h: 7, wall: 'stone', color: '#f0c8a8', shop: ['THE ROXY', '#d0352c', 'movies'], top: 'board' }],
  '-1,1': [{ x: -5.6, z: -1, w: 5, d: 14, h: 7, wall: 'brick', color: '#d0884a', shop: ['BREAD', '#c8702f', 'bread'], top: 'plain' }, { x: 0, z: -1, w: 5, d: 14, h: 9, wall: 'stone', color: '#dcd4e0', shop: ['BOOKS', '#4a5fc0', 'books'], top: 'garden' }, { x: 5.4, z: -1, w: 5, d: 14, h: 6, wall: 'concrete', color: '#8fb8b0', shop: ['HATS', '#a24a9c', 'hats'], top: 'solar' }],
  '1,1': [{ x: -3, z: -3, w: 10, d: 10, h: 5, wall: 'concrete', color: '#d8a860', shop: ['PIKE HOMES', '#9a3f78', 'homes'], top: 'pool' }],
};
const SPECIAL = new Set(['0,-1', '-1,-1', '1,-1', '0,1', '-2,-2']);

const PLAIN_LINE = new THREE.MeshBasicMaterial({ color: 0xfff3dc });
export const PLAIN = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), METAL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.75 });
/** Within a tile nothing moves, so plain colours become one mesh and everything else one mesh per material. */
export function mergeStatic(tile: THREE.Group): void {
  const groups = new Map<string, { m: THREE.Material; shadow: boolean; gs: THREE.BufferGeometry[]; parts: Part[] }>();
  for (const [turn, o] of [...tile.children].entries()) {
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || !(o.material instanceof THREE.MeshStandardMaterial)) continue;
    const own = o.material as THREE.MeshStandardMaterial, plain = !own.map && !(own.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) && own.emissive.getHex() === 0 && own.side === THREE.FrontSide && own.roughness > 0.2, m = plain ? (own.metalness > 0.3 ? METAL : PLAIN) : own;
    o.updateMatrix(); const copy = (o.geometry as THREE.BufferGeometry).clone().applyMatrix4(o.matrix), g = copy.index ? copy.toNonIndexed() : copy, key = `${m.uuid}${o.castShadow}`, had = groups.get(key);
    if (plain && !own.vertexColors) { const n = g.attributes['position']!.count, c = new Float32Array(n * 3); for (let k = 0; k < n; k++) own.color.toArray(c, k * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    const part = { corners: g.attributes['position']!.count, turn };
    if (had) { had.gs.push(g); had.parts.push(part); } else groups.set(key, { m, shadow: o.castShadow, gs: [g], parts: [part] }); tile.remove(o);
  }
  for (const { m, shadow, gs, parts } of groups.values()) { const o = new THREE.Mesh(mergeGeometries(gs), m); o.userData['parts'] = parts; o.castShadow = shadow; o.receiveShadow = true; tile.add(o); }
}
