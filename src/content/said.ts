import type { State } from '../sim/types';

/** Something people say. A function when what they say depends on what you did. */
export type Said = string | ((s: State) => string);
export const say = (x: Said, s: State): string => (typeof x === 'string' ? x : x(s));
