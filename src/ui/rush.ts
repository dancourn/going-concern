import { shopAt } from '../sim/actions';
import { ON_TOP, TUBS, type Topping } from '../content/tubs';
import { DISHES } from '../content/dishes';
import type { CityId, DishId, RushScene, State } from '../sim/types';
import { bubble } from './views';
import { rich, signed } from './format';
import { pic } from './pictures';

const GUESTS = ['edna', 'gus', 'kiki', 'dev', 'toni', 'rudy', 'priya', 'bloom', 'sal', 'dale', 'coco', 'gil', 'brenda', 'nell'];
const SECONDS = 40, READY = 1500, FEVER_AT = 8, FEVER = 5000, SMILE = 420;
/** Serve one of the big spenders and the clock gives a little back, a few times at most. */
const BONUS = 2500, BONUSES = 4;
/** When the bird comes, in seconds since the start, and how long you have to shoo it. */
const BIRDS = [13, 27], NERVE = 2600;

interface Guest { id: number; who: string; want: Topping[]; since: number; patience: number; vip: boolean; /** Set once they are on their way: happy with a dish, or fed up without one. */ out: { at: number; happy: boolean } | null }
/** What just happened, so the rest of the game can make a noise about it. */
export type Beat = 'go' | 'walk' | 'bird' | 'theft' | 'cool' | 'second' | 'over';
export type Hit = 'on' | 'wrong' | 'served' | 'blocked';

/** The counter at noon. Three people wait at once, and all of them are hungry. Every time is in milliseconds. */
export class Rush {
  served = 0; walked = 0; streak = 0; longest = 0;
  /** People served, with the big spenders and the fever counted for more. This is what they tip on. */
  points = 0;
  plate: Topping[] = []; dishes = 0; slips = 0; bird: { since: number } | null = null; fever = 0;
  shout: { text: string; n: number; hot: boolean } = { text: 'Ready?', n: 0, hot: false };
  readonly slots: (Guest | null)[] = [null, null, null];
  private readonly due: number[]; private end: number; private readonly start: number; private guests = 0; private birds = 0; private spenders = 0; private lastSecond = 99; private open = false;

  /** `slow` is for players who asked for less motion. They get more time for everything. */
  constructor(private readonly tubs: readonly Topping[], now: number, private readonly slow: number) {
    this.start = now + READY; this.end = this.start + SECONDS * 1000 * slow; this.due = [this.start, this.start + 500, this.start + 1100];
  }
  left(now: number): number { return Math.max(0, this.end - Math.max(now, this.start)); }
  readonly whole = (): number => SECONDS * 1000 * this.slow;
  get hot(): boolean { return this.fever > 0; }
  /** How far along the rush is, from 0 to 1. Everything speeds up with it. */
  private heat(now: number): number { return Math.min(1, Math.max(0, now - this.start) / this.whole()); }
  private say(text: string, hot = false): void { this.shout = { text, n: this.shout.n + 1, hot }; }

