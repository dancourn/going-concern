import { describe, expect, it } from 'vitest';
import { CHATTER, chatter, choices, type Speaker } from '../src/content/chatter';
import { MOMENTS, MOMENT_IDS } from '../src/content/moments';
import { DISHES } from '../src/content/dishes';
import { newGame } from '../src/sim/game';
import { beginMoment, finishMoment, momentDue } from '../src/sim/moments';
import type { State } from '../src/sim/types';

const at = (seed: number, change: Partial<State> = {}): State => Object.assign(newGame(seed, 0), { level: 6, month: 9, cash: 9000 }, change);
const clean = (x: string): void => { expect(x.length).toBeGreaterThan(3); expect(x).not.toMatch(/\u2014|undefined|NaN|\bqueue/); };
const SPEAKERS: Speaker[] = ['person', 'kid', 'line', 'sprinter', 'bather', 'driver', 'dog', 'cat', 'bird'];

describe('street moments', () => {
  it('happens at most once a month, and never before level 4', () => {
    expect(momentDue(at(1, { level: 3 }))).toBe(false);
    const s = at(1); expect(momentDue(s)).toBe(true); beginMoment(s); expect(momentDue(s)).toBe(false); expect(() => beginMoment(s)).toThrow();
    s.month++; expect(momentDue(s)).toBe(true);
  });
  it('plays the same way from the same save, and reloading gives nothing extra', () => {
    for (let seed = 1; seed < 40; seed++) {
      const s = at(seed), twin = structuredClone(s), id = beginMoment(s); expect(beginMoment(twin)).toBe(id); if (!id) continue;
      const back = JSON.parse(JSON.stringify(s)) as State; expect(momentDue(back)).toBe(false);
      finishMoment(s, id); finishMoment(twin, id); expect(twin).toEqual(s); expect(() => finishMoment(s, id)).toThrow();
      expect(() => finishMoment(JSON.parse(JSON.stringify(s)) as State, id)).toThrow();
    }
  });
  it('shows every moment of a city sooner or later, and only that city', () => {
    for (const city of ['lowside', 'costa'] as const) {
      const s = at(5, { city, cash: 90000 }), met = new Set<string>(); for (let i = 0; i < 60; i++) { s.month++; const id = beginMoment(s); if (id) { met.add(id); expect(MOMENTS[id].cities).toContain(city); } }
      expect([...met].sort()).toEqual(MOMENT_IDS.filter((id) => MOMENTS[id].cities.includes(city)).sort()); expect(met.size).toBeGreaterThanOrEqual(8);
    }
  });
  it('rewards every one, and the books agree with the cash', () => {
    for (const id of MOMENT_IDS) {
      const s = at(3); s.memories['moment'] = s.memories[`moment-${id}`] = s.month; const cash = s.cash, rep = s.shops[0]!.reputation, before = s.ledger.length, got = finishMoment(s, id);
      expect(s.cash - cash).toBe(s.ledger.slice(before).reduce((a, x) => a + x.cash, 0));
      if ('cash' in got) { expect(got.cash).toBeGreaterThanOrEqual(50); expect(got.cash).toBeLessThan(400); } else expect(s.shops[0]!.reputation).toBeGreaterThan(rep);
      const m = MOMENTS[id]; for (const x of [m.call, m.thanks, ...m.almost]) { clean(x); expect(x.length).toBeLessThanOrEqual(48); }
    }
  });
});

describe('what people say', () => {
  const ear = (s: State, who: Speaker) => ({ s, who, shop: s.shops[0]!, raining: false });
  it('has plenty of short, plain lines with names of their own', () => {
    expect(CHATTER.length).toBeGreaterThanOrEqual(120); expect(new Set(CHATTER.map((l) => l.id)).size).toBe(CHATTER.length);
    for (const l of CHATTER) if (typeof l.say === 'string') { clean(l.say); expect(l.say.length, l.say).toBeLessThanOrEqual(56); }
  });
  it('always has something to say, for everybody, in every month and mood', () => {
    for (const who of SPEAKERS) for (const city of ['lowside', 'costa'] as const) for (let month = 1; month <= 12; month++) for (const shop of [true, false]) {
      const s = at(month, { city, month }); s.shops[0]!.dish = (Object.keys(DISHES) as (keyof typeof DISHES)[])[month]!; s.market.mood = (['calm', 'boom', 'crash'] as const)[month % 3]!;
      const all = choices({ s, who, shop: shop ? s.shops[0]! : null, raining: month % 2 === 0 }); expect(all.length, `${who} in ${city}`).toBeGreaterThan(0);
      for (const l of all) { clean(l.text); expect(l.text.length, l.text).toBeLessThanOrEqual(68); }
    }
  });
  it('talks about the real price, and nothing comes back soon', () => {
    const s = at(2); s.shops[0]!.price = 1; expect(choices(ear(s, 'person')).some((l) => l.text === "$1.00? I'll take two.")).toBe(true); expect(choices(ear(s, 'person')).some((l) => l.id.startsWith('dear'))).toBe(false);
    s.shops[0]!.price = 14; expect(choices(ear(s, 'person')).some((l) => l.id === 'dear-that')).toBe(true); expect(choices(ear(s, 'person')).some((l) => l.id.startsWith('cheap'))).toBe(false);
    const lately: string[] = []; for (let i = 0; i < 12; i++) { const l = chatter(ear(s, 'person'), lately, (i * 0.37) % 1); expect(lately).not.toContain(l.id); lately.push(l.id); }
  });
  it('remembers what you did', () => {
    const s = at(4); s.memories['saved-block'] = 5; const said = choices(ear(s, 'person')).map((l) => l.id); expect(said).toContain('saved-block'); expect(said).not.toContain('sold-block');
  });
});
