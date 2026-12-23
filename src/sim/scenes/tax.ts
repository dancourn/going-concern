import { modsOf } from '../mods';
import { remember } from '../wire';
import { addLoan, paymentFor, post } from '../books';
import { calendarMonth } from '../market';
import { chance, pick, random, sample } from '../rng';
import type { Receipt, State, TaxScene } from '../types';

export const TAX_RATE = 0.2;
/** Smaller profits than this aren't worth a visit. */
const WORTH_A_VISIT = 1000;
const APRIL = 3;

const PILE: Record<Receipt['kind'], string[]> = {
  work: ['Napkins. Four thousand of them', 'New tongs', 'One umbrella, large, striped', 'Mustard, by the bucket', 'Work boots with grip', 'Health inspection fee', 'A sign that says "Open"', 'Fire extinguisher, refilled'],
  grey: ['Phone bill. You also call your mother', 'A radio. For the cart. And for you', 'Lunch with Sal. You discussed sausages. Mostly', 'A van rental. The cart, then your sofa', 'A taxi home after closing late', 'A laptop. For accounts. And movies'],
  home: ['A hot tub. The note says "morale"', 'Birthday cake, for you, from you', 'Two movie tickets', 'A goldfish named Invoice', 'A tattoo of a hot dog', 'A weekend at the lake'],
};

export const taxDue = (s: State): boolean =>
  s.taxable >= WORTH_A_VISIT && (s.memories['tax'] === undefined || calendarMonth(s.month) === APRIL);

export function startTax(s: State): TaxScene {
  const size = (): number => Math.max(20, Math.round((s.taxable * (0.03 + random(s) * 0.05)) / 10) * 10);
  const kinds: Receipt['kind'][] = ['work', 'work', 'work', 'grey', 'grey', 'home'];
  const taken = { work: sample(s, PILE.work, 3), grey: sample(s, PILE.grey, 2), home: [pick(s, PILE.home)] };
  const pile = sample(s, kinds, kinds.length).map((kind) => ({ kind, what: taken[kind].pop()!, amount: size() }));
  return { kind: 'tax', profit: s.taxable, pile, claims: [], result: null };
}

const claimed = (t: TaxScene): number => t.claims.reduce<number>((a, part, i) => a + t.pile[i]!.amount * part, 0);
/** What you'd owe if everything claimed so far is accepted. */
export const billSoFar = (t: TaxScene): number => Math.round(Math.max(0, t.profit - claimed(t)) * TAX_RATE);

/** The most of a receipt that is honestly the business's. */
export const FAIR: Record<Receipt['kind'], number> = { work: 1, grey: 0.5, home: 0 };
const CAUGHT: Record<Receipt['kind'], number> = { work: 0, grey: 0.55, home: 0.8 };

export function claim(s: State, part: 0 | 0.5 | 1): void {
  const t = s.scene;
  if (t?.kind !== 'tax' || t.result) throw new Error('No receipt to claim');
  t.claims.push(part);
  if (t.claims.length === t.pile.length) settle(s, t);
}

function settle(s: State, t: TaxScene): void {
  let allowed = 0, fine = 0, missed = 0;
  const notes: string[] = [];
  t.pile.forEach((r, i) => {
    const part = t.claims[i]!, fair = FAIR[r.kind];
    if (part > fair && chance(s, CAUGHT[r.kind])) {
      allowed += r.amount * fair;
      fine += (part - fair) * r.amount * TAX_RATE * 1.5;
      notes.push(r.what);
      return;
    }
    allowed += r.amount * part;
    if (part < fair) missed += (fair - part) * r.amount * TAX_RATE;
  });
  const rate = TAX_RATE * modsOf(s).tax, bill = Math.round(Math.max(0, t.profit - allowed) * rate), total = bill + Math.round(fine), short = total - Math.max(0, s.cash - 500);
  t.result = { bill, fine: Math.round(fine), saved: Math.round(t.profit * rate) - bill, missed: Math.round(missed), questioned: notes, plan: Math.max(0, short) };
  if (short > 0) addLoan(s, { id: `tax-${s.month}`, label: 'Tax payment plan', balance: short, rate: 0.08, payment: paymentFor(short, 0.08, 18) }, "You didn't have enough set aside, so the city lent you the difference. Tax on last year's profit is due from this year's cash.");
  post(s, { label: 'Income tax', cash: -bill, profit: -bill, group: 'tax', why: `A fifth of the profit you made since the last visit, after the costs you claimed. A claim lowers the profit that gets taxed, so $100 of receipts saves $20.` });
  if (t.result.fine > 0) post(s, { label: 'Tax penalty', cash: -t.result.fine, profit: -t.result.fine, group: 'tax', why: 'For claiming things that were not for the business. You pay the tax you dodged, and half again.' });
  s.taxable = 0;
  remember(s, 'tax');
  if (fine > 0) { s.traits.gambler += 1; remember(s, 'tax-fine', notes[0]); } else s.traits.builder += 1;
}
