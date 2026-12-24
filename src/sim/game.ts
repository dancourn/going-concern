import { MANAGERS, SITES } from '../content/sites';
import { CALLS, EVENTS, eventBy } from '../content/visitors';
import { canSay, costOf, type GameEvent } from '../content/events';
import { STORY } from '../content/story';
import { GONE } from '../content/bonds';
import { welcome } from './standing';
import { CAST } from '../content/cast';
import { FIRSTS } from '../content/firsts';
import { LEVELS, goalMet, isOpen } from '../content/levels';
import type { FlowId, Paper, Report, Scene, SiteId, State } from './types';
import { allShops, debt, netWorth, paymentFor, post } from './books';
import { WEAR, runBranch } from './cities';
import { OUTFITS } from '../content/outfits';
import { turnMarket } from './market-mood';
import { remember } from './wire';
import { hasPartner } from './partners';
import { startPitch } from './scenes/pitch';
import { startPoker } from './scenes/poker';
import { startRepo } from './scenes/repo';
import { countWoes, premium, sinkers, strike, type Blow } from './worries';
import { startTax, taxDue } from './scenes/tax';
import { startContract } from './scenes/contract';
import { REVIEW, USUAL, bound } from './lease';
import { movesOf } from './actions';
import { modsOf } from './mods';
import { learn, turnCraze } from './menu';
import { collectLand } from './estate';
import { payDividends, turnStocks } from './exchange';
import { ideasLeft, startIdea } from './scenes/idea';
import { startRush } from './scenes/rush';
import { DISHES } from '../content/dishes';
import { STOCKS, STOCK_IDS } from '../content/stocks';
import { activeShocks, calendarMonth, clamp, driftReputation, managerPlan, trade } from './market';
import { outcomes, printPaper, settle } from './press';
import { rivalMove, scoreRival } from './rival';
import { chance, pick } from './rng';
import { margeSays } from './marge';

export const LIVING = 700;

const SITE_IDS = Object.keys(SITES) as SiteId[];
/** What a game starts with besides the cart. */
export const freshStart = (seed: number): Pick<State, 'tastes' | 'known' | 'craze' | 'ideas' | 'ideasDue' | 'spells' | 'land' | 'stocks' | 'gains' | 'stake' | 'rushBest'> => ({
  tastes: seed, known: Object.fromEntries(SITE_IDS.map((id) => [id, ['dogs']])) as State['known'], craze: null, ideas: [], ideasDue: 0, spells: [], land: [],
  stocks: Object.fromEntries(STOCK_IDS.map((id) => [id, { price: STOCKS[id].start, fair: STOCKS[id].start, past: [STOCKS[id].start], shares: 0, paid: 0 }])) as State['stocks'], gains: 0, stake: 0, rushBest: 0,
});

/** What a game starts with since you can lose it. */
export const clean = (): Pick<State, 'woes' | 'towed' | 'over' | 'chest' | 'desk'> => ({ woes: {}, towed: null, over: null, chest: { opened: 0, streak: 0 }, desk: {} });

/** Before anything was ever printed. */
export const BLANK: Paper = { lead: '', leadBody: '', pic: 'paper', headlines: [], ad: '', stake: 0, bet: null, last: [], printed: {} };

