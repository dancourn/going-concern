import type { CityId, Mods } from '../sim/types';

/** What you decided once, and live with ever since. Kept in `memories` under the same name. `line` is how the office remembers it. */
export interface Bond { line: string; mods: Partial<Mods>; city?: CityId }
export const BONDS: Record<string, Bond> = {
  'kept-name': { line: "It still says Morty's on the cart", mods: { rep: 6, passers: 0.97 } },
  rebranded: { line: 'You painted your own name on the cart', mods: { passers: 1.06, rep: -4 } },
  'licensed-name': { line: 'Somebody else sells socks with your name on them', mods: { rep: -2 } },
  'kept-crew': { line: 'The crew owns a slice of the grill', mods: { speed: 1.1, wages: 1.08, rep: 3 } },
  machines: { line: 'A machine flips the food at night', mods: { wages: 0.78, rep: -6 } },
  'sold-block': { line: "Edna's building is a gym for dogs now", mods: { rent: 0.86, rep: -5 } },
  'saved-block': { line: 'You stood on the steps with the neighbors', mods: { passers: 1.07, rent: 1.05 } },
  'told-truth': { line: 'You told the city whose recipe it was', mods: { rep: 5, cost: 1.03 } },
  'burned-card': { line: 'You burned the recipe card', mods: { worth: 0.2 } },
  'private-beach': { line: 'There is a rope across the sand', mods: { worth: 0.5, passers: 0.9 }, city: 'costa' },
  'open-beach': { line: 'The beach belongs to everybody', mods: { passers: 1.12, wages: 1.06 }, city: 'costa' },
  'tore-leases': { line: 'You tore up four hundred leases', mods: { passers: 1.15, rep: 8 } },
  'kept-leases': { line: "You kept Sterling's drawer, and his key", mods: { rep: -8 } },
  'mural-morty': { line: "Morty's face is four floors tall", mods: { rep: 6 } },
  'mural-you': { line: 'Your face is four floors tall', mods: { passers: 1.06 } },
  'own-bakery': { line: 'You bought a bakery on its worst day', mods: { cost: 0.95, rep: -3 } },
  plans: { line: "The cart runs on Morty's old drawings", mods: { speed: 1.05 } },
  tower: { line: 'There is a tower with your name on it', mods: { land: 1.35, living: 1.25 } },
  library: { line: 'There is a library with nobody\'s name on it', mods: { rep: 7 } },
};
/** People who left your life for good, and the decision that did it. They may still write. */
export const GONE: Partial<Record<string, string>> = { edna: 'sold-block', dev: 'machines' };
