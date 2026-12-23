import { expect } from 'vitest';
import type { CityId, ManagerId, SiteId, State } from '../src/sim/types';
import { achieve, choose, endMonth, endScene, nextMonth, startScene } from '../src/sim/game';
import { claim } from '../src/sim/scenes/tax';
import { deal, fold, raise, see, sitDown, stakes } from '../src/sim/scenes/poker';
import { answer, canPitch, makeAsk, setAsk, shake } from '../src/sim/scenes/pitch';
import { scramble } from '../src/sim/scenes/repo';
import { canMeet, canOrder, order, read, sign, standUp, strike } from '../src/sim/scenes/contract';
import { bound } from '../src/sim/lease';
import { equity } from '../src/sim/books';
import { advertise, bankOffer, canShut, closeForSeason, hire, hireManager, isHired, letGo, openShop, setPrice, setSupplier, shopAt, takeLoan, upgrade, kitchenCost } from '../src/sim/actions';
import { deputies, forecast, passage, sail, shopsIn } from '../src/sim/cities';
import { eventBy } from '../src/content/visitors';
import { sitesIn } from '../src/content/cities';
import { MANAGERS, SITES } from '../src/content/sites';
import { managerPlan, trade } from '../src/sim/market';
import { random } from '../src/sim/rng';
import { isOpen, siteOpen } from '../src/content/levels';

export const affordable = (s: State) => eventBy(s.event!).choices.flatMap((c, i) => (c.cost === undefined || s.cash >= c.cost ? [i] : []));

/** Plays any scene to its end, choosing at random. */
export function playScene(s: State): void {
  const any = <T,>(xs: readonly T[]): T => xs[Math.floor(random(s) * xs.length)]!;
  for (let i = 0; s.phase === 'scene'; i++) {
    if (i > 80) throw new Error('A scene never ends');
    const x = s.scene!;
    if (x.kind === 'contract') { const unread = x.clauses.filter((c) => !c.read), known = x.clauses.filter((c) => c.read && !c.struck), r = random(s); if (x.result) endScene(s); else if (r < 0.45 && x.minutes > 0 && unread.length) read(s, any(unread).id); else if (r < 0.7 && known.length) strike(s, any(known).id); else if (r < 0.85 && x.orders < 6 && canOrder(s, x)) order(s); else if (r < 0.98) sign(s); else standUp(s); }
    else if (x.kind === 'tax') { if (x.result) endScene(s); else claim(s, any([0, 0.5, 1] as const)); }
    else if (x.kind === 'repo') { if (x.result) endScene(s); else scramble(s, any(x.offered)); }
    else if (x.kind === 'poker') { if (x.step === 'stake') sitDown(s, any(stakes(s)).chip); else if (x.step === 'over') endScene(s); else if (x.step === 'shown') deal(s); else any([fold, see, x.you > x.call && x.them > 0 ? raise : see])(s); }
    else if (x.at === -1) { setAsk(s, x.worth * random(s), 5 + 5 * Math.floor(random(s) * 9)); makeAsk(s); }
    else if (x.at < x.panel.length) answer(s, Math.floor(random(s) * 3));
    else { const yes = x.offers.filter((o) => !o.out); if (yes.length && !x.deal) shake(s, any(yes).who); endScene(s); }
  }
}

