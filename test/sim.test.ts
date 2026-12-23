import { describe, expect, it } from 'vitest';
import type { State } from '../src/sim/types';
import { achieve, choose, collectOffline, endMonth, endScene, newGame, nextMonth, startScene } from '../src/sim/game';
import { FAIR, claim } from '../src/sim/scenes/tax';
import { CHIPS, MOGULS, deal, fold, oddsNeeded, raise, see, sitDown, stakes, startPoker, strength } from '../src/sim/scenes/poker';
import { answer, canPitch, makeAsk, setAsk, shake } from '../src/sim/scenes/pitch';
import { scramble } from '../src/sim/scenes/repo';
import { hasPartner, soldShare, MOST_SOLD } from '../src/sim/partners';
import { equity, netWorth } from '../src/sim/books';
import { advertise, bankOffer, hire, hireManager, isHired, letGo, openShop, repay, setPrice, setSupplier, shopAt, takeLoan, upgrade, kitchenCost } from '../src/sim/actions';
import { EVENTS } from '../src/content/events';
import { SITES } from '../src/content/sites';
import { trade } from '../src/sim/market';
import { random } from '../src/sim/rng';
import { LEVELS, goalMet, isOpen, siteOpen } from '../src/content/levels';
import { onTheWire } from '../src/sim/wire';
import type { ManagerId, SiteId } from '../src/sim/types';

const affordable = (s: State) => EVENTS.find((e) => e.id === s.event)!.choices.flatMap((c, i) => (c.cost === undefined || s.cash >= c.cost ? [i] : []));

/** Plays any scene to its end, choosing at random. */
export function playScene(s: State): void {
  const any = <T,>(xs: readonly T[]): T => xs[Math.floor(random(s) * xs.length)]!;
  for (let i = 0; s.phase === 'scene'; i++) {
    if (i > 80) throw new Error('A scene never ends');
    const x = s.scene!;
    if (x.kind === 'tax') { if (x.result) endScene(s); else claim(s, any([0, 0.5, 1] as const)); }
    else if (x.kind === 'repo') { if (x.result) endScene(s); else scramble(s, any(x.offered)); }
    else if (x.kind === 'poker') { if (x.step === 'stake') sitDown(s, any(stakes(s)).chip); else if (x.step === 'over') endScene(s); else if (x.step === 'shown') deal(s); else any([fold, see, x.you > x.call && x.them > 0 ? raise : see])(s); }
    else if (x.at === -1) { setAsk(s, x.worth * random(s), 5 + 5 * Math.floor(random(s) * 9)); makeAsk(s); }
    else if (x.at < x.panel.length) answer(s, Math.floor(random(s) * 3));
    else { const yes = x.offers.filter((o) => !o.out); if (yes.length && !x.deal) shake(s, any(yes).who); endScene(s); }
  }
}

/** Runs one month while checking that every change in value was recorded. */
export function audited(s: State, plan: (s: State) => void): void {
  const before = equity(s);
  const cash = s.cash;
  if (s.phase === 'event') { const o = affordable(s); achieve(s, () => { choose(s, o[Math.floor(random(s) * o.length)]!); }); }
  if (s.phase === 'scene') playScene(s);
  expect(s.cash).toBeGreaterThanOrEqual(0);
  achieve(s, () => plan(s));
  const r = endMonth(s);
  expect(cash + r.entries.reduce((a, e) => a + e.cash, 0)).toBe(s.cash);
  expect(equity(s) - before).toBe(r.entries.reduce((a, e) => a + e.profit + e.capital, 0));
  nextMonth(s);
}

function randomPlay(s: State): void {
  const site = s.shops[Math.floor(random(s) * s.shops.length)]!.site, r = random(s);
  if (r < 0.2) { setPrice(s, site, 2 + random(s) * 7); s.moves -= 1; }
  else if (r < 0.4 && isOpen(s, 'crew')) hire(s, site);
  else if (r < 0.5 && shopAt(s, site).staff > 0 && s.cash > 900) letGo(s, site);
  else if (r < 0.6 && isOpen(s, 'suppliers')) setSupplier(s, site, 'butcher');
  else if (r < 0.7 && isOpen(s, 'ads') && s.cash > 1300) advertise(s, site, 'billboard');
  else if (r < 0.8 && isOpen(s, 'bank') && bankOffer(s).limit >= 1000) takeLoan(s, bankOffer(s).limit);
  else if (r < 0.9) { const next = (Object.keys(SITES) as SiteId[]).find((k) => siteOpen(s, k) && !s.shops.some((x) => x.site === k) && s.cash > SITES[k].openCost); if (next) openShop(s, next); }
  else if (isOpen(s, 'managers') && !shopAt(s, site).manager && !isHired(s, 'priya')) hireManager(s, site, 'priya');
  else s.moves -= 1;
  if (s.phase === 'plan' && isOpen(s, 'poker') && s.cash > 900 && random(s) < 0.2) { startScene(s, 'poker'); playScene(s); }
  if (s.phase === 'plan' && isOpen(s, 'pitch') && canPitch(s) && random(s) < 0.3) { startScene(s, 'pitch'); playScene(s); }
}

