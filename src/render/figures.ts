import * as THREE from 'three';
import type { CharacterId } from '../content/cast';
import type { Outfit } from '../sim/types';
import { alive } from './cinema';
import { COUSINS, type Baked, type Cousin, type Dye } from './people/cousins';
import data from './people/people.json';
import { seeded } from './textures';
import packed from './people/people.bin?inline';

const maps = import.meta.glob<string>('./people/*.webp', { eager: true, import: 'default', query: '?inline' });
export type Living = Exclude<CharacterId, 'morty'> | Outfit;
export type Kind = 'skin' | 'face' | 'cloth' | 'hair';
interface Part { kind: Kind; map: string | null; dye?: Dye; n: number; i: number; lo: number[]; span: number[]; ulo: number[]; uspan: number[]; pos: number; nor: number; uv: number; head: number; idx: number; two?: boolean; mask?: boolean }
export type Spot = [number, number, number];
/** Where the drawn features go, measured by tools/cast/mask.py. */
export interface Face { lo: number[]; hi: number[]; eye: Spot; r: Spot; rim: Spot[]; lips: Spot[]; under: Spot[]; gap: number; ey: number; drop: number }
/** Mouth curve runs from grim (-1) to beaming (1). Brow tilt is worried (+) or stern (-). */
export interface Look { skin: string; hair: string; iris: string; curve: number; open: number; brow: number; tilt: number; lid: number; lash?: boolean; lips?: string }
interface Person { neck: number[]; look: Look; face: Face; glasses: string | null; top: number; parts: Part[]; own?: Cousin; floor?: number }
const RELATIVES = data as unknown as Record<Baked, Person>;
/** One relative's head on another's clothes, with the hair of a third. The body is sized around the neck until the two fit, so the floor moves. The hair is sized to the skull. */
function cousin(own: Cousin): Person {
  const a = RELATIVES[own.head], b = RELATIVES[own.body], c = RELATIVES[own.mane], find = (who: Person, kind: Kind) => who.parts.find((p) => p.kind === kind)!, face = find(a, 'face'), skull = find(c, 'face'), mane = find(c, 'hair'), wide = face.span.map((v, i) => v / skull.span[i]!), [, ay, az] = a.neck as Spot, [, by, bz] = b.neck as Spot, k = own.fit, floor = ay - by * k, move = [0, floor, az - bz * k];
  const body = b.parts.filter((p) => p.kind === 'skin' || p === b.parts[0]).map((p): Part => ({ ...p, lo: p.lo.map((v, i) => v * k + move[i]!), span: p.span.map((v) => v * k), ...(p.map ? { dye: own.cloth } : {}) }));
  return { ...a, own, floor, glasses: null, top: a.top - floor, look: { ...a.look, ...own.look }, parts: [...body, face, { ...mane, dye: own.hair, lo: mane.lo.map((v, i) => face.lo[i]! + (v - skull.lo[i]!) * wide[i]!), span: mane.span.map((v, i) => v * wide[i]!) }] };
}
const PEOPLE = { ...RELATIVES, ...Object.fromEntries(Object.entries(COUSINS).map(([id, own]) => [id, cousin(own)])) } as Record<Living, Person>;

/** How tall everyone stands, in metres, big heads included. */
const TALL: Record<Living, number> = { marge: 1.72, penelope: 1.86, lorraine: 1.8, zane: 1.92, chip: 1.96, sal: 1.76, toni: 1.76, bloom: 1.94, kiki: 1.78, dev: 1.84, rudy: 1.8, edna: 1.56, gil: 1.98, brenda: 1.9, gus: 1.98, priya: 1.76, dale: 1.88, quill: 1.74, delphine: 1.92, 'you-wrinkled': 1.82, 'you-pressed': 1.84, 'you-tailored': 1.86, 'you-linen': 1.87, nell: 1.76, skip: 1.8, coco: 1.76, sterling: 1.98, bea: 1.78, june: 1.68 };

export interface Figure { root: THREE.Group; head: THREE.Bone; chest: THREE.Bone; blink(k: number): void; lift(k: number): void; dispose(): void }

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

