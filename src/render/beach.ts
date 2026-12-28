import * as THREE from 'three';
import { HALF, PITCH, atOnce, giveBack, mergeStatic, type CityModel, type Tile } from './city';
import { blow } from './breeze';
import { buildFields } from './fields';
import { buildShore } from './shore';
import { buildTown } from './town';

type Block = [number, number];
/** What the stage has to know about Costa Plenty. */
export const BEACH = {
  start: [[0, 0], [0, 1], [1, 1], [-1, -1]] as Block[],
  streets: { seasons: [[1, 0]], sands: [[-1, 1]], shutter: [[-1, 0]], port: [[-2, -1], [-1, -2]], hotel: [[0, -1], [1, -1]], pier: [[0, -2], [2, 0], [2, 1]] } satisfies Record<string, Block[]>,
  /** Blocks people stroll around. */
  homes: [[0, 0], [1, 0], [-1, 0], [0, -1], [1, -1], [-2, -1], [-1, -2], [0, -2], [2, 0]] as Block[],
  /** Where a car may drive: never on the boardwalk, and never off the quay. */
  road: (x: number, z: number): boolean => z < HALF && !(x > -PITCH * 1.5 && x < -PITCH + HALF && z > -PITCH * 1.5 && z < -PITCH + HALF),
};

export const buildBeach = (): CityModel => atOnce(buildBeachSlowly());

/** Builds Costa Plenty a little at a time, so a ship can sail while it does. */
export function* buildBeachSlowly(): Generator<void, CityModel> {
  const root = new THREE.Group(), tiles: Tile[] = [...BEACH.start, ...Object.values(BEACH.streets).flat()].map(([i, j]) => { const t = { i: i!, j: j!, root: new THREE.Group() }; t.root.visible = false; root.add(t.root); return t; });
  const tileAt = (x: number, z: number): THREE.Group => { const i = Math.round(x / PITCH), j = Math.round(z / PITCH), t = tiles.find((o) => o.i === i && o.j === j); if (!t) throw new Error(`Nothing can stand at ${x}, ${z}`); return t.root; };
  const town = yield* buildTown(tileAt); const shore = yield* buildShore(tileAt), parts = [town, shore]; yield;
  const lamps = [[11, 11], [22, 10], [-17, -17], [8, -19]].map(([x, z]) => { const l = new THREE.PointLight(0xffb878, 0, 24, 1.6); l.position.set(x!, 5, z!); root.add(l); return l; });
  // Gulls. Each one minds its own circle, and somebody's lunch.
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.34, -1.05, 0.28, -0.12, 0, 0, -0.2, 0, 0, 0.34, 0, 0, -0.2, 1.05, 0.28, -0.12, -0.12, 0.02, -0.1, 0.12, 0.02, -0.1, 0, 0.05, 0.6], 3)); wing.computeVertexNormals();
  const gulls = new THREE.InstancedMesh(wing, new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.8 }), 16); gulls.frustumCulled = false; root.add(gulls);
  const m4 = new THREE.Matrix4(), spin = new THREE.Quaternion(), tilt = new THREE.Euler(0, 0, 0, 'YXZ'), at = new THREE.Vector3(), size = new THREE.Vector3();
  const fly = (time: number): void => { for (let i = 0; i < gulls.count; i++) { const way = i % 3 ? 1 : -1, r = 6 + (i % 5) * 3.2, a = way * time * (1.9 / r) * 1.6 + i * 2.4, x = -26 + ((i * 37) % 60), z = 26 - ((i * 23) % 56), beat = Math.max(0.12, Math.sin(time * 0.6 + i * 1.9)); m4.compose(at.set(x + Math.cos(a) * r, 15 + (i % 4) * 2.4 + Math.sin(time * 0.5 + i) * 1.2, z + Math.sin(a) * r), spin.setFromEuler(tilt.set(0, -a + (way > 0 ? 0 : Math.PI), way * 0.35)), size.set(0.85, 0.7 + Math.sin(time * 8 + i * 1.3) * 1.3 * beat, 0.85)); gulls.setMatrixAt(i, m4); } gulls.instanceMatrix.needsUpdate = true; };
  for (const t of tiles) { yield; mergeStatic(t.root); }
  // Only where streets will stand. The harbor and the end of the pier stay water, and your ship needs both.
  const { seasons, sands, shutter, hotel } = BEACH.streets; yield; const fields = yield* buildFields([...seasons, ...sands, ...shutter, ...hotel] as Block[], 'dunes', town.leaves); root.add(fields.root);
  return {
    root, tiles, lamps, blimp: null, ground: town.ground, leaves: town.leaves, fields, windows: parts.flatMap((p) => p.windows), signs: parts.flatMap((p) => p.signs), halos: parts.flatMap((p) => p.halos),
    tick: (time, dt, light) => { blow(time); for (const p of parts) p.tick(time, dt, light); fly(time); }, season: (busy) => { for (const p of parts) p.season(busy); }, wake: (now) => shore.wake(now), dispose: () => giveBack(root),
  };
}
