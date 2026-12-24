import { remember } from '../wire';
import { VOUCHED, bound } from '../lease';
import { SITES } from '../../content/sites';
import { addLoan, debt, earn, paymentFor, post } from '../books';
import { clamp } from '../market';
import { TRAIT_IDS, welcome } from '../standing';
import { chance, sample } from '../rng';
import type { RepoScene, Shop, State, Trait } from '../types';

export const BLOCKS = 5;
interface Way { id: string; label: string; hint: (s: State, r: RepoScene) => string; can: (s: State) => boolean; run: (s: State, r: RepoScene) => string }

const corner = (s: State): Shop => s.shops[0]!;
const dollars = (n: number): string => `$${n.toLocaleString('en-US')}`;
const part = (r: RepoScene, k: number): number => Math.round((r.unit * k) / 10) * 10;
/** Kit sold in a hurry fetches half of what it's worth. */
const strip = (s: State, shop: Shop, share: number, label: string): number => {
  const book = Math.round(shop.equipment * share), got = Math.round(book / 2);
  shop.equipment -= book;
  post(s, { label, cash: got, profit: got - book, group: 'investing', why: 'Selling in a hurry gets you about half of what things are worth. Needing the money today is what costs you the rest.' });
  return got;
};
const biggest = (s: State): Shop => s.shops.slice(1).sort((a, b) => b.equipment - a.equipment)[0]!;