function geometry(p: Part): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), pos = spread(column(p.pos, p.n, 3), p.lo, p.span);
  const head = new Uint8Array(bytes, p.head, p.n), bone = new Uint8Array(p.n * 4), weight = new Float32Array(p.n * 4); for (let i = 0; i < p.n; i++) { bone[i * 4 + 1] = 1; weight[i * 4] = 1 - head[i]! / 255; weight[i * 4 + 1] = head[i]! / 255; }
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
  if (p.kind === 'skin' || p.kind === 'face') { m.roughness = 0.58; m.sheen = 0.25; m.sheenColor.set(0xffd8c8); m.sheenRoughness = 0.5; }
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
  if (look.open) { g.beginPath(); trace(at.lips); trace([...at.under].reverse(), false); g.closePath(); g.strokeStyle = look.lips ?? warm; g.globalAlpha = look.lips ? 1 : 0.6; g.lineWidth = G * (look.lips ? 0.17 : 0.1); g.stroke(); g.globalAlpha = 1; g.fillStyle = '#4a0f1a'; g.fill(); }
  else { if (look.lips) { g.strokeStyle = look.lips; g.lineWidth = G * 0.13; g.beginPath(); trace(at.lips); g.stroke(); } g.strokeStyle = look.lips ? '#5a1420' : deep; g.lineWidth = G * 0.034; g.beginPath(); trace(at.lips); g.stroke(); }
  marks?.(g, X, Y, G, at);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** Bends a baked mouth and nose into somebody else's. The skin around the old lips follows them to the new ones. */
