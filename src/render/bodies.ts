import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// The shapes of everything small that moves through the streets: people and cars. Each is built once and drawn many times.

type P3 = readonly [x: number, y: number, z: number];
/** A soft tube through a row of rounded outlines. `across` says how wide each one is, `from` and `to` how far it reaches on the other axis, and `at` where it sits. */
interface Ring { at: number; across: number; from: number; to: number }
function loft(rings: readonly Ring[], n: number, square: number, up: boolean): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [], bend = (v: number): number => Math.sign(v) * Math.abs(v) ** (2 / square), all = [{ ...rings[0]!, across: 0, from: (rings[0]!.from + rings[0]!.to) / 2, to: (rings[0]!.from + rings[0]!.to) / 2 }, ...rings, { ...rings.at(-1)!, across: 0, from: (rings.at(-1)!.from + rings.at(-1)!.to) / 2, to: (rings.at(-1)!.from + rings.at(-1)!.to) / 2 }];
  all.forEach((r, k) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, x = bend(Math.cos(a)) * r.across, o = (r.from + r.to) / 2 + (bend(Math.sin(a)) * (r.to - r.from)) / 2; pos.push(x, up ? r.at : o, up ? o : r.at); if (k) { const p = (k - 1) * n + i, q = (k - 1) * n + ((i + 1) % n); idx.push(...(up ? [p, p + n, q, q, p + n, q + n] : [p, q, p + n, q, q + n, p + n])); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** A round bar from one point to another. */
export function strut(a: P3, b: P3, r0: number, r1: number, n: number): THREE.BufferGeometry {
  const from = new THREE.Vector3(...a), way = new THREE.Vector3(...b).sub(from), g = new THREE.CylinderGeometry(r1, r0, way.length(), n, 1, true);
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize())).translate(from.x + way.x / 2, from.y + way.y / 2, from.z + way.z / 2);
}
export const ball = (r: number, [x, y, z]: P3, w = 8, h = 6, s: P3 = [1, 1, 1]): THREE.BufferGeometry => new THREE.SphereGeometry(r, w, h).scale(...s).translate(x, y, z);
export const block = (w: number, h: number, d: number, [x, y, z]: P3): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
export const turned = (profile: [number, number][], n: number): THREE.BufferGeometry => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), n);
/** Colors a shape corner by corner. */
export function tinted(g: THREE.BufferGeometry, paint: (p: THREE.Vector3, c: THREE.Color) => void): THREE.BufferGeometry {
  const flat = g.index ? g.toNonIndexed() : g, at = flat.attributes['position'] as THREE.BufferAttribute, out = new Float32Array(at.count * 3), p = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < at.count; i++) { c.setHex(0xffffff); paint(p.fromBufferAttribute(at, i), c); c.toArray(out, i * 3); }
  flat.deleteAttribute('uv'); flat.setAttribute('color', new THREE.BufferAttribute(out, 3)); return flat;
}
export const dye = (g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry => tinted(g, (_, c) => c.setHex(hex));

/** A small rounded sedan, three and a half meters of optimism. `trim` has its own colors, `paint` gets one from its owner. */
export function carShapes(): Record<'paint' | 'glass' | 'trim' | 'heads' | 'tails' | 'sign', THREE.BufferGeometry> {
  const sides = [-1, 1], shell = loft([[-1.9, 0.72, 0.56, 0.86], [-1.86, 0.84, 0.44, 0.98], [-1.7, 0.92, 0.36, 1.07], [-1, 0.96, 0.32, 1.12], [0, 0.97, 0.31, 1.1], [0.85, 0.96, 0.32, 1.07], [1.4, 0.93, 0.34, 1.0], [1.72, 0.88, 0.38, 0.92], [1.88, 0.78, 0.48, 0.8]].map(([at, across, from, to]) => ({ at: at!, across: across!, from: from!, to: to! })), 16, 4.6, false);
  const pane = loft([[1.02, 0.84, -1.52, 1.0], [1.34, 0.79, -1.36, 0.68], [1.66, 0.69, -1.14, 0.3]].map(([at, across, from, to]) => ({ at: at!, across: across!, from: from!, to: to! })), 14, 4.4, true), lid = loft([[1.63, 0.7, -1.17, 0.34], [1.7, 0.7, -1.15, 0.32], [1.77, 0.62, -1.04, 0.2], [1.8, 0.42, -0.8, -0.04]].map(([at, across, from, to]) => ({ at: at!, across: across!, from: from!, to: to! })), 14, 4.4, true);
  const posts = sides.flatMap((s) => [strut([s * 0.72, 1.03, 0.84], [s * 0.59, 1.67, 0.17], 0.05, 0.045, 5), strut([s * 0.83, 1.06, -0.36], [s * 0.69, 1.67, -0.42], 0.045, 0.04, 5), strut([s * 0.72, 1.05, -1.38], [s * 0.6, 1.67, -1.0], 0.085, 0.07, 5), ball(0.1, [s * 1.0, 1.14, 0.6], 6, 4, [1, 0.75, 0.6])]);
  const paint = mergeGeometries([shell, lid, ...posts].map((g) => tinted(g, (p, c) => c.setScalar(0.42 + 0.58 * THREE.MathUtils.smoothstep(p.y, 0.3, 0.72)))))!;
  // Everything on a wheel is one turned shape, so the hub, the rim and the tire are only different colors.
  const wheel = (s: number, z: number): THREE.BufferGeometry => tinted(turned([[0.001, 0.1], [0.23, 0.05], [0.29, 0.1], [0.3, 0.1], [0.4, 0.06], [0.42, -0.14]], 12).rotateZ(-Math.PI / 2 * s).translate(s * 0.93, 0.42, z), (p, c) => { const r = Math.hypot(p.y - 0.42, p.z - z); c.setHex(r > 0.295 ? 0x17181d : r > 0.25 ? 0xdce2e8 : r > 0.1 ? 0x59606a : 0xf0f3f6); });
  const trim = mergeGeometries([
    ...sides.flatMap((s) => [-1.14, 1.14].flatMap((z) => [wheel(s, z), dye(new THREE.CircleGeometry(0.5, 14, 0, Math.PI).rotateY((s * Math.PI) / 2).translate(s * 0.976, 0.42, z), 0x0e0f13)])),
    ...sides.flatMap((s) => [dye(block(0.02, 0.6, 0.016, [s * 0.972, 0.76, -0.36]), 0x1c2028), dye(block(0.02, 0.6, 0.016, [s * 0.968, 0.76, 0.62]), 0x1c2028), dye(block(0.02, 0.6, 0.016, [s * 0.962, 0.76, -1.28]), 0x1c2028), dye(block(0.03, 0.035, 0.18, [s * 0.985, 0.94, 0.36]), 0xe4e8ec), dye(block(0.03, 0.035, 0.18, [s * 0.985, 0.94, -0.62]), 0xe4e8ec), dye(block(0.03, 0.07, 1.6, [s * 0.975, 0.4, 0]), 0x24272f)]),
    ...[[1.86, 0.5], [-1.89, 0.52]].map(([z, y]) => dye(new THREE.CapsuleGeometry(0.085, 1.36, 1, 6).rotateZ(Math.PI / 2).translate(0, y!, z!), 0xc4cad2)),
    dye(block(0.74, 0.15, 0.06, [0, 0.7, 1.87]), 0x15171d), dye(block(0.7, 0.02, 0.08, [0, 0.72, 1.87]), 0xdfe4ea), dye(block(0.42, 0.12, 0.03, [0, 0.52, 1.95]), 0xf4efe2), dye(block(0.42, 0.13, 0.03, [0, 0.74, -1.91]), 0xf4efe2),
    ...sides.map((s) => dye(turned([[0.19, 0], [0.18, 0.05], [0.14, 0.05]], 8).rotateX(Math.PI / 2).translate(s * 0.6, 0.76, 1.79), 0xdfe4ea)),
  ])!;
  const lights = (x: number, y: number, z: number, s: P3): THREE.BufferGeometry => mergeGeometries(sides.map((k) => ball(0.15, [k * x, y, z], 8, 5, s)))!;
  return { paint, glass: pane, trim, heads: lights(0.6, 0.76, 1.8, [1, 1, 0.5]), tails: lights(0.62, 0.8, -1.84, [1.1, 0.6, 0.42]), sign: block(0.75, 0.26, 0.34, [0, 1.94, -0.4]) };
}

/**
 * What a part of a body is dyed with: nothing, or one of the four colors everybody gets for themselves.
 * From `Snack` on they are things to hold, and fold away while nobody holds them (see `Hold` in life.ts). A `Wing` flaps.
 */
const enum Slot { Own, Coat, Legs, Skin, Hair, Snack, Cup, Umbrella, Lead, Wing }
/** There are eight kinds of people. Each part says which of them have it. */
const ALL = 255, SHORT = 1 + 128, BOB = 2, BUN = 4, CAP = 8, BEANIE = 16, LONG = 32, HAT = 64, PACK = 128, SKIRTS = BOB + LONG, BAGS = BUN + LONG;
export const KINDS = 8, DOG = 8, CAT = 9, BIRD = 10;
type Paint = number | ((p: THREE.Vector3, c: THREE.Color) => void);
/** Collects the parts of one body. `gait` holds how far each corner swings with the walk and around what height, and `slot` which color it takes. */
function kit(): { add(g: THREE.BufferGeometry, slot: Slot, paint?: Paint, swing?: number, pivot?: number): void; done(): THREE.BufferGeometry } {
  const gs: THREE.BufferGeometry[] = [];
  return {
    add(g, slot, paint = 0xffffff, swing = 0, pivot = 0) {
      const o = typeof paint === 'number' ? dye(g, paint) : tinted(g, paint), n = o.attributes['position']!.count, gait = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) gait.set([swing, pivot], i * 2);
      o.setAttribute('gait', new THREE.BufferAttribute(gait, 2)); o.setAttribute('slot', new THREE.BufferAttribute(new Float32Array(n).fill(slot), 1)); gs.push(o);
    }, done: () => mergeGeometries(gs)!,
  };
}
/**
 * A little person with a big head. From far away nobody needs buttons, so only somebody `near` has them.
 */