  private arrive(now: number): Guest {
    const k = this.heat(now), most = this.guests < 2 ? 1 : k < 0.3 ? 2 : k < 0.75 ? 3 : 4, vip = this.guests > 3 && this.guests % 6 === 4;
    const here = this.slots.map((g) => g?.who), free = GUESTS.filter((g) => !here.includes(g)), n = 1 + Math.floor(Math.random() * most);
    this.guests += 1;
    return { id: this.guests, who: free[Math.floor(Math.random() * free.length)]!, want: [...this.tubs].sort(() => Math.random() - 0.5).slice(0, n), since: now, patience: (vip ? 6500 : 9500 - 3800 * k) * this.slow, vip, out: null };
  }
  /** Moves the clock on, and says what happened since the last time. */
  tick(now: number): Beat[] {
    const beats: Beat[] = [];
    if (now < this.start) return beats;
    if (!this.open) { this.open = true; this.say('Go!', true); beats.push('go'); }
    if (this.left(now) === 0) return ['over'];
    const second = Math.ceil(this.left(now) / 1000);
    if (second !== this.lastSecond && second <= 5) beats.push('second');
    this.lastSecond = second;
    if (this.hot && now > this.fever) { this.fever = 0; this.plate = []; beats.push('cool'); }
    this.slots.forEach((g, i) => {
      if (!g) { if (now >= this.due[i]!) this.slots[i] = this.arrive(now); return; }
      if (g.out) { if (now - g.out.at > SMILE) { this.slots[i] = null; this.due[i] = now + (this.hot ? 0 : (380 - 260 * this.heat(now)) * this.slow); } return; }
      if (this.hot) { g.since = Math.max(g.since, now - g.patience * 0.5); return; }
      if (now - g.since > g.patience) { g.out = { at: now, happy: false }; this.walked += 1; this.streak = 0; this.say('Too slow!'); this.sweep(); beats.push('walk'); }
    });
    if (this.birds < BIRDS.length && !this.hot && !this.bird && now - this.start > BIRDS[this.birds]! * 1000 * this.slow) { this.birds += 1; this.bird = { since: now }; beats.push('bird'); }
    if (this.bird && now - this.bird.since > NERVE * this.slow) { this.bird = null; this.plate = []; this.dishes += 1; this.streak = 0; this.say('It took your lunch!'); beats.push('theft'); }
    return beats;
  }
  private get waiting(): Guest[] { return this.slots.filter((g): g is Guest => g !== null && !g.out).sort((a, b) => (a.since + a.patience) - (b.since + b.patience)); }
  private fits(g: Guest): boolean { return this.plate.every((t) => g.want.includes(t)); }
  /** Throws away a plate that nobody at the counter wants any more. */
  private sweep(): void { if (this.plate.length && !this.waiting.some((g) => this.fits(g))) { this.plate = []; this.dishes += 1; } }
  /** Puts something on the plate. When it matches an order, it goes to whoever has waited longest for it. */
  add(tub: Topping, now: number): { hit: Hit; to: number } {
    const no = { hit: 'blocked' as Hit, to: -1 };
    if (!this.open || this.bird || !this.waiting.length) return no;
    // In a fever your hands know the way: any tub is the right one.
    const want = this.hot ? this.waiting[0]! : null, t = want ? want.want.find((x) => !this.plate.includes(x))! : tub;
    if (this.plate.includes(t)) return no;
    this.plate.push(t);
    if (!this.waiting.some((g) => this.fits(g))) { this.plate = []; this.dishes += 1; this.slips += 1; this.streak = 0; this.say('Oops!'); return { hit: 'wrong', to: -1 }; }
    const g = this.waiting.find((x) => this.fits(x) && x.want.length === this.plate.length);
    if (!g) return { hit: 'on', to: -1 };
    g.out = { at: now, happy: true }; this.plate = []; this.dishes += 1; this.served += 1; this.streak += 1; this.longest = Math.max(this.longest, this.streak);
    this.points += (g.vip ? 3 : 1) * (this.hot ? 2 : 1);
    if (g.vip) { if (this.spenders < BONUSES) this.end += BONUS * this.slow; this.spenders += 1; this.say('Big spender!', true); }
    else if (!this.hot && this.streak % FEVER_AT === 0) { this.fever = now + FEVER * this.slow; this.say('Fever!', true); }
    else if (!this.hot && this.streak > 2) this.say(`${this.streak} in a row!`);
    return { hit: 'served', to: this.slots.indexOf(g) };
  }
  shoo(): void { this.bird = null; this.say('Shoo!'); }
}

const BIRD = { lowside: 'pigeon', costa: 'gull' } as const satisfies Record<CityId, string>;
/** What comes out of a bottle doesn't look like the bottle. */
const POURED: Partial<Record<Topping, string>> = { ketchup: 'pour-ketchup', mustard: 'pour-mustard', choc: 'pour-choc', cream: 'pour-cream', salsa: 'pour-ketchup', syrup: 'pour-syrup', 'syrup-red': 'pour-red', 'syrup-blue': 'pour-blue', salt: 'pour-salt', sugar: 'pour-salt' };
/** Where each thing lands on the food, in percent. */
const LANDS = [[34, 30], [62, 26], [48, 50], [74, 48]] as const;
const guest = (g: Guest, plate: readonly Topping[]): string => {
  const mood = g.out ? (g.out.happy ? 'happy' : 'cross') : '';
  // The wait runs as an animation of its own, so it stays smooth however busy the city is.
  return `<div class="guest ${mood} ${g.vip ? 'vip' : ''}" data-key="guest-${g.id}" data-leave="off" style="--wait:${Math.round(g.patience)}ms;--lean:${g.id % 2 ? 1 : -1}"><div class="order">${g.vip ? '<b class="tip-tag">x3</b>' : ''}${g.want.map((t) => `<span class="${plate.includes(t) && g.want.length >= plate.length && plate.every((p) => g.want.includes(p)) ? 'on' : ''}">${pic(t)}</span>`).join('')}<i class="wait"><i></i></i></div><div class="who">${pic(g.who)}</div>${g.out ? `<em>${g.out.happy ? '<svg viewBox="0 0 24 24"><path fill="#ff4d6d" stroke="#fff" stroke-width="2" d="M12 21S3 15 3 8.5a4.5 4.5 0 0 1 9-1.5 4.5 4.5 0 0 1 9 1.5C21 15 12 21 12 21z"/></svg>' : '!'}</em>` : ''}</div>`;
};

