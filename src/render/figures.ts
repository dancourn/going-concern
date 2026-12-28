import * as THREE from 'three';
import type { CharacterId } from '../content/cast';
import type { Outfit } from '../sim/types';
import { alive } from './cinema';
import { acting } from './acting';
import { COUSINS, type Baked, type Cousin, type Dye } from './people/cousins';
import { ARMS } from './people/arms';
import data from './people/people.json';
import { seeded } from './textures';
import packed from './people/people.bin?inline';

const maps = import.meta.glob<string>('./people/*.webp', { eager: true, import: 'default', query: '?inline' });
export type Living = Exclude<CharacterId, 'morty'> | Outfit;
export type Kind = 'skin' | 'face' | 'cloth' | 'hair';
interface Part { kind: Kind; map: string | null; dye?: Dye; n: number; i: number; lo: number[]; span: number[]; ulo: number[]; uspan: number[]; pos: number; nor: number; uv: number; head: number; idx: number; two?: boolean; mask?: boolean; arms?: string }
export type Spot = [number, number, number];
/** Where the drawn features go, measured by tools/cast/mask.py. */
export interface Face { lo: number[]; hi: number[]; eye: Spot; r: Spot; rim: Spot[]; lips: Spot[]; under: Spot[]; gap: number; ey: number; drop: number }
/** Mouth curve runs from grim (-1) to beaming (1). Brow tilt is worried (+) or stern (-). */
export interface Look { skin: string; hair: string; iris: string; curve: number; open: number; brow: number; tilt: number; lid: number; lash?: boolean; lips?: string }
interface Person { neck: number[]; look: Look; face: Face; glasses: string | null; top: number; parts: Part[]; own?: Cousin; floor?: number; arms: number[] }
/** How somebody takes something. */
export type Mood = 'happy' | 'cross' | 'worried' | 'calm';
/** The faces as they were baked, and what has been softened since: smaller grins, and no mouth that is just a straight line. */
const BAKED = data as unknown as Record<Baked, Person>;
const SOFTER: Partial<Record<Baked, Partial<Look>>> = {
  sal: { open: 0.42, curve: 0.85 }, rudy: { open: 0.55, curve: 0.9 }, gus: { open: 0.4, curve: 0.85 }, kiki: { open: 0.5, curve: 0.88 }, zane: { open: 0.4, curve: 0.75 }, chip: { open: 0.32, curve: 0.72 }, lorraine: { open: 0.22, curve: 0.7 }, dale: { open: 0.28 },
  marge: { curve: 0.75, tilt: 0.1 }, penelope: { curve: 0.62, tilt: -0.04 }, brenda: { curve: 0.55, tilt: -0.14 }, delphine: { curve: 0.72, tilt: -0.08 }, quill: { curve: 0.52 }, bloom: { curve: 0.42, tilt: 0 }, gil: { curve: -0.25 }, toni: { curve: 0.78, tilt: -0.1 }, priya: { curve: 0.8, tilt: 0.04 }, 'you-wrinkled': { curve: 0.55, tilt: 0.2 }, 'you-pressed': { curve: 0.62 },
};
const RELATIVES = Object.fromEntries((Object.keys(BAKED) as Baked[]).map((id) => { const was = BAKED[id], { at, runs } = ARMS[id]; return [id, { ...was, look: { ...was.look, ...SOFTER[id] }, arms: at, parts: was.parts.map((p, i) => (i === 0 ? { ...p, arms: runs[0] } : p.kind === 'skin' ? { ...p, arms: runs[1] } : p)) }]; })) as Record<Baked, Person>;
/** One relative's head on another's clothes, with the hair of a third. The body is sized around the neck until the two fit, so the floor moves. The hair is sized to the skull. */
function cousin(own: Cousin): Person {
  const a = RELATIVES[own.head], b = RELATIVES[own.body], c = RELATIVES[own.mane], find = (who: Person, kind: Kind) => who.parts.find((p) => p.kind === kind)!, face = find(a, 'face'), skull = find(c, 'face'), mane = find(c, 'hair'), wide = face.span.map((v, i) => v / skull.span[i]!), [, ay, az] = a.neck as Spot, [, by, bz] = b.neck as Spot, k = own.fit, floor = ay - by * k, move = [0, floor, az - bz * k], arms = b.arms.map((v, i) => v * k + move[i % 3]!);
  const body = b.parts.filter((p) => p.kind === 'skin' || p === b.parts[0]).map((p): Part => ({ ...p, lo: p.lo.map((v, i) => v * k + move[i]!), span: p.span.map((v) => v * k), ...(p.map ? { dye: own.cloth } : {}) }));
  return { ...a, own, arms, floor, glasses: null, top: a.top - floor, look: { ...a.look, ...own.look }, parts: [...body, face, { ...mane, dye: own.hair, lo: mane.lo.map((v, i) => face.lo[i]! + (v - skull.lo[i]!) * wide[i]!), span: mane.span.map((v, i) => v * wide[i]!) }] };
}
const PEOPLE = { ...RELATIVES, ...Object.fromEntries(Object.entries(COUSINS).map(([id, own]) => [id, cousin(own)])) } as Record<Living, Person>;