export function personShape(kind: number, near: boolean): THREE.BufferGeometry {
  const all = kit(), round = (n: number): number => (near ? n : Math.max(4, Math.round(n * 0.5))), HIP = 0.68, SHOULDER = 1.2;
  const add = (g: THREE.BufferGeometry, slot: Slot, paint: Paint = 0xffffff, who = ALL, swing = 0, pivot = 0): void => { if ((who >> kind) & 1) all.add(g, slot, paint, swing, pivot); };
  const fade = (lo: number, hi: number, dark: number) => (p: THREE.Vector3, c: THREE.Color): void => { c.setScalar(dark + (1 - dark) * THREE.MathUtils.smoothstep(p.y, lo, hi)); };
  // On the head: a point of the face, and a flat patch lying on it.
  const HEAD: P3 = [0, 1.69, 0], face = (x: number, y: number, off = 0): THREE.Vector3 => new THREE.Vector3(x, y, Math.sqrt(Math.max(0, 1 - (x / 0.262) ** 2 - ((y - 1.69) / 0.272) ** 2)) * 0.262 + off);
  const patch = (x: number, y: number, r: number, tall: number, off: number, n = round(8)): THREE.BufferGeometry => { const p = face(x, y, off), away = p.clone().sub(new THREE.Vector3(0, 1.69, -0.12)).normalize(); return new THREE.CircleGeometry(r, n).scale(1, tall, 1).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), away)).translate(p.x, p.y, p.z); };
  for (const s of [-1, 1]) {
    add(turned([[0.06, 0.09], [0.085, 0.38], [0.115, 0.6], [0.1, 0.72]], round(7)).translate(s * 0.115, 0, 0), Slot.Legs, fade(0.05, 0.6, 0.72), ALL, s, HIP);
    add(ball(0.115, [s * 0.118, 0.075, 0.055], round(8), round(5), [0.85, 0.62, 1.5]), Slot.Own, (p, c) => c.setHex(p.y < 0.045 ? 0xe9e2d4 : 0x3a2a24), ALL, s, HIP);
    add(strut([s * 0.225, 1.2, 0], [s * 0.315, 0.95, -0.03], 0.082, 0.07, round(6)), Slot.Coat, fade(0.9, 1.15, 0.78), ALL, -s * 0.8, SHOULDER); add(ball(0.084, [s * 0.225, 1.2, 0], round(6), round(5)), Slot.Coat, 0xffffff, ALL, -s * 0.8, SHOULDER);
    add(strut([s * 0.315, 0.96, -0.03], [s * 0.31, 0.755, 0.078], 0.07, 0.064, round(6)), Slot.Coat, (p, c) => c.setScalar(p.y < 0.85 ? 0.62 : 0.88), ALL, -s * 0.8, SHOULDER);
    add(ball(0.072, [s * 0.31, 0.71, 0.1], round(6), round(5), [0.8, 1.15, 0.9]), Slot.Skin, 0xffffff, ALL, -s * 0.8, SHOULDER);
    add(ball(0.06, [s * 0.262, 1.66, 0], round(6), 4, [0.5, 1, 0.8]), Slot.Skin, 0xf0c8bc);
    add(patch(s * 0.098, 1.705, 0.058, 1.2, 0.006), Slot.Own, 0xfffdf8); add(patch(s * 0.093, 1.7, 0.036, 1.25, 0.011), Slot.Own, 0x1c1218); if (near) add(patch(s * 0.093 + 0.014, 1.718, 0.012, 1, 0.015, 5), Slot.Own, 0xffffff);
    if (near) add(strut([s * 0.05, 1.79, face(0.05, 1.79).z + 0.004], [s * 0.15, 1.785, face(0.15, 1.785).z + 0.004], 0.013, 0.01, 4), Slot.Hair, 0xc0c0c0);
  }
  add(turned([[0.001, 0.6], [0.215, 0.6], [0.24, 0.63], [0.232, 0.76], [0.212, 0.9], [0.238, 1.06], [0.236, 1.18], [0.17, 1.27], [0.09, 1.32]], round(11)).scale(1.04, 1, 0.76), Slot.Coat, fade(0.55, 0.95, 0.74), 255 - SKIRTS);
  add(turned([[0.001, 0.46], [0.33, 0.44], [0.345, 0.47], [0.25, 0.72], [0.185, 0.9], [0.232, 1.06], [0.222, 1.18], [0.16, 1.27], [0.09, 1.32]], round(11)).scale(1, 1, 0.82), Slot.Coat, (p, c) => c.setScalar(0.78 + 0.22 * THREE.MathUtils.smoothstep(p.y, 0.45, 0.95)), SKIRTS); if (near) add(turned([[0.2, 0.885], [0.2, 0.93]], 10).scale(1, 1, 0.84), Slot.Own, 0xf2e6cf, SKIRTS);
  add(turned([[0.125, 1.255], [0.128, 1.3], [0.1, 1.345]], round(9)).scale(1, 1, 0.88), Slot.Own, 0xf6efe0, 255 - BEANIE); add(turned([[0.15, 1.23], [0.19, 1.28], [0.185, 1.34], [0.12, 1.39]], round(9)).scale(1, 1, 0.95), Slot.Own, 0xd8492f, BEANIE); add(block(0.1, 0.34, 0.05, [0.08, 1.1, 0.185]), Slot.Own, 0xc23e28, BEANIE);
  add(block(0.018, 0.6, 0.02, [0, 0.94, 0.176]), Slot.Coat, 0x8a8a8a, 255 - SKIRTS - CAP); if (near) for (const y of [0.8, 0.94, 1.08]) add(new THREE.OctahedronGeometry(0.02).translate(0.035, y, 0.182), Slot.Own, 0xf4ead2, 255 - SKIRTS - CAP);
  add(strut([0, 1.24, 0], [0, 1.48, 0], 0.075, 0.075, round(6)), Slot.Skin, 0xd8b0a4);
  add(new THREE.SphereGeometry(0.27, round(14), round(10)).scale(0.97, 1.01, 0.97).translate(...HEAD), Slot.Skin, (p, c) => { const cheek = Math.exp(-((Math.abs(p.x) - 0.15) ** 2 + (p.y - 1.62) ** 2) / 0.007) * (p.z > 0.05 ? 1 : 0); c.setRGB(1, 1 - cheek * 0.3, 1 - cheek * 0.32); });
  add(ball(0.045, [0, 1.645, 0.272], round(6), 4, [1, 0.85, 0.8]), Slot.Skin, 0xffd2c4);
  add(new THREE.TorusGeometry(0.052, 0.009, 3, round(5), 2).rotateZ(-Math.PI / 2 - 1).translate(0, 1.615, 0.252), Slot.Own, 0x6a2a2a);
  // Hair and hats.
  const cap = (r: number, down: number, tilt: number, w = round(12), h = round(5)): THREE.BufferGeometry => new THREE.SphereGeometry(r, w, h, 0, Math.PI * 2, 0, down).rotateX(tilt).translate(0, 1.71, -0.015), shine = (p: THREE.Vector3, c: THREE.Color): void => { c.setScalar(0.78 + 0.5 * Math.exp(-(((p.y - 1.9) / 0.05) ** 2))); };
  add(cap(0.292, 1.5, -0.42), Slot.Hair, shine, SHORT + BOB + BUN + LONG); add(ball(0.13, [0.06, 1.93, 0.13], round(7), round(4), [1.3, 0.55, 0.9]), Slot.Hair, shine, SHORT); add(ball(0.12, [-0.09, 1.915, 0.13], round(7), round(4), [1.1, 0.5, 0.9]), Slot.Hair, shine, SHORT + BOB + LONG);
  add(loft([{ at: 1.46, across: 0.25, from: -0.24, to: 0.04 }, { at: 1.56, across: 0.31, from: -0.29, to: 0.08 }, { at: 1.74, across: 0.3, from: -0.3, to: 0.1 }, { at: 1.86, across: 0.23, from: -0.24, to: 0.08 }], round(10), 2.4, true), Slot.Hair, shine, BOB);
  add(loft([{ at: 1.12, across: 0.13, from: -0.29, to: -0.17 }, { at: 1.3, across: 0.24, from: -0.3, to: -0.06 }, { at: 1.55, across: 0.3, from: -0.3, to: 0.05 }, { at: 1.76, across: 0.3, from: -0.3, to: 0.09 }, { at: 1.88, across: 0.22, from: -0.23, to: 0.07 }], round(10), 2.4, true), Slot.Hair, shine, LONG);
  add(ball(0.13, [0, 1.99, -0.1], round(8), round(5)), Slot.Hair, shine, BUN);
  add(cap(0.3, 1.35, -0.1), Slot.Coat, 0xe8e8e8, CAP); add(new THREE.CylinderGeometry(0.2, 0.2, 0.025, round(10)).scale(1, 1, 1.05).translate(0, 1.79, 0.24), Slot.Coat, 0xb4b4b4, CAP); add(cap(0.287, 1.75, -0.62), Slot.Hair, 0xc0c0c0, CAP + HAT);
  add(cap(0.306, 1.4, -0.22), Slot.Own, 0xf0b13a, BEANIE); add(turned([[0.3, 1.76], [0.33, 1.815], [0.3, 1.87]], round(10)).translate(0, 0, -0.01), Slot.Own, 0xd8492f, BEANIE); add(ball(0.075, [0, 2.05, -0.07], round(6), 4), Slot.Own, 0xfff6e4, BEANIE);
  add(turned([[0.44, 1.855], [0.26, 1.875], [0.25, 2.04], [0.2, 2.1], [0.001, 2.07]], round(11)).translate(0, -0.02, -0.02), Slot.Own, (p, c) => c.setHex(p.y > 1.84 && p.y < 1.88 && Math.hypot(p.x, p.z) < 0.3 ? 0xb8402c : 0xc99b5a), HAT); add(ball(0.07, [0, 1.612, 0.262], round(7), 4, [1.35, 0.42, 0.6]), Slot.Hair, 0xe0e0e0, HAT);
  // What they carry.
  add(loft([{ at: 0.82, across: 0.19, from: -0.36, to: -0.14 }, { at: 1.0, across: 0.21, from: -0.4, to: -0.14 }, { at: 1.2, across: 0.17, from: -0.32, to: -0.14 }], round(8), 3.4, true), Slot.Own, 0x2f7f86, PACK); for (const s of [-1, 1]) add(strut([s * 0.13, 1.25, 0.06], [s * 0.15, 0.95, 0.165], 0.025, 0.025, 4), Slot.Own, 0x23646a, PACK);
  add(loft([{ at: 0.42, across: 0.05, from: -0.1, to: 0.3 }, { at: 0.62, across: 0.05, from: -0.07, to: 0.27 }], 8, 5, true).translate(0.33, 0, 0), Slot.Own, 0xe8a03a, BAGS, -0.8, SHOULDER); if (near) add(new THREE.TorusGeometry(0.08, 0.012, 3, 6, Math.PI).rotateY(Math.PI / 2).translate(0.33, 0.62, 0.1), Slot.Own, 0x8a5420, BAGS, -0.8, SHOULDER);
  // What they can hold in the left hand. It hangs down here, and comes up with the arm.
  add(new THREE.CapsuleGeometry(0.075, 0.2, 1, round(8)).rotateZ(Math.PI / 2).translate(-0.31, 0.62, 0.13), Slot.Snack, 0xf0b45a, ALL, 0.8, SHOULDER); add(new THREE.CapsuleGeometry(0.05, 0.34, 1, round(7)).rotateZ(Math.PI / 2).translate(-0.31, 0.62, 0.19), Slot.Snack, 0xd8402a, ALL, 0.8, SHOULDER);
  add(new THREE.CylinderGeometry(0.095, 0.065, 0.2, round(9), 1, true).rotateX(Math.PI / 2).translate(-0.31, 0.62, 0.16), Slot.Cup, 0xfff4dc, ALL, 0.8, SHOULDER); add(ball(0.105, [-0.31, 0.62, 0.28], round(8), round(6)), Slot.Cup, 0xff8fae, ALL, 0.8, SHOULDER);
  add(strut([-0.16, 1.06, 0.36], [-0.05, 2.5, 0.06], 0.022, 0.022, 4), Slot.Umbrella, 0x3a3f55); const N = near ? 16 : 8;
  add(turned([[0.78, 2.34], [0.7, 2.47], [0.42, 2.7], [0.02, 2.8]], N).translate(-0.03, 0, 0.04), Slot.Umbrella, (p, c) => c.setScalar(Math.floor(((Math.atan2(p.x + 0.03, p.z - 0.04) / Math.PI + 1) * 4 + 0.5) % 8) % 2 ? 1 : 0.82));
  return all.done();
}

