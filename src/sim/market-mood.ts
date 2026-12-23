import type { Shock } from '../content/news';
import { isOpen } from '../content/levels';
import { chance, random } from './rng';
import type { Mood, State } from './types';
import { remember } from './wire';

/** What a boom or a crash does to a month of trading. The street shows it before you set your prices. */
export const MOODS: Record<Exclude<Mood, 'calm'>, Shock & { worth: number; rate: number }> = {
  boom: { id: 'boom', clues: [], result: 'The market boomed, and everyone felt rich.', traffic: 1.28, wages: 1.05, worth: 1.35, rate: -0.01 },
  crash: { id: 'crash', clues: [], result: 'The market crashed, and people packed their own lunch.', traffic: 0.74, ingredients: 0.92, worth: 0.65, rate: 0.03 },
};
const SOMETHING_HAPPENS = 0.14;

/** Good times and bad times last two or three months. A crash often follows a boom. */
export function turnMarket(s: State): void {
  if (!isOpen(s, 'paper')) return;
  if (s.market.left > 1) { s.market.left -= 1; return; }
  const was = s.market.mood;
  if (was !== 'crash' && chance(s, was === 'boom' ? 0.5 : SOMETHING_HAPPENS / 2)) return begin(s, 'crash');
  if (was === 'calm' && chance(s, SOMETHING_HAPPENS / 2)) return begin(s, 'boom');
  s.market = { mood: 'calm', left: 0 };
}
function begin(s: State, mood: 'boom' | 'crash'): void {
  s.market = { mood, left: 2 + Math.floor(random(s) * 2) };
  remember(s, mood);
}
export const moodShock = (s: State): Shock[] => (s.market.mood === 'calm' ? [] : [MOODS[s.market.mood]]);
/** How much more, or less, a company seems to be worth today. */
export const optimism = (s: State): number => (s.market.mood === 'calm' ? 1 : MOODS[s.market.mood].worth);
export const rateShift = (s: State): number => (s.market.mood === 'calm' ? 0 : MOODS[s.market.mood].rate);