/** A sensible beginner: follows the goal, prices to demand, grows when there's money. */
export function sensible(s: State): void {
  const managers: ManagerId[] = ['priya', 'gus', 'dale', 'brenda'], c = s.shops[0]!, act = () => s.moves > 0;
  const price = (): void => { for (const shop of s.shops) if (!shop.manager) { let best = { p: shop.price, v: -1e9 }; for (let p = 2.5; p < 12; p += 0.25) { const v = trade(s, shop, [], p).profit; if (v > best.v) best = { p, v }; } shop.price = best.p; } };
  price();
  if (isOpen(s, 'managers')) for (const shop of s.shops) if (act() && !shop.manager && shop.site !== s.ownerAt) { const m = managers.find((x) => !isHired(s, x)); if (m) hireManager(s, shop.site, m); }
  if (act() && isOpen(s, 'managers') && !c.manager && s.shops.length > 1) { const m = managers.find((x) => !isHired(s, x)); if (m) hireManager(s, 'corner', m); }
  for (const shop of s.shops) if (isOpen(s, 'crew') && !shop.manager && act() && trade(s, shop, [], shop.price, shop.staff + 1).profit > trade(s, shop, []).profit - (s.level === 2 ? 1500 : 0) && shop.staff < 5) { hire(s, shop.site); if (s.level === 2) shop.price = 4.25; else price(); }
  if (act() && s.level === 3 && s.cash > kitchenCost(c)) upgrade(s, 'corner', c.looks <= c.kitchen - 1 && s.cash > 1300 ? 'looks' : 'kitchen');
  if (act() && isOpen(s, 'suppliers') && c.supplier !== 'butcher' && !c.manager) { setSupplier(s, 'corner', 'butcher'); price(); }
  const next = (Object.keys(SITES) as SiteId[]).find((k) => siteOpen(s, k) && !s.shops.some((x) => x.site === k));
  if (act() && next && s.cash > SITES[next].openCost + 2500) openShop(s, next);
  if (act() && s.level === 14 && s.cash > 6000 && !s.shops[1]!.manager) advertise(s, s.shops[1]!.site, 'flyers');
  if (act() && s.level === 14 && s.cash > 6000) advertise(s, 'corner', 'flyers');
  const least = s.shops.reduce((a, x) => (x.kitchen < a.kitchen ? x : a));
  if (act() && s.shops.length > 1 && s.cash > kitchenCost(least) + 9000) upgrade(s, least.site, 'kitchen');
}

describe('the books', () => {
  it('always balance, whatever the player does', () => {
    for (let seed = 1; seed <= 150; seed++) {
      const s = newGame(seed, 0);
      for (let m = 0; m < 60; m++) audited(s, (x) => { while (x.moves > 0 && random(x) < 0.7) randomPlay(x); });
    }
  });
  it('replay identically from the same seed', () => {
    const run = () => { const s = newGame(7, 0); for (let m = 0; m < 30; m++) audited(s, sensible); return JSON.stringify(s); };
    expect(run()).toBe(run());
  });
  it('tell every loan apart, so paying one off never touches another', () => {
    const s = newGame(1, 0);
    for (let m = 0; m < 14; m++) audited(s, sensible);
    audited(s, (x) => takeLoan(x, 1000));
    audited(s, (x) => { const old = x.loans.find((l) => l.id.startsWith('bank'))!; takeLoan(x, 1000); repay(x, old.id, old.balance); takeLoan(x, 1000); expect(new Set(x.loans.map((l) => l.id)).size).toBe(x.loans.length); });
  });
});

