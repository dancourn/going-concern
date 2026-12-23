import type { State } from './types';

export type Payday = 'loss' | 'small' | 'good' | 'huge';

/** How the month that just ended compares with the best of the year before it. Only what the shops made counts. */
export function payday(s: State): Payday {
  const made = s.history.at(-1)!.made, best = Math.max(0, ...s.history.slice(-13, -1).map((m) => m.made));
  if (made < 0) return 'loss';
  if (made >= 1000 && made >= best * 1.15) return 'huge';
  return made >= Math.max(500, best * 0.6) ? 'good' : 'small';
}
