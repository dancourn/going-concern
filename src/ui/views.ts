import { premium } from '../sim/worries';
import { CAST, type CharacterId, roleOf } from '../content/cast';
import { eventBy } from '../content/visitors';
import { CITIES } from '../content/cities';
import { FIRSTS } from '../content/firsts';
import { LAST_LEVEL, LEVELS, album, goalOf, isOpen, isPhoto, metAt, levelAfter, nextPrize, prizeAt, type Photo } from '../content/levels';
import { FIVE, OWN, boardOf, isBack, lostShop, type Board } from '../content/quest';
import { say } from '../content/said';
import { canBuzz, settings } from '../settings';
import { BRIEF, HELP, type Menu, type Tip } from '../content/guide';
import { EDITIONS, type Edition } from '../content/editions';
import { MANAGERS, SITES } from '../content/sites';
import type { Entry, FlowId, SiteId, State, Trait } from '../sim/types';
import { bankOffer, canShut, reopens, shopAt } from '../sim/actions';
import { debt, equipment, holdings, investorsPart, lastFlows, netWorth, owedToYou, paymentFor } from '../sim/books';
import { buyBackPrice, soldShare } from '../sim/partners';
import { canPitch } from '../sim/scenes/pitch';
import { canPlayPoker } from '../sim/scenes/poker';
import { TAX_RATE } from '../sim/scenes/tax';
import { FLOWS } from '../content/flows';
import { OUTFITS } from '../content/outfits';
import { CHAPTERS, OWN_NAME, chapterAt } from '../content/chapters';
import { TODO, WISHES } from '../content/saga';
import { SHUT_RENT, managerPlan, rentOf, trade } from '../sim/market';
import { brief, explain, fullMonth, money, monthName, rich, signed, tone, yearOf } from './format';
import { ICON, glyph } from './icons';
import { COIN } from './curtain';
import { framed } from './phone';
import { pic } from './pictures';
import { clip } from './clips';
import { art as chestArt } from './chest';
import { yearAhead } from './year';
import { canMeet } from '../sim/scenes/contract';
import { movesOf } from '../sim/actions';
import { ideasPart, spellStrip } from './empire';
import type { Tab } from './shop';
import { canSay, costOf, isFork, type Choice as Answer, type GameEvent } from '../content/events';
import { BONDS } from '../content/bonds';
import { OPPOSITE, RANKS, STANDING } from '../content/standing';
import { rankOf, shutOut } from '../sim/standing';
import type { Change } from '../sim/changes';

export const VERSION = EDITIONS[0].version;

/** What the player is weighing up and hasn't done yet. `pick` is a choice that will cost a move once it's locked in; `flow` is the payment they asked about on the money map. */
export interface Draft { /** The road you are looking down, at a fork. */ side: number | null; /** Whether you heard the visitor out, and are choosing what to say. */ answering: boolean; borrow: number; helping: boolean; /** Whether the goal is folded out. */ hint: boolean; /** Whether the goal is new, and says so. */ fresh: boolean; /** The month you tapped on the calendar. */ day: number | null; pick: string | null; flow: FlowId | null; /** Which page of a shop is open. */ tab: Tab }
export const face = (id: CharacterId): string => pic(id, 'face');
export const tools = (): string => `<div class="tools"><button class="round" data-do="help" aria-label="What is this?">${ICON.help}</button><button class="round x" data-do="close" aria-label="Close">${ICON.close}</button></div>`;
const head = (title: string, sub: string): string => `<header><h2>${title}</h2><p>${rich(sub)}</p></header>`;
export const help = (menu: Menu, d: Draft): string => (d.helping ? `<div class="help">${face('marge')}<p>${rich(HELP[menu])}</p></div>` : '');
/** Every menu is an object: a lid that stays put, and an inside that scrolls. What kind it is decides how it arrives (entrances.css), and `leave` how it goes (morph.ts). */
export const object = (kind: string, lid: string, inner: string, foot = '', leave = 'drop'): string => `<div class="scrim" data-leave="fade" data-do="close"></div><div class="object ${kind} col" data-key="${kind}" data-leave="${leave}">${lid}<div class="sheet">${inner}</div>${foot}</div>`;
export const part = (title: string, inner: string, aside = '', id = ''): string => `<section data-part="${id}"><h3>${title}${aside ? `<span>${aside}</span>` : ''}</h3>${inner}</section>`;
const count = (n: number, plus = false): string => `<span class="num ${tone(n)}" data-count="${n}" ${plus ? 'data-plus' : ''}>${plus ? signed(n) : brief(n)}</span>`;
export const stat = (label: string, value: string, cls = ''): string => `<div><small>${label}</small><span class="num ${cls}">${value}</span></div>`;
export interface Choice { act: string; title: string; note: string; price?: string; on?: boolean; off?: boolean; pic?: string }
/** Choices that cost a move. Tapping one only picks it up, so they can be compared; locking it in is what uses the move. */
export class Offers {
  private readonly all: (Choice & { change: string })[] = [];
  constructor(private readonly s: State, private readonly d: Draft) {}
  /** `change` says what will be different afterwards. */
  add(o: Choice, change = o.note): Choice { this.all.push({ ...o, change }); return { ...o, act: `pick:${o.act}`, on: this.d.pick === o.act }; }
  /** The strip along the bottom while something is picked up. */
  get foot(): string {
    const o = this.all.find((x) => x.act === this.d.pick && !x.off);
    return o ? `<div class="lock" data-key="lock" data-leave="unlatch"><p><strong>${o.title}${o.price ? ` <span>${o.price}</span>` : ''}</strong><small>${rich(o.change)}</small></p><button class="go" data-do="lock" ${this.s.moves < 1 ? 'disabled' : ''}>${this.s.moves < 1 ? 'No moves left this month' : 'Lock it in · 1 move'}</button></div>` : '';
  }
}
export const row = (o: Choice): string => `<button class="opt ${o.on ? 'on' : ''} ${o.pic ? 'pictured' : ''}" data-do="${o.act}" ${o.off ? 'disabled' : ''}>${o.pic ?? ''}<span><strong>${o.title}</strong><small>${rich(o.note)}</small></span>${o.price ? `<b class="tag">${o.price}</b>` : ''}</button>`;
export const card = (o: Choice): string => `<button class="card ${o.on ? 'on' : ''}" data-do="${o.act}" ${o.off ? 'disabled' : ''}><span class="art">${o.pic ?? ''}</span><strong>${o.title}</strong><small>${rich(o.note)}</small>${o.price ? `<b class="tag">${o.price}</b>` : ''}</button>`;
export const quote = (who: CharacterId, line: string, note: string): string => `<div class="quote">${face(who)}<p><strong>${line}</strong><small>${note}</small></p></div>`;

export function hud(s: State, cash: number, left: string): string {
  const bank = isOpen(s, 'bank');
  return `<div class="hud"><button class="date" data-key="date" data-do="calendar" aria-label="Calendar. ${fullMonth(s.month)}, year ${yearOf(s.month)}"><small>Year ${yearOf(s.month)}</small><span class="num" data-key="m${s.month}">${monthName(s.month)}</span></button>
<div class="cash ${left ? 'low' : ''}"><span><small>Cash</small><span class="num" id="cash">${brief(cash)}</span></span>${left}</div>
${bank ? `<div class="worth" data-key="worth"><span><small>Net worth</small><span class="num ${tone(netWorth(s))}">${brief(netWorth(s))}</span></span></div>` : ''}<button class="gear" data-key="gear" data-do="settings" aria-label="Settings">${ICON.gear}</button></div>`;
}