describe('balance', () => {
  it('punishes doing nothing and rewards sensible play', () => {
    const outcome = (plan: (s: State) => void, months: number) => Array.from({ length: 60 }, (_, i) => { const s = newGame(i + 1, 0); let second = 0; for (let m = 0; m < months; m++) { audited(s, plan); if (!second && s.shops.length > 1) second = s.month; } return { worth: netWorth(s), cash: s.cash, second, broke: s.memories['restructured'] !== undefined, shops: s.shops.length, rival: s.rival.defeats, ev: Object.keys(s.eventsSeen).length }; });
    const mid = <T,>(xs: T[], f: (x: T) => number) => xs.map(f).sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
    for (const n of [12, 24, 48]) {
      const lazy = outcome(() => {}, n); const good = outcome(sensible, n);
      console.log(n, 'lazy', mid(lazy, (x) => x.worth), 'broke', lazy.filter((x) => x.broke).length, '| good', mid(good, (x) => x.worth), 'cash', mid(good, (x) => x.cash), 'second', mid(good, (x) => x.second), 'shops', mid(good, (x) => x.shops), 'broke', good.filter((x) => x.broke).length, 'rivalDef', mid(good, (x) => x.rival), 'events', mid(good, (x) => x.ev));
      expect(mid(good, (x) => x.worth)).toBeGreaterThan(mid(lazy, (x) => x.worth));
    }
  }, 20000);
  it('lets five managed shops keep their income, however often Chip comes back', () => {
    const bosses: ManagerId[] = ['priya', 'gus', 'dale', 'brenda'], years = [0, 0, 0, 0, 0];
    for (let seed = 1; seed <= 4; seed++) {
      const s = newGame(seed, 0); s.level = LEVELS.length + 1; s.cash = 400000;
      audited(s, (x) => { (['station', 'plaza', 'stadium', 'diner'] as const).forEach((site, i) => { x.moves = 2; openShop(x, site); hireManager(x, site, bosses[i]!); }); for (const shop of x.shops) Object.assign(shop, { kitchen: 5, looks: 4, supplier: 'butcher' }); });
      const best = (x: State): void => { const c = x.shops[0]!, at = (p: number): number => trade(x, c, [], p).profit; for (let p = 2.5; p < 12; p += 0.25) if (at(p) > at(c.price)) c.price = p; };
      for (let m = 0; m < 60; m++) { audited(s, best); years[Math.floor(m / 12)]! += s.history.at(-1)!.profit; expect(Math.max(...Object.values(s.rival.reach))).toBeLessThanOrEqual(1); }
    }
    console.log('five managed shops, profit a month by year:', years.map((x) => Math.round(x / 48)).join(' '));
    expect(years[4]).toBeGreaterThan(years[0]! / 2);
  });
});

describe('the four scenes', () => {
  /** A business at the level where everything is open. */
  const established = (seed: number): State => { const s = newGame(seed, 0); for (let m = 0; m < 14; m++) audited(s, sensible); s.level = LEVELS.length + 1; if (s.phase === 'event') choose(s, affordable(s)[0]!); if (s.phase === 'scene') playScene(s); return s; };
  it('rewards honest tax claims over greedy ones', () => {
    const paid = (how: (kind: 'work' | 'grey' | 'home') => 0 | 0.5 | 1) => { let total = 0; for (let seed = 1; seed <= 60; seed++) { const s = established(seed); s.taxable = 20000; startScene(s, 'tax'); const x = s.scene!; if (x.kind !== 'tax') throw new Error('Not tax'); while (!x.result) claim(s, how(x.pile[x.claims.length]!.kind)); total += x.result.bill + x.result.fine; } return total / 60; };
    const honest = paid((k) => FAIR[k] as 0 | 0.5 | 1), greedy = paid(() => 1), timid = paid(() => 0);
    console.log('tax on $20,000: honest', Math.round(honest), 'greedy', Math.round(greedy), 'timid', timid);
    expect(honest).toBeLessThan(greedy); expect(honest).toBeLessThan(timid);
  });
  it('lets a thoughtful poker player win over time, and never more than the buy-in is lost', () => {
    const night = (seed: number, play: (s: State) => void): number => { const s = established(seed), chip = stakes(s)[1]!.chip, before = s.cash; startScene(s, 'poker'); sitDown(s, chip); const x = s.scene!; if (x.kind !== 'poker') throw new Error('Not poker'); while (x.step !== 'over') { if (x.step === 'shown') deal(s); else play(s); } expect(s.cash).toBeGreaterThanOrEqual(before - chip * 12); return (s.cash - before) / chip; };
    const careful = (s: State): void => { const x = s.scene!; if (x.kind !== 'poker') return; const w = strength(x.yours), scared = /quiet|building|\*down\*|eyebrow/.test(x.tell); if (x.call === 0) { if (w > 0.6 && x.you > 0 && x.them > 0) raise(s); else see(s); } else if (w > (scared ? 0.78 : 0.4) || (!scared && w > oddsNeeded(x))) see(s); else fold(s); };
    const mean = (f: (s: State) => void): number => Array.from({ length: 240 }, (_, i) => night(i + 1, f)).reduce((a, b) => a + b, 0) / 240, good = mean(careful), wild = mean((s) => { const x = s.scene!; if (x.kind === 'poker' && x.you > x.call && x.them > 0) raise(s); else see(s); });
    console.log('poker, chips a night of 12: reading tells', good.toFixed(1), 'always raising', wild.toFixed(1));
    expect(good).toBeGreaterThan(0.5); expect(good).toBeGreaterThan(wild);
  }, 20000);
  it('has a table limit, and only seats Chip while he is in town', () => {
    const s = established(1), met = (): Set<string> => new Set(Array.from({ length: 80 }, () => startPoker(s).who));
    s.cash = 1e9; expect(Math.max(...stakes(s).map((x) => x.chip * CHIPS))).toBeLessThanOrEqual(21000);
    s.rival.reach.corner = 0; expect(met()).not.toContain('chip');
    s.rival.reach.corner = 0.55; expect(met()).toContain('chip');
    for (const price of [5, 9]) { s.rival.price = price; MOGULS.chip.repay(s); expect(s.rival.price).toBeGreaterThan(price); }
  });
  it('never sells more than 49% of the company', () => { for (let seed = 1; seed <= 60; seed++) { const s = established(seed); for (let y = 0; y < 5; y++) { s.month += 12; if (canPitch(s)) { startScene(s, 'pitch'); playScene(s); } } expect(soldShare(s)).toBeLessThanOrEqual(MOST_SOLD); if (soldShare(s) > 0) expect(s.partners.every((p) => hasPartner(s, p.who))).toBe(true); } });
  it('can be escaped or lost when the truck comes', () => { let saved = 0; for (let seed = 1; seed <= 200; seed++) { const s = established(seed); s.cash = -900 - seed * 20; startScene(s, 'repo'); playScene(s); expect(s.cash).toBeGreaterThanOrEqual(0); saved += s.memories['repo-saved'] === s.month ? 1 : 0; } console.log('escaped the truck, choosing at random:', saved, 'of 200'); expect(saved).toBeGreaterThan(60); expect(saved).toBeLessThan(195); });
});

