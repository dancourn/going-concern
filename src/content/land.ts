import type { BuildId, Mods } from '../sim/types';

export interface Build { name: string; blurb: string; effect: string; /** What it earns in a month, as a part of what it cost. */ yield: number; /** What it does for your stands, at each size. */ mods: Partial<Mods>; season?: readonly number[] }
export const BUILDS: Record<BuildId, Build> = {
  farm: { name: 'Pig farm', blurb: 'Free range. The pigs hold a weekly meeting.', effect: 'Food costs **4% less**.', yield: 0, mods: { cost: 0.96 } },
  park: { name: 'Park', blurb: 'It earns nothing, and it is the best thing you own.', effect: 'Reputation settles **3 higher**, and **2% more people** come.', yield: 0.002, mods: { rep: 3, passers: 1.02 } },
  flats: { name: 'Flats', blurb: 'Forty front doors. One of them always sticks.', effect: 'Rent, **every single month**.', yield: 0.013, mods: {} },
  works: { name: 'Bun factory', blurb: 'The whole district smells of toast. Nobody has complained yet.', effect: 'Crews serve **4% more**. Earns a little.', yield: 0.008, mods: { speed: 1.04 } },
  fair: { name: 'Funfair', blurb: 'The horse on the carousel has seen things.', effect: 'A fortune in **summer**. Nothing in winter.', yield: 0.018, mods: {}, season: [0, 0, 0.4, 0.8, 1.4, 2.1, 2.5, 2.5, 1.4, 0.6, 0.2, 0.1] },
  cinema: { name: 'Drive-in cinema', blurb: 'They come for the film and leave smelling of onions.', effect: '**3% more people** at every stand. Earns a little.', yield: 0.007, mods: { passers: 1.03 } },
  school: { name: 'Hot Dog University', blurb: 'The degree takes one afternoon. The debt takes nine years.', effect: 'Wages are **5% lower**. Earns a little.', yield: 0.005, mods: { wages: 0.95 } },
  wind: { name: 'Wind farm', blurb: 'It turns, and it earns, and it hums in B flat.', effect: 'Slow money that **never has a bad month**.', yield: 0.01, mods: { rent: 0.97 } },
};
export const BUILD_IDS = Object.keys(BUILDS) as BuildId[];
/** What the plots cost, in the order you buy them. */
export const PLOT_COST = [12000, 30000, 75000, 180000, 420000, 900000];
/** The square on the map each one stands on: the open country past the last street. */
export const PLOT_AT: [number, number][] = [[-3, 0], [-3, 1], [0, -3], [-3, -1], [1, -3], [-1, -3]];
export const SIZES = ['Small', 'Big', 'Enormous'] as const;
