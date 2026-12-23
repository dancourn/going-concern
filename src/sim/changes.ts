import { debt } from './books';
import type { Spell, State } from './types';

export interface Change { text: string; good: boolean }
interface Before { cash: number; rep: number; crowd: number; food: number; crew: number; credit: number; debt: number; spells: Spell[]; known: number }
const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
/** The things people notice, so they can be compared after a choice. */
export const measure = (s: State): Before => ({
  cash: s.cash, rep: mean(s.shops.map((x) => x.reputation)), crowd: mean(s.shops.map((x) => x.buzz)), food: s.ingredientDeal, crew: s.staffSkill, credit: s.credit, debt: debt(s), spells: [...s.spells], known: Object.values(s.known).flat().length,
});
/** Everything a choice really did, in a few words each. Nothing is hidden, except what hasn't happened yet. */
export function changes(s: State, was: Before): Change[] {
  const now = measure(s), out: Change[] = [], say = (d: number, up: boolean, text: string): void => { if (Math.round(Math.abs(d)) > 0) out.push({ text, good: up }); };
  const rep = now.rep - was.rep, crowd = ((now.crowd - was.crowd) / was.crowd) * 100, food = (now.food / was.food - 1) * 100, crew = (now.crew / was.crew - 1) * 100, credit = now.credit - was.credit, owed = now.debt - was.debt;
  say(rep, rep > 0, `Reputation ${rep > 0 ? '+' : ''}${Math.round(rep)}`);
  say(crowd, crowd > 0, `${Math.abs(Math.round(crowd))}% ${crowd > 0 ? 'more' : 'fewer'} people this month`);
  say(food, food < 0, `Food ${Math.abs(Math.round(food))}% ${food < 0 ? 'cheaper' : 'dearer'}, for good`);
  say(crew, crew > 0, `Crews ${Math.abs(Math.round(crew))}% ${crew > 0 ? 'faster' : 'slower'}, for good`);
  say(credit, credit > 0, `Credit score ${credit > 0 ? '+' : ''}${Math.round(credit)}`);
  say(owed, owed < 0, owed > 0 ? 'More debt' : 'Less debt');
  if (now.known > was.known) out.push({ text: 'You learned what they love', good: true });
  for (const x of now.spells) if (!was.spells.includes(x)) out.push({ text: `${x.label}: ${x.left} ${x.left === 1 ? 'month' : 'months'}`, good: x.good });
  return out;
}
