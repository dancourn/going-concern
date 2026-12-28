import * as THREE from 'three';
import { laundry } from './street';
import type { Wall } from './textures';

// What people have done to the buildings since they were built: sills, air conditioners, balconies, fire escapes, laundry and everything on the roof.
// All of it is plain color, so it melts into the block it stands on and costs no extra drawing.

type Put = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, ry?: number, shadow?: boolean) => THREE.Mesh;
type Stuff = Record<'trim' | 'roof' | 'roofWarm' | 'steel' | 'iron' | 'rail' | 'timber' | 'grass' | 'paint' | 'yellow' | 'red' | 'teal' | 'stone' | 'copper', THREE.MeshStandardMaterial>;
/** A building's walls: where it stands, how big it is, where its first floor begins and how much wider it gets towards the top. */
export interface Walls { x: number; z: number; w: number; d: number; h: number; y: number; r: number; wall: Wall; bay: number; floor: number; flare: number }

const box = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d), rod = (r: number, h: number, n = 6): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, h, n);
/** Where the glass begins and ends in one cell of the wall, as `facade` paints it. */
const PANE: Record<Wall, { w: number; low: number; high: number }> = { brick: { w: 0.5, low: 0.22, high: 0.84 }, stone: { w: 0.5, low: 0.22, high: 0.84 }, concrete: { w: 0.8, low: 0.3, high: 0.8 }, glass: { w: 0.92, low: 0.11, high: 0.95 } };

/** Calls `at` for every window on the two sides the camera can see, exactly where the wall has it painted. `out` moves a thing away from the wall, `side` along it. */
export function eachWindow({ x, z, w, d, h, y, r, wall, bay, floor, flare }: Walls, at: (place: (out: number, side: number, up: number) => [number, number, number], ry: number, wide: number, tall: number, row: number, col: number) => void): void {
  // The painted wall starts at the right-hand end of the front corner and runs round the building.
  const arc = (Math.PI / 2) * r, front = w - 2 * r, right = d - 2 * r, total = 2 * (front + right) + 4 * arc, n = Math.max(4, Math.round(total / bay)), cell = total / n, rows = Math.max(1, Math.round(h / floor)), rise = h / rows, { w: pw, low, high } = PANE[wall];
  for (let k = 0; k < n; k++) {
    const run = (k + 0.5) * cell, onFront = run > arc && run < arc + front, along = run - (total - right); if (!onFront && !(along > 0 && along < right)) continue;
    const s0 = onFront ? w / 2 - r - (run - arc) : -d / 2 + r + along;
    for (let row = 0; row < rows; row++) at((out, side, up) => { const k2 = 1 + (flare * (row * rise + up)) / h, along2 = s0 * k2 + side; return onFront ? [x + along2, y + row * rise + up, z + (d / 2) * k2 + out] : [x + (w / 2) * k2 + out, y + row * rise + up, z + along2]; }, onFront ? 0 : Math.PI / 2, pw * cell, (high - low) * rise, row, k);
  }
}

/** Gives every window a sill that throws a shadow, and some of them a life of their own. */
export function dressWalls(b: Walls, M: Stuff, put: Put, rnd: () => number): void {
  const rows = Math.max(1, Math.round(b.h / b.floor)), rise = b.h / rows, low = PANE[b.wall].low * rise;
  if (b.wall === 'glass') { const seen = new Set<number>(); eachWindow(b, (place, ry, wide, _tall, row, col) => { if (row || seen.has(col)) return; seen.add(col); const [x, , z] = place(0.02, wide / 0.92 / 2, 0), [x1, , z1] = place(0.02, (wide / 0.92 / 2) * (1 + b.flare), 0), fin = put(box(0.09, b.h, 0.16), M.steel, (x + x1) / 2, b.y + b.h / 2, (z + z1) / 2, ry, false); const tip = Math.atan((b.flare * (ry ? b.w : b.d)) / 2 / b.h); if (ry) fin.rotation.set(0, Math.PI / 2, -tip); else fin.rotation.x = tip; }); return; }
  const escape = b.wall === 'brick' && rows > 1, stair = new Set<number>(), taken = (col: number): boolean => escape && stair.has(col); let last = -1;
  if (escape) eachWindow(b, (_, ry, _w, _t, _r, col) => { if (ry && stair.size < 2 && col !== last && col % 2 === 0) { stair.add(col); if (stair.size === 1) stair.add(col + 1); last = col; } });
  eachWindow(b, (place, ry, wide, tall, row, col) => {
    const on = (g: THREE.BufferGeometry, m: THREE.Material, out: number, side: number, up: number, shadow = true): THREE.Mesh => put(g, m, ...place(out, side, low + up), ry, shadow);
    on(box(wide + 0.3, 0.12, 0.24), M.trim, 0.1, 0, -0.06); if (b.wall === 'brick') on(box(wide + 0.24, 0.16, 0.12), M.trim, 0.05, 0, tall + 0.09, false);
    if (taken(col)) {
      if (Math.min(...stair) !== col) return; const cell = wide / PANE[b.wall].w, mid = cell / 2, span = cell + wide + 0.5;
      on(box(span, 0.07, 1), M.rail, 0.55, mid, -0.12); for (const e of [-1, 1]) on(box(0.05, 0.9, 0.05), M.rail, 1.02, mid + (e * span) / 2, 0.33, false); for (const k of [0.36, 0.78]) on(box(span, 0.045, 0.045), M.rail, 1.02, mid, k, false); for (let k = 1; k < 8; k++) on(box(0.03, 0.8, 0.03), M.rail, 1.02, mid - span / 2 + (k * span) / 8, 0.36, false);
      if (row < rows - 1) { const s = on(box(0.36, 0.06, Math.hypot(rise, span * 0.62)), M.rail, 0.62, mid, rise / 2 - 0.1); s.rotation.set(0, ry - Math.PI / 2, 0); s.rotateX((row % 2 ? 1 : -1) * Math.atan2(rise, span * 0.62)); }
      return;
    }
    const luck = rnd();
    if (luck < 0.13) { on(box(0.78, 0.48, 0.5), M.steel, 0.24, 0, 0.25); on(box(0.62, 0.34, 0.03), M.iron, 0.5, 0, 0.25, false); on(box(0.5, 0.05, 0.04), M.steel, 0.52, 0, 0.25, false); }
    else if (luck < 0.27) { on(box(wide + 0.1, 0.2, 0.26), M.timber, 0.24, 0, 0.1); for (let k = 0; k < 4; k++) on(new THREE.IcosahedronGeometry(0.15, 0), k % 2 ? M.grass : [M.red, M.yellow, M.paint][Math.floor(rnd() * 3)]!, 0.25, (k - 1.5) * wide * 0.27, 0.26 + (k % 2) * 0.05, false); }
    else if (luck < (b.wall === 'brick' ? 0.27 : 0.42) && row) { const span = wide + 0.7; on(box(span, 0.12, 0.9), M.trim, 0.45, 0, -0.16); on(box(span, 0.06, 0.06), M.rail, 0.88, 0, 0.62, false); for (let k = 0; k <= 7; k++) on(box(0.035, 0.7, 0.035), M.rail, 0.88, -span / 2 + (k * span) / 7, 0.26, false); for (const e of [-1, 1]) on(box(0.05, 0.06, 0.86), M.rail, 0.45, (e * span) / 2, 0.62, false); if (rnd() < 0.6) { on(rod(0.13, 0.26, 8), M.red, 0.6, span * 0.3, 0.02); on(new THREE.IcosahedronGeometry(0.26, 1), M.grass, 0.6, span * 0.3, 0.32); } }
  });
  // Brackets hold the cornice up, or look as if they do.
  const k = 1 + b.flare, n = 9, y = b.y + b.h - 0.2; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5; put(box(0.2, 0.36, 0.34), M.trim, b.x + t * (b.w * k - b.r * 2), y, b.z + (b.d * k) / 2 + 0.16, 0, false); put(box(0.34, 0.36, 0.2), M.trim, b.x + (b.w * k) / 2 + 0.16, y, b.z + t * (b.d * k - b.r * 2), 0, false); }
}

