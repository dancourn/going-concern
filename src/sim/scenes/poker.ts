import { deed } from '../standing';
import { remember } from '../wire';
import { CAST } from '../../content/cast';
import type { Card, Mogul, PokerScene, State } from '../types';
import { earn, post } from '../books';
import { rentOf } from '../market';
import { chance, pick, sample } from '../rng';

export const HANDS = 5;
export const CHIPS = 12;
const ANTES = [1, 1, 2, 2, 3];

/** How each mogul plays, and what gives them away. A tell is only right most of the time. Beat one and they repay you with a favour: that is why you're at the table. */
export const MOGULS: Record<Mogul, { bluffs: number; calls: number; honest: number; strong: string; weak: string; still: string; hello: string; favour: string; repay: (s: State) => void }> = {
  chip: { bluffs: 0.5, calls: 0.5, honest: 0.9, strong: 'Chip goes *quiet*. He forgets to smile.', weak: 'Chip laughs too loudly and straightens his cuffs.', still: 'Chip checks his reflection in a spoon.', hello: '"House rules: I\'m usually the house."', favour: 'He\'ll put his prices **up 25 cents** and leave you some customers.', repay: (s) => { s.rival.price += 0.25; } },
  lorraine: { bluffs: 0.2, calls: 0.6, honest: 0.85, strong: 'Lorraine stacks her chips into a neat little building.', weak: 'Lorraine offers you a mint. She *never* offers.', still: 'Lorraine is reading something under the table. Possibly your lease.', hello: '"Sit, sweetheart. The chair is included. For now."', favour: 'She\'ll knock **a tenth off** this month\'s rent, at every shop.', repay: (s) => earn(s, "Lorraine's favor", Math.round(s.shops.reduce((a, x) => a + rentOf(s, x), 0) * 0.1), 'You beat your landlord at cards. She took a tenth off the rent, and kept the mint.') },
  zane: { bluffs: 0.42, calls: 0.36, honest: 0.9, strong: 'Zane puts his phone *down*.', weak: 'Zane says the word "conviction" twice.', still: 'Zane is explaining chairs to the chair.', hello: '"I don\'t play cards, I play *probability*. Which one is the ace?"', favour: 'He\'ll post about you, and **more people** will come by this month.', repay: (s) => { for (const x of s.shops) x.buzz = Math.min(2.2, x.buzz + 0.2); } },
  delphine: { bluffs: 0.34, calls: 0.48, honest: 0.72, strong: 'Delphine leans back. One eyebrow does something.', weak: 'Delphine holds your gaze a beat too long.', still: 'Delphine waits. She is extremely good at it.', hello: '"I\'ve read your accounts. Let\'s see if I can read you."', favour: 'She\'ll put in a word at the bank. Your **credit score** goes up 5.', repay: (s) => { s.credit = Math.min(100, s.credit + 5); } },
};

export const canPlayPoker = (s: State): boolean => s.city === 'lowside' && s.memories['poker'] !== s.month && s.cash >= SMALLEST;
const SMALLEST = 600;
/** Buy-ins, as whole dollars a chip. The table has a limit, so a fortune can't be made here. */
export const stakes = (s: State): { name: string; chip: number }[] =>
  [['Careful', 0.04], ['Serious', 0.12], ['Reckless', 0.35]].map(([name, part]) => ({ name: name as string, chip: Math.max(5, Math.round((Math.min(s.cash, 60000) * (part as number)) / CHIPS / 5) * 5) }));

export function startPoker(s: State): PokerScene {
  remember(s, 'poker'); deed(s, 'poker', 'gambler');
  return { kind: 'poker', who: pick(s, (Object.keys(MOGULS) as Mogul[]).filter((x) => x !== 'chip' || s.rival.reach.corner > 0)), chip: 0, you: CHIPS, them: CHIPS, hand: 0, step: 'stake', yours: [], theirs: [], pot: 0, call: 0, tell: '', said: '', won: null };
}

const table = (s: State): PokerScene => { if (s.scene?.kind !== 'poker') throw new Error('Not at the poker table'); return s.scene; };
const DECK: Card[] = Array.from({ length: 52 }, (_, i) => ({ rank: (i % 13) + 2, suit: Math.floor(i / 13) }));

