import { describe, expect, it } from 'vitest';
import type { CityId, State } from '../src/sim/types';
import { choose, collectFirsts, endMonth, newGame, nextMonth } from '../src/sim/game';
import { CALLS, EVENTS, isCall } from '../src/content/visitors';
import { COSTA_ADS, COSTA_DECOYS, COSTA_LEADS, COSTA_PICTURED, COSTA_SHOCKS } from '../src/content/costa/news';
import { LEADS, PICTURED } from '../src/content/news';
import { version } from '../package.json';
import { EDITIONS } from '../src/content/editions';
import { canSay, costOf } from '../src/content/events';
import { CAST, roleOf } from '../src/content/cast';
import { say } from '../src/content/said';
import { BONDS } from '../src/content/bonds';
import { FIRSTS } from '../src/content/firsts';
import { LEVELS } from '../src/content/levels';
import { SITES } from '../src/content/sites';
import { WIRE } from '../src/content/wire';
import { equity } from '../src/sim/books';
import { TRAIT_IDS } from '../src/sim/standing';
import { shopAt } from '../src/sim/actions';

/** Living in one city with every shop open, and the other one left to a deputy. */
function settled(city: CityId, seed: number, month: number, cash: number): State {
  const s = newGame(seed, 0), stand = s.shops[0]!, all = (c: CityId) => Object.values(SITES).filter((x) => x.city === c).map((x) => ({ ...stand, site: x.id, rent: x.rent, equipment: 9000 }));
  Object.assign(s, { phase: 'plan', event: null, city, month, level: LEVELS.length, cash, openingCash: cash, ledger: [], shops: all(city), ownerAt: all(city)[0]!.site });
  s.branches = [{ city: city === 'costa' ? 'lowside' : 'costa', shops: all(city === 'costa' ? 'lowside' : 'costa'), deputy: city === 'costa' ? 'priya' : 'nell', sent: 0, months: 0, trouble: null }];
  return s;
}
const every = [EVENTS, CALLS].flatMap((x) => Object.values(x).flat());

describe('the people of two cities', () => {
  it('are enough, and each one is somebody', () => {
    expect(EVENTS.costa.length).toBeGreaterThanOrEqual(16); expect(CALLS.costa.length).toBeGreaterThanOrEqual(7); expect(CALLS.lowside.length).toBeGreaterThanOrEqual(7);
    const one = [...new Set(every)]; expect(new Set(one.map((e) => e.id)).size).toBe(one.length);
    for (const e of [...EVENTS.costa, ...CALLS.costa, ...CALLS.lowside]) expect(e.choices.length, e.id).toBeGreaterThan(1);
    for (const e of every) { expect(CAST[e.who], e.id).toBeDefined(); expect(e.choices.some((c) => c.cost === undefined && !c.price), `${e.id} has a way out without money`).toBe(true); }
  });
  it('keep the books straight, whatever you answer, rich or nearly broke', () => {
    for (const [city, list] of [...Object.entries(EVENTS), ...Object.entries(CALLS).map(([c, l]) => [c === 'costa' ? 'lowside' : 'costa', l] as const)]) for (const e of list) for (const [i, c] of e.choices.entries()) for (let seed = 1; seed <= 12; seed++) for (const rich of [false, true]) {
      const cash = rich ? 900000 : Math.max(costOf(settled(city as CityId, seed, seed, 40), c), 40);
      const s = settled(city as CityId, seed, seed, cash); if (EVENTS.lowside.includes(e) && !e.when(s)) continue; // an old story that needs its own beginning
      s.event = e.id; s.phase = 'event'; if (c.only) s.traits[c.only[0]] = 40; const worth = equity(s), where = `${e.id}, "${c.label}"`, said = choose(s, i);
      expect(said.length, where).toBeGreaterThan(10); expect(s.cash, where).toBeGreaterThanOrEqual(0);
      expect(equity(s) - worth, where).toBe(s.ledger.reduce((a, x) => a + x.profit + x.capital, 0)); expect(s.cash, where).toBe(cash + s.ledger.reduce((a, x) => a + x.cash, 0));
      for (const x of s.shops) expect(Number.isInteger(x.rent), where).toBe(true);
      collectFirsts(s); endMonth(s); nextMonth(s);
    }
  });
  it('all turn up sooner or later', () => {
    for (const city of ['costa'] as const) {
      const met = new Set<string>();
      for (let seed = 1; seed <= 24; seed++) { const s = settled(city, seed, seed, 400000); if (seed % 3 === 0) { s.memories['signed-upward'] = seed; shopAt(s, 'pier').rent *= 2; } s.memories[seed % 2 ? 'kept-name' : 'rebranded'] = s.month; s.traits[TRAIT_IDS[seed % 4]!] = 40; s.stake = seed % 2 ? 45 : 0; for (const x of s.shops) x.staff = 2; for (let m = 0; m < 60; m++) { for (const e of EVENTS[city]) if (!e.followUp && e.when(s)) met.add(e.id); /* chance picks among these */ if (s.phase === 'event') { met.add(s.event!); const e = every.find((x) => x.id === s.event)!; const ok = e.choices.flatMap((c, i) => (canSay(s, c) && s.cash >= costOf(s, c) ? [i] : [])); choose(s, ok[(seed + m) % ok.length]!); } if (s.phase === 'scene') { s.scene = null; s.phase = 'plan'; } s.cash = Math.max(s.cash, 400000); for (const b of s.branches) b.trouble = null; endMonth(s); nextMonth(s); } }
      expect(EVENTS[city].map((e) => e.id).filter((id) => !met.has(id))).toEqual([]); expect(CALLS.lowside.map((e) => e.id).filter((id) => !met.has(id))).toEqual([]); expect([...met].some(isCall)).toBe(true);
    }
  });
});

