import type { Unlock } from './levels';
import type { State, Trait } from '../sim/types';
import type { CharacterId } from './cast';
import type { Said } from './said';
import { MOST_SOLD, endPartnership, hasPartner, sellShare, soldShare } from '../sim/partners';
import { remember } from '../sim/wire';
import { surpriseBill, addLoan, buyHolding, debt, earn, equity, paymentFor, post, spend } from '../sim/books';
import { clamp } from '../sim/market';
import { chance } from '../sim/rng';
import { welcome } from '../sim/standing';
import { HAPPENINGS } from './happenings';

export interface Choice {
  label: string;
  /** Shown under the label: what the player can know in advance. */
  hint: string;
  cost?: number;
  /** A price that grows with the business. It is shown on the choice. */
  price?: (s: State) => number;
  /** Only somebody with this reputation can say it. */
  only?: Door;
  /** One half of a decision for life: a face, and what it wins and costs. */
  side?: { pic: string; gains: string[]; loses: string[] };
  /** Applies the consequences and returns what happened. */
  run: (s: State) => string;
}
/** A reputation, and how much of it. */
export type Door = [Trait, 1 | 2 | 3];
export interface GameEvent {
  id: string; who: CharacterId; title: string; text: Said;
  when: (s: State) => boolean;
  /** Stays away until this part of the game is open. */
  needs?: Unlock;
  /** What it is written on. Without it, somebody is simply talking to you. */
  look?: 'phone' | 'letter' | 'note' | 'clipboard' | 'placard';
  /** Can happen again after this many months. */
  again?: number;
  /** Only comes to somebody the city knows for this. */
  door?: Door;
  /** Follow-ups are consequences of earlier choices and jump the queue. */
  followUp?: boolean;
  choices: Choice[];
}

/** What a choice costs right now, if anything. */
export const costOf = (s: State, c: Choice): number => c.price?.(s) ?? c.cost ?? 0;
/** Whether you are the sort of person who could answer this. */
export const canSay = (s: State, c: Choice): boolean => !c.only || welcome(s, c.only[0], c.only[1]);
/** A decision for life is shown as two roads. */
export const isFork = (e: GameEvent): boolean => e.choices.every((c) => c.side);
export const lean = (s: State, t: Trait, n = 1): void => { s.traits[t] += n; };
export const since = (s: State, key: string): number => (s.memories[key] === undefined ? -1 : s.month - s.memories[key]);
export const after = (key: string, months: number) => (s: State): boolean => since(s, key) >= months;
export const rep = (s: State, n: number): void => { for (const x of s.shops) x.reputation = clamp(x.reputation + n, 0, 100); };
export const buzz = (s: State, n: number): void => { for (const x of s.shops) x.buzz = Math.min(2.2, x.buzz + n); };
const rivalOpen = (s: State): boolean => s.rival.reach.corner > 0;
const staffed = (s: State): boolean => s.shops.some((x) => x.staff > 0);
/** The shops you run yourself. Managers decide on prices and crew at the others. */
const yours = (s: State) => s.shops.filter((x) => !x.manager);

