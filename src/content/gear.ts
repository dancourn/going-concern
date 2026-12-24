import type { DishId } from '../sim/types';

/** The machine behind every dish. A faster one serves more people, whatever comes out of it. */
export interface Gear { name: string; pic: string; faster: string }
export const GEAR: Record<DishId, Gear> = {
  dogs: { name: 'Grill', pic: 'grill', faster: 'Cooks more at once' },
  chili: { name: 'Chili pot', pic: 'gear-pot', faster: 'Feeds a longer line' },
  lemonade: { name: 'Juicer', pic: 'gear-juicer', faster: 'Squeezes faster' },
  pretzel: { name: 'Oven', pic: 'gear-oven', faster: 'Bakes a bigger batch' },
  soup: { name: 'Soup kettle', pic: 'gear-kettle', faster: 'Never runs dry' },
  icecream: { name: 'Freezer', pic: 'gear-freezer', faster: 'More tubs, faster scoops' },
  tacos: { name: 'Griddle', pic: 'gear-griddle', faster: 'More tortillas at once' },
  noodles: { name: 'Wok burner', pic: 'gear-wok', faster: 'A hotter flame' },
  fries: { name: 'Fryer', pic: 'gear-fryer', faster: 'One more basket' },
  notdogs: { name: 'Clean grill', pic: 'gear-green', faster: 'Never touched a sausage' },
  fish: { name: 'Deep fryer', pic: 'gear-fryer', faster: 'Fits a whole fish' },
  crab: { name: 'Steamer', pic: 'gear-steamer', faster: 'More crabs, fewer escapes' },
  ice: { name: 'Ice shaver', pic: 'gear-shaver', faster: 'A blizzard on demand' },
  gold: { name: 'Gold press', pic: 'gear-press', faster: 'Thinner leaf, more dogs' },
  tasting: { name: 'Chef\'s stove', pic: 'gear-stove', faster: 'Twelve tiny pans' },
  breakfast: { name: 'Waffle iron', pic: 'gear-waffle', faster: 'Four squares at a time' },
};
