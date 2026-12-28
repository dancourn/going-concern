import { DISHES, TASTES, climateIn } from '../content/dishes';
import { IDEAS } from '../content/ideas';
import { BUILDS, BUILD_IDS, SIZES } from '../content/land';
import { STOCKS, STOCK_IDS } from '../content/stocks';
import { isOpen } from '../content/levels';
import { shopAt } from '../sim/actions';
import { calendarMonth, unitCost } from '../sim/market';
import { supplierOf } from '../content/suppliers';
import { dishesOpen, knows, tasteOf, untried } from '../sim/menu';
import { biggest, growCost, landPays, nextPlot } from '../sim/estate';
import { lot, pieceOf, stakePrice, valueOf } from '../sim/exchange';
import { CONTROL, SEAT } from '../sim/mods';
import type { DishId, IdeaScene, SiteId, Spell, State, StockId } from '../sim/types';
import { Offers, help, object, part, quote, row, tools, type Draft } from './views';
import { money, rich, signed } from './format';
import { pic } from './pictures';

const months = (n: number): string => `${n} ${n === 1 ? 'month' : 'months'}`;
export const weather = (d: DishId, s: State): string => { const c = DISHES[d].climate, now = climateIn(c, calendarMonth(s.month)); return c === 'any' ? 'Sells all year.' : `${c === 'hot' ? 'For warm days' : 'For cold days'}: ${now >= 1.05 ? '<em class="now">right now</em>' : now <= 0.9 ? 'not this month' : 'fair this month'}.`; };
const mood = (s: State, site: SiteId, d: DishId): string => { if (!knows(s, site, d)) return '<b class="taste">?</b>'; const t = tasteOf(s, site, d); return `<b class="taste ${t}" aria-label="${TASTES[t].name}">${t === 'love' ? pic('heart') : t === 'like' ? '+' : '&minus;'}</b>`; };