function mold(was: Look, now: Look, { nose, smirk }: Cousin, { lips, ey, drop, gap, eye }: Face): (p: THREE.Vector3) => void {
  const W = lips[16]![0], mid = ey - drop * 0.62, line = (l: Look, u: number) => mid + l.curve * gap * 0.2 * (u * u - 0.35), hole = (l: Look, u: number) => l.open * drop * 0.2 * (1 - Math.min(1, u) ** 2.6), tip = new THREE.Vector3(0, ey - drop * 0.33, lips[8]![2] + gap * 0.1);
  return (p) => {
    p.sub(tip).multiplyScalar(1 + (nose - 1) * Math.exp(-((p.length() / (gap * 0.38)) ** 4))).add(tip);
    const x = p.x / W, u = Math.min(1.15, Math.abs(x)), top = line(was, u), tall = hole(was, u), off = Math.max(p.y - top, top - tall - p.y, 0) / gap, side = Math.max(0, Math.abs(x) - 1), front = Math.min(1, Math.max(0, (p.z - eye[2]) / (gap * 0.6) + 1.6)), low = tall ? Math.min(1, Math.max(0, (top - p.y) / tall)) : 0;
    p.y += (line(now, u) - top + smirk * gap * 0.1 * Math.max(-1.15, Math.min(1.15, x)) + (tall - hole(now, u)) * low) * front * Math.exp(-((off / 0.42) ** 2) - (side / 0.5) ** 2);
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

export function figure(id: Living): Figure {
  const who = PEOPLE[id], { look, own } = who, bend = own && mold(RELATIVES[own.head].look, look, own, who.face), moved = ([x, y, z]: Spot): Spot => { const p = new THREE.Vector3(x, y, z); bend!(p); return [p.x, p.y, p.z]; }, at = own ? { ...who.face, lips: who.face.lips.map(moved), under: who.face.under.map(moved) } : who.face, root = new THREE.Group(), chest = new THREE.Bone(), head = new THREE.Bone(), [nx, ny, nz] = who.neck as Spot, { gap } = at;
  head.position.set(nx, ny, nz); chest.add(head); root.add(chest); root.updateMatrixWorld(true); const skeleton = new THREE.Skeleton([chest, head]);
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = head) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; }, gloss = (color: THREE.ColorRepresentation, roughness = 0.35) => new THREE.MeshPhysicalMaterial({ color, roughness, clearcoat: 0.8, clearcoatRoughness: 0.15 }), local = ([x, y, z]: Spot, off = 0) => new THREE.Vector3(x - nx, y - ny, z - nz + off);
  let face!: THREE.SkinnedMesh;
  for (const p of who.parts) {
    const g = geometry(p); if (own && p.kind === 'face') shift(g, [0, 0, 0], bend!); if (own?.comb && p.kind === 'hair') shift(g, [nx, ny, nz], own.comb);
    const m = new THREE.SkinnedMesh(g, material(p)), paint = m.material as THREE.MeshPhysicalMaterial; m.bind(skeleton, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; root.add(m);
    if (p.kind === 'skin') paint.color.set(look.skin); if (p.kind === 'face') { paint.map = paintFace(look, who.face, own?.marks); face = m; }
    if (p.kind === 'hair' && p.mask) m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: paint.map!, alphaTest: 0.32 });
  }
  const ray = new THREE.Raycaster(), solid = new THREE.Mesh(face.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), surface = (x: number, y: number): number => { ray.set(new THREE.Vector3(x, y, 5), new THREE.Vector3(0, 0, -1)); const hit = ray.intersectObject(solid)[0]; if (!hit) throw new Error(`${id} has no face at ${x}, ${y}`); return hit.point.z; };
  const rest = Math.max(own?.droop ?? 0, 0.13), lids: THREE.Object3D[] = [], brows: { o: THREE.Object3D; y: number }[] = [], ink = gloss(0x1a1016, 0.08), white = gloss(0xf3eee9, 0.2), hairy = new THREE.MeshPhysicalMaterial({ color: look.hair, roughness: 0.55 }), lidSkin = material({ kind: 'skin' } as Part); lidSkin.color.set(look.skin).lerp(new THREE.Color(0xf04a38), look.lash ? 0.22 : 0.1); lidSkin.side = THREE.DoubleSide;
  for (const s of [-1, 1]) {
    const [ex, , ez] = at.eye, eye = new THREE.Group(), R = at.r[0]; eye.position.copy(local([s * ex, at.ey, ez])); eye.scale.set(1, at.r[1] / R, at.r[2] / R); head.add(eye);
    add(new THREE.SphereGeometry(R, 40, 30), white, 0, 0, 0, eye); const cap = (a: number, m: THREE.Material, k: number) => { add(new THREE.SphereGeometry(R * k, 36, 14, 0, Math.PI * 2, 0, a).rotateX(Math.PI / 2), m, 0, 0, 0, eye).rotation.y = -s * 0.12; }; cap(0.7, gloss(look.iris, 0.25), 1.006); cap(0.42, ink, 1.012);
    const shine = new THREE.MeshBasicMaterial({ color: 0xffffff }); add(new THREE.SphereGeometry(R * 0.14, 16, 10).scale(1, 1, 0.12), shine, R * 0.2, R * (0.3 - rest), R * Math.sqrt(0.955 - (0.3 - rest) ** 2), eye).castShadow = false; add(new THREE.SphereGeometry(R * 0.07, 12, 8).scale(1, 1, 0.12), shine, -R * 0.24, -R * 0.24, R * 0.94, eye).castShadow = false;
    const lid = add(new THREE.SphereGeometry(R * 1.05, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), lidSkin, 0, 0, 0, eye); lids.push(lid); add(new THREE.TorusGeometry(R * 1.045, R * (own?.droop ? 0.038 : 0.03), 8, 48).rotateX(Math.PI / 2), ink, 0, 0, 0, lid); add(new THREE.SphereGeometry(R * 1.045, 36, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lidSkin, 0, 0, 0, eye).rotation.x = 0.86;
    if (look.lash) { const rim = at.rim.map(([x, y, z]) => local([s * x, y, z], gap * 0.012)); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim), 30, gap * 0.022, 8), ink, 0, 0, 0); for (const i of [9, 10, 11]) { const p = rim[i]!, flick = new THREE.QuadraticBezierCurve3(p, p.clone().add(new THREE.Vector3(s * gap * 0.06, gap * 0.03, gap * 0.05)), p.clone().add(new THREE.Vector3(s * gap * 0.13, gap * 0.12, gap * 0.05))); add(new THREE.TubeGeometry(flick, 8, gap * 0.014, 6), ink, 0, 0, 0); } }
    const by = at.ey + at.r[1] * 1.85 + (own && s > 0 ? own.cock * gap * 0.3 : 0), bx = s * gap * 0.5, path = Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1, x = bx + s * u * gap * 0.29, y = by + gap * (0.07 - 0.13 * u * u) - u * gap * 0.33 * look.tilt; return local([x, y, surface(x, y)], gap * 0.006); }); brows.push({ o: add(hairline(path, (u) => gap * 0.075 * look.brow * Math.sin(Math.PI * Math.min(1, 0.14 + u * 0.8)) ** 0.7), hairy, 0, 0, 0), y: 0 });
  }
  if (look.open) {
    const n = at.lips.length - 1, pos: number[] = [], idx: number[] = []; for (let i = 0; i <= n; i++) { const a = at.lips[i]!, b = at.under[i]!, h = Math.min(a[1] - b[1], gap * 0.15); for (let j = 0; j <= 4; j++) { const p = local([a[0], a[1] - (h * j) / 4 + gap * 0.02, a[2]], -gap * 0.05 - gap * 0.012 * j); pos.push(p.x, p.y, p.z); if (i < n && j < 4) { const q = i * 5 + j; idx.push(q, q + 1, q + 5, q + 5, q + 1, q + 6); } } }
    const teeth = new THREE.BufferGeometry(); teeth.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); teeth.setIndex(idx); teeth.computeVertexNormals(); add(teeth, new THREE.MeshPhysicalMaterial({ color: 0xfffaf0, roughness: 0.3, side: THREE.DoubleSide }), 0, 0, 0);
    const mid = at.under[n / 2]!, tongue = local(mid, -gap * 0.17); add(new THREE.SphereGeometry(1, 24, 18).scale(gap * 0.24, gap * 0.13 * look.open, gap * 0.12), gloss(0xe8606a, 0.4), tongue.x, tongue.y + gap * 0.02, tongue.z);
  }
  if (who.glasses) {
    const R = gap * 0.42, T = R * 0.12, frame = gloss(who.glasses, 0.2), y = at.ey - ny, z = at.eye[2] + at.r[2] * 1.5 - nz, lens = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, roughness: 0.02 });
    for (const s of [-1, 1]) { add(new THREE.TorusGeometry(R, T, 14, 48).scale(1.06, 1.08, 1), frame, s * gap * 0.49, y, z); add(new THREE.CircleGeometry(R, 36).scale(1.06, 1.08, 1), lens, s * gap * 0.49, y, z).castShadow = false; add(new THREE.CapsuleGeometry(T * 0.8, gap * 1.5, 4, 10).rotateX(Math.PI / 2), frame, s * gap * 1.2, y + R * 0.2, z - gap * 0.8).rotation.y = -s * 0.2; } add(new THREE.CapsuleGeometry(T * 0.8, gap * 0.1, 4, 10).rotateZ(Math.PI / 2), frame, 0, y + R * 0.1, z);
  }
  const k = TALL[id] / who.top; root.scale.setScalar(k); root.position.y = -(who.floor ?? 0) * k; if (own) { head.scale.set(...own.skull); own.wear({ head, chest, at, gap, add, gloss, hairline, cloth: (color, map) => { const m = material({ kind: 'cloth' } as Part); m.color.set(color); m.map = map ?? null; return m; }, skin: (x, y, off = 0) => local([x, y, surface(x, y)], off) }); }
  const f: Figure = { root, head, chest, blink: (k) => { for (const o of lids) o.rotation.x = -0.75 + (rest + k * (1 - rest)) * 1.75; }, lift: (k) => { for (const b of brows) b.o.position.y = b.y + k * gap * 0.12; }, dispose: () => { root.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); const m = o.material as THREE.MeshPhysicalMaterial; if (m.map instanceof THREE.CanvasTexture) m.map.dispose(); m.dispose(); } }); skeleton.dispose(); } }; f.blink(0); return f;
}
