import { describe, expect, it } from 'vitest';
import type { CityId, State } from '../src/sim/types';
import { endMonth, newGame, nextMonth } from '../src/sim/game';
import { accuracyOf, bet, ifTrue, isBet, kindOf, outcomes, printPaper, storyBy, winnings } from '../src/sim/press';
import { ADS, LEADS, STORIES } from '../src/content/news';
import { NEWSWORTHY } from '../src/content/frontpage';
import { PREP, REPORTERS, REPORTER_IDS, type ReporterId } from '../src/content/reporters';
import { isOpen, levelAfter } from '../src/content/levels';
import { equity } from '../src/sim/books';
import { hireManager } from '../src/sim/actions';
import { openSave } from '../src/sim/save';
import { SITES } from '../src/content/sites';
import { sail } from '../src/sim/cities';
import { random } from '../src/sim/rng';
import { pic } from '../src/ui/pictures';
import { audited, sensible } from './players';

/** What a story is worth to somebody who only looks at the record under the name. */
const trust = (s: State, id: ReporterId): number => { const { right, wrong } = s.desk[id]!; return (right + 0.8) / (right + wrong + 2); };
const reader = (s: State): void => { const best = s.paper.headlines.map((h, i) => ({ i, p: trust(s, h.by) })).sort((a, b) => b.p - a.p)[0]; if (best && best.p > 0.45) bet(s, best.i); };
const guesser = (s: State): void => { if (s.paper.headlines.length) bet(s, Math.floor(random(s) * s.paper.headlines.length)); };
/** What getting ready brought in, as a part of what the shops made, over a few years of reading. */
function career(seed: number, how: (s: State) => void): { made: number; bets: number; right: number; months: number; earned: number } {
  const s = newGame(seed, 0), out = { made: 0, bets: 0, right: 0, months: 0, earned: 0 };
  for (let m = 0; m < 110; m++) {
    const open = isOpen(s, 'paper');
    let won = 0;
    audited(s, (x) => { sensible(x); if (open) how(x); });
    for (const x of s.paper.last) won += x.made;
    if (open) { out.months++; out.made += won; if (won) out.bets++; if (won > 0) out.right++; out.earned += s.history.at(-1)!.made - won; }
  }
  return out;
}

/** Somebody who has every shop in one city and reads on for years, without doing anything else. */
function reads(city: CityId, seed: number, months: number, look: (s: State) => void): State {
  const s = newGame(seed, 0), stand = s.shops[0]!, all = (c: CityId) => Object.values(SITES).filter((x) => x.city === c).map((x) => ({ ...stand, site: x.id, rent: x.rent }));
  Object.assign(s, { event: null, city, level: levelAfter(['paper']), cash: 1e8, openingCash: 1e8, ledger: [], shops: all(city), ownerAt: all(city)[0]!.site }); s.paper = printPaper(s, null);
  for (let m = 0; m < months; m++) { if (s.phase !== 'plan') { s.phase = 'plan'; s.event = s.scene = null; } look(s); endMonth(s); nextMonth(s); }
  return s;
}

