import { FIRSTS } from '../content/firsts';
import type { History, State } from '../sim/types';
import { brief, briefSigned, fullMonth, signed, tone, yearOf } from './format';
import { ICON } from './icons';

const LETTERS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
/** January of a year, counted in months since you started. You started in March. */
const january = (year: number): number => (year - 1) * 12 - 1;
/** How deep the color is, compared to your best and worst month. */
const shade = (made: number, most: number): string => `${made < 0 ? 'red' : 'green'}" style="--k:${(0.28 + 0.72 * Math.sqrt(Math.min(1, Math.abs(made) / most))).toFixed(2)}`;
/** Good months in a row, up to now. */
const streak = (all: History[]): number => { const last = all.findLastIndex((h) => h.made < 0); return all.length - 1 - last; };
const firstsIn = (s: State, month: number): string[] => FIRSTS.filter((f) => s.firsts[f.id] === month).map((f) => f.title);

function cell(s: State, month: number, most: number, picked: number): string {
  const h = s.history.find((x) => x.month === month), letter = LETTERS[(month + 13) % 12]!, star = firstsIn(s, month).length ? '<i></i>' : '';
  if (month === s.month && !h) return `<span class="now">${letter}</span>`;
  return h ? `<button class="${shade(h.made, most)}" aria-pressed="${month === picked}" data-do="day:${month}" aria-label="${fullMonth(month)}, year ${yearOf(month)}: ${signed(h.made)}">${letter}${star}</button>` : `<span class="${month < 1 ? 'before' : 'ahead'}">${letter}</span>`;
}
function about(s: State, h: History): string {
  const won = firstsIn(s, h.month);
  return `<div class="day" data-key="day${h.month}"><p><b>${fullMonth(h.month)}, year ${yearOf(h.month)}</b><span class="num ${tone(h.made)}">${signed(h.made)}</span></p><p><span>Worth ${brief(h.netWorth)} by then</span>${won.length ? `<em>${won.join(', ')}</em>` : ''}</p></div>`;
}

/** The calendar off the wall: every month you have been in business, as good or as bad as it was. */
export function almanac(s: State, picked: number | null): string {
  const past = s.history, most = Math.max(1, ...past.map((h) => Math.abs(h.made))), best = past.reduce<History | null>((a, h) => (!a || h.made > a.made ? h : a), null), at = past.find((h) => h.month === picked) ?? past.at(-1);
  const years = Array.from({ length: yearOf(s.month) }, (_, i) => yearOf(s.month) - i), done = past.length, y = Math.floor(done / 12), m = done % 12;
  const since = [y ? `${y} ${y === 1 ? 'year' : 'years'}` : '', m || !y ? `${m} ${m === 1 ? 'month' : 'months'}` : ''].filter(Boolean).join(' and ');
  return `<div class="scrim" data-leave="fade" data-do="shut"></div><div class="object panel almanac col" data-key="almanac" data-leave="drop"><div class="leaf"><i class="ring"></i><i class="ring"></i><button class="round x" data-do="shut" aria-label="Close">${ICON.close}</button><small>In business for</small><b class="flip">${done}</b><span>${done === 1 ? 'month' : 'months'}${y ? `. That is ${since}` : ''}</span></div>
<div class="sheet">${best ? `<div class="lastmonth"><div><small>Best month</small><span class="num ${tone(best.made)}">${briefSigned(best.made)}</span></div><div><small>When</small><span class="num">${fullMonth(best.month).slice(0, 3)}, yr ${yearOf(best.month)}</span></div><div><small>Good in a row</small><span class="num">${streak(past)}</span></div></div>` : '<p class="note center">Nothing on it yet. End the month, and it gets its first color.</p>'}
${at ? about(s, at) : ''}${years.map((yr) => `<section class="annual"><h3>Year ${yr}</h3><div>${Array.from({ length: 12 }, (_, i) => cell(s, january(yr) + i, most, at?.month ?? 0)).join('')}</div></section>`).join('')}</div></div>`;
}