function counter(s: State, dish: DishId, r: Rush, now: number): string {
  const tubs = ON_TOP[dish], left = r.left(now);
  return `<div class="counter ${r.hot ? 'fever' : ''} ${left < 8000 ? 'late' : ''}" data-key="counter" data-leave="fade">
<div class="skyline"></div><div class="crowd far"></div><div class="crowd near"></div><div class="sunburst"></div>
<div class="canopy"><div class="clock"><i style="--left:${(left / r.whole()).toFixed(4)}"></i><b class="num">${Math.ceil(left / 1000)}</b></div><div class="tally"><b class="num" data-key="n${r.served}">${r.served}</b><small>served</small></div><div class="combo ${r.streak > 2 ? 'on' : ''}"><i style="--k:${r.hot ? 1 : (r.streak % FEVER_AT) / FEVER_AT}"></i><small>${r.hot ? 'Tap anything!' : `${FEVER_AT - (r.streak % FEVER_AT)} to fever`}</small></div></div>
<div class="line">${r.slots.map((g, i) => `<div class="seat" data-key="seat-${i}">${g ? guest(g, r.plate) : ''}</div>`).join('')}</div>
<b class="shout ${r.shout.hot ? 'hot' : ''}" data-key="shout-${r.shout.n}">${r.shout.text}</b>
<div class="bench"><div class="plated" data-key="dish-${r.dishes}">${pic(dish)}${r.plate.map((t, i) => `<span data-key="${t}" style="left:${LANDS[i]![0]}%;top:${LANDS[i]![1]}%">${pic(POURED[t] ?? t)}</span>`).join('')}</div>${r.bird ? `<button class="bird" data-key="bird" data-do="shoo" data-leave="flap" aria-label="Shoo the bird">${pic(BIRD[s.city])}<b>Tap to shoo!</b></button>` : ''}</div>
<div class="toppings ${r.slips ? `slip${r.slips % 2}` : ''}">${tubs.map((t, i) => `<button data-do="top:${t}" aria-label="${TUBS[t]}" class="tub t${i} ${r.plate.includes(t) ? 'used' : ''}">${pic(t)}<small>${TUBS[t]}</small></button>`).join('')}</div></div>`;
}

export function rushView(s: State, x: RushScene, live: Rush | null, now: number): string {
  const dish = shopAt(s, x.site).dish;
  if (x.result) {
    const r = x.result, stars = r.served >= 26 ? 3 : r.served >= 16 ? 2 : r.served >= 7 ? 1 : 0, line = ['Everybody has a first day. This was *that* day.', 'They got fed. Some of them even smiled.', 'The crew has stopped working to watch you.', 'The crew is standing very still. One of them starts to clap.'][stars]!;
    return bubble(`<div class="stars" role="img" aria-label="${stars} out of 3">${[1, 2, 3].map((n) => `<svg viewBox="0 0 48 48" class="${n <= stars ? 'won' : ''}" style="--n:${n}"><path d="M24 4l6 13 14 2-10 10 2 14-12-7-12 7 2-14L4 19l14-2z"/></svg>`).join('')}</div><h2>${['A slow start', 'Good shift', 'What a rush', 'Unbelievable'][stars]}</h2><p class="num big" data-count="${r.tips}" data-plus>${signed(r.tips)}</p><div class="stats"><div><small>Served</small><span class="num">${r.served}</span></div><div><small>Your best</small><span class="num">${s.rushBest}</span></div><div><small>Bigger crowd</small><span class="num up">+${r.crowd}%</span></div></div><p class="speech">${rich(line)}</p><button class="go" data-do="leave">Hang up the apron</button>`, 'rushed');
  }
  if (!live) return bubble(`<div class="chef">${pic('rush')}</div><h2>Twelve o'clock</h2><p class="speech">${rich(`Half the street wants ${DISHES[dish].name.toLowerCase()}, right now. **Tap what they ask for** before they walk off. Eight in a row starts a **fever**.`)}</p><button class="go" data-do="apron">Tie the apron on</button>`, 'rushing');
  return counter(s, dish, live, now);
}
export const best = (s: State): string => (s.rushBest ? `Your best is ${s.rushBest}.` : 'Tips, and a bigger crowd all month.');

/** Sends a finished dish across the counter and into somebody's hands. */
export function handOver(host: Element, dish: string, from: DOMRect, to: DOMRect): void {
  const el = document.createElement('div'), at = host.getBoundingClientRect(), zoom = at.width / (host as HTMLElement).offsetWidth; el.className = 'flying'; el.innerHTML = pic(dish); host.append(el);
  const x0 = (from.left + from.width / 2 - at.left) / zoom, y0 = (from.top + from.height / 2 - at.top) / zoom, x1 = (to.left + to.width / 2 - at.left) / zoom, y1 = (to.top + to.height * 0.55 - at.top) / zoom;
  void el.animate([{ transform: `translate(${x0}px, ${y0}px) scale(1)` }, { transform: `translate(${(x0 + x1) / 2}px, ${Math.min(y0, y1) - 40}px) scale(1.1) rotate(180deg)`, offset: 0.55 }, { transform: `translate(${x1}px, ${y1}px) scale(.45) rotate(360deg)` }], { duration: 260, easing: 'cubic-bezier(.3, .1, .5, 1)' }).finished.then(() => el.remove());
}