export function newGame(seed: number, now: number): State {
  const s: State = {
    version: 7, ...freshStart(seed), ...clean(), level: 1, leveled: 1, waits: false, rng: seed, month: 1, phase: 'plan', moves: 3, cash: 1800, openingCash: 1800,
    city: 'lowside', branches: [],
    shops: [{ site: 'corner', dish: 'dogs', price: 3, staff: 0, supplier: 'standard', kitchen: 1, looks: 0, reputation: 45, buzz: 1, rent: SITES.corner.rent, equipment: 2400, manager: null, shut: null, served: 0, last: null }],
    ownerAt: 'corner',
    loans: [{ id: 'morty', label: "Morty's debt", balance: 12000, rate: 0.14, payment: paymentFor(12000, 0.14, 48) }],
    receivables: [], holdings: [], partners: [], taxable: 0, credit: 42, insured: false, ingredientDeal: 1, staffSkill: 1,
    traits: { shark: 0, builder: 0, gambler: 0, champion: 0 },
    memories: {}, eventsSeen: {}, event: null, scene: null, wire: [], market: { mood: 'calm', left: 0 }, outfit: 'you-wrinkled',
    rival: { price: 5.5, quality: 62, reach: { corner: 0, station: 0, plaza: 0, stadium: 0, diner: 0, boardwalk: 0, sands: 0, port: 0, hotel: 0, pier: 0 }, grudge: 0, lessons: [], losingStreak: 0, returnsOn: null, defeats: 0 },
    paper: BLANK,
    ledger: [], flows: null, report: null, history: [], firsts: {}, newFirsts: [], lastSeen: now,
  };
  s.paper = printPaper(s, ['Local hot dog legend Morty dies owing everyone', 'Cart, debts and one "lucky" spatula pass to a relative nobody had heard of.', 'hotdog']);
  return s;
}

export function collectFirsts(s: State): void {
  for (const f of FIRSTS) {
    if (s.firsts[f.id] === undefined && f.when(s)) {
      s.firsts[f.id] = s.month;
      s.newFirsts.push(f.id);
    }
  }
}

export function choose(s: State, index: number): string {
  if (s.event === null) throw new Error('Nobody is waiting for an answer');
  const event = eventBy(s.event);
  const choice = event.choices[index];
  if (!choice) throw new Error(`Event ${event.id} has no choice ${index}`);
  if (!canSay(s, choice)) throw new Error(`Only somebody else could say "${choice.label}"`);
  if (s.cash < costOf(s, choice) && costOf(s, choice) > 0) throw new Error(`Can't afford "${choice.label}"`);
  const outcome = choice.run(s);
  s.eventsSeen[event.id] = s.month;
  s.event = null;
  s.phase = 'plan';
  collectFirsts(s);
  return outcome;
}

