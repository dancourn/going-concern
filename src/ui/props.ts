import type { State } from '../sim/types';
import { allShops, netWorth } from '../sim/books';
import { BONDS } from '../content/bonds';
import { loudest } from '../content/chapters';
import { money } from './format';
import { TRAITS } from './views';
import { pic } from './pictures';

/** Things held up to the camera in a film: your sign, a magazine, a drawing on the back of an invoice. The styles are in film.css. */

const bulbs = (n: number): string => Array.from({ length: n }, (_, i) => `<s style="--n:${i}"></s>`).join('');
/** Your sign. The first letter lights up after `from` seconds, and the rest `LETTER` seconds apart. */
export const LETTER = 0.34;
export const SIGN = [...'YOURS'];
export const marquee = (from: number): string => `<div class="marquee" style="--from:${from}s"><div class="bulbs">${bulbs(12)}</div><b>${SIGN.map((x, i) => `<i style="--n:${i}">${x}</i>`).join('')}</b><div class="bulbs">${bulbs(12)}</div></div>`;

/** Everything you did so far, on one long receipt. */
export const tally = (s: State): string => `<div class="lastone"><h3>The story so far</h3><dl>${[['In business for', `${s.month + 1} months`], ['Customers served', allShops(s).reduce((a, x) => a + x.served, 0).toLocaleString('en-US')], ['Shops', `${allShops(s).length}`], ['Decisions you can\'t take back', `${Object.keys(BONDS).filter((k) => s.memories[k] !== undefined).length}`], ['Worth today', money(netWorth(s))]].map(([what, n]) => `<div><dt>${what}</dt><dd class="num">${n}</dd></div>`).join('')}</dl></div>`;
/** The magazine with you on the front. */
export const cover = (s: State): string => `<div class="mag"><header>Counter</header><small>The food business magazine</small>${pic(s.outfit)}<h3>From one<br>cart to<br>five shops</h3><ul><li>${TRAITS[loudest(s)].name}?<br>We asked the city</li></ul><em>By Kiki Glow</em></div>`;

/** The shop you keep drawing on the back of Marge's invoices. It draws itself. */
export const sketch = (): string => `<div class="invoice"><header><b>Invoice</b><span>400 buns</span></header><svg viewBox="0 0 300 210" aria-hidden="true">${[
  'M10 168q22-9 44 0t44 0 44 0 44 0 44 0 44 0', 'M20 184q22-8 44 0t44 0 44 0 44 0 44 0', // the sea
  'M14 138h250M30 138v40M74 138v40M118 138v40M162 138v40M206 138v40M250 138v40', // the pier
  'M92 138V88h112v50', 'M82 88h132l-14-24H96z', 'M108 64l-6 24M130 64l-3 24M152 64l1 24M174 64l4 24', // the shop, and its awning
  'M104 112h88M110 112v26M186 112v26', 'M120 100v12M136 100v12M160 100v12M176 100v12', // the counter
  'M126 26h44v26h-44zM136 52v12M160 52v12', 'M154 31q-12 2-12 10a6 6 0 1 0 12 0q0-6-11-3', // the number six
  'M232 112a8 8 0 1 0 .1 0M232 128v10M52 116a7 7 0 1 0 .1 0M52 130v8M68 118a7 7 0 1 0 .1 0M68 132v6', // people
].map((d, i) => `<path pathLength="1" style="--n:${i}" d="${d}"/>`).join('')}</svg><p>My idea!</p></div>`;
