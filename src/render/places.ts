import type { Unlock } from '../content/levels';
import type { CityId, FlowId } from '../sim/types';
import { BEACH, buildBeachSlowly } from './beach';
import { PITCH, buildCitySlowly, type CityModel } from './city';

export type Block = [number, number];
type Season = 'spring' | 'summer' | 'autumn' | 'winter';
/** Everything the stage has to know about a city to put it up and find its way around. */
export interface Place {
  build(): Generator<void, CityModel>;
  /** The blocks you arrive to, the ones each unlock adds, and how far the camera may wander. */
  start: Block[]; streets: Partial<Record<Unlock, Block[]>>; limit: { x: readonly [number, number]; z: readonly [number, number] };
  /** Blocks people stroll around, and where a car may drive once the ground is there. */
  homes: Block[]; road(x: number, z: number): boolean;
  /** Where each payment really goes. */
  stop: Record<Exclude<FlowId, 'kept'>, [number, number, number]>;
  leaves: Record<Season, number>; lawn: Record<Season, number>; snow: boolean;
  /** The tow truck: how long a block is, and how far away it starts. */
  chase: { block: number; run: number };
}

export const PLACES: Record<CityId, Place> = {
  lowside: {
    build: buildCitySlowly, start: [[0, 0]], limit: { x: [-62, 52], z: [-62, 46] },
    streets: {
      crew: [[1, 1]], upgrades: [[-1, 1]], visitors: [[0, 1]], suppliers: [[1, 0]], vision: [[1, -1]], paper: [[-1, 0]], bank: [[2, 0]], station: [[0, -1]],
      managers: [[2, -1], [2, 1]], ads: [[-2, 1], [-2, 0]], plaza: [[-1, 2], [0, 2], [1, 2]], rival: [[-2, -2], [-2, -1], [-1, -2]], stadium: [[-1, -1]], diner: [[0, -2], [1, -2], [2, -2], [-2, 2], [2, 2]],
    },
    homes: [[0, 0], [0, -1], [-1, 0], [-1, -1], [1, 0], [0, 1], [1, -1], [-1, 1], [1, 1]], road: () => true,
    // Pike Homes, the bank, the houses past the park, the road out of town, and the rooms above the laundry.
    stop: { home: [-34, 4, -34], customers: [3, 2, 23], supplier: [31, 3, 13], rent: [25, 10.5, 25], wages: [-24, 8, 27], bank: [29, 13, -29], living: [-7, 12, 3], partners: [-33, 24, -4] },
    leaves: { spring: 0x9ac85a, summer: 0x5f9a3a, autumn: 0xe07a2a, winter: 0xd8dce0 }, lawn: { spring: 0x8fca54, summer: 0x7dba48, autumn: 0xc0ab4e, winter: 0xeef3f8 }, snow: true, chase: { block: 5.2, run: 16 },
  },
  costa: {
    build: buildBeachSlowly, start: BEACH.start, streets: BEACH.streets, limit: BEACH.limit, homes: BEACH.homes, road: BEACH.road,
    // The sea lane home, the beach, the quay, the seafront, the streets behind it, the arcade, and the room above the ice cream.
    stop: { home: [40, 3, 42], customers: [-8, 2, 30], supplier: [-26, 3, -26], rent: [8, 6, -14], wages: [-13, 5, -13], bank: [27, 9, -4], living: [-4.7, 8, 4.5], partners: [-38, 6, 8] },
    // Palms don't care what month it is.
    leaves: { spring: 0x6aa844, summer: 0x5f9a3a, autumn: 0x6c9a40, winter: 0x74904e }, lawn: { spring: 0xb4c264, summer: 0xc2bf62, autumn: 0xcab968, winter: 0xb9b57c }, snow: false, chase: { block: 4, run: 2 },
  },
};
/** The block a spot stands on. */
export const blockAt = (x: number, z: number): string => `${Math.round(x / PITCH)},${Math.round(z / PITCH)}`;