export function endMonth(s: State): Report {
  if (s.phase !== 'plan') throw new Error(`Can't end the month during "${s.phase}"`);
  const shocks = activeShocks(s), before = sumProfit(s);
  const shops: Report['shops'] = [];
  let yourSales = 0;
  let hisSales = 0;

  for (const shop of s.shops) {
    if (shop.manager) Object.assign(shop, managerPlan(s, shop, shop.manager));
    const m = trade(s, shop, shocks);
    const name = SITES[shop.site].name;
    shop.last = m;
    shop.served += m.sold;
    if (m.sold > 0) learn(s, shop.site, shop.dish);
    shops.push({ site: shop.site, result: m });
    if (s.rival.reach[shop.site] > 0) { yourSales += m.sold; hisSales += m.rivalTook; }

    post(s, { label: `Sales at ${name}`, cash: m.sales, profit: m.sales, group: 'sales', flow: 'customers', why: `${m.sold.toLocaleString()} ${DISHES[shop.dish].unit} at $${m.price.toFixed(2)}.${m.turnedAway > 0 ? ` Another ${m.turnedAway.toLocaleString()} people wanted one, but you could only make ${m.capacity.toLocaleString()}.` : ''}` });
    post(s, { label: `Ingredients, ${name}`, cash: -m.ingredients, profit: -m.ingredients, group: 'costs', flow: 'supplier', why: `$${m.unitCost.toFixed(2)} for each one. A variable cost: sell more, pay more.` });
    if (m.wages > 0) post(s, { label: `Wages, ${name}`, cash: -m.wages, profit: -m.wages, group: 'costs', flow: 'wages', why: `${shop.staff} staff at about $${Math.round(m.wages / shop.staff).toLocaleString()}. Due whether they're busy or not.` });
    if (shop.manager && m.managerPay > 0) post(s, { label: `${MANAGERS[shop.manager].name}'s salary`, cash: -m.managerPay, profit: -m.managerPay, group: 'costs', flow: 'wages', why: 'The price of not having to be there yourself.' });
    post(s, { label: `Rent, ${name}`, cash: -m.rent, profit: -m.rent, group: 'costs', flow: 'rent', why: bound(s, shop.site, 'share') ? 'A tenth of your sales is in here, on top of the rent. Sterling calls it a token of partnership. You signed it.' : shop.shut === null ? 'A fixed cost: the same in a great month or a terrible one.' : 'Closed for the season, and still half the rent. That is the price of keeping the spot.' });

    const wear = Math.round(shop.equipment * WEAR);
    shop.equipment -= wear;
    post(s, { label: `Wear and tear, ${name}`, profit: -wear, group: 'costs', why: "Depreciation. No cash left your pocket this month, but your equipment is worth a bit less, so it counts against profit." });
    driftReputation(s, shop, m);
    if (hasPartner(s, 'zane')) shop.buzz += 0.1;
  }

  const living = Math.round(LIVING * modsOf(s).living);
  if (living > 0) post(s, { label: 'Your rent and ramen', cash: -living, profit: -living, group: 'costs', flow: 'living', why: 'You also need to live somewhere.' });
  for (const b of s.branches) runBranch(s, b);
  collectLand(s);
  payDividends(s);
  if (s.insured) post(s, { label: 'Insurance', cash: -premium(s), profit: -premium(s), group: 'costs', flow: 'living', why: 'A small certain loss, so you never have a huge surprise one.' });

  settle(s);

  for (const loan of s.loans) {
    const interest = Math.round((loan.balance * loan.rate) / 12);
    const principal = Math.min(loan.payment - interest, loan.balance);
    loan.balance -= principal;
    post(s, { label: `Interest, ${loan.label}`, cash: -interest, profit: -interest, group: 'finance', flow: 'bank', why: `The cost of owing money: ${(loan.rate * 100).toFixed(1)}% a year.` });
    post(s, { label: `Repaid, ${loan.label}`, cash: -principal, group: 'finance', flow: 'bank', why: "Paying back what you borrowed uses cash but isn't a cost. Your debt shrinks by the same amount." });
  }
  s.loans = s.loans.filter((l) => l.balance > 0);

  for (const r of s.receivables.filter((x) => x.due <= s.month)) {
    post(s, { label: `${r.from} finally paid`, cash: r.amount, group: 'sales', why: 'You counted this as profit when you did the work. The cash only turned up now.' });
    remember(s, 'got-paid');
  }
  s.receivables = s.receivables.filter((x) => x.due > s.month);

  const profitSoFar = sumProfit(s);
  for (const p of profitSoFar > 0 ? s.partners : []) {
    const cut = Math.round(profitSoFar * p.share * 0.5), name = CAST[p.who].name.split(' ').at(p.who === 'rudy' ? -1 : 0)!;
    post(s, { label: `${name}'s dividend`, cash: -cut, capital: -cut, group: 'finance', flow: 'partners', why: `${name} owns ${Math.round(p.share * 100)}% of the business. Half that share of the profit is paid out, for as long as they own it.` });
  }
  s.taxable += s.ledger.filter((e) => e.group !== 'tax').reduce((a, e) => a + e.profit, 0);

  if (s.city === 'lowside') scoreRival(s, yourSales, hisSales);
  s.credit = clamp(s.credit + (s.cash >= 0 ? 1.2 : -8) - (debt(s) > 6 * Math.max(1000, yourMonthlySales(s)) ? 1 : 0), 0, 100);

  const report: Report = {
    month: s.month, entries: s.ledger, opening: s.openingCash, closing: s.cash, profit: sumProfit(s), made: sumProfit(s) - before, shops,
    shocks: shocks.map((x) => x.result), marge: '',
  };
  report.marge = margeSays(report);
  s.report = report;
  s.flows = moneyMap(s);
  s.ledger = [];
  s.openingCash = s.cash;
  s.history.push({ month: s.month, cash: s.cash, profit: report.profit, made: report.made, netWorth: netWorth(s) });
  s.phase = 'report';
  collectFirsts(s);
  return report;
}

