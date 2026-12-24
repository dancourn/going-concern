import { earn } from './books';
import { random } from './rng';
import type { State } from './types';

export const DAY = 24 * 60 * 60 * 1000;
/** Come back within two days and the row goes on. Later than that, it starts again. */
const ROW_ENDS = 2 * DAY;
export type Grade = 'plain' | 'silver' | 'gold' | 'jackpot';
/** How often each kind turns up, out of a hundred, and how many times the ordinary amount is in it. */
export const GRADES: Record<Grade, { odds: number; times: number; name: string }> = {
  plain: { odds: 58, times: 1, name: 'A good day' }, silver: { odds: 27, times: 2.4, name: 'A great day' }, gold: { odds: 12, times: 5, name: 'Gold' }, jackpot: { odds: 3, times: 14, name: 'Jackpot' },
};
/** Every day in a row adds this much, up to a week. */
const PER_DAY = 0.1, WEEK = 7;

export interface Prize { grade: Grade; amount: number; streak: number }

export const chestLeft = (s: State, now: number): number => Math.max(0, s.chest.opened + DAY - now);
export const chestReady = (s: State, now: number): boolean => chestLeft(s, now) === 0;
/** The day in a row the next one would be. */
export const nextStreak = (s: State, now: number): number => (now - s.chest.opened < ROW_ENDS ? Math.min(WEEK, s.chest.streak + 1) : 1);

/** An ordinary chest is a twentieth of what your shops sell in a month, so it's always worth a tap and never worth a business. */
export const ordinary = (s: State): number => Math.max(120, s.shops.reduce((a, x) => a + (x.last?.sales ?? 0), 0) * 0.05);

function draw(s: State): Grade {
  let left = random(s) * 100;
  for (const g of Object.keys(GRADES) as Grade[]) { left -= GRADES[g].odds; if (left < 0) return g; }
  throw new Error('The odds of the chest do not add up to a hundred');
}

/** Opens today's chest. */
export function openChest(s: State, now: number): Prize {
  if (!chestReady(s, now)) throw new Error('The next chest has not arrived yet');
  if (s.phase !== 'plan') throw new Error(`Can't open a chest during "${s.phase}"`);
  const streak = nextStreak(s, now), grade = draw(s);
  const amount = Math.max(50, Math.round((ordinary(s) * GRADES[grade].times * (0.8 + random(s) * 0.4) * (1 + PER_DAY * (streak - 1))) / 10) * 10);
  s.chest = { opened: now, streak };
  earn(s, 'The daily chest', amount, 'Found money. It is lovely, and it is not a plan. Nobody ever budgeted for a chest and slept well.');
  return { grade, amount, streak };
}
