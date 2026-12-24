import { MANAGERS, SITES } from '../content/sites';
import { supplierOf } from '../content/suppliers';
import { DISHES, climateIn } from '../content/dishes';
import { modsOf } from './mods';
import { pull } from './menu';
import { TOLL, bound } from './lease';
import { SHOCKS, type Shock } from '../content/news';
import { moodShock } from './market-mood';
import { hasPartner } from './partners';
import type { ManagerId, Rival, Shop, ShopMonth, SiteId, State } from './types';

export const WAGE = 1700;
export const calendarMonth = (month: number): number => (month + 1) % 12; // month 1 is March (index 2)

/** What a typical passer-by thinks a hot dog here is worth. */
export const fairPrice = (reputation: number, site: SiteId): number =>
  3.6 + (reputation / 100) * 3 + SITES[site].willingness;

const PICKINESS = 0.9;
const appeal = (worth: number, price: number): number => Math.exp((worth - price) / PICKINESS);

export const activeShocks = (s: State): Shock[] => [
  ...moodShock(s),
  ...s.paper.headlines.flatMap((h) => {
    if (h.shock === null) return [];
    const shock = SHOCKS.find((x) => x.id === h.shock);
    if (!shock) throw new Error(`Unknown shock ${h.shock}`);
    return [shock];
  }),
];

export function unitCost(s: State, shop: Shop): number {
  const waste = shop.manager ? MANAGERS[shop.manager].waste : 1;
  return supplierOf(shop).cost * DISHES[shop.dish].cost * modsOf(s, shop.site).cost * s.ingredientDeal * waste * (hasPartner(s, 'delphine') ? 0.94 : 1);
}

export const rentOf = (s: State, shop: Shop): number => Math.round(shop.rent * modsOf(s, shop.site).rent * (1 - (shop.manager ? MANAGERS[shop.manager].rentCut : 0)) * (hasPartner(s, 'lorraine') ? 0.88 : 1));

export function crewCapacity(s: State, shop: Shop, staff = shop.staff): number {
  const manager = shop.manager ? MANAGERS[shop.manager] : null;
  const ownerHere = s.ownerAt === shop.site;
  const people = staff + (ownerHere ? 1 : 0) + (manager ? 0.7 : 0);
  const supervised = ownerHere || manager !== null;
  return Math.round(people * DISHES[shop.dish].speed * modsOf(s, shop.site).speed * (780 + 120 * shop.kitchen) * s.staffSkill * (manager?.output ?? 1) * (supervised ? 1 : 0.75));
}

const trafficMult = (shock: Shock, site: SiteId): number =>
  typeof shock.traffic === 'number' ? shock.traffic : (shock.traffic?.[site] ?? 1);

const product = (xs: number[]): number => xs.reduce((a, b) => a * b, 1);

/** What a shop faces this month, whatever it charges and however many people work there. */
function outlook(s: State, shop: Shop, shocks: Shock[]) {
  const site = SITES[shop.site], mods = modsOf(s, shop.site), dish = DISHES[shop.dish], weather = climateIn(dish.climate, calendarMonth(s.month));
  const factors = [
    { label: 'Time of year', mult: site.season[calendarMonth(s.month)]! },
    { label: 'Buzz and signage', mult: shop.buzz * (1 + 0.1 * shop.looks) },
    ...(weather === 1 ? [] : [{ label: `${dish.name} at this time of year`, mult: weather }]),
    ...(mods.passers === 1 ? [] : [{ label: 'What you have built, and what is going on', mult: mods.passers }]),
    ...shocks.filter((x) => trafficMult(x, shop.site) !== 1).map((x) => ({ label: x.result, mult: trafficMult(x, shop.site) })),
  ];
  return {
    factors, passers: Math.round(site.traffic * product(factors.map((f) => f.mult))),
    worth: fairPrice(shop.reputation, shop.site) + pull(s, shop.site, shop.dish) + mods.worth + (shop.dish === 'dogs' ? mods.purist : 0), them: s.rival.reach[shop.site] * appeal(fairPrice(s.rival.quality, shop.site), s.rival.price),
    unitCost: unitCost(s, shop) * product(shocks.map((x) => x.ingredients ?? 1)), wage: WAGE * mods.wages * product(shocks.map((x) => x.wages ?? 1)),
    managerPay: shop.manager ? Math.round(MANAGERS[shop.manager].salary * mods.pay) : 0, rent: rentOf(s, shop), toll: bound(s, shop.site, 'share') ? TOLL : 0,
  };
}
type Outlook = ReturnType<typeof outlook>;

