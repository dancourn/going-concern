import type { State } from '../sim/types';
import { QUIET } from '../sim/actions';
import { SITES } from './sites';
import { debt } from '../sim/books';
import { DISHES, climateIn } from './dishes';
import { dishesOpen, knows } from '../sim/menu';
import { nextPlot } from '../sim/estate';
import { calendarMonth } from '../sim/market';
import type { Unlock } from './levels';

export type Menu = 'shop' | 'lease' | 'rival' | 'paper' | 'money' | 'office' | 'ship' | 'report' | 'land' | 'exchange';
/** What the player can see right now. */
export interface View { s: State; menu: Menu | null; vision: boolean; busy: boolean; opened: boolean }

export interface Step {
  say: string;
  /** Said as a short list of pictures and lines. */
  points?: [pic: string, line: string][];
  /** What to light up. Leave out to speak over the whole city. */
  target?: string;
  /** A button that moves on. Without it, the player moves on by doing the thing. */
  next?: string;
  /** Lets the player use everything else too. */
  free?: boolean;
  ready: (v: View) => boolean;
  done?: (v: View) => boolean;
}
const map = (v: View): boolean => v.s.phase === 'plan' && !v.menu && !v.vision;

/** The whole game in four lines. Everyone sees it: at the end of the tour, or straight away if they skip it. */
export const BRIEF: [string, string][] = [
  ['key', "**Win back Morty's shops.** He had five. The Worthingtons took four."],
  ['hotdog', '**Tap your cart** and set a price. Then **end the month** to see how it sold.'],
  ['crown', '**Reach the goal** at the top. Each one is a step closer. Tap it to see **why**.'],
  ['coins', "**Don't run out of cash.** Rent and debt come due every month, busy or not."],
];

/** Marge walks you through your first real month. Skipping jumps to the last step. */
export const TOUR: Step[] = [
  { say: "I'm *Marge*. I did Morty's books for 31 years. He lost four shops, and we're getting them back. *First, this cart has to pay its way.*", next: "Let's go", ready: map },
  { say: "That's it, down there. *Tap your cart*.", target: '.pin.mine', ready: map, done: (v) => v.menu === 'shop' },
  { say: 'At $3 you sell out by noon. **Every day.** People would pay more. Tap *plus* a few times.', target: '.dial', ready: (v) => v.menu === 'shop', done: (v) => v.s.shops[0]!.price >= 4 },
  { say: 'Red pays for the food. **Green is yours**, and it still has to cover the rent.', target: '.split', next: 'Got it', ready: (v) => v.menu === 'shop' },
  { say: "That'll do. *Close up*, and let's see if they buy.", target: '.x', ready: (v) => v.menu === 'shop', done: (v) => !v.menu },
  { say: "This is your **goal**. There's only ever one, and each one gets us closer to the next shop. Tap it when you want to know why.", target: '.goal', next: 'Got it', ready: map },
  { say: 'Now *end the month* and see how you did.', target: '.deck .go', ready: map, done: (v) => v.s.phase !== 'plan' },
  { say: 'Every dollar that came or went is on here. *Tap any line* and it tells you why.', target: '.lines details', free: true, ready: (v) => v.menu === 'report', done: (v) => v.opened || v.s.phase !== 'report' },
  { say: 'So here\'s *the whole plan*.', points: BRIEF, next: "Let's get them back", ready: map },
];

export interface Tip { id: string; title: string; text: string; needs?: Unlock; when: (s: State) => boolean }
const bills = (s: State): number => s.shops.reduce((a, x) => a + x.rent, 0) + s.loans.reduce((a, l) => a + l.payment, 0) + 700;

