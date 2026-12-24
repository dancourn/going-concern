import { NEWSWORTHY } from '../content/frontpage';
import { ADS, LEADS, STORIES, type Lead, type Story } from '../content/news';
import { PREP, REPORTERS, REPORTER_IDS, type Kind, type ReporterId } from '../content/reporters';
import { SITES } from '../content/sites';
import { isOpen } from '../content/levels';
import { allShops, earn, spend } from './books';
import { calendarMonth } from './market';
import { chance, random, sample } from './rng';
import { hash } from './menu';
import type { Headline, Outcome, Paper, SiteId, State } from './types';
import { remember } from './wire';

/** Three stories a month, about three different things, by three different people. */
const PRINTED = 3;
/** How often each reporter in a city is right. Who gets which is dealt out again in every game, so the only way to know is to keep score. */
const ACCURACY = [0.9, 0.65, 0.4, 0.2, 0.1, 0.05];
const team = (s: State): ReporterId[] => REPORTER_IDS.filter((id) => REPORTERS[id].city === s.city);
/** Nobody in the game ever says this out loud. */
export function accuracyOf(s: State, id: ReporterId): number {
  const dealt = REPORTER_IDS.filter((x) => REPORTERS[x].city === REPORTERS[id].city).sort((a, b) => hash(`${s.tastes}${a}`) - hash(`${s.tastes}${b}`));
  return ACCURACY[dealt.indexOf(id)]!;
}

export function storyBy(id: string): Story {
  const story = STORIES.find((x) => x.id === id);
  if (!story) throw new Error(`Unknown story ${id}`);
  return story;
}
/** What a story moves, so no two in one paper are about the same thing. */
const touches = (x: Story): string[] => (typeof x.traffic === 'number' ? ['everyone'] : [...Object.keys(x.traffic ?? {}), ...(x.ingredients ? ['food'] : []), ...(x.wages ? ['wages'] : [])]);
const openHere = (s: State): SiteId[] => s.shops.filter((x) => x.shut === null).map((x) => x.site);
/** Whether it could happen here and now, and you would notice. */
const matters = (s: State, x: Story): boolean =>
  (!x.city || x.city === s.city) && (!x.season || x.season.includes(calendarMonth(s.month))) && (typeof x.traffic !== 'object' || openHere(s).some((site) => (x.traffic as Partial<Record<SiteId, number>>)[site] !== undefined));

const YEAR = 12, REST = 3;
const age = (s: State, printed: Paper['printed'], key: string): number => s.month - (printed[key] ?? -Infinity);
/** Writes this month's stories. True or not, a story is written the same way, and never twice in a year. */
function write(s: State, printed: Paper['printed']): Headline[] {
  const out: Headline[] = [], possible = STORIES.filter((x) => matters(s, x) && age(s, printed, x.id) >= REST);
  for (const x of sample(s, possible, possible.length)) {
    if (out.length === PRINTED) break;
    if (out.some((h) => touches(storyBy(h.shock)).some((t) => touches(x).includes(t)))) continue;
    const by = sample(s, team(s), 6).find((id) => REPORTERS[id].beats.includes(x.beat) && !out.some((h) => h.by === id));
    const fresh = x.texts.flatMap((text, i) => (age(s, printed, `${x.id}/${i}`) > YEAR ? [{ text, key: `${x.id}/${i}` }] : []));
    if (!by || fresh.length === 0) continue;
    const { text, key } = sample(s, fresh, 1)[0]!;
    printed[x.id] = printed[key] = s.month;
    out.push({ text, by, shock: x.id, holds: chance(s, accuracyOf(s, by)) });
  }
  return out;
}

/** Whatever hasn't been printed for the longest. */
function stalest<T>(s: State, printed: Paper['printed'], items: { key: string; what: T }[]): T {
  const oldest = Math.max(...items.map((x) => age(s, printed, x.key))), { key, what } = sample(s, items.filter((x) => age(s, printed, x.key) === oldest), 1)[0]!;
  printed[key] = s.month;
  return what;
}
/** The front page is about you when you give it a reason, and otherwise about everybody else. */
function front(s: State, printed: Paper['printed']): Lead {
  const news = NEWSWORTHY.filter((x) => x.when(s)).flatMap((x) => { const leads = x.leads.flatMap((what, i) => (age(s, printed, `${x.id}#${i}`) > YEAR ? [{ key: `${x.id}#${i}`, what }] : [])); return leads.length ? [leads] : []; })[0];
  return news ? stalest(s, printed, news)(s) : stalest(s, printed, LEADS[s.city].map((what) => ({ key: what[0], what })));
}

