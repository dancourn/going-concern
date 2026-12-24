import { describe, expect, it } from 'vitest';
import type { State } from '../src/sim/types';
import { achieve, choose, collectOffline, endMonth, newGame, nextMonth } from '../src/sim/game';
import { FARE, branchIn, deputies, forecast, sail, shopsIn } from '../src/sim/cities';
import { closeForSeason, closeShop, hireManager, openShop, reopens, shopAt } from '../src/sim/actions';
import { lastFlows, netWorth } from '../src/sim/books';
import { calendarMonth } from '../src/sim/market';
import { openSave } from '../src/sim/save';
import { LAST_LEVEL, LEVELS, goalMet, goalOf, isOpen, levelAfter } from '../src/content/levels';
import { MANAGERS, SITES } from '../src/content/sites';
import { affordable, audited, playScene, randomPlay, sensible } from './players';

/** The level whose goal is to open the kiosk. */
const kiosk = levelAfter(['station']);

const settle = (s: State): void => { if (s.phase === 'event') choose(s, affordable(s)[0]!); if (s.phase === 'scene') playScene(s); };
/** Somebody rich enough to sail, with Priya at the cart, in the month asked for (0 is January). */
function traveller(seed: number, month = 5): State {
  const s = newGame(seed, 0);
  for (let m = 0; m < 14 || calendarMonth(s.month) !== month; m++) audited(s, sensible);
  settle(s); s.level = LEVELS.length + 1; s.waits = goalMet(s); s.cash = 400000; s.moves = 3;
  if (!s.shops[0]!.manager) hireManager(s, 'corner', 'priya');
  s.moves = 3; s.openingCash = s.cash; s.ledger = [];
  return s;
}
const boss = (s: State) => s.shops[0]!.manager!;

describe('two cities', () => {
  it('keep the books balanced, whatever the player does', () => {
    let sailed = 0, shut = 0, troubled = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = traveller(seed, seed % 12); sail(s, 'costa', boss(s)); s.openingCash = s.cash; s.ledger = [];
      for (let m = 0; m < 70; m++) { const was = s.city; audited(s, (x) => { while (x.moves > 0 && random01(x) < 0.8) randomPlay(x); }); if (s.city !== was) sailed++; shut += s.shops.filter((x) => x.shut !== null).length; troubled += s.branches.filter((b) => b.trouble).length; }
    }
    console.log({ sailed, shut, troubled }); expect(sailed).toBeGreaterThan(50); expect(shut).toBeGreaterThan(20); expect(troubled).toBeGreaterThan(20);
  }, 60000);

  it('need somebody left in charge, and a move', () => {
    const s = traveller(1); const cost = SITES.boardwalk.openCost, cash = s.cash, worth = netWorth(s);
    expect(() => sail(s, 'costa', 'nell')).toThrow(/doesn't work/); expect(() => sail(s, 'lowside', boss(s))).toThrow(/Already/);
    const who = boss(s); sail(s, 'costa', who);
    expect(s.city).toBe('costa'); expect(s.shops.map((x) => x.site)).toEqual(['boardwalk']); expect(s.ownerAt).toBe('boardwalk'); expect(s.cash).toBe(cash - cost); expect(s.moves).toBe(2); expect(netWorth(s)).toBe(worth);
    expect(branchIn(s, 'lowside')!.deputy).toBe(who); expect(deputies(s)).toEqual([]);
    hireManager(s, 'boardwalk', 'nell'); sail(s, 'lowside', 'nell');
    expect(s.city).toBe('lowside'); expect(s.ownerAt).toBe('corner'); expect(s.cash).toBe(cash - cost - FARE); expect(shopsIn(s, 'costa')).toHaveLength(1); expect(s.moves).toBe(0);
    expect(() => openShop(s, 'sands')).toThrow(/isn't in/); expect(() => closeShop(s, 'corner')).toThrow(/can't be closed/);
  });

  it('pay the deputy a share of what was made, and send the rest home', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = traveller(seed); s.paper.headlines = []; s.market = { mood: 'calm', left: 0 }; const who = boss(s), hoped = forecast(s, 'costa', who);
      sail(s, 'costa', who); s.paper.headlines = [];
      const r = endMonth(s), b = branchIn(s, 'lowside')!, away = r.entries.filter((e) => e.group === 'away');
      expect(b.sent).toBe(hoped); expect(away.reduce((a, e) => a + e.cash, 0)).toBe(b.sent); expect(lastFlows(s).home).toBe(b.sent); expect(b.months).toBe(1);
      const cut = away.find((e) => e.label.endsWith('share')); if (cut) expect(-cut.cash).toBe(Math.round((b.sent - cut.cash) * MANAGERS[who].share));
      expect(lastFlows(s).kept).toBe(r.entries.reduce((a, e) => a + (e.flow ? e.cash : 0), 0));
      const at = s.lastSeen; expect(collectOffline(s, at + 1e10)).toBe(Math.max(0, b.sent));
    }
  });

  it('close for the season and open again by themselves', () => {
    const s = traveller(2, 11); sail(s, 'costa', boss(s)); // December
    openShop(s, 'sands'); const back = reopens(s, 'sands'); expect(calendarMonth(back)).toBe(3);
    closeForSeason(s, 'sands'); expect(() => closeForSeason(s, 'sands')).toThrow(/No moves|already/);
    while (s.month < back) { endMonth(s); expect(shopAt(s, 'sands').last!.sold).toBe(0); expect(shopAt(s, 'sands').last!.profit).toBe(-Math.round(shopAt(s, 'sands').last!.rent)); s.cash = 200000; nextMonth(s); settle(s); }
    expect(shopAt(s, 'sands').shut).toBeNull(); endMonth(s); expect(shopAt(s, 'sands').last!.sold).toBeGreaterThan(0);
    const summer = traveller(3, 6); sail(summer, 'costa', boss(summer)); expect(() => closeForSeason(summer, 'boardwalk')).toThrow(/too busy/);
  });

  it('are run better by whoever is there', () => {
    const s = traveller(4), gone = structuredClone(s); sail(gone, 'costa', boss(gone));
    const here = endMonth(s).shops.reduce((a, x) => a + x.result.profit, 0); endMonth(gone);
    expect(branchIn(gone, 'lowside')!.sent).toBeLessThan(here);
  });
});