/** Nobody looks after a roof, so it collects things. */
export function dressRoof({ x, z, w, d }: { x: number; z: number; w: number; d: number }, y: number, busy: boolean, M: Stuff, cloth: THREE.Material, put: Put, rnd: () => number): void {
  const at = (u: number, v: number): [number, number] => [x + u * (w - 1.6), z + v * (d - 1.6)];
  for (let i = 0; i < 5; i++) { const [px, pz] = at((rnd() - 0.5) * 0.8, (rnd() - 0.5) * 0.8), shade = M.roof.clone(); shade.color.setScalar(0.12 + rnd() * 0.12).lerp(M.roofWarm.color, 0.55); put(box(1 + rnd() * w * 0.2, 0.012 + i * 0.006, 1 + rnd() * d * 0.2), shade, px, y + 0.02, pz, 0, false); }
  // The way up, in the back corner, and pipes that come out of it.
  if (Math.min(w, d) > 6) { const [hx, hz] = at(-0.36, -0.36); put(box(1.9, 1.9, 2.2), M.stone, hx, y + 0.95, hz); put(box(2.2, 0.16, 2.5), M.trim, hx, y + 1.95, hz); put(box(0.05, 1.45, 0.85), M.teal, hx + 0.97, y + 0.74, hz, 0, false); put(box(0.3, 0.1, 0.3), M.iron, hx + 1.05, y + 1.62, hz, 0, false); }
  for (const [u, v] of [[0.34, -0.38], [0.42, -0.3], [-0.42, 0.36]] as const) { const [px, pz] = at(u, v), h = 0.5 + rnd() * 0.5; put(rod(0.12, h, 8), M.steel, px, y + h / 2, pz); put(new THREE.ConeGeometry(0.24, 0.2, 8), M.steel, px, y + h + 0.12, pz); }
  if (!busy) { // Washing day, a skylight and a dish that gets one channel.
    const [lx, lz] = at(-0.05, 0.3), span = Math.min(4.4, w * 0.5); for (const e of [-1, 1]) put(rod(0.08, 1.7), M.iron, lx + (e * span) / 2, y + 0.85, lz); put(box(span, 0.05, 0.05), M.paint, lx, y + 1.66, lz, 0, false); put(laundry(span - 0.2, [0xfffaf0, 0xe8452f, 0x7fd0e0, 0xffc22e, 0xfffaf0, 0xff8fae]), cloth, lx, y + 1.66, lz);
    const [sx, sz] = at(0.22, -0.02); put(box(1.7, 0.35, 1.7), M.trim, sx, y + 0.18, sz); put(new THREE.ConeGeometry(1.1, 0.6, 4).rotateY(Math.PI / 4), M.steel, sx, y + 0.64, sz);
  }
  const [ax, az] = at(0.42, -0.06); put(rod(0.06, 0.9), M.iron, ax, y + 0.45, az); const dish = put(new THREE.SphereGeometry(0.55, 12, 5, 0, Math.PI * 2, 0, 0.95), M.paint, ax, y + 0.72, az, 0.6); dish.rotation.set(1.9, 0.5, 0);
}
