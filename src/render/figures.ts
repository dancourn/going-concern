import * as THREE from 'three';
import type { CharacterId } from '../content/cast';
import type { Outfit } from '../sim/types';
import { alive } from './cinema';
import data from './people/people.json';
import packed from './people/people.bin?inline';

const maps = import.meta.glob<string>('./people/*.webp', { eager: true, import: 'default', query: '?inline' });
export type Living = Exclude<CharacterId, 'morty'> | Outfit;
type Kind = 'skin' | 'face' | 'cloth' | 'hair';
interface Part { kind: Kind; map: string | null; n: number; i: number; lo: number[]; span: number[]; ulo: number[]; uspan: number[]; pos: number; nor: number; uv: number; head: number; idx: number; two?: boolean; mask?: boolean }
type Spot = [number, number, number];
/** Where the drawn features go, measured by tools/cast/mask.py. */
interface Face { lo: number[]; hi: number[]; eye: Spot; r: Spot; rim: Spot[]; lips: Spot[]; under: Spot[]; gap: number; ey: number; drop: number }
/** Mouth curve runs from grim (-1) to beaming (1). Brow tilt is worried (+) or stern (-). */
interface Look { skin: string; hair: string; iris: string; curve: number; open: number; brow: number; tilt: number; lid: number; lash?: boolean; lips?: string }
interface Person { neck: number[]; look: Look; face: Face; glasses: string | null; top: number; parts: Part[] }
const PEOPLE = data as unknown as Record<Living, Person>;

/** How tall everyone stands, in metres, big heads included. */
const TALL: Record<Living, number> = { marge: 1.72, penelope: 1.86, lorraine: 1.8, zane: 1.92, chip: 1.96, sal: 1.76, toni: 1.76, bloom: 1.94, kiki: 1.78, dev: 1.84, rudy: 1.8, edna: 1.56, gil: 1.98, brenda: 1.9, gus: 1.98, priya: 1.76, dale: 1.88, quill: 1.74, delphine: 1.92, 'you-wrinkled': 1.82, 'you-pressed': 1.84, 'you-tailored': 1.86, 'you-linen': 1.87, nell: 1.62, skip: 1.86, coco: 1.76, sterling: 1.98 };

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
function material(p: Part): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.8, ...(p.map ? { map: pictures.get(p.map)! } : {}) });
  if (p.kind === 'skin' || p.kind === 'face') { m.roughness = 0.5; m.sheen = 0.4; m.sheenColor.set(0xffb090); m.sheenRoughness = 0.4; }
  if (p.kind === 'cloth') { m.roughness = 0.82; m.sheen = 0.35; m.sheenRoughness = 0.6; if (p.two) m.side = THREE.DoubleSide; if (p.mask) m.alphaTest = 0.5; }
  if (p.kind === 'hair') { m.roughness = 0.46; m.side = THREE.DoubleSide; m.sheen = 0.5; m.sheenRoughness = 0.35; if (p.mask) { m.alphaTest = 0.32; m.alphaToCoverage = true; } }
  alive(m, SCATTER[p.kind]);
  return m;
}
/** How far light travels inside each material: red, green, blue. */
const SCATTER: Record<Kind, [number, number, number]> = { skin: [0.42, 0.17, 0.09], face: [0.42, 0.17, 0.09], cloth: [0.12, 0.12, 0.12], hair: [0.26, 0.2, 0.15] };