export const WAYS: Way[] = [
  { id: 'grill', label: 'Sell your best machine', hint: (s) => `${dollars(Math.round(corner(s).equipment * 0.2))} now. You'll serve fewer people`, can: (s) => corner(s).kitchen > 1, run: (s) => { corner(s).kitchen -= 1; return `A man takes it away on a skateboard. ${dollars(strip(s, corner(s), 0.4, 'Sold the best machine'))}, in fives.`; } },
  { id: 'sign', label: 'Sell the sign', hint: (s) => `${dollars(Math.round(corner(s).equipment * 0.15))} now. Fewer people will notice you`, can: (s) => corner(s).looks > 0, run: (s) => { corner(s).looks -= 1; return `It goes to a dentist. ${dollars(strip(s, corner(s), 0.3, 'Sold the sign'))}. He is not going to change the wording.`; } },
  { id: 'spatula', label: 'Pawn the lucky spatula', hint: (_, r) => `${dollars(part(r, 0.9))}. Morty would understand`, can: (s) => s.memories['spatula-gone'] === undefined, run: (s, r) => { remember(s, 'spatula-gone'); earn(s, 'Pawned the spatula', part(r, 0.9), 'An heirloom is worth what someone will pay today.'); return 'The pawnbroker holds it to the light. "Lucky for *who?*" he says, and counts out the bills.'; } },
  { id: 'half-price', label: 'Half-price hot dogs, all day', hint: (_, r) => `About ${dollars(part(r, 1))}. Your reputation takes a hit`, can: () => true, run: (s, r) => { const got = part(r, 0.8 + (chance(s, 0.5) ? 0.4 : 0)); corner(s).reputation = clamp(corner(s).reputation - 7, 0, 100); earn(s, 'Half-price panic', got, 'A quick sale moves food you already paid for. Do it often and nobody pays full price again.'); return `The queue goes around the block. ${dollars(got)}, and a lot of people who now think a hot dog should cost that.`; } },
  { id: 'sal', label: 'Ask Sal to wait for his money', hint: (_, r) => `${dollars(part(r, 1.3))} now, paid back at 24% a year`, can: () => true, run: (s, r) => { const n = part(r, 1.3); addLoan(s, { id: `sal-${s.month}`, label: 'What you owe Sal', balance: n, rate: 0.24, payment: paymentFor(n, 0.24, 12) }, 'Your supplier is lending you money by waiting for his. It is the oldest loan there is, and it is not free.'); return '"For Morty," says Sal. Then he tells you the interest rate. That part is for Sal.'; } },
  { id: 'regulars', label: 'Tell the regulars the truth', hint: (s) => (s.traits.champion >= 3 ? 'They remember how you treated them' : 'They might help. You could have been nicer'), can: () => true, run: (s, r) => { const loved = s.traits.champion >= 3, got = part(r, loved ? 1.4 : 0.4); earn(s, 'The regulars passed a hat', got, 'Goodwill is an asset. It never shows up in the accounts until the day you need it.'); return loved ? `Edna passes a hat. Then a second hat. ${dollars(got)}, and nobody will say who put in the fifty.` : `Edna puts in ${dollars(got)} and a mint. "It's a start, dear."`; } },
  { id: 'rudy', label: 'Call Rudy', hint: (_, r) => `A coin toss: ${dollars(part(r, 2))}, or a story`, can: () => true, run: (s, r) => { s.traits.gambler += 1; if (!chance(s, 0.5)) return 'Rudy also needs money. You are on the phone for eleven minutes. The truck is not.'; earn(s, 'Rudy came through', part(r, 2), 'It worked. A plan that needs Rudy is still not a plan.'); return 'Rudy arrives with cash in a cereal box. "Don\'t ask," he says, and then tells you anyway.'; } },
  { id: 'coffee', label: 'Offer the driver a coffee', hint: () => 'Free. He might stop for a while', can: () => true, run: (s, r) => { if (!chance(s, 0.65)) return '"I\'m good," says Lou, and drives slightly faster.'; r.blocks += 1; return 'Lou parks, takes the lid off, and tells you about his daughter\'s wedding. It is a *long* wedding.'; } },
  { id: 'flat', label: 'Sublet your apartment', hint: () => `${dollars(700)}. You sleep in the cart this month`, can: () => true, run: (s) => { earn(s, 'Sublet your apartment', 700, 'Cutting your own costs is the fastest money there is. It is also the coldest.'); return 'The tenant is lovely. The cart is not heated.'; } },
  { id: 'freezer', label: 'Clear out the freezer', hint: (_, r) => `${dollars(part(r, 0.8))}. Nobody asks how old`, can: () => true, run: (s, r) => { earn(s, 'Emptied the freezer', part(r, 0.8), 'Stock sitting in a freezer is cash you already spent. Selling it gets some of that back.'); return `A dog hotel buys the lot for ${dollars(part(r, 0.8))}. The dogs are thrilled. You choose not to think about it.`; } },
  { id: 'busk', label: 'Sing for tips', hint: (_, r) => `Between ${dollars(part(r, 0.2))} and ${dollars(part(r, 1.6))}. Depends on the song`, can: () => true, run: (s, r) => { const hit = chance(s, 0.4), got = part(r, hit ? 1.6 : 0.2); earn(s, 'Sang for tips', got, 'Some income is steady and small. Some is a gamble. This was singing.'); return hit ? `A tourist cries. ${dollars(got)}, and one marriage proposal.` : `You raise ${dollars(got)}. Most of it is for you to stop.`; } },
  { id: 'invoice', label: 'Sell an unpaid invoice', hint: (s) => `${dollars(Math.round(s.receivables[0]!.amount * 0.7))} today instead of ${dollars(s.receivables[0]!.amount)} later`, can: (s) => s.receivables.length > 0, run: (s) => { const x = s.receivables.shift()!, got = Math.round(x.amount * 0.7); post(s, { label: `Sold the ${x.from} invoice`, cash: got, profit: got - x.amount, group: 'finance', why: 'This is factoring. Someone else waits for the money, and charges you for the waiting.' }); return `A man in a gray tie buys the debt for ${dollars(got)}. ${x.from} is his problem now. Or he is theirs.`; } },
  { id: 'shop', label: 'Close your biggest branch', hint: (s) => `${dollars(Math.round(biggest(s).equipment / 2))} for the ${SITES[biggest(s).site].name}`, can: (s) => s.shops.length > 1, run: (s) => { const shop = biggest(s), got = sellUp(s, shop); return `You hand over the keys to the ${SITES[shop.site].name}. ${dollars(got)}. It took you months to open and nine minutes to close.`; } },
];

function fireSale(s: State, shop: Shop): number {
  const price = Math.round(shop.equipment / 2);
  post(s, { label: `Fire sale: ${SITES[shop.site].name}`, cash: price, profit: price - shop.equipment, group: 'investing', why: 'Selling in a hurry gets you about half of what things are worth.' });
  return price;
}
/** Sells a whole branch at half price. */
function sellUp(s: State, shop: Shop): number {
  const price = fireSale(s, shop);
  s.shops = s.shops.filter((x) => x !== shop);
  s.rival.reach[shop.site] = 0;
  if (s.ownerAt === shop.site) s.ownerAt = s.shops[0]!.site;
  return price;
}

