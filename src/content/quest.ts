import type { SiteId, State } from '../sim/types';
import { allShops } from '../sim/books';
import { OWN_NAME, chapterAt } from './chapters';
import { isOpen } from './levels';

/** The shops your uncle lost. Winning them back is what the first half of the game is about. */
export interface Lost { site: SiteId; short: string; back: string }
export const MORTYS: Lost[] = [
  { site: 'corner', short: 'Cart', back: 'You had this one from the start.' },
  { site: 'station', short: 'Kiosk', back: "This is the first shop the Worthingtons took from your uncle. They never changed the locks. *His old key still works.*" },
  { site: 'plaza', short: 'Truck', back: "There's a Worthington logo on the side. You scrub it off with hot water, and Edna tells you which spots you missed. *It's yours now.*" },
  { site: 'stadium', short: 'Stadium', back: 'On game day you sell out before the game even starts. *A fan asks for your autograph.* On a napkin, but still.' },
  { site: 'diner', short: 'Diner', back: "Marge sits down in the corner booth and cries a little. *That's all five shops.* Your uncle had them for one summer. You get to keep them." },
];
export const lostShop = (site: SiteId): Lost | undefined => MORTYS.find((x) => x.site === site);
export const isBack = (s: State, site: SiteId): boolean => allShops(s).some((x) => x.site === site);

/** One thing on the board in the office, and whether it is done. */
export interface Mark { id: string; short: string; done: (s: State) => boolean }
export interface Board { name: string; marks: Mark[] }
export const FIVE: Board = { name: "Your uncle's five shops", marks: MORTYS.map((x) => ({ id: x.site, short: x.short, done: (s) => isBack(s, x.site) })) };
/** Your own list, in your own chalk. Nobody lost any of these. */
export const OWN: Board = { name: 'Your own list', marks: [
  { id: 'cover', short: 'Famous', done: (s) => isOpen(s, 'costa') },
  { id: 'costa', short: 'Costa', done: (s) => isOpen(s, 'seasons') },
  { id: 'winter', short: 'Winter', done: (s) => isOpen(s, 'hotel') },
  { id: 'pier', short: 'Shop Six', done: (s) => isBack(s, 'pier') },
  { id: 'chair', short: '25%', done: (s) => isOpen(s, 'board') },
  { id: 'door', short: '51%', done: (s) => isOpen(s, 'crown') },
] };
/** What you are working through right now. Once the five are back, the page turns. */
export const boardOf = (s: State): Board => (chapterAt(s.level) >= OWN_NAME ? OWN : FIVE);
