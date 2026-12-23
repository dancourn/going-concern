import type { State } from './types';

export type Payday = 'loss' | 'small' | 'good' | 'huge';

/** How the month that just ended compares with the best of the year before it. */
export function payday(s: State): Payday {
  const profit = s.history.at(-1)!.profit, best = Math.max(0, ...s.history.slice(-13, -1).map((m) => m.profit));
  if (profit < 0) return 'loss';
  if (profit >= 1000 && profit >= best * 1.15) return 'huge';
  return profit >= best * 0.6 ? 'good' : 'small';
}