describe('the special edition', () => {
  it('is printed for the version that is being released', () => { expect(EDITIONS[0].version).toBe(version); expect(EDITIONS[0].fresh.length + EDITIONS[0].fixed.length).toBeGreaterThan(0); expect(JSON.stringify(EDITIONS)).not.toMatch(/\u2014/); });
});

describe('the news from the coast', () => {
  it('has something to say all year', () => {
    expect(COSTA_SHOCKS.length).toBeGreaterThanOrEqual(10); expect(COSTA_DECOYS.length).toBeGreaterThanOrEqual(20); expect(COSTA_LEADS.length).toBeGreaterThanOrEqual(10); expect(COSTA_ADS.length).toBeGreaterThanOrEqual(8);
    for (const [lead, body] of Object.values(LEADS).flat()) expect(PICTURED.some(([match]) => match.test(lead) || match.test(body)), lead).toBe(true);
    for (const x of COSTA_SHOCKS) expect(x.clues.length, x.id).toBeGreaterThan(1); for (const [, who] of COSTA_PICTURED) expect(CAST[who as keyof typeof CAST]).toBeDefined();
  });
  it('has a ticker line for everything you do there', () => { const s = settled('costa', 1, 5, 1000); for (const key of ['sailed', 'shut-for-winter', 'read-it-all', 'like-morty', 'sterling-left', 'pier-fund']) for (const line of WIRE[key]!) expect(line(key === 'sailed' ? 'COSTA PLENTY' : 'sands', s)).toMatch(/^[^a-z]+$/); });
  it('says something sensible in every version of the story', () => {
    for (const city of ['lowside', 'costa'] as const) for (const month of [3, 40, 90]) for (const trait of TRAIT_IDS) for (const key of [undefined, ...Object.keys(BONDS)]) {
      const s = settled(city, 1, month, 1000); s.traits[trait] = 9; s.memories['away'] = month; if (key) s.memories[key] = 1;
      for (const e of every) { const text = say(e.text, s); expect(text.length, e.id).toBeGreaterThan(20); expect(text, e.id).not.toMatch(/\u2014|undefined|NaN|\b(colour|neighbour|harbour|favourite|realise)\b/); }
      for (const who of Object.keys(CAST) as (keyof typeof CAST)[]) expect(roleOf(s, who).length).toBeGreaterThan(3);
    }
  });
  it('never shouts in the wrong language', () => {
    const text = JSON.stringify([every.map((e) => [e.title, e.text, e.choices.map((c) => [c.label, c.hint, c.run.toString()])]), COSTA_SHOCKS, COSTA_DECOYS, COSTA_LEADS, COSTA_ADS, FIRSTS.map((f) => [f.title, f.story, f.lesson])]);
    expect(text).not.toMatch(/\u2014/); expect(text).not.toMatch(/\b(colour|neighbour|harbour|favourite|realise|grey hair)\b/);
  });
});
