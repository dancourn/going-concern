import { SITES } from '../content/sites';
import { isOpen } from '../content/levels';
import { remember } from './wire';
import { MISHAPS } from '../content/mishaps';
import { addLoan, addToRates, debt, paymentFor, post } from './books';
import { chance, pick } from './rng';
import { clamp, trade } from './market';
import type { Shop, ShopMonth, SiteId, State, WorryId } from './types';

/** Something that is wrong right now, and what it costs you a month. */
export interface Worry { id: WorryId; site: SiteId | null; cost: number }

/** A till this short of a month's bills makes Marge nervous. */
const THIN = 0.6;
/** How bad each thing has to be, as a part of the shop's sales, before it's worth a word. */
const WORTH_SAYING = 0.12, SMALL = 300;
/** Below this, a street talks about you, and not kindly. */
export const BAD_NAME = 35;

/** What the wrong price, crew or name costs one shop a month, compared to getting only that right. */
function shopWorries(s: State, shop: Shop): Worry[] {
  if (shop.shut !== null) return [];
  const now = trade(s, shop, []), found: Worry[] = [];
  const say = (id: WorryId, better: ShopMonth, least = Math.max(SMALL, now.sales * WORTH_SAYING)): void => { const cost = Math.round(better.profit - now.profit); if (cost > least) found.push({ id, site: shop.site, cost }); };
  if (!shop.manager) {
    const prices = Array.from({ length: 32 }, (_, i) => trade(s, shop, [], 2.5 + i * 0.5)), best = prices.reduce((a, b) => (b.profit > a.profit ? b : a));
    say(best.price > shop.price ? 'cheap' : 'dear', best);
    if (isOpen(s, 'crew')) {
      const fewer = Array.from({ length: shop.staff }, (_, n) => trade(s, shop, [], shop.price, n)).reduce((a, b) => (b.profit > a.profit ? b : a), now);
      say('idle', fewer);
      say('queue', trade(s, shop, [], shop.price, shop.staff + 1), Math.max(SMALL * 2, now.sales * WORTH_SAYING * 2));
    }
    if (s.ownerAt !== shop.site) say('alone', trade({ ...s, ownerAt: shop.site }, shop, []));
  }
  if (shop.reputation < BAD_NAME) say('name', trade(s, { ...shop, reputation: 60 }, []), 0);
  if (now.profit < 0 && found.length === 0) found.push({ id: 'loser', site: shop.site, cost: -now.profit });
  return found;
}

/** What next month brings in or takes out if nothing changes, everything counted. Nothing to go by before the first month has ended. */
export function drift(s: State): number | null {
  if (!s.flows) return null;
  return s.flows.kept + s.shops.reduce((a, x) => a + (x.last ? trade(s, x, []).profit - x.last.profit : 0), 0);
}
/** How many months the cash lasts at this rate. */
export function runway(s: State): number {
  const d = drift(s);
  return d === null || d >= 0 ? Infinity : Math.max(0, s.cash) / -d;
}
/** Marge starts counting out loud here. */
export const SHORT = 4;

const payments = (s: State): number => s.loans.reduce((a, l) => a + Math.min(l.payment, l.balance), 0);

/** Everything that is wrong, worst first. Running out of money is always the worst. */
export function worries(s: State): Worry[] {
  const each = s.shops.flatMap((x) => shopWorries(s, x)), trading = s.shops.reduce((a, x) => a + (x.last?.profit ?? 0), 0), pays = payments(s), d = drift(s);
  const bills = s.shops.reduce((a, x) => a + (x.last ? x.last.rent + x.last.wages + x.last.managerPay : 0), 0) + pays;
  if (d !== null && pays > Math.max(0, trading) * 0.45) each.push({ id: 'debt', site: null, cost: pays });
  each.sort((a, b) => b.cost - a.cost);
  if (d !== null && runway(s) < SHORT) each.unshift({ id: 'burn', site: null, cost: Math.round(-d) });
  else if (d !== null && s.cash < bills * THIN) each.push({ id: 'thin', site: null, cost: 0 });
  return each;
}

/** Keeps count of what stayed wrong this month, how long that has been going on, and what it has cost so far. */
export function countWoes(s: State): Worry[] {
  const now = worries(s);
  for (const id of Object.keys(s.woes) as WorryId[]) if (!now.some((w) => w.id === id)) s.woes[id]!.row = 0;
  for (const id of new Set(now.map((w) => w.id))) {
    const x = (s.woes[id] ??= { row: 0, months: 0, cost: 0 });
    x.row += 1; x.months += 1; x.cost += now.filter((w) => w.id === id).reduce((a, w) => a + w.cost, 0);
  }
  return now;
}

