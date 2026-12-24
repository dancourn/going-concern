import { describe, expect, it } from 'vitest';
import { newGame } from '../src/sim/game';
import type { SiteId, State } from '../src/sim/types';
import { equity } from '../src/sim/books';
import { shopAt } from '../src/sim/actions';
import { askAround, knows, serve, tasteOf } from '../src/sim/menu';
import { build, enlarge, nextPlot } from '../src/sim/estate';
import { buyShares, buyStake, sellShares } from '../src/sim/exchange';
import { changes, measure } from '../src/sim/changes';
import { DISHES, DISH_IDS } from '../src/content/dishes';
import { IDEAS } from '../src/content/ideas';
import { BUILDS, BUILD_IDS } from '../src/content/land';
import { STOCKS, STOCK_IDS } from '../src/content/stocks';
import { LEVELS, isPhoto, levelAfter } from '../src/content/levels';
import { EDITIONS } from '../src/content/editions';
import { STYLES, songFor } from '../src/audio/score';
import { SITES } from '../src/content/sites';
import { pic } from '../src/ui/pictures';

const SITE_IDS = Object.keys(SITES) as SiteId[];
const rich = (seed = 1): State => Object.assign(newGame(seed, 0), { phase: 'plan', event: null, level: levelAfter(['takeover']), cash: 9000000, openingCash: 9000000, ledger: [] });
const booked = (s: State, before: number): void => { expect(equity(s) - before).toBe(s.ledger.reduce((a, x) => a + x.profit + x.capital, 0)); };

describe('a game of your own', () => {
  it('has different tastes every time, and something to love on every street', () => {
    const map = (seed: number) => SITE_IDS.map((x) => DISH_IDS.map((d) => tasteOf(newGame(seed, 0), x, d)).join()).join('|');
    expect(new Set(Array.from({ length: 20 }, (_, i) => map(i + 1))).size).toBe(20);
    for (let seed = 1; seed <= 20; seed++) for (const x of SITE_IDS) expect(DISH_IDS.some((d) => tasteOf(newGame(seed, 0), x, d) === 'love')).toBe(true);
  });
  it('tells you what a street loves once you have asked, and changing the menu is an investment', () => {
    const s = rich(), was = equity(s); const before = s.known.corner.length; askAround(s, 'corner'); expect(s.known.corner.length).toBe(before + 3);
    serve(s, 'corner', 'pretzel'); expect(shopAt(s, 'corner').dish).toBe('pretzel'); expect(knows(s, 'corner', 'dogs')).toBe(true); booked(s, was);
  });
  it('has land that costs more each time, and shares and buildings that keep the books straight', () => {
    const s = rich(), was = equity(s); let price = 0;
    for (const id of BUILD_IDS.slice(0, 3)) { s.moves = 3; expect(nextPlot(s)!).toBeGreaterThan(price); price = nextPlot(s)!; build(s, id); }
    s.moves = 3; enlarge(s, 0); buyShares(s, STOCK_IDS[0]!); s.stocks[STOCK_IDS[0]!].price *= 1.5; sellShares(s, STOCK_IDS[0]!); expect(s.gains).toBeGreaterThan(0);
    buyStake(s); expect(() => buyStake(s)).toThrow(/one piece/); s.month += 1; buyStake(s); s.month += 1; expect(() => buyStake(s)).toThrow(/Nobody/); booked(s, was);
  });
  it('says what a choice changed, and nothing when nothing did', () => {
    const s = rich(), was = measure(s); expect(changes(s, was)).toEqual([]);
    shopAt(s, 'corner').reputation += 7; s.spells.push({ id: 'x', label: 'A parade', left: 2, good: true, site: null, mods: {} } as unknown as State['spells'][number]);
    expect(changes(s, was).map((x) => x.text)).toEqual(['Reputation +7', 'A parade: 2 months']);
  });
});

describe('everything on show', () => {
  it('has a picture', () => {
    const all = [...DISH_IDS, ...BUILD_IDS, ...Object.values(IDEAS).map((x) => x.pic), ...Object.values(STOCKS).map((x) => x.pic), ...LEVELS.flatMap((l) => isPhoto(l.opens) ? l.opens.photo : l.opens.pic), ...EDITIONS.flatMap((e) => [e.pic, ...e.fresh.map((x) => x[0])])];
    for (const id of all) expect(() => pic(id), id).not.toThrow();
    expect(Object.keys(DISHES).length).toBe(16); expect(Object.keys(BUILDS).length).toBe(8);
  });
  it('has its own song for every level, and level one is still Morty\'s', () => {
    for (const bars of new Set(STYLES.map((x) => x.bars))) { expect(songFor(1, bars)).toBe(bars); const all = LEVELS.map((_, i) => JSON.stringify(songFor(i + 1, bars))); expect(new Set(all).size).toBe(all.length); }
  });
});
