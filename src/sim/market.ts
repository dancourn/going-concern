import { MANAGERS, SITES, SUPPLIERS } from '../content/sites';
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
  return SUPPLIERS[shop.supplier].cost * s.ingredientDeal * waste * (hasPartner(s, 'delphine') ? 0.94 : 1);
}

export const rentOf = (s: State, shop: Shop): number => Math.round(shop.rent * (1 - (shop.manager ? MANAGERS[shop.manager].rentCut : 0)) * (hasPartner(s, 'lorraine') ? 0.88 : 1));

export function crewCapacity(s: State, shop: Shop, staff = shop.staff): number {
  const manager = shop.manager ? MANAGERS[shop.manager] : null;
  const ownerHere = s.ownerAt === shop.site;
  const people = staff + (ownerHere ? 1 : 0) + (manager ? 0.7 : 0);
  const supervised = ownerHere || manager !== null;
  return Math.round(people * (780 + 120 * shop.kitchen) * s.staffSkill * (manager?.output ?? 1) * (supervised ? 1 : 0.75));
}

const trafficMult = (shock: Shock, site: SiteId): number =>
  typeof shock.traffic === 'number' ? shock.traffic : (shock.traffic?.[site] ?? 1);

const product = (xs: number[]): number => xs.reduce((a, b) => a * b, 1);

/** Closed for the season, a shop sells nothing, pays nobody, and owes this part of the rent. */
export const SHUT_RENT = 0.5;
/** One month of trading for one shop. Pure: reads the state, changes nothing. */
export function trade(s: State, shop: Shop, shocks: Shock[], price = shop.price, staff = shop.staff): ShopMonth {
  const site = SITES[shop.site];
  const factors = [
    { label: 'Time of year', mult: site.season[calendarMonth(s.month)]! },
    { label: 'Buzz and signage', mult: shop.buzz * (1 + 0.1 * shop.looks) },
    ...shocks.filter((x) => trafficMult(x, shop.site) !== 1).map((x) => ({ label: x.result, mult: trafficMult(x, shop.site) })),
  ];
  const passers = Math.round(site.traffic * product(factors.map((f) => f.mult)));
  if (shop.shut !== null) { const rent = Math.round(rentOf(s, shop) * SHUT_RENT); return { passers, factors, wanted: 0, rivalTook: 0, capacity: 0, sold: 0, turnedAway: 0, price, unitCost: unitCost(s, shop), sales: 0, ingredients: 0, wages: 0, managerPay: 0, rent, profit: -rent }; }

  const you = appeal(fairPrice(shop.reputation, shop.site), price);
  const them = s.rival.reach[shop.site] * appeal(fairPrice(s.rival.quality, shop.site), s.rival.price);
  const wanted = Math.round((passers * you) / (1 + you + them));
  const rivalTook = Math.round((passers * them) / (1 + you + them));

  const capacity = crewCapacity(s, shop, staff);
  const sold = Math.min(wanted, capacity);
  const manager = shop.manager ? MANAGERS[shop.manager] : null;
  const cost = unitCost(s, shop) * product(shocks.map((x) => x.ingredients ?? 1));

  const sales = Math.round(sold * price);
  const ingredients = Math.round(sold * cost);
  const wages = Math.round(staff * WAGE * product(shocks.map((x) => x.wages ?? 1)));
  const rent = rentOf(s, shop);
  const managerPay = manager?.salary ?? 0;
  return {
    passers, factors, wanted, rivalTook, capacity, sold, turnedAway: wanted - sold, price, unitCost: cost,
    sales, ingredients, wages, managerPay, rent, profit: sales - ingredients - wages - managerPay - rent,
  };
}

/** Whoever is in charge sets price and staffing for a normal month. They don't read the paper. */
export function managerPlan(s: State, shop: Shop, boss: ManagerId): { price: number; staff: number } {
  let best = { price: shop.price, staff: shop.staff, profit: -Infinity };
  for (let staff = 0; staff <= 14; staff++) {
    for (let price = 2.5; price <= 18; price += 0.25) {
      const { profit } = trade(s, shop, [], price, staff);
      if (profit > best.profit) best = { price, staff, profit };
    }
  }
  return { price: best.price + MANAGERS[boss].priceNudge, staff: best.staff };
}

export function driftReputation(shop: Shop, m: ShopMonth): void {
  const service = m.wanted === 0 ? 1 : m.sold / m.wanted;
  const manager = shop.manager ? MANAGERS[shop.manager].reputation : 0;
  const target = SUPPLIERS[shop.supplier].quality * 0.72 + service * 28 + manager;
  shop.reputation = clamp(shop.reputation + (target - shop.reputation) * 0.22, 0, 100);
  shop.buzz = 1 + (shop.buzz - 1) * 0.6;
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
