import type { Entry, FlowId, Loan, Shop, State } from './types';

type Posting = Pick<Entry, 'label' | 'why' | 'group'> & Partial<Pick<Entry, 'cash' | 'profit' | 'capital' | 'flow'>>;

/** The only function allowed to change cash. */
export function post(s: State, p: Posting): void {
  const entry: Entry = { cash: 0, profit: 0, capital: 0, flow: null, ...p };
  for (const v of [entry.cash, entry.profit, entry.capital]) {
    if (!Number.isInteger(v)) throw new Error(`Ledger entry "${p.label}" is not whole dollars: ${v}`);
  }
  s.cash += entry.cash;
  s.ledger.push(entry);
}

export const spend = (s: State, label: string, amount: number, why: string): void =>
  post(s, { label, cash: -amount, profit: -amount, why, group: 'other' });

/** A bill you didn't see coming. It takes what you have and no more, and returns what that was. */
export function surpriseBill(s: State, label: string, amount: number, why: string): number {
  const bill = Math.min(amount, s.cash);
  spend(s, label, bill, why);
  return bill;
}

export const earn = (s: State, label: string, amount: number, why: string): void =>
  post(s, { label, cash: amount, profit: amount, why, group: 'other' });

const sum = <T>(items: T[], f: (t: T) => number): number => items.reduce((a, t) => a + f(t), 0);

export const debt = (s: State): number => sum(s.loans, (l) => l.balance);
export const owedToYou = (s: State): number => sum(s.receivables, (r) => r.amount);
/** Your shops here and in the cities you left. */
export const allShops = (s: State): Shop[] => [...s.shops, ...s.branches.flatMap((b) => b.shops)];
export const equipment = (s: State): number => sum(allShops(s), (x) => x.equipment);
export const holdings = (s: State): number => sum(s.holdings, (h) => h.book);

/** Everything owned minus everything owed. */
export const equity = (s: State): number =>
  s.cash + owedToYou(s) + equipment(s) + holdings(s) - debt(s);

/** What outside investors own of the equity. Losses are not passed to them. */
export const investorsPart = (s: State): number => Math.round(Math.max(0, equity(s)) * s.partners.reduce((a, p) => a + p.share, 0));
export const netWorth = (s: State): number => equity(s) - investorsPart(s);

/** Last month's money, by who it came from and who it went to. */
export function lastFlows(s: State): Record<FlowId, number> {
  if (!s.flows) throw new Error('No month has ended yet');
  return s.flows;
}

export function paymentFor(balance: number, rate: number, months: number): number {
  const r = rate / 12;
  return Math.ceil((balance * r) / (1 - (1 + r) ** -months));
}

export function addLoan(s: State, loan: Loan, why: string): void {
  s.loans.push(loan);
  post(s, { label: `Borrowed: ${loan.label}`, cash: loan.balance, why, group: 'finance' });
}

/** Every lender wants more, over the same four years. */
export function addToRates(s: State, more: number): void {
  s.loans = s.loans.map((l) => ({ ...l, rate: l.rate + more, payment: Math.max(l.payment, paymentFor(l.balance, l.rate + more, 48)) }));
}

export function buyHolding(s: State, id: string, label: string, cost: number, why: string): void {
  s.holdings.push({ id, label, book: cost });
  post(s, { label: `Bought ${label}`, cash: -cost, why, group: 'investing' });
}
