import { remember } from './wire';
import type { Lead } from '../content/news';
import type { RivalLesson, SiteId, State } from './types';
import { clamp, fairPrice } from './market';
import { isOpen } from '../content/levels';
import { pick } from './rng';

const MIN_PRICE = 3.75;
/** Every strength costs him another: cheap means worse, better means dearer, loud isn't free. */
const LESSONS: Record<RivalLesson, { apply: (s: State) => void; news: Lead }> = {
  price: {
    apply: (s) => { s.rival.price = Math.max(MIN_PRICE, s.rival.price - 0.6); s.rival.quality = Math.max(35, s.rival.quality - 10); },
    news: ['FRÄNK finds cheaper sausage, slashes prices', 'Chip Worthington, undercut by a cart, "will not be undercut by a cart".', 'chip'],
  },
  quality: {
    apply: (s) => { s.rival.quality = Math.min(92, s.rival.quality + 7); s.rival.price += 0.8; },
    news: ['FRÄNK poaches chef from restaurant with tablecloths', 'Worthington has been "tasting the competition". He finished it.', 'chip'],
  },
  buzz: {
    apply: (s) => { for (const site of openSites(s)) s.rival.reach[site] = clamp(s.rival.reach[site] + 0.2, 0, 1); s.rival.price += 0.3; },
    news: ['FRÄNK hires marching band, indefinitely', 'Worthington credits "a certain cart" for teaching him the value of noise.', 'chip'],
  },
};

const openSites = (s: State): SiteId[] => (Object.keys(s.rival.reach) as SiteId[]).filter((k) => s.rival.reach[k] > 0);

/** Where the player is beating him hardest right now. That's what he copies. */
function biggestThreat(s: State): RivalLesson {
  const shop = s.shops[0]!;
  const priceGap = s.rival.price - shop.price;
  const qualityGap = (fairPrice(shop.reputation, shop.site) - fairPrice(s.rival.quality, shop.site)) * 1.2;
  const buzzGap = (shop.buzz - 1) * 3;
  const best = Math.max(priceGap, qualityGap, buzzGap);
  return best === priceGap ? 'price' : best === qualityGap ? 'quality' : 'buzz';
}

/** Runs once at the start of each month. Returns front-page news when he does something. */
export function rivalMove(s: State): Lead | null {
  const r = s.rival;
  if (!isOpen(s, 'rival') || s.city !== 'lowside') return null; // he has never left town
  if (s.memories['chip-arrived'] === undefined) {
    remember(s, 'chip-arrived');
    r.reach.corner = 0.55;
    return ['FRÄNK opens "elevated tube experience" on the Corner', 'Heir Chip Worthington: "Hot dogs deserve better than carts." He then got into a car he called "the car".', 'chip'];
  }
  if (r.returnsOn !== null) {
    if (s.month < r.returnsOn) return null;
    r.returnsOn = null;
    r.reach.corner = Math.min(1, 0.6 + r.defeats * 0.15);
    r.price = 5.2;
    r.quality = Math.min(76, r.quality + 5);
    return ['HE\'S BACK: FRÄNK reopens on the Corner', `Worthington kept a list of everything the cart did right. He has laminated it.`, 'chip'];
  }
  if (openSites(s).length === 0) return null;
  if (r.losingStreak >= 5) {
    r.defeats += 1;
    r.grudge += 1;
    r.losingStreak = 0;
    r.returnsOn = s.month + 4 + 2 * r.defeats;
    for (const site of openSites(s)) r.reach[site] = 0;
    return ['FRÄNK shutters stands after five bad months', 'Worthington seen carrying his own sign to a car. "This isn\'t over," he told the sign.', 'chip'];
  }
  if (s.month % 9 === 0) {
    const targets = s.shops.map((x) => x.site).filter((x) => r.reach[x] === 0);
    if (targets.length > 0) {
      const site = pick(s, targets);
      r.reach[site] = Math.min(1, 0.45 + r.grudge * 0.1);
      return ['FRÄNK follows cart across town', 'Worthington denies "copying", asks reporter where the cart is going next.', 'chip'];
    }
  }
  if (s.month % 4 === 0) {
    const lesson = biggestThreat(s);
    LESSONS[lesson].apply(s);
    r.lessons.push(lesson);
    return LESSONS[lesson].news;
  }
  return null;
}

/** Called after trading: did he lose to you this month? */
export function scoreRival(s: State, yourSales: number, hisSales: number): void {
  if (openSites(s).length === 0 || s.city !== 'lowside') return;
  s.rival.losingStreak = yourSales > hisSales * 1.6 ? s.rival.losingStreak + 1 : 0;
}
