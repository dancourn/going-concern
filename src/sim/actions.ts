import { GEAR } from '../content/gear';
import { deed } from './standing';
import { modsOf } from './mods';
import { rateShift } from './market-mood';
import { bound } from './lease';
import { remember } from './wire';
import { CITIES } from '../content/cities';
import { MANAGERS, SITES } from '../content/sites';
import { isOpen, siteOpen, type Unlock } from '../content/levels';
import type { ManagerId, Shop, SiteId, State, SupplierId } from './types';
import { addLoan, allShops, debt, paymentFor, post } from './books';
import { WAGE, calendarMonth, clamp } from './market';
import { buyBackPrice, endPartnership } from './partners';
import type { CharacterId } from '../content/cast';

/** The moves you get each month. */
export const movesOf = (s: State): number => 3 + modsOf(s).moves;

export function useMove(s: State): void {
  if (s.phase !== 'plan') throw new Error(`Can't act during phase "${s.phase}"`);
  if (s.moves < 1) throw new Error('No moves left this month');
  s.moves -= 1;
}

export function requireOpen(s: State, what: Unlock): void {
  if (!isOpen(s, what)) throw new Error(`"${what}" isn't unlocked at level ${s.level}`);
}

export function requireCash(s: State, cost: number): void {
  if (s.cash < cost) throw new Error(`Needs $${cost}, have $${s.cash}`);
}

export function shopAt(s: State, site: SiteId): Shop {
  const shop = s.shops.find((x) => x.site === site);
  if (!shop) throw new Error(`No shop at ${site}`);
  return shop;
}

/** Changing the price is free, so it can be tried out. */
export function setPrice(s: State, site: SiteId, price: number): void {
  if (s.phase !== 'plan') throw new Error(`Can't change prices during "${s.phase}"`);
  shopAt(s, site).price = price;
}

export function setSupplier(s: State, site: SiteId, supplier: SupplierId): void {
  requireOpen(s, 'suppliers');
  if (bound(s, site, 'sausages')) throw new Error('The lease says who supplies Shop Six');
  useMove(s);
  shopAt(s, site).supplier = supplier;
}

export function hire(s: State, site: SiteId): void {
  requireOpen(s, 'crew');
  useMove(s);
  shopAt(s, site).staff += 1;
}

export const SEVERANCE = WAGE / 2;
export function letGo(s: State, site: SiteId): void {
  const shop = shopAt(s, site);
  if (shop.staff < 1) throw new Error('Nobody to let go');
  requireCash(s, SEVERANCE);
  useMove(s);
  shop.staff -= 1;
  remember(s, 'let-someone-go', site); deed(s, 'let-go', 'shark');
  post(s, { label: 'Severance', cash: -SEVERANCE, profit: -SEVERANCE, group: 'costs', why: 'Letting someone go costs half a month of wages. Hiring is easy to do and expensive to undo.' });
}

export const kitchenCost = (shop: Shop): number => Math.round((1700 * 1.55 ** (shop.kitchen - 1)) / 50) * 50;
export const looksCost = (shop: Shop): number => Math.round((1300 * 1.6 ** shop.looks) / 50) * 50;

export function upgrade(s: State, site: SiteId, kind: 'kitchen' | 'looks'): void {
  requireOpen(s, 'upgrades');
  const shop = shopAt(s, site);
  const cost = kind === 'kitchen' ? kitchenCost(shop) : looksCost(shop);
  requireCash(s, cost);
  useMove(s);
  shop[kind] += 1;
  shop.equipment += cost;
  post(s, { label: kind === 'kitchen' ? `${GEAR[shop.dish].name} upgrade` : 'Signage upgrade', cash: -cost, group: 'investing', why: "You swapped cash for equipment, so it isn't a loss today. It wears out a little every month, and that shows up as depreciation." });
}

export const ADVERTS = {
  flyers: { name: 'Flyers', cost: 250, buzz: 0.16 },
  billboard: { name: 'Billboard', cost: 1300, buzz: 0.55 },
} as const;

