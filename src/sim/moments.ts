import { MOMENTS, MOMENT_IDS, type MomentId } from '../content/moments';
import { earn, spend } from './books';
import { clamp } from './market';
import { chance, sample } from './rng';
import type { State } from './types';

/**
 * Small things that happen in the street, at most one a month. The save remembers the month of the last one, the month you last caught one
 * and when each was last seen, all before anything moves on screen. So closing the game and coming back never brings a second one.
 */
const LAST = 'moment', CAUGHT = 'moment-caught', seen = (id: MomentId): string => `moment-${id}`;
/** Before this level there is enough to look at, and most months are left alone. */
const FROM = 4, OFTEN = 0.7;

/** Whether this month hasn't had its chance yet. */
export const momentDue = (s: State): boolean => s.phase === 'plan' && s.level >= FROM && s.memories[LAST] !== s.month;
/** Decides what happens in the street this month, if anything. The ones you haven't seen for the longest time go first. */
export function beginMoment(s: State): MomentId | null {
  if (!momentDue(s)) throw new Error(`Month ${s.month} has already had its moment`);
  s.memories[LAST] = s.month; if (!chance(s, OFTEN)) return null;
  const fits = MOMENT_IDS.filter((id) => MOMENTS[id].cities.includes(s.city) && (MOMENTS[id].price?.(s) ?? 0) * 5 < Math.max(1, s.cash)), when = (id: MomentId): number => s.memories[seen(id)] ?? 0;
  const id = sample(s, fits.sort((a, b) => when(a) - when(b)).slice(0, 3), 1)[0]!; s.memories[seen(id)] = s.month; return id;
}
/** You caught it in time. Returns what you got for it: points of reputation, or dollars. */
export function finishMoment(s: State, id: MomentId): { points: number } | { cash: number } {
  if (s.memories[seen(id)] !== s.month || s.memories[LAST] !== s.month || s.memories[CAUGHT] === s.month) throw new Error(`"${id}" is not there to catch`);
  s.memories[CAUGHT] = s.month; const { prize, price } = MOMENTS[id];
  if (price) spend(s, 'A tip for the band', price(s), 'The band is one man. He was very happy.');
  if ('points' in prize) { for (const x of s.shops) x.reputation = clamp(x.reputation + prize.points, 0, 100); return prize; }
  const cash = prize.cash(s); earn(s, prize.label, cash, prize.why); return { cash };
}
