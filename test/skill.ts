import type { ManagerId, State } from '../src/sim/types';
import { choose, endMonth, endScene, newGame, nextMonth, startScene } from '../src/sim/game';
import { scramble, wayBy } from '../src/sim/scenes/repo';
import { take } from '../src/sim/scenes/idea';
import { claim } from '../src/sim/scenes/tax';
import { advertise, bankOffer, hire, hireManager, isHired, kitchenCost, letGo, looksCost, openShop, SEVERANCE, repay, setSupplier, takeLoan, upgrade } from '../src/sim/actions';
import { DISHES } from '../src/content/dishes';
import { MANAGERS, SITES } from '../src/content/sites';
import { sitesIn } from '../src/content/cities';
import { isOpen, siteOpen } from '../src/content/levels';
import { dishesOpen, serve } from '../src/sim/menu';
import { trade } from '../src/sim/market';
import { random } from '../src/sim/rng';
import { affordable, playScene } from './players';

/** Somebody with this much skill, from 0 (does whatever looks fun) to 1 (reads the receipt). They misjudge prices and crews, grow before they can afford it, and borrow when it is offered. */
export function player(k: number): (s: State) => void {
  const off: Record<string, number> = {};
  return (s) => {
    const wild = (p: number): boolean => random(s) < p * (1 - k), act = (): boolean => s.moves > 0 && s.phase === 'plan';
    for (const shop of s.shops) if (!shop.manager) {
      let best = { p: shop.price, v: -Infinity };
      for (let p = 2.5; p < 12; p += 0.25) { const v = trade(s, shop, [], p).profit; if (v > best.v) best = { p, v }; }
      off[shop.site] = (off[shop.site] ?? (random(s) - 0.5) * 1.5 * (1 - k)) * 0.85 + (random(s) - 0.5) * 0.5 * (1 - k);
      shop.price = Math.max(2, Math.round((best.p * (1 + off[shop.site]!)) * 4) / 4);
    }
    const buffer = (x: number): number => x * (1 + k * 0.8);
    if (act() && isOpen(s, 'bank') && bankOffer(s).limit >= 1000 && wild(0.35)) takeLoan(s, bankOffer(s).limit);
    const next = sitesIn(s.city).find((x) => x !== 'pier' && siteOpen(s, x) && !s.shops.some((y) => y.site === x));
    if (act() && next && s.cash > buffer(SITES[next].openCost + 300)) openShop(s, next);
    for (const shop of s.shops) {
      if (act() && isOpen(s, 'managers') && !shop.manager && s.shops.length > 1 && random(s) < 0.3 + k * 0.7) { const m = (Object.keys(MANAGERS) as ManagerId[]).filter((x) => MANAGERS[x].city === s.city && !isHired(s, x))[0]; if (m) hireManager(s, shop.site, m); }
      if (act() && isOpen(s, 'crew') && !shop.manager) {
        if (shop.staff < 14 && (trade(s, shop, [], shop.price, shop.staff + 1).profit > trade(s, shop, []).profit || wild(0.25))) hire(s, shop.site);
        else if (shop.staff > 0 && s.cash > SEVERANCE && trade(s, shop, [], shop.price, shop.staff - 1).profit > trade(s, shop, []).profit + 400 && random(s) < k) letGo(s, shop.site);
      }
      if (act() && isOpen(s, 'suppliers') && !shop.manager && wild(0.12)) setSupplier(s, shop.site, random(s) < 0.6 ? 'mystery' : 'butcher');
      const what = random(s) < 0.5 ? 'kitchen' as const : 'looks' as const, cost = what === 'kitchen' ? kitchenCost(shop) : looksCost(shop);
      if (act() && isOpen(s, 'upgrades') && s.cash > buffer(cost + 200) && random(s) < 0.5) upgrade(s, shop.site, what);
      if (act() && isOpen(s, 'menu') && wild(0.15)) { const d = dishesOpen(s).filter((x) => x !== shop.dish && DISHES[x].setup <= s.cash); if (d.length) serve(s, shop.site, d[Math.floor(random(s) * d.length)]!); }
      if (act() && isOpen(s, 'ads') && s.cash > 1500 && wild(0.25)) advertise(s, shop.site, 'billboard');
    }
    const owed = s.loans.find((l) => l.id === 'morty'); if (owed && act() && k > 0.5 && s.cash > owed.balance + 4000) repay(s, 'morty', owed.balance);
  };
}
/** The four things that stop a month, played by the same person. */
function scenes(s: State, k: number): void {
  const any = <T,>(xs: readonly T[]): T => xs[Math.floor(random(s) * xs.length)]!;
  while (s.phase === 'scene') {
    const x = s.scene!;
    if (x.kind === 'repo') { if (x.result) endScene(s); else scramble(s, any(x.offered.filter((id) => wayBy(id).can(s)))); }
    else if (x.kind === 'tax') { if (x.result) endScene(s); else claim(s, x.pile[x.claims.length]!.kind === 'work' ? 1 : random(s) < 1 - k ? 1 : 0); }
    else if (x.kind === 'idea') { take(s, any(x.offers)); endScene(s); }
    else playScene(s);
  }
}
export interface Run { months: number; towed: number; truck: number; worth: number; level: number; over: boolean; sank: string }
/** One whole game of this many months, or until it is over. */
export function play(seed: number, k: number, months: number, look?: (s: State) => void): Run {
  const s = newGame(seed, 0), plan = player(k); let truck = 0, towed = 0;
  while (s.month <= months && s.phase !== 'over') {
    if (s.phase === 'event') { const o = affordable(s); choose(s, o[Math.floor(random(s) * o.length)]!); }
    if (s.scene?.kind === 'repo') { truck++; scenes(s, k); if (s.memories['restructured'] === s.month) towed++; }
    if ((s.phase as string) === 'over') break;
    scenes(s, k);
    if (s.ideasDue > 0) { startScene(s, 'idea'); scenes(s, k); }
    plan(s); look?.(s); endMonth(s); nextMonth(s);
  }
  return { months: s.month, towed, truck, worth: s.history.at(-1)!.netWorth, level: s.level, over: s.over !== null, sank: s.over?.sank.map((x) => x.id).join() ?? '' };
}