describe('offline income', () => {
  it('is capped at one month and needs a manager', () => {
    const s = newGame(3, 0);
    for (let m = 0; m < 3; m++) audited(s, sensible);
    s.level = LEVELS.length + 1;
    expect(collectOffline(s, 1e12)).toBe(0);
    if (s.phase === 'event') choose(s, affordable(s)[0]!);
    if (s.phase === 'scene') playScene(s);
    hireManager(s, 'corner', 'priya');
    endMonth(s);
    const monthly = shopAt(s, 'corner').last!.profit;
    expect(monthly).toBeGreaterThan(0);
    expect(collectOffline(s, 2e12)).toBe(monthly);
    expect(collectOffline(s, 2e12)).toBe(0);
  });
});

describe('levels', () => {
  it('open one thing at a time, and every goal can be reached', () => {
    const at: number[][] = LEVELS.map(() => []);
    for (let seed = 1; seed <= 24; seed++) { const s = newGame(seed, 0); for (let m = 0; m < 90; m++) { const before = s.level; audited(s, sensible); expect(s.level - before).toBeLessThanOrEqual(3); for (let l = before; l < Math.min(s.level, LEVELS.length + 1); l++) at[l - 1]!.push(s.month - 1); } }
    console.log(LEVELS.map((l, i) => { const xs = at[i]!.sort((a, b) => a - b); return `${i + 1} ${l.opens.id}: month ${xs[Math.floor(xs.length / 2)]} (${xs.length}/24)`; }).join('\n'));
    for (const xs of at) expect(xs.length).toBeGreaterThan(20);
  }, 20000);
  it('keeps locked things locked', () => { const s = newGame(1, 0); choose(s, 0); expect(() => hire(s, 'corner')).toThrow(/unlocked/); expect(() => openShop(s, 'station')).toThrow(/unlocked/); expect(goalMet(s)).toBe(false); });
});

describe('booms and crashes', () => {
  it('come and go, and the ticker reports them', () => {
    const months = { calm: 0, boom: 0, crash: 0 };
    for (let seed = 1; seed <= 40; seed++) {
      const s = newGame(seed, 0);
      for (let m = 0; m < 60; m++) { const was = s.market.mood; audited(s, sensible); months[s.market.mood] += 1; if (!isOpen(s, 'paper')) expect(s.market.mood).toBe('calm'); if (s.market.mood !== was && s.market.mood !== 'calm') expect(s.wire.some((x) => x.month === s.month)).toBe(true); expect(onTheWire(s).length).toBeLessThanOrEqual(3); }
    }
    console.log('months by mood', months);
    expect(months.boom).toBeGreaterThan(50); expect(months.crash).toBeGreaterThan(50); expect(months.calm).toBeGreaterThan(months.boom + months.crash);
  }, 20000);
});
