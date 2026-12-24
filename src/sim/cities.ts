import { CITIES } from '../content/cities';
import { MANAGERS, SITES } from '../content/sites';
import type { Shock } from '../content/news';
import type { Branch, CityId, ManagerId, Shop, State } from './types';
import { found, requireCash, requireOpen, useMove } from './actions';
import { post } from './books';
import { driftReputation, managerPlan, trade } from './market';
import { moodShock } from './market-mood';
import { printPaper } from './press';
import { remember } from './wire';

/** The crossing, once you've been there before. The first trip costs your first shop there instead. */
export const FARE = 500;
/** What equipment loses in a month. */
export const WEAR = 0.02;

export const branchIn = (s: State, city: CityId): Branch | null => s.branches.find((b) => b.city === city) ?? null;
/** Your shops in a city, whether you're there or not. */
export const shopsIn = (s: State, city: CityId): Shop[] => (city === s.city ? s.shops : (branchIn(s, city)?.shops ?? []));
/** What it takes to get there. */
export const passage = (s: State, to: CityId): number => (branchIn(s, to) ? FARE : SITES[CITIES[to].first].openCost);
/** Who could run this city while you're gone: the managers you have here. */
export const deputies = (s: State): ManagerId[] => s.shops.flatMap((x) => x.manager ?? []);

/** Leaves the city you're in to one of its managers, and crosses to another. The first time, you open your first shop there. */
export function sail(s: State, to: CityId, deputy: ManagerId): void {
  requireOpen(s, 'costa');
  if (to === s.city) throw new Error(`Already in ${to}`);
  if (!deputies(s).includes(deputy)) throw new Error(`${MANAGERS[deputy].name} doesn't work in ${s.city}`);
  const back = branchIn(s, to), cost = passage(s, to);
  requireCash(s, cost);
  useMove(s);
  s.branches = [...s.branches.filter((b) => b !== back), { city: s.city, shops: s.shops, deputy, sent: 0, months: 0, trouble: null }];
  s.city = to;
  s.shops = back?.shops ?? [];
  if (back) s.memories['away'] = back.months; // the people there will have something to say about it
  if (back) post(s, { label: `Passage to ${CITIES[to].name}`, cash: -cost, profit: -cost, group: 'other', why: 'One ticket, one way. Your luggage travels on your lap.' });
  else found(s, CITIES[to].first);
  s.ownerAt = CITIES[to].first;
  remember(s, 'sailed', CITIES[to].name.toUpperCase());
  s.paper = { ...printPaper(s, null), bet: s.paper.bet, last: s.paper.last }; // whatever you got ready for still counts
}

const troubleShock = (b: Branch): Shock[] => (b.trouble ? [{ id: 'trouble', result: b.trouble.what, traffic: 1 - b.trouble.cut }] : []);
/** What a month brings in a city you aren't in, with this deputy in charge. Changes nothing. */
function month(s: State, b: Branch): { shop: Shop; plan: { price: number; staff: number }; result: ReturnType<typeof trade> }[] {
  const away: State = { ...s, city: b.city, shops: b.shops }, shocks = [...moodShock(s), ...troubleShock(b)];
  return b.shops.map((shop) => { const plan = managerPlan(away, shop, shop.manager ?? b.deputy); return { shop, plan, result: trade(away, { ...shop, ...plan }, shocks) }; });
}
/** A deputy keeps part of what the city earned, and none of what it lost. */
const share = (deputy: ManagerId, profit: number): number => Math.round(Math.max(0, profit) * MANAGERS[deputy].share);

/** What would reach you this month if you left the city you're in to this manager. */
export function forecast(s: State, to: CityId, deputy: ManagerId): number {
  const gone: State = { ...s, city: to, shops: [], ownerAt: CITIES[to].first };
  const profit = month(gone, { city: s.city, shops: s.shops, deputy, sent: 0, months: 0, trouble: null }).reduce((a, x) => a + x.result.profit, 0);
  return profit - share(deputy, profit);
}

/** A month in a city you aren't in. The deputy runs it their way, keeps a share and sends you the rest. */
export function runBranch(s: State, b: Branch): void {
  const name = CITIES[b.city].name, boss = MANAGERS[b.deputy].name;
  let sales = 0, costs = 0, wear = 0;
  for (const { shop, plan, result } of month(s, b)) {
    Object.assign(shop, plan, { last: result, served: shop.served + result.sold });
    sales += result.sales; costs += result.sales - result.profit;
    const worn = Math.round(shop.equipment * WEAR); shop.equipment -= worn; wear += worn;
    driftReputation(s, shop, result);
  }
  const cut = share(b.deputy, sales - costs);
  post(s, { label: `Sales in ${name}`, cash: sales, profit: sales, group: 'away', flow: 'home', why: `${boss} kept the lights on while you were gone.${b.trouble ? ` ${b.trouble.what} That costs you customers until you go back.` : ''}` });
  post(s, { label: `Costs in ${name}`, cash: -costs, profit: -costs, group: 'away', flow: 'home', why: 'Food, wages and rent over there. A business you never look at still has all of its bills.' });
  post(s, { label: `Wear and tear in ${name}`, profit: -wear, group: 'away', why: 'Depreciation. Grills get older whether you watch them or not.' });
  if (cut > 0) post(s, { label: `${boss}'s share`, cash: -cut, profit: -cut, group: 'away', flow: 'home', why: `${boss} keeps ${Math.round(MANAGERS[b.deputy].share * 100)}% of the profit for running a whole city. It costs you money, and it buys you a month of your own time.` });
  b.sent = sales - costs - cut;
  b.months += 1;
}
