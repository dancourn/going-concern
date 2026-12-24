import type { SiteId, State } from '../sim/types';
import { allShops } from '../sim/books';
import { isOpen } from './levels';

/** The shops Morty lost, and the one he never got to open. Winning them back is what the game is about. */
export interface Lost { site: SiteId; short: string; back: string }
export const MORTYS: Lost[] = [
  { site: 'corner', short: 'Cart', back: 'It was always his.' },
  { site: 'station', short: 'Kiosk', back: "The Worthingtons took this one first. They never even changed the locks. *Morty's key still works.*" },
  { site: 'plaza', short: 'Truck', back: "They had painted a logo over his name. It comes off with hot water, an afternoon, and *most of Edna's opinions*." },
  { site: 'stadium', short: 'Stadium', back: 'Somebody hid his old sign in the boiler room, behind the mops. You plug it in. *It still lights up.*' },
  { site: 'diner', short: 'Diner', back: "Marge sits down in the corner booth and says nothing for a while. *That's all five*, kid. He had them for one summer. You get to keep them." },
  { site: 'pier', short: 'Shop Six', back: 'The shutters go up for the first time. He signed away everything he had for this view. *It was worth looking at.*' },
];
export const lostShop = (site: SiteId): Lost | undefined => MORTYS.find((x) => x.site === site);
/** Nobody mentions the sixth until there is a way to get there. */
export const known = (s: State): Lost[] => MORTYS.filter((x) => x.site !== 'pier' || isOpen(s, 'costa'));
export const isBack = (s: State, site: SiteId): boolean => allShops(s).some((x) => x.site === site);
