import type { State } from '../sim/types';
import { debt, netWorth } from '../sim/books';

export type Glyph = 'coin' | 'chart' | 'down' | 'hand' | 'bank' | 'door' | 'tie' | 'gavel' | 'clock' | 'chain' | 'sun' | 'trophy' | 'paper' | 'mask' | 'rocket' | 'pie' | 'star' | 'phoenix' | 'link' | 'crown';

export interface First { id: string; title: string; glyph: Glyph; story: string; lesson: string; concept: string; when: (s: State) => boolean }

const has = (key: string) => (s: State): boolean => s.memories[key] !== undefined;
const months = (s: State) => s.history;

export const FIRSTS: First[] = [
  { id: 'dollar', title: 'First dollar', glyph: 'coin', story: 'Slightly mustardy. Framed anyway.', concept: 'Margin', lesson: 'What you keep on each sale after its ingredients. Everything else you do is paid for out of that gap.', when: (s) => months(s).length >= 1 },
  { id: 'profit', title: 'First profitable month', glyph: 'chart', story: 'You read the number to a pigeon.', concept: 'Break-even', lesson: 'Rent and wages come first. Once enough sales cover them, every hot dog after that is yours.', when: (s) => months(s).some((h) => h.profit > 0) },
  { id: 'loss', title: 'First loss', glyph: 'down', story: 'Marge patted your shoulder. Once.', concept: 'Fixed costs', lesson: "Some bills don't shrink when sales do. That's why a slightly bad month can feel like a very bad one.", when: (s) => months(s).some((h) => h.profit < 0) },
  { id: 'hire', title: 'First hire', glyph: 'hand', story: 'Dev brought his own tongs.', concept: 'Capacity', lesson: 'Staff cost the same busy or idle, so hire for a queue you have, not one you hope for.', when: (s) => s.shops.some((x) => x.staff > 0) },
  { id: 'loan', title: 'First loan', glyph: 'bank', story: 'The pen was on a chain. You were not.', concept: 'Leverage', lesson: 'Borrowing makes good decisions bigger and bad ones bigger too. The payment is due either way.', when: has('took-loan') },
  { id: 'second', title: 'Second location', glyph: 'door', story: 'The ribbon was a string of sausages.', concept: 'Investment', lesson: "Opening a shop isn't a loss. You swapped cash for something that should earn more cash.", when: (s) => s.shops.length >= 2 },
  { id: 'manager', title: 'First manager', glyph: 'tie', story: 'You went home at 5. You stared at a wall.', concept: 'Delegation', lesson: "You can't be in two places. A manager's salary buys back your scarcest asset, your attention.", when: (s) => s.shops.some((x) => x.manager !== null) },
  { id: 'court', title: 'First legal trouble', glyph: 'gavel', story: 'The sketch artist was unkind.', concept: 'Hidden liabilities', lesson: "A shortcut can sit off the books for months. It's still a debt.", when: has('sued') },
  { id: 'paid', title: 'First invoice paid', glyph: 'clock', story: 'You kept the envelope.', concept: 'Working capital', lesson: 'Money owed to you looks great on paper and pays no bills. The wait between doing the work and being paid has to be funded by someone.', when: (s) => has('got-paid')(s) || has('factored')(s) },
  { id: 'paper-loss', title: 'Profit up, cash down', glyph: 'mask', story: 'You read the page twice. So did Marge.', concept: 'Profit vs. cash', lesson: 'A month can be profitable and still leave you poorer in the bank: loans, equipment and unpaid invoices all sit between the two.', when: (s) => months(s).some((h, i) => i > 0 && h.profit > 0 && h.cash < months(s)[i - 1]!.cash) },
  { id: 'debt-free', title: 'Debt free', glyph: 'chain', story: "Morty's IOU, burned in Morty's ashtray.", concept: 'Solvency', lesson: 'With nothing owed, a bad month is only a bad month.', when: (s) => debt(s) === 0 },
  { id: 'above-water', title: 'Above water', glyph: 'sun', story: "Worth more than nothing. It's official.", concept: 'Net worth', lesson: 'Everything you own minus everything you owe. You can have cash in hand and still be below zero.', when: (s) => netWorth(s) > 0 },
  { id: 'beat-chip', title: "FRÄNK's umlaut", glyph: 'trophy', story: 'It fell off his sign. You caught it.', concept: 'Competitive advantage', lesson: "Beating a rival is easy to copy. Being hard to copy is what lasts, and he's already copying.", when: (s) => s.rival.defeats > 0 },
  { id: 'tip', title: 'The tip that was true', glyph: 'paper', story: 'Clipped from page two, below a horoscope.', concept: 'Signal and noise', lesson: "Most news isn't information. Notice who says it, and how often they've been right.", when: has('good-tip') },
  { id: 'jackpot', title: 'The jackpot', glyph: 'rocket', story: 'You told everyone. Everyone asked for a loan.', concept: 'Survivorship', lesson: "You hear from the winners because the others stopped talking. One good bet isn't a method.", when: has('jackpot') },
  { id: 'wipeout', title: 'Worth exactly zero', glyph: 'down', story: 'Printed out, for the irony.', concept: 'Speculation', lesson: 'If an asset earns nothing, its price is only what the next buyer believes.', when: has('wipeout') },
  { id: 'partner', title: 'The CO-FOUNDER shirt', glyph: 'pie', story: 'Extra large. He had forty made.', concept: 'Equity', lesson: "Selling a share costs nothing today and a slice of everything after. Debt ends. Equity doesn't.", when: has('partner-rudy') },
  { id: 'own-supplier', title: "Sal's keys", glyph: 'link', story: 'Also a photo of a pig named Contessa.', concept: 'Vertical integration', lesson: "Own your supplier and their margin becomes yours. So do their problems.", when: has('own-sal') },
  { id: 'tax', title: 'First tax return', glyph: 'paper', story: 'Walter Quill nodded. Once. Marge saw it.', concept: 'Deductions', lesson: "A business cost lowers the profit that gets taxed. It doesn't lower the tax by the same amount.", when: has('tax') },
  { id: 'tv', title: 'As seen on The Deep End', glyph: 'star', story: 'You kept the visitor badge.', concept: 'Valuation', lesson: 'Asking $10,000 for 10% says the whole company is worth $100,000. Every offer is really an argument about that number.', when: has('tv-deal') },
  { id: 'poker', title: 'Read them like a menu', glyph: 'mask', story: 'You left with their money and a mint.', concept: 'Expected value', lesson: "A good bet can lose and a bad one can win. What matters is whether you'd take it a hundred times.", when: has('poker-win') },
  { id: 'fold', title: 'Walked away', glyph: 'hand', story: 'Nobody clapped. They should have.', concept: 'Sunk cost', lesson: "What's already in the pot isn't yours any more. The only question is what the next chip buys.", when: has('folded') },
  { id: 'repo', title: 'Outran the truck', glyph: 'link', story: "Lou waved. He's nice about it.", concept: 'Liquidity', lesson: 'You can own plenty and still be unable to pay on Tuesday. Things you can sell slowly are worth less in a hurry.', when: has('repo-saved') },
  { id: 'phoenix', title: 'The restructuring', glyph: 'phoenix', story: 'Marge kept the soup bowl.', concept: 'Restructuring', lesson: 'Lenders accept a loss when chasing you costs more. You survive, and the next loan costs you extra.', when: has('restructured') },
  { id: 'hundred', title: 'Six figures', glyph: 'crown', story: 'You checked the zeroes with a ruler.', concept: 'Compounding', lesson: 'Profit that goes back in earns its own profit. Slow, slow, slow, then this.', when: (s) => netWorth(s) >= 100000 },
];