/** A dog, a cat or a bird, facing the same way as people do. A dog on a lead walks in front of whoever holds it. */
export function petShape(kind: number): THREE.BufferGeometry {
  const { add, done } = kit(), shade = (p: THREE.Vector3, c: THREE.Color): void => { c.setScalar(0.72 + 0.28 * THREE.MathUtils.smoothstep(p.y, 0.15, 0.6)); };
  if (kind === DOG) {
    const HIP = 0.42;
    add(new THREE.CapsuleGeometry(0.2, 0.42, 3, 8).rotateX(Math.PI / 2).scale(0.92, 1, 1).translate(0, 0.52, 0), Slot.Coat, shade); add(ball(0.19, [0, 0.62, 0.24], 8, 6, [0.9, 1.1, 0.8]), Slot.Coat, 0xffffff); add(ball(0.225, [0, 0.88, 0.4], 9, 7), Slot.Coat); add(ball(0.115, [0, 0.82, 0.6], 7, 5, [0.95, 0.8, 1.2]), Slot.Own, 0xfff0dc); add(ball(0.045, [0, 0.87, 0.73], 5, 4), Slot.Own, 0x1c1418);
    for (const s of [-1, 1]) {
      add(ball(0.12, [s * 0.2, 0.86, 0.34], 6, 5, [0.45, 1.35, 0.9]), Slot.Hair); add(ball(0.03, [s * 0.09, 0.95, 0.59], 5, 4), Slot.Own, 0x1c1218);
      for (const [z, way] of [[0.24, 1], [-0.24, -1]] as const) add(turned([[0.075, 0], [0.06, 0.12], [0.075, 0.44]], 6).translate(s * 0.12, 0, z), Slot.Coat, (p, c) => c.setHex(p.y < 0.08 ? 0xfff0dc : 0xffffff), s * way * 1.1, HIP);
    }
    add(strut([0, 0.6, -0.34], [0, 0.92, -0.56], 0.065, 0.035, 5), Slot.Coat); add(new THREE.TorusGeometry(0.17, 0.03, 4, 9).rotateX(1.1).translate(0, 0.72, 0.29), Slot.Own, 0xe23a2a);
    add(strut([0, 0.74, 0.16], [-0.42, 1, -0.9], 0.018, 0.018, 3), Slot.Lead, 0xe23a2a);
  } else if (kind === CAT) {
    add(ball(0.26, [0, 0.3, -0.04], 9, 7, [0.85, 1.1, 1]), Slot.Coat, shade); add(ball(0.19, [0, 0.66, 0.1], 9, 7, [1.08, 0.95, 0.95]), Slot.Coat); add(ball(0.1, [0, 0.36, 0.19], 6, 5, [0.9, 1.3, 0.6]), Slot.Own, 0xfff6e8); add(ball(0.06, [0, 0.61, 0.26], 6, 4, [1.3, 0.8, 0.7]), Slot.Own, 0xfff6e8); add(ball(0.02, [0, 0.64, 0.31], 4, 3), Slot.Own, 0xff8a9a);
    for (const s of [-1, 1]) { add(new THREE.ConeGeometry(0.075, 0.16, 4).translate(s * 0.12, 0.87, 0.08), Slot.Coat); add(ball(0.03, [s * 0.08, 0.7, 0.26], 5, 4, [0.8, 1.2, 0.6]), Slot.Own, 0x5ad86a); add(ball(0.07, [s * 0.1, 0.06, 0.2], 6, 4, [1, 0.8, 1.4]), Slot.Own, 0xfff6e8, s, 0.3); }
    add(strut([0.1, 0.1, -0.22], [0.36, 0.14, -0.1], 0.055, 0.05, 5), Slot.Coat); add(strut([0.36, 0.14, -0.1], [0.4, 0.2, 0.12], 0.05, 0.035, 5), Slot.Coat);
  } else {
    const NECK = 0.24;
    add(ball(0.15, [0, 0.24, -0.02], 8, 6, [0.85, 0.9, 1.5]), Slot.Coat); add(ball(0.1, [0, 0.4, 0.17], 7, 5), Slot.Hair, 0xffffff, 1.3, NECK); add(new THREE.ConeGeometry(0.03, 0.11, 4).rotateX(Math.PI / 2).translate(0, 0.39, 0.29), Slot.Own, 0xff9a20, 1.3, NECK);
    add(new THREE.BoxGeometry(0.13, 0.04, 0.24).translate(0, 0.25, -0.27), Slot.Coat, 0xb8b8b8);
    for (const s of [-1, 1]) { add(ball(0.02, [s * 0.075, 0.43, 0.21], 4, 3), Slot.Own, 0x1c1218, 1.3, NECK); add(ball(0.24, [s * 0.32, 0.3, -0.04], 6, 4, [1.25, 0.16, 0.7]), Slot.Wing, 0xd8d8d8); add(strut([s * 0.05, 0, 0.02], [s * 0.05, 0.14, 0], 0.014, 0.014, 3), Slot.Own, 0xff7a40); }
  }
  return done();
}
