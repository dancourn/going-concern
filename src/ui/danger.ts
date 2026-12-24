import { BLOWS, THREAT, WARNINGS } from '../content/worries';
import { MISHAPS } from '../content/mishaps';
import { SITES } from '../content/sites';
import { isOpen } from '../content/levels';
import { SHORT, premium, runway, warning, worries, type Blow } from '../sim/worries';
import type { Over, SiteId, State, WorryId } from '../sim/types';
import { bubble, face } from './views';
import { money, rich } from './format';
import { ICON } from './icons';
import { pic } from './pictures';
import type { Tab } from './shop';

const where = (site: SiteId | null, s: State): string => (site && s.shops.length > 1 ? ` at ${SITES[site].name}` : '');

/** How long the money lasts, once that is a number worth worrying about. */
export function countdown(s: State): string {
  const left = runway(s);
  if (left >= SHORT || s.phase !== 'plan') return '';
  const n = Math.floor(left);
  return `<b class="left" data-key="left-${n}">${n === 0 ? 'Runs out this month' : `${n} ${n === 1 ? 'month' : 'months'} left`}</b>`;
}
/** Marge speaks up about whatever is hurting you most, and offers to take you there. */
export function warningNote(s: State): string {
  const now = warning(s);
  if (!now) return '';
  const { worry, threat } = now, w = WARNINGS[worry.id], leak = worry.id === 'burn' ? worries(s)[1] : undefined;
  const text = threat ? THREAT[threat] : leak ? `${w.say} The biggest leak: **${WARNINGS[leak.id].short.toLowerCase()}${where(leak.site, s)}**.` : w.say;
  return `<div class="tip warn" data-key="warn-${worry.id}" data-leave="file">${face('marge')}<p><strong>${w.short}${where(worry.site, s)}</strong>${rich(text)}${worry.cost > 0 && worry.id !== 'burn' ? ` <span class="num down">About ${money(worry.cost)} a month.</span>` : ''}</p><button class="round" data-do="heed:${worry.id}" aria-label="Got it">${ICON.close}</button><button class="go" data-do="fix:${(leak ?? worry).id}:${(leak ?? worry).site ?? ''}:${worry.id}">Show me</button></div>`;
}

export interface Place { site: SiteId | null; tab: Tab; at: string; say: string }
/** Where to go to put something right. No place means the Money page. */
export function placeFor(s: State, id: WorryId, site: SiteId | null): Place {
  const w = WARNINGS[id], home = site ?? s.shops[0]!.site, at = (tab: Tab, spot: string): Place => ({ site: home, tab, at: spot, say: w.do });
  switch (id) {
    case 'cheap': case 'dear': case 'loser': return at('counter', '.dial');
    case 'idle': case 'queue': return at('crew', '[data-part=crew]');
    case 'alone': return at('crew', '[data-part=managers]');
    case 'name': return isOpen(s, 'suppliers') ? at('menu', '[data-part=suppliers]') : at('crew', '[data-part=crew]');
    case 'debt': case 'burn': case 'thin': return isOpen(s, 'bank') ? { site: null, tab: 'counter', at: '.safe .sheet', say: w.do } : at('counter', '.dial');
  }
}

/** Something hit. What it was, what it cost, and how not to have it happen again. */
export function blowCard(s: State, b: Blow): string {
  if (b.id !== 'bill') {
    const x = BLOWS[b.id];
    return bubble(`<div class="hurt">${pic(x.pic)}</div><h2>${x.title}</h2><p class="speech">${rich(x.text)}</p><p class="price-paid"><small>What it cost</small><b class="num down">${b.id === 'alone' ? money(b.cost) : x.cost}</b></p><p class="learn">${rich(x.learn)}</p><button class="go" data-do="continue">Lesson learned</button>`, 'blow');
  }
  const m = MISHAPS.find((x) => x.id === b.mishap)!;
  return bubble(`<div class="hurt">${pic(m.pic)}</div><h2>${m.title}</h2><p class="speech">${rich(m.what)}</p><p class="price-paid ${b.insured ? 'saved' : ''}"><small>${b.insured ? 'Your insurance paid' : `The bill for ${SITES[b.site].name}`}</small><b class="num ${b.insured ? 'up' : 'down'}">${money(b.cost)}</b></p><p class="learn">${b.insured ? 'You paid a little every month so that today would cost nothing.' : `Something always breaks. Keep some cash back${isOpen(s, 'bank') ? `, or buy insurance under Money for ${money(premium(s))} a month` : ''}.`}</p><button class="go" data-do="continue">${b.insured ? 'Good thing I had it' : 'Pay up'}</button>`, 'blow');
}

/** The last receipt: how far you got, and what it was that sank you. */
export function lastReceipt(o: Over): string {
  return `<div class="lastone"><h3>Closed for good</h3><dl><div><dt>In business for</dt><dd class="num">${o.month} months</dd></div><div><dt>Worth at your best</dt><dd class="num">${money(Math.max(0, o.best))}</dd></div><div><dt>Still owed</dt><dd class="num down">${money(Math.max(0, o.owed))}</dd></div></dl>${o.sank.length ? `<h4>What sank you</h4><ol>${o.sank.map((x) => `<li>${pic(WARNINGS[x.id].pic)}<span>${WARNINGS[x.id].short}<small>${x.months} ${x.months === 1 ? 'month' : 'months'}</small></span><b class="num down">-${money(x.cost)}</b></li>`).join('')}</ol>` : ''}</div>`;
}

/** The last game that ended, so the next one can start a little wiser. */
export interface LastRun { months: number; best: number; sank: WorryId | null }
export const lastRunLine = (x: LastRun): string => `Last time: ${x.months} months.${x.sank ? ` ${WARNINGS[x.sank].short}.` : ''}`;
export const insuranceNote = (s: State): string => (s.insured ? `${money(premium(s))} a month. When something breaks, they pay.` : `${money(premium(s))} a month. Without it, every repair is on you.`);