const SKY = { hot: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M20 4l-2 2M6 18l-2 2" stroke-width="2.6" stroke-linecap="round"/></svg>', cold: '<svg viewBox="0 0 24 24"><path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17M9 3l3 3 3-3M9 21l3-3 3 3" fill="none" stroke-width="2.4" stroke-linecap="round"/></svg>' };
/** What this stand could sell instead, how much the street cares, and whether it is the time of year for it. */
export function menuPart(s: State, site: SiteId, offers: Offers): string {
  if (!isOpen(s, 'menu')) return '';
  const shop = shopAt(s, site), left = untried(s, site).length;
  const cards = dishesOpen(s).filter((id) => id !== shop.dish).map((id) => {
    const x = DISHES[id], known = knows(s, site, id) ? `${TASTES[tasteOf(s, site, id)].name}.` : 'Nobody here has tried it. You find out at the end of the month.', off = s.cash < x.setup, right = climateIn(x.climate, calendarMonth(s.month)) >= 1.05;
    const c = offers.add({ act: `serve:${id}`, title: x.name, note: '', price: money(x.setup), off }, `${x.blurb} **${known}** ${isOpen(s, 'suppliers') ? `Comes from **${supplierOf({ dish: id, supplier: shop.supplier }).name}**, at ` : ''}$${unitCost(s, { ...shop, dish: id }).toFixed(2)} each. ${weather(id, s)}`);
    return `<button class="dish ${c.on ? 'on' : ''} ${s.craze?.dish === id ? 'craze' : ''}" data-key="${id}" data-do="${c.act}" ${off ? 'disabled' : ''}>${mood(s, site, id)}${x.climate === 'any' ? '' : `<i class="sky ${x.climate} ${right ? 'right' : ''}">${SKY[x.climate]}</i>`}<span class="art">${pic(id)}</span><strong>${x.name}</strong><b class="tag">${c.price}</b></button>`;
  }).join('');
  const ask = left ? `<div class="opts">${row(offers.add({ act: 'askaround', pic: pic('edna'), title: 'Ask around', note: `Find out what they think of ${Math.min(3, left)} more ${left === 1 ? 'dish' : 'dishes'}` }, 'You put on a hat, stand in your own line, and listen.'))}</div>` : '';
  const craze = s.craze && s.craze.dish !== shop.dish && dishesOpen(s).includes(s.craze.dish) ? `<p class="note"><em class="now">Everybody wants ${DISHES[s.craze.dish].name.toLowerCase()} right now.</em></p>` : '';
  return part('Sell something else', `${craze}${ask}<div class="dishes">${cards}</div>`, left ? `${left} untried` : 'You know this street', 'menu');
}
/** Things that are going on for a while. */
export function spellStrip(s: State, site: SiteId | null): string {
  const xs = s.spells.filter((x) => x.site === null || x.site === site);
  return xs.length ? `<div class="spells">${xs.map((x: Spell) => `<span class="${x.good ? 'good' : 'bad'}">${x.label}<small>${months(x.left)}</small></span>`).join('')}</div>` : '';
}

/** Six plots of grass, and what you have made of them. */
export function landSheet(s: State, d: Draft): string {
  const offers = new Offers(s, d), cost = nextPlot(s), size = biggest(s), total = s.land.reduce((a, x) => a + landPays(s, x), 0);
  const mine = s.land.map((x, i) => { const b = BUILDS[x.build], full = x.size >= size, price = growCost(x), pays = landPays(s, x);
    const o = { act: `enlarge:${i}`, pic: pic(x.build), title: `${SIZES[x.size - 1]} ${b.name.toLowerCase()}`, note: `${b.effect}${pays > 0 ? ` <em class="now">${money(pays)} this month.</em>` : ''}` };
    return full ? `<div class="opt still pictured">${o.pic}<p><b>${o.title}</b><small>${rich(o.note)}</small></p></div>` : row(offers.add({ ...o, price: money(price), off: s.cash < price }, `Makes it **${SIZES[x.size as 1 | 2].toLowerCase()}**. Everything it does, it does once more.`)); }).join('');
  const build = cost === null ? '<p class="note">All six plots are yours. The sheep have moved to the roof.</p>' : `<p class="note">Plot ${s.land.length + 1} of 6 costs <b>${money(cost)}</b>, whatever you put on it. The next one will cost more.</p><div class="cards">${BUILD_IDS.map((id) => { const c = offers.add({ act: `build:${id}`, pic: pic(id), title: BUILDS[id].name, note: BUILDS[id].effect, price: money(cost), off: s.cash < cost }, `${BUILDS[id].blurb} You will have ${money(s.cash - cost)} left.`); return `<button class="card ${c.on ? 'on' : ''}" data-do="${c.act}" ${c.off ? 'disabled' : ''}><span class="art">${c.pic}</span><strong>${c.title}</strong><small>${rich(c.note)}</small></button>`; }).join('')}</div>`;
  return object('land', `<div class="meadow lid">${pic('sheep')}<h2>The open land</h2>${tools()}</div>`, `${help('land', d)}${s.land.length ? part('Yours', `<div class="opts">${mine}</div>`, total > 0 ? `${signed(total)} this month` : '') : quote('marge', '"It\'s only a field. But it could be *your* field."', 'He always said somebody ought to do something with it.')}${part('Build something', build, '', 'build')}`, offers.foot, 'unlatch');
}

const chart = (past: number[]): string => { const xs = [past[0]!, ...past], lo = Math.min(...xs) * 0.97, hi = Math.max(...xs) * 1.03, n = xs.length - 1, pts = xs.map((v, i) => `${((i / n) * 100).toFixed(1)} ${(38 - ((v - lo) / Math.max(0.01, hi - lo)) * 34).toFixed(1)}`).join('L'), up = xs.at(-1)! >= xs[0]!; return `<svg class="line" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d="M${pts}L100 40L0 40z" fill="${up ? '#2fe39a' : '#ff6a5a'}" opacity=".18"/><path d="M${pts}" fill="none" stroke="${up ? '#2fe39a' : '#ff6a5a'}" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>`; };
function ticket(s: State, id: StockId): string {
  const x = STOCKS[id], q = s.stocks[id], was = q.past.at(-2) ?? q.price, move = (q.price / was - 1) * 100, n = lot(s, id), worth = valueOf(s, id), gain = worth - q.paid;
  return `<div class="stock"><div class="who">${pic(x.pic, 'face')}<p><b>${x.name}</b><small>${x.blurb}</small></p><p class="quote-now"><span class="num">$${q.price.toFixed(2)}</span><small class="${move >= 0 ? 'up' : 'down'}">${move >= 0 ? '+' : ''}${move.toFixed(1)}%</small></p></div>${chart(q.past)}
${q.shares ? `<p class="held">${q.shares.toLocaleString()} shares, worth <b>${money(worth)}</b>. <b class="${gain >= 0 ? 'up' : 'down'}">${signed(gain)}</b> if you sell now.</p>` : ''}<div class="two"><button class="go alt" data-do="sell:${id}" ${q.shares ? '' : 'disabled'}>Sell</button><button class="go" data-do="buy:${id}" ${n < 1 ? 'disabled' : ''}>${n < 1 ? (q.shares ? 'As much as he allows' : 'Not enough cash') : `Buy ${money(Math.ceil(n * q.price))}`}</button></div></div>`;
}
/** The board in the great hall. Trading is free, and so is being wrong. */
export function exchangeSheet(s: State, d: Draft): string {
  const piece = pieceOf(s), price = piece ? stakePrice(s, piece) : 0, waited = s.memories['stake'] === s.month;
  const chair = s.stake >= CONTROL ? '"Would you like the good pen?"' : s.stake >= SEAT ? '"You are in my father\'s chair."' : s.stake > 0 ? '"How... enterprising."' : '"It isn\'t for sale. Well. *Technically.*"';
  const holdings = !isOpen(s, 'takeover') ? '' : part('Worthington Holdings', `${quote('sterling', chair, s.stake >= CONTROL ? 'It is yours. He asked to keep the desk.' : `At ${SEAT}% you vote on your own rent. At ${CONTROL}% you own it.`)}<div class="stake"><i style="width:${(s.stake / CONTROL) * 100}%"></i><b style="left:${(SEAT / CONTROL) * 100}%"></b><span>${s.stake}% yours</span></div>${piece ? `<button class="go" data-do="buystake" ${waited || s.cash < price ? 'disabled' : ''}>${waited ? 'Next piece next month' : s.cash < price ? `${piece}% costs ${money(price)}` : `Buy ${piece}% for ${money(price)}`}</button>` : s.stake < CONTROL ? '<p class="note">Nobody is selling any more of it yet. Reach your next goal, and they will come to you.</p>' : ''}`, `${s.stake}%`, 'stake');
  return object('exchange', `<div class="boardroom lid"><h2>The exchange</h2>${tools()}</div>`, `${help('exchange', d)}<div class="stats n2"><div><small>Cash</small><span class="num">${money(s.cash)}</span></div><div><small>Made from selling</small><span class="num ${s.gains ? 'up' : ''}">${money(s.gains)}</span></div></div>${holdings}${part('On the board', `<div class="stocks">${STOCK_IDS.map((id) => ticket(s, id)).join('')}</div>`, s.market.mood === 'calm' ? 'A calm month' : s.market.mood === 'boom' ? 'Everybody is a genius' : 'Everybody is frightened', 'board')}`, '', 'up');
}

/** Three thoughts in the shower. You can only write one of them down before the paper gets wet. */
export function ideaView(s: State, x: IdeaScene): string {
  return `<div class="shower" data-key="ideas" data-leave="iris"><div class="col"><span class="rank">Big idea ${s.ideas.length + 1}</span><h2>You had a thought in the shower</h2><p>Keep one. It changes your business for good.</p><div class="thoughts">${x.offers.map((id) => { const o = IDEAS[id]; return `<button class="thought" data-do="idea:${id}"><span class="art">${pic(o.pic)}</span><span><strong>${o.name}</strong><small>${rich(o.effect)}</small><em>${o.blurb}</em></span></button>`; }).join('')}</div></div></div>`;
}
export const ideasPart = (s: State): string => (isOpen(s, 'ideas') ? part('Your big ideas', s.ideas.length ? `<div class="opts">${s.ideas.map((id) => `<div class="opt still pictured">${pic(IDEAS[id].pic)}<p><b>${IDEAS[id].name}</b><small>${rich(IDEAS[id].effect)}</small></p></div>`).join('')}</div>` : '<p class="note">None yet. One comes every third level, usually in the shower.</p>', `${s.ideas.length} so far`) : '');
