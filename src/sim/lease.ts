import type { SiteId, State, Trap } from './types';

/** Whether you signed this at Shop Six. What it does to you is wherever it bites. */
export const bound = (s: State, site: SiteId, trap: Trap): boolean => site === 'pier' && s.memories[`signed-${trap}`] !== undefined;
/** What the pier's rent grows by every January, if you let it. */
export const REVIEW = 0.16;
/** What every other landlord does each January. Prices rise, and nobody asks you. */
export const USUAL = 0.08;
/** What part of the pier's sales is his, if you let it. */
export const TOLL = 0.1;
/** How much closer the tow truck starts, if you vouched for the rent yourself. */
export const VOUCHED = 2;