export function advertise(s: State, site: SiteId, kind: keyof typeof ADVERTS): void {
  requireOpen(s, 'ads');
  const ad = ADVERTS[kind];
  requireCash(s, ad.cost);
  useMove(s);
  const shop = shopAt(s, site);
  shop.buzz = Math.min(2.2, shop.buzz + ad.buzz);
  post(s, { label: ad.name, cash: -ad.cost, profit: -ad.cost, group: 'costs', why: 'Advertising pulls people past your stand, then fades by almost half each month. It only pays if you can serve who shows up.' });
}

export function openShop(s: State, site: SiteId): void {
  const def = SITES[site];
  if (def.city !== s.city) throw new Error(`${site} isn't in ${s.city}`);
  if (s.shops.some((x) => x.site === site)) throw new Error(`${site} is already open`);
  if (!siteOpen(s, site)) throw new Error(`${site} isn't unlocked at level ${s.level}`);
  requireCash(s, def.openCost);
  useMove(s);
  found(s, site);
}
/** Puts a new shop on its spot and pays for it. The better they know you in this city, the better it starts. */
export function found(s: State, site: SiteId): void {
  const def = SITES[site], known = s.shops[0]?.reputation ?? 0;
  s.shops.push({
    site, dish: 'dogs', price: 4.5 + Math.max(0, def.willingness), staff: 1, supplier: 'standard', kitchen: 1, looks: 0,
    reputation: 40 + Math.round(known * 0.2), buzz: 1.35, rent: def.rent, equipment: def.openCost, manager: null, shut: null, served: 0, last: null,
  });
  remember(s, 'opened-shop', site);
  post(s, { label: `Opened ${def.name}`, cash: -def.openCost, group: 'investing', why: 'Cash became a kitchen, a sign and a lease. Your net worth barely moved, but your safety cushion did.' });
}

export const resale = (shop: Shop): number => Math.round(shop.equipment / 2);
export function closeShop(s: State, site: SiteId): void {
  if (site === CITIES[s.city].first) throw new Error(`The first shop in ${s.city} can't be closed`);
  const shop = shopAt(s, site);
  useMove(s);
  s.shops = s.shops.filter((x) => x !== shop);
  if (s.ownerAt === site) s.ownerAt = s.shops[0]!.site;
  s.rival.reach[site] = 0;
  remember(s, 'closed-shop', site);
  post(s, { label: `Closed ${SITES[site].name}`, cash: resale(shop), profit: resale(shop) - shop.equipment, group: 'investing', why: "What you spent opening it is gone either way: that's a sunk cost. The only question was whether it would earn from here on." });
}

/** Below this, a month is too quiet to be worth opening for. */
export const QUIET = 0.5;
const seasonAt = (site: SiteId, month: number): number => SITES[site].season[calendarMonth(month)]!;
/** The next month in which it's busy enough to open again. */
export function reopens(s: State, site: SiteId): number {
  let month = s.month + 1;
  while (seasonAt(site, month) < QUIET) month += 1;
  return month;
}
export const canShut = (s: State, site: SiteId): boolean => !bound(s, site, 'always') && seasonAt(site, s.month) < QUIET;
/** Pulls the shutter down until the crowds are back. No sales, no wages, and half the rent. */
export function closeForSeason(s: State, site: SiteId): void {
  requireOpen(s, 'shutter');
  const shop = shopAt(s, site);
  if (shop.shut !== null) throw new Error(`${site} is already closed for the season`);
  if (!canShut(s, site)) throw new Error(`${site} is too busy to close this month`);
  useMove(s);
  shop.shut = reopens(s, site);
  remember(s, 'shut-for-winter', site);
}

export function workAt(s: State, site: SiteId): void {
  shopAt(s, site);
  useMove(s);
  s.ownerAt = site;
}

export const isHired = (s: State, id: ManagerId): boolean => allShops(s).some((x) => x.manager === id);