/** How tall everyone stands, in metres, big heads included. */
const TALL: Record<Living, number> = { marge: 1.72, penelope: 1.86, lorraine: 1.8, zane: 1.92, chip: 1.96, sal: 1.76, toni: 1.76, bloom: 1.94, kiki: 1.78, dev: 1.84, rudy: 1.8, edna: 1.56, gil: 1.98, brenda: 1.9, gus: 1.98, priya: 1.76, dale: 1.88, quill: 1.74, delphine: 1.92, 'you-wrinkled': 1.82, 'you-pressed': 1.84, 'you-tailored': 1.86, 'you-linen': 1.87, nell: 1.76, skip: 1.8, coco: 1.76, sterling: 1.98, bea: 1.78, june: 1.68 };

export interface Figure {
  root: THREE.Group; head: THREE.Bone; chest: THREE.Bone;
  /** How high the eyes are, and from there up to the top of the hat and down to the chin (which is below zero). In metres. */
  eyes: number; crown: number; chin: number;
  blink(k: number): void; lift(k: number): void;
  /** One frame of being alive: `t` seconds after coming in. */
  live(t: number, dt: number, calm: boolean): void;
  react(mood: Mood): void; talk(on: boolean): void;
  dispose(): void;
}

export const CREW = Object.keys(PEOPLE) as Living[];
let bytes: ArrayBuffer;
const pictures = new Map<string, THREE.Texture>();
/** Unpacks every body. Call once, before anyone appears. */
export async function unpackPeople(): Promise<void> {
  const raw = Uint8Array.from(atob(packed.slice(packed.indexOf(',') + 1)), (c) => c.charCodeAt(0));
  bytes = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
/** Loads one person's hair and clothes. Finish this before calling `figure`. */
export async function dress(id: Living): Promise<void> {
  await Promise.all(PEOPLE[id].parts.map(async ({ map }) => { if (!map || pictures.has(map)) return; const t = await new THREE.TextureLoader().loadAsync(maps[`./people/${map}`]!); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; pictures.set(map, t); }));
}

/** Undoes bake.py's `squeeze`: running differences, high bytes first, one column after another. */
function column(at: number, rows: number, width: number): Uint16Array {
  const b = new Uint8Array(bytes, at, rows * width * 2), out = new Uint16Array(rows * width), low = rows * width;
  for (let c = 0; c < width; c++) { let v = 0; for (let r = 0; r < rows; r++) { const k = c * rows + r; v = (v + (b[k]! << 8) + b[low + k]!) & 65535; out[r * width + c] = v; } }
  return out;
}
const spread = (raw: Uint16Array, lo: number[], span: number[]): Float32Array => Float32Array.from(raw, (v, i) => lo[i % lo.length]! + (v / 65535) * span[i % lo.length]!);

const ease = (a: number, b: number, v: number): number => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const spot = (all: number[], i: number): THREE.Vector3 => new THREE.Vector3(...(all.slice(i * 3, i * 3 + 3) as Spot));
/** Hangs the points of an arm on its two bones. Around the shoulder and the elbow they follow both sides a little, so nothing breaks. */
function hang(runs: string, arms: number[], pos: Float32Array, bone: Uint8Array, weight: Float32Array): void {
  const limbs = [0, 3].map((n) => { const s = spot(arms, n), e = spot(arms, n + 1), w = spot(arms, n + 2), u = e.clone().sub(s).normalize(); return { s, e, u, bend: w.sub(e).normalize().add(u).normalize() }; }), p = new THREE.Vector3(); let i = 0;
  for (const run of runs.split(' ')) { const v = parseInt(run, 36), part = v % 5, end = i + Math.floor(v / 5); if (!part) { i = end; continue; } const side = part > 2 ? 1 : 0, { s, e, u, bend } = limbs[side]!; for (; i < end; i++) { p.fromArray(pos, i * 3); const own = part % 2 ? ease(-0.03, 0.1, p.clone().sub(s).dot(u)) : 1, low = ease(-0.05, 0.05, p.sub(e).dot(bend)), rest = weight[i * 4]!; bone[i * 4 + 2] = 2 + side * 2; bone[i * 4 + 3] = 3 + side * 2; weight[i * 4] = rest * (1 - own); weight[i * 4 + 2] = rest * own * (1 - low); weight[i * 4 + 3] = rest * own * low; } }
}

function geometry(p: Part, arms: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), pos = spread(column(p.pos, p.n, 3), p.lo, p.span);
  const head = new Uint8Array(bytes, p.head, p.n), bone = new Uint8Array(p.n * 4), weight = new Float32Array(p.n * 4); for (let i = 0; i < p.n; i++) { bone[i * 4 + 1] = 1; weight[i * 4] = 1 - head[i]! / 255; weight[i * 4 + 1] = head[i]! / 255; } if (p.arms) hang(p.arms, arms, pos, bone, weight);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bytes, p.nor, p.n * 3), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(spread(column(p.uv, p.n, 2), p.ulo, p.uspan), 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(bone, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4)); g.setIndex(new THREE.BufferAttribute(column(p.idx, p.i / 3, 3), 1));
  return g;
}
/** Prints a picture again in other colors. Every shade between its darkest and its lightest is looked up along `shades`, then `print` draws on top. */
function redye(from: THREE.Texture, { shades, range: [lo, hi], print }: Dye): THREE.Texture {
  const im = from.image as HTMLImageElement, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })!, inks = shades.map((s) => new THREE.Color(s)), look = new Uint8Array(1024), ink = new THREE.Color(); c.width = im.width; c.height = im.height; g.drawImage(im, 0, 0);
  for (let i = 0; i < 256; i++) { const at = Math.min(1, Math.max(0, (i / 255 - lo) / (hi - lo))) * (inks.length - 1), n = Math.min(inks.length - 2, Math.floor(at)); ink.copy(inks[n]!).lerp(inks[n + 1]!, at - n).convertLinearToSRGB(); look.set([ink.r * 255, ink.g * 255, ink.b * 255], i * 4); }
  const shot = g.getImageData(0, 0, c.width, c.height), d = shot.data;
  // The see-through ends of the hair all get the middle shade and never go quite clear, or they would frame it in white or black.
  for (let i = 0; i < d.length; i += 4) { const l = d[i + 3]! < 200 ? 512 : ((d[i]! * 77 + d[i + 1]! * 151 + d[i + 2]! * 28) >> 8) * 4; d[i] = look[l]!; d[i + 1] = look[l + 1]!; d[i + 2] = look[l + 2]!; d[i + 3] = Math.max(26, d[i + 3]!); }
  g.putImageData(shot, 0, 0); print?.(g, c.width);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
