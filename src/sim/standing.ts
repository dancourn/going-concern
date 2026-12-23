import { OPPOSITE, RANKS, STANDING } from '../content/standing';
import type { Mods, State, Trait } from './types';

export const TRAIT_IDS: Trait[] = ['champion', 'builder', 'gambler', 'shark'];
/** 0 is nobody in particular, 3 is a legend. */
export const rankOf = (s: State, t: Trait): 0 | 1 | 2 | 3 => RANKS.filter((n) => s.traits[t] >= n).length as 0 | 1 | 2 | 3;
/** You are too famous for the opposite. This opens again if you change your ways. */
export const shutOut = (s: State, t: Trait): boolean => rankOf(s, OPPOSITE[t]) >= 2 && s.traits[OPPOSITE[t]] > s.traits[t];
/** Whether people who care about this will talk to you. */
export const welcome = (s: State, t: Trait, rank: 1 | 2 | 3): boolean => rankOf(s, t) >= rank && !shutOut(s, t);
/** What the city's opinion of you does to your business. A reputation you have turned your back on does nothing. */
export const standingMods = (s: State): Partial<Mods>[] => TRAIT_IDS.filter((t) => !shutOut(s, t)).flatMap((t) => STANDING[t].slice(0, rankOf(s, t)).map((x) => x.mods));
/** The way you play counts too, but the city only talks about the same thing every few months. */
export function deed(s: State, what: string, t: Trait): void {
  const last = s.memories[`deed-${what}`];
  if (last !== undefined && s.month - last < 4) return;
  s.memories[`deed-${what}`] = s.month; s.traits[t] += 1;
}
/** What the city has started calling you, and you haven't heard yet. Only the highest rank of each kind. */
export const newRanks = (s: State): { trait: Trait; rank: 1 | 2 | 3 }[] =>
  TRAIT_IDS.filter((t) => !shutOut(s, t)).flatMap((trait) => { const rank = rankOf(s, trait); return rank > 0 && s.memories[`rank-${trait}-${rank}`] === undefined ? [{ trait, rank: rank as 1 | 2 | 3 }] : []; });
/** You have heard it, and everything below it. */
export function heard(s: State, trait: Trait, rank: number): void { for (let r = 1; r <= rank; r++) s.memories[`rank-${trait}-${r}`] ??= s.month; }