export function hireManager(s: State, site: SiteId, id: ManagerId): void {
  requireOpen(s, 'managers');
  const shop = shopAt(s, site);
  if (shop.manager) throw new Error(`${site} already has a manager`);
  if (MANAGERS[id].city !== s.city) throw new Error(`${MANAGERS[id].name} doesn't live in ${s.city}`);
  if (isHired(s, id)) throw new Error(`${MANAGERS[id].name} already works for you`);
  useMove(s);
  shop.manager = id;
  if (id === 'brenda') s.traits.shark += 1;
  if (id === 'gus') s.traits.champion += 1;
}

export function dismissManager(s: State, site: SiteId): void {
  const shop = shopAt(s, site);
  if (!shop.manager) throw new Error(`No manager at ${site}`);
  const pay = Math.round(MANAGERS[shop.manager].salary / 2);
  requireCash(s, pay);
  useMove(s);
  post(s, { label: `${MANAGERS[shop.manager].name} leaves`, cash: -pay, profit: -pay, group: 'costs', why: 'Half a month of salary to part ways.' });
  remember(s, 'manager-out', MANAGERS[shop.manager].name.toUpperCase());
  shop.manager = null;
}

/** Buys a partner's share back at today's price. The better you've done since, the more it costs. */
export function buyBack(s: State, who: CharacterId): void {
  useMove(s);
  endPartnership(s, who, buyBackPrice(s, who), "You bought back part of your own company, at today's price plus a tenth. Selling was quick. Undoing it costs whatever you've built since.");
}

export interface Offer { limit: number; rate: number; reason: string }

/** The bank lends against what you already earn. That's the joke, and also the rule. */
export function bankOffer(s: State): Offer {
  const recent = s.history.slice(-3);
  const average = recent.length === 0 ? 0 : recent.reduce((a, h) => a + h.profit, 0) / recent.length;
  const room = Math.max(0, average) * 9 * (0.4 + s.credit / 100) * modsOf(s).lend - debt(s) * 0.5;
  const limit = Math.floor(clamp(room, 0, 1000000) / 500) * 500;
  const rate = Math.round((0.07 + (100 - s.credit) * 0.0016 + rateShift(s) + modsOf(s).rate) * 1000) / 1000;
  const reason = limit >= 1000
    ? '"You don\'t seem to need money, so naturally we\'d love to give you some."'
    : average <= 0
      ? '"You need money. That\'s exactly the sort of person we worry about."'
      : '"Between what you earn and what you owe, there isn\'t room for more. Yet."';
  return { limit, rate, reason };
}

export function takeLoan(s: State, amount: number): void {
  requireOpen(s, 'bank');
  const offer = bankOffer(s);
  if (amount > offer.limit) throw new Error(`Bank limit is $${offer.limit}`);
  useMove(s);
  addLoan(s, { id: `bank-${s.month}-${s.moves}`, label: 'Bank loan', balance: amount, rate: offer.rate, payment: paymentFor(amount, offer.rate, 24) }, "Borrowed money isn't profit. You got cash and an equal debt, so your net worth didn't change.");
  remember(s, 'took-loan');
}

export function repay(s: State, loanId: string, amount: number): void {
  const loan = s.loans.find((l) => l.id === loanId);
  if (!loan) throw new Error(`No loan ${loanId}`);
  if (amount > loan.balance) throw new Error('Paying more than is owed');
  requireCash(s, amount);
  useMove(s);
  loan.balance -= amount;
  s.credit = clamp(s.credit + 3, 0, 100);
  post(s, { label: `Extra payment: ${loan.label}`, cash: -amount, group: 'finance', why: `Paying down debt is a guaranteed ${(loan.rate * 100).toFixed(1)}% return: that's the interest you'll never pay.` });
  s.loans = s.loans.filter((l) => l.balance > 0);
}

export function investigate(s: State, index: number): void {
  requireOpen(s, 'paper');
  const headline = s.paper.headlines[index];
  if (!headline) throw new Error(`No headline ${index}`);
  if (headline.checked) throw new Error('Already checked');
  useMove(s);
  headline.checked = true;
  if (headline.shock) remember(s, 'good-tip');
}