/** Each one shows once, the first time it is true, and then lives in the notebook. Most urgent first. */
export const TIPS: Tip[] = [
  { id: 'trouble', needs: 'costa', title: 'Trouble back home', text: "Something is broken in the city you left, and it stays broken until you **sail back**. The ship tells you what it costs.", when: (s) => s.branches.some((b) => b.trouble) },
  { id: 'deputy', needs: 'costa', title: 'Now you pay for time', text: 'Your deputy keeps a slice of the profit. In return you get to be somewhere else. **That is what managers are for.**', when: (s) => s.branches.some((b) => b.months > 0) },
  { id: 'red-home', needs: 'costa', title: 'The other city is losing money', text: 'A deputy never shares a loss with you. Go back and find the shop that causes it.', when: (s) => s.branches.some((b) => b.sent < 0) },
  { id: 'boom', needs: 'paper', title: 'Look at the street', text: 'Gold in the air and people running? That is a **boom**. More customers, cheaper loans, and investors who overpay. It never lasts.', when: (s) => s.market.mood === 'boom' },
  { id: 'crash', needs: 'paper', title: 'Hear those phones?', text: "That's a **crash**. Fewer customers and pricier loans, but shares are cheap to buy back.", when: (s) => s.market.mood === 'crash' },
  { id: 'tight', title: 'Cash is tight', text: "You may not have enough for next month's bills. Bills come due even when sales don't.", when: (s) => s.cash < bills(s) && s.month > 1 },
  { id: 'loss', title: 'That was a loss', text: 'One bad month is weather. Find the biggest red line on the receipt before you change anything.', when: (s) => (s.history.at(-1)?.profit ?? 0) < 0 },
  { id: 'queue', needs: 'crew', title: 'People leave hungry', text: "They wanted to buy and you couldn't serve them. More hands would help. So would a higher price.", when: (s) => s.shops.some((x) => x.last && x.last.turnedAway > x.last.sold * 0.15) },
  { id: 'idle', needs: 'crew', title: 'The kitchen is bored', text: "You can make far more than you sell. You're paying for that spare room every month.", when: (s) => s.shops.some((x) => x.last && x.last.sold < x.last.capacity * 0.6) },
  { id: 'alone', needs: 'managers', title: "Nobody's in charge", text: "One of your shops has no manager, and you can't be in two places. It runs at 75%.", when: (s) => s.shops.some((x) => x.site !== s.ownerAt && !x.manager) },
  { id: 'owed', needs: 'visitors', title: 'Owed is not paid', text: "You've earned that money, but you can't spend it until it lands. Plan around the gap.", when: (s) => s.receivables.length > 0 },
  { id: 'burned', needs: 'paper', title: 'You believed the wrong one', text: 'It happens. Before you pick a story, look at how often its reporter was **right**. If nobody good wrote this month, **pick none**. That costs nothing.', when: (s) => s.memories['bad-tip'] !== undefined },
  { id: 'sample', needs: 'paper', title: 'Three stories prove little', text: 'Being right 2 times out of 3 can be luck. **9 out of 12** almost never is. A longer bar means more stories, so you can trust it more.', when: (s) => s.memories['good-tip'] !== undefined },
  { id: 'byline', needs: 'paper', title: 'Read who wrote it', text: 'Three stories a month, and some come true. Pick one and get ready: if it comes true, you **earn money**. If not, you lose some. Pick the reporter who is **right most often**.', when: () => true },
  { id: 'tastes', needs: 'menu', title: 'Try something', text: 'This street loves one of those dishes. Nobody knows which. **Sell it for a month** or **ask around**, and a heart shows up when you find it.', when: (s) => s.shops.some((x) => dishesOpen(s).filter((d) => knows(s, x.site, d)).length < 3) },
  { id: 'crazed', needs: 'menu', title: 'The city has a craving', text: 'Everybody wants the same thing all of a sudden. Whoever sells it can charge more, **while it lasts**.', when: (s) => s.craze !== null },
  { id: 'season', needs: 'menu', title: 'Wrong weather', text: 'One of your stands sells something for the other half of the year. Look for the note under each dish.', when: (s) => s.shops.some((x) => climateIn(DISHES[x.dish].climate, calendarMonth(s.month)) < 0.8) },
  { id: 'grass', needs: 'land', title: 'Grass earns nothing', text: 'You can afford the next plot of land. Tap the **sheep**. What do you need most: customers, cheaper food, or steady money?', when: (s) => nextPlot(s) !== null && s.cash > nextPlot(s)! * 1.5 },
  { id: 'fright', needs: 'exchange', title: 'Everybody is selling', text: 'When people are scared they sell their shares for less than they\'re worth. That\'s a good time to buy, if you kept some **cash**.', when: (s) => s.market.mood === 'crash' },
  { id: 'fade', needs: 'ads', title: 'Buzz fades', text: 'Advertising loses nearly half its pull each month. Make sure you can serve the crowd it brings.', when: (s) => s.shops.some((x) => x.buzz > 1.12) },
  { id: 'taste', needs: 'suppliers', title: 'Word gets around', text: 'Your reputation is slipping. Cheap ingredients save money today and lose regulars tomorrow.', when: (s) => s.shops.some((x) => x.reputation < 38) },
  { id: 'cold', needs: 'crew', title: 'Winter is coming', text: 'Fewer people walk past in the cold. Rent stays exactly as warm as before.', when: (s) => calendarMonth(s.month) === 10 },
  { id: 'harvest', needs: 'costa', title: 'Summer is not a raise', text: "This is the best it gets. Half of it belongs to **January**, so don't sign anything in July that you can't pay in winter.", when: (s) => s.city === 'costa' && [5, 6, 7].includes(calendarMonth(s.month)) },
  { id: 'dead', needs: 'shutter', title: 'Pull the shutter down', text: 'Some of your shops are too quiet to pay their crew. **Closing** costs half the rent, and nothing else.', when: (s) => s.shops.some((x) => x.shut === null && SITES[x.site].season[calendarMonth(s.month)]! < QUIET) },
  { id: 'opposite', needs: 'port', title: 'Opposites help', text: 'Cruise ships come when the beach is empty. Own both and your year gets **flat**, which is the nicest thing a year can be.', when: (s) => s.city === 'costa' },
  { id: 'setaside', needs: 'tax', title: 'That isn\'t all yours', text: 'A fifth of your profit belongs to Walter, and you hold less than that in cash. He comes in **April**.', when: (s) => s.taxable > 0 && s.cash < s.taxable * 0.2 },
  { id: 'slices', needs: 'pitch', title: 'Partners eat first', text: 'You paid dividends this month. A loan ends one day. A share is paid **every** month you do well.', when: (s) => s.partners.length > 0 && s.history.length > 0 && s.memories['pitch'] !== s.month },
  { id: 'payoff', needs: 'bank', title: 'Debt has a price', text: 'Paying off a 14% loan early is like earning 14%, with no risk at all.', when: (s) => debt(s) > 0 && s.cash > debt(s) },
];

