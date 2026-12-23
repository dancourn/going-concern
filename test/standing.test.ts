import { describe, expect, it } from 'vitest';
import { choose, endMonth, newGame, nextMonth } from '../src/sim/game';
import { EVENTS, eventBy } from '../src/content/visitors';
import { BONDS, GONE } from '../src/content/bonds';
import { DOORS, FORKS, STORY } from '../src/content/story';
import { STANDING } from '../src/content/standing';
import { canSay, isFork } from '../src/content/events';
import { deed, heard, newRanks, rankOf, shutOut, standingMods, TRAIT_IDS, welcome } from '../src/sim/standing';
import { modsOf } from '../src/sim/mods';
import { pic } from '../src/ui/pictures';

describe('what the city thinks of you', () => {
  it('starts as nothing, and grows into ranks that change the business', () => {
    const s = newGame(1, 0); s.traits = { champion: 0, builder: 0, gambler: 0, shark: 0 };
    const before = modsOf(s); expect(standingMods(s)).toEqual([]); expect(newRanks(s)).toEqual([]);
    s.traits.shark = 10; expect(rankOf(s, 'shark')).toBe(2); expect(modsOf(s).rent).toBeLessThan(before.rent);
    expect(newRanks(s)).toEqual([{ trait: 'shark', rank: 2 }]); expect(newRanks(s)).toHaveLength(1); heard(s, 'shark', 2); expect(newRanks(s)).toEqual([]);
  });
  it('closes the opposite door, until you change your ways', () => {
    const s = newGame(1, 0); s.traits = { champion: 5, builder: 5, gambler: 0, shark: 10 };
    expect(shutOut(s, 'champion')).toBe(true); expect(welcome(s, 'champion', 1)).toBe(false); expect(welcome(s, 'builder', 1)).toBe(true);
    s.traits.champion = 11; expect(shutOut(s, 'champion')).toBe(false); expect(shutOut(s, 'shark')).toBe(true);
  });
  it('counts how you play, but not the same thing every month', () => {
    const s = newGame(1, 0), n = s.traits.shark; deed(s, 'x', 'shark'); deed(s, 'x', 'shark'); expect(s.traits.shark).toBe(n + 1); s.month += 4; deed(s, 'x', 'shark'); expect(s.traits.shark).toBe(n + 2);
  });
  it('always gives and always takes', () => { for (const t of TRAIT_IDS) for (const x of STANDING[t]) { expect(x.opens.length).toBeGreaterThan(5); expect(x.closes.length).toBeGreaterThan(5); } });
  it('has somebody waiting at every rank', () => { for (const t of TRAIT_IDS) for (const r of [1, 2, 3]) expect(DOORS.some((e) => e.door![0] === t && e.door![1] === r), `${t} ${r}`).toBe(true); });
});

describe('decisions for life', () => {
  it('have two sides that each win and cost something', () => {
    for (const e of [eventBy('will'), ...FORKS]) { expect(isFork(e), e.id).toBe(true); expect(e.choices.length, e.id).toBe(2); for (const c of e.choices) { expect(c.side!.gains.length).toBe(2); expect(c.side!.loses.length).toBe(2); expect(pic(c.side!.pic)).toContain('<img'); } }
  });
  it('leave a mark on the business that lasts', () => {
    for (const e of [eventBy('will'), ...FORKS]) for (const [i, c] of e.choices.entries()) {
      const s = newGame(3, 0); s.cash = 9000; s.openingCash = 9000; s.traits = { champion: 0, builder: 0, gambler: 0, shark: 0 }; s.event = e.id; s.phase = 'event'; const old = new Set(Object.keys(s.memories));
      choose(s, i); const marks = Object.keys(s.memories).filter((k) => !old.has(k) && BONDS[k]); expect(marks.length, `${e.id}, ${c.label}`).toBe(1);
    }
  });
  it('send people away for good', () => {
    const s = newGame(3, 0); s.level = 40; for (let m = 0; m < 80; m++) { s.memories['sold-block'] = 0; if (s.phase === 'event') { const e = eventBy(s.event!); expect(e.who !== 'edna' || STORY.includes(e) || e.followUp === true, e.id).toBe(true); choose(s, e.choices.findIndex((c) => canSay(s, c) && c.cost === undefined && !c.price)); } if (s.phase === 'scene') { s.scene = null; s.phase = 'plan'; } if (s.phase !== 'plan') break; s.cash = 90000; endMonth(s); nextMonth(s); }
    expect(EVENTS.lowside.some((e) => e.who === 'edna')).toBe(true); expect(Object.values(GONE)).toContain('sold-block');
  });
});