export function startRepo(s: State): RepoScene {
  const r: RepoScene = { kind: 'repo', blocks: BLOCKS - (s.shops.some((x) => bound(s, x.site, 'guarantee')) ? VOUCHED : 0), owed: -s.cash, unit: Math.max(150, Math.ceil(-s.cash / 5.2 / 50) * 50), offered: [], used: [], said: '', result: null, by: null };
  offerWays(s, r);
  return r;
}
function offerWays(s: State, r: RepoScene): void {
  r.offered = sample(s, WAYS.filter((w) => !r.used.includes(w.id) && w.can(s)), 3).map((w) => w.id);
}

export const wayBy = (id: string): Way => { const w = WAYS.find((x) => x.id === id); if (!w) throw new Error(`No way "${id}"`); return w; };

/** Every choice costs a block. */
export function scramble(s: State, id: string): void {
  const r = s.scene;
  if (r?.kind !== 'repo' || r.result || !r.offered.includes(id)) throw new Error(`Can't do "${id}" now`);
  r.said = wayBy(id).run(s, r);
  r.used.push(id);
  r.blocks -= 1;
  if (s.cash >= 0) { r.result = 'saved'; s.credit = clamp(s.credit - 8, 0, 100); remember(s, 'repo-saved'); return; }
  if (r.blocks === 0) { if (lastChance(s)) r.result = 'ruined'; else { r.result = 'towed'; r.by = rescue(s); } return; }
  offerWays(s, r);
}

/** Nobody saves you twice in a year. */
export const GRACE = 24;
export const lastChance = (s: State): boolean => s.towed !== null && s.month - s.towed < GRACE;

/** Who turns up when the truck gets there depends on who you have been. */
const RESCUERS: Record<Trait, (s: State) => void> = {
  champion: (s) => { const got = 1500 - s.cash; earn(s, 'The street passed a hat', got, 'Goodwill never showed up on your books. It was there anyway, and today it was worth exactly this.'); },
  shark: (s) => { const n = 2500 - s.cash; addLoan(s, { id: `quiet-${s.month}`, label: 'A man with no card', balance: n, rate: 0.32, payment: paymentFor(n, 0.32, 24) }, 'He admires you, which is why it is only 32%. The people who lend when nobody else will know exactly what that is worth.'); },
  builder: (s) => { if (s.shops.length > 1) sellUp(s, biggest(s)); const n = 1500 - s.cash; if (n > 0) addLoan(s, { id: `crew-${s.month}`, label: 'What you owe the builders', balance: n, rate: 0.06, payment: paymentFor(n, 0.06, 48) }, 'People who have watched you work will wait for their money. That is what a good credit history is, before anybody writes it down.'); },
  gambler: (s) => { if (chance(s, 0.5)) earn(s, 'One hand against the truck', 3000 - s.cash, 'It worked. You bet a business on a card, and next time it will still be one in two.'); else restructure(s); },
};
/** The people who know you best get there first. If nobody does, the lenders decide. */
function rescue(s: State): Trait | null {
  const who = TRAIT_IDS.filter((t) => welcome(s, t, 1)).sort((a, b) => s.traits[b] - s.traits[a])[0] ?? null;
  if (who) RESCUERS[who](s); else restructure(s);
  s.towed = s.month;
  s.credit = Math.min(s.credit, 25);
  remember(s, 'towed');
  return who;
}

/** The truck got there: everything but the first shop in each city goes at half price, then lenders take a loss on the rest. */
function restructure(s: State): void {
  for (const shop of s.shops.slice(1)) sellUp(s, shop);
  for (const b of s.branches) { for (const shop of b.shops.slice(1)) fireSale(s, shop); b.shops = b.shops.slice(0, 1); }
  const owed = debt(s), forgiven = Math.round(owed * 0.3), bridge = Math.max(0, 1500 - s.cash);
  s.loans = [];
  post(s, { label: 'Lenders write off part of your debt', profit: forgiven, group: 'finance', why: "They'd rather recover 70% of something than 100% of nothing." });
  const balance = owed - forgiven + bridge;
  if (balance > 0) s.loans.push({ id: `rescue-${s.month}`, label: 'Restructured debt', balance, rate: 0.19, payment: paymentFor(balance, 0.19, 60) });
  if (bridge > 0) post(s, { label: 'Rescue loan', cash: bridge, group: 'finance', why: 'Just enough to open the shutters again, at a rate that stings.' });
  s.credit = Math.min(s.credit, 15);
  s.outfit = 'you-wrinkled';
  remember(s, 'restructured');
}
