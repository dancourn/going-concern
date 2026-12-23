import { BUILDS, PLOT_COST, SIZES } from '../content/land';
import { CONTROL, modsOf } from './mods';
import { isOpen } from '../content/levels';
import type { BuildId, Plot, State } from './types';
import { requireCash, requireOpen, useMove } from './actions';
import { buyHolding, post } from './books';
import { calendarMonth } from './market';
import { deed } from './standing';
import { remember } from './wire';

export const nextPlot = (s: State): number | null => PLOT_COST[s.land.length] ?? null;
/** How big a building may get. */
export const biggest = (s: State): number => (isOpen(s, 'estates') ? 3 : isOpen(s, 'bigger') ? 2 : 1);
export const growCost = (x: Plot): number => x.cost * (x.size === 1 ? 1.5 : 3);
const spent = (x: Plot): number => x.cost * [1, 2.5, 5.5][x.size - 1]!;
/** What one plot brings in this month. */
export const landPays = (s: State, x: Plot): number => Math.round(spent(x) * BUILDS[x.build].yield * (BUILDS[x.build].season?.[calendarMonth(s.month)] ?? 1) * modsOf(s).land);

export function build(s: State, what: BuildId): void {
  requireOpen(s, 'land');
  const cost = nextPlot(s);
  if (cost === null) throw new Error('No land left');
  requireCash(s, cost);
  useMove(s);
  deed(s, 'built', 'builder');
  const at = s.land.length;
  s.land.push({ build: what, size: 1, cost });
  buyHolding(s, `land-${at}`, BUILDS[what].name, cost, 'Cash became land with something on it. You own it, so you are exactly as rich as before, and a good deal less able to pay the rent.');
  remember(s, 'built', BUILDS[what].name.toUpperCase());
}
export function enlarge(s: State, at: number): void {
  const x = s.land[at];
  if (!x) throw new Error(`Nothing on plot ${at}`);
  if (x.size >= biggest(s)) throw new Error(`Plot ${at} can't get bigger yet`);
  const cost = growCost(x), held = s.holdings.find((h) => h.id === `land-${at}`)!;
  requireCash(s, cost);
  useMove(s);
  x.size = (x.size + 1) as Plot['size']; held.book += cost;
  post(s, { label: `${SIZES[x.size - 1]} ${BUILDS[x.build].name.toLowerCase()}`, cash: -cost, group: 'investing', why: 'More of what you already have. You own that too.' });
  remember(s, 'built', BUILDS[x.build].name.toUpperCase());
}
/** What the streets he used to own pay you every month, once his company is yours. */
export const CROWN = 250000;
/** The month's money from everything that isn't a stand. */
export function collectLand(s: State): void {
  s.land.forEach((x) => { const pays = landPays(s, x), name = BUILDS[x.build].name; if (pays > 0) post(s, { label: name, cash: pays, profit: pays, group: 'land', flow: 'land', why: 'Money that turned up while you were doing something else. This is why people buy land.' }); });
  const crown = CROWN * (s.memories['tore-leases'] !== undefined ? 0.4 : s.memories['kept-leases'] !== undefined ? 1.6 : 1);
  if (s.stake >= CONTROL) post(s, { label: 'Worthington Holdings', cash: crown, profit: crown, group: 'land', flow: 'land', why: 'Half the walls in two cities used to pay Sterling. Now they pay you.' });
}