/** What happens to people who let one thing go wrong for too long. */
export type Neglect = 'name' | 'queue' | 'debt' | 'alone';
/** Either something you let slide, or something that just broke. */
export type Blow = { id: Neglect; site: SiteId | null; cost: number } | { id: 'bill'; mishap: string; site: SiteId; cost: number; insured: boolean };
/** Months in a row before it hits. Marge says so one month earlier. */
export const FUSE: Record<Neglect, number> = { name: 3, queue: 4, debt: 5, alone: 4 };
const LAND: Record<Neglect, (s: State, shop: Shop) => number> = {
  name: (s, shop) => { s.spells.push({ label: 'The inspector\'s note in the window', good: false, left: 2, site: shop.site, mods: { passers: 0.6 } }); shop.reputation = clamp(shop.reputation + 6, 0, 100); return 0; },
  queue: (s, shop) => { shop.staff -= 1; s.staffSkill = Math.max(0.9, s.staffSkill - 0.02); return 0; },
  debt: (s) => { addToRates(s, 0.03); return Math.round(debt(s) * 0.03); },
  alone: (s, shop) => { const gone = Math.min(Math.max(0, s.cash), Math.round((shop.last!.sales * 0.12) / 10) * 10); post(s, { label: 'The till came up short', cash: -gone, profit: -gone, group: 'costs', why: 'Nobody was in charge, so nobody noticed. Somebody has to be responsible for the money, or nobody is.' }); return gone; },
};
/** The bank only squeezes people it has stopped trusting, and only somebody who works for you can walk out. */
const HITS: Record<Neglect, (s: State, shop: Shop | null) => boolean> = { name: () => true, queue: (_, x) => x!.staff > 0, debt: (s) => s.credit < 45, alone: (_, x) => x!.last !== null };
/** The first thing that has been wrong for too long lands now, and starts counting again. */
export function strike(s: State, now: readonly Worry[]): Blow | null {
  for (const id of Object.keys(FUSE) as Neglect[]) {
    const w = now.find((x) => x.id === id), shop = w?.site ? s.shops.find((x) => x.site === w.site)! : null;
    if (!w || (s.woes[id]?.row ?? 0) < FUSE[id] || !HITS[id](s, shop)) continue;
    s.woes[id]!.row = 0;
    const cost = LAND[id](s, shop ?? s.shops[0]!);
    remember(s, `blow-${id}`, w.site ? SITES[w.site].name : '');
    return { id, site: w.site, cost };
  }
  return mishap(s);
}

/** Things start breaking once there is something to break. */
const FROM = 5, ODDS = 0.18;
/** What one ordinary month sells, everywhere you are. */
const turnover = (s: State): number => s.shops.reduce((a, x) => a + (x.last?.sales ?? 0), 0);
/** Insurance costs a little more than it pays, on average. That is how they afford the building. */
export const premium = (s: State): number => Math.max(110, Math.round((turnover(s) * 0.05) / 10) * 10);
/** Something breaks, big or small, and somebody has to pay today. */
function mishap(s: State): Blow | null {
  const open = s.shops.filter((x) => x.shut === null && x.last !== null);
  if (s.month < FROM || open.length === 0 || !chance(s, ODDS)) return null;
  const x = pick(s, MISHAPS.filter((m) => !m.city || m.city === s.city)), site = pick(s, open).site, cost = Math.round((turnover(s) * x.size * 1.4) / 50) * 50;
  if (cost === 0) return null;
  if (!s.insured) repair(s, x.title, cost);
  remember(s, s.insured ? 'mishap-paid' : 'mishap', SITES[site].name);
  return { id: 'bill', mishap: x.id, site, cost, insured: s.insured };
}
/** Whatever you can't pay on the spot becomes a loan, on the terms of somebody who knows you have no choice. */
function repair(s: State, title: string, cost: number): void {
  const now = Math.min(cost, Math.max(0, s.cash)), later = cost - now;
  if (later > 0) addLoan(s, { id: `repair-${s.month}`, label: 'The repair bill', balance: later, rate: 0.24, payment: paymentFor(later, 0.24, 18) }, 'You had to pay today and had nothing today. That is the most expensive kind of money there is.');
  post(s, { label: title, cash: -cost, profit: -cost, group: 'costs', why: 'Something always breaks. You never know what or when, only that it will. That is what the money you *don\'t* spend is for.' });
}

/** What Marge should bring up now. She says a thing once, says it again if it's still wrong three months later, and always speaks up the month before it blows up. */
export function warning(s: State): { worry: Worry; threat: Neglect | null } | null {
  if (s.phase !== 'plan' || s.month < 3) return null;
  for (const worry of worries(s)) {
    const row = s.woes[worry.id]?.row ?? 0, said = s.memories[`warned-${worry.id}`], fuse = (Object.keys(FUSE) as Neglect[]).find((x) => x === worry.id) ?? null, due = fuse !== null && row === FUSE[fuse] - 1;
    if (said === s.month || row === 0 || (worry.id === 'thin' && row < 2)) continue;
    if (due || worry.id === 'burn' || said === undefined || s.month - said > 2) return { worry, threat: due ? fuse : null };
  }
  return null;
}
export const heed = (s: State, id: WorryId): void => { s.memories[`warned-${id}`] = s.month; };

/** The three things that cost you most over the whole game, for when it is over. */
export const sinkers = (s: State): { id: WorryId; months: number; cost: number }[] =>
  (Object.entries(s.woes) as [WorryId, { months: number; cost: number }][]).filter(([id]) => id !== 'burn' && id !== 'thin').map(([id, x]) => ({ id, months: x.months, cost: x.cost })).sort((a, b) => b.cost - a.cost).slice(0, 3);
