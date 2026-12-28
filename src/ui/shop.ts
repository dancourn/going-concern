import { GEAR } from '../content/gear';
import { CITIES } from '../content/cities';
import { TASTES, DISHES } from '../content/dishes';
import { isOpen, type Unlock } from '../content/levels';
import { MANAGERS, SITES } from '../content/sites';
import { SUPPLIERS, supplierOf } from '../content/suppliers';
import { ADVERTS, SEVERANCE, isHired, kitchenCost, looksCost, movesOf, resale, shopAt } from '../sim/actions';
import { bound } from '../sim/lease';
import { WAGE, breakEven, crewCapacity, unitCost } from '../sim/market';
import { knows, tasteOf } from '../sim/menu';
import { modsOf } from '../sim/mods';
import { canRush } from '../sim/scenes/rush';
import type { ManagerId, Shop, SiteId, State, SupplierId } from '../sim/types';
import { menuPart, spellStrip, weather } from './empire';
import { money, rich, tone } from './format';
import { ICON } from './icons';
import { pic } from './pictures';
import { best } from './rush';
import { Offers, awning, card, face, help, leaseSheet, object, part, quote, row, shutSheet, stat, year, type Draft } from './views';

export type Tab = 'counter' | 'menu' | 'crew' | 'grow';
/** What you can do at a shop, sorted by what it is about. A page shows up once something on it has opened. */
const TABS: { id: Tab; name: string; opens: Unlock[] }[] = [
  { id: 'counter', name: 'Counter', opens: [] },
  { id: 'menu', name: 'Menu', opens: ['menu', 'suppliers'] },
  { id: 'crew', name: 'Crew', opens: ['crew', 'managers'] },
  { id: 'grow', name: 'Grow', opens: ['upgrades', 'ads'] },
];
const tabsOf = (s: State) => TABS.filter((t) => !t.opens.length || t.opens.some((u) => isOpen(s, u)));

export function siteSheet(s: State, site: SiteId, d: Draft): string {
  if (!s.shops.some((x) => x.site === site)) return leaseSheet(s, site, d);
  const shop = shopAt(s, site);
  if (shop.shut !== null) return shutSheet(s, site, shop.shut, d);
  const offers = new Offers(s, d), tabs = tabsOf(s), art: Record<Tab, string> = { counter: 'cash', menu: shop.dish, crew: 'hire', grow: 'sign' };
  const page = { counter, menu, crew, grow }[d.tab](s, shop, offers, d);
  const bar = tabs.length > 1 ? `<nav class="tabs" style="--n:${tabs.length};--at:${tabs.findIndex((t) => t.id === d.tab)}">${tabs.map((t) => `<button data-do="tab:${t.id}" class="${t.id === d.tab ? 'on' : ''}" ${t.id === d.tab ? 'aria-current="page"' : ''}>${pic(art[t.id])}<span>${t.name}</span></button>`).join('')}</nav>` : '';
  const moves = isOpen(s, 'crew') ? `<small class="${s.moves ? '' : 'none'}"><span class="lamps">${Array.from({ length: movesOf(s) }, (_, i) => `<i class="${i < s.moves ? 'on' : ''}"></i>`).join('')}</span>${s.moves ? `${s.moves} ${s.moves === 1 ? 'move' : 'moves'}` : 'No moves left'}</small>` : '';
  return object(`shop mine at-${site} ${bar ? 'tabbed' : ''}`, awning(SITES[site].name, '', moves) + bar, `<div class="pane" data-key="${d.tab}">${help('shop', d)}${page}</div>`, offers.foot);
}