describe('the paper', () => {
  it('pays people who look at who wrote it, and costs people who guess', () => {
    const all = (how: (s: State) => void) => { const xs = Array.from({ length: 16 }, (_, i) => career(i + 1, how)), sum = (f: (x: (typeof xs)[number]) => number) => xs.reduce((a, x) => a + f(x), 0); return { share: sum((x) => x.made) / sum((x) => x.earned), bets: sum((x) => x.bets) / sum((x) => x.months), right: sum((x) => x.right) / sum((x) => x.bets) }; };
    const good = all(reader), bad = all(guesser);
    console.log('getting ready for stories, as a part of what the shops make: reading', good, 'guessing', bad);
    expect(good.share).toBeGreaterThan(0.05); expect(good.share).toBeLessThan(0.12); expect(bad.share).toBeLessThan(0);
  }, 120000);
  it('says exactly what a story makes or costs, puts it on its own line, and keeps the books straight', () => {
    let won = 0, lost = 0;
    reads('lowside', 3, 60, (s) => {
      const was = s.month % 3; bet(s, was); expect(isBet(s.paper, s.paper.headlines[was]!)).toBe(true); bet(s, was); expect(s.paper.bet).toBeNull(); bet(s, (was + 1) % 3); bet(s, was); expect(s.moves).toBe(3);
      const story = s.paper.headlines[was]!, prep = PREP[kindOf(storyBy(story.shock))], before = equity(s) - s.ledger.reduce((a, e) => a + e.profit + e.capital, 0), { stake } = s.paper, { right, wrong } = s.desk[story.by]!, copy = structuredClone(s), r = endMonth(copy);
      const line = r.entries.filter((e) => [prep.won[0], prep.lost[0]].includes(e.label)); expect(line).toHaveLength(1); expect(line[0]!.profit).toBe(story.holds ? winnings(stake) : -stake); expect(line[0]!.why).toContain(REPORTERS[story.by].name);
      expect(equity(copy) - before).toBe(r.entries.reduce((a, e) => a + e.profit + e.capital, 0)); expect(copy.desk[story.by]).toEqual({ right: right + Number(story.holds), wrong: wrong + Number(!story.holds) }); if (story.holds) won++; else lost++;
      expect(r.shocks).toEqual(expect.arrayContaining(s.paper.headlines.filter((h) => h.holds).map((h) => storyBy(h.shock).result)));
    });
    expect(won).toBeGreaterThan(8); expect(lost).toBeGreaterThan(20);
  });
  it('never prints the same story twice in a year, or two about the same thing, and always has three', () => {
    for (const city of ['lowside', 'costa'] as const) for (let seed = 1; seed <= 12; seed++) {
      const printed: string[][] = []; const fronts = new Set<string>();
      reads(city, seed, 72, (s) => { const p = s.paper, now = [p.lead, p.ad, ...p.headlines.map((h) => h.text)]; expect(p.headlines).toHaveLength(3); expect(new Set(p.headlines.map((h) => h.by)).size).toBe(3); for (const text of now) expect(printed.slice(-12).flat(), text).not.toContain(text); printed.push(now); fronts.add(p.lead); for (const h of p.headlines) { expect(ifTrue(s, storyBy(h.shock)).text).toMatch(/\d%/); expect(REPORTERS[h.by].city).toBe(city); } });
      expect(fronts.size).toBeGreaterThan(24);
    }
  });
  it('has enough to choose from in a small town with two stands', () => { for (let seed = 1; seed <= 20; seed++) { let short = 0; const s = newGame(seed, 0); s.level = levelAfter(['paper']); for (let m = 0; m < 36; m++) { audited(s, () => {}); short += s.paper.headlines.length < 3 ? 1 : 0; } expect(short).toBeLessThanOrEqual(2); } });
  it('is written by people who are good at it in one game and hopeless in the next', () => {
    const best = new Set<string>(), hit = { right: 0, wrong: 0 };
    for (let seed = 1; seed <= 40; seed++) { const s = reads('costa', seed, 12, () => {}); best.add(REPORTER_IDS.filter((x) => REPORTERS[x].city === 'costa').sort((a, b) => accuracyOf(s, b) - accuracyOf(s, a))[0]!); for (const r of Object.values(s.desk)) { hit.right += r.right; hit.wrong += r.wrong; } }
    expect(best.size).toBe(6); expect(hit.right / (hit.right + hit.wrong)).toBeGreaterThan(0.32); expect(hit.right / (hit.right + hit.wrong)).toBeLessThan(0.45);
  });
  it('still pays when you sail off after getting ready, and shows it in the other paper', () => {
    const s = reads('lowside', 5, 3, () => {}); s.phase = 'plan'; s.event = s.scene = null; s.level = levelAfter(['costa']); s.moves = 3; hireManager(s, 'corner', 'priya');
    const got = s.paper.headlines.findIndex((h) => h.holds); bet(s, Math.max(0, got)); const { text } = s.paper.bet!; sail(s, 'costa', 'priya'); expect(s.paper.bet!.text).toBe(text); expect(outcomes(s.paper).filter((x) => x.made !== 0).map((x) => x.text)).toEqual([text]);
    endMonth(s); nextMonth(s); expect(s.paper.last).toHaveLength(4); expect(s.paper.last.filter((x) => x.made !== 0)).toHaveLength(1); expect(s.paper.bet).toBeNull();
  });
  it('writes about you, when you give it a reason', () => {
    for (const x of NEWSWORTHY) { const s = reads('lowside', 1, 9, () => {}); s.rival.losingStreak = 3; for (const make of x.leads) { const [head, body, art] = make(s); expect(head.length + body.length, head).toBeLessThan(190); expect(() => pic(art), art).not.toThrow(); expect(`${head}${body}`).not.toMatch(/NaN|undefined|\u2014/); } }
    const s = reads('lowside', 1, 9, () => {}); s.memories['closed-shop'] = s.month - 1; s.history = []; s.firsts = {}; expect(['Hot dog business closes one of its shops', 'One hot dog shop fewer in town']).toContain(printPaper(s, null).lead);
  });
  it('is printed fresh for games from before you could act on it', () => {
    const { woes: _w, towed: _t, over: _o, chest: _c, desk: _d, ...old } = reads('lowside', 2, 6, () => {}), then = { lead: 'Old news', leadBody: '', ad: '', headlines: [{ text: 'Very old news', byline: 'Dot Kowalski', shock: 'rain', checked: true }] };
    for (const phase of ['plan', 'report'] as const) { const s = openSave(JSON.stringify({ ...old, version: 6, phase, paper: then })); expect(s.paper.headlines).toHaveLength(phase === 'plan' ? 3 : 0); expect(s.paper.last).toEqual([]); expect(Object.keys(s.desk)).toHaveLength(6); if (phase === 'plan') { bet(s, 0); endMonth(s); } nextMonth(s); expect(s.paper.headlines).toHaveLength(3); expect(s.paper.last).toHaveLength(phase === 'plan' ? 3 : 0); }
  });
  it('has a picture for everybody and everything, and plenty of all of it', () => {
    for (const id of REPORTER_IDS) { expect(() => pic(`press-${id}`)).not.toThrow(); expect(new Set(REPORTERS[id].beats).size).toBe(2); }
    for (const [, , art] of Object.values(LEADS).flat()) expect(() => pic(art), art).not.toThrow();
    expect(STORIES.length).toBeGreaterThanOrEqual(50); expect(new Set(STORIES.map((x) => x.id)).size).toBe(STORIES.length); expect(REPORTER_IDS.length).toBe(12); for (const all of Object.values(ADS)) expect(new Set(all).size).toBe(16);
    const texts = STORIES.flatMap((x) => x.texts); expect(new Set(texts).size).toBe(texts.length); for (const x of STORIES) { expect(x.texts.length, x.id).toBeGreaterThanOrEqual(3); for (const city of x.city ? [x.city] : (['lowside', 'costa'] as const)) expect(REPORTER_IDS.filter((id) => REPORTERS[id].city === city && REPORTERS[id].beats.includes(x.beat)).length, `${x.id} in ${city}`).toBe(2); }
    expect(JSON.stringify([STORIES, LEADS, ADS, REPORTERS, PREP])).not.toMatch(/\u2014|\b(colour|neighbour|harbour|favourite|realise)\b/);
  });
});