function material(p: Part): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.8, ...(p.map ? { map: p.dye ? redye(pictures.get(p.map)!, p.dye) : pictures.get(p.map)! } : {}) });
  if (p.kind === 'skin' || p.kind === 'face') { m.roughness = 0.66; m.specularIntensity = 0.65; m.sheen = 0.35; m.sheenColor.set(0xffcdb8); m.sheenRoughness = 0.42; }
  if (p.kind === 'cloth') { m.roughness = 0.82; m.sheen = 0.35; m.sheenRoughness = 0.6; if (p.two) m.side = THREE.DoubleSide; if (p.mask) m.alphaTest = 0.5; }
  if (p.kind === 'hair') { m.roughness = 0.46; m.side = THREE.DoubleSide; m.sheen = 0.5; m.sheenRoughness = 0.35; if (p.mask) { m.alphaTest = 0.45; m.alphaToCoverage = true; } }
  alive(m, SCATTER[p.kind], p.kind === 'hair' && m.map !== null);
  return m;
}
/** How far light travels inside each material: red, green, blue. */
const SCATTER: Record<Kind, [number, number, number]> = { skin: [0.3, 0.17, 0.12], face: [0.3, 0.17, 0.12], cloth: [0.12, 0.12, 0.12], hair: [0.26, 0.2, 0.15] };