/** The price, how last month went, and everything about the place itself. */
function counter(s: State, shop: Shop, offers: Offers): string {
  const { site } = shop, cost = unitCost(s, shop), keep = shop.price - cost, m = shop.last, even = breakEven(s, shop), managed = shop.manager ? MANAGERS[shop.manager] : null, def = SITES[site];
  const dial = managed
    ? quote(managed.id, `${managed.name} runs this place`, `Sets the price ($${shop.price.toFixed(2)}) and the crew (${shop.staff}) each month, without using your moves.`)
    : `<div class="dial"><div class="price"><button class="round big" data-do="price:-0.25" aria-label="Lower price">${ICON.minus}</button><p class="ticket"><span class="num big">$${shop.price.toFixed(2)}</span><small>${DISHES[shop.dish].name}, each</small></p><button class="round big" data-do="price:0.25" aria-label="Raise price">${ICON.plus}</button></div>
<div class="split"><div><b class="down">$${cost.toFixed(2)} food</b><b class="up">${keep > 0 ? `$${keep.toFixed(2)} yours` : 'Nothing yours'}</b></div><i><span class="cost" style="flex-grow:${Math.min(cost, shop.price)}"></span><span class="keep" style="flex-grow:${Math.max(0, keep)}"></span></i></div>
<p>${even === null ? "Every sale loses money at this price. Selling more won't help." : `The first <b>${even.toLocaleString()}</b> sales pay the rent${shop.staff ? ' and wages' : ''}. You can make <b>${crewCapacity(s, shop).toLocaleString()}</b> a month.`}</p></div>`;
  const last = m
    ? `${stat('Sold', m.sold.toLocaleString())}${stat('Left hungry', m.turnedAway.toLocaleString(), m.turnedAway > m.sold * 0.15 ? 'down' : '')}${stat('Profit', money(m.profit), tone(m.profit))}`
    : `${stat('You can serve', crewCapacity(s, shop).toLocaleString())}${stat('Reputation', `${Math.round(shop.reputation)}`)}${stat('Rent', money(shop.rent))}`;
  const rush = isOpen(s, 'rush') && s.ownerAt === site ? `<div class="opts">${row({ act: 'play:rush', pic: pic('rush'), title: 'Work the lunch rush', note: s.memories['rush'] === s.month ? 'You did this month\'s. Your feet remember.' : best(s), price: '1 move', off: !canRush(s) })}</div>` : '';
  const quit = site === CITIES[s.city].first ? '' : part('Give up the lease', `<div class="opts">${row(offers.add({ act: 'closeshop', pic: pic('lock'), title: `Close ${def.name}`, note: 'Sell the equipment for half its value', price: `+${money(resale(shop))}` }, 'You stop paying rent here. The shop and its reputation are gone.'))}</div>`);
  return `${spellStrip(s, site)}${dial}${part(m ? 'Last month' : 'This shop', `<div class="lastmonth">${last}</div>`, m ? `Reputation ${Math.round(shop.reputation)}` : '')}${rush}${year(s, site, offers)}${quit}`;
}

/** What is on the counter now, who brings it, and what could be there instead. */
function menu(s: State, shop: Shop, offers: Offers, d: Draft): string {
  const { site, dish } = shop, x = DISHES[dish], known = knows(s, site, dish), taste = tasteOf(s, site, dish);
  const now = isOpen(s, 'menu') ? `<div class="serving" data-key="now-${dish}"><span>${pic(dish)}</span><div><h3>${x.name}</h3><p>${x.blurb}</p><p class="facts"><b class="${known ? taste : ''}">${known ? TASTES[taste].name : 'Nobody has said yet'}</b><b>${weather(dish, s)}</b></p></div></div>` : '';
  return `${now}${deliveries(s, shop, offers, d)}${menuPart(s, site, offers)}`;
}
/** Every food has its own three companies, and each one pulls up in a van. */
function deliveries(s: State, shop: Shop, offers: Offers, d: Draft): string {
  if (!isOpen(s, 'suppliers')) return '';
  const now = supplierOf(shop), each = (supplier: SupplierId): string => `$${unitCost(s, { ...shop, supplier }).toFixed(2)}`, stuck = bound(s, shop.site, 'sausages');
  const vans = (Object.keys(SUPPLIERS[shop.dish]) as SupplierId[]).filter((id) => !stuck || id === shop.supplier).map((id) => {
    const x = SUPPLIERS[shop.dish][id], mine = id === shop.supplier, o = { act: `supplier:${id}`, title: x.name, note: x.blurb, price: each(id) };
    const c = mine ? { ...o, act: 'unpick', on: !d.pick?.startsWith('supplier:') } : offers.add(o, `${each(id)} each, was ${each(shop.supplier)}. Quality ${x.quality}, was ${now.quality}.`);
    return `<button class="van ${id} ${c.on ? 'on' : ''}" data-key="${shop.dish}-${id}" data-do="${c.act}"><span class="ride">${pic(`van-${id}`)}${pic(shop.dish, 'cargo')}</span><span class="says"><strong>${x.name}</strong><small>${x.blurb}</small><span class="grade" aria-label="Quality ${x.quality}"><i><b style="width:${x.quality}%"></b></i>${mine ? 'Yours now' : `Quality ${x.quality}`}</span></span><b class="tag">${c.price}</b></button>`;
  }).join('');
  return part('Who delivers', `<div class="vans">${vans}</div>${stuck ? '<p class="note">Your lease says you buy from them, for good. You signed it.</p>' : ''}`, DISHES[shop.dish].name, 'suppliers');
}