const sumProfit = (s: State): number => s.ledger.reduce((a, e) => a + e.profit, 0);
const yourMonthlySales = (s: State): number => allShops(s).reduce((a, x) => a + (x.last?.sales ?? 0), 0);
const FLOWING: Exclude<FlowId, 'kept'>[] = ['customers', 'home', 'land', 'supplier', 'rent', 'wages', 'bank', 'living', 'partners'];
/** The month's money by who it came from and who it went to. What is left is what you kept. */
function moneyMap(s: State): Record<FlowId, number> {
  const net = (id: FlowId): number => s.ledger.reduce((a, e) => a + (e.flow === id ? e.cash : 0), 0);
  const [customers, home, land, supplier, rent, wages, bank, living, partners] = FLOWING.map(net) as [number, number, number, number, number, number, number, number, number];
  return { customers, home, land, supplier: -supplier, rent: -rent, wages: -wages, bank: -bank, living: -living, partners: -partners, kept: customers + home + land + supplier + rent + wages + bank + living + partners };
}

/** A new idea every third level. */
const IDEA_EVERY = 3;
function levelUp(s: State): void {
  s.level += 1;
  s.leveled = s.month;
  if (isOpen(s, 'ideas') && s.level % IDEA_EVERY === 0 && ideasLeft(s)) s.ideasDue += 1;
  s.waits = goalMet(s);
}
/** Does something, and levels up on the spot if that is what completed the goal. One level a month is plenty: the next one waits for the end of it. */
export function achieve(s: State, act: () => void): boolean {
  act();
  if (s.waits || s.phase !== 'plan' || !goalMet(s)) return false;
  if (s.leveled === s.month) { s.waits = true; return false; }
  levelUp(s);
  return true;
}

/** You buy better clothes when you can afford them, and keep wearing them. */
function dressUp(s: State): void {
  const now = OUTFITS.findIndex((o) => o.id === s.outfit), can = OUTFITS.findLastIndex((o) => netWorth(s) >= o.from);
  s.outfit = OUTFITS[Math.max(now, can)]!.id;
}

/** Turns the page. If something was wrong for too long, this is when it lands. */
export function nextMonth(s: State): Blow | null {
  if (s.phase !== 'report') throw new Error(`Can't start a month during "${s.phase}"`);
  s.month += 1;
  s.moves = movesOf(s);
  s.report = null;
  for (const shop of allShops(s)) if (shop.shut !== null && s.month >= shop.shut) shop.shut = null;
  if (calendarMonth(s.month) === 0) for (const shop of allShops(s)) shop.rent = Math.round(shop.rent * (1 + (bound(s, shop.site, 'upward') ? REVIEW : USUAL)));
  const broke = s.cash < 0, promoted = !broke && goalMet(s);
  if (promoted) levelUp(s);
  else s.waits = goalMet(s);
  s.spells = s.spells.map((x) => ({ ...x, left: x.left - 1 })).filter((x) => x.left > 0);
  turnMarket(s);
  turnCraze(s);
  turnStocks(s);
  dressUp(s);
  const wrong = countWoes(s), blow = broke ? null : strike(s, wrong);
  s.paper = { ...printPaper(s, rivalMove(s)), last: outcomes(s.paper) };
  s.phase = 'plan';
  if (promoted) return blow; // one new thing at a time
  if (broke) startScene(s, 'repo');
  else if (isOpen(s, 'tax') && taxDue(s)) startScene(s, 'tax');
  else callVisitor(s);
  return blow;
}

