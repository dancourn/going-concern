import type { State } from './types';
import { LIVING } from './game';
import { trade } from './market';

export type FlowId = 'customers' | 'supplier' | 'rent' | 'wages' | 'bank' | 'living' | 'partners' | 'kept';

/** One month of money, by who it comes from and who it goes to. Uses last month where there was one. */
export function flows(s: State): Record<FlowId, number> {
  const months = s.shops.map((x) => x.last ?? trade(s, x, [])), sum = (of: (m: (typeof months)[number]) => number): number => months.reduce((a, m) => a + of(m), 0);
  const customers = sum((m) => m.sales), supplier = sum((m) => m.ingredients), rent = sum((m) => m.rent), wages = sum((m) => m.wages + m.managerPay);
  const bank = s.loans.reduce((a, l) => a + Math.min(l.payment, l.balance), 0), earned = customers - supplier - rent - wages - LIVING;
  const partners = Math.round(Math.max(0, earned) * s.partners.reduce((a, p) => a + p.share, 0) * 0.5);
  return { customers, supplier, rent, wages, bank, living: LIVING, partners, kept: earned - bank - partners };
}
