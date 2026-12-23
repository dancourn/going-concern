import type { State } from './types';

/** Seeded so a save always replays the same way. */
export function random(s: State): number {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const chance = (s: State, p: number): boolean => random(s) < p;

export function pick<T>(s: State, items: readonly T[]): T {
  if (items.length === 0) throw new Error('pick() from an empty list');
  return items[Math.floor(random(s) * items.length)]!;
}

export function sample<T>(s: State, items: readonly T[], n: number): T[] {
  const pool = [...items];
  if (pool.length < n) throw new Error(`sample() wanted ${n} of ${pool.length}`);
  return Array.from({ length: n }, () => pool.splice(Math.floor(random(s) * pool.length), 1)[0]!);
}