/** What comes of it at this price, with this many staff who can serve this many people. */
function sell(o: Outlook, capacity: number, price: number, staff: number) {
  const you = appeal(o.worth, price), all = 1 + you + o.them, wanted = Math.round((o.passers * you) / all), sold = Math.min(wanted, capacity);
  const sales = Math.round(sold * price), ingredients = Math.round(sold * o.unitCost), wages = Math.round(staff * o.wage), rent = o.rent + Math.round(sales * o.toll);
  return { wanted, rivalTook: Math.round((o.passers * o.them) / all), sold, turnedAway: wanted - sold, sales, ingredients, wages, rent, profit: sales - ingredients - wages - o.managerPay - rent };
}

/** Closed for the season, a shop sells nothing, pays nobody, and owes this part of the rent. */
export const SHUT_RENT = 0.5;
/** One month of trading for one shop. Pure: reads the state, changes nothing. */
export function trade(s: State, shop: Shop, shocks: Shock[], price = shop.price, staff = shop.staff): ShopMonth {
  const { factors, passers, unitCost, managerPay, rent, ...o } = outlook(s, shop, shocks);
  if (shop.shut !== null) { const half = Math.round(rent * SHUT_RENT); return { passers, factors, wanted: 0, rivalTook: 0, capacity: 0, sold: 0, turnedAway: 0, price, unitCost, sales: 0, ingredients: 0, wages: 0, managerPay: 0, rent: half, profit: -half }; }
  const capacity = crewCapacity(s, shop, staff);
  return { passers, factors, capacity, price, unitCost, managerPay, ...sell({ ...o, factors, passers, unitCost, managerPay, rent }, capacity, price, staff) };
}

/** Whoever is in charge sets price and staffing for a normal month. They don't read the paper. */
export function managerPlan(s: State, shop: Shop, boss: ManagerId): { price: number; staff: number } {
  const o = outlook(s, shop, []);
  let best = { price: shop.price, staff: shop.staff, profit: -Infinity };
  for (let staff = 0; staff <= 14; staff++) {
    const capacity = crewCapacity(s, shop, staff);
    for (let price = 2.5; price <= 18; price += 0.25) {
      const { profit } = sell(o, capacity, price, staff);
      if (profit > best.profit) best = { price, staff, profit };
    }
  }
  return { price: best.price + MANAGERS[boss].priceNudge, staff: best.staff };
}

export function driftReputation(s: State, shop: Shop, m: ShopMonth): void {
  const service = m.wanted === 0 ? 1 : m.sold / m.wanted;
  const manager = shop.manager ? MANAGERS[shop.manager].reputation : 0;
  const { rep, fade } = modsOf(s, shop.site), target = supplierOf(shop).quality * 0.72 + service * 28 + manager + rep;
  shop.reputation = clamp(shop.reputation + (target - shop.reputation) * 0.22, 0, 100);
  shop.buzz = 1 + (shop.buzz - 1) * (1 - 0.4 * fade);
}

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Hot dogs you must sell to cover this shop's fixed costs. */
export function breakEven(s: State, shop: Shop): number | null {
  const margin = shop.price - unitCost(s, shop);
  if (margin <= 0) return null;
  const manager = shop.manager ? MANAGERS[shop.manager] : null;
  const fixed = shop.staff * WAGE + rentOf(s, shop) + (manager?.salary ?? 0);
  return Math.ceil(fixed / margin);
}

export const rivalOpenAt = (r: Rival, site: SiteId): boolean => r.reach[site] > 0;