const ARCHIVE = 3;
/** Everybody has written something before you started reading, so nobody starts without a record. */
function meet(s: State): void {
  for (const id of team(s)) if (!s.desk[id]) { const right = Array.from({ length: ARCHIVE }, () => random(s)).filter((x) => x < accuracyOf(s, id)).length; s.desk[id] = { right, wrong: ARCHIVE - right }; }
}

/** What getting ready costs when a story is false: a small part of what you sell in a month. */
const SHARE = 0.07, LEAST = 60;
const stakeOf = (s: State): number => Math.max(LEAST, Math.round((allShops(s).reduce((a, x) => a + (x.last?.sales ?? 0), 0) * SHARE) / 20) * 20);
/** And what it brings in when the story is true. */
export const winnings = (stake: number): number => stake * 1.25;

export function printPaper(s: State, news: Lead | null): Paper {
  const open = isOpen(s, 'paper'), printed = { ...s.paper.printed };
  if (open) meet(s);
  const [lead, leadBody, pic] = news ?? front(s, printed);
  return { lead, leadBody, pic, headlines: open ? write(s, printed) : [], ad: stalest(s, printed, ADS[s.city].map((what) => ({ key: what, what }))), stake: stakeOf(s), bet: null, last: [], printed };
}

export function kindOf(x: Story): Kind {
  if (x.ingredients) return x.ingredients > 1 ? 'dear' : 'cheap';
  if (x.wages) return x.wages > 1 ? 'costly' : 'easy';
  return Math.max(...Object.values(typeof x.traffic === 'number' ? { all: x.traffic } : x.traffic!)) >= 1.15 ? 'more' : 'fewer';
}
/** What would happen to you, in numbers. */
export function ifTrue(s: State, x: Story): { text: string; good: boolean } {
  const by = (m: number): number => Math.round(Math.abs(m - 1) * 100), crowd = (m: number): string => `${by(m)}% ${m > 1 ? 'more' : 'fewer'} people`, kind = kindOf(x), good = kind === 'more' || kind === 'cheap' || kind === 'easy';
  if (x.ingredients) return { text: `Ingredients cost ${by(x.ingredients)}% ${x.ingredients > 1 ? 'more' : 'less'}`, good };
  if (x.wages) return { text: `Wages go ${x.wages > 1 ? 'up' : 'down'} ${by(x.wages)}%`, good };
  if (typeof x.traffic === 'number') return { text: `${crowd(x.traffic)} everywhere`, good };
  const sites = openHere(s).flatMap((id) => { const m = (x.traffic as Partial<Record<SiteId, number>>)[id]; return m ? [`${crowd(m)} at ${SITES[id].name}`] : []; });
  return { text: sites.join(' and '), good };
}

/** Get ready for one story, or change your mind. It is free until the month is over. */
export function bet(s: State, index: number): void {
  if (!isOpen(s, 'paper') || s.phase !== 'plan') throw new Error(`Can't act on a story during "${s.phase}" at level ${s.level}`);
  const story = s.paper.headlines[index];
  if (!story) throw new Error(`No story ${index}`);
  s.paper.bet = isBet(s.paper, story) ? null : { ...story };
}
export const isBet = (p: Paper, h: Headline): boolean => p.bet?.text === h.text;

/** The month is over, so everybody can see who was right. If you got ready for a story in the city you left, that one counts too. */
export function outcomes(p: Paper): Outcome[] {
  const told = p.bet && !p.headlines.some((h) => isBet(p, h)) ? [...p.headlines, p.bet] : p.headlines;
  return told.map((h) => ({ ...h, made: !isBet(p, h) ? 0 : h.holds ? winnings(p.stake) : -p.stake }));
}
/** Keeps score, and settles what you got ready for. */
export function settle(s: State): void {
  for (const x of outcomes(s.paper)) {
    s.desk[x.by]![x.holds ? 'right' : 'wrong'] += 1;
    if (x.made === 0) continue;
    const { won, lost } = PREP[kindOf(storyBy(x.shock))], [label, why] = x.holds ? won : lost, name = REPORTERS[x.by].name;
    if (x.holds) earn(s, label, x.made, `${why} ${name} was right.`);
    else spend(s, label, -x.made, `${why} ${name} was wrong.`);
    remember(s, x.holds ? 'good-tip' : 'bad-tip');
  }
}
