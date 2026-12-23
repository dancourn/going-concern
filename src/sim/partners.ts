import { CAST } from '../content/cast';
import { optimism } from './market-mood';
import { remember } from './wire';
import type { CharacterId } from '../content/cast';
import { equity, post } from './books';
import type { State } from './types';

/** What each investor brings, besides money. Rudy brings shirts. */
export type Investor = 'delphine' | 'lorraine' | 'zane';
export const INVESTORS: Record<Investor, { perk: string; wants: string; taste: number }> = {
  delphine: { perk: 'Your ingredients cost 6% less', wants: 'She wants real numbers.', taste: 0.9 },
  lorraine: { perk: 'Rent is 12% lower everywhere', wants: 'She wants a plan.', taste: 1 },
  zane: { perk: 'He posts about you, so more people come', wants: 'He wants a vision.', taste: 1.2 },
};

/** Nobody can own so much that it stops being your company. */
export const MOST_SOLD = 0.49;
export const hasPartner = (s: State, who: CharacterId): boolean => s.partners.some((p) => p.who === who);
export const soldShare = (s: State): number => s.partners.reduce((a, p) => a + p.share, 0);

/** What a buyer would pay for all of it: two years of recent profit, plus what it owns after debts. In a boom, people pay more for the same thing. */
export function valuation(s: State): number {
  const recent = s.history.slice(-3), average = recent.length === 0 ? 0 : recent.reduce((a, h) => a + h.profit, 0) / recent.length;
  return Math.max(2000, Math.round(((Math.max(0, average) * 24 + Math.max(0, equity(s))) * optimism(s)) / 500) * 500);
}

export const buyBackPrice = (s: State, who: CharacterId): number => {
  const p = s.partners.find((x) => x.who === who);
  if (!p) throw new Error(`${who} owns nothing`);
  return Math.round((valuation(s) * p.share * 1.1) / 50) * 50;
};

export function sellShare(s: State, who: CharacterId, share: number, cash: number, label: string, why: string): void {
  if (hasPartner(s, who)) throw new Error(`${who} is already a partner`);
  if (soldShare(s) + share > MOST_SOLD) throw new Error('Too much of the company would be sold');
  s.partners.push({ who, share });
  s.memories[`partner-${who}`] = s.month;
  remember(s, 'partner-in', CAST[who].name.toUpperCase());
  post(s, { label, cash, capital: cash, group: 'finance', why });
}

export function endPartnership(s: State, who: CharacterId, price: number, why: string): void {
  if (!hasPartner(s, who)) throw new Error(`${who} owns nothing`);
  if (s.cash < price) throw new Error(`Needs $${price}, have $${s.cash}`);
  s.partners = s.partners.filter((p) => p.who !== who);
  remember(s, 'bought-back', CAST[who].name.toUpperCase());
  post(s, { label: 'Bought back a share', cash: -price, capital: -price, group: 'finance', why });
}