describe('goals', () => {
  it('pay out on the spot when you meet them, and at the end of the month when they were met before it began', () => {
    const s = newGame(1, 0); s.phase = 'plan'; s.event = null; s.level = kiosk; s.leveled = 0; s.cash = 9000; s.waits = goalMet(s); expect(s.waits).toBe(false);
    expect(achieve(s, () => openShop(s, 'station'))).toBe(true); expect(s.level).toBe(kiosk + 1);
    s.level = kiosk - 1; s.cash = 50000; s.waits = goalMet(s); expect(s.waits).toBe(true); expect(achieve(s, () => {})).toBe(false);
    endMonth(s); nextMonth(s); expect(s.level).toBe(kiosk);
    expect(s.leveled).toBe(s.month); s.waits = false; s.shops.pop(); s.cash = 9000; expect(achieve(s, () => openShop(s, 'station'))).toBe(false); expect(s.waits).toBe(true); // one level a month
  });
  it('never stop, and nothing breaks after the last thing that has been built', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const s = traveller(seed); expect(s.level).toBe(LAST_LEVEL);
      for (let m = 0; m < 150; m++) { audited(s, seed % 2 ? sensible : (x) => { while (x.moves > 0 && random01(x) < 0.7) randomPlay(x); }); expect(goalOf(s).need).toBeGreaterThan(0); expect(Number.isSafeInteger(s.cash)).toBe(true); }
      expect(isOpen(s, 'pier')).toBe(true); expect(s.level).toBeGreaterThanOrEqual(LAST_LEVEL);
    }
  }, 60000);
});

describe('old saves', () => {
  const saves = import.meta.glob<string>('./saves/*.json', { query: '?raw', import: 'default', eager: true });
  it('open in Lowside, exactly as rich as they were, and play on', () => {
    expect(Object.keys(saves).length).toBeGreaterThan(5);
    for (const raw of Object.values(saves)) {
      const old = JSON.parse(raw) as { cash: number; month: number; level: number; shops: unknown[]; phase: string };
      const s = openSave(raw); expect(s.version).toBe(6); expect(s.city).toBe('lowside'); expect([s.cash, s.month, s.shops.length, s.phase]).toEqual([old.cash, old.month, old.shops.length, old.phase]); expect(isOpen(s, 'costa')).toBe(false);
      expect(openSave(JSON.stringify(s))).toEqual(s);
      if (s.phase === 'report') nextMonth(s);
      settle(s); endMonth(s); nextMonth(s); for (let m = 0; m < 24; m++) audited(s, sensible);
    }
  });
  it('keep everything they had opened, and nobody is sent back to the start', () => {
    const { leveled: _, ...now } = newGame(1, 0), at = (level: number): State => openSave(JSON.stringify({ ...now, version: 5, level }));
    expect(at(1).level).toBe(1); expect(isOpen(at(17), 'plaza')).toBe(true); expect(isOpen(at(17), 'street')).toBe(false); expect(isOpen(at(38), 'crown')).toBe(true); expect(at(39).level).toBe(LAST_LEVEL); expect(at(42).level).toBe(LAST_LEVEL + 3);
    for (let l = 2; l <= 38; l++) expect(at(l).level).toBeGreaterThan(at(l - 1).level - 1);
  });
  it('are refused when they come from somewhere unknown', () => { expect(() => openSave('{"version":2}')).toThrow(/version 2/); });
});

/** The test's own dice, so it never disturbs the game's. */
let dice = 1;
function random01(_: State): number { dice = (dice * 16807) % 2147483647; return dice / 2147483647; }
