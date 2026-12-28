import { SITES } from '../content/sites';
import { QUIET } from '../sim/actions';
import { calendarMonth } from '../sim/market';
import type { SiteId, State } from '../sim/types';
import { MONTHS, rich } from './format';

/** Months in a row, as people say them: "January to March and October". The year is a circle, so November to February is one stretch. */
export function stretches(months: number[]): string {
  if (months.length === 12) return 'the whole year';
  const has = new Set(months), starts = months.filter((m) => !has.has((m + 11) % 12));
  const spans = starts.map((a) => { let b = a; while (has.has((b + 1) % 12)) b = (b + 1) % 12; return a === b ? MONTHS[a]! : `${MONTHS[a]} to ${MONTHS[b]}`; });
  return spans.length < 2 ? (spans[0] ?? '') : `${spans.slice(0, -1).join(', ')} and ${spans.at(-1)}`;
}

/** Twelve bars: how many people walk past in each month of the year, next to a normal one. */
export function yearAhead(s: State, site: SiteId): string {
  const { season } = SITES[site], top = Math.max(...season), now = calendarMonth(s.month), best = season.indexOf(top), quiet = season.flatMap((v, i) => (v < QUIET ? [i] : []));
  const say = quiet.length ? `Busiest in **${MONTHS[best]}**. Too quiet to pay the rent: **${stretches(quiet)}**. Save for those months while the sun is out.` : `Busiest in **${MONTHS[best]}**, and never dead. A shop like this carries the others through a bad season.`;
  return `<div class="tides" role="img" aria-label="${season.map((v, i) => `${MONTHS[i]} ${Math.round(v * 100)}%`).join(', ')}">${season.map((v, i) => `<div class="${v < QUIET ? 'quiet' : ''} ${i === now ? 'now' : ''}"><span><i style="height:${Math.max(4, (v / top) * 100)}%"></i></span><small>${MONTHS[i]![0]}</small></div>`).join('')}</div>
<div class="legend"><span><i></i>Busy enough</span><span><i class="quiet"></i>Too quiet</span><span><i class="now"></i>This month</span></div><p class="note">${rich(say)}</p>`;
}
