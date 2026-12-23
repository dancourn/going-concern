import { shopAt } from '../sim/actions';
import { DISHES } from '../content/dishes';
import { SITES } from '../content/sites';
import type { RushScene, State } from '../sim/types';
import { bubble } from './views';
import { rich, signed } from './format';
import { pic } from './pictures';
import { settings } from '../settings';

const TOPPINGS = ['ketchup', 'mustard', 'onion', 'pickle'] as const;
export type Topping = (typeof TOPPINGS)[number];
const NAMES: Record<Topping, string> = { ketchup: 'Ketchup', mustard: 'Mustard', onion: 'Onions', pickle: 'Pickles' };
const SECONDS = 20, SLIP = 1;

/** The counter during a rush. It only counts how many you serve; what that is worth is up to the rules. */
export class Rush {
  served = 0; streak = 0; want: Topping[] = []; has: Topping[] = []; slip = 0; guest = 0;
  private readonly from = performance.now();
  /** Less motion means more time. */
  readonly long = settings.calm ? SECONDS * 1.5 : SECONDS;
  private lost = 0;
  constructor() { this.next(); }
  private next(): void {
    const n = 1 + Math.floor(Math.random() * Math.min(3, 1 + this.served / 3));
    this.want = [...TOPPINGS].sort(() => Math.random() - 0.5).slice(0, n); this.has = []; this.guest += 1;
  }
  get left(): number { return Math.max(0, this.long - (performance.now() - this.from) / 1000 - this.lost); }
  /** Puts something on. Returns whether they wanted it. */
  add(t: Topping): boolean {
    if (!this.want.includes(t) || this.has.includes(t)) { this.lost += SLIP; this.streak = 0; this.slip += 1; return false; }
    this.has.push(t);
    if (this.has.length === this.want.length) { this.served += 1; this.streak += 1; this.next(); }
    return true;
  }
}

const GUESTS = ['edna', 'gus', 'kiki', 'dev', 'toni', 'rudy', 'priya', 'bloom', 'sal', 'dale'];
export function rushView(s: State, x: RushScene, live: Rush | null): string {
  const dish = shopAt(s, x.site).dish;
  if (x.result) {
    const r = x.result, line = r.served >= 15 ? 'The crew is standing very still. One of them starts to clap.' : r.served >= 8 ? 'You are covered in mustard, and people are smiling at you. These may be related.' : 'They were patient. They were *very* patient.';
    return bubble(`<h2>${r.served >= 15 ? 'Unbelievable' : r.served >= 8 ? 'That was a rush' : 'You found the napkins'}</h2><p class="num big" data-count="${r.tips}" data-plus>${signed(r.tips)}</p><div class="stats">${`<div><small>Served</small><span class="num">${r.served}</span></div><div><small>Your best</small><span class="num">${s.rushBest}</span></div><div><small>Bigger crowd</small><span class="num up">+${r.crowd}%</span></div>`}</div><p class="speech">${rich(line)}</p><button class="go" data-do="leave">Hang up the apron</button>`, 'rushed');
  }
  if (!live) return bubble(`<div class="chef">${pic('rush')}</div><h2>Twelve o'clock</h2><p class="speech">${rich(`Half the street wants ${DISHES[dish].name.toLowerCase()} at ${SITES[x.site].name}, all at once. **Tap what each person asks for.** A wrong one costs you a second.`)}</p><button class="go" data-do="apron">Tie the apron on</button>`, 'rushing');
  const guest = GUESTS[live.guest % GUESTS.length]!;
  return `<div class="counter" data-key="counter" data-leave="fade"><div class="clock"><i style="animation-duration:${live.long}s"></i></div><div class="tally"><span class="num big">${live.served}</span><small>served${live.streak >= 4 ? `, ${live.streak} in a row` : ''}</small></div>
<div class="guest" data-key="guest-${live.guest}" data-leave="flick">${pic(guest, 'face')}<div class="order">${live.want.map((t) => `<span class="${live.has.includes(t) ? 'on' : ''}">${pic(t)}</span>`).join('')}</div></div>
<div class="plated" data-key="plate-${live.guest}">${pic(dish)}</div><div class="toppings ${live.slip % 2 ? 'slip' : live.slip ? 'slip2' : ''}">${TOPPINGS.map((t) => `<button data-do="top:${t}" aria-label="${NAMES[t]}">${pic(t)}<small>${NAMES[t]}</small></button>`).join('')}</div></div>`;
}
export const best = (s: State): string => (s.rushBest ? `Your best is ${s.rushBest}.` : 'Tips, and a bigger crowd all month.');
