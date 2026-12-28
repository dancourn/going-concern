import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FACE, canvas, glow, lettering, marble, puff, texture, wood } from './textures';

/**
 * The places in Costa Plenty where people come to talk to you.
 * Only the picture above the speech bubble is ever seen: about 1.6 m wide and high around the face, which is why
 * horizons, railings and shelves stand higher here than they would in life.
 */
export type SeasideId = 'boardbar' | 'terrace' | 'ferry' | 'callbox' | 'winter' | 'shopsix';
export type At = [number, number, number];
/** What sets.ts lends to every room. All six use the lights the office uses (three spots, one with a pattern in it, and a lamp), so the graphics programs are shared. */
export interface Kit {
  add(g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx?: number, ry?: number, rz?: number): THREE.Mesh;
  spot(color: number, power: number, from: At, to: At, angle: number, soft?: number, shadow?: boolean): THREE.SpotLight;
  point(color: number, power: number, x: number, y: number, z: number, reach?: number): THREE.PointLight;
  orbs(n: number, colors: number[], z: number, wide: number, high: number, size: number, y0?: number): void;
  floor(m: THREE.Material): void;
  scene: THREE.Scene;
  /** Called every frame with the seconds since you came in. With less motion, only once. */
  move(f: (t: number) => void): void;
  rnd(): number;
  /** Who is coming. */
  who: string;
  /** Light from very far away, with sharp shadows. */
  sun(color: number, power: number, from: At, to: At, angle: number): void;
  /** Light from everywhere: from above and from the ground. */
  fill(above: number, below: number, power: number): void;
  /** Puts a thing right in front of the lens, on the left (-1), the middle (0) or the right (1), hanging from the top or standing at the bottom. `size` is how much of the scene is photographed, in metres, and `tall` how high that gets on screen, as a share of the free height. */
  edge(thing: THREE.Object3D, how: Edge): void;
  /** A soft cloud, to be moved about. */
  puff(color: number): THREE.Sprite;
}
export interface Edge { side: -1 | 0 | 1; top?: boolean; size: number; tall: number }
/** What a room tells the camera: how much sky it reflects, the color of the light that comes back from behind the lens, the two lights on a person's edges, the air, and how far the camera looks down (0 level, 1 from eye height). */
export interface Look { env: number; bounce: number; look: { left: number; right: number; air: number; beam: number }; tilt: number }
export type Room = (k: Kit) => Look;
type Ctx = CanvasRenderingContext2D;

// ---- shapes ----
const std = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial(o);
export const box = (w: number, h: number, d: number, r = 0): THREE.BufferGeometry => (r ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d));
export const rod = (a: number, b: number, h: number, n = 14): THREE.BufferGeometry => new THREE.CylinderGeometry(a, b, h, n);
export const ball = (r: number, n = 18): THREE.BufferGeometry => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));
export const ring = (r: number, thick: number, arc = Math.PI * 2, n = 40): THREE.BufferGeometry => new THREE.TorusGeometry(r, thick, 10, n, arc);
export const lathe = (points: [number, number][], n = 18): THREE.BufferGeometry => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);
export const rope = (points: At[], thick: number, n = 40): THREE.BufferGeometry => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), n, thick, 6);
/** A length of bamboo, standing on its end. */
const cane = (h: number, r: number): THREE.BufferGeometry => lathe(Array.from({ length: Math.ceil(h / 0.28) }, (_, i): [number, number][] => { const y = i * 0.28; return [[r * 1.16, y], [r, y + 0.03], [r * 0.96, y + 0.14], [r, Math.min(h, y + 0.26)]]; }).flat(), 12);
const bottle = (h: number, r: number): THREE.BufferGeometry => lathe([[0, 0], [r, 0], [r, h * 0.58], [r * 0.86, h * 0.68], [r * 0.34, h * 0.8], [r * 0.32, h * 0.93], [r * 0.42, h * 0.94], [r * 0.42, h], [0, h]], 16);

/** A palm leaf: a bent rib growing along +x, with leaflets hanging from both sides. */
export function frond(long: number, lift: number, droop: number, rnd: () => number): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [], n = 17, rib = (u: number) => new THREE.Vector3(u * long * (1 - 0.12 * u), (lift * u - droop * u * u) * long, 0);
  for (let i = 1; i <= n; i++) for (const s of [-1, 1]) {
    const u = 0.1 + (0.9 * i) / n, base = rib(u), along = rib(u + 0.01).sub(base).normalize(), len = long * 0.46 * Math.sin(Math.PI * Math.min(1, 0.16 + u * 0.78)) * (0.86 + rnd() * 0.28), wide = long * 0.021, k = pos.length / 3;
    const out = new THREE.Vector3(0.55 + u * 0.5, -0.3 - rnd() * 0.2, s).normalize(), at = (v: number) => base.clone().addScaledVector(out, len * v).add(new THREE.Vector3(0, -len * 0.42 * v * v, 0));
    for (const [v, w] of [[0, 0.5], [0.42, 1], [1, 0]] as const) for (const e of w ? [-1, 1] : [0]) { const p = at(v).addScaledVector(along, e * w * wide); pos.push(p.x, p.y, p.z); }
    idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4);
  }
  const leaf = new THREE.BufferGeometry(); leaf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); leaf.setIndex(idx); leaf.computeVertexNormals();
  const stem = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map(rib)), 12, long * 0.011, 5); stem.deleteAttribute('uv');
  return mergeGeometries([leaf, stem])!;
}
/** Cloth thrown over something: flat on top, falling in folds. */
function drape(h: number, rx: number, rz: number, folds: number, flare: number, seed: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, 72, 14), at = g.attributes['position']!, bend = (v: number) => Math.sign(v) * Math.abs(v) ** 0.62;
  for (let i = 0; i < at.count; i++) {
    const a = (at.getX(i) + 0.5) * Math.PI * 2, k = 0.5 - at.getY(i), t = Math.max(0, (k - 0.4) / 0.6), r = Math.min(1, k / 0.4) + t * flare + Math.sqrt(t) * 0.075 * Math.sin(folds * a + seed) + t * 0.05 * Math.sin(folds * 2.3 * a + seed * 3);
    at.setXYZ(i, bend(Math.cos(a)) * rx * r, h * (1 - t) - Math.min(1, t * 5) * 0.012 + (1 - Math.min(1, t * 8)) * 0.012 * Math.sin(a * 3 + seed) * k, -bend(Math.sin(a)) * rz * r);
  }
  g.computeVertexNormals(); return g;
}
const DOUBLE = { side: THREE.DoubleSide } as const;

/** Paints a whole piece in one color, so pieces of different colors can be drawn in one go. */
function dye(g: THREE.BufferGeometry, color: THREE.ColorRepresentation): THREE.BufferGeometry {
  const c = new THREE.Color(color), n = g.attributes['position']!.count, all = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(all, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(all, 3)); g.deleteAttribute('uv'); return g;
}
/** Everything that stands still and is made of the same stuff becomes one piece. Whatever moves lives in a group of its own. */
export function fuse(root: THREE.Object3D): void {
  const piles = new Map<string, THREE.Mesh[]>();
  for (const o of root.children) { if (o instanceof THREE.Group) fuse(o); if (o instanceof THREE.Mesh) { const key = `${(o.material as THREE.Material).uuid} ${o.castShadow}`; piles.set(key, [...(piles.get(key) ?? []), o]); } }
  for (const pile of piles.values()) {
    if (pile.length === 1) continue;
    const one = new THREE.Mesh(mergeGeometries(pile.map((o) => { o.updateMatrix(); const g = (o.geometry as THREE.BufferGeometry).clone().applyMatrix4(o.matrix); return g.index ? g : g.setIndex(Array.from({ length: g.attributes['position']!.count }, (_, i) => i)); }))!, pile[0]!.material);
    one.castShadow = pile[0]!.castShadow; one.receiveShadow = true; root.remove(...pile); root.add(one);
  }
}

export type Brush = (color: THREE.ColorRepresentation, g: THREE.BufferGeometry, x?: number, y?: number, z?: number, rx?: number, ry?: number, rz?: number) => THREE.Mesh;
/** Dull, polished, metal, leaf and glass. Each is a single material, whatever the color. */
export function paints({ add }: Kit): Record<'dull' | 'shiny' | 'metal' | 'leaf' | 'glass', Brush> {
  const of = (o: THREE.MeshStandardMaterialParameters): Brush => { const m = std({ vertexColors: true, ...o }); return (color, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => add(dye(g, color), m, x, y, z, rx, ry, rz); };
  return { dull: of({ roughness: 0.86 }), shiny: of({ roughness: 0.3 }), metal: of({ roughness: 0.27, metalness: 1 }), leaf: of({ roughness: 0.6, ...DOUBLE }), glass: of({ roughness: 0.06, transparent: true, opacity: 0.72, depthWrite: false }) };
}
/** Puts pieces into one group that can swing or roll. */
function group({ scene }: Kit, x: number, y: number, z: number, ...parts: THREE.Object3D[]): THREE.Group { const g = new THREE.Group(); g.position.set(x, y, z); if (parts.length) g.add(...parts); scene.add(g); return g; }
const lamp = (color: number, power: number): THREE.MeshStandardMaterial => std({ color: 0, emissive: color, emissiveIntensity: power });
/** Soft light around many small bulbs, drawn as one piece. */
export function halos({ scene }: Kit, points: At[], size: number, color: number, opacity = 0.6): void {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ map: texture(glow(), true), color, size, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending })));
}
/** A picture that glows by itself: a sign, a dial, a shaft of light. */
export function picture({ add }: Kit, el: HTMLCanvasElement, w: number, h: number, x: number, y: number, z: number, power = 1, clear = false): THREE.Mesh {
  const o = add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture(el, true), color: new THREE.Color().setScalar(power), transparent: clear, depthWrite: !clear }), x, y, z); o.castShadow = false; return o;
}
/** Bulbs on a wire between two points. */
function bulbs(k: Kit, a: At, b: At, sag: number, n: number): void {
  const at = (u: number): At => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * sag, a[2] + (b[2] - a[2]) * u], spots = Array.from({ length: n }, (_, i) => at((i + 0.5) / n)), hot = lamp(0xffb45a, 5);
  k.add(rope(Array.from({ length: 9 }, (_, i) => at(i / 8)), 0.005), std({ color: 0x1c1512, roughness: 0.9 }), 0, 0, 0).castShadow = false;
  for (const [x, y, z] of spots) k.add(ball(0.026, 12), hot, x, y - 0.035, z).castShadow = false;
  halos(k, spots.map(([x, y, z]): At => [x, y - 0.035, z + 0.02]), 0.34, 0xffa850);
}