/** Paints blush, lips and the inside of the mouth straight into the skin, so the face is one piece. */
function paintFace(look: Look, at: Face, marks: Cousin['marks']): THREE.Texture {
  const c = document.createElement('canvas'), W = 768, wide = at.hi[0]! - at.lo[0]!, H = Math.round((W * (at.hi[1]! - at.lo[1]!)) / wide), k = W / wide; c.width = W; c.height = H;
  const g = c.getContext('2d')!, X = (x: number) => (x - at.lo[0]!) * k, Y = (y: number) => H - (y - at.lo[1]!) * k, G = at.gap * k, base = new THREE.Color(look.skin), warm = '#' + base.clone().lerp(new THREE.Color(0xe8504a), 0.34).getHexString(), deep = '#' + base.clone().multiplyScalar(0.42).getHexString();
  g.fillStyle = look.skin; g.fillRect(0, 0, W, H);
  const glow = (x: number, y: number, r: number, a: number) => { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, warm); f.addColorStop(1, warm + '00'); g.globalAlpha = a; g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; };
  for (const s of [-1, 1]) { glow(X(s * at.gap * 0.8), Y(at.ey - at.drop * 0.4), G * 0.52, 0.75); glow(X(s * at.eye[0]), Y(at.ey + at.r[1] * 0.9), G * 0.42, look.lash ? 0.6 : 0.3); glow(X(s * wide * 0.5), Y(at.ey - at.drop * 0.2), G * 0.6, 0.55); }
  glow(X(0), Y(at.ey - at.drop * 0.36), G * 0.3, 0.45);
  // Skin is never one color: cooler shade in the sockets, under the nose and under the lip, a lighter brow and chin, and a few faint freckles.
  const tone = (x: number, y: number, r: number, flat: number, color: string, a: number) => { g.save(); g.translate(x, y); g.scale(1, flat); const f = g.createRadialGradient(0, 0, 0, 0, 0, r); f.addColorStop(0, color); f.addColorStop(1, color + '00'); g.globalAlpha = a; g.fillStyle = f; g.fillRect(-r, -r, r * 2, r * 2); g.restore(); }, shade = '#' + base.clone().lerp(new THREE.Color(0x6a4070), 0.42).getHexString(), light = '#' + base.clone().lerp(new THREE.Color(0xfff2e0), 0.5).getHexString(), low = at.under[8]![1];
  for (const s of [-1, 1]) { tone(X(s * at.eye[0]), Y(at.ey), G * 0.46, 0.82, shade, 0.5); tone(X(s * at.gap * 0.85), Y(at.ey - at.drop * 0.16), G * 0.34, 0.45, light, 0.4); }
  tone(X(0), Y(at.ey - at.drop * 0.47), G * 0.24, 0.42, shade, 0.5); tone(X(0), Y(low - at.gap * 0.17), G * 0.32, 0.32, shade, 0.42); tone(X(0), Y(low - at.gap * 0.42), G * 0.34, 0.6, light, 0.35); tone(X(0), Y(at.ey + at.gap * 0.75), G * 0.8, 0.55, light, 0.4); tone(X(0), Y(at.ey - at.drop * 0.12), G * 0.1, 2.6, light, 0.45);
  const rnd = seeded(look.skin.length + Math.round(at.gap * 1e4)); g.fillStyle = deep; for (let i = 0; i < 46; i++) { const s = rnd() < 0.5 ? -1 : 1; g.globalAlpha = 0.05 + rnd() * 0.1; g.beginPath(); g.arc(X(s * at.gap * (0.3 + rnd() * 0.85)), Y(at.ey - at.drop * (0.18 + rnd() * 0.3)), G * (0.006 + rnd() * 0.008), 0, 7); g.fill(); } g.globalAlpha = 1;
  const trace = (points: Spot[], first = true) => points.forEach(([x, y], i) => (i || !first ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.lineJoin = g.lineCap = 'round';
  if (look.open) { g.beginPath(); trace(at.lips); trace([...at.under].reverse(), false); g.closePath(); g.strokeStyle = look.lips ?? warm; g.globalAlpha = look.lips ? 1 : 0.6; g.lineWidth = G * (look.lips ? 0.12 : 0.1); g.stroke(); g.globalAlpha = 1; g.fillStyle = '#4a0f1a'; g.fill(); }
  // Closed lips are full in the middle and run out to nothing at the corners.
  else { const lip = (up: number, down: number) => { const n = at.lips.length - 1, full = (i: number) => Math.sin((Math.PI * i) / n) ** 0.7; g.beginPath(); trace(at.lips.map(([x, y, z], i): Spot => [x, y + at.gap * up * full(i) * (1 - 0.25 * Math.exp(-(((i / n - 0.5) / 0.07) ** 2))), z])); trace(at.lips.map(([x, y, z], i): Spot => [x, y - at.gap * down * full(i), z]).reverse(), false); g.closePath(); g.fill(); }, line = '#' + new THREE.Color(look.lips ?? look.skin).multiplyScalar(look.lips ? 0.34 : 0.3).getHexString(); g.fillStyle = look.lips ?? warm; g.globalAlpha = look.lips ? 1 : 0.55; lip(0.062, 0.095); g.globalAlpha = 1; g.fillStyle = line; lip(0.013, 0.013); }
  marks?.(g, X, Y, G, at);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** Bends a baked mouth and nose into somebody else's. The skin around the old lips follows them to the new ones. */
function mold(was: Look, now: Look, { nose, smirk }: Pick<Cousin, 'nose' | 'smirk'>, { lips, ey, drop, gap, eye }: Face, slim = 0): (p: THREE.Vector3) => void {
  const W = lips[16]![0], mid = ey - drop * 0.62, line = (l: Look, u: number) => mid + l.curve * gap * 0.2 * (u * u - 0.35), hole = (l: Look, u: number) => l.open * drop * 0.2 * (1 - Math.min(1, u) ** 2.6), tip = new THREE.Vector3(0, ey - drop * 0.33, lips[8]![2] + gap * 0.1);
  return (p) => {
    p.sub(tip).multiplyScalar(1 + (nose - 1) * Math.exp(-((p.length() / (gap * 0.38)) ** 4))).add(tip);
    const x = p.x / W, u = Math.min(1.15, Math.abs(x)), top = line(was, u), tall = hole(was, u), off = Math.max(p.y - top, top - tall - p.y, 0) / gap, side = Math.max(0, Math.abs(x) - 1), front = Math.min(1, Math.max(0, (p.z - eye[2]) / (gap * 0.6) + 1.6)), low = tall ? Math.min(1, Math.max(0, (top - p.y) / tall)) : 0;
    const near = front * Math.exp(-((off / 0.42) ** 2) - (side / 0.5) ** 2); p.x *= 1 - slim * near;
    p.y += (line(now, u) - top + smirk * gap * 0.1 * Math.max(-1.15, Math.min(1.15, x)) + (tall - hole(now, u)) * low) * near;
  };
}
/** Moves every point of a shape, measured from `from`. */
function shift(g: THREE.BufferGeometry, from: Spot, move: (p: THREE.Vector3) => void): THREE.BufferGeometry { const at = g.attributes['position'] as THREE.BufferAttribute, p = new THREE.Vector3(), o = new THREE.Vector3(...from); for (let i = 0; i < at.count; i++) { p.fromBufferAttribute(at, i).sub(o); move(p); p.add(o); at.setXYZ(i, p.x, p.y, p.z); } return g; }
/** A line of hair laid on the skin, as thick as `thick` says along the way. */
function hairline(path: THREE.Vector3[], thick: (u: number) => number): THREE.BufferGeometry {
  const line = new THREE.CatmullRomCurve3(path), tube = new THREE.TubeGeometry(line, 32, 1, 12), pos = tube.attributes['position']!;
  for (let ring = 0; ring <= 32; ring++) { const u = ring / 32, mid = line.getPointAt(u), k = thick(u); for (let j = 0; j <= 12; j++) { const i = ring * 13 + j; pos.setXYZ(i, mid.x + (pos.getX(i) - mid.x) * k, mid.y + (pos.getY(i) - mid.y) * k, mid.z + (pos.getZ(i) - mid.z) * k * 0.6); } }
  tube.computeVertexNormals(); return tube;
}

/** Deep skin drinks light, so it is painted a little brighter and keeps its shape in the shade. */
const lifted = (skin: string): number => { const { r, g, b } = new THREE.Color(skin); return 1 + 0.75 * Math.max(0, 1 - (r * 0.3 + g * 0.59 + b * 0.11) / 0.3); };

export function figure(id: Living): Figure {
  const who = PEOPLE[id], { look, own } = who, baked = BAKED[own?.head ?? (id as Baked)].look, bend = mold(baked, look, own ?? { nose: 1, smirk: 0 }, who.face, 0.15), moved = ([x, y, z]: Spot): Spot => { const p = new THREE.Vector3(x, y, z); bend(p); return [p.x, p.y, p.z]; }, at = { ...who.face, lips: who.face.lips.map(moved), under: who.face.under.map(moved) }, root = new THREE.Group(), chest = new THREE.Bone(), head = new THREE.Bone(), [nx, ny, nz] = who.neck as Spot, { gap } = at;
  head.position.set(nx, ny, nz); chest.add(head); root.add(chest);
  const limbs = [0, 3].map((n) => { const s = spot(who.arms, n), e = spot(who.arms, n + 1), w = spot(who.arms, n + 2), upper = new THREE.Bone(), fore = new THREE.Bone(); upper.position.copy(s); fore.position.copy(e).sub(s); upper.add(fore); chest.add(upper); return { upper, fore, up: e.clone().sub(s).normalize(), low: w.clone().sub(e).normalize(), wrist: w, elbow: e }; });
  root.updateMatrixWorld(true); const skeleton = new THREE.Skeleton([chest, head, ...limbs.flatMap((l) => [l.upper, l.fore])]);
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = head) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; }, gloss = (color: THREE.ColorRepresentation, roughness = 0.35) => new THREE.MeshPhysicalMaterial({ color, roughness, clearcoat: 0.8, clearcoatRoughness: 0.15 }), local = ([x, y, z]: Spot, off = 0) => new THREE.Vector3(x - nx, y - ny, z - nz + off);
  let face!: THREE.SkinnedMesh; const bright = lifted(look.skin), W = at.lips[16]![0], line = (x: number): number => { const i = Math.min(15.999, Math.max(0, ((x / W + 1) / 2) * 16)), n = Math.floor(i); return at.lips[n]![1] + (at.lips[n + 1]![1] - at.lips[n]![1]) * (i - n); }, wide = 0.6, deep = gap * 0.17, part = (x: number): number => Math.max(0, 1 - (x / W / wide) ** 2) ** 0.7;
  /** Two ways the mouth can move from where it is: into a smile, and up and down while it talks. */
  const lips = (g: THREE.BufferGeometry): void => {
    const pos = g.attributes['position'] as THREE.BufferAttribute, smile = new Float32Array(pos.count * 3), speak = new Float32Array(pos.count * 3), p = new THREE.Vector3(), q = new THREE.Vector3(), grin = mold(look, { ...look, curve: look.curve + 0.6 }, { nose: 1, smirk: 0 }, at), shut = mold(look, { ...look, open: look.open * 0.25 }, { nose: 1, smirk: 0 }, at);
    for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i); smile[i * 3 + 1] = grinned(q.copy(p)) - p.y; if (look.open) { shut(q.copy(p)); speak[i * 3 + 1] = q.y - p.y; } else { const under = line(p.x) - p.y, out = Math.min(1, Math.max(0, (p.z - at.eye[2]) / (gap * 0.6) + 1.6)); if (under > -gap * 0.02) speak[i * 3 + 1] = -deep * part(p.x) * out * Math.exp(-((Math.max(0, under) / (gap * 0.55)) ** 2)); } }
    function grinned(v: THREE.Vector3): number { grin(v); return v.y; }
    g.morphTargetsRelative = true; g.morphAttributes['position'] = [new THREE.BufferAttribute(smile, 3), new THREE.BufferAttribute(speak, 3)];
  };
  for (const p of who.parts) {
    const g = geometry(p, who.arms); if (p.kind === 'face') { shift(g, [0, 0, 0], bend); lips(g); } if (own?.comb && p.kind === 'hair') shift(g, [nx, ny, nz], own.comb);
    const m = new THREE.SkinnedMesh(g, material(p)), paint = m.material as THREE.MeshPhysicalMaterial; m.bind(skeleton, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; root.add(m);
    if (p.kind === 'skin') paint.color.set(look.skin).multiplyScalar(bright); if (p.kind === 'face') { paint.map = paintFace(look, who.face, own?.marks); paint.color.setScalar(bright); face = m; }
    if (p.kind === 'hair' && p.mask) m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: paint.map!, alphaTest: 0.32 });
  }
  const ray = new THREE.Raycaster(), solid = new THREE.Mesh(face.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), surface = (x: number, y: number): number => { ray.set(new THREE.Vector3(x, y, 5), new THREE.Vector3(0, 0, -1)); const hit = ray.intersectObject(solid)[0]; if (!hit) throw new Error(`${id} has no face at ${x}, ${y}`); return hit.point.z; };
  const rest = Math.max(own?.droop ?? 0, 0.13), lids: THREE.Object3D[] = [], under: THREE.Object3D[] = [], balls: THREE.Group[] = [], brows: { o: THREE.Object3D; y: number; s: number }[] = [], ink = gloss(0x1a1016, 0.08), white = gloss(0xf3eee9, 0.2), hairy = new THREE.MeshPhysicalMaterial({ color: look.hair, roughness: 0.55 }), lidSkin = material({ kind: 'skin' } as Part); lidSkin.color.set(look.skin).lerp(new THREE.Color(0xf04a38), look.lash ? 0.22 : 0.1).multiplyScalar(bright); lidSkin.side = THREE.DoubleSide;
  for (const s of [-1, 1]) {
    const [ex, , ez] = at.eye, eye = new THREE.Group(), R = at.r[0]; eye.position.copy(local([s * ex, at.ey, ez])); eye.scale.set(1, at.r[1] / R, at.r[2] / R); head.add(eye);
    add(new THREE.SphereGeometry(R, 40, 30), white, 0, 0, 0, eye); const ball = new THREE.Group(); eye.add(ball); balls.push(ball); const cap = (a: number, m: THREE.Material, k: number) => { add(new THREE.SphereGeometry(R * k, 36, 14, 0, Math.PI * 2, 0, a).rotateX(Math.PI / 2), m, 0, 0, 0, ball).rotation.y = -s * 0.12; }; cap(0.7, gloss(look.iris, 0.25), 1.006); cap(0.42, ink, 1.012);
    const shine = new THREE.MeshBasicMaterial({ color: 0xffffff }); add(new THREE.SphereGeometry(R * 0.14, 16, 10).scale(1, 1, 0.12), shine, R * 0.2, R * (0.3 - rest), R * Math.sqrt(0.955 - (0.3 - rest) ** 2), eye).castShadow = false; add(new THREE.SphereGeometry(R * 0.07, 12, 8).scale(1, 1, 0.12), shine, -R * 0.24, -R * 0.24, R * 0.94, eye).castShadow = false;
    const lid = add(new THREE.SphereGeometry(R * 1.05, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), lidSkin, 0, 0, 0, eye); lids.push(lid); add(new THREE.TorusGeometry(R * 1.045, R * (own?.droop ? 0.038 : 0.03), 8, 48).rotateX(Math.PI / 2), ink, 0, 0, 0, lid); under.push(add(new THREE.SphereGeometry(R * 1.045, 36, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lidSkin, 0, 0, 0, eye));
    if (look.lash) { const rim = at.rim.map(([x, y, z]) => local([s * x, y, z], gap * 0.012)); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim), 30, gap * 0.022, 8), ink, 0, 0, 0); for (const i of [9, 10, 11]) { const p = rim[i]!, flick = new THREE.QuadraticBezierCurve3(p, p.clone().add(new THREE.Vector3(s * gap * 0.06, gap * 0.03, gap * 0.05)), p.clone().add(new THREE.Vector3(s * gap * 0.13, gap * 0.12, gap * 0.05))); add(new THREE.TubeGeometry(flick, 8, gap * 0.014, 6), ink, 0, 0, 0); } }
    const by = at.ey + at.r[1] * 1.85 + (own && s > 0 ? own.cock * gap * 0.3 : 0), bx = s * gap * 0.5, path = Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1, x = bx + s * u * gap * 0.29, y = by + gap * (0.07 - 0.13 * u * u) - u * gap * 0.33 * look.tilt; return local([x, y, surface(x, y)], gap * 0.006); }); const c = path[4]!; brows.push({ o: add(hairline(path, (u) => gap * 0.075 * look.brow * Math.sin(Math.PI * Math.min(1, 0.14 + u * 0.8)) ** 0.7).translate(-c.x, -c.y, -c.z), hairy, c.x, c.y, c.z), y: c.y, s });
  }
  if (look.open) {
    const n = at.lips.length - 1, pos: number[] = [], idx: number[] = []; for (let i = 0; i <= n; i++) { const a = at.lips[i]!, b = at.under[i]!, h = Math.min(a[1] - b[1], gap * 0.15); for (let j = 0; j <= 4; j++) { const p = local([a[0], a[1] - (h * j) / 4 + gap * 0.02, a[2]], -gap * 0.05 - gap * 0.012 * j); pos.push(p.x, p.y, p.z); if (i < n && j < 4) { const q = i * 5 + j; idx.push(q, q + 1, q + 5, q + 5, q + 1, q + 6); } } }
    const teeth = new THREE.BufferGeometry(); teeth.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); teeth.setIndex(idx); teeth.computeVertexNormals(); add(teeth, new THREE.MeshPhysicalMaterial({ color: 0xfffaf0, roughness: 0.3, side: THREE.DoubleSide }), 0, 0, 0);
    const mid = at.under[n / 2]!, tongue = local(mid, -gap * 0.17); add(new THREE.SphereGeometry(1, 24, 18).scale(gap * 0.24, gap * 0.13 * look.open, gap * 0.12), gloss(0xe8606a, 0.4), tongue.x, tongue.y + gap * 0.02, tongue.z);
  }
  if (who.glasses) {
    const R = gap * 0.42, T = R * 0.12, frame = gloss(who.glasses, 0.2), y = at.ey - ny, z = at.eye[2] + at.r[2] * 1.5 - nz, lens = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.05, roughness: 0.02 });
    for (const s of [-1, 1]) { add(new THREE.TorusGeometry(R, T, 14, 48).scale(1.06, 1.08, 1), frame, s * gap * 0.49, y, z); add(new THREE.CircleGeometry(R, 36).scale(1.06, 1.08, 1), lens, s * gap * 0.49, y, z).castShadow = false; add(new THREE.CapsuleGeometry(T * 0.8, gap * 1.5, 4, 10).rotateX(Math.PI / 2), frame, s * gap * 1.2, y + R * 0.2, z - gap * 0.8).rotation.y = -s * 0.2; } add(new THREE.CapsuleGeometry(T * 0.8, gap * 0.1, 4, 10).rotateZ(Math.PI / 2), frame, 0, y + R * 0.1, z);
  }
  // A closed mouth opens onto a dark gap that is only there while somebody talks.
  let gape: ((k: number) => void) | null = null;
  if (!look.open) {
    const n = 18, top: THREE.Vector3[] = [], low: THREE.Vector3[] = [], g = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array((n + 1) * 6), 3), idx: number[] = []; for (let i = 0; i <= n; i++) { const x = W * wide * (i / n * 2 - 1), y = line(x), d = deep * part(x); top.push(local([x, y + gap * 0.012, surface(x, y)], gap * 0.014)); low.push(local([x, y - d, surface(x, y - d)], gap * 0.014)); if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); }
    g.setAttribute('position', pos); g.setIndex(idx); const hole = add(g, new THREE.MeshBasicMaterial({ color: 0x3a0d14 }), 0, 0, 0); hole.castShadow = hole.receiveShadow = hole.frustumCulled = false;
    gape = (k) => { hole.visible = k > 0.04; for (let i = 0; i <= n; i++) { const a = top[i]!, b = low[i]!; pos.setXYZ(i * 2, a.x, a.y, a.z); pos.setXYZ(i * 2 + 1, a.x, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k); } pos.needsUpdate = true; }; gape(0);
  }
  const k = TALL[id] / who.top; root.scale.setScalar(k); root.position.y = -(who.floor ?? 0) * k; if (own) { head.scale.set(...own.skull); own.wear({ head, chest, at, gap, add, gloss, hairline, cloth: (color, map) => { const m = material({ kind: 'cloth' } as Part); m.color.set(color); m.map = map ?? null; return m; }, skin: (x, y, off = 0) => local([x, y, surface(x, y)], off) }); }
  // Everything about the head, measured once it has its hat on.
  root.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(head), tall = own?.skull[1] ?? 1; for (const o of root.children) if (o instanceof THREE.SkinnedMesh && ((o.material as THREE.Material).side === THREE.DoubleSide || o === face)) { const g = o.geometry as THREE.BufferGeometry, on = g.attributes['skinWeight']!, pos = g.attributes['position']!; for (let i = 0; i < pos.count; i++) if (on.getY(i) > 0.9) box.max.y = Math.max(box.max.y, root.position.y + (ny + (pos.getY(i) - ny) * tall) * k); }
  const height = (y: number): number => root.position.y + (ny + (y - ny) * tall) * k, eyes = height(at.ey), brow = (up: number, tilt: number): void => { for (const b of brows) { b.o.position.y = b.y + up * gap * 0.12; b.o.rotation.z = -b.s * tilt * 0.34; } };
  const blink = (v: number): void => { for (const o of lids) o.rotation.x = -0.75 + (rest + v * (1 - rest)) * 1.75; }, act = acting(id, look, { root, chest, head, limbs, balls, under, blink, brow, mouth: (smile, speak) => { face.morphTargetInfluences![0] = smile; face.morphTargetInfluences![1] = speak; gape?.(speak); } });
  const f: Figure = { root, head, chest, eyes, crown: box.max.y - eyes, chin: height(at.under[8]![1] - gap * 0.62) - eyes, blink, lift: (v) => brow(v, 0), ...act, dispose: () => { root.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); const m = o.material as THREE.MeshPhysicalMaterial; if (m.map instanceof THREE.CanvasTexture) m.map.dispose(); m.dispose(); } }); skeleton.dispose(); } }; blink(0); for (const o of under) o.rotation.x = 0.86; return f;
}