const amount = (n: number, how: 'money' | 'count'): string => (how === 'money' ? money(n) : n.toLocaleString('en-US'));
/** The board in the office: the five shops your uncle lost, lit up one by one, or your own list, in chalk. */
export const board = (s: State, fresh = '', b: Board = boardOf(s)): string => `<span class="quest ${b === OWN ? 'own' : ''}" role="img" aria-label="${b.name}: ${b.marks.map((x) => `${x.short}, ${x.done(s) ? 'done' : 'not yet'}`).join('. ')}">${b.marks.map((x) => `<span class="${x.done(s) ? 'lit' : ''} ${x.id === fresh ? 'fresh' : ''}"><i>${CHALK[x.id] ?? ''}</i><small>${x.short}</small></span>`).join('')}</span>`;
const chalk = (d: string): string => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="${d}"/><path class="tick" pathLength="1" d="M23 31l4 5 10-13"/></svg>`;
const CHALK: Record<string, string> = {
  cover: chalk('M9 5h22v29H9zM13 10h14M20 15a4 4 0 1 0 .1 0M13 29q1-6 7-6t7 6'), costa: chalk('M4 26q4-4 8 0t8 0 8 0 8 0M4 33q4-4 8 0t8 0 8 0 8 0M20 21V9M20 9q-7-5-10 1M20 9q7-5 10 1M20 9q-4 3-4 8M20 9q4 3 4 8'),
  winter: chalk('M20 5v30M7 12l26 16M33 12L7 28M16 8l4 4 4-4M16 32l4-4 4 4'), pier: chalk('M25 7Q11 11 11 24a9 9 0 1 0 18 0q0-8-9-8-6 0-8 5'),
  chair: chalk('M12 5v30M12 22h16v13M12 7h3q2 7 0 13M28 22q0-3-3-3H15'), door: chalk('M10 35V6h20v29M5 35h30M25 21a1 1 0 1 0 .1 0M14 11h12v5H14z'),
};

/** The one thing to aim for, what it's for, and what it opens. */
export function goal(s: State, hint: boolean, fresh: boolean): string {
  const g = goalOf(s), now = g.now(s), next = nextPrize(s), done = now >= g.need;
  return `<button class="goal ${done ? 'done' : ''} ${hint ? 'open' : ''} ${fresh ? 'new' : ''}" data-key="goal" data-do="hint" aria-expanded="${hint}" aria-label="Level ${s.level}. ${g.text}"><span class="lvl">${s.level}</span><span class="aim"><b>${g.text}</b><span><span class="track"><i style="transform:scaleX(${Math.min(1, now / g.need)})"></i></span><small>${done ? (s.phase === 'plan' ? 'Done! End the month' : 'Goal met') : `${amount(now, g.show)} of ${amount(g.need, g.show)}`}</small></span></span>${next ? `<span class="prize">${isPhoto(next) ? `<i class="snap">${pic(next.photo)}</i>` : pic(next.pic)}</span>` : ''}<span class="fold" ${hint ? '' : 'aria-hidden="true"'}><span class="hint"><span><b>Why</b>${rich(g.why)}</span><span><b>How</b>${rich(`${g.hint}${next ? ` It gives you **${next.name}**.` : ''}`)}</span>${board(s)}</span></span></button>${fresh ? `<span class="nudge" data-key="nudge${s.level}"><b>New goal</b></span>` : ''}`;
}

export function rail(s: State, vision: boolean, chest: boolean): string {
  return `<div class="rail" data-key="rail">${chest ? `<button class="gift-chest" data-key="chest" data-do="chest" aria-label="Today's chest">${chestArt}</button>` : ''}${isOpen(s, 'vision') ? `<button class="eye ${vision ? 'on' : ''}" data-key="eye" data-do="vision" aria-label="Money Vision" aria-pressed="${vision}">${pic('eye')}</button>` : ''}${isOpen(s, 'land') ? `<button data-key="land" data-do="open:land" aria-label="The open land">${pic('sheep')}</button>` : ''}${isOpen(s, 'costa') ? `<button data-key="ship" data-do="open:ship" aria-label="Travel">${pic('ship')}${s.branches.some((b) => b.trouble) ? '<i></i>' : ''}</button>` : ''}</div>`;
}
/** What the money map is showing, or the one payment the player tapped. */
export function mapNote(s: State, id: FlowId | null): string {
  const note = (key: string, art: string, text: string): string => `<div class="tip map" data-key="map" data-leave="tuck"><div class="stop" data-key="${key}" data-leave="aside">${art}<p>${text}</p></div></div>`;
  if (!id) return note('all', pic('eye'), '<strong>Follow the money</strong>Green comes in. Red goes out. <strong>Tap a face</strong> to see who gets paid, and why.');
  const x = FLOWS[s.city][id], sums = lastFlows(s);
  return note(id, pic(x.pic(s), 'face'), `<strong>${x.who(s)}</strong><span class="num ${id === 'customers' || ((id === 'kept' || id === 'home') && sums[id] > 0) ? 'up' : 'down'}">${money(sums[id])} a month.</span> ${rich(x.why)}`);
}

export function deck(s: State, tip: Tip | null, paperRead: boolean, map: string, warning: string): string {
  const nav = (what: string, art: string, name: string, dot = false): string => `<button class="nav" data-key="${what}" data-do="open:${what}">${pic(art)}${name}${dot ? '<i></i>' : ''}</button>`;
  return `<div class="deck col">${map}${warning || (tip ? `<div class="tip" data-key="${tip.id}" data-leave="file">${face('marge')}<p><strong>${tip.title}</strong>${rich(tip.text)}</p><button class="round" data-do="heard:${tip.id}" aria-label="Got it">${ICON.close}</button></div>` : '')}
<nav class="bar">${isOpen(s, 'paper') ? nav('paper', 'paper', 'Paper', !paperRead) : ''}${isOpen(s, 'bank') ? nav('money', 'cash', 'Money') : ''}${isOpen(s, 'visitors') ? nav('office', s.outfit, 'Office') : ''}
<button class="go" data-key="end" data-do="end" ${s.phase === 'plan' ? '' : 'disabled'}><span>End ${fullMonth(s.month)}</span>${isOpen(s, 'crew') ? pips(s) : ''}</button></nav></div>`;
}
const pips = (s: State): string => `<span class="pips" aria-label="${s.moves} moves left">${Array.from({ length: movesOf(s) }, (_, i) => `<i class="${i < s.moves ? 'on' : ''}"></i>`).join('')}</span>`;

export const awning = (name: string, cls = '', under = ''): string => `<div class="awning lid ${cls}"><div class="board">${name}${under}</div>${tools()}</div>`;

/** The twelve months ahead, and the way out of the quiet ones. */
export function year(s: State, site: SiteId, offers: Offers | null): string {
  if (!isOpen(s, 'seasons')) return '';
  return part('The year ahead', `${yearAhead(s, site)}${offers && isOpen(s, 'shutter') && canShut(s, site) ? closing(s, site, offers) : ''}`, '', 'year');
}
/** Staying open through a dead month, next to pulling the shutter down. */
function closing(s: State, site: SiteId, offers: Offers): string {
  const shop = shopAt(s, site), plan = shop.manager ? managerPlan(s, shop, shop.manager) : {}, stay = trade(s, { ...shop, ...plan }, []).profit, shut = -Math.round(rentOf(s, shop) * SHUT_RENT), until = fullMonth(reopens(s, site));
  return `<div class="stats n2">${stat('Stay open this month', signed(stay), tone(stay))}${stat('Close this month', signed(shut), 'down')}</div><div class="opts">${row(offers.add({ act: 'shutter', pic: pic('shutter'), title: `Close until ${until}`, note: 'No sales, no wages, half the rent' }, `It opens again by itself in ${until}.${stay > shut ? ' **You would lose less by staying open.**' : ''}`))}</div>`;
}
export function shutSheet(s: State, site: SiteId, opens: number, d: Draft): string {
  const half = Math.round(rentOf(s, shopAt(s, site)) * SHUT_RENT);
  return object(`shop at-${site} asleep`, awning(SITES[site].name, 'vacant'), `${help('shop', d)}<div class="lot">${pic('shutter')}<p>Closed until ${fullMonth(opens)}. It opens again by itself.</p></div><div class="stats n2">${stat('Rent while closed', `${money(half)}/mo`)}${stat('Reputation', String(Math.round(shopAt(s, site).reputation)))}</div>${year(s, site, null)}`);
}

export function leaseSheet(s: State, site: SiteId, d: Draft): string {
  const x = SITES[site], short = x.openCost - s.cash;
  return object('shop lease', awning(x.name, 'vacant'), `${help('lease', d)}<div class="lot">${pic('key')}<p>${x.blurb}</p></div><div class="stats">${stat('People a month', x.traffic.toLocaleString())}${stat('Rent', money(x.rent))}${stat('To open', money(x.openCost))}</div>
