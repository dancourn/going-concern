import { CITIES } from '../content/cities';
import { MANAGERS, SITES } from '../content/sites';
import { branchIn, deputies, forecast, passage } from '../sim/cities';
import type { Branch, CityId, ManagerId, State } from '../sim/types';
import { Offers, bubble, face, help, object, part, quote, row, tools, type Draft } from './views';
import { money, rich, signed } from './format';
import { pic } from './pictures';

const elsewhere = (s: State): CityId => (Object.keys(CITIES) as CityId[]).find((c) => c !== s.city)!;
/** Letters on little flaps that clatter round until they spell it. */
const flaps = (text: string, wide: number, row: number): string => `<span class="flaps" aria-label="${text}">${text.toUpperCase().padEnd(wide).split('').map((c, i) => `<i aria-hidden="true" style="--i:${i + row * 5}">${c === ' ' ? '' : c}</i>`).join('')}</span>`;
const often = (id: ManagerId): string => { const t = MANAGERS[id].trouble; return t < 0.06 ? 'Hardly ever calls.' : t < 0.1 ? 'Calls now and then.' : 'Calls you a lot.'; };

/** How the city you left is doing. */
function overThere(b: Branch): string {
  const name = CITIES[b.city].name, boss = MANAGERS[b.deputy], away = b.months === 0 ? 'You only just left.' : `You've been gone ${b.months} ${b.months === 1 ? 'month' : 'months'}.`;
  return part(name, `${quote(b.deputy, b.months === 0 ? boss.promise : b.sent >= 0 ? `"${money(b.sent)} is on its way."` : `"We are ${money(-b.sent)} short. I can explain."`, `${boss.name} is in charge. ${away}`)}${b.trouble ? `<p class="shock">${b.trouble.what} It costs you ${Math.round(b.trouble.cut * 100)}% of your customers there until you go back.</p>` : ''}`, `${b.shops.length} ${b.shops.length === 1 ? 'shop' : 'shops'}`);
}

/** The ticket window: where the ship goes, and who looks after things while you're gone. */
export function shipSheet(s: State, d: Draft): string {
  const to = elsewhere(s), from = CITIES[s.city].name, there = CITIES[to].name, back = branchIn(s, to), cost = passage(s, to), short = cost - s.cash, who = deputies(s), offers = new Offers(s, d);
  const crew = who.map((id) => { const home = forecast(s, to, id), x = MANAGERS[id]; return row(offers.add({ act: `sail:${to}:${id}`, pic: face(id), title: x.name, note: `${x.promise} ${often(id)}`, price: `${signed(home)}/mo` })); }).join('');
  const picked = who.find((id) => d.pick === `sail:${to}:${id}`);
  const pass = picked ? `<div class="lock pass" data-key="pass" data-leave="unlatch"><div class="stub">${pic(s.outfit, 'face')}<div><small>Boarding pass</small><strong>${from} to ${there}</strong><p>${MANAGERS[picked].name} runs ${from}, keeps ${Math.round(MANAGERS[picked].share * 100)}% of its profit and sends you the rest.</p></div></div><button class="go" data-do="lock" ${short > 0 || s.moves < 1 ? 'disabled' : ''}>${short > 0 ? `${money(short)} short` : s.moves < 1 ? 'No moves left this month' : 'Lock it in and sail · 1 move'}</button></div>` : '';
  const first = CITIES[to].first, reason = back
    ? overThere(back)
    : part('Why go?', `${quote('marge', '"The key fits something over there."', "Morty's sixth key. He never told me what it opens.")}<p class="note">${rich(`The fare includes your first stand, **${SITES[first].name}**. The ship itself is free, which should worry you.`)}</p>`);
  return object('ship', `<div class="depart lid"><div class="lid"><h2>Departures</h2>${tools()}</div><dl><dt>To</dt><dd>${flaps(there, 12, 0)}</dd><dt>Sails</dt><dd>${flaps('Today', 12, 1)}</dd><dt>Fare</dt><dd>${flaps(money(cost), 12, 2)}</dd></dl></div>`, `${help('ship', d)}${reason}
${part(`Who looks after ${from}?`, who.length ? `<p class="note">The amount is what would reach you this month, after their share.</p><div class="opts">${crew}</div>` : `<p class="note">${rich(`Somebody has to run ${from} while you're gone, and **you have no managers here**. Hire one in any of your shops first.`)}</p><button class="go alt" data-do="showme:managers">Find a manager</button>`)}`, pass, 'curl');
}

/** What the first morning in a new city looks like. */
export function postcard(s: State): string {
  const [line, away] = [s.branches[0]!, CITIES[s.branches[0]!.city].name];
  return `<div class="postcard col" data-key="postcard" data-leave="flick"><div class="view"><svg viewBox="0 0 360 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="dusk" x2="0" y2="1"><stop offset="0" stop-color="#ff8f9e"/><stop offset=".6" stop-color="#ffd08a"/></linearGradient></defs><path fill="url(#dusk)" d="M0 0h360v130H0z"/><circle cx="270" cy="104" r="40" fill="#fff3c4"/><path fill="#27b3c4" d="M0 116h360v74H0z"/><path d="M226 128h88M238 142h64M250 156h40" stroke="#ffe9a8" stroke-width="5" stroke-linecap="round"/><path fill="#f6d79a" d="M0 154q120-22 220 10t140 6v20H0z"/><path d="M42 172q14-66 4-104" fill="none" stroke="#8a5330" stroke-width="9" stroke-linecap="round"/><path d="M46 68q-34-24-52 6 28-10 52-6zM46 68q-14-40-44-30 26 6 44 30zM46 68q12-42 44-32-26 8-44 32zM46 68q38-22 56 10-28-14-56-10z" fill="#1f9d6b"/></svg><p><small>Greetings from</small><b>Costa Plenty</b></p></div>
<div class="wrote"><ul><li>${rich('**Summers** are enormous. **Winters** are empty. The rent never notices.')}</li><li>${rich(`${MANAGERS[line.deputy].name} sends you ${away}'s profit **every month**, minus a share.`)}</li><li>${rich('Tap the **ship** to go back whenever you like. Your three moves work where you are.')}</li></ul><span class="mark">${pic('palm')}</span></div><button class="go" data-do="continue">Smell the sea</button></div>`;
}

const NEXT: [pic: string, name: string, what: string][] = [
  ['gold', 'The stock exchange', 'Buy into other companies, and let them buy into yours.'],
  ['sign', 'Make it yours', 'Your own colors, name and mascot on everything you own.'],
  ['key', 'Trophy life', 'A team, a tower and a yacht that costs more parked than sailing.'],
  ['ship', 'More cities', 'The ship has other stops. Each one with its own way of making you poor.'],
];
/** The edge of the map. The game goes on behind the fence. */
export function hoarding(): string {
  return `<div class="hoarding" data-key="hoarding" data-leave="part"><div class="fence left"><s></s></div><div class="fence right"><s></s></div><div class="crane" aria-hidden="true"></div>${bubble(`<div class="stripes"></div><h2>The city ends here. For now</h2><p class="speech">${rich("You've reached the end of what's been built. **The game is still in production**, and the crew is on a very long lunch.")}</p><p class="note">${rich('Nothing stops. Your shops keep selling, your goals keep growing, and everything you own is waiting when the next part opens.')}</p><details class="soon"><summary>See what's coming</summary><div class="opts">${NEXT.map(([id, name, what]) => `<div class="opt still">${pic(id)}<p><b>${name}</b><small>${what}</small></p></div>`).join('')}</div></details><button class="go" data-do="continue">Keep playing</button>`, 'notice', 'up')}</div>`;
}