/** Paints blush, lips and the inside of the mouth straight into the skin, so the face is one piece. */
function paintFace(look: Look, at: Face): THREE.Texture {
  const c = document.createElement('canvas'), W = 768, wide = at.hi[0]! - at.lo[0]!, H = Math.round((W * (at.hi[1]! - at.lo[1]!)) / wide), k = W / wide; c.width = W; c.height = H;
  const g = c.getContext('2d')!, X = (x: number) => (x - at.lo[0]!) * k, Y = (y: number) => H - (y - at.lo[1]!) * k, G = at.gap * k, base = new THREE.Color(look.skin), warm = '#' + base.clone().lerp(new THREE.Color(0xf04a38), 0.42).getHexString(), deep = '#' + base.clone().multiplyScalar(0.42).getHexString();
  g.fillStyle = look.skin; g.fillRect(0, 0, W, H);
  const glow = (x: number, y: number, r: number, a: number) => { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, warm); f.addColorStop(1, warm + '00'); g.globalAlpha = a; g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; };
  for (const s of [-1, 1]) { glow(X(s * at.gap * 0.8), Y(at.ey - at.drop * 0.4), G * 0.52, 0.75); glow(X(s * at.eye[0]), Y(at.ey + at.r[1] * 0.9), G * 0.42, look.lash ? 0.6 : 0.3); glow(X(s * wide * 0.5), Y(at.ey - at.drop * 0.2), G * 0.6, 0.55); }
  glow(X(0), Y(at.ey - at.drop * 0.36), G * 0.3, 0.6);
  const trace = (points: Spot[], first = true) => points.forEach(([x, y], i) => (i || !first ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.lineJoin = g.lineCap = 'round';
  if (look.open) { g.beginPath(); trace(at.lips); trace([...at.under].reverse(), false); g.closePath(); g.strokeStyle = look.lips ?? warm; g.globalAlpha = look.lips ? 1 : 0.6; g.lineWidth = G * (look.lips ? 0.17 : 0.1); g.stroke(); g.globalAlpha = 1; g.fillStyle = '#4a0f1a'; g.fill(); }
  else { if (look.lips) { g.strokeStyle = look.lips; g.lineWidth = G * 0.13; g.beginPath(); trace(at.lips); g.stroke(); } g.strokeStyle = look.lips ? '#5a1420' : deep; g.lineWidth = G * 0.034; g.beginPath(); trace(at.lips); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function figure(id: Living): Figure {
  const who = PEOPLE[id], { look, face: at } = who, root = new THREE.Group(), chest = new THREE.Bone(), head = new THREE.Bone(), [nx, ny, nz] = who.neck as Spot, { gap } = at;
  head.position.set(nx, ny, nz); chest.add(head); root.add(chest); root.updateMatrixWorld(true); const skeleton = new THREE.Skeleton([chest, head]);
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = head) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; }, gloss = (color: THREE.ColorRepresentation, roughness = 0.35) => new THREE.MeshPhysicalMaterial({ color, roughness, clearcoat: 0.8, clearcoatRoughness: 0.15 }), local = ([x, y, z]: Spot, off = 0) => new THREE.Vector3(x - nx, y - ny, z - nz + off);
  let face!: THREE.SkinnedMesh;
  for (const p of who.parts) {
    const m = new THREE.SkinnedMesh(geometry(p), material(p)), paint = m.material as THREE.MeshPhysicalMaterial; m.bind(skeleton, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; root.add(m);
    if (p.kind === 'skin') paint.color.set(look.skin); if (p.kind === 'face') { paint.map = paintFace(look, at); face = m; }
    if (p.kind === 'hair' && p.mask) m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: pictures.get(p.map!)!, alphaTest: 0.32 });
  }
  const ray = new THREE.Raycaster(), solid = new THREE.Mesh(face.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), surface = (x: number, y: number): number => { ray.set(new THREE.Vector3(x, y, 5), new THREE.Vector3(0, 0, -1)); const hit = ray.intersectObject(solid)[0]; if (!hit) throw new Error(`${id} has no face at ${x}, ${y}`); return hit.point.z; };
  const lids: THREE.Object3D[] = [], brows: { o: THREE.Object3D; y: number }[] = [], ink = gloss(0x1a1016, 0.08), white = gloss(0xffffff, 0.2), hairy = new THREE.MeshPhysicalMaterial({ color: look.hair, roughness: 0.55 }), lidSkin = material({ kind: 'skin' } as Part); lidSkin.color.set(look.skin).lerp(new THREE.Color(0xf04a38), look.lash ? 0.22 : 0.1); lidSkin.side = THREE.DoubleSide;
  for (const s of [-1, 1]) {
    const [ex, , ez] = at.eye, eye = new THREE.Group(), R = at.r[0]; eye.position.copy(local([s * ex, at.ey, ez])); eye.scale.set(1, at.r[1] / R, at.r[2] / R); head.add(eye);
    add(new THREE.SphereGeometry(R, 40, 30), white, 0, 0, 0, eye); const cap = (a: number, m: THREE.Material, k: number) => { add(new THREE.SphereGeometry(R * k, 36, 14, 0, Math.PI * 2, 0, a).rotateX(Math.PI / 2), m, 0, 0, 0, eye).rotation.y = -s * 0.12; }; cap(0.7, gloss(look.iris, 0.25), 1.006); cap(0.42, ink, 1.012);
    const shine = new THREE.MeshBasicMaterial({ color: 0xffffff }); add(new THREE.SphereGeometry(R * 0.14, 16, 10).scale(1, 1, 0.12), shine, R * 0.2, R * 0.3, R * 0.93, eye).castShadow = false; add(new THREE.SphereGeometry(R * 0.07, 12, 8).scale(1, 1, 0.12), shine, -R * 0.24, -R * 0.24, R * 0.94, eye).castShadow = false;
    lids.push(add(new THREE.SphereGeometry(R * 1.022, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), lidSkin, 0, 0, 0, eye));
    if (look.lash) { const rim = at.rim.map(([x, y, z]) => local([s * x, y, z], gap * 0.012)); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim), 30, gap * 0.022, 8), ink, 0, 0, 0); for (const i of [9, 10, 11]) { const p = rim[i]!, flick = new THREE.QuadraticBezierCurve3(p, p.clone().add(new THREE.Vector3(s * gap * 0.06, gap * 0.03, gap * 0.05)), p.clone().add(new THREE.Vector3(s * gap * 0.13, gap * 0.12, gap * 0.05))); add(new THREE.TubeGeometry(flick, 8, gap * 0.014, 6), ink, 0, 0, 0); } }
    const by = at.ey + at.r[1] * 1.85, bx = s * gap * 0.5, path = Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1, x = bx + s * u * gap * 0.29, y = by + gap * (0.07 - 0.13 * u * u) - u * gap * 0.33 * look.tilt; return local([x, y, surface(x, y)], gap * 0.006); }), tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 32, 1, 12), pos = tube.attributes['position']!;
    for (let ring = 0; ring <= 32; ring++) { const u = ring / 32, mid = new THREE.CatmullRomCurve3(path).getPointAt(u), thick = gap * 0.075 * look.brow * Math.sin(Math.PI * Math.min(1, 0.14 + u * 0.8)) ** 0.7; for (let j = 0; j <= 12; j++) { const k = ring * 13 + j; pos.setXYZ(k, mid.x + (pos.getX(k) - mid.x) * thick, mid.y + (pos.getY(k) - mid.y) * thick, mid.z + (pos.getZ(k) - mid.z) * thick * 0.6); } } tube.computeVertexNormals(); brows.push({ o: add(tube, hairy, 0, 0, 0), y: 0 });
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
  root.scale.setScalar(TALL[id] / who.top);
  const f: Figure = { root, head, chest, blink: (k) => { for (const o of lids) o.rotation.x = -0.75 + k * 1.75; }, lift: (k) => { for (const b of brows) b.o.position.y = b.y + k * gap * 0.12; }, dispose: () => { root.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); const m = o.material as THREE.MeshPhysicalMaterial; if (m.map instanceof THREE.CanvasTexture) m.map.dispose(); m.dispose(); } }); skeleton.dispose(); } }; f.blink(0); return f;
}