/** A pair beats anything without one. Otherwise the highest card wins, then the other card. */
function score(cards: Card[]): number {
  const [a, b] = cards.map((c) => c.rank).sort((x, y) => y - x) as [number, number];
  return a === b ? 1000 + a : a * 15 + b;
}
/** The share of all possible hands that these cards beat. A tie counts as half. */
export function strength(cards: Card[]): number {
  const rest = DECK.filter((d) => !cards.some((c) => c.rank === d.rank && c.suit === d.suit)), mine = score(cards);
  let beats = 0, n = 0;
  for (let i = 0; i < rest.length; i++) for (let j = i + 1; j < rest.length; j++) { const other = score([rest[i]!, rest[j]!]); beats += other < mine ? 1 : other === mine ? 0.5 : 0; n++; }
  return beats / n;
}
/** How often a call has to win to pay for itself. */
export const oddsNeeded = (p: PokerScene): number => p.call / (p.pot + p.call);
const canBet = (p: PokerScene): number => Math.min(ANTES[p.hand - 1]! * 2, p.you, p.them);
/** What a bet from you would cost right now. */
export const betSize = (p: PokerScene): number => (p.call > 0 ? p.call + Math.min(ANTES[p.hand - 1]! * 2, p.you - p.call, p.them) : canBet(p));

export function sitDown(s: State, chip: number): void {
  const p = table(s);
  if (p.step !== 'stake') throw new Error('Already playing');
  if (chip * CHIPS > s.cash) throw new Error("Can't cover that buy-in");
  p.chip = chip;
  deal(s);
}

export function deal(s: State): void {
  const p = table(s), them = MOGULS[p.who];
  if (p.step !== 'stake' && p.step !== 'shown') throw new Error('The hand is still going');
  p.hand += 1;
  const ante = Math.min(ANTES[p.hand - 1]!, p.you, p.them), cards = sample(s, DECK, 4);
  Object.assign(p, { yours: cards.slice(0, 2), theirs: cards.slice(2), pot: ante * 2, you: p.you - ante, them: p.them - ante, call: 0, won: null, step: 'act', said: '' });
  const good = strength(p.theirs) > 0.6, bluff = !good && chance(s, them.bluffs), bet = canBet(p);
  if ((good || bluff) && bet > 0) {
    p.them -= bet; p.pot += bet; p.call = bet;
    p.tell = good === chance(s, them.honest) ? them.strong : them.weak;
    return;
  }
  p.tell = them.still;
}

export function fold(s: State): void {
  const p = table(s);
  if (p.step !== 'act') throw new Error('Nothing to fold');
  remember(s, 'folded');
  finish(s, 'them', 'You fold. The chips already in the middle were gone either way.');
}
/** Matches their bet, or simply turns the cards over if there isn't one. */
export function see(s: State): void {
  const p = table(s);
  if (p.step !== 'act') throw new Error('Nothing to call');
  p.you -= p.call; p.pot += p.call; p.call = 0;
  showdown(s);
}
export function raise(s: State): void {
  const p = table(s), cost = betSize(p), extra = cost - p.call;
  if (p.step !== 'act' || extra < 1) throw new Error("Can't raise");
  p.you -= cost; p.pot += cost; p.call = 0;
  const w = strength(p.theirs);
  if (w < MOGULS[p.who].calls && !chance(s, 0.1)) { if (strength(p.yours) < 0.5) remember(s, 'bluffed'); finish(s, 'you', 'They fold. You never have to say what you had.'); return; }
  p.them -= extra; p.pot += extra;
  showdown(s);
}

function showdown(s: State): void {
  const p = table(s), a = score(p.yours), b = score(p.theirs);
  finish(s, a > b ? 'you' : a < b ? 'them' : 'split', a === b ? 'Dead even. You split the pot.' : a > b ? 'Your cards are better.' : 'Their cards are better.');
}

function finish(s: State, won: NonNullable<PokerScene['won']>, said: string): void {
  const p = table(s);
  if (won === 'split') { p.you += p.pot / 2; p.them += p.pot / 2; } else p[won] += p.pot;
  Object.assign(p, { won, said, pot: 0, call: 0, step: p.hand === HANDS || p.you < 1 || p.them < 1 ? 'over' : 'shown' });
  if (p.step === 'over') cashOut(s, p);
}

export const winnings = (p: PokerScene): number => Math.round((p.you - CHIPS) * p.chip);
function cashOut(s: State, p: PokerScene): void {
  const net = winnings(p);
  s.traits.gambler += 1;
  if (net > 0) { remember(s, 'poker-win', CAST[p.who].name.toUpperCase()); MOGULS[p.who].repay(s); }
  if (net !== 0) post(s, { label: net > 0 ? 'Won at poker' : 'Lost at poker', cash: net, profit: net, group: 'other', why: net > 0 ? 'Money that came from someone else at the table. Fun, but not a business: nobody bought a hot dog.' : 'The most you could lose was what you sat down with. That limit was the best decision of the night.' });
}