<p class="note">${x.willingness > 0.5 ? `People here will pay about $${x.willingness.toFixed(2)} more than at the Corner.` : 'People here pay about the same as at the Corner.'} It opens with one employee, and you can't be in two places, so plan for a manager.</p>${year(s, site, null)}
${site === 'pier' ? quote('sterling', '"Bring a pen."', `He owns the pier. The price is ${money(x.openCost)}. The rest is in the contract.`) : ''}<button class="go" data-do="${site === 'pier' ? 'play:contract' : 'openshop'}" ${short > 0 || s.moves < 1 || (site === 'pier' && !canMeet(s)) ? 'disabled' : ''}>${short > 0 ? `${money(short)} short` : site !== 'pier' ? `Open it for ${money(x.openCost)} · 1 move` : s.moves > 0 && !canMeet(s) ? 'He left. Try next month' : 'Meet Sterling Worthington · 1 move'}</button>`);
}

export function rivalSheet(s: State, d: Draft): string {
  const r = s.rival, c = shopAt(s, 'corner'), learned = r.lessons.at(-1);
  return object('shop rival', awning('FRÄNK', 'frank'), `${help('rival', d)}${quote('chip', r.grudge >= 2 ? '"I think about you constantly. As a business."' : r.grudge === 1 ? '"I\'ve made a list. You\'re on it."' : '"Oh, the cart. How sweet."', learned ? `He last copied your ${learned === 'price' ? 'low prices' : learned === 'quality' ? 'quality' : 'marketing'}. It cost him something elsewhere.` : 'He watches what you do best, then copies it.')}
${part('Him', `<div class="stats">${stat('Price', `$${r.price.toFixed(2)}`)}${stat('Quality', String(Math.round(r.quality)))}${stat('Took from you', (c.last?.rivalTook ?? 0).toLocaleString())}</div>`)}${part('You', `<div class="stats">${stat('Price', `$${c.price.toFixed(2)}`)}${stat('Reputation', String(Math.round(c.reputation)))}${stat('Times you won', String(r.defeats))}</div>`)}`, '', 'cut');
}

/** The door turns its wheel, swings open, and shows roughly how much is really in there. */
function vault(s: State): string {
  const piles = Math.min(9, Math.floor(s.cash / 1500)), what = Array.from({ length: piles }, (_, i) => pic(s.cash > 25000 && i % 2 ? 'gold' : i % 3 === 2 ? 'coins' : 'cash')).join('') || pic('coins');
  const bolts = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return `<circle cx="${100 + Math.cos(a) * 84}" cy="${100 + Math.sin(a) * 84}" r="5" fill="#8892a6"/>`; }).join(''), spokes = [0, 60, 120].map((a) => `<rect x="94" y="46" width="12" height="108" rx="6" transform="rotate(${a} 100 100)" fill="#ffc531" stroke="#b8760c" stroke-width="3"/>`).join('');
  return `<div class="vault"><div class="hole"><div class="loot">${what}</div><p><small>In the bank</small>${count(s.cash)}</p></div><div class="door"><svg viewBox="0 0 200 200"><defs><radialGradient id="steel" cx=".35" cy=".28"><stop offset="0" stop-color="#f4f6fb"/><stop offset=".5" stop-color="#bcc4d4"/><stop offset="1" stop-color="#7d879c"/></radialGradient></defs><circle cx="100" cy="100" r="98" fill="url(#steel)"/><circle cx="100" cy="100" r="70" fill="none" stroke="#8892a6" stroke-width="4"/>${bolts}<g class="wheel">${spokes}<circle cx="100" cy="100" r="42" fill="none" stroke="#ffc531" stroke-width="11"/><circle cx="100" cy="100" r="15" fill="#f0452e"/></g></svg></div>${tools()}</div>`;
}

const PART = ['#22b07d', '#3f8cff', '#ffc531', '#a58be8', '#f0452e'];
const insuranceNote = (s: State): string => (s.insured ? `${money(premium(s))} a month. When something breaks, they pay.` : `${money(premium(s))} a month. Without it, every repair is on you.`);
export function moneySheet(s: State, d: Draft): string {
  const offers = new Offers(s, d), pick = (o: Choice, change?: string): Choice => offers.add(o, change);
  const offer = bankOffer(s), own: [string, number][] = [['Cash', s.cash], ['Owed to you', owedToYou(s)], ['Equipment', equipment(s)], ['Other assets', holdings(s)]], owe: [string, number][] = [['Debt', debt(s)], ['Your partners', investorsPart(s)]];
  const total = Math.max(own.reduce((a, x) => a + x[1], 0), owe.reduce((a, x) => a + x[1], 0), 1), left = netWorth(s);
  const strip = (xs: [string, number, string][]) => `<div>${xs.filter((x) => x[1] > 0).map(([n, v, c]) => `<span style="width:${(v / total) * 100}%;background:${c}">${v / total > 0.23 ? n : ''}</span>`).join('')}</div>`;
  const colors = own.map(([n, v], i) => [n, v, PART[i]!] as [string, number, string]);
  const oweC: [string, number, string][] = [[owe[0]![0], owe[0]![1], PART[4]!], [owe[1]![0], owe[1]![1], '#ff9a5a'], ['Yours', Math.max(0, left), '#ffffff']];
  const bank = offer.limit >= 1000
    ? `<div class="contract"><h4>Loan agreement</h4><div id="terms">${loanTerms(s, d.borrow)}</div><input type="range" id="borrow" aria-label="Amount to borrow" min="500" max="${offer.limit}" step="500" value="${d.borrow}"><button class="go" data-do="borrow" ${s.moves < 1 ? 'disabled' : ''}>Sign here · 1 move</button></div>` : '';
  const owned = colors.filter((x) => x[1] > 0), owed = oweC.filter((x) => x[1] > 0 && x[0] !== 'Yours');
  return object('safe', vault(s), `${help('money', d)}${head(`You're worth ${money(left)}`, 'What you **own**, minus what you **owe**.')}