/** Everybody who works here, and whoever is in charge of them. */
function crew(s: State, shop: Shop, offers: Offers): string {
  const { site } = shop, here = s.ownerAt === site, managed = shop.manager ? MANAGERS[shop.manager] : null, wage = WAGE * modsOf(s, site).wages, serve = (staff: number): string => crewCapacity(s, { ...shop, staff }).toLocaleString();
  const hats = `<div class="hats"><span>${here ? pic(s.outfit, 'face') : ''}${Array.from({ length: Math.min(shop.staff, 7) }, () => pic('hire')).join('')}${shop.staff > 7 ? `<b>+${shop.staff - 7}</b>` : ''}${!here && !shop.staff ? '<em>Nobody yet</em>' : ''}</span><p>Together you can serve <b>${crewCapacity(s, shop).toLocaleString()}</b> a month.${here || managed ? '' : ' With nobody in charge, a crew works at 75%.'}</p></div>`;
  const hiring = managed ? hats : `${hats}<div class="cards">${card(offers.add({ act: 'hire', pic: pic('hire'), title: 'Hire', note: 'One more pair of hands', price: `${money(wage)}/mo` }, `You can serve ${serve(shop.staff)} a month now, and ${serve(shop.staff + 1)} with one more.`))}${card(offers.add({ act: 'letgo', pic: pic('letgo'), title: 'Let go', note: 'Severance, paid now', price: money(SEVERANCE), off: shop.staff < 1 || s.cash < SEVERANCE }, `Saves ${money(wage)} a month. You could serve ${serve(Math.max(0, shop.staff - 1))}, down from ${serve(shop.staff)}.`))}</div>${here ? '' : `<div class="opts">${row(offers.add({ act: 'workhere', pic: pic('you'), title: 'Work here yourself', note: 'You leave your current shop' }))}</div>`}`;
  const free = (Object.keys(MANAGERS) as ManagerId[]).filter((id) => MANAGERS[id].city === s.city && !isHired(s, id));
  const boss = managed
    ? `${quote(managed.id, managed.name, managed.effect)}<div class="opts">${row(offers.add({ act: 'dismiss', pic: pic('letgo'), title: 'Part ways', note: 'Half a month of salary', price: money(managed.salary / 2), off: s.cash < managed.salary / 2 }, 'You run this shop yourself again, or hire someone else.'))}</div>`
    : `<p class="note">${free.length ? 'Runs the shop for you, and keeps earning while the game is closed.' : `Every manager in ${CITIES[s.city].name} already works for you. You can run this one yourself.`}</p><div class="cards">${free.map((id) => { const x = MANAGERS[id]; return card(offers.add({ act: `manager:${id}`, pic: face(id), title: x.name, note: x.effect, price: `${money(x.salary * modsOf(s, site).pay)}/mo` })); }).join('')}</div>`;
  return `${isOpen(s, 'crew') ? part('Crew', hiring, `${shop.staff} hired`, 'crew') : ''}${isOpen(s, 'managers') ? part(managed ? 'In charge' : 'Hire a manager', boss, '', 'managers') : ''}`;
}

/** What you pay for once and keep, and what you pay for and watch fade. */
function grow(s: State, shop: Shop, offers: Offers): string {
  const buy = (act: string, art: string, title: string, note: string, price: number): string => card(offers.add({ act, pic: pic(art), title, note, price: money(price), off: s.cash < price })), extra = Math.round((shop.buzz - 1) * 100), gear = GEAR[shop.dish];
  const lasts = isOpen(s, 'upgrades') ? part('Upgrades', `<div class="cards">${buy('upgrade:kitchen', gear.pic, `${gear.name}, level ${shop.kitchen + 1}`, gear.faster, kitchenCost(shop))}${buy('upgrade:looks', 'sign', `Sign, level ${shop.looks + 1}`, `${Math.round(10 / (1 + 0.1 * shop.looks))}% more passers-by`, looksCost(shop))}</div>`, 'Yours for good', 'upgrades') : '';
  const fades = isOpen(s, 'ads') ? part('Advertising', `<div class="cards">${buy('advert:flyers', 'flyers', ADVERTS.flyers.name, 'A small crowd', ADVERTS.flyers.cost)}${buy('advert:billboard', 'billboard', ADVERTS.billboard.name, 'A big crowd', ADVERTS.billboard.cost)}</div><p class="note">${rich('Loses almost **half its pull** every month.')}</p>`, extra > 0 ? `+${extra}% crowd right now` : 'Fades', 'ads') : '';
  return lasts + fades;
}
/** The parts of the menu the game can point at, and the page each one is on. */
export const PAGE = { crew: 'crew', managers: 'crew', menu: 'menu', suppliers: 'menu', upgrades: 'grow', ads: 'grow', year: 'counter' } as const satisfies Record<string, Tab>;
