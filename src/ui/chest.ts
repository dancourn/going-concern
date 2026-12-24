import { GRADES, chestLeft, nextStreak, type Prize } from '../sim/chest';
import type { State } from '../sim/types';
import { money } from './format';
import { ICON } from './icons';

/** How many taps the lock holds. */
export const TAPS = 3;
/** The chest on screen: how often it was hit, and what fell out. */
export interface Opening { taps: number; prize: Prize | null }

const ink = '#3a1608', O = `stroke="${ink}" stroke-width="5" stroke-linejoin="round"`;
const rivets = (y: number, xs: number[]): string => xs.map((x) => `<circle cx="${x}" cy="${y}" r="3.6" fill="#fff0b0" stroke="#8f5a06" stroke-width="2"/>`).join('');
/** Red boards, brass bands and a lock that has seen things. The lid is a part of its own, so it can fly open. */
export const art = `<svg viewBox="0 0 240 210" aria-hidden="true"><defs><linearGradient id="ch-w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7a55"/><stop offset=".5" stop-color="#e5432b"/><stop offset="1" stop-color="#a82613"/></linearGradient><linearGradient id="ch-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0a8"/><stop offset=".45" stop-color="#ffc531"/><stop offset="1" stop-color="#c47c08"/></linearGradient><radialGradient id="ch-i" cx=".5" cy="1" r=".9"><stop offset="0" stop-color="#fffbe0"/><stop offset=".6" stop-color="#ffd95c"/><stop offset="1" stop-color="#e08a10"/></radialGradient></defs>
<ellipse cx="120" cy="196" rx="104" ry="11" fill="#05071a" opacity=".45"/>
<g class="hoard"><path d="M34 104h172v34H34z" fill="url(#ch-i)" ${O}/><g fill="url(#ch-g)" stroke="#8f5a06" stroke-width="3">${[[56, 100], [84, 92], [112, 97], [142, 90], [170, 96], [192, 102], [70, 86], [126, 80], [156, 80]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="17" ry="11"/>`).join('')}</g></g>
<g class="body"><path d="M26 108h188l-7 78q-1 8-9 8H42q-8 0-9-8z" fill="url(#ch-w)" ${O}/><path d="M31 138h178M34 164h172" stroke="#7d1a0b" stroke-width="3" opacity=".6"/><path d="M48 108h24l3 86H54zM168 108h24l-6 86h-21z" fill="url(#ch-g)" ${O}/>${rivets(124, [61, 180])}${rivets(178, [65, 176])}<path d="M26 104h188v14H26z" fill="url(#ch-g)" ${O}/></g>
<g class="top"><path d="M22 106V74q0-46 50-46h96q50 0 50 46v32z" fill="url(#ch-w)" ${O}/><path d="M40 60q8-20 34-21h52" fill="none" stroke="#ffc3ad" stroke-width="6" stroke-linecap="round" opacity=".75"/><path d="M46 106V70q0-34 14-42h20q-10 12-10 42v36zM170 106V70q0-30-10-42h20q14 8 14 42v36z" fill="url(#ch-g)" ${O}/>${rivets(46, [62, 178])}${rivets(92, [58, 182])}<path d="M22 92h196v14H22z" fill="url(#ch-g)" ${O}/>
<g class="lock"><path d="M98 84h44v38q0 14-22 20-22-6-22-20z" fill="url(#ch-g)" ${O}/><circle cx="120" cy="106" r="7" fill="${ink}"/><path d="M116 108h8l3 16h-14z" fill="${ink}"/></g></g></svg>`;

/** Seven days, and how far you are along them. */
const week = (done: number, today: number): string => `<div class="week" role="img" aria-label="Day ${Math.max(done, today)} in a row">${Array.from({ length: 7 }, (_, i) => `<i class="${i < done ? 'on' : ''} ${i + 1 === today ? 'today' : ''}">${i + 1}</i>`).join('')}</div>`;
const spell = (ms: number): string => { const t = Math.ceil(ms / 1000), two = (n: number): string => String(n).padStart(2, '0'); return `${two(Math.floor(t / 3600))}:${two(Math.floor(t / 60) % 60)}:${two(t % 60)}`; };

export function chestView(s: State, o: Opening, now: number): string {
  const p = o.prize, left = p ? 0 : chestLeft(s, now), streak = p ? p.streak : nextStreak(s, now);
  const head = p ? `<h2 class="grade">${GRADES[p.grade].name}</h2><b class="num prizemoney" data-count="${p.amount}" data-plus>+${money(p.amount)}</b>` : left > 0 ? '<h2>Come back tomorrow</h2><p>The next one is on its way.</p>' : `<h2>Today's chest</h2><p>${['Give it a knock', 'Harder', 'One more'][o.taps] ?? ''}</p>`;
  const foot = p ? '<button class="go" data-do="continue">Take it</button>' : left > 0 ? `<b class="clock num">${spell(left)}</b><button class="go alt" data-do="continue">Close</button>` : '';
  return `<div class="chest ${p ? `open ${p.grade}` : left > 0 ? 'empty' : `hit${o.taps}`}" data-key="chest" data-leave="fade" ${!p && left === 0 ? 'data-do="knock"' : ''}><div class="beams"></div>${!p ? `<button class="round x" data-do="continue" aria-label="Close">${ICON.close}</button>` : ''}<header data-key="${p ? 'won' : 'wait'}">${head}</header><div class="coffer">${art}</div><footer>${week(p ? p.streak : left > 0 ? s.chest.streak : streak - 1, p || left > 0 ? 0 : streak)}<small>${streak > 1 || p ? 'Every day in a row adds 10%' : 'Come back tomorrow for 10% more'}</small>${foot}</footer></div>`;
}

/** Keeps the time on screen honest. */
export function runClock(el: HTMLElement, left: () => number, ready: () => void): void {
  const tick = (): void => { if (!el.isConnected) return; const ms = left(); el.textContent = spell(ms); if (ms === 0) return ready(); setTimeout(tick, 500); };
  tick();
}
