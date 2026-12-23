import { SITES } from '../../content/sites';
import { isOpen } from '../../content/levels';
import { openShop } from '../actions';
import { spend } from '../books';
import { REVIEW, TOLL } from '../lease';
import { sample } from '../rng';
import type { ClauseId, ContractScene, State, Trap } from '../types';
import { remember } from '../wire';

interface Words { title: string; small: string; struck: string }
/** What each line says, what it means, and what he says when the pen goes through it. */
export const CLAUSES: Record<ClauseId, Words & { trap: boolean }> = {
  upward: { trap: true, title: 'Rent keeps up with the market', small: `Every January the rent goes **up ${REVIEW * 100}%**. The market may also fall. The rent may not.`, struck: '"It\'s a *formality*." He watches the pen. "It was a formality."' },
  share: { trap: true, title: 'A token of partnership', small: `**${TOLL * 100}% of everything sold** at Shop Six is his, every month, good or bad. He calls that a token.`, struck: '"I thought we were friends." He says it to the shrimp.' },
  sausages: { trap: true, title: 'Quality assurance', small: 'All sausages come from an approved supplier. There is one. It is his cousin, and it is **Mystery Tubes**.', struck: '"My cousin will be crushed." A pause. "So will his sausages, eventually."' },
  always: { trap: true, title: 'Commitment to the community', small: 'Shop Six **may never close for the season**. In January the community is one man and a metal detector.', struck: '"The man with the metal detector will hear about this."' },
  guarantee: { trap: true, title: 'Personal guarantee', small: 'If the company runs out of money, he comes to **you**. The tow truck starts two blocks closer.', struck: '"Your uncle signed that one without blinking." He is not smiling now.' },
  insured: { trap: false, title: 'The tenant shall be insured', small: 'You need insurance, $110 a month. The building is made of wood, and stands in the sea.', struck: '"You want *less* insurance. On a pier." He writes something down.' },
  sign: { trap: false, title: 'Care of the old sign', small: 'You keep the old sign clean. It says **MORTY\'S**. You were going to do that anyway.', struck: '"It\'s your uncle\'s *name*." Even the waiter looks at you.' },
  quiet: { trap: false, title: 'Peace and quiet', small: 'No music after ten in the evening. The seagulls have the same clause.', struck: '"You object to *sleep*?"' },
};
export const TRAPS = (Object.keys(CLAUSES) as ClauseId[]).filter((id): id is Trap => CLAUSES[id].trap);

/** What buys you time. He can't leave while you're still eating, and it gets dearer every time you do it. */
const MENU: [what: string, price: number, he: string][] = [
  ['a lemonade', 9, '"Take your time." He looks at his watch the way other people look at a wound.'],
  ['another lemonade', 14, '"You must be *very* thirsty."'],
  ['the shrimp', 38, '"There are nineteen shrimp in that. I counted, last time."'],
  ['the lobster', 120, '"It has to be caught first." He takes his jacket off. This has never happened.'],
  ['dessert', 160, '"Of course there is dessert." The ice in his glass has melted. So has something in him.'],
];
export const nextOrder = (x: ContractScene): { what: string; price: number } => { const [what, price] = MENU[Math.min(x.orders, MENU.length - 1)]!; return { what, price }; };
export const MINUTES = 3;
export const GOODWILL = 3;
const PRICE = SITES.pier.openCost;

/** He only sits down with people who can pay, and only once a month. */
export const canMeet = (s: State): boolean => s.city === 'costa' && isOpen(s, 'pier') && !s.shops.some((x) => x.site === 'pier') && s.cash >= PRICE && s.moves > 0 && s.memories['sterling-left'] !== s.month;

export function startContract(s: State): ContractScene {
  if (!canMeet(s)) throw new Error('Sterling Worthington has nothing to talk about');
  return { kind: 'contract', clauses: sample(s, Object.keys(CLAUSES) as ClauseId[], Object.keys(CLAUSES).length).map((id) => ({ id, read: false, struck: false })), open: null, minutes: MINUTES, orders: 0, goodwill: GOODWILL, said: '"The same lease your uncle had. I only changed the *name*." He has already uncapped the pen. "I have three minutes."', result: null };
}
const table = (s: State): ContractScene => { if (s.scene?.kind !== 'contract' || s.scene.result) throw new Error('No contract on the table'); return s.scene; };
const line = (x: ContractScene, id: ClauseId) => x.clauses.find((c) => c.id === id)!;

/** Reading a line takes a minute the first time. Looking again is free. */
export function read(s: State, id: ClauseId): void {
  const x = table(s), c = line(x, id);
  if (!c.read) {
    if (x.minutes < 1) throw new Error('No time left to read');
    x.minutes -= 1; c.read = true;
    x.said = x.minutes === 0 ? '"And that is time." He puts the pen in your hand. "Shall we?"' : x.minutes === 1 ? '"Everybody just signs it, you know."' : '"Oh, you\'re *reading* it. How quaint."';
  }
  x.open = x.open === id ? null : id;
}
/** Crosses a line out. You can only strike what you have read. */
export function strike(s: State, id: ClauseId): void {
  const x = table(s), c = line(x, id);
  if (!c.read || c.struck) throw new Error(`Can't strike "${id}"`);
  c.struck = true; x.open = null; x.said = CLAUSES[id].struck;
  if (!CLAUSES[id].trap) x.goodwill -= 1;
  if (x.goodwill === 0) { x.result = 'refused'; remember(s, 'sterling-left'); }
}
export const canOrder = (s: State, x: ContractScene): boolean => s.cash - nextOrder(x).price >= PRICE;
/** Makes him wait. */
export function order(s: State): void {
  const x = table(s), { what, price } = nextOrder(x);
  if (!canOrder(s, x)) throw new Error(`Can't afford ${what} and the lease`);
  spend(s, `Lunch with Sterling: ${what}`, price, 'The cheapest legal advice in the city. It buys three minutes, and he has to sit there.');
  x.said = MENU[Math.min(x.orders, MENU.length - 1)]![2];
  x.orders += 1; x.minutes += MINUTES;
}
export function sign(s: State): void {
  const x = table(s), left = trapsLeft(x);
  s.phase = 'plan'; openShop(s, 'pier'); s.phase = 'scene'; // opening a shop is something you do in the city, and this is where it happens
  for (const id of TRAPS) if (left.includes(id)) s.memories[`signed-${id}`] = s.month; else delete s.memories[`signed-${id}`];
  if (left.includes('sausages')) s.shops.find((shop) => shop.site === 'pier')!.supplier = 'mystery';
  if (!line(x, 'insured').struck) s.insured = true;
  if (left.length === 0) { s.traits.builder += 2; remember(s, 'read-it-all'); }
  if (left.length === TRAPS.length) remember(s, 'like-morty');
  x.result = 'signed';
}
export function standUp(s: State): void { table(s).result = 'walked'; remember(s, 'sterling-left'); }
export const trapsLeft = (x: ContractScene): Trap[] => TRAPS.filter((id) => !line(x, id).struck);
