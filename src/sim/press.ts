import { ADS, DECOYS, LEADS, SHOCKS } from '../content/news';
import type { Headline, Paper, State } from './types';
import { calendarMonth } from './market';
import type { RivalNews } from './rival';
import { isOpen } from '../content/levels';
import { chance, pick, sample } from './rng';

/**
 * Each month's paper carries at most two true clues among nonsense.
 * The byline is the tell: Dot is never wrong, Chaz is never right, "Staff" could be either.
 */
export function printPaper(s: State, rivalNews: RivalNews): Paper {
  const month = calendarMonth(s.month);
  const possible = SHOCKS.filter((x) => (!x.city || x.city === s.city) && (!x.season || x.season.includes(month)) && relevant(s, x.id));
  const count = !isOpen(s, 'paper') ? 0 : chance(s, 0.3) ? 2 : chance(s, 0.8) ? 1 : 0;
  const shocks = sample(s, possible, count).filter((x, i, all) => !(i > 0 && x.ingredients && all[0]!.ingredients));

  const clues: Headline[] = shocks.map((x) => ({
    text: pick(s, x.clues), byline: chance(s, 0.75) ? 'Dot Kowalski' : 'Staff', shock: x.id, checked: false,
  }));
  const decoys: Headline[] = sample(s, DECOYS[s.city], 4 - clues.length).map((text) => ({
    text, byline: chance(s, 0.7) ? 'Chaz Vandermeer' : 'Staff', shock: null, checked: false,
  }));
  const [lead, leadBody] = rivalNews ?? pick(s, LEADS[s.city]);
  const headlines = [...clues, ...decoys];
  return { lead, leadBody, headlines: sample(s, headlines, headlines.length), ad: pick(s, ADS[s.city]) };
}

function relevant(s: State, id: string): boolean {
  const shock = SHOCKS.find((x) => x.id === id)!;
  if (typeof shock.traffic !== 'object') return true;
  return s.shops.some((x) => (shock.traffic as Record<string, number>)[x.site] !== undefined);
}