const START = { tax: startTax, poker: startPoker, pitch: startPitch, repo: startRepo, contract: startContract, idea: startIdea, rush: startRush };
/** Opens one of the scenes you play. The month waits until it's over. */
export function startScene(s: State, kind: Scene['kind']): void {
  if (s.phase !== 'plan') throw new Error(`Can't start "${kind}" during "${s.phase}"`);
  s.scene = START[kind](s);
  s.phase = 'scene';
}
/** There is no month after this one. */
function closeDown(s: State): void {
  s.over = { month: s.month, best: Math.max(...s.history.map((h) => h.netWorth)), owed: debt(s) - s.cash, sank: sinkers(s) };
  s.scene = null;
  s.phase = 'over';
  remember(s, 'ruined');
}
export function endScene(s: State): void {
  if (s.phase !== 'scene') throw new Error(`No scene to end during "${s.phase}"`);
  if (s.scene?.kind === 'repo' && s.scene.result === 'ruined') return closeDown(s);
  s.scene = null;
  s.phase = 'plan';
  collectFirsts(s);
}

/** Lets in whoever is waiting at the door, if anyone is. */
export function callVisitor(s: State): void {
  s.event = pickEvent(s);
  if (s.event) s.phase = 'event';
}

/** When something goes wrong in a city you left, they call you. How often depends on who you left in charge. */
/** They left for good, because of something you decided. */
const gone = (s: State, e: GameEvent): boolean => s.memories[GONE[e.who] ?? ''] !== undefined;
function pickCall(s: State): string | null {
  for (const b of s.branches) {
    if (b.trouble || !chance(s, MANAGERS[b.deputy].trouble)) continue;
    const ready = CALLS[b.city].filter((e) => (s.eventsSeen[e.id] ?? -Infinity) < s.month - CALL_AGAIN && !gone(s, e) && e.when(s));
    if (ready.length > 0) return pick(s, ready).id;
  }
  return null;
}
/** Months until the same thing can go wrong again. */
const CALL_AGAIN = 12;

/** How likely somebody is to come by in a month: quiet at first, and busier the further you get. */
const KNOCKS = { first: 0.3, more: 0.4 };
function pickEvent(s: State): string | null {
  if (!isOpen(s, 'visitors')) return null;
  const call = pickCall(s);
  if (call) return call;
  const ready = EVENTS[s.city].filter((e) => (e.needs === undefined || isOpen(s, e.needs)) && (s.eventsSeen[e.id] === undefined || (e.again !== undefined && s.month - s.eventsSeen[e.id]! >= e.again)) && (!e.door || welcome(s, ...e.door)) && (e.followUp || !gone(s, e)) && e.when(s));
  const big = (e: GameEvent): boolean => STORY.includes(e), told = s.memories['story-told'], room = isOpen(s, 'costa') ? 2 : 3;
  const urgent = ready.filter((e) => e.followUp && (!big(e) || told === undefined || s.month - told >= room)); // the big moments need room around them, and life gets fuller
  if (urgent.length > 0) { if (big(urgent[0]!)) s.memories['story-told'] = s.month; return urgent[0]!.id; }
  const settled = Object.keys(s.eventsSeen).length > 2; // the first two visitors come straight away
  const others = ready.filter((e) => !big(e));
  if (others.length === 0 || (settled && !chance(s, KNOCKS.first + KNOCKS.more * Math.min(1, s.level / LEVELS.length)))) return null;
  return pick(s, others).id;
}

const FULL_PURSE_HOURS = 24;

/** Managed shops bank up to one month of last month's profit while the app is closed. */
export function collectOffline(s: State, now: number): number {
  const hours = (now - s.lastSeen) / 3_600_000;
  s.lastSeen = now;
  const monthly = s.shops.filter((x) => x.manager).reduce((a, x) => a + (x.last?.profit ?? 0), 0) + s.branches.reduce((a, b) => a + b.sent, 0);
  const amount = Math.floor(Math.max(0, monthly) * clamp(hours / FULL_PURSE_HOURS, 0, 1));
  if (amount > 0) post(s, { label: 'Banked while you were away', cash: amount, profit: amount, group: 'sales', why: 'Your managers kept the lights on. This is profit after their costs, capped at one month.' });
  return amount;
}

