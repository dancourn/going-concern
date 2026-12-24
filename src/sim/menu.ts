import { DISHES, DISH_IDS, TASTES, type Taste } from '../content/dishes';
import { isOpen } from '../content/levels';
import type { DishId, Shop, SiteId, State } from './types';
import { requireCash, requireOpen, shopAt, useMove } from './actions';
import { post } from './books';
import { chance, pick, random, sample } from './rng';
import { remember } from './wire';

export const hash = (text: string): number => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ (h >>> 15)) >>> 0; };
/** What this neighborhood thinks of a dish. It is dealt out once per game, so advice from a friend is worth nothing. In every group of dishes there is one they love. */
export function tasteOf(s: State, site: SiteId, dish: DishId): Taste {
  if (dish === 'dogs') return 'like';
  const group = DISH_IDS.filter((d) => DISHES[d].needs === DISHES[dish].needs).sort((a, b) => hash(`${s.tastes}${site}${a}`) - hash(`${s.tastes}${site}${b}`)), at = group.indexOf(dish);
  return at === 0 ? 'love' : at <= group.length / 3 + 0.5 ? 'like' : 'meh';
}
export const knows = (s: State, site: SiteId, dish: DishId): boolean => s.known[site].includes(dish);
export const dishesOpen = (s: State): DishId[] => DISH_IDS.filter((d) => DISHES[d].needs === null || isOpen(s, DISHES[d].needs));
/** What people here pay on top, for this dish, this month. */
export const pull = (s: State, site: SiteId, dish: DishId): number => DISHES[dish].worth + TASTES[tasteOf(s, site, dish)].worth - (dish === 'dogs' ? TASTES.like.worth : 0) + (s.craze?.dish === dish ? CRAZE : 0);
const CRAZE = 0.8;

export function learn(s: State, site: SiteId, dish: DishId): void { if (!knows(s, site, dish)) s.known[site].push(dish); }

export function serve(s: State, site: SiteId, dish: DishId): void {
  const shop = shopAt(s, site), x = DISHES[dish];
  if (!dishesOpen(s).includes(dish)) throw new Error(`${dish} isn't unlocked at level ${s.level}`);
  if (shop.dish === dish) throw new Error(`${site} already sells ${dish}`);
  requireCash(s, x.setup);
  useMove(s);
  shop.dish = dish; shop.equipment += x.setup; shop.buzz = Math.min(2.2, shop.buzz + 0.15);
  remember(s, 'new-dish', x.name.toUpperCase());
  post(s, { label: `Set up for ${x.name.toLowerCase()}`, cash: -x.setup, group: 'investing', why: 'New equipment. You still own it, so it is not a loss. Changing your mind every month would be.' });
}
/** Dishes nobody has tried here yet. */
export const untried = (s: State, site: SiteId): DishId[] => dishesOpen(s).filter((d) => !knows(s, site, d));
/** You stand in the queue and listen. */
export function askAround(s: State, site: SiteId): void {
  requireOpen(s, 'menu');
  const left = untried(s, site);
  if (left.length === 0) throw new Error(`Nothing left to ask about at ${site}`);
  useMove(s);
  for (const d of sample(s, left, Math.min(3, left.length))) learn(s, site, d);
}
export const loved = (s: State, shops: Shop[]): number => shops.filter((x) => x.last && tasteOf(s, x.site, x.dish) === 'love').length;

/** Every so often the whole city wants the same thing. */
export function turnCraze(s: State): void {
  if (!isOpen(s, 'menu')) return;
  if (s.craze && s.craze.left > 1) { s.craze.left -= 1; return; }
  const ended = s.craze !== null; s.craze = null;
  if (ended || !chance(s, 0.14)) return;
  s.craze = { dish: pick(s, dishesOpen(s)), left: 3 + Math.floor(random(s) * 3) };
  remember(s, 'craze', DISHES[s.craze.dish].name.toUpperCase());
}
