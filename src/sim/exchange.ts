import { STOCKS, STOCK_IDS } from '../content/stocks';
import { CONTROL, SEAT } from './mods';
import { isOpen } from '../content/levels';
import type { StockId, State } from './types';
import { requireCash, requireOpen } from './actions';
import { netWorth, post } from './books';
import { clamp } from './market';
import { random } from './rng';
import { deed } from './standing';
import { remember } from './wire';

const KEEP = 24;
/** Good news lifts everything a little and bad news drops it a lot. Prices that ran far from where they belong drift back. */
export function turnStocks(s: State): void {
  if (!isOpen(s, 'exchange')) return;
  const mood = s.market.mood === 'boom' ? 0.05 : s.market.mood === 'crash' ? -0.09 : 0;
  for (const id of STOCK_IDS) {
    const x = STOCKS[id], q = s.stocks[id], pull = Math.log(q.fair / q.price) * 0.1, luck = (random(s) + random(s) + random(s) - 1.5) * 1.15 * x.swing;
    q.fair *= 1 + x.drift * 0.6;
    q.price = Math.max(2, Math.round(q.price * Math.exp(pull + luck + mood * (x.swing / 0.09)) * 100) / 100);
    q.past = [...q.past, q.price].slice(-KEEP);
  }
}
/** The most he'll put into one company for you. */
const MOST = 150000;
/** The broker won't let you put everything in one place. He has met your uncle. */
export const roomFor = (s: State, id: StockId): number => Math.max(0, Math.round(clamp(netWorth(s) * 0.12, 5000, MOST) - s.stocks[id].paid));
export const valueOf = (s: State, id: StockId): number => Math.floor(s.stocks[id].shares * s.stocks[id].price);
/** Shares you can buy for about this much. */
export const lot = (s: State, id: StockId): number => Math.floor(Math.min(roomFor(s, id), s.cash * 0.5) / s.stocks[id].price);
const book = (s: State, id: StockId): void => {
  const q = s.stocks[id], had = s.holdings.filter((h) => h.id !== `stock-${id}`);
  s.holdings = q.shares > 0 ? [...had, { id: `stock-${id}`, label: `${STOCKS[id].name} shares`, book: q.paid }] : had;
};

export function buyShares(s: State, id: StockId): void {
  requireOpen(s, 'exchange');
  if (s.phase !== 'plan') throw new Error(`Can't trade during "${s.phase}"`);
  const n = lot(s, id), q = s.stocks[id], cost = Math.ceil(n * q.price);
  if (n < 1) throw new Error(`No room for more ${id}`);
  requireCash(s, cost);
  q.shares += n; q.paid += cost; book(s, id); deed(s, 'shares', 'gambler');
  post(s, { label: `Bought ${STOCKS[id].name}`, cash: -cost, group: 'investing', why: `${n.toLocaleString()} shares at $${q.price.toFixed(2)}. They count at what you paid until you sell them.` });
}
export function sellShares(s: State, id: StockId): void {
  if (s.phase !== 'plan') throw new Error(`Can't trade during "${s.phase}"`);
  const q = s.stocks[id];
  if (q.shares < 1) throw new Error(`You own no ${id}`);
  const got = valueOf(s, id), gain = got - q.paid;
  q.shares = 0; q.paid = 0; book(s, id);
  s.gains = Math.max(0, s.gains + gain);
  post(s, { label: `Sold ${STOCKS[id].name}`, cash: got, profit: gain, group: 'investing', why: gain >= 0 ? 'Only now is it a profit. Until you sell, it is a nice number on a screen.' : 'Only now is it a loss. Until you sold, it was "a long-term position".' });
  remember(s, gain >= 0 ? 'sold-high' : 'sold-low', STOCKS[id].name.toUpperCase());
}
/** What the companies you own a piece of send you. */
export function payDividends(s: State): void {
  const paid = STOCK_IDS.reduce((a, id) => a + Math.round(valueOf(s, id) * STOCKS[id].pays), 0);
  if (paid > 0) post(s, { label: 'Dividends', cash: paid, profit: paid, group: 'land', flow: 'land', why: 'Companies that make money share it with whoever owns them. This month a small part of that is you.' });
}

/** Sterling's company, one percent at a time. Every piece you buy makes the next one dearer. */
export const FIVE = 5;
const percent = (at: number): number => 160000 * 1.02 ** at;
export const stakePrice = (s: State, more = FIVE): number => Math.round(Array.from({ length: more }, (_, i) => percent(s.stake + i)).reduce((a, b) => a + b, 0) * (s.market.mood === 'crash' ? 0.8 : s.market.mood === 'boom' ? 1.2 : 1));
/** How much of it anybody will sell to you, so far. Cousins first, then the board, then Sterling. */
const forSale = (s: State): number => (isOpen(s, 'board') ? CONTROL : isOpen(s, 'legend') ? SEAT : 10);
/** The next piece on offer. The last one is only what you need. */
export const pieceOf = (s: State): number => clamp(forSale(s) - s.stake, 0, FIVE);
export function buyStake(s: State): void {
  requireOpen(s, 'takeover');
  if (s.phase !== 'plan') throw new Error(`Can't trade during "${s.phase}"`);
  if (s.memories['stake'] === s.month) throw new Error('Only one piece a month comes up for sale');
  const more = pieceOf(s), cost = stakePrice(s, more);
  if (more === 0) throw new Error('Nobody is selling');
  requireCash(s, cost);
  s.stake += more;
  const held = s.holdings.find((h) => h.id === 'worthington');
  if (held) held.book += cost; else s.holdings.push({ id: 'worthington', label: 'Worthington Holdings', book: cost });
  post(s, { label: `Worthington Holdings, ${more}%`, cash: -cost, group: 'investing', why: 'Morty signed their paper once. Now they are signing yours.' });
  remember(s, 'stake'); deed(s, 'stake', 'shark'); if (s.stake >= CONTROL) remember(s, 'took-over');
}