/** Opens a shop, the way the player has to. */
function lease(s: State, site: SiteId): void {
  if (site !== 'pier') return openShop(s, site);
  if (canMeet(s)) { startScene(s, 'contract'); playScene(s); }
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

/** Presses anything that can be pressed. */
export function randomPlay(s: State): void {
  if (isOpen(s, 'costa') && random(s) < 0.08 && wander(s)) return;
  const site = s.shops[Math.floor(random(s) * s.shops.length)]!.site, r = random(s);
  if (r < 0.2) { setPrice(s, site, 2 + random(s) * 7); s.moves -= 1; }
  else if (r < 0.4 && isOpen(s, 'crew')) hire(s, site);
  else if (r < 0.5 && shopAt(s, site).staff > 0 && s.cash > 900) letGo(s, site);
  else if (r < 0.6 && isOpen(s, 'suppliers') && !bound(s, site, 'sausages')) setSupplier(s, site, 'butcher');
  else if (r < 0.7 && isOpen(s, 'ads') && s.cash > 1300) advertise(s, site, 'billboard');
  else if (r < 0.8 && isOpen(s, 'bank') && bankOffer(s).limit >= 1000) takeLoan(s, bankOffer(s).limit);
  else if (r < 0.85 && isOpen(s, 'shutter') && shopAt(s, site).shut === null && canShut(s, site)) closeForSeason(s, site);
  else if (r < 0.92) { const next = sitesIn(s.city).find((k) => siteOpen(s, k) && !s.shops.some((x) => x.site === k) && s.cash > SITES[k].openCost); if (next) lease(s, next); }
  else if (isOpen(s, 'managers') && !shopAt(s, site).manager && local(s).some((m) => !isHired(s, m))) hireManager(s, site, local(s).find((m) => !isHired(s, m))!);
  else s.moves -= 1;
  if (s.phase === 'plan' && isOpen(s, 'poker') && s.cash > 900 && random(s) < 0.2) { startScene(s, 'poker'); playScene(s); }
  if (s.phase === 'plan' && isOpen(s, 'pitch') && canPitch(s) && random(s) < 0.3) { startScene(s, 'pitch'); playScene(s); }
}

const local = (s: State): ManagerId[] => (Object.keys(MANAGERS) as ManagerId[]).filter((m) => MANAGERS[m].city === s.city);
/** Takes the ship if there's a ticket and somebody to leave in charge. */
function wander(s: State): boolean {
  const to: CityId = s.city === 'lowside' ? 'costa' : 'lowside', who = deputies(s);
  if (who.length === 0 || s.cash < passage(s, to)) return false;
  sail(s, to, who[Math.floor(random(s) * who.length)]!);
  return true;
}

/** A sensible beginner: follows the goal, prices to demand, grows when there's money. */
export function sensible(s: State): void {
  if (s.city === 'costa') return islander(s);
  if (isOpen(s, 'costa') && s.cash > passage(s, 'costa') + 20000 && deputies(s).length > 0) { const best = deputies(s).sort((a, b) => forecast(s, 'costa', b) - forecast(s, 'costa', a))[0]!; sail(s, 'costa', best); return islander(s); }
  const managers: ManagerId[] = ['priya', 'gus', 'dale', 'brenda'], c = s.shops[0]!, act = () => s.moves > 0;
  const price = (): void => { for (const shop of s.shops) if (!shop.manager) { let best = { p: shop.price, v: -1e9 }; for (let p = 2.5; p < 12; p += 0.25) { const v = trade(s, shop, [], p).profit; if (v > best.v) best = { p, v }; } shop.price = best.p; } };
  price();
  if (isOpen(s, 'managers')) for (const shop of s.shops) if (act() && !shop.manager && shop.site !== s.ownerAt) { const m = managers.find((x) => !isHired(s, x)); if (m) hireManager(s, shop.site, m); }
  if (act() && isOpen(s, 'managers') && !c.manager && s.shops.length > 1) { const m = managers.find((x) => !isHired(s, x)); if (m) hireManager(s, 'corner', m); }
  for (const shop of s.shops) if (isOpen(s, 'crew') && !shop.manager && act() && trade(s, shop, [], shop.price, shop.staff + 1).profit > trade(s, shop, []).profit - (s.level === 2 ? 1500 : 0) && shop.staff < 5) { hire(s, shop.site); if (s.level === 2) shop.price = 4.25; else price(); }
  if (act() && s.level === 3 && s.cash > kitchenCost(c)) upgrade(s, 'corner', c.looks <= c.kitchen - 1 && s.cash > 1300 ? 'looks' : 'kitchen');
  if (act() && isOpen(s, 'suppliers') && c.supplier !== 'butcher' && !c.manager) { setSupplier(s, 'corner', 'butcher'); price(); }
  const next = sitesIn(s.city).find((k) => siteOpen(s, k) && !s.shops.some((x) => x.site === k));
  if (act() && next && s.cash > SITES[next].openCost + 2500) lease(s, next);
  if (act() && s.level === 14 && s.cash > 6000 && !s.shops[1]!.manager) advertise(s, s.shops[1]!.site, 'flyers');
  if (act() && s.level === 14 && s.cash > 6000) advertise(s, 'corner', 'flyers');
  const least = s.shops.reduce((a, x) => (x.kitchen < a.kitchen ? x : a));
  if (act() && s.shops.length > 1 && s.cash > kitchenCost(least) + 9000) upgrade(s, least.site, 'kitchen');
}

/** The same person by the sea: reads the year ahead, keeps something for the winter, and closes what's empty. */
function islander(s: State): void {
  const can = (): boolean => s.moves > 0, best = (site: SiteId): number => { const shop = shopAt(s, site); return trade(s, { ...shop, ...managerPlan(s, shop, shop.manager ?? 'nell') }, []).profit; };
  for (const shop of s.shops) if (can() && !shop.manager) { const m = local(s).find((x) => !isHired(s, x)); if (m) hireManager(s, shop.site, m); }
  if (isOpen(s, 'shutter')) for (const shop of s.shops) if (can() && shop.shut === null && canShut(s, shop.site) && best(shop.site) < -shop.rent / 2) closeForSeason(s, shop.site);
  const next = sitesIn('costa').find((k) => siteOpen(s, k) && !s.shops.some((x) => x.site === k));
  if (can() && next && s.cash > SITES[next].openCost + 30000) lease(s, next);
  for (const shop of s.shops) if (!shop.manager) { shop.price = Math.max(3, managerPlan(s, shop, 'nell').price); if (can() && trade(s, shop, [], shop.price, shop.staff + 1).profit > trade(s, shop, []).profit) hire(s, shop.site); }
  for (const shop of s.shops) if (can() && isOpen(s, 'upgrades') && s.cash > kitchenCost(shop) + 60000 && shop.kitchen < 6) upgrade(s, shop.site, 'kitchen');
  const cheap = s.shops.find((x) => x.supplier !== 'butcher' && !bound(s, x.site, 'sausages'));
  if (can() && cheap) setSupplier(s, cheap.site, 'butcher');
}