// ---- painted distances ----
/** Where the sea ends. */
const SEA = 2.2;
/** A painted view, 8 m wide and 5 m high, drawn in metres with y going up. On a wide screen it goes on as its own mirror image. */
function far({ add }: Kit, draw: (c: Ctx) => void): THREE.Mesh {
  const map = texture(canvas(1024, 640, (c) => { c.setTransform(128, 0, 0, -128, 512, 5.6 * 128); draw(c); }), true, 2); map.wrapS = THREE.MirroredRepeatWrapping; map.offset.x = -0.5;
  const o = add(new THREE.PlaneGeometry(16, 5), new THREE.MeshBasicMaterial({ map }), 0, 3.1, -8); o.castShadow = false; return o;
}
const wash = (c: Ctx, top: number, low: number, ...stops: [number, string][]): void => { const g = c.createLinearGradient(0, top, 0, low); for (const [at, ink] of stops) g.addColorStop(at, ink); c.fillStyle = g; c.fillRect(-4, low, 8, top - low); };
/** A soft patch of `ink` (red, green, blue). */
export const haze = (c: Ctx, x: number, y: number, rx: number, ry: number, ink: string, a: number): void => { c.save(); c.translate(x, y); c.scale(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${ink},${a})`); g.addColorStop(0.5, `rgba(${ink},${a * 0.45})`); g.addColorStop(1, `rgba(${ink},0)`); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); };
/** A long cloud, lit from below. */
export function cloud(c: Ctx, rnd: () => number, x: number, y: number, w: number, body: string, lit: string): void {
  for (let i = 0; i < 11; i++) { const u = i / 5 - 1, r = w * (0.09 + rnd() * 0.08) * (1.1 - u * u * 0.7); haze(c, x + u * w * 0.5, y + r * 0.35, r * 2, r, body, 0.75); }
  for (let i = 0; i < 8; i++) haze(c, x + (rnd() - 0.5) * w * 0.9, y - 0.01 - rnd() * 0.03, w * (0.12 + rnd() * 0.1), w * 0.022, lit, 0.9);
}
/** Little strokes of light on the water, small at the horizon and larger close by. */
function strokes(c: Ctx, rnd: () => number, n: number, ink: string): void { for (let i = 0; i < n; i++) { const v = rnd() ** 1.6; c.fillStyle = `rgba(${ink},${0.12 + rnd() * 0.4})`; c.beginPath(); c.ellipse((rnd() - 0.5) * 8, SEA - 0.02 - v * 1.5, (0.03 + v * 0.2) * (0.4 + rnd()), 0.004 + v * 0.012, 0, 0, 7); c.fill(); } }
/** The path of light a low sun lays on the sea. Two sheets of it slide past each other, which makes it glitter. */
function glitter({ add, move, rnd }: Kit, x: number, color: number): void {
  const map = texture(canvas(512, 256, (c, w, h) => { for (let i = 0; i < 420; i++) { const v = rnd() ** 1.3, u = (rnd() + rnd() + rnd()) / 1.5 - 1; c.fillStyle = `rgba(255,255,255,${0.3 + rnd() * 0.7})`; c.beginPath(); c.ellipse(w / 2 + u * w * (0.1 + v * 0.32), v * h, (3 + v * 17) * (0.3 + rnd()), 0.8 + v * 2.6, 0, 0, 7); c.fill(); } }), true);
  for (const s of [1, -1]) {
    const m = new THREE.MeshBasicMaterial({ map: s > 0 ? map : map.clone(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); add(new THREE.PlaneGeometry(4, 1.5), m, x, SEA - 0.76, -7.9 + s * 0.02).castShadow = false;
    move((t) => { m.map!.offset.x = Math.sin(t * 0.5 + s) * 0.012 * s; m.opacity = 0.55 + Math.sin(t * 2.3 * (1 + s * 0.2)) * 0.25; });
  }
}
/** Drops on glass, some of them running. */
const drops = (rnd: () => number): HTMLCanvasElement => canvas(512, 512, (c, w, h) => {
  for (let i = 0; i < 34; i++) { const x = rnd() * w, y = rnd() * h, l = 40 + rnd() * 130, g = c.createLinearGradient(0, y - l, 0, y); g.addColorStop(0, 'rgba(210,230,245,0)'); g.addColorStop(1, 'rgba(210,230,245,.34)'); c.strokeStyle = g; c.lineWidth = 2 + rnd() * 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + (rnd() - 0.5) * 8, y - l); c.lineTo(x, y); c.stroke(); }
  for (let i = 0; i < 420; i++) { const x = rnd() * w, y = rnd() * h, r = 1.4 + rnd() ** 3 * 7; c.fillStyle = 'rgba(20,30,40,.32)'; c.beginPath(); c.ellipse(x, y, r, r * 1.2, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(235,246,255,.75)'; c.beginPath(); c.ellipse(x, y + r * 0.42, r * 0.72, r * 0.6, 0, 0, 7); c.fill(); }
});
/** Falling rain. The same three metres of it over and over, so nothing has to be worked out again. */
function rain({ scene, move, rnd }: Kit, n: number, front: number, back: number, slant: number): void {
  const pos: number[] = []; for (let i = 0; i < n; i++) { const x = (rnd() - 0.5) * 9, y = rnd() * 3, z = front - rnd() * (front - back); for (const up of [0, 3]) pos.push(x, y + up, z, x + slant, y + up + 0.24, z); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const o = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xa8c4e8, transparent: true, opacity: 0.34 })); o.frustumCulled = false; scene.add(o);
  move((t) => { const fall = (t * 8.5) % 3; o.position.set((-slant / 0.24) * fall, -fall, 0); });
}
/** What stands between a lamp and the room, painted into the lamp itself: white lets light through. */
const stencil = (draw: (c: Ctx) => void): THREE.Texture => texture(canvas(256, 256, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 256, 256); c.fillStyle = c.strokeStyle = c.shadowColor = '#000'; c.shadowBlur = 5; c.lineCap = 'round'; draw(c); }), true);
/** Palm leaves in front of the sun. */
const palmShade = (): THREE.Texture => stencil((c) => { for (const [x0, y0, a0, long] of [[262, 40, 2.75, 210], [250, 170, 3.35, 190], [120, -8, 1.75, 170], [20, 262, -0.9, 170]] as const) for (let i = 2; i < 18; i++) { const u = i / 18, a = a0 + u * 0.55, x = x0 + Math.cos(a) * long * u, y = y0 + Math.sin(a) * long * u; for (const s of [-1, 1]) { const b = a + s * (1.15 - u * 0.5), l = 52 * Math.sin(Math.PI * (0.15 + u * 0.8)); c.lineWidth = 7 - u * 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l); c.stroke(); } } });

// ---- the rooms ----
/** Behind the counter of the beach bar, an hour before sunset. */
const boardbar: Room = (k) => {
  const { add, spot, point, orbs, floor, move, rnd } = k, { dull, shiny, metal, leaf, glass } = paints(k), SUN = 1.12;
  floor(std({ map: texture(wood('#6a4a2c', '#c89a62', 4), true, 5, 5), roughness: 0.8 }));
  far(k, (c) => {
    wash(c, 5.6, SEA, [0, '#2f8fb0'], [0.4, '#7fc4b4'], [0.68, '#ffcf80'], [0.88, '#ffa552'], [1, '#ffdf9a']); haze(c, SUN, 2.62, 2.4, 1.5, '255,232,160', 0.95);
    for (const [x, y, w] of [[-1.6, 3.5, 1.7], [1.7, 3.75, 1.5], [0.5, 4.3, 2], [2.8, 3.1, 1.3], [-0.7, 2.9, 1.1]] as const) cloud(c, rnd, x, y, w, '255,214,170', '255,120,74');
    wash(c, SEA, 0.6, [0, '#ffd590'], [0.05, '#7fd0b8'], [0.3, '#22a3a8'], [1, '#0f6a7c']); strokes(c, rnd, 260, '255,236,190');
    c.fillStyle = '#7a6f96'; c.beginPath(); c.moveTo(-4, SEA); c.bezierCurveTo(-2.6, 2.9, -1.8, 2.42, -0.6, SEA); c.fill(); c.fillStyle = '#fff3d8'; for (const [x, s] of [[1.62, 0.2], [2.5, 0.14]] as const) { c.beginPath(); c.moveTo(x, SEA + 0.02); c.lineTo(x, SEA + s * 1.7); c.lineTo(x + s, SEA + 0.02); c.fill(); }
  });
  picture(k, glow(), 0.95, 0.95, SUN, 2.52, -7.7, 2.2, true); glitter(k, SUN, 0xffd890);
  // The painted back wall, and the menu.
  const planks = [0x2fa39c, 0xf6e3b4, 0xef7358, 0x2fa39c, 0xf2c14e, 0xf6e3b4, 0x2fa39c, 0xef7358, 0xf6e3b4, 0x2fa39c, 0xf2c14e]; planks.forEach((color, i) => dull(new THREE.Color(color).multiplyScalar(0.78 + rnd() * 0.2), box(2.3, 0.2, 0.05, 0.012), -1.56 + (rnd() - 0.5) * 0.06, 0.7 + i * 0.207, -1.56, 0, 0, (rnd() - 0.5) * 0.01));
  const hull = new THREE.Shape(); hull.moveTo(0, -0.82); hull.bezierCurveTo(0.2, -0.8, 0.215, -0.1, 0.195, 0.22); hull.bezierCurveTo(0.17, 0.56, 0.06, 0.78, 0, 0.82); hull.bezierCurveTo(-0.06, 0.78, -0.17, 0.56, -0.195, 0.22); hull.bezierCurveTo(-0.215, -0.1, -0.2, -0.8, 0, -0.82);
  const deck = new THREE.ShapeGeometry(hull, 24), uv = deck.attributes['uv']!; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 0.44 + 0.5, uv.getY(i) / 1.68 + 0.5);
  const menu = canvas(256, 960, (c, w, h) => { c.fillStyle = '#fff1cf'; c.fillRect(0, 0, w, h); c.fillStyle = '#ef6a4e'; c.fillRect(0, 0, 34, h); c.fillRect(w - 34, 0, 34, h); c.fillStyle = '#2fa39c'; c.fillRect(34, 0, 12, h); c.fillRect(w - 46, 0, 12, h); c.textAlign = 'center'; c.textBaseline = 'middle'; for (const [text, y, size, ink] of [['TODAY', 262, 44, '#ef6a4e'], ['HOT', 330, 82, '#1f3a5a'], ['DOG', 406, 82, '#1f3a5a'], ['LATER', 506, 44, '#ef6a4e'], ['HOT', 574, 82, '#1f3a5a'], ['DOG', 650, 82, '#1f3a5a']] as const) { c.font = `400 ${size}px ${FACE.display}`; c.fillStyle = ink; c.fillText(text, w / 2, y); } });
  const board = group(k, -0.57, 1.86, -1.44, shiny(0xfff1cf, new THREE.ExtrudeGeometry(hull, { depth: 0.02, bevelSize: 0.012, bevelThickness: 0.012, curveSegments: 24 })), add(deck, std({ map: texture(menu, true), roughness: 0.32 }), 0, 0, 0.034)); board.rotation.z = 0.05;
  // Bamboo, thatch and lights.
  for (const x of [-0.36, 0.7, 2.6]) dull(0xd8a650, cane(2.7, 0.034), x, 0, -1.42); for (const [y, z] of [[2.5, -1.05], [2.56, -1.42]] as const) dull(0xc89440, cane(5.2, 0.036), 2.6, y, z, 0, 0, Math.PI / 2);
  for (let i = 0; i < 230; i++) { const h = 0.18 + rnd() * 0.17, row = i % 2; leaf(new THREE.Color(row ? 0xb07a34 : 0xe2b25e).multiplyScalar(0.7 + rnd() * 0.45), new THREE.ConeGeometry(0.016 + rnd() * 0.012, h, 3, 1, true).rotateX(Math.PI), (rnd() - 0.5) * 5, 2.55 - h / 2 + row * 0.04, -0.98 - row * 0.12, 0, rnd() * 3, (rnd() - 0.5) * 0.3); }
  bulbs(k, [-1.5, 2.38, -1.1], [0.02, 2.42, -0.95], 0.13, 7); bulbs(k, [0.02, 2.42, -0.95], [1.6, 2.38, -1.1], 0.13, 7);
  // Colored bottles with the sea behind them.
  dull(0x9a6236, box(2.3, 0.045, 0.26, 0.01), 1.5, 1.32, -1.4); const inks = [0x1f9a8a, 0xe8902a, 0x3c7a3a, 0xc8303a, 0x2a6ac0, 0xf0c040, 0x8a3a8a, 0x5ab4c8];
  for (let i = 0; i < 17; i++) { const h = 0.24 + rnd() * 0.13, r = 0.034 + rnd() * 0.012, x = 0.42 + i * 0.108, z = -1.42 + (rnd() - 0.5) * 0.08; glass(inks[(i * 5 + 1) % 8]!, bottle(h, r), x, 1.344, z); dull(0xfff1cf, rod(r * 1.03, r * 1.03, h * 0.24, 16), x, 1.344 + h * 0.3, z); shiny(0x3a2416, rod(r * 0.44, r * 0.44, 0.022, 10), x, 1.35 + h, z); }
  const palm = group(k, 1.5, 2.95, -2.7, ...[[2.9, 1.5], [3.35, 1.35], [3.75, 1.2], [2.45, 1.3], [4.4, 1.1]].map(([yaw, long], i) => leaf([0x4f8a34, 0x6ea03a, 0x3f7a34][i % 3]!, frond(long!, 0.24, 0.85, rnd), 0, 0, 0, 0, yaw))); move((t) => { palm.rotation.set(0, Math.sin(t * 0.5) * 0.03, Math.sin(t * 0.7) * 0.05); });
  // The counter.
  add(new RoundedBoxGeometry(5, 0.07, 0.56, 2, 0.02), std({ map: texture(wood('#7a4a26', '#d89a5a', 2), true, 3, 0.6), roughness: 0.32 }), 0, 1.1, 0.66); for (let i = -30; i <= 30; i++) dull(i % 2 ? 0xd8a650 : 0xc08c3c, cane(1.06, 0.032), i * 0.068, 0, 0.88);
  shiny(0xe8503c, lathe([[0.085, 0], [0.085, 0.05], [0.06, 0.13], [0, 0.13]]), -0.31, 1.135, 0.56); metal(0xd8dcde, rod(0.02, 0.02, 0.02), -0.31, 1.17, 0.645, Math.PI / 2); shiny(0xff8a9a, lathe([[0, 0], [0.048, 0], [0.062, 0.15], [0, 0.155]]), -0.31, 1.27, 0.56); glass(0xe8f8ff, lathe([[0.052, 0], [0.074, 0.24], [0.078, 0.24]]), -0.31, 1.265, 0.56); shiny(0x232946, rod(0.074, 0.076, 0.03), -0.31, 1.515, 0.56);
  dull(0x8a5a34, lathe([[0, 0], [0.05, 0.004], [0.082, 0.05], [0.084, 0.085], [0.07, 0.1], [0.06, 0.09], [0, 0.088]]), 0.3, 1.135, 0.6); dull(0xfffaf0, rod(0.066, 0.066, 0.01), 0.3, 1.228, 0.6); shiny(0xef6a4e, rod(0.006, 0.006, 0.2, 8), 0.32, 1.31, 0.6, 0, 0, -0.35); leaf(0xff5a8a, new THREE.ConeGeometry(0.068, 0.036, 10, 1, true), 0.27, 1.38, 0.61, 0, 0, 0.35); dull(0xc89a62, rod(0.003, 0.003, 0.17, 6), 0.285, 1.3, 0.61, 0, 0, 0.2);
  const key = spot(0xffa54a, 190, [4.4, 3, 1.4], [-0.5, 1.72, -1.4], 0.4, 0.5, true); key.map = palmShade(); move((t) => { key.position.set(4.4 + Math.sin(t * 0.43) * 0.09, 3 + Math.sin(t * 0.61) * 0.07, 1.4); });
  spot(0xff9a50, 70, [2.2, 2.4, -2.2], [0, 1.5, 0], 0.5); spot(0x4ac8c8, 40, [-2.4, 2.6, -1.2], [0, 1.5, 0], 0.5); point(0xffb868, 2.2, 0, 2.25, -0.6, 4); orbs(12, [0xffc070, 0xffe0a0, 0xff9a6a], -4.4, 7, 1, 0.34, 1.9);
  return { env: 0.3, bounce: 0xb89878, look: { left: 0x7ae0d0, right: 0xffb060, air: 0.06, beam: 0xffc070 }, tilt: 0 };
};

/** The Grand Hotel's terrace. Everything here costs more than you think, and somebody else owns it. */
const terrace: Room = (k) => {
  const { add, spot, point, orbs, floor, move, rnd } = k, { dull, shiny, metal, leaf, glass } = paints(k), SUN = 1.02;
  floor(std({ map: texture(marble(9, '#8a5a60', '#d8a8a0'), true, 4, 4), roughness: 0.14 }));
  far(k, (c) => {
    wash(c, 5.6, SEA, [0, '#3a2a6a'], [0.3, '#8a3f86'], [0.58, '#ee6a8a'], [0.82, '#ff9a74'], [1, '#ffd08a']); haze(c, SUN, 2.4, 2.2, 1.1, '255,190,120', 0.9);
    for (const [x, y, w] of [[1.5, 3.15, 2], [-0.3, 3.7, 2.2], [2.6, 3.9, 1.8], [0.9, 4.5, 2.4], [-1.8, 4.6, 1.6]] as const) cloud(c, rnd, x, y, w, '150,70,130', '255,140,110');
    wash(c, SEA, 0.6, [0, '#ffb884'], [0.08, '#d86a8a'], [0.4, '#7a3f7c'], [1, '#33245a']); strokes(c, rnd, 240, '255,190,170');
    // The hotel itself, pink and lit up, runs off to the left.
    c.fillStyle = '#e88a9c'; c.fillRect(-4, 0.6, 3.06, 3.5); c.fillStyle = '#ffd0c4'; for (const y of [1.7, 2.5, 3.3, 4.06]) c.fillRect(-4, y, 3.12, 0.07); c.fillRect(-1.02, 0.6, 0.09, 3.7);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { const x = -1.44 - i * 0.52, y = 1.84 + j * 0.8 - 0.8; c.fillStyle = rnd() < 0.72 ? '#ffe2a0' : '#8a4a72'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 0.28, y); c.lineTo(x + 0.28, y + 0.34); c.arc(x + 0.14, y + 0.34, 0.14, 0, Math.PI); c.fill(); c.fillStyle = 'rgba(120,50,80,.55)'; c.fillRect(x + 0.13, y, 0.02, 0.48); }
    c.fillStyle = '#2c1c44'; c.beginPath(); c.moveTo(1.5, SEA - 0.02); c.lineTo(1.56, SEA - 0.07); c.lineTo(2.3, SEA - 0.07); c.lineTo(2.44, SEA + 0.03); c.lineTo(2.1, SEA + 0.03); c.lineTo(2, SEA + 0.11); c.lineTo(1.66, SEA + 0.11); c.lineTo(1.62, SEA + 0.03); c.fill(); c.fillStyle = '#ffe2a0'; for (let i = 0; i < 6; i++) c.fillRect(1.68 + i * 0.07, SEA + 0.05, 0.035, 0.025);
  });
  picture(k, canvas(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 62); g.addColorStop(0, '#fff0b0'); g.addColorStop(0.9, '#ff7a4a'); g.addColorStop(1, 'rgba(255,90,60,0)'); c.fillStyle = g; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); }), 0.62, 0.62, SUN, 2.46, -7.8, 1.7, true); picture(k, glow(), 2, 2, SUN, 2.46, -7.7, 0.8, true); glitter(k, SUN, 0xff9a78);
  // The balustrade.
  const stone = std({ map: texture(marble(4, '#f4e4da', '#b08a8a'), true, 1, 1), roughness: 0.28 }); add(box(14, 0.09, 0.3, 0.03), stone, 0, 1.5, -2.35); add(box(14, 0.1, 0.32, 0.03), stone, 0, 0.8, -2.35);
  for (let i = -26; i <= 26; i++) add(lathe([[0.05, 0], [0.055, 0.04], [0.032, 0.09], [0.07, 0.24], [0.062, 0.34], [0.03, 0.5], [0.055, 0.56], [0.055, 0.61]], 12), stone, i * 0.2 + 0.1, 0.85, -2.35);
  for (const x of [-0.72, 1.7]) { add(box(0.3, 1.1, 0.36, 0.02), stone, x, 1.02, -2.35); add(box(0.38, 0.07, 0.44, 0.02), stone, x, 1.58, -2.35); }
  // Lanterns: one on the post, two on chains.
  const candle = lamp(0xffb050, 6), lantern = (x: number, y: number, z: number, s: number): THREE.Mesh[] => { const parts = [metal(0xc89a48, box(0.2, 0.03, 0.2, 0.008), 0, 0, 0), metal(0xc89a48, new THREE.ConeGeometry(0.16, 0.1, 4).rotateY(Math.PI / 4), 0, 0.34, 0), metal(0xc89a48, ring(0.03, 0.007), 0, 0.42, 0), add(rod(0.032, 0.034, 0.15), candle, 0, 0.09, 0), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => metal(0xc89a48, box(0.014, 0.28, 0.014), a * 0.085, 0.15, b * 0.085)))]; for (const o of parts) { o.position.multiplyScalar(s).add(new THREE.Vector3(x, y, z)); o.scale.setScalar(s); } return parts; };
  lantern(-0.72, 1.63, -2.35, 1.15); halos(k, [[-0.72, 1.8, -2.2]], 1.3, 0xffa050, 0.75);
  for (const [x, y, z, p] of [[0.53, 2.12, -1.15, 0], [-0.98, 2.35, -1.7, 2]] as const) { const hang = group(k, x, y + 1.2, z, ...lantern(0, -1.2, 0, 0.8), metal(0xc89a48, rod(0.004, 0.004, 0.86, 6), 0, -0.43, 0)); hang.add(halo(0, -1.08, 0.12, 0.85, 0xffa050)); move((t) => { hang.rotation.z = Math.sin(t * 0.9 + p) * 0.035; }); }
  // Palms in pots.
  for (const [x, z, y, p] of [[1.02, -1.75, 1.86, 1], [-1.25, -2.9, 2.3, 4]] as const) {
    dull(0x7a5236, rod(0.045, 0.06, y - 0.5, 10), x, 0.5 + (y - 0.5) / 2, z); shiny(0xf4e4da, lathe([[0, 0], [0.16, 0], [0.26, 0.42], [0.3, 0.44], [0.3, 0.5], [0, 0.48]]), x, 0.1, z);
    const crown = group(k, x, y, z, ...Array.from({ length: 11 }, (_, i) => leaf([0x2f6a3e, 0x4a8a44, 0x24583a][i % 3]!, frond(0.86 + rnd() * 0.24, 0.75 + rnd() * 0.3, 1.05, rnd), 0, 0, 0, 0, (i * Math.PI * 2) / 11 + rnd() * 0.3))); move((t) => { crown.rotation.set(Math.sin(t * 0.6 + p) * 0.02, 0, Math.sin(t * 0.8 + p) * 0.03); });
  }
  // The edge of a parasol, and a table laid for a signature.
  for (let i = -16; i <= 16; i++) leaf(i % 2 ? 0xfff4ea : 0xf0708c, mergeGeometries([new THREE.PlaneGeometry(0.17, 0.2).translate(0, 0.1, 0), new THREE.CircleGeometry(0.085, 14, Math.PI, Math.PI)])!, i * 0.17, 2.36, -0.75 - Math.abs(i) * 0.02);
  add(drape(1.17, 0.46, 0.4, 13, 0.16, 2), std({ color: 0xfff6ee, roughness: 0.8, ...DOUBLE }), 0.44, 0, 0.5); metal(0xdfe4ea, lathe([[0, 0], [0.06, 0], [0.066, 0.02], [0.1, 0.17], [0.112, 0.18], [0.1, 0.185], [0.088, 0.17], [0, 0.15]], 26), 0.34, 1.182, 0.42); for (const s of [-1, 1]) metal(0xdfe4ea, ring(0.022, 0.006), 0.34 + s * 0.115, 1.31, 0.42);
  shiny(0x1f4a30, bottle(0.34, 0.042), 0.33, 1.24, 0.42, 0.1, 0, -0.28); metal(0xe8b848, lathe([[0.02, 0], [0.024, 0.1], [0.022, 0.13], [0, 0.135]]), 0.405, 1.487, 0.445, 0.1, 0, -0.28); for (let i = 0; i < 9; i++) glass(0xe8f6ff, box(0.035, 0.035, 0.035, 0.006), 0.34 + (rnd() - 0.5) * 0.12, 1.35 + rnd() * 0.02, 0.42 + (rnd() - 0.5) * 0.12, rnd(), rnd(), rnd());
  dull(0xfffdf6, box(0.2, 0.014, 0.28), 0.1, 1.19, 0.56, 0, 0.3); metal(0xe8b848, rod(0.006, 0.006, 0.15, 8), 0.14, 1.205, 0.6, 0, 0, Math.PI / 2 - 0.02);
  const key = spot(0xff8a5a, 180, [2.6, 3, -3], [-0.1, 1.45, 0], 0.5, 0.7, true); key.map = palmShade(); move((t) => { key.position.x = 2.6 + Math.sin(t * 0.5) * 0.08; });
  spot(0xff4a7a, 70, [-2.4, 2.8, -1.6], [0, 1.5, 0], 0.5); spot(0xffc090, 50, [2.6, 2.6, 1.8], [0.1, 1.4, -0.6], 0.5); point(0xffa860, 2.6, 0.55, 2.0, -0.9, 4.5); orbs(16, [0xffb060, 0xff8a9a, 0xffd8a0], -4.2, 8, 1.1, 0.36, 1.7);
  return { env: 0.3, bounce: 0xc8a098, look: { left: 0xff6a90, right: 0xffb478, air: 0.06, beam: 0xffa078 }, tilt: 0 };
};
/** One soft light that can hang from something that moves. */
const halo = (x: number, y: number, z: number, size: number, color: number, a = 0.7): THREE.Sprite => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture(glow(), true), color, blending: THREE.AdditiveBlending, depthWrite: false, opacity: a })); o.position.set(x, y, z); o.scale.setScalar(size); return o; };

/** The bridge of the old ferry, in the kind of weather Nell calls fresh. */
const ferry: Room = (k) => {
  const { add, spot, point, floor, move, rnd } = k, { dull, shiny, metal, glass } = paints(k);
  floor(std({ map: texture(wood('#3a2a1e', '#8a6844', 6), true, 5, 5), roughness: 0.5 })); const teak = std({ map: texture(wood('#4a2614', '#b06a34', 2), true, 2, 1), roughness: 0.3 });
  const sea = far(k, (c) => {
    wash(c, 5.6, SEA, [0, '#4a5a68'], [0.5, '#8298a4'], [0.85, '#c4ccc8'], [1, '#e2dcc8']); for (const [x, y, w] of [[-1.8, 3.9, 2.6], [1.4, 3.6, 2.8], [0.2, 4.6, 3], [2.9, 4.4, 2], [-0.6, 3, 1.8], [2.2, 2.75, 1.6]] as const) cloud(c, rnd, x, y, w, '70,86,100', '196,208,210');
    haze(c, 1.3, 2.5, 1.5, 0.55, '255,240,206', 0.8); wash(c, SEA, 0.6, [0, '#9fb8bc'], [0.1, '#5f8894'], [0.5, '#33606e'], [1, '#1c3f4c']); strokes(c, rnd, 520, '226,240,240');
    for (let i = 0; i < 40; i++) { const v = rnd(), x = (rnd() - 0.5) * 8, w = 0.06 + v * 0.3; c.strokeStyle = `rgba(244,250,250,${0.3 + v * 0.5})`; c.lineWidth = 0.008 + v * 0.016; c.beginPath(); c.moveTo(x - w, SEA - 0.08 - v * 1.3); c.quadraticCurveTo(x, SEA - 0.02 - v * 1.3, x + w, SEA - 0.09 - v * 1.3); c.stroke(); }
    c.fillStyle = '#5a7078'; c.beginPath(); c.moveTo(1.5, SEA); c.bezierCurveTo(2, SEA + 0.24, 2.6, SEA + 0.34, 4, SEA + 0.2); c.lineTo(4, SEA); c.fill();
  });
  move((t) => { sea.rotation.z = Math.sin(t * 0.55) * 0.05; sea.position.y = 3.1 + Math.sin(t * 0.38 + 1) * 0.1; });
  // Windows: teak round wet glass, and a painted steel wall to the left of them.
  dull(0xd9d2b8, box(3, 3.4, 0.08), -1.88, 1.7, -1.95); dull(0x2f6468, box(3, 0.9, 0.1), -1.88, 0.95, -1.94); for (let i = 0; i < 9; i++) shiny(0xc2bb9e, ball(0.014, 10), -0.42, 1.4 + i * 0.13, -1.9);
  add(box(4.6, 0.12, 0.2, 0.02), teak, 1.9, 1.3, -1.92); add(box(6, 0.1, 0.18, 0.02), teak, 1.2, 2.36, -1.92); for (const x of [-0.36, 0.92, 2.2, 3.5]) add(box(0.07, 1.1, 0.14, 0.02), teak, x, 1.83, -1.92); add(box(8, 0.9, 0.16), teak, 0, 2.86, -1.95);
  const wet = new THREE.MeshBasicMaterial({ map: texture(drops(rnd), true, 3, 1), transparent: true, depthWrite: false, opacity: 0.85 }); add(new THREE.PlaneGeometry(3.9, 1.1), wet, 1.55, 1.84, -1.9).castShadow = false; move((t) => { wet.map!.offset.y = t * 0.035; }); rain(k, 260, -2.2, -5.5, 0.09);
  const wiper = group(k, 0.3, 1.36, -1.86, metal(0x3a3e42, box(0.018, 0.62, 0.012), 0, 0.31, 0), shiny(0x16181a, box(0.022, 0.5, 0.016), 0.02, 0.55, 0.004)); move((t) => { wiper.rotation.z = -0.15 + Math.sin(t * 1.7) * 0.75; });
  // Brass: four dials over the window, the telegraph, the lamp.
  const dial = (words: string[]): HTMLCanvasElement => canvas(256, 256, (c) => { c.fillStyle = '#f6ecd2'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.strokeStyle = '#1c2a34'; c.lineWidth = 4; for (let i = 0; i <= 24; i++) { const a = 2.3 + (i / 24) * 4.8, r = i % 4 ? 104 : 92; c.beginPath(); c.moveTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); c.lineTo(128 + Math.cos(a) * 116, 128 + Math.sin(a) * 116); c.stroke(); } c.fillStyle = '#c8301e'; c.beginPath(); c.arc(128, 128, 116, 6.2, 7.1); c.arc(128, 128, 98, 7.1, 6.2, true); c.fill(); c.fillStyle = '#1c2a34'; c.textAlign = 'center'; words.forEach((w, i) => { c.font = `400 ${words.length > 1 ? 34 : 40}px ${FACE.display}`; c.fillText(w, 128, 196 + i * 30); }); });
  for (const [i, word] of ['RPM', 'OIL', 'STEAM', 'MOOD'].entries()) {
    const x = -0.54 + i * 0.36, y = 2.62, z = -1.84; metal(0xd8a040, rod(0.145, 0.15, 0.06, 32), x, y, z, Math.PI / 2); metal(0xe8b858, ring(0.137, 0.016), x, y, z + 0.032); add(new THREE.CircleGeometry(0.132, 32), std({ map: texture(dial([word]), true), roughness: 0.4 }), x, y, z + 0.033).castShadow = false;
    const hand = group(k, x, y, z + 0.04, shiny(0xc8301e, box(0.012, 0.1, 0.004), 0, 0.04, 0), metal(0xd8a040, rod(0.014, 0.014, 0.01), 0, 0, 0, Math.PI / 2)); move((t) => { hand.rotation.z = [0.6, -0.9, 0.2, -2.1][i]! + Math.sin(t * (1.1 + i * 0.4) + i) * 0.12 + Math.sin(t * 7 + i) * 0.02; });
  }
  metal(0xd8a040, lathe([[0.12, 0], [0.1, 0.03], [0.045, 0.07], [0.04, 1.2], [0.06, 1.3], [0, 1.3]]), 0.46, 0.1, -0.62); metal(0xd8a040, rod(0.17, 0.17, 0.15, 36), 0.46, 1.56, -0.62, Math.PI / 2); metal(0xf0c060, ring(0.162, 0.016), 0.46, 1.56, -0.54);
  add(new THREE.CircleGeometry(0.155, 36), std({ map: texture(canvas(256, 256, (c) => { ['#1f6a5a', '#f6ecd2', '#f6ecd2', '#c8301e', '#f6ecd2'].forEach((ink, i) => { c.fillStyle = ink; c.beginPath(); c.moveTo(128, 128); c.arc(128, 128, 128, 3.5 + i * 0.86, 3.5 + (i + 1) * 0.86); c.fill(); }); c.fillStyle = '#d8a040'; c.beginPath(); c.arc(128, 128, 42, 0, 7); c.fill(); c.textAlign = 'center'; c.textBaseline = 'middle'; ['FULL', 'HALF', 'SLOW', 'STOP', 'BACK'].forEach((w, i) => { const a = 3.93 + i * 0.86; c.save(); c.translate(128 + Math.cos(a) * 88, 128 + Math.sin(a) * 88); c.rotate(a + Math.PI / 2); c.fillStyle = i % 3 ? '#1c2a34' : '#fff4dc'; c.font = `400 34px ${FACE.display}`; c.fillText(w, 0, 0); c.restore(); }); }), true), roughness: 0.4 }), 0.46, 1.56, -0.538).castShadow = false;
  metal(0xe8b858, rod(0.012, 0.012, 0.3, 10), 0.53, 1.66, -0.51, 0, 0, -0.55); shiny(0x7a3a1c, ball(0.03), 0.61, 1.79, -0.51);
  // The wheel.
  const helm = [shiny(0x9a5226, ring(0.47, 0.032)), metal(0xd8a040, ring(0.42, 0.01)), shiny(0x9a5226, rod(0.1, 0.1, 0.07, 28), 0, 0, 0, Math.PI / 2), metal(0xd8a040, rod(0.05, 0.05, 0.1, 20), 0, 0, 0, Math.PI / 2)]; for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + 0.35, at = (r: number) => [Math.cos(a) * r, Math.sin(a) * r, 0] as const; helm.push(shiny(0x8a4620, rod(0.017, 0.02, 0.38), ...at(0.28), 0, 0, a - Math.PI / 2), shiny(0xb4642e, lathe([[0.014, 0], [0.026, 0.05], [0.02, 0.11], [0.024, 0.15], [0, 0.165]], 12), ...at(0.49), 0, 0, a - Math.PI / 2)); }
  const wheel = group(k, -0.02, 1.4, -0.85, ...helm); move((t) => { wheel.rotation.z = Math.sin(t * 0.55 + 0.6) * 0.16; });
  // A red life ring, and the rope locker under it.
  for (let i = 0; i < 4; i++) { shiny(0xe03a24, ring(0.125, 0.045, Math.PI / 2 - 0.34, 14), -0.585, 2.02, -1.82, 0, 0, (i * Math.PI) / 2 + 0.17); shiny(0xfff6e4, ring(0.125, 0.046, 0.34, 8), -0.585, 2.02, -1.82, 0, 0, (i * Math.PI) / 2 - 0.17); } dull(0xe2cf9a, ring(0.182, 0.009), -0.585, 2.02, -1.8);
  add(box(0.5, 0.05, 0.24, 0.01), teak, -0.66, 1.72, -1.8); add(box(0.5, 0.05, 0.24, 0.01), teak, -0.66, 1.2, -1.8); for (const x of [-0.89, -0.65, -0.41]) add(box(0.03, 0.5, 0.24, 0.008), teak, x, 1.46, -1.8); for (const x of [-0.77, -0.53]) for (let i = 0; i < 4; i++) dull(i % 2 ? 0xe6d4a0 : 0xc8ac6c, ring(0.05 + i * 0.013, 0.017, Math.PI * 2, 22), x, 1.44 - i * 0.012, -1.78 + i * 0.026, 0, 0, i);
  dull(0xd8bc7c, rope([[-0.53, 1.36, -1.68], [-0.5, 1.2, -1.62], [-0.52, 1, -1.62]], 0.016), 0, 0, 0); glass(0xfff0d0, ball(0.07), 0.72, 2.24, -1.2); metal(0xd8a040, lathe([[0.09, 0], [0.06, 0.06], [0.02, 0.1], [0.012, 0.3]]), 0.72, 2.29, -1.2); add(ball(0.045), lamp(0xffc070, 6), 0.72, 2.24, -1.2).castShadow = false; halos(k, [[0.72, 2.24, -1.12]], 0.95, 0xffb060, 0.7);
  const key = spot(0xcfe4f0, 230, [1.5, 3.6, -3.6], [-0.05, 1.35, 0], 0.5, 0.6, true); key.map = stencil((c) => { for (const x of [66, 190]) c.fillRect(x, 0, 14, 256); c.fillRect(0, 96, 256, 10); c.shadowBlur = 3; for (let i = 0; i < 60; i++) { c.globalAlpha = 0.5; c.beginPath(); c.arc(rnd() * 256, rnd() * 256, 1 + rnd() * 4, 0, 7); c.fill(); } }); move((t) => { key.position.x = 1.5 + Math.sin(t * 0.55) * 0.14; });
  spot(0xffb868, 70, [2.4, 2.6, 0.6], [0, 1.6, -0.9], 0.6); spot(0x8ac0e8, 60, [-2.4, 2.6, -1.2], [0, 1.5, 0], 0.5); point(0xffb868, 2.4, 0.66, 2.1, -0.9, 4);
  return { env: 0.3, bounce: 0xa8a090, look: { left: 0xa4d4f4, right: 0xffc070, air: 0.08, beam: 0xc0dcec }, tilt: 0 };
};

/** A telephone receiver standing on end, 20 cm long. */
const receiver = (brush: Brush, color: number): THREE.Mesh[] => [brush(color, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.02, 0.085], [-0.012, 0.045], [-0.018, 0], [-0.012, -0.045], [0.02, -0.085]].map(([x, y]) => new THREE.Vector3(x, y, 0))), 20, 0.0165, 12)), ...[1, -1].flatMap((s) => [brush(color, lathe([[0, 0], [0.024, 0], [0.036, 0.022], [0.036, 0.034], [0, 0.036]], 22), -0.006, s * 0.088, 0, 0, 0, -Math.PI / 2 - s * 0.25)])];
/** A coiled cord from one point to another. */
const coil = (from: At, to: At, sag: number, turns: number, r: number): THREE.BufferGeometry => { const n = turns * 9; return rope(Array.from({ length: n + 1 }, (_, i): At => { const u = i / n, a = u * turns * Math.PI * 2; return [from[0] + (to[0] - from[0]) * u + Math.cos(a) * r, from[1] + (to[1] - from[1]) * u - Math.sin(u * Math.PI) * sag, from[2] + (to[2] - from[2]) * u + Math.sin(a) * r]; }), r * 0.42, n); };
/** A call from the other city: their booth stands in Lowside's rain, and the receiver in front is yours. */
const callbox: Room = (k) => {
  const { add, spot, point, orbs, floor, move, rnd } = k, { dull, shiny, metal } = paints(k), RED = 0xd6301f;
  floor(std({ color: 0x14161c, roughness: 0.12, metalness: 0.3 }));
  far(k, (c) => {
    wash(c, 5.6, 0.6, [0, '#070a1c'], [0.5, '#1c1c48'], [0.75, '#4a2a5a'], [1, '#2a1c38']); const lit = ['#ffc870', '#ffe2a8', '#8ac8ff'];
    for (let j = 0; j < 3; j++) for (let x = -4 + rnd() * 0.3; x < 4; x += 0.42 + rnd() * 0.36) { const w = 0.4 + rnd() * 0.4, top = 2.1 + rnd() * 1.9 - j * 0.35; c.fillStyle = ['#2c2656', '#1c1a3c', '#0e0e24'][j]!; c.fillRect(x, 0.6, w, top - 0.6); if (rnd() < 0.4) { c.fillRect(x + w * 0.3, top, 0.03, 0.2); c.fillRect(x + w * 0.62, top, 0.03, 0.2); c.fillRect(x + w * 0.24, top + 0.16, w * 0.48, 0.2); } for (let y = top - 0.16; y > 1; y -= 0.15) for (let q = x + 0.06; q < x + w - 0.09; q += 0.12) if (rnd() < 0.32) { c.fillStyle = lit[Math.floor(rnd() * 3)]!; c.globalAlpha = 0.5 + rnd() * 0.5; c.fillRect(q, y, 0.055, 0.075); c.globalAlpha = 1; } }
    haze(c, -1.2, 2.6, 1.6, 1.6, '60,170,255', 0.3); haze(c, 1.4, 2.6, 1.6, 1.6, '255,70,110', 0.34);
  });
  // The city's name, one letter over the other, and what it lives on.
  const name = canvas(128, 896, (c) => { c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `400 132px ${FACE.display}`; c.shadowColor = c.fillStyle = '#fff'; [...'LOWSIDE'].forEach((l, i) => { c.shadowBlur = 14; c.fillText(l, 64, 70 + i * 126, 116); }); });
  dull(0x0c0e18, box(0.42, 2.36, 0.08, 0.03), -0.74, 2.14, -3.4); const neon = picture(k, name, 0.33, 2.31, -0.74, 2.14, -3.34, 1, true).material as THREE.MeshBasicMaterial; neon.color.set(0x5ad0ff).multiplyScalar(2.4);
  const dog = canvas(256, 256, (c) => { c.lineCap = c.lineJoin = 'round'; c.shadowBlur = 12; const tube = (ink: string, wide: number, path: () => void) => { c.strokeStyle = c.shadowColor = ink; c.lineWidth = wide; c.beginPath(); path(); c.stroke(); }; tube('#ffb040', 11, () => c.roundRect(28, 128, 200, 62, 31)); tube('#ff4a5a', 11, () => c.roundRect(14, 92, 228, 52, 26)); tube('#ffe45a', 9, () => { c.moveTo(44, 116); for (let i = 0; i < 6; i++) c.quadraticCurveTo(58 + i * 28, i % 2 ? 136 : 98, 72 + i * 28, 116); }); });
  const sausage = picture(k, dog, 0.86, 0.86, 0.72, 2.62, -3.3, 2.2, true).material as THREE.MeshBasicMaterial; move((t) => { sausage.opacity = Math.sin(t * 2.1) > -0.86 ? 1 : 0.25; });
  // The booth they stand in, open towards you.
  for (const [x, z, w] of [[0.5, -0.52, 0.075], [0.53, 0.45, 0.085]] as const) for (const s of [-1, 1]) shiny(RED, box(w, 2.7, w, 0.014), s * x, 1.3, z);
  for (const y of [0.86, 1.2, 1.54, 1.88]) { shiny(RED, box(0.95, 0.024, 0.03), 0, y, -0.52); for (const s of [-1, 1]) shiny(RED, box(0.03, 0.024, 0.95), s * 0.51, y, -0.04); } for (const x of [-0.17, 0.17]) shiny(RED, box(0.022, 1.3, 0.03), x, 1.5, -0.52); for (const s of [-1, 1]) for (const z of [-0.2, 0.13]) shiny(RED, box(0.03, 1.3, 0.022), s * 0.51, 1.5, z);
  shiny(RED, box(1.04, 0.32, 0.1, 0.02), 0, 2.26, -0.52); for (const s of [-1, 1]) shiny(RED, box(0.09, 0.32, 1, 0.02), s * 0.52, 2.26, -0.04); picture(k, canvas(768, 176, (c, w, h) => { c.fillStyle = '#fff2cc'; c.fillRect(0, 0, w, h); c.drawImage(lettering('LONG DISTANCE', w, h, '#b4241a', null), 0, 0); }), 0.86, 0.197, 0, 2.23, -0.464, 1.35);
  const wet = new THREE.MeshBasicMaterial({ map: texture(drops(rnd), true, 1, 1.4), transparent: true, depthWrite: false, opacity: 0.8 }); add(new THREE.PlaneGeometry(0.96, 1.4), wet, 0, 1.4, -0.535).castShadow = false; for (const s of [-1, 1]) add(new THREE.PlaneGeometry(0.94, 1.4), wet, s * 0.525, 1.4, -0.04, 0, (-s * Math.PI) / 2).castShadow = false; move((t) => { wet.map!.offset.y = t * 0.05; });
  // The telephone on its wall, with nothing on the hook.
  metal(0x9aa2ac, box(0.2, 0.32, 0.09, 0.02), 0.345, 1.55, -0.46); shiny(0x16181e, box(0.16, 0.09, 0.02, 0.006), 0.345, 1.65, -0.41); for (let i = 0; i < 12; i++) shiny(0xf2f4f6, box(0.026, 0.02, 0.012, 0.004), 0.311 + (i % 3) * 0.034, 1.565 - Math.floor(i / 3) * 0.029, -0.412); for (const s of [-1, 1]) metal(0xe4e8ee, rod(0.007, 0.007, 0.05, 8), 0.222, 1.62 + s * 0.05, -0.4, Math.PI / 2);
  // More booths, down the promenade.
  const warm = canvas(128, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fff2c4'); g.addColorStop(0.5, '#e8a860'); g.addColorStop(1, '#5a3226'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#a8241a'; for (const x of [0, 41, 82, 122]) c.fillRect(x, 0, 6, h); for (let y = 0; y < h; y += 42) c.fillRect(0, y, w, 5); }), panes = new THREE.MeshBasicMaterial({ map: texture(warm, true) });
  for (const [x, z] of [[-1.5, -2.5], [1.02, -2.1], [0.72, -4.2], [-0.4, -6]] as const) { for (const [dx, dz, ry] of [[0, 0.41, 0], [-Math.sign(x) * 0.41, 0, (-Math.sign(x) * Math.PI) / 2]] as const) add(new THREE.PlaneGeometry(0.78, 1.75), panes, x + dx, 1.05, z + dz, 0, ry).castShadow = false; shiny(RED, box(0.9, 0.34, 0.9, 0.05), x, 2.08, z); shiny(RED, box(0.7, 0.1, 0.7, 0.04), x, 2.28, z); for (const a of [-1, 1]) for (const b of [-1, 1]) shiny(RED, box(0.08, 1.95, 0.08), x + a * 0.4, 0.98, z + b * 0.4); }
  halos(k, [[1.02, 1.7, -1.6], [0.72, 1.7, -3.7]], 1.5, 0xffb060, 0.4); rain(k, 420, -0.75, -5.5, 0.05); orbs(12, [0xff5a7a, 0x5ab4ff, 0xffb060], -3.9, 7, 1.8, 0.4, 1.3);
  // Your end of the line, still swinging.
  const yours = group(k, 0.24, 2.4, 1.02, ...receiver(shiny, 0x35c4b8), shiny(0x35c4b8, coil([0, 0.94, 0], [0.005, 0.1, 0], 0, 26, 0.011))); for (const o of yours.children.slice(0, 3)) { o.position.y -= 0; } yours.children.forEach((o) => { o.position.y -= 0.98; }); move((t) => { yours.rotation.set(Math.sin(t * 1.1) * 0.02, Math.sin(t * 0.7) * 0.5 + 0.4, Math.sin(t * 1.5) * 0.028); });
  const key = spot(0xb8d8ff, 230, [-1.9, 4.3, -2.7], [0.05, 1.3, 0.1], 0.42, 0.6, true); key.map = stencil((c) => { c.shadowBlur = 2; for (const x of [50, 122, 194]) c.fillRect(x, 0, 9, 256); for (let y = 24; y < 256; y += 58) c.fillRect(0, y, 256, 8); });
  spot(0xff4a70, 80, [2.4, 2.6, -2], [0, 1.5, 0], 0.5); spot(0x4ab8ff, 60, [-2.4, 2, -1], [0, 1.5, 0], 0.5); point(0xffe0a8, 3.4, 0, 2.12, 0.18, 3.6);
  return { env: 0.26, bounce: 0x9088a0, look: { left: 0x4ab8ff, right: 0xff5a78, air: 0.08, beam: 0xb8d8ff }, tilt: 0 };
};

/** The promenade in January. */
const winter: Room = (k) => {
  const { add, spot, point, floor, scene, move, rnd } = k, { dull, shiny, metal, leaf } = paints(k);
  floor(std({ map: texture(wood('#4c4a48', '#8a8882', 5), true, 5, 5), roughness: 0.4 }));
  far(k, (c) => {
    wash(c, 5.6, SEA, [0, '#5c6a78'], [0.5, '#8a98a2'], [0.85, '#b4bcbc'], [1, '#c8ccc6']); for (let i = 0; i < 15; i++) cloud(c, rnd, (rnd() - 0.5) * 8, 2.7 + rnd() * 2.6, 1.8 + rnd() * 1.6, '86,98,112', '182,192,196');
    wash(c, SEA, 0.6, [0, '#a4b0b0'], [0.06, '#74898e'], [0.4, '#4c666e'], [1, '#2e464e']); strokes(c, rnd, 420, '224,234,234');
    // The old pier, dark, with its wheel standing still.
    c.strokeStyle = c.fillStyle = '#6a7880'; c.fillRect(0.95, SEA + 0.06, 3.05, 0.05); c.lineWidth = 0.022; for (let x = 1; x < 4; x += 0.16) { c.beginPath(); c.moveTo(x, SEA + 0.08); c.lineTo(x, SEA - 0.12); c.stroke(); } c.lineWidth = 0.02; c.beginPath(); c.arc(1.42, SEA + 0.62, 0.42, 0, 7); c.stroke(); c.lineWidth = 0.01; for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; c.beginPath(); c.moveTo(1.42, SEA + 0.62); c.lineTo(1.42 + Math.cos(a) * 0.42, SEA + 0.62 + Math.sin(a) * 0.42); c.stroke(); c.fillRect(1.4 + Math.cos(a) * 0.42, SEA + 0.56 + Math.sin(a) * 0.42, 0.045, 0.05); } c.lineWidth = 0.025; c.beginPath(); c.moveTo(1.22, SEA + 0.1); c.lineTo(1.42, SEA + 0.62); c.lineTo(1.62, SEA + 0.1); c.stroke(); haze(c, 1.2, SEA + 0.15, 2.6, 0.5, '196,204,204', 0.55);
  });
  // The kiosk, shut.
  const TEAL = 0x5f9a98; dull(TEAL, box(2.6, 3, 0.9), -1.86, 1.2, -2.25); for (let i = 0; i < 24; i++) metal(0xa8b4b8, rod(0.032, 0.032, 2.1, 8), -1.62, 0.95 + i * 0.056, -1.79, 0, 0, Math.PI / 2); dull(0xe8e2d2, box(2.3, 0.07, 0.1), -1.72, 2.32, -1.78); for (const x of [-0.6, -2.7]) dull(0xe8e2d2, box(0.08, 1.6, 0.1), x, 1.55, -1.78);
  for (let i = 0; i < 14; i++) leaf(i % 2 ? 0xe8e2d2 : 0xc4584a, mergeGeometries([new THREE.PlaneGeometry(0.17, 0.36).rotateX(-0.9).translate(0, 0.02, -0.04), new THREE.CircleGeometry(0.085, 12, Math.PI, Math.PI).translate(0, -0.09, 0.1)])!, -0.6 - i * 0.17, 2.52, -1.6);
  const note = group(k, -0.66, 2.08, -1.7, add(new THREE.BoxGeometry(0.36, 0.42, 0.02), std({ map: texture(canvas(256, 300, (c, w, h) => { c.fillStyle = '#f4ecd8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c4584a'; c.lineWidth = 12; c.strokeRect(12, 12, w - 24, h - 24); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#2a3e4c'; for (const [text, y, size] of [['BACK', 78, 74], ['IN', 150, 58], ['MAY', 222, 84]] as const) { c.font = `400 ${size}px ${FACE.display}`; c.fillText(text, w / 2, y); } }), true), roughness: 0.8 }), 0, -0.25, 0), dull(0x3a3e42, rope([[-0.12, -0.05, 0], [0, 0, 0], [0.12, -0.05, 0]], 0.004), 0, 0, 0)); move((t) => { note.rotation.z = Math.sin(t * 1.3) * 0.06 + Math.sin(t * 2.9) * 0.02; });
  // The sea wall, the spray behind it, and a ball nobody came back for.
  dull(0xb8b4a8, box(16, 0.7, 0.36, 0.03), 0, 1.08, -2.85); dull(0xd0ccc0, box(16, 0.08, 0.46, 0.03), 0, 1.46, -2.85); for (const x of [0.2, 1.5, 2.8]) { metal(0x8a949a, rod(0.022, 0.022, 0.5), x, 1.75, -2.98); } metal(0x8a949a, rod(0.02, 0.02, 9, 10), 4.4, 1.98, -2.98, 0, 0, Math.PI / 2);
  const R = 0.17, stripes = new THREE.SphereGeometry(R, 24, 16).toNonIndexed(), at = stripes.attributes['position']!, tint = new Float32Array(at.count * 3), hues = [0xe8402c, 0xfff4e0, 0xf4c02c, 0xfff4e0, 0x2f8ac0, 0xfff4e0].map((h) => new THREE.Color(h)); for (let i = 0; i < at.count; i += 3) { const x = at.getX(i) + at.getX(i + 1) + at.getX(i + 2), z = at.getZ(i) + at.getZ(i + 1) + at.getZ(i + 2); for (let j = 0; j < 3; j++) hues[Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 6) % 6]!.toArray(tint, (i + j) * 3); } stripes.setAttribute('color', new THREE.BufferAttribute(tint, 3)); stripes.deleteAttribute('uv');
  const beachBall = group(k, 0, 1.5 + R, -2.82, add(stripes, std({ vertexColors: true, roughness: 0.34 }), 0, 0, 0, 1.1, 0, 0)); move((t) => { const x = 0.62 + Math.sin(t * 0.3) * 0.5 + Math.sin(t * 0.83) * 0.12; beachBall.position.x = x; beachBall.rotation.z = -x / R; });
  const mist = texture(puff(), true), spray = Array.from({ length: 9 }, (_, i) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: mist, color: 0xe8f0f2, transparent: true, depthWrite: false })); scene.add(o); return { o, x: (i - 4) * 0.62 + rnd() * 0.3, p: rnd() }; }); move((t) => { for (const { o, x, p } of spray) { const u = (p + t * 0.19) % 1; o.position.set(x + u * 0.5, 1.35 + Math.sin(u * Math.PI) * 0.75, -3.15); o.scale.setScalar(0.5 + u * 1.3); o.material.opacity = Math.sin(u * Math.PI) ** 2 * 0.75; } });
  const flecks: number[] = []; for (let i = 0; i < 260; i++) flecks.push((rnd() - 0.5) * 6, rnd() * 3.4, 1.2 - rnd() * 5); const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute([...flecks, ...flecks.map((v, i) => (i % 3 ? v : v - 6))], 3)); const blown = new THREE.Points(fg, new THREE.PointsMaterial({ map: texture(glow(), true), color: 0xf0f6f8, size: 0.034, transparent: true, opacity: 0.8, depthWrite: false })); scene.add(blown); move((t) => { blown.position.set((t * 0.55) % 6, Math.sin(t * 0.7) * 0.05, 0); });
  // Chairs, stacked for the season.
  for (let i = 0; i < 8; i++) { const y = 0.52 + i * 0.105, z = -1.05 - i * 0.02, x = 0.64 + (rnd() - 0.5) * 0.02, white = new THREE.Color(0xf4f2ea).multiplyScalar(0.8 + rnd() * 0.16); shiny(white, box(0.4, 0.035, 0.38, 0.015), x, y, z); for (const s of [-1, 1]) shiny(white, rod(0.016, 0.016, 0.5, 8), x + s * 0.18, y + 0.24, z - 0.19, -0.14); for (const h of [0.2, 0.33, 0.46]) shiny(white, box(0.36, 0.06, 0.02, 0.008), x, y + h, z - 0.18 - h * 0.14, -0.14); if (i < 1) for (const a of [-1, 1]) for (const b of [-1, 1]) shiny(white, rod(0.016, 0.016, 0.5, 8), x + a * 0.17, y - 0.25, z + b * 0.16); }
  // The one lamp still on. It is what lights the scene, so every shadow sways with it.
  metal(0x2a3238, lathe([[0.09, 0], [0.05, 0.16], [0.034, 0.3], [0.03, 2.5], [0, 2.52]]), 1.02, 0, -1.35); metal(0x2a3238, rope([[1.02, 2.42, -1.35], [1, 2.66, -1.33], [0.8, 2.76, -1.24], [0.6, 2.66, -1.16]], 0.018), 0, 0, 0);
  const bulb = add(ball(0.05), lamp(0xffc070, 7), 0, -0.29, 0); bulb.castShadow = false; const swing = group(k, 0.6, 2.66, -1.16, bulb, metal(0x2a3238, rod(0.005, 0.005, 0.16, 6), 0, -0.08, 0), metal(0x2a3238, lathe([[0.02, 0], [0.05, -0.04], [0.13, -0.12], [0.135, -0.13]].reverse() as [number, number][], 22), 0, -0.14, 0), halo(0, -0.3, 0.06, 1.15, 0xffb060, 0.8));
  const key = spot(0xffc888, 200, [0.6, 2.42, -1.16], [0.1, 1.2, 0.4], 0.95, 0.8, true); key.map = stencil((c) => { c.shadowBlur = 8; c.fillRect(0, 122, 256, 10); c.fillRect(122, 0, 10, 256); }); const glowing = point(0xffb868, 3, 0.6, 2.32, -1, 5); move((t) => { const a = Math.sin(t * 1.15) * 0.2 + Math.sin(t * 2.7) * 0.05; swing.rotation.z = a; for (const l of [key, glowing]) l.position.x = 0.6 + Math.sin(a) * 0.3; key.target.position.x = 0.1 + a * 1.6; });
  spot(0xb4d0e8, 90, [-2.6, 3, -2.2], [0, 1.5, 0], 0.55); spot(0xc8dcec, 60, [2.6, 3, 1.6], [0, 1.4, -1.6], 0.7);
  return { env: 0.34, bounce: 0xa8a8a4, look: { left: 0xb8dcf4, right: 0xffc078, air: 0.1, beam: 0xffd098 }, tilt: 0 };
};

/** Number six on the pier, before anybody opened it. Nobody has been in since that January. */
const shopsix: Room = (k) => {
  const { add, spot, point, floor, scene, move, rnd } = k, { dull, shiny, metal, leaf } = paints(k);
  const old = std({ map: texture(wood('#2e2018', '#7a5a3c', 7), true, 2, 1), roughness: 0.88 }); floor(std({ map: texture(wood('#2c2018', '#7a5c40', 9), true, 5, 5), roughness: 0.75 }));
  far(k, (c) => {
    wash(c, 5.6, SEA, [0, '#e0a868'], [0.5, '#f8d89a'], [1, '#fff2cc']); haze(c, 1.7, 3, 2.4, 1.8, '255,248,220', 0.9); wash(c, SEA, 0.6, [0, '#fbe6b4'], [0.2, '#c8b890'], [1, '#7a9490']); strokes(c, rnd, 200, '255,250,230');
    const x0 = 1.36, y0 = 3.05, r = 0.86; c.strokeStyle = c.fillStyle = '#5a4a52'; c.lineWidth = 0.05; for (const q of [r, r * 0.86]) { c.beginPath(); c.arc(x0, y0, q, 0, 7); c.stroke(); } c.lineWidth = 0.022; for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8 + 0.1; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + Math.cos(a) * r, y0 + Math.sin(a) * r); c.stroke(); } c.lineWidth = 0.075; c.beginPath(); c.moveTo(x0 - 0.42, 0.6); c.lineTo(x0, y0); c.lineTo(x0 + 0.42, 0.6); c.stroke(); c.beginPath(); c.arc(x0, y0, 0.11, 0, 7); c.fill();
    for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8 + 0.1, x = x0 + Math.cos(a) * r, y = y0 + Math.sin(a) * r - 0.13; c.beginPath(); c.arc(x, y, 0.075, Math.PI, 0); c.lineTo(x + 0.075, y); c.fill(); c.beginPath(); c.arc(x, y - 0.0, 0.085, 0.1, Math.PI - 0.1, true); c.fill(); c.fillRect(x - 0.008, y, 0.016, 0.13); }
  });
  // A wall of old boards. Some have gone, and that is where the light comes in.
  const gap = std({ color: 0x1a120c, roughness: 1 }); for (let i = -14; i < 0; i++) { const w = 0.205 - rnd() * 0.014; add(box(w, 3.4, 0.05, 0.008), old, i * 0.21 + 0.42, 1.5, -2.4 + rnd() * 0.02, 0, 0, (rnd() - 0.5) * 0.012); }
  for (const [x, y, h, rz] of [[0.42, 0.72, 1.7, 0.02], [0.63, 0.55, 1.6, -0.03], [0.84, 0.66, 1.62, 0.03], [1.05, 0.5, 1.6, 0], [1.26, 0.7, 1.7, -0.02], [0.44, 3.05, 0.7, 0.02], [0.65, 3.2, 0.8, 0.05], [0.86, 3.1, 0.72, -0.04], [1.07, 3.2, 0.9, 0.03]] as const) add(box(0.2, h, 0.05, 0.008), old, x, y, -2.4, 0, 0, rz); for (let i = 0; i < 12; i++) add(box(0.205, 3.4, 0.05, 0.008), old, 1.5 + i * 0.21, 1.5, -2.4, 0, 0, (rnd() - 0.5) * 0.012);
  add(box(1.5, 0.13, 0.05, 0.01), old, 0.86, 2.5, -2.33, 0, 0, 0.21); add(box(1.2, 0.12, 0.05, 0.01), old, 0.92, 1.72, -2.33, 0, 0, -0.13); void gap;
  // The menu, with the letters that are left.
  dull(0x3a2a20, box(0.72, 1.02, 0.06, 0.012), -0.62, 2.12, -2.32); add(new THREE.PlaneGeometry(0.64, 0.94), std({ map: texture(canvas(384, 564, (c, w, h) => { c.fillStyle = '#2c4a48'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,.2)'; for (let y = 0; y < h; y += 14) c.fillRect(0, y, w, 3); c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = '#f0b848'; c.font = `400 58px ${FACE.display}`; c.fillText('NUMBER 6', w / 2, 54); c.fillStyle = '#f6ead0'; c.font = `400 44px ${FACE.display}`; for (const [text, y, a] of [['SHOP SIX', 116, 1], ['H T DOG  1.25', 206, 0.92], ['BIG DOG  2 00', 268, 0.86], ['SODA      .50', 330, 0.9], ['OPEN', 420, 1], ['ALL WINT R', 482, 0.95]] as const) { c.globalAlpha = a; c.fillText(text, w / 2, y, w - 36); } c.globalAlpha = 1; for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(222,204,170,${rnd() * 0.16})`; c.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 4, 1 + rnd() * 3); } }), true), roughness: 0.9 }), -0.62, 2.12, -2.285).castShadow = false;
  // What he left behind, under sheets.
  const linen = std({ color: 0xe6dcc8, roughness: 0.95, ...DOUBLE }), tarp = std({ color: 0x5c6a5c, roughness: 0.7, ...DOUBLE }); add(drape(1.62, 0.3, 0.26, 9, 0.3, 4), linen, 0.72, 0, -1.5); add(drape(1.4, 0.34, 0.3, 8, 0.26, 1), linen, -0.86, 0, -1.35); add(drape(1.26, 0.52, 0.34, 11, 0.12, 5), tarp, 0.5, 0, 0.42); dull(0xc8ac6c, ring(0.5, 0.012), 0.5, 1.02, 0.42, Math.PI / 2).scale.set(1.1, 0.75, 1); metal(0x4a4440, rod(0.05, 0.05, 0.5), 0.78, 1.42, 0.3); metal(0x4a4440, new THREE.ConeGeometry(0.09, 0.07, 16), 0.78, 1.7, 0.3);
  metal(0x5a4a38, rod(0.006, 0.006, 0.7, 6), -0.16, 2.95, -1.5); leaf(0x7a5a34, lathe([[0.03, 0.12], [0.06, 0.1], [0.19, 0]], 20), -0.16, 2.5, -1.5, 0, 0, 0.12); shiny(0xd8c8a0, ball(0.04), -0.16, 2.5, -1.5); for (const [x, y, z, s] of [[-0.02, 2.62, -2.3, 0.3], [-0.95, 2.72, -2.2, 0.4]] as const) for (let i = 0; i < 5; i++) dull(0x8a8074, rod(0.0012, 0.0012, s * 1.3, 3), x + i * 0.02, y, z, 0, 0, -0.9 + i * 0.4);
  // Shafts of light. These are painted, so phones that skip the real ones still have them.
  const shaft = new THREE.MeshBasicMaterial({ map: texture(canvas(64, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,226,160,.9)'); g.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'destination-in'; const e = c.createLinearGradient(0, 0, w, 0); e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(0.5, '#000'); e.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = e; c.fillRect(0, 0, w, h); }), true), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5, ...DOUBLE });
  for (const [x, w, a] of [[0.62, 0.34, 0.86], [0.36, 0.2, 0.92], [0.95, 0.26, 0.8]] as const) add(new THREE.PlaneGeometry(w, 2.6), shaft, x - 0.86, 1.62, -1.75 + x * 0.3, 0, 0, -a).castShadow = false; move((t) => { shaft.opacity = 0.42 + Math.sin(t * 0.4) * 0.08; });
  const dust: number[] = []; for (let i = 0; i < 220; i++) dust.push((rnd() - 0.5) * 3.4, 0.8 + rnd() * 2.2, 0.8 - rnd() * 3); const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dust, 3)); const floating = new THREE.Points(dg, new THREE.PointsMaterial({ map: texture(glow(), true), color: 0xffe2a8, size: 0.03, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(floating); move((t) => { floating.position.set(Math.sin(t * 0.11) * 0.2, Math.sin(t * 0.17) * 0.12, 0); floating.rotation.y = Math.sin(t * 0.05) * 0.1; });
  const key = spot(0xffc878, 260, [2.5, 4.3, -4.2], [-0.1, 1.2, 0.1], 0.36, 0.35, true); key.map = stencil((c) => { c.shadowBlur = 3; c.fillRect(0, 0, 256, 256); c.shadowBlur = 0; c.fillStyle = '#fff'; for (const [x, w, y, h] of [[18, 9, 20, 220], [52, 26, 40, 190], [92, 7, 0, 256], [116, 40, 34, 200], [170, 12, 60, 190], [196, 30, 20, 160], [238, 8, 0, 256]] as const) c.fillRect(x, y, w, h); });
  spot(0xffb060, 80, [2.2, 2.4, -2], [0, 1.5, 0], 0.5); spot(0xffdca0, 60, [-2.2, 3, 0.8], [-0.4, 1.8, -2.2], 0.6); point(0xffc070, 1.6, 0.8, 2, -1.7, 4);
  return { env: 0.3, bounce: 0xa08c68, look: { left: 0xffe8b8, right: 0xffb458, air: 0.12, beam: 0xffcc80 }, tilt: 0 };
};

export const SEASIDE: Record<SeasideId, Room> = { boardbar, terrace, ferry, callbox, winter, shopsix };