export const LOWSIDE_EVENTS: GameEvent[] = [
  // Always the first to come by, once people can.
  {
    id: 'will', who: 'edna', title: 'The name is coming off', followUp: true, when: () => true,
    text: '"I\'ve eaten here since *1974*, so I get an opinion. The paint is peeling. This morning your cart says MORT, and that\'s not funny to everybody. Fix his name, or put up your own. But whichever it is, *mean it*."',
    choices: [
      { label: "Keep Morty's name on the cart", hint: 'The regulars would like that', side: { pic: 'edna', gains: ['Reputation settles **6 higher**, for good', 'The regulars stay, and **owe Morty**'], loses: ['**3% fewer** strangers stop', "You'll be Morty's relative for a while"] }, run: (s) => { lean(s, 'champion'); rep(s, 6); remember(s, 'kept-name'); return 'Three regulars tear up. One asks if the tab transferred. It did not, but they stay anyway.'; } },
      { label: 'Repaint it. New name, new era', hint: 'Costs $250, turns heads', cost: 250, side: { pic: 'sign', gains: ['**6% more people**, for good', 'A big opening month. It is **yours**'], loses: ['Reputation settles **4 lower**', 'The regulars take their stories home'] }, run: (s) => { lean(s, 'builder'); spend(s, 'Fresh paint', 250, 'You told the city something new had arrived.'); buzz(s, 0.3); remember(s, 'rebranded'); return 'The paint is loud enough to hear. People cross the street, mostly toward you.'; } },
    ],
  },
  ...HAPPENINGS,
  {
    id: 'sal-early', who: 'sal', title: "Sal's short this month", when: (s) => s.month >= 2,
    text: '"I hate to ask. My freezer died and the bank won\'t pick up. Could you pay me $900 up front? You\'d get it back in sausages over the next three months. I\'d remember it."',
    choices: [
      { label: 'Pay him early', hint: 'Lend $900 for three months', cost: 900, run: (s) => { s.receivables.push({ id: 'sal', from: 'Sal', amount: 900, due: s.month + 3 }); post(s, { label: 'Advance to Sal', cash: -900, group: 'finance', why: "Not a cost: Sal owes it back. But it's his cash now and not yours, which matters if your month goes badly." }); lean(s, 'champion', 2); remember(s, 'helped-sal'); return 'Sal hugs you for slightly too long. "I don\'t forget," he says. You believe him.'; } },
      { label: 'Say no', hint: 'Keep your cash', run: (s) => { remember(s, 'refused-sal'); return '"Business is business," says Sal, in the voice of a man learning something about you.'; } },
      { label: 'Offer to buy his recipes instead', hint: '$1,500. He has no other options', cost: 1500, run: (s) => { lean(s, 'shark', 2); buyHolding(s, 'recipes', "Sal's recipes", 1500, 'You bought an asset at a price only a desperate seller would take.'); s.ingredientDeal *= 0.9; remember(s, 'squeezed-sal'); return 'He signs without reading it. Your ingredients just got 10% cheaper. His kid Toni watches you from the van.'; } },
    ],
  },
  {
    id: 'sal-offer', who: 'sal', title: 'Sal wants to retire', followUp: true, when: after('helped-sal', 7),
    text: '"A big outfit offered me good money for the company. But you paid me when nobody else would. So you hear it *first*: $3,500 and the whole operation is yours."',
    choices: [
      { label: 'Buy the company', hint: '$3,500. Your ingredients cost 20% less, forever', cost: 3500, run: (s) => { lean(s, 'builder', 2); buyHolding(s, 'sal-co', 'Moretti Sausage Co.', 3500, 'Buying your own supplier is called vertical integration. His profit margin is now yours.'); s.ingredientDeal *= 0.8; remember(s, 'own-sal'); return 'You own a sausage company. Sal hands over the keys, the recipe book and a deeply personal photo of a pig.'; } },
      { label: 'Wish him well', hint: 'Keep your cash', run: (s) => { s.rival.price = Math.max(3.25, s.rival.price - 0.4); return 'He sells to the other bidder. A young man, very nice teeth, paid in cash. He asked a lot of questions about *your* cart.'; } },
    ],
  },
  {
    id: 'sal-rival', who: 'sal', title: 'A familiar van', followUp: true, when: (s) => after('refused-sal', 5)(s) && rivalOpen(s),
    text: '"*Nothing personal.*" Sal is unloading crates across the street, at FRÄNK. "Chip paid up front. You understand. Business is business."',
    choices: [
      { label: 'Apologize, and pay to win him back', hint: '$700', cost: 700, run: (s) => { lean(s, 'champion'); spend(s, "Sal's peace offering", 700, 'The $900 you kept earlier turned out to have a price.'); s.ingredientDeal *= 0.95; return 'He takes the envelope, counts it, and slides you a crate. "Took you long enough."'; } },
      { label: 'Let him go', hint: 'FRÄNK gets better sausages', run: (s) => { s.rival.quality = Math.min(92, s.rival.quality + 8); return 'FRÄNK\'s sausages improve overnight. Yours taste faintly of regret.'; } },
    ],
  },
  {
    id: 'toni', who: 'toni', title: 'Toni Moretti has a megaphone', followUp: true, when: after('squeezed-sal', 6),
    text: '"My father built those recipes for forty years and THIS PERSON took them for fifteen hundred dollars!" There\'s a crowd. There are signs. The signs are *quite* good.',
    choices: [
      { label: 'Pay what they were worth', hint: '$2,000', cost: 2000, run: (s) => { lean(s, 'champion', 2); spend(s, "Toni's settlement", 2000, 'A cheap deal that got more expensive once everyone could see it.'); rep(s, 8); remember(s, 'toni-friend'); return 'Toni lowers the megaphone. "Huh," she says, amplified. She\'s thinking of going into politics. She\'ll remember this.'; } },
      { label: '"A deal is a deal."', hint: 'Your reputation takes the hit', run: (s) => { lean(s, 'shark', 2); rep(s, -16); remember(s, 'toni-enemy'); return 'It\'s true, and it\'s on video. Toni announces she\'s running for council. Her slogan is your name, crossed out.'; } },
    ],
  },
  {
    id: 'zane', who: 'zane', title: 'Catering, but disruptive', when: (s) => s.month >= 3 && s.month <= 30,
    text: '"We\'re feeding 400 visionaries. I\'ll pay $3,600. That\'s way over your street price. Our payments team is, like, pre-payments? So you\'d see it in **60 days**."',
    choices: [
      { label: 'Do it: $3,600 in two months', hint: 'You pay $1,300 in costs today', cost: 1300, run: (s) => { spend(s, 'Catering costs', 1300, 'Food and temps for 400 visionaries. They wanted it now, so you paid now.'); s.receivables.push({ id: 'zane', from: 'Synrgy', amount: 3600, due: s.month + 2 }); post(s, { label: 'Invoice to Synrgy', profit: 3600, group: 'sales', why: "You earned this, so it's profit. You haven't been paid, so it isn't cash. The gap between those two has closed more businesses than bad food has." }); lean(s, 'gambler'); remember(s, 'zane-invoice'); return 'They eat everything and photograph the rest. Zane says the invoice is "in the pipeline". On paper it\'s your best month yet. On paper.'; } },
      { label: 'Half now, or no hot dogs', hint: 'A $2,900 deal, all settled this month', cost: 1300, run: (s) => { spend(s, 'Catering costs', 1300, 'Food and temps for the event.'); earn(s, 'Synrgy, paid on delivery', 2900, 'You took less money in exchange for getting it now. That discount bought certainty.'); lean(s, 'builder'); return '"Wow. Old school. Respect." He pays with a card that has his face on it. It works, to everyone\'s surprise.'; } },
      { label: 'Pass', hint: 'No risk', run: () => 'He nods slowly. "You\'re not ready." He leaves on something with one wheel.' },
    ],
  },
  {
    id: 'zane-late', who: 'zane', title: 'About that invoice', followUp: true, when: (s) => s.receivables.some((r) => r.id === 'zane' && r.due <= s.month),
    text: '"So, funny story. We\'re between cash. But I could give you Synrgy stock instead of the $3,600. You\'d be getting in on the ground floor. Of a *rocket*."',
    choices: [
      { label: 'Keep chasing him', hint: 'He pays in full, two months late', run: (s) => { invoice(s).due = s.month + 2; return 'You email him daily. He replies once, with a rocket emoji. Marge writes "slow payer" on a card and underlines it.'; } },
      { label: 'Sell the invoice to a collector', hint: '$2,500 in your hand today', run: (s) => { const r = invoice(s); s.receivables = s.receivables.filter((x) => x !== r); post(s, { label: 'Sold the Synrgy invoice', cash: 2500, profit: 2500 - r.amount, group: 'sales', why: 'This is called factoring. You gave up $1,100 to have the rest now, and the chasing is somebody else\'s job.' }); remember(s, 'factored'); return 'A very large, very polite collector gives you $2,500. You feel briefly sorry for Zane.'; } },
      { label: 'Take the stock', hint: 'Could be worth a lot. Could be a PDF', run: (s) => { const r = invoice(s); s.receivables = s.receivables.filter((x) => x !== r); s.holdings.push({ id: 'synrgy', label: 'Synrgy stock', book: r.amount }); lean(s, 'gambler', 2); remember(s, 'synrgy-stock'); return 'You own 0.04% of a company that makes, as far as you can tell, a logo.'; } },
    ],
  },
  {
    id: 'synrgy-exit', who: 'zane', title: 'Big Synrgy news', followUp: true, when: after('synrgy-stock', 7),
    text: '"Remember that stock? Someone wants to buy it **before** we go public. They\'ll give you $5,000 today. Or hold on and see where the rocket goes."',
    choices: [
      { label: 'Sell now for $5,000', hint: 'Certain', run: (s) => { sellSynrgy(s, 5000); return 'You sell. You sleep like a person who has sold.'; } },
      { label: 'Hold for the launch', hint: 'One in three it makes $18,000. Otherwise, nothing', run: (s) => { lean(s, 'gambler', 2); if (chance(s, 1 / 3)) { sellSynrgy(s, 18000); remember(s, 'jackpot'); return 'It goes public. Nobody knows what it does. It\'s worth a fortune. You sell at 9:31 and Zane calls you "early".'; } sellSynrgy(s, 0); remember(s, 'wipeout'); return 'The rocket was a bench. Synrgy folds before lunch. Zane has already founded something else.'; } },
    ],
  },
  {
    id: 'rent', who: 'lorraine', title: 'An exciting community update', when: (s) => s.month >= 5,
    text: '"To celebrate how vibrant this street has become, thanks to people like you, I\'m raising your rent by 25%! You\'re welcome!"',
    choices: [
      { label: 'Pay it', hint: 'Every shop, every month, forever', run: (s) => { for (const x of s.shops) x.rent = Math.round(x.rent * 1.25); return 'She sends a fruit basket. You\'re later billed for the fruit basket.'; } },
      { label: 'Buy a two-year fixed lease', hint: '$800 now, no increase', cost: 800, run: (s) => { lean(s, 'builder'); spend(s, 'Lease signing fee', 800, 'You paid to know a number in advance. For anyone with fixed costs, predictability is worth money.'); remember(s, 'fixed-lease'); return '"You read contracts," says Lorraine, visibly disappointed.'; } },
      { label: '"Who do you think fills this street?"', hint: 'She takes a tenth off instead', only: ['shark', 1], run: (s) => { lean(s, 'shark'); for (const x of s.shops) x.rent = Math.round(x.rent * 0.9); return 'You say it quietly. She looks at the line behind you, does a sum, and takes back the fruit basket.'; } },
      { label: 'Organize every vendor on the street', hint: 'Might work. She will not enjoy it', run: (s) => { lean(s, 'champion', 2); if (chance(s, 0.6)) { rep(s, 6); return 'Eleven carts, one very loud florist. Lorraine folds by noon. The street buys you a coffee, collectively.'; } for (const x of s.shops) x.rent = Math.round(x.rent * 1.35); return 'The florist flips at the last minute. Lorraine raises you 35% and sends her a thank-you card.'; } },
    ],
  },
  {
    id: 'inspector', needs: 'suppliers', who: 'bloom', title: 'Clipboard at the cart', when: (s) => s.month >= 4,
    text: '"Mm. Mm-hm." Inspector Bloom writes for a long time. "This vent has *seen things*. I could write this up. Or you could… address it." It\'s unclear which kind of address is meant.',
    choices: [
      { label: 'Fix the vent properly', hint: '$650', cost: 650, run: (s) => { lean(s, 'builder'); spend(s, 'New vent', 650, 'Doing it once, properly. Compliance is a cost you can see coming.'); rep(s, 7); return 'Bloom gives you an A and, almost imperceptibly, a nod. Regulars say the air "has less history".'; } },
      { label: 'Slide $150 across the counter', hint: 'Cheap today', cost: 150, run: (s) => { lean(s, 'shark'); lean(s, 'gambler'); spend(s, '"Vent consultation"', 150, 'A small cost with a large one hiding behind it.'); remember(s, 'bribed'); return 'The envelope vanishes like a magic trick. "Lovely vent," says Bloom.'; } },
      { label: 'Let the regulars answer', hint: 'They have been waiting for this', only: ['champion', 1], run: (s) => { rep(s, 5); return 'Nine people explain the vent to him, all at once. Edna has brought photographs. Bloom apologizes to the vent.'; } },
      { label: 'Argue', hint: 'You might be right', run: (s) => { if (chance(s, 0.4)) { return 'You quote section 14b. Bloom reads section 14b. A long silence. "Well played." No fine.'; } const fine = surpriseBill(s, 'Health fine', 900, 'The fine was bigger than the repair.'); rep(s, -4); return `You were not right. $${fine.toLocaleString()}, payable immediately, in front of customers.`; } },
    ],
  },
  {
    id: 'bribe-exposed', who: 'bloom', title: 'Dot Kowalski is on the phone', followUp: true, when: after('bribed', 6),
    text: 'Bloom has been arrested, and kept **receipts**. "Dot from the Daily Grind has the list," whispers Marge. "You\'re on it, between a sushi place and a petting zoo."',
    choices: [
      { label: 'Own up, on the record', hint: 'A $1,200 fine, paid from cash', cost: 1200, run: (s) => { lean(s, 'champion'); spend(s, 'Bribery fine', 1200, 'The $150 shortcut, with interest.'); rep(s, -5); remember(s, 'came-clean'); return 'The headline is small and almost kind: "Cart owner admits it." People forgive you faster than you\'d feared.'; } },
      { label: 'Deny everything', hint: "Dot is rarely wrong", run: (s) => { lean(s, 'shark'); rep(s, -20); remember(s, 'sued'); return 'Dot prints the receipt. Full size. Your signature looks great. Your reputation does not.'; } },
    ],
  },
  {
    id: 'kiki', who: 'kiki', title: 'Do you know who I am', when: (s) => s.month >= 3,
    text: '"I\'m obsessed with this. It\'s so real. I\'d post it for $450, or for free if you let me rename the hot dog."',
    choices: [
      { label: 'Pay for the post', hint: '$450. Results vary', cost: 450, run: (s) => { spend(s, 'Sponsored post', 450, 'You bought attention. Attention only pays off if you can serve it.'); const big = chance(s, 0.5); buzz(s, big ? 0.7 : 0.2); return big ? 'It goes everywhere. The line goes around the corner, and then around the next one.' : 'Eleven thousand likes, mostly from a country you don\'t deliver to.'; } },
      { label: 'Let her rename it "Meat Journey"', hint: 'Free. The regulars will have opinions', run: (s) => { buzz(s, 0.45); rep(s, -6); return 'New customers arrive asking for a Meat Journey. Edna says it once, slowly, and does not order.'; } },
      { label: 'Everyone pays, including you', hint: 'Principles', run: (s) => { lean(s, 'champion'); rep(s, 3); return 'She buys one, eats it off camera, and quietly buys a second. That\'s the best review you\'ll ever get.'; } },
    ],
  },
  {
    id: 'edna', who: 'edna', title: "Edna's a little short", when: (s) => s.month >= 2,
    text: '"The pension\'s late again, dear. Morty used to let a few of us eat and settle up later. There are about forty of us. We\'re not fast payers, but we\'re very loud."',
    choices: [
      { label: "Honor Morty's tab", hint: 'Costs about $220', cost: 220, run: (s) => { lean(s, 'champion', 2); spend(s, "Edna's tab", 220, 'You called it kindness. Marge calls it customer acquisition. You can both be right.'); rep(s, 7); remember(s, 'edna-tab'); return 'Forty retirees eat. By Thursday, every knitting circle in the city knows your name.'; } },
      { label: 'Sorry, cash only', hint: 'Rules are rules', run: (s) => { lean(s, 'shark'); rep(s, -4); return '"I see," says Edna, and tells everyone. Everyone is more people than you expected.'; } },
    ],
  },
  {
    id: 'edna-back', who: 'edna', title: 'Edna settles up', followUp: true, when: after('edna-tab', 6),
    text: '"We passed the hat. Also, Harold turned out to own a building." She puts down a cookie tin. It is *extremely* heavy.',
    choices: [
      { label: 'Take the tin', hint: 'It rattles', run: (s) => { earn(s, "Edna's cookie tin", 1400, 'Goodwill never showed up on your books. It was there anyway.'); buzz(s, 0.3); return '$1,400, mostly in coins, and one button. "The button\'s from Harold."'; } },
      { label: 'Tell her to keep it for the next forty', hint: 'Bold', run: (s) => { lean(s, 'champion', 3); rep(s, 14); buzz(s, 0.5); return 'Edna is speechless for the first time since 1974. The city hears about it by dinner.'; } },
    ],
  },
  {
    id: 'raise', who: 'dev', title: 'Dev would like a word', when: (s) => s.month >= 5 && staffed(s),
    text: '"I\'ve been offered a job where the ceiling isn\'t an *umbrella*. I\'d rather stay. But I\'d need $1,000 for the grill course, and a chair."',
    choices: [
      { label: 'Pay for the course. And the chair', hint: '$1,000. Better skills last', cost: 1000, run: (s) => { lean(s, 'builder'); spend(s, 'Staff training', 1000, "Training counts as a cost today, though it pays you back for years. The books can't see that. You can."); s.staffSkill *= 1.12; remember(s, 'trained'); return 'He comes back flipping two-handed. Everyone at every shop is now 12% faster. The chair is, he says, "transformative".'; } },
      { label: 'Just the chair', hint: 'He might leave', run: (s) => { if (chance(s, 0.5)) return 'He looks at the chair. He sits in the chair. "Okay," he says. "It\'s a good chair."'; const shop = s.shops.find((x) => x.staff > 0)!; shop.staff -= 1; rep(s, -4); return 'He leaves, and takes the chair. You\'re one person short.'; } },
      { label: 'Draw him a better kitchen', hint: 'He helps you build it', only: ['builder', 1], run: (s) => { s.staffSkill *= 1.14; return 'It starts on a napkin and ends at midnight. There is a ceiling in the drawing. There is a chair, too.'; } },
      { label: '"Lots of people want your job."', hint: 'Is there?', run: (s) => { lean(s, 'shark', 2); s.staffSkill *= 0.93; return 'He stays. He also starts moving at exactly the speed he\'s paid for. So does everyone else.'; } },
    ],
  },
  {
    id: 'chip-offer', who: 'chip', title: 'A gentleman across the street', followUp: true, when: (s) => rivalOpen(s) && s.month >= 5,
    text: '"I love your little cart. It\'s so *brave*. I\'ll give you $4,000 for the whole thing. That\'s more than your whole family has ever been offered for anything, I assume."',
    choices: [
      { label: 'Decline politely', hint: 'Keep it professional', run: (s) => { remember(s, 'chip-polite'); return '"Well. The offer stands until it doesn\'t." He wipes the hand you shook.'; } },
      { label: 'Laugh. Loudly. For a while', hint: 'The whole street is watching', run: (s) => { lean(s, 'shark'); s.rival.grudge += 1; buzz(s, 0.35); remember(s, 'mocked-chip'); return 'The video is called "Hot Dog Heir Gets Cooked". You\'re having a great week. He isn\'t, and he\'s taking notes.'; } },
      { label: 'Offer him $4,000 for his', hint: 'You are not joking, and he knows it', only: ['shark', 2], run: (s) => { s.rival.losingStreak += 3; buzz(s, 0.2); return 'He laughs, and then he checks his phone, and then he stops laughing. He goes back across the street and turns off some of the lights.'; } },
      { label: 'Flip him for it', hint: 'Heads you win $4,000. Tails you pay it', cost: 4000, only: ['gambler', 2], run: (s) => { lean(s, 'gambler'); if (chance(s, 0.5)) { earn(s, 'A coin toss with Chip', 4000, 'Luck. Marge has asked you never to do that again.'); return 'Heads. He pays in cash, from the wrong pocket, like someone used to it.'; } const lost = surpriseBill(s, 'A coin toss with Chip', 4000, 'Also luck.'); return `Tails. $${lost.toLocaleString()}, gone. He puts it in his sock.`; } },
      { label: 'Ask to see his numbers first', hint: 'Curious', run: (s) => { lean(s, 'builder'); s.rival.losingStreak += 1; remember(s, 'saw-chip-books'); return `He hands them over to impress you. He pays far more per hot dog than you do and hasn't noticed. Marge photographs everything.`; } },
    ],
  },
  {
    id: 'cartel', who: 'chip', title: 'A quiet word about prices', followUp: true, when: (s) => rivalOpen(s) && s.month >= 11,
    text: '"Why are we fighting? If we both charged $8, where would they go? The other cart? There *is* no other cart." He slides over a napkin. It says $8.',
    choices: [
      { label: 'Keep the napkin', hint: 'He raises his price. Very illegal', run: (s) => { lean(s, 'shark', 3); s.rival.price = 8; remember(s, 'cartel'); return 'The next morning FRÄNK charges $8. Without real competition, customers have nowhere to go. It\'s wonderful. It\'s a crime.'; } },
      { label: 'Decline', hint: 'Compete', run: (s) => { lean(s, 'builder'); return '"Suit yourself." He eats the napkin. You both pretend that didn\'t happen.'; } },
      { label: 'Hand the napkin to Dot Kowalski', hint: 'He will not forget it', run: (s) => { lean(s, 'champion', 2); rep(s, 9); s.rival.quality = Math.max(35, s.rival.quality - 14); s.rival.grudge += 2; remember(s, 'exposed-chip'); return '"NAPKINGATE" runs for a week. FRÄNK is fined, its chef quits, and Chip buys a photo of you for reasons nobody asks about.'; } },
    ],
  },
  {
    id: 'cartel-bust', who: 'marge', title: 'Two people in matching coats', followUp: true, when: after('cartel', 5),
    text: '"They\'re from the Competition Authority. They have a napkin." Marge has gone very still. "Tell me it isn\'t *our* napkin."',
    choices: [
      { label: 'Cooperate fully', hint: 'A $2,800 fine', cost: 2800, run: (s) => { spend(s, 'Price-fixing fine', 2800, "The extra profit was borrowed from your customers. They've come to collect."); s.rival.price = 5; remember(s, 'sued'); return 'You talk. Chip talks more. Prices fall back to earth, and FRÄNK is out for blood.'; } },
      { label: 'Fight it in court', hint: 'You will need a loan for the lawyers', run: (s) => { lean(s, 'gambler'); s.rival.price = 5; remember(s, 'sued'); if (chance(s, 0.35)) { return 'The napkin is ruled inadmissible on grounds of mustard. You walk out free, and unbearable.'; } addLoan(s, { id: 'legal', label: 'Legal bill', balance: 5500, rate: 0.16, payment: paymentFor(5500, 0.16, 36) }, 'Borrowed to pay the lawyers.'); spend(s, 'Lost the price-fixing case', 5500, 'Fine, costs and three lawyers, one of whom only nodded.'); rep(s, -12); return 'You lose. The judge reads the napkin aloud.'; } },
    ],
  },
  {
    id: 'grill', who: 'marge', title: 'The grill made a noise', when: (s) => s.month >= 4,
    text: '"It went *clonk*. Then it went *nothing*." Marge has put on safety goggles she apparently owns. "We can patch it, replace it, or pray."',
    choices: [
      { label: 'Replace it with a better one', hint: '$1,900. Faster kitchen at the Corner', cost: 1900, run: (s) => { lean(s, 'builder'); const c = s.shops.find((x) => x.site === 'corner')!; c.kitchen += 1; c.equipment += 1900; post(s, { label: 'New grill', cash: -1900, group: 'investing', why: "An investment: it's worth something tomorrow, so it isn't a cost today." }); return 'It has a touchscreen. Nobody asked for the touchscreen. It\'s very fast.'; } },
      { label: 'Patch it', hint: '$350. Good as it was', cost: 350, run: (s) => { spend(s, 'Grill repair', 350, "A repair keeps what you have, so it's a cost. An upgrade gets you more, so it's an asset."); return 'A man named Olek hits it twice and charges you for knowing where.'; } },
      { label: 'Tape', hint: 'Free, technically', run: (s) => { lean(s, 'gambler'); if (chance(s, 0.45)) return 'The tape holds. The tape may outlive us all.'; const hire = surpriseBill(s, 'Emergency grill rental', 1000, 'Putting off maintenance is a loan from your future self, and the rate is terrible.'); rep(s, -5); return `It holds for nine days. The fire is small and, everyone agrees, quite pretty. $${hire.toLocaleString()}.`; } },
    ],
  },
  {
    id: 'coin', needs: 'bank', who: 'rudy', title: 'Rudy found the future', when: (s) => s.month >= 6 && s.cash > 2500,
    text: '"HotDogCoin. It\'s money, but for hot dogs, but nobody eats the hot dogs. It *tripled* this week. I\'ve put in my car. How much are you good for?"',
    choices: [
      { label: 'Put in $1,000', hint: 'It could do anything', cost: 1000, run: (s) => { lean(s, 'gambler', 2); buyHolding(s, 'coin', 'HotDogCoin', 1000, "You bought something because its price went up. That isn't a reason, it's a rumor."); remember(s, 'coin'); return 'You receive 41 million HotDogCoin and an invitation to a chat group with too many people in it.'; } },
      { label: 'Sell him lunch instead', hint: 'Real hot dogs, real money', run: (s) => { lean(s, 'builder'); earn(s, "Rudy's entire chat group", 180, 'In a gold rush, sell shovels.'); return 'Rudy\'s whole chat group shows up for lunch. They ask if you take HotDogCoin. You don\'t. $180.'; } },
    ],
  },
  {
    id: 'coin-result', who: 'rudy', title: 'HotDogCoin update', followUp: true, when: after('coin', 3),
    text: 'Rudy is breathing heavily. "Okay. So. It went up a LOT. And now it\'s sort of… it\'s moving. You need to decide **right now**."',
    choices: [
      { label: 'Sell. Immediately', hint: 'Take whatever it is', run: (s) => { const got = chance(s, 0.6) ? 2200 : 600; sellHolding(s, 'coin', got, 'Sold HotDogCoin', 'You got out. With something that has no earnings, the exit is the whole investment.'); return got > 1000 ? '$2,200! You\'re a genius, or it was luck, and Marge has a view on which.' : '$600. You learn what "slippage" means from a teenager.'; } },
      { label: 'Hold. HOLD', hint: 'Rudy is chanting', run: (s) => { lean(s, 'gambler', 2); const moon = chance(s, 0.12); sellHolding(s, 'coin', moon ? 12000 : 0, 'HotDogCoin', moon ? 'It worked. Please do not learn anything from this.' : 'It was worth what the next person would pay, and there was no next person.'); if (moon) remember(s, 'jackpot'); else remember(s, 'wipeout'); return moon ? 'It goes to the moon. $12,000. Rudy buys back his car, and a second, worse car.' : 'It goes to zero at 3:14 in the morning. Rudy needs a ride home.'; } },
    ],
  },
  {
    id: 'rudy-equity', needs: 'bank', who: 'rudy', title: 'Rudy sold his coins early', when: (s) => s.month >= 7 && !hasPartner(s, 'rudy') && soldShare(s) <= MOST_SOLD - 0.2,
    text: '"I\'ve got $6,000 and nobody to give it to. I don\'t want it *back!* I just want 20% of the business. We\'d be partners! I\'ve already had shirts made."',
    choices: [
      { label: 'Sell him 20%', hint: '$6,000 now. He gets a slice of every profit', run: (s) => { sellShare(s, 'rudy', 0.2, 6000, 'Rudy buys in', "No interest and no repayments. The price is a fifth of everything you ever build. If you do well, that's the most expensive money there is."); lean(s, 'gambler'); return 'The shirts say "CO-FOUNDER". He wears one to a funeral.'; } },
      { label: 'Ask for a loan instead', hint: '$3,000 at 10%. You keep all of it', run: (s) => { lean(s, 'builder'); addLoan(s, { id: 'rudy', label: "Rudy's loan", balance: 3000, rate: 0.1, payment: paymentFor(3000, 0.1, 18) }, "A loan has to be paid back whatever happens, but it ends. Rudy's 20% never would have."); return '"A loan? Like a BANK?" He\'s thrilled. He gives you a pen on a chain.'; } },
      { label: 'Keep it in the family. By keeping him out', hint: 'No strings', run: () => 'He takes it well. He was already giving his pitch to the pigeons.' },
    ],
  },
  {
    id: 'rudy-buyback', who: 'rudy', title: 'Rudy found something shinier', followUp: true, when: (s) => hasPartner(s, 'rudy') && after('partner-rudy', 9)(s),
    text: '"Buddy. Partner. There\'s a guy with a submarine. I need cash. I\'ll sell you back my 20%, but I had it valued. By *me*."',
    choices: [
      { label: 'Buy him out at $9,000', hint: 'You own 100% again', cost: 9000, run: (s) => { endPartnership(s, 'rudy', 9000, "He put in $6,000 and left with $9,000 plus dividends. That's what selling a piece of a growing business costs."); lean(s, 'builder', 2); return 'He signs on a shirt. You are, once again, entirely your own fault.'; } },
      { label: 'Let him keep it', hint: 'He keeps taking his share', run: () => 'He sells one of the shirts to the submarine guy instead. He is still your partner.' },
    ],
  },
  {
    id: 'delphine-notes', who: 'delphine', title: 'Delphine has notes', followUp: true, when: (s) => hasPartner(s, 'delphine') && after('partner-delphine', 4)(s) && yours(s).length > 0,
    text: '"I own part of this, so I walked past it. Your prices are *shy*. Fifty cents more, today. I\'m not asking as a customer."',
    choices: [
      { label: 'Raise your prices by $0.50', hint: 'More on each sale, fewer sales', run: (s) => { for (const x of yours(s)) x.price += 0.5; lean(s, 'shark'); return 'She watches you change the board. "There," she says, to the board.'; } },
      { label: '"I run the company"', hint: 'She will remember that', run: (s) => { lean(s, 'builder'); return '"You run *most* of it," says Delphine, and orders nothing.'; } },
    ],
  },
  {
    id: 'lorraine-nephew', who: 'lorraine', title: 'About my other nephew', followUp: true, when: (s) => hasPartner(s, 'lorraine') && after('partner-lorraine', 4)(s) && yours(s).length > 0,
    text: '"Partners help each other, sweetheart. My *other* nephew needs a job. He\'s got a *lovely* phone manner. He does not have a phone."',
    choices: [
      { label: 'Find him something', hint: 'One more on the crew, for a one-time $400', cost: 400, run: (s) => { spend(s, "Training Lorraine's nephew", 400, 'A favor with a price tag. An owner can ask for things a lender never could.'); yours(s)[0]!.staff += 1; lean(s, 'champion'); return 'He shows up on time, which surprises everyone, mostly him.'; } },
      { label: 'Say the cart is full', hint: 'The cart is not full', run: (s) => { rep(s, -3); return '"Full," says Lorraine, looking at all the space. By Friday the whole street has heard.'; } },
    ],
  },
  {
    id: 'zane-pivot', who: 'zane', title: 'Zane wants to pivot', followUp: true, when: (s) => hasPartner(s, 'zane') && after('partner-zane', 4)(s),
    text: '"Partner. Partner! What if the hot dog… is the *app?* I\'ve made a logo. It\'s a circle. It cost $900, and I\'ve sent you the invoice."',
    choices: [
      { label: 'Put the circle on everything', hint: '$900. People will talk', cost: 900, run: (s) => { spend(s, "Zane's circle", 900, 'You own the company, but not alone. Sometimes the bill is for someone else\'s idea.'); buzz(s, 0.5); lean(s, 'gambler'); return 'Nobody knows what the circle means. Everybody comes to ask.'; } },
      { label: 'Return the invoice', hint: 'Keep the hot dog a hot dog', run: (s) => { lean(s, 'builder'); return 'He nods slowly. "Stealth mode," he whispers, and posts about it.'; } },
    ],
  },
  {
    id: 'insurance', needs: 'paper', who: 'gil', title: 'Gil Fenwick has seen things', when: (s) => s.month >= 3 && !s.insured,
    text: '"I\'m not here to scare you. But a man two streets over had a cart just like this. *Had.* For $110 a month, you\'d never have to think about raccoons."',
    choices: [
      { label: 'Get insured', hint: 'A small bill every month. It grows with you', run: (s) => { s.insured = true; remember(s, 'insured'); return 'He shakes your hand with both of his. "I hope we never speak again," he says, warmly.'; } },
      { label: 'Bet Gil there are no raccoons', hint: 'You get insured, and he pays the first year', only: ['gambler', 1], run: (s) => { s.insured = true; remember(s, 'insured'); lean(s, 'gambler'); earn(s, 'Gil loses a bet', 1320, 'Twelve months of insurance, paid by the man who sold it.'); return 'He has never been offered a bet before. He is delighted. He loses it on purpose.'; } },
      { label: 'Raccoons?', hint: 'No coverage, no cost', run: (s) => { lean(s, 'gambler'); remember(s, 'uninsured'); return '"Raccoons," he confirms, and leaves you a brochure. It is entirely photographs.'; } },
    ],
  },
  {
    id: 'raccoons', who: 'gil', title: 'Raccoons', followUp: true, when: (s) => (after('insured', 5)(s) || after('uninsured', 5)(s)) && s.month >= 8,
    text: 'They came at night. They were *organized*. The bun drawer is empty, the wiring is a nest, and one of them is wearing *your apron*.',
    choices: [
      { label: 'Assess the damage', hint: 'Deep breath', run: (s) => { remember(s, 'raccoons'); if (s.insured) return 'Damage: $1,900. Your share: nothing. Gil is there in an hour with a check and a net. The net was his own idea.'; const loss = surpriseBill(s, 'Raccoon damage', Math.min(1900, Math.max(400, Math.round(s.cash * 0.6))), 'This is what the $110 was for. Insurance looks like a waste in every month except one.'); return `$${loss.toLocaleString()} in repairs. The one in the apron looks you in the eye as you pay.`; } },
    ],
  },
  {
    id: 'refi', needs: 'bank', who: 'penelope', title: "You've been pre-approved", when: (s) => s.credit >= 50 && s.loans.some((l) => l.id === 'morty' && l.balance > 3000),
    text: '"Now that you clearly don\'t *need* our help, we\'d love to help. We\'ll swap Morty\'s 14% loan for one at 8%. There\'s a $300 fee, for the paper."',
    choices: [
      { label: 'Refinance', hint: '$300 fee, lower rate', cost: 300, run: (s) => { lean(s, 'builder'); const l = s.loans.find((x) => x.id === 'morty')!; spend(s, 'Refinancing fee', 300, 'You paid once to pay less every month.'); l.rate = 0.08; l.label = "Morty's debt (refinanced)"; l.payment = paymentFor(l.balance, 0.08, 42); remember(s, 'refinanced'); return 'Same debt, cheaper rent on the money. Penelope says "delighted" without moving her face.'; } },
      { label: "Don't touch it", hint: 'The devil you know', run: () => 'She closes the folder. It has your name on it. It has always had your name on it.' },
    ],
  },
  {
    id: 'festival-booth', who: 'edna', title: 'The Upper Lowside Fair', when: (s) => s.month >= 6,
    text: '"The knitting circle runs the fair now. There was a *vote*. It was unanimous, because I counted. A booth is $600, dear. Big crowd. Or no crowd. It depends on Harold\'s banjo."',
    choices: [
      { label: 'Take the booth', hint: '$600. Depends on the banjo', cost: 600, run: (s) => { spend(s, 'Fair booth', 600, 'Paid before you knew if anyone would come. Most business is this.'); const good = chance(s, 0.65); const got = good ? 2300 : 350; earn(s, 'Fair sales', got, good ? 'A great day, after food costs.' : 'A quiet day, after food costs. The booth fee was gone either way. Marge calls that a sunk cost.'); if (good) buzz(s, 0.3); return good ? 'Harold stays home. The fair is packed. $2,300 by sundown.' : 'Harold plays for six hours. You take $350 and a headache.'; } },
      { label: 'Skip it', hint: 'Not this year', run: () => 'You hear the banjo from three streets away. You may have made the right call.' },
    ],
  },
  {
    id: 'crisp-warning', needs: 'bank', who: 'penelope', title: 'A courtesy call', when: (s) => s.month >= 9 && equity(s) > 8000 && debt(s) > 0,
    text: '"We noticed you\'re successful. That makes us *nervous*. If you deposit $2,000 with us for six months, we\'ll give you $2,200 back, and I\'ll put in a good word upstairs."',
    choices: [
      { label: 'Lock up $2,000', hint: '10% in six months. You cannot touch it', cost: 2000, run: (s) => { s.receivables.push({ id: 'deposit', from: 'First Reluctant Bank', amount: 2200, due: s.month + 6 }); post(s, { label: 'Six-month deposit', cash: -2000, profit: 200, group: 'finance', why: 'You are the lender now. The interest is your reward for waiting, and for not being able to change your mind.' }); s.credit = clamp(s.credit + 10, 0, 100); lean(s, 'builder'); return 'You have lent money to a bank. Penelope almost smiles. Your credit improves.'; } },
      { label: 'Keep it liquid', hint: 'You might need it', run: () => '"Liquid," she repeats, writing it down as though it were a symptom.' },
    ],
  },
];

function invoice(s: State) {
  const r = s.receivables.find((x) => x.id === 'zane');
  if (!r) throw new Error('No Synrgy invoice outstanding');
  return r;
}

function sellHolding(s: State, id: string, price: number, label: string, why: string): void {
  const h = s.holdings.find((x) => x.id === id);
  if (!h) throw new Error(`Not holding ${id}`);
  s.holdings = s.holdings.filter((x) => x !== h);
  post(s, { label, cash: price, profit: price - h.book, group: 'investing', why });
}

const sellSynrgy = (s: State, price: number): void =>
  sellHolding(s, 'synrgy', price, price > 0 ? 'Sold Synrgy stock' : 'Synrgy went to zero', price > 0 ? 'The profit is what you got minus what it was on your books for.' : 'You were once owed $3,600 in actual money. Taking stock instead turned a slow payer into a no payer.');
