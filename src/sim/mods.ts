import { BUILDS } from '../content/land';
import { BONDS } from '../content/bonds';
import { SITES } from '../content/sites';
import { standingMods } from './standing';
import { IDEAS } from '../content/ideas';
import type { Mods, SiteId, State } from './types';

export const PLAIN: Mods = { worth: 0, passers: 1, cost: 1, speed: 1, rent: 1, wages: 1, pay: 1, rep: 0, moves: 0, rate: 0, lend: 1, tax: 1, land: 1, fade: 1, purist: 0, rush: 1, living: 1 };
const ADDED: (keyof Mods)[] = ['worth', 'rep', 'moves', 'rate', 'purist'];
/** With a quarter of the company that owns the walls, you vote on your own rent. */
export const SEAT = 25;
export const CONTROL = 51;

/** Everything that bends the rules for you right now: ideas, land, what is going on in town, and your seat on his board. */
export function modsOf(s: State, site: SiteId | null = null): Mods {
  const all: Partial<Mods>[] = [
    ...standingMods(s),
    ...Object.entries(BONDS).filter(([key, b]) => s.memories[key] !== undefined && (!b.city || (site !== null && SITES[site].city === b.city))).map(([, b]) => b.mods),
    ...s.ideas.map((id) => IDEAS[id].mods(s)),
    ...s.land.flatMap((x) => Array.from({ length: x.size }, () => BUILDS[x.build].mods)),
    ...s.spells.filter((x) => x.site === null || x.site === site).map((x) => x.mods),
    ...(s.stake >= SEAT ? [{ rent: 0.75 }] : []),
  ];
  const out = { ...PLAIN };
  for (const m of all) for (const k of Object.keys(m) as (keyof Mods)[]) out[k] = ADDED.includes(k) ? out[k] + m[k]! : out[k] * m[k]!;
  return out;
}