export const HELP: Record<Menu, string> = {
  shop: 'Set your **price** with plus and minus. The bar shows what is left after ingredients. More **pages** appear here as you level up. Tap a choice to weigh it up, then **lock it in**. That uses one of your three monthly **moves**.',
  lease: 'A new shop earns more, but its **rent is due every month**, busy or not. The price to open covers equipment you will own.',
  rival: 'Chip watches what works for you, then copies it. He takes the most customers when he beats you on **both** price and quality. Sell more than **8 for every 5** of his, and he counts the month as lost. Five in a row and he leaves.',
  paper: 'These three stories say what *might* happen this month. Pick one to get ready for. **If it comes true, you earn money. If not, you lose some.** Next to each name you see how often that reporter was right. If nobody is right often, pick none. It uses no move.',
  money: "What you **own**, minus what you **owe**, is your net worth. You can also borrow here, pay loans off early, and see who else owns a slice.",
  office: 'Your mementos, your reputation and every tip I have given you. **Reputation** opens some doors and shuts others.',
  ship: 'You can only be in one city at a time. Leave a **manager** in charge and they run everything there, keep a share, and send you the rest every month. If something breaks, they call.',
  land: 'Six plots, six decisions. Some buildings **earn money**, others make **every stand better**. A plot costs more each time, so think before you plant.',
  exchange: 'Prices drift back to what a company is really worth, so a line that **sank for no reason** often climbs again. Buying and selling takes no moves. The broker limits how much you put in one place.',
  report: '**Profit** is what you earned. **Cash change** is what moved in the bank. Loans, equipment and unpaid invoices are why the two differ.',
};
