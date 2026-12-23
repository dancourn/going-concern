import { remember } from '../wire';
import type { PitchScene, State } from '../types';
import { INVESTORS, MOST_SOLD, hasPartner, sellShare, soldShare, valuation, type Investor } from '../partners';
import { chance } from '../rng';

const SHARKS: Investor[] = ['delphine', 'lorraine', 'zane'];
const MONTHS_BETWEEN = 12;
interface Answer { say: string; mood: Partial<Record<Investor, number>>; /** Chance of being caught out, which costs you with everyone. */ risk?: number }

/** Each shark asks one question. Everyone listens to every answer. */
export const QUESTIONS: Record<Investor, { ask: (s: State) => string; answers: Answer[] }> = {
  delphine: { ask: () => '"What did you *actually* make last month?"', answers: [
    { say: 'Give the exact number', mood: { delphine: 0.15, lorraine: 0.08 } },
    { say: 'Double it, confidently', mood: { delphine: 0.3, lorraine: 0.25, zane: 0.2 }, risk: 0.55 },
    { say: '"We\'re pre-profit. Spiritually"', mood: { delphine: -0.3, lorraine: -0.15, zane: 0.2 }, risk: 0.5 }] },
  lorraine: { ask: () => '"And what would you *do* with my money, sweetheart?"', answers: [
    { say: 'Open the next shop. Here\'s the address', mood: { lorraine: 0.2, delphine: 0.1 } },
    { say: 'Pay off old debts', mood: { lorraine: -0.12, delphine: -0.05 } },
    { say: 'Frankly? Panic less', mood: { lorraine: 0.05, delphine: -0.15, zane: 0.05 } }] },
  zane: { ask: () => '"Forget the numbers. Where is this in *ten years?*"', answers: [
    { say: 'Selling hot dogs. More of them', mood: { zane: -0.1, delphine: 0.12, lorraine: 0.1 } },
    { say: 'Hot dogs, but in space', mood: { zane: 0.35, delphine: -0.1 } },
    { say: 'It isn\'t a cart. It\'s a *platform*', mood: { zane: 0.25, lorraine: -0.1, delphine: -0.15 } }] },
};

export const canPitch = (s: State): boolean => (s.memories['pitch'] === undefined || s.month - s.memories['pitch'] >= MONTHS_BETWEEN) && soldShare(s) + 0.05 <= MOST_SOLD && SHARKS.some((x) => !hasPartner(s, x));
/** The most you could still offer. */
export const mostOffered = (s: State): number => Math.floor((MOST_SOLD - soldShare(s)) * 20 + 1e-9) * 5;

export function startPitch(s: State): PitchScene {
  const worth = valuation(s);
  remember(s, 'pitch');
  return { kind: 'pitch', worth, cash: tidy(worth * 0.15), share: Math.min(15, mostOffered(s)), panel: SHARKS.filter((x) => !hasPartner(s, x)), at: -1, mood: { delphine: 0, lorraine: 0, zane: 0 }, caught: false, offers: [], pushed: false, said: '', deal: null };
}

export const tidy = (n: number): number => { const step = n >= 20000 ? 1000 : n >= 4000 ? 500 : 100; return Math.max(step, Math.round(n / step) * step); };
const stage = (s: State): PitchScene => { if (s.scene?.kind !== 'pitch') throw new Error('Not in the studio'); return s.scene; };
/** What your ask says the whole company is worth. */
export const implied = (p: PitchScene): number => Math.round(p.cash / (p.share / 100));

export function setAsk(s: State, cash: number, share: number): void {
  const p = stage(s);
  if (p.at !== -1) throw new Error('The ask is already made');
  p.cash = Math.min(tidy(p.worth / 2), Math.max(tidy(p.worth * 0.03), tidy(cash)));
  p.share = Math.min(mostOffered(s), Math.max(5, share));
}
export function makeAsk(s: State): void { const p = stage(s); if (p.at !== -1) throw new Error('The ask is already made'); p.at = 0; }

export function answer(s: State, index: number): void {
  const p = stage(s), who = p.panel[p.at], a = who && QUESTIONS[who].answers[index];
  if (!a) throw new Error(`No answer ${index}`);
  if (a.risk !== undefined && chance(s, a.risk)) { p.caught = true; remember(s, 'inflated-numbers'); for (const x of SHARKS) p.mood[x] -= 0.5; }
  else for (const x of SHARKS) p.mood[x] += a.mood[x] ?? 0;
  p.at += 1;
  if (p.at === p.panel.length) p.offers = p.panel.map((x) => offer(s, p, x));
}

/** Each shark has their own idea of the price, and charm only stretches it so far. Ask for more than that and they want a bigger slice. */
function offer(s: State, p: PitchScene, who: Investor): PitchScene['offers'][number] {
  const thinks = p.worth * INVESTORS[who].taste * (1 + Math.min(0.4, p.mood[who])), share = Math.max(p.share, Math.ceil((p.cash / thinks) * 100));
  return { who, share: share / 100, out: share / 100 > MOST_SOLD - soldShare(s) || share > p.share * 2.6 };
}

/** One push back: they meet you halfway, or they walk. */
export function pushBack(s: State, who: Investor): void {
  const p = stage(s), o = p.offers.find((x) => x.who === who);
  if (!o || o.out || p.pushed) throw new Error(`Can't push ${who}`);
  p.pushed = true;
  if (chance(s, 0.6)) { o.share = Math.ceil((o.share * 100 + p.share) / 2) / 100; p.said = `**${Math.round(o.share * 100)}%.** Final offer. Don't smile at me.`; }
  else { o.out = true; p.said = "I'm out. I was in, and now I'm out."; }
}

export function shake(s: State, who: Investor): void {
  const p = stage(s), o = p.offers.find((x) => x.who === who);
  if (!o || o.out || p.deal) throw new Error(`No offer from ${who}`);
  sellShare(s, who, o.share, p.cash, 'Sold a share on The Deep End', `No interest and no repayments. The price is ${Math.round(o.share * 100)}% of everything you ever build. If you do well, that's the most expensive money there is.`);
  p.deal = who;
  remember(s, 'tv-deal');
}
