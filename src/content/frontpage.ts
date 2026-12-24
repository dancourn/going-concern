import type { State, Trait } from '../sim/types';
import { allShops, debt } from '../sim/books';
import { rankOf } from '../sim/standing';
import type { Lead } from './news';

/** What the paper prints when it is about you. The first one that fits and hasn't been printed for the longest goes on the front. */
export interface AboutYou { id: string; when: (s: State) => boolean; leads: ((s: State) => Lead)[] }

const cash = (n: number): string => `$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
/** Something you did last month. The paper is always a day late. */
const did = (what: string) => (s: State): boolean => s.memories[what] === s.month - 1;
const last = (s: State) => s.history.at(-1)!;
const before = (s: State): number[] => s.history.slice(-13, -1).map((x) => x.made);
const sales = (s: State): number => allShops(s).reduce((a, x) => a + (x.last?.sales ?? 0), 0);
const known = (t: Trait) => (s: State): boolean => rankOf(s, t) >= 2;

/** Big news first: the ones at the top push the others off the page. */
export const NEWSWORTHY: AboutYou[] = [
  { id: 'took-over', when: did('took-over'), leads: [() => ['Hot dog owner buys Worthington Holdings', 'The company that owns half the town now belongs to somebody who started with one cart.', 'crown']] },
  { id: 'debt-free', when: (s) => s.firsts['debt-free'] === s.month - 1, leads: [() => ['Hot dog business pays off all its debt', 'No more monthly payments means more money stays in the bank. The bank says it will miss them.', 'penelope'], () => ['Local owner owes nobody a cent', 'With no loans to pay, one bad month is just one bad month.', 'bank']] },
  { id: 'repo-saved', when: did('repo-saved'), leads: [() => ['Hot dog owner stops the tow truck just in time', 'The business ran out of money, and the bank came for the cart. It was that close.', 'truck']] },
  { id: 'opened', when: did('opened-shop'), leads: [
    (s) => [`Hot dog business opens another shop, and now has ${allShops(s).length}`, 'More shops can earn more. They also mean more rent, every month.', 'key'],
    () => ['New hot dog shop opens its doors', 'It takes a few months before a new shop is known. Be patient, say its neighbors.', 'sign'],
    () => ['Hot dog business keeps growing', 'Another shop opened this month. The owner still washes the dishes.', 'hotdog'],
  ] },
  { id: 'closed', when: did('closed-shop'), leads: [() => ['Hot dog business closes one of its shops', 'Closing a shop that loses money is not failing. It is stopping the leak.', 'shutter'], () => ['One hot dog shop fewer in town', 'The last customer got the last hot dog for free.', 'letgo']] },
  { id: 'loss', when: (s) => s.history.length > 1 && last(s).made < 0, leads: [
    (s) => [`Hot dog business loses ${cash(last(s).made)} in a month`, 'It spent more than it earned. Rent and wages are usually the first place to look.', 'letgo'],
    () => ['Bad month for the hot dog business', 'Costs were higher than sales. One bad month is normal. Three in a row is a warning.', 'marge'],
    () => ['Hot dog owner loses money this month', 'The owner added it all up twice, just to be sure.', 'hotdog'],
    () => ['Local business has a month in the red', 'That means more money went out than came in. It happens to nearly everyone.', 'quill'],
  ] },
  { id: 'record', when: (s) => s.history.length > 6 && last(s).made > 1000 && last(s).made > Math.max(...before(s)) * 1.1, leads: [
    (s) => [`Best month yet: hot dog business makes ${cash(last(s).made)}`, 'Good months are the time to save a little for the bad ones.', 'coins'],
    () => ['Record month for the hot dog business', 'The owner celebrated with a hot dog.', 'cash'],
    () => ['Hot dog business is doing better than ever', 'We asked eleven customers why. All eleven had their mouths full.', 'hotdog'],
    (s) => [`${cash(last(s).made)} in one month, just from lunch`, 'Other restaurants are now asking how it is done.', 'gold'],
    () => ['Long lines at the hot dog business', 'It earned more last month than in any month of the past year.', 'photo-first'],
  ] },
  { id: 'fine', when: did('tax-fine'), leads: [() => ['Hot dog owner pays a tax fine', 'Tax man Walter Quill found costs that were not real business costs. He always finds them.', 'quill']] },
  { id: 'chip-loses', when: (s) => s.city === 'lowside' && s.rival.losingStreak >= 2, leads: [
    () => ['Hot dog cart beats FRÄNK again', 'Chip Worthington has now lost several months in a row. He blames the weather.', 'chip'],
    () => ['More people eat at the cart than at FRÄNK', 'A few more months like this, and Chip Worthington may have to leave.', 'chip'],
    () => ['FRÄNK is losing customers to its neighbor', 'Chip Worthington says he is not worried. He said it four times.', 'chip'],
  ] },
  { id: 'chip-wins', when: (s) => s.city === 'lowside' && s.shops.some((x) => x.last && s.rival.reach[x.site] > 0 && x.last.rivalTook > x.last.sold), leads: [
    () => ['FRÄNK sells more than the hot dog cart', 'Customers say FRÄNK is cheaper or better right now. The cart can fix both.', 'chip'],
    () => ['Chip Worthington wins the month', 'FRÄNK served more people than its rival. He gave himself a round of applause.', 'chip'],
  ] },
  { id: 'deep', when: (s) => sales(s) > 0 && debt(s) > sales(s) * 5, leads: [
    (s) => [`Hot dog business now owes ${cash(debt(s))}`, 'That is more than five months of sales. Loans cost money every month until they are gone.', 'penelope'],
    () => ['Hot dog business has a lot of debt', 'Paying some of it back early saves on interest, say people who learned it late.', 'bank'],
    () => ['Can the hot dog business pay back its loans?', 'It owes far more than it sells in a month. The bank is watching closely.', 'cash'],
  ] },
  { id: 'let-go', when: did('let-someone-go'), leads: [() => ['Hot dog business lets a worker go', 'Fewer wages to pay, but also fewer hands at lunchtime.', 'letgo'], () => ['Smaller crew at the hot dog business', 'The others now do the same work with one person less. They have noticed.', 'hire']] },
  { id: 'shut', when: did('shut-for-winter'), leads: [() => ['Hot dog shop closes until the crowds come back', 'A closed shop pays half the rent and no wages. Sometimes that is the best you can do.', 'shutter'], () => ['One hot dog shop takes the season off', 'There were not enough customers to pay for staying open.', 'calendar']] },
  { id: 'loan', when: did('took-loan'), leads: [() => ['Hot dog business borrows money from the bank', 'A loan is worth it if it earns more than it costs. We will see.', 'penelope'], () => ['Bank lends money to the hot dog business', 'It has to be paid back a little every month, with extra on top.', 'cash']] },
  { id: 'partner', when: did('partner-in'), leads: [() => ['Investor buys a part of the hot dog business', 'The owner gets cash today. The investor gets a share of the profit from now on.', 'handshake']] },
  { id: 'dish', when: did('new-dish'), leads: [
    () => ['Hot dog business adds something new to the menu', 'Every neighborhood likes something different. Finding out what is half the job.', 'edna'],
    () => ['Hot dog stand now sells something else, too', 'Some regulars are upset. They ordered two.', 'hotdog'],
  ] },
  { id: 'built', when: did('built'), leads: [() => ['Hot dog owner builds on the edge of town', 'The land was empty before, except for some sheep. The sheep have moved over.', 'sheep'], () => ['Building work starts on hot dog owner\'s land', 'It costs a lot today, and pays back a little every month.', 'works']] },
  { id: 'stake', when: did('stake'), leads: [() => ['Somebody is buying shares in Worthington Holdings', 'Owner Sterling Worthington says he is not worried. He looked worried.', 'sterling'], () => ['Hot dog owner now owns a bigger part of Worthington Holdings', 'Whoever holds more than half of the shares decides what the company does.', 'sterling']] },
  { id: 'poker', when: did('poker-win'), leads: [() => ['Hot dog owner wins big at cards', 'One of the most powerful people in town lost, and now owes a favor.', 'cards']] },
  { id: 'champion', when: known('champion'), leads: [() => ['Hot dog owner is the most loved person in town', 'People say it is because of how the crew is treated.', 'edna'], () => ['Everybody wants to thank the hot dog owner', 'Free lunches for neighbors were not forgotten.', 'heart']] },
  { id: 'shark', when: known('shark'), leads: [() => ['Hot dog owner is feared at the bargaining table', 'One landlord lowered the rent before anybody asked.', 'delphine'], () => ['Tough deals make the hot dog owner rich', 'And not very popular, say people who made those deals.', 'quill']] },
  { id: 'builder', when: known('builder'), leads: [() => ['Hot dog owner keeps on building', 'While others spend their profit, this one buys bricks.', 'works'], () => ['Hot dog owner known for things that last', 'It costs more at first and less later, says every builder ever.', 'school']] },
  { id: 'gambler', when: known('gambler'), leads: [() => ['Hot dog owner loves a risk', 'So far it has worked out. That is what everybody says until it doesn\'t.', 'coins'], () => ['Hot dog owner takes another big chance', 'Tip from our readers: never bet money you need for the rent.', 'cards']] },
  { id: 'good-tip', when: did('good-tip'), leads: [() => ['Our newspaper was right last month', 'One reader believed it, got ready, and made money. We are as surprised as you are.', 'paper'], () => ['Hot dog owner reads the paper, and it pays off', 'Knowing whom to believe is worth money.', 'paper']] },
  { id: 'bad-tip', when: did('bad-tip'), leads: [() => ['Our newspaper was wrong last month', 'We are sorry. Look at how often a reporter was right before you trust a story.', 'paper'], () => ['We made a mistake', 'We said something would happen, and it didn\'t. At least one reader lost money on it.', 'paper']] },
  { id: 'hoard', when: (s) => sales(s) > 0 && s.cash > sales(s) * 4, leads: [
    () => ['Hot dog business has a huge pile of cash', 'It is safe in the bank. It would earn more in a new shop.', 'gold'],
    () => ['Hot dog owner is rich, and still uses coupons', 'The money could also buy a better kitchen, say the cooks.', 'cash'],
  ] },
];