<section><div class="scale">${strip(colors)}${strip(oweC)}</div><div class="keys">${[...owned, ...owed.map(([n, v, c]) => [n, -v, c] as const)].map(([n, v, c]) => `<div class="key"><span><i style="background:${c}"></i>${n}</span><b>${money(v)}</b></div>`).join('')}</div></section>
${s.receivables.length ? part('Waiting to be paid', `<div class="keys">${s.receivables.map((x) => `<div class="key"><span>${x.from}, due ${fullMonth(x.due)}</span><b>${money(x.amount)}</b></div>`).join('')}</div>`) : ''}
${s.history.length > 1 ? part('Net worth over time', spark(s)) : ''}
${part('What you owe', s.loans.length ? `<div class="opts">${s.loans.map((l) => { const pay = Math.min(l.balance, Math.max(500, Math.floor((s.cash * 0.25) / 100) * 100)); return row(pick({ act: `repay:${l.id}:${pay}`, pic: pic('handshake'), title: l.label, note: `${money(l.balance)} left at ${(l.rate * 100).toFixed(1)}% a year. Takes ${money(l.payment)} a month.`, price: `Pay ${money(pay)}`, off: s.cash < pay }, `Leaves ${money(l.balance - pay)} owing, and ${money(s.cash - pay)} in the bank.`)); }).join('')}</div>` : '<p class="note">Nothing. Marge has poured herself a small sherry.</p>')}
${s.partners.length || (isOpen(s, 'pitch') && canPitch(s)) ? part('Who owns it', `<div class="opts">${s.partners.map((p) => { const price = buyBackPrice(s, p.who), pct = Math.round(p.share * 100); return row(pick({ act: `buyback:${p.who}`, pic: face(p.who), title: `${CAST[p.who].name}, ${pct}%`, note: `Gets ${pct / 2}% of every month's profit. Tap to buy them out.`, price: money(price), off: s.cash < price }, `You keep the whole ${pct}% again. ${money(s.cash - price)} left in the bank.`)); }).join('')}${isOpen(s, 'pitch') && canPitch(s) ? row({ act: 'play:pitch', pic: pic('mic'), title: 'Go on The Deep End', note: 'Sell a share for cash, on live TV. Once a year.' }) : ''}</div>`, `You own ${Math.round((1 - soldShare(s)) * 100)}%`) : ''}
${isOpen(s, 'tax') && s.taxable > 0 ? part('Tax building up', `<p class="note">A fifth of ${money(s.taxable)} in profit since Walter's last visit. He comes back in April.</p>`, money(s.taxable * TAX_RATE)) : ''}
${isOpen(s, 'exchange') ? part('The exchange', `<div class="opts">${row({ act: 'open:exchange', pic: pic('coins'), title: 'Go to the great hall', note: `Shares in five companies${isOpen(s, 'takeover') ? ', and one you have heard of' : ''}. Trading takes no moves.` })}</div>`) : ''}${part('When something breaks', `<div class="opts">${s.insured ? row({ act: '', pic: face('gil'), title: 'You are insured', note: insuranceNote(s), off: true, on: true }) : row(pick({ act: 'insure', pic: face('gil'), title: 'Get insured', note: insuranceNote(s) }, `Something small off every month, so nothing big ever lands on you at once.`))}</div>`)}${part('First Reluctant Bank', `${quote('penelope', offer.reason, `Your credit score: ${Math.round(s.credit)} of 100`)}${bank}`)}`, offers.foot);
}

export function loanTerms(s: State, amount: number): string {
  const { rate } = bankOffer(s), payment = paymentFor(amount, rate, 24);
  return `<p class="num big">${money(amount)}</p><p>${(rate * 100).toFixed(1)}% a year. <b>${money(payment)}</b> a month for two years. Total cost of borrowing: <b>${money(payment * 24 - amount)}</b>.</p>`;
}

function spark(s: State): string {
  const pts = s.history.slice(-36).map((h) => h.netWorth), lo = Math.min(0, ...pts), hi = Math.max(1, ...pts), y = (v: number) => 100 - ((v - lo) / (hi - lo)) * 88, x = (i: number) => 8 + (i / (pts.length - 1)) * 304;
  const line = pts.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('L');
  return `<svg class="spark" viewBox="0 0 320 110" preserveAspectRatio="none" role="img" aria-label="Net worth from ${money(pts[0]!)} to ${money(pts.at(-1)!)}"><path d="M${line}L312 ${y(0)}L8 ${y(0)}z" fill="#22b07d" opacity=".2"/><path d="M8 ${y(0)}H312" stroke="#23294640" stroke-dasharray="4 5" vector-effect="non-scaling-stroke"/><path d="M${line}" fill="none" stroke="#22b07d" stroke-width="4" class="draw" pathLength="1" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg><div class="keys"><div class="key"><span>${monthName(s.history[Math.max(0, s.history.length - 36)]!.month)} to ${monthName(s.history.at(-1)!.month)}</span><b class="${tone(pts.at(-1)!)}">${money(pts.at(-1)!)}</b></div></div>`;
}

export const TRAITS: Record<Trait, { name: string; note: string; color: string }> = {
  shark: { name: 'Shark', note: 'You take what the deal allows.', color: '#d6382a' },
  builder: { name: 'Builder', note: 'You pay now for what lasts.', color: '#0f8a5f' },
  gambler: { name: 'Gambler', note: "You'd rather find out.", color: '#a86400' },
  champion: { name: "People's Champion", note: 'You remember who was there.', color: '#2a66d0' },
};
/** How people say it: "only for a shark". */
const KNOWN: Record<Trait, string> = { champion: 'a friend of the people', builder: 'a builder', gambler: 'a gambler', shark: 'a shark' };
const ORDER: Trait[] = ['champion', 'builder', 'gambler', 'shark'];

export function officeSheet(s: State, d: Draft, notebook: Tip[]): string {
  const ranked = [...ORDER].sort((a, b) => s.traits[b] - s.traits[a]), [one, two] = ranked as [Trait, Trait];
  const title = s.traits[one] === 0 ? 'Nobody in particular' : s.traits[two] > 0 && s.traits[two] >= s.traits[one] * 0.6 ? `${TRAITS[one].name} and ${TRAITS[two].name}` : TRAITS[one].name;
  const have = FIRSTS.filter((f) => s.firsts[f.id] !== undefined);
  const wear = OUTFITS.findIndex((o) => o.id === s.outfit), better = OUTFITS[wear + 1];
  return object('desk', `<div class="wallpaper lid">${pic(s.outfit)}<h2>The office</h2>${tools()}</div>`, `${help('office', d)}
${part('The story so far', `${chapterAt(s.level) >= OWN_NAME ? `<p class="before">Your uncle\'s five shops: all yours</p>` : ''}${board(s)}<p class="note">${rich(CHAPTERS[chapterAt(s.level)]!.opening)} <b>${CHAPTERS[chapterAt(s.level)]!.aim}</b></p>${films(s)}${todo(s)}`, `Chapter ${chapterAt(s.level) + 1}`)}
${s.level > 1 ? part('Today', `<div class="opts">${row({ act: 'chest', pic: `<i class="chesty">${chestArt}</i>`, title: 'The daily chest', note: 'One a day, and a little more for every day in a row.' })}</div>`) : ''}
${isOpen(s, 'poker') ? part('This evening', `<div class="opts">${row({ act: 'play:poker', pic: pic('cards'), title: 'The Thursday table', note: s.memories['poker'] === s.month ? 'You played this month. Your hands are still shaking.' : s.city !== 'lowside' ? 'The table is in Lowside. The cards don\'t travel well.' : s.cash < 600 ? 'They want to see $600 at the door.' : 'Cards with the people who run the city. Win, and they owe you a favor.', off: !canPlayPoker(s) })}</div>`) : ''}
${part('You', `<div class="opt still">${pic(s.outfit, 'face')}<p><b>${OUTFITS[wear]!.name}</b><small>${OUTFITS[wear]!.line}${better ? ` ${better.name} comes at a net worth of ${money(better.from)}.` : ''}</small></p></div>`)}
${ideasPart(s)}${s.spells.length ? part('Going on right now', spellStrip(s, null)) : ''}${part('Wall of Firsts', `<div class="shelf">${FIRSTS.map((f) => (s.firsts[f.id] !== undefined ? `<button class="medal" data-do="first:${f.id}" aria-label="${f.title}">${glyph(f.glyph)}</button>` : '<div class="medal none">?</div>')).join('')}</div>`, `${have.length} of ${FIRSTS.length}`)}
${album(s).length ? part('The shoebox', `<div class="snaps">${album(s).map((n) => { const x = prizeAt(n) as Photo; return `<button class="snap" data-do="photo:${n}" aria-label="${x.name}">${pic(x.photo)}</button>`; }).join('')}</div>`, `${album(s).length} of ${LEVELS.filter((l) => isPhoto(l.opens)).length}`) : ''}
${part('Letters', `<div class="notes">${CHAPTERS.slice(0, chapterAt(s.level) + 1).map((c, i) => `<details><summary>${i + 1}. ${c.title}</summary><p>${rich(say(c.letter, s))}</p><p><b>${CAST[c.by].name}</b></p></details>`).join('')}</div>`, `${chapterAt(s.level) + 1} so far`)}
${part('What the city says you are', `<div><p class="title-is">${title}</p><p class="note">${s.traits[one] === 0 ? 'Give it time. Every answer you give and every deal you make counts.' : TRAITS[one].note}</p></div>${standing(s)}`)}
${decided(s)}
${part("Marge's notebook", notebook.length ? `<div class="notes">${notebook.map((t) => `<details><summary>${t.title}</summary><p>${rich(t.text)}</p></details>`).join('')}</div>` : '<p class="note">Empty for now. Every tip I give you ends up here.</p>')}${s.level >= LAST_LEVEL ? part('Under construction', `<div class="opts">${row({ act: 'soon', pic: pic('sign'), title: 'The edge of the city', note: "See what's being built next" })}</div>`) : ''}`);
}

export const lostCard = (): string => `<div class="scrim"></div>${bubble('<h2>The lights went out</h2><p class="speech">Your browser stopped drawing the city. Your game is saved, exactly where you were. It comes back with simpler graphics, which you can change in Settings.</p><button class="go">Turn them back on</button>', 'lights')}`;
export const plate = (name: string, role: string): string => `<div class="plate" data-key="${name}"><b>${name}</b><span>${role}</span></div>`;
/** `kind` is also its key, so a different kind of card is a new card, with its own way in. */
export const bubble = (inner: string, kind: string, leave = 'tuck'): string => `<div class="bubble col ${kind}" data-key="${kind}" data-leave="${leave}">${inner}</div>`;

export function eventCard(s: State, d: Draft): string {
  if (!s.event) throw new Error('Nobody is at the door');
  const e = eventBy(s.event);
  if (!e) throw new Error(`No event "${s.event}"`);
  if (d.answering && isFork(e)) return forkCard(s, e, d.side);
  return bubble(`${plate(CAST[e.who].name, roleOf(s, e.who))}<h2>${e.title}</h2>${d.answering ? answers(s, e) : `<p class="speech">${rich(say(e.text, s))}</p><button class="go" data-do="reply">${isFork(e) ? 'Decide' : 'Answer'}</button>`}`, `visitor who-${e.who} on-${e.look ?? 'person'}`, 'flick');
}
/** Everything you could say back. */
function answers(s: State, e: GameEvent): string {
  return `<div class="opts">${e.choices.map((c, i) => { const cost = costOf(s, c), off = cost > 0 && s.cash < cost; if (!canSay(s, c)) return `<div class="never">${pic('lock')}<p>${c.label}<small>Only for ${KNOWN[c.only![0]]}</small></p></div>`; const answer = row({ act: `choose:${i}`, title: c.label, note: off ? `${c.hint}. You have ${money(s.cash)}.` : c.hint, off, ...(c.price ? { price: money(cost) } : {}) }); return c.only ? `<div class="only" style="--who:${TRAITS[c.only[0]].color}"><small>${TRAITS[c.only[0]].name}</small>${answer}</div>` : answer; }).join('')}</div><button class="skip" data-do="reply">Hear it again</button>`;
}

/** Two roads. Touch one to look down it, then hold the button until you mean it. */
function forkCard(s: State, e: GameEvent, side: number | null): string {
  const list = (xs: string[], good: boolean): string => `<ul class="${good ? 'good' : 'bad'}">${xs.map((x) => `<li>${rich(x)}</li>`).join('')}</ul>`;
  const road = (c: Answer, i: number): string => { const off = s.cash < costOf(s, c); return `<button class="road r${i}" data-do="road:${i}" ${off ? 'disabled' : ''}><span class="face">${pic(c.side!.pic)}</span><strong>${c.label}</strong><small>You get</small>${list(c.side!.gains, true)}<small>You give up</small>${list(c.side!.loses, false)}${off ? `<small>You have ${money(s.cash)}</small>` : ''}</button>`; };
  return `<div class="fork col who-${e.who}" data-key="fork" data-leave="fade" ${side === null ? '' : `data-side="${side}"`}><header>${plate(CAST[e.who].name, roleOf(s, e.who))}<h2>${e.title}</h2><p>You only decide this once.</p></header><div class="roads">${e.choices.map(road).join('')}<b class="or">or</b></div><footer><p class="rest"><button class="skip" data-do="reply">Hear it again</button></p>${e.choices.map((c, i) => `<button class="go swear s${i}" data-swear="${i}"><i></i><span>Hold to decide<small>${c.label}</small></span></button>`).join('')}</footer></div>`;
}
/** What you decided, and what it does from now on. */
export function verdictCard(side: number, text: string, label: string, gains: string[], loses: string[], chips: string[]): string {
  return `<div class="vow col v${side}" data-key="verdict" data-leave="iris"><div><span class="rank">You decided</span><h2>${label}</h2><p class="tale">${rich(text)}</p><div class="since"><small>From now on</small>${gains.map((x) => `<p class="good">${rich(x)}</p>`).join('')}${loses.map((x) => `<p class="bad">${rich(x)}</p>`).join('')}</div><p class="chips">${chips.join('')}</p><p class="echo">The city will not forget this.</p><button class="go" data-do="continue">Live with it</button></div></div>`;
}
/** The city has made up its mind about you. */
export function rankCard(s: State, t: Trait, rank: 1 | 2 | 3): string {
  const x = STANDING[t][rank - 1]!, other = OPPOSITE[t];
  return `<div class="first known" data-key="rank-${t}-${rank}" data-leave="fade" style="--who:${TRAITS[t].color}"><div class="rays"></div><div class="col"><span class="rank">${TRAITS[t].name}, ${rank} of 3</span><div class="portrait">${pic(s.outfit, 'face')}</div><small>They call you</small><h2>${x.title}</h2><div class="doors"><p class="good"><b>Opens</b><span>${rich(x.opens)}</span></p><p class="bad"><b>Closes</b><span>${rich(x.closes)}</span></p></div><p class="who">${rank === 2 ? `People who need ${KNOWN[other]} will stop asking for you, unless you change.` : 'New people will want to meet you. Others won\'t.'}</p><button class="go" data-do="continue">So be it</button></div></div>`;
}
/** Where you stand with the city, what it does for you, and the one step to the next. */
function standing(s: State): string {
  return `<div class="standing">${ORDER.map((t) => { const r = rankOf(s, t), shut = shutOut(s, t), next = r === 3 ? null : RANKS[r]; return `<details class="${shut ? 'shut' : ''}" style="--who:${TRAITS[t].color}"><summary><span><b>${r ? STANDING[t][r - 1]!.title : TRAITS[t].name}</b><small>${shut ? `Closed. You are too much ${KNOWN[OPPOSITE[t]]}` : next ? `${s.traits[t]} of ${next} to ${r ? 'the next step' : 'be known for it'}` : 'A legend'}</small></span><i>${RANKS.map((n, k) => { const from = k ? RANKS[k - 1]! : 0; return `<u><b style="width:${Math.max(0, Math.min(1, (s.traits[t] - from) / (n - from))) * 100}%"></b></u>`; }).join('')}</i></summary>${STANDING[t].map((x, k) => `<div class="${k < r ? 'have' : ''}"><b>${x.title}</b><p class="good">${rich(x.opens)}</p><p class="bad">${rich(x.closes)}</p></div>`).join('')}</details>`; }).join('')}</div>`;
}
const decided = (s: State): string => { const xs = Object.entries(BONDS).filter(([k]) => s.memories[k] !== undefined); return xs.length ? part('What you decided', `<div class="notes decided">${xs.map(([, b]) => `<p>${b.line}</p>`).join('')}</div>`, 'For good') : ''; };

export function outcomeCard(who: CharacterId, text: string, chips: string[], done: Change[]): string {
  return bubble(`${plate(CAST[who].name, CAST[who].role)}<p class="speech large">${rich(text)}</p>${done.length ? `<div class="done"><small>What changed</small>${done.map((x) => `<p class="${x.good ? 'good' : 'bad'}">${x.text}</p>`).join('')}</div>` : ''}${chips.length ? `<div class="chips">${chips.join('')}</div>` : ''}<button class="go" data-do="continue">${done.length || chips.length ? 'Continue' : 'Nothing changed'}</button>`, 'outcome');
}

export function firstCard(id: string): string {
  const f = FIRSTS.find((x) => x.id === id);
  if (!f) throw new Error(`No memento "${id}"`);
  return `<div class="first trophy" data-key="trophy" data-leave="shelve"><div class="rays"></div><div class="col"><div class="coin"><div class="medal">${glyph(f.glyph)}</div></div><h2>${f.title}</h2><p>${f.story}</p><div class="lesson"><b>${f.concept}</b><p>${f.lesson}</p></div><button class="go" data-do="continue">Put it on the shelf</button></div></div>`;
}

export function awayCard(s: State, amount: number): string {
  const id = s.shops.flatMap((x) => x.manager ?? [])[0] ?? s.branches[0]!.deputy;
  return bubble(`${plate(MANAGERS[id].name, 'Kept the lights on')}<div class="haul">${face(id)}${pic('cash')}<i>${COIN}</i><i>${COIN}</i><i>${COIN}</i></div><h2>You were out. We weren't.</h2><span class="num big up" data-count="${amount}" data-plus>${signed(amount)}</span><p class="speech">Profit from your managed shops, after their costs. The safe holds one month's worth, and fills in a day.</p><button class="go" data-do="continue">Empty the safe</button>`, 'windfall');
}

export function reportSheet(s: State, d: Draft): string {
  const r = s.report;
  if (!r) throw new Error('No report to show');
  const cash = r.closing - r.opening;
  const line = (e: Entry, v: number): string => `<details><summary><span>${e.label}</span><b class="${tone(v)}">${signed(v)}</b></summary><p>${explain(e.why)}</p></details>`;
  const block = (title: string, xs: Entry[], v: (e: Entry) => number): string => (xs.length ? `<section class="lines"><h3>${title}<span>${signed(xs.reduce((a, e) => a + v(e), 0))}</span></h3>${xs.map((e) => line(e, v(e))).join('')}</section>` : '');
  const by = (g: Entry['group']): Entry[] => r.entries.filter((e) => e.group === g && e.profit !== 0), profit = (e: Entry): number => e.profit;
  return object(r.profit < 0 ? 'receipt jam' : 'receipt', `<div class="slot lid"><h2><small>Year ${yearOf(r.month)}</small>${fullMonth(r.month)}</h2><button class="round" data-do="help" aria-label="What is this?">${ICON.help}</button></div>`, `${help('report', d)}${goal(s, false, false)}${r.shocks.length ? `<p class="shock">${r.shocks.join('<br>')}</p>` : ''}
<div class="totals"><div><small>Profit</small>${count(r.profit, true)}</div><div><small>Cash change</small>${count(cash, true)}</div><b class="stamp ${r.profit >= 0 ? 'good' : 'poor'}">${r.profit >= 0 ? 'Profit' : 'Loss'}</b></div>
<div class="quote">${face('marge')}<p>${r.marge}</p></div><p class="note">Tap any line to see why.</p>
${block('Sales', by('sales'), profit)}${block('Running costs', by('costs'), profit)}${s.branches.length ? block(`From ${CITIES[s.branches[0]!.city].name}`, by('away'), profit) : ''}${block('Land and shares', by('land'), profit)}${block('Everything else', by('other'), profit)}${block('Tax', by('tax'), profit)}${block('Cost of money', by('finance'), profit)}${block('Bought and sold', by('investing'), profit)}${block('Cash vs profit', r.entries.filter((e) => e.cash !== e.profit), (e) => e.cash - e.profit)}`, `<div class="foot"><button class="go" data-do="next">${s.cash < 0 ? 'Go outside. Quickly' : `${goalOf(s).now(s) >= goalOf(s).need ? 'Collect and go on to' : 'On to'} ${fullMonth(r.month + 1)}`}</button></div>`, 'tear');
}

/** A whole screen for the moment something opens. */
/** A letter, and the start of the next part of the story. */
export function chapterCard(s: State, n: number): string {
  const c = CHAPTERS[n]!;
  return `<div class="first chapter c${n + 1}" data-key="chapter${n}" data-leave="fade"><div class="col"><span class="rank">Chapter ${n + 1}</span><h2>${c.title}</h2><p>${rich(c.opening)}</p><div class="unfold"><div class="letter"><i>${COIN}</i><small>Letter ${n + 1}, from ${c.by === 'morty' ? 'your uncle' : CAST[c.by].name}</small><p>${rich(say(c.letter, s))}</p><b>${CAST[c.by].name.split(' ')[0]}</b></div><s></s></div><p class="task"><b>Now</b>${c.aim}</p><button class="go" data-do="continue">Fold it away</button></div></div>`;
}
export function outfitCard(s: State): string {
  const o = OUTFITS.find((x) => x.id === s.outfit)!;
  return `<div class="evolve"></div>${bubble(`${plate('You', `Worth ${money(netWorth(s))}`)}<h2>${o.name}</h2><p class="speech">${o.line}</p><button class="go" data-do="continue">Looking good</button>`, 'evolved')}`;
}
/** What the prize is packed in: a chest, a present, or a serving dome. Each has a bed that stays and a cap that flies off. They take turns, level by level. */
const packed = (bed: string, cap: string): string => `<svg class="bed" viewBox="0 0 200 200">${bed}</svg><svg class="cap" viewBox="0 0 200 200">${cap}</svg>`;
const BOXES = [
  packed('<rect x="36" y="100" width="128" height="80" rx="10" fill="#b06a30" stroke="#5a2d0e" stroke-width="6"/><path d="M36 128h128M36 154h128" stroke="#7e4518" stroke-width="4"/><path d="M58 100v80M142 100v80" stroke="#ffc531" stroke-width="15"/><rect x="30" y="94" width="140" height="17" rx="7" fill="#ffc531" stroke="#a86400" stroke-width="5"/>', '<path d="M34 102V84q0-42 46-42h40q46 0 46 42v18z" fill="#c98242" stroke="#5a2d0e" stroke-width="6"/><path d="M58 100V50M142 100V50" stroke="#ffc531" stroke-width="15"/><rect x="84" y="80" width="32" height="38" rx="8" fill="#ffe07e" stroke="#a86400" stroke-width="5"/><path d="M100 94v11" stroke="#5a2d0e" stroke-width="8" stroke-linecap="round"/>'),
  packed('<rect x="40" y="92" width="120" height="88" rx="9" fill="#f0452e" stroke="#8e1d0c" stroke-width="6"/><path d="M100 95v82" stroke="#ffc531" stroke-width="24"/>', '<path d="M100 72Q58 74 56 48q8-26 44 24 36-50 44-24-2 26-44 24z" fill="#ffc531" stroke="#a86400" stroke-width="6" stroke-linejoin="round"/><rect x="30" y="70" width="140" height="34" rx="9" fill="#ff6a4a" stroke="#8e1d0c" stroke-width="6"/><path d="M100 73v28" stroke="#ffc531" stroke-width="24"/>'),
  packed('<ellipse cx="100" cy="170" rx="92" ry="15" fill="#cfd6e6" stroke="#6a7490" stroke-width="6"/>', '<circle cx="100" cy="52" r="13" fill="#ffc531" stroke="#a86400" stroke-width="6"/><path d="M26 166q0-100 74-100t74 100z" fill="#e6ecf8" stroke="#6a7490" stroke-width="6" stroke-linejoin="round"/><path d="M46 148q4-54 40-64" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/>'),
];
const because = (did: string): string => `<p class="did"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12"/><path d="M6.5 12.5l4 4 7.5-8.5"/></svg>${did}</p>`;
/** The list from Morty's locker. What you did for him is crossed out, and the last line is in your own words. */
export function todo(s: State): string {
  if (s.memories['list'] === undefined) return '';
  const wish = Object.keys(WISHES).find((k) => s.memories[k] !== undefined);
  return `<div class="todo"><b>Things I still have to do</b><ol>${TODO.map((x) => `<li class="${s.memories[x.did] !== undefined ? 'crossed' : ''}"><span>${x.line}</span></li>`).join('')}<li class="own">${wish ? WISHES[wish] : ''}</li></ol></div>`;
}
/** Everything Marge has shown you so far. The projector only has the films of the city you are in. */
const films = (s: State): string => `<div class="films">${[['opening', '1974', 'How it began'], ...FILMED.filter(([site]) => SITES[site].city === s.city && isBack(s, site)), ...(chapterAt(s.level) >= OWN_NAME && s.city === 'lowside' ? [['name', 'Now', 'Your sign']] : []), ...(s.level >= LAST_LEVEL ? [['finale', 'Now', 'The whole story']] : [])].map(([id, year, name]) => `<button data-do="film:${id}"><b>${year}</b><span>${name}</span></button>`).join('')}</div>`;
const FILMED: [site: SiteId, year: string, name: string][] = [['station', '1976', 'Kiosk'], ['plaza', '1979', 'Truck'], ['stadium', '1983', 'Stadium'], ['diner', '1987', 'Diner'], ['pier', 'Now', 'Shop Six']];
export function levelCard(s: State, level: number): string {
  const x = prizeAt(level);
  if (!x) return `<div class="first level" data-key="level" data-leave="iris"><div class="rays"></div><div class="col"><span class="rank">Level ${level}</span>${because(metAt(level))}<div class="coin" data-lands="520"><div class="medal">${glyph('crown')}</div></div><h2>Goal met</h2><p>There's always another one.</p><button class="go" data-do="continue">Keep going</button></div></div>`;
  if (isPhoto(x)) return photoCard(s, x, `Level ${level}`, metAt(level));
  return `<div class="first level" data-key="level" data-leave="iris"><div class="rays"></div><div class="col"><span class="rank">Level ${level}</span>${because(metAt(level))}<div class="unboxed"><div class="gift" data-lands="460">${pic(x.pic)}<div class="box">${BOXES[level % BOXES.length]!}</div></div><h2>${x.name}</h2></div>${clip(x.id)}<div class="lesson"><p>${rich(x.what)}</p><p class="how">${rich(x.how)}</p></div><button class="go" data-do="showme:${x.id}">Show me</button><button class="skip" data-do="continue">Later</button></div></div>`;
}
/** A photograph, held up to the light. */
export function photoCard(s: State, x: Photo, rank: string, did = ''): string {
  return `<div class="first memory" data-key="memory" data-leave="fade"><div class="col"><span class="rank">${rank}</span>${did && because(did)}<div class="snap large" data-lands="420"><div class="view">${pic(x.photo)}</div></div><h2>${x.name}</h2><p>${rich(say(x.line, s))}</p><button class="go" data-do="continue">Put it in the shoebox</button></div></div>`;
}
/** One of the five is back. */
export function wonCard(s: State, site: SiteId): string {
  if (site === 'pier') return sixCard(s);
  const x = lostShop(site), n = FIVE.marks.filter((k) => k.done(s)).length, all = n === FIVE.marks.length;
  if (!x) throw new Error(`Nobody ever lost "${site}"`);
  return regained('Yours now', `The ${x.short}`, board(s, site, FIVE), x.back, all ? 'All five shops' : `${n} of ${FIVE.marks.length} shops`, all ? 'For Morty' : 'Next one');
}
const regained = (rank: string, title: string, row: string, text: string, count: string, go: string): string => `<div class="first regained" data-key="regained" data-leave="iris"><div class="rays"></div><div class="col"><span class="rank">${rank}</span><h2>${title}</h2>${row}<p>${rich(text)}</p><p class="count">${count}</p><button class="go" data-do="continue">${go}</button></div></div>`;
/** The first shop that was never anybody else's. */
const sixCard = (s: State): string => regained('Your own idea', 'Shop Six', board(s, 'pier', OWN), s.memories['six-table'] !== undefined ? 'The long table is full by nine. A judge is passing the mustard to a man in *swimming trunks*.' : s.memories['six-chairs'] !== undefined ? 'All twelve chairs are booked until *March*. One of them is Edna. She did not book.' : 'The first customer walks the whole pier to get here. She says it was *worth the walk*.', 'The first shop you invented yourself', 'Turn up the lights');
export const medal = (id: string): string => { const f = FIRSTS.find((x) => x.id === id); if (!f) throw new Error(`No memento "${id}"`); return `<div class="toast won col" data-leave="up"><div class="medal">${glyph(f.glyph)}</div><p><b>${f.title}</b><small>New medal: ${f.concept.toLowerCase()}</small></p></div>`; };

export function titleScreen(saved: State | null, before: string): string {
  return `<div class="title col" data-leave="fade"><div class="logo"><h1><span>Going</span><span>Concern</span></h1><p class="sub">Your uncle left you a hot dog cart. Make a name for yourself.</p></div><div class="acts">${saved ? `<button class="go" data-do="resume">Continue<small>Chapter ${chapterAt(saved.level) + 1}, ${CHAPTERS[chapterAt(saved.level)]!.title}. ${fullMonth(saved.month)}, year ${yearOf(saved.month)}.</small></button><button class="go alt" data-do="new">New game</button>` : `<button class="go" data-do="new">Play</button>${before ? `<p class="before">${before}</p>` : ''}`}<div class="two"><button class="go alt" data-do="info">${ICON.info}How to play</button><button class="go alt" data-do="settings">${ICON.gear}Settings</button></div></div></div>`;
}

const panel = (id: string, title: string, inner: string, leave = 'drop'): string => `<div class="scrim" data-leave="fade" data-do="shut"></div><div class="object panel ${id} col" data-key="${id}" data-leave="${leave}"><div class="lid"><h2>${title}</h2><button class="round x" data-do="shut" aria-label="Close">${ICON.close}</button></div><div class="sheet">${inner}</div></div>`;
const slide = (id: 'music' | 'effects', name: string): string => `<label class="set"><span>${name}</span><input type="range" data-set="${id}" min="0" max="1" step="0.05" value="${settings[id]}"></label>`;
const flip = (id: 'calm' | 'saver' | 'buzz', name: string, note: string): string => `<button class="set" role="switch" aria-checked="${settings[id]}" data-do="toggle:${id}"><span>${name}<small>${note}</small></span><i></i></button>`;

/** How the picture is being made. If the browser isn't using the graphics card, that is the first thing to fix. */
export interface Running { speed: number; card: string; unaided: boolean }
const HELPLESS = 'This browser is drawing the city **without your graphics card**, which is slow on any computer. Turn on graphics acceleration in the browser\'s settings, then restart it.';
export const slowNote = (): string => `<div class="toast col" data-leave="up">${pic('eye')}<p><b>Running without your graphics card</b><small>Settings says how to fix it</small></p></div>`;

export function settingsPanel(playing: boolean, how: Running): string {
  return panel('settings', 'Settings', `<section>${slide('music', 'Music')}${slide('effects', 'Sound effects')}</section><section>${framed ? '' : canBuzz ? flip('buzz', 'Vibration', 'Feel the coins, the bad news and the jackpots') : navigator.maxTouchPoints > 0 ? '<div class="set off"><span>Vibration<small>iPhone browsers don\'t allow this yet. It will work in the App Store version.</small></span></div>' : ''}${flip('calm', 'Less motion', 'Shorter, gentler animations')}${flip('saver', 'Simple graphics', 'Smoother, and easier on the battery')}</section>
<section><div class="two"><button class="go alt" data-do="extra">What’s new</button><button class="go alt" data-do="info">${ICON.info}How to play</button></div>${playing ? `<div class="two"><button class="go alt" data-do="replay">Replay the tour</button><button class="go alt" data-do="totitle">Quit to title</button></div>` : ''}<button class="go alt" data-do="credits">Credits</button></section>${how.unaided ? `<p class="shock">${rich(HELPLESS)}</p>` : ''}<p class="note">Your game saves by itself, on this device. ${how.speed} pictures a second, drawn by ${how.unaided ? 'the processor' : how.card}.</p>`);
}

export function infoPanel(): string {
  return panel('info', 'How to play', `<ul class="brief">${BRIEF.map(([id, line]) => `<li>${pic(id)}<span>${rich(line)}</span></li>`).join('')}</ul>${part('Good to know', `<div class="notes"><details><summary>What is a good price?</summary><p>Too low and you give money away. Too high and nobody stops. If you sell out every day, charge more. If people walk past, charge less.</p></details><details><summary>What are moves?</summary><p>From level 2, you get three moves a month. Hiring, buying and switching suppliers each use one. Tap a choice to weigh it up, and <b>lock it in</b> when you mean it. Looking is free, and so is changing a price.</p></details><details><summary>What if I run out of cash?</summary><p>A tow truck sets off. You get five tries to raise the money before it reaches the cart. If it does, you keep the corner, lose everything else, and start climbing again.</p></details><details><summary>Why did I make a profit but lose cash?</summary><p>Paying back a loan or buying equipment uses cash, but neither is a loss. The bottom of the receipt shows the difference.</p></details><details><summary>Who runs my shops while I’m away?</summary><p>From level ${levelAfter(['costa'])} you can sail to a second city. The manager you leave in charge keeps a slice of the profit and sends you the rest every month. If something goes wrong, they call.</p></details><details><summary>Does it ever end?</summary><p>No. After the last unlock, each goal is worth twice the one before.</p></details></div>`)}<p class="note">Stuck in a menu? Tap the <b>?</b> in its corner.</p>`, 'shut');
}

/** What changed, as a special edition of the paper. */
export function extraPanel(): string {
  const [now, ...before] = EDITIONS;
  const news = (x: Edition): string => (x.fresh.length ? `<ul class="brief">${x.fresh.map(([art, title, text]) => `<li>${pic(art)}<span><strong>${title}</strong>${rich(text)}</span></li>`).join('')}</ul>` : '');
  const corrections = (x: Edition): string => `<ul class="fixes">${x.fixed.map((line) => `<li>${line}</li>`).join('')}</ul>`;
  return `<div class="scrim" data-leave="fade" data-do="shut"></div><div class="object panel news extra col" data-key="extra" data-leave="toss"><div class="mast"><div class="lid"><h2>Special edition</h2><button class="round x" data-do="shut" aria-label="Close">${ICON.close}</button></div><p><span>Version ${now.version}</span><span>All of it is true</span></p></div><div class="sheet"><h3 class="lead">${now.lead}</h3><div class="front"><div class="photo">${pic(now.pic)}</div><p><span>${rich(now.body)}</span></p></div>
${now.fresh.length ? `<div class="inside"><h4>New today</h4>${news(now)}</div>` : ''}<div class="inside"><h4>Corrections</h4>${corrections(now)}</div><p class="ad">${now.ad}</p>
<div class="inside"><h4>Back issues</h4>${before.map((x) => `<details><summary>${x.lead}<span>${x.version}</span></summary><p>${rich(x.body)}</p>${news(x)}${corrections(x)}</details>`).join('')}</div></div></div>`;
}

export function creditsPanel(): string {
  return panel('credits', 'Credits', `<div class="mark">${COIN}</div><section class="center"><h3>Going Concern</h3><p>Version ${VERSION}</p></section>${part('Made with', '<div class="keys"><div class="key"><span>Character shapes</span><b>MakeHuman, CC0</b></div><div class="key"><span>3D engine</span><b>three.js, MIT</b></div><div class="key"><span>Lettering</span><b>Lilita One, OFL</b></div><div class="key"><span>Headlines</span><b>Alfa Slab One, OFL</b></div><div class="key"><span>Text</span><b>Nunito, OFL</b></div></div>')}${part('Your privacy', '<p>No account, no ads, no tracking. Your game is stored on this device and never leaves it.</p>')}<p class="note">Any resemblance to real moguls is their own fault.</p>`, 'scroll');
}

export function confirmPanel(): string {
  return `<div class="scrim" data-leave="fade" data-do="shut"></div>${bubble('<h2>Start over?</h2><p class="speech">This replaces your current game. That can&#39;t be undone.</p><div class="two"><button class="go alt" data-do="reallynew">Start over</button><button class="go" data-do="shut">Keep playing</button></div>', 'sure')}`;
}
