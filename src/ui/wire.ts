import { isOpen } from '../content/levels';
import { SITES } from '../content/sites';
import { STOCKS, STOCK_IDS } from '../content/stocks';
import type { State } from '../sim/types';
import { onTheWire } from '../sim/wire';
import { money } from './format';

/** Your shops and your shares, the way a stock exchange would put them. */
function quotes(s: State): string[] {
  const mark = (name: string, up: boolean, value: string): string => `<u>${name}<em class="${up ? 'rise' : 'sink'}"></em>${value}</u>`;
  return [
    ...s.shops.flatMap((x) => (x.last ? mark(SITES[x.site].name, x.last.profit >= 0, money(Math.abs(x.last.profit))) : [])),
    ...(isOpen(s, 'exchange') ? STOCK_IDS.map((id) => { const q = s.stocks[id]; return mark(STOCKS[id].tag, q.price >= (q.past.at(-2) ?? q.price), `$${q.price.toFixed(2)}`); }) : []),
  ];
}

/** What the city is saying about you, on a wall of red lamps. The tape is on it twice, so it runs round without a gap. */
export function ticker(s: State): string {
  if (s.phase !== 'plan' || !isOpen(s, 'visitors')) return ''; // nobody talks about you until somebody knows you
  const news = onTheWire(s), marks = quotes(s), letters = [...news, ...marks].join('').replace(/<[^>]+>/g, '').length;
  const tape = [...news.map((x) => `<b>${x}</b>`), ...marks].map((x) => `${x}<i></i>`).join('');
  return `<div class="wire" data-key="wire" role="status"><strong>Live</strong><div class="screen"><p data-key="tape-${s.month}-${news[0] ?? ''}" data-leave="fade" style="--long:${Math.round(letters * 0.2 + 6)}s"><span>${tape}</span><span aria-hidden="true">${tape}</span></p></div></div>`;
}
