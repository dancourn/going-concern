import type { DishId } from '../sim/types';
import type { Unlock } from './levels';

export type Climate = 'hot' | 'cold' | 'any';
/** `worth` is what people pay on top of a hot dog, `cost` what it does to the food bill, and `speed` how fast a crew makes it. */
export interface Dish { name: string; unit: string; blurb: string; needs: Unlock | null; worth: number; cost: number; speed: number; climate: Climate; setup: number }

export const DISHES: Record<DishId, Dish> = {
  dogs: { name: 'Hot dogs', unit: 'hot dogs', blurb: 'What Morty sold. Nobody has ever been surprised by one.', needs: null, worth: 0, cost: 1, speed: 1, climate: 'any', setup: 100 },
  chili: { name: 'Chili dogs', unit: 'chili dogs', blurb: 'A hot dog wearing a coat. Best eaten near a sink.', needs: 'menu', worth: 0.55, cost: 1.25, speed: 0.95, climate: 'cold', setup: 400 },
  lemonade: { name: 'Lemonade', unit: 'lemonades', blurb: 'Water that went to a good school.', needs: 'menu', worth: -1.1, cost: 0.55, speed: 1.2, climate: 'hot', setup: 350 },
  pretzel: { name: 'Pretzels', unit: 'pretzels', blurb: 'Bread, tied up so it can\'t leave.', needs: 'menu', worth: -0.65, cost: 0.7, speed: 1.1, climate: 'any', setup: 400 },
  soup: { name: 'Soup in a cup', unit: 'soups', blurb: 'Yesterday, reheated. People call it comfort.', needs: 'menu', worth: -0.4, cost: 0.8, speed: 1.05, climate: 'cold', setup: 450 },
  icecream: { name: 'Ice cream', unit: 'ice creams', blurb: 'Sells itself in July. In January it has to be talked into it.', needs: 'menu', worth: -0.25, cost: 0.9, speed: 1.05, climate: 'hot', setup: 500 },
  tacos: { name: 'Tacos', unit: 'tacos', blurb: 'Structurally unsound. Emotionally perfect.', needs: 'street', worth: 0.6, cost: 1.25, speed: 0.95, climate: 'any', setup: 1800 },
  noodles: { name: 'Noodles', unit: 'boxes of noodles', blurb: 'Eaten standing up, regretted by the shirt.', needs: 'street', worth: 0.15, cost: 0.95, speed: 0.9, climate: 'cold', setup: 1800 },
  fries: { name: 'Loaded fries', unit: 'loaded fries', blurb: 'Potatoes with a support network.', needs: 'street', worth: -0.25, cost: 0.75, speed: 1.05, climate: 'any', setup: 1600 },
  notdogs: { name: 'Not Dogs', unit: 'Not Dogs', blurb: 'No animals were harmed. Some feelings were.', needs: 'street', worth: 0.95, cost: 1.4, speed: 1, climate: 'any', setup: 2000 },
  fish: { name: 'Fish and chips', unit: 'fish and chips', blurb: 'The gulls already know about it.', needs: 'seafood', worth: 1.0, cost: 1.35, speed: 0.95, climate: 'cold', setup: 9000 },
  crab: { name: 'Crab rolls', unit: 'crab rolls', blurb: 'The crab was very expensive and is still angry.', needs: 'seafood', worth: 2.05, cost: 1.9, speed: 0.85, climate: 'hot', setup: 12000 },
  ice: { name: 'Shaved ice', unit: 'shaved ices', blurb: 'Weather in a cone.', needs: 'seafood', worth: -1, cost: 0.45, speed: 1.3, climate: 'hot', setup: 7000 },
  gold: { name: 'The Gold Leaf Dog', unit: 'gold dogs', blurb: 'Tastes the same. Photographs better. That is the product.', needs: 'legend', worth: 3.4, cost: 2.4, speed: 0.75, climate: 'any', setup: 40000 },
  tasting: { name: 'Twelve tiny courses', unit: 'tasting menus', blurb: 'Dinner, explained to you slowly by someone in an apron.', needs: 'legend', worth: 4.7, cost: 3, speed: 0.6, climate: 'cold', setup: 60000 },
  breakfast: { name: 'All-day breakfast', unit: 'breakfasts', blurb: 'For people whose morning is a point of view.', needs: 'legend', worth: 0.7, cost: 1.1, speed: 1.05, climate: 'any', setup: 35000 },
};
export const DISH_IDS = Object.keys(DISHES) as DishId[];

const HOT = [0.72, 0.76, 0.9, 1, 1.14, 1.26, 1.32, 1.3, 1.12, 0.96, 0.8, 0.72];
const COLD = [1.24, 1.22, 1.08, 0.98, 0.88, 0.8, 0.76, 0.78, 0.92, 1.08, 1.2, 1.26];
export const climateIn = (c: Climate, month: number): number => (c === 'any' ? 1 : (c === 'hot' ? HOT : COLD)[month]!);

/** How a neighborhood feels about a dish, and what that is worth to them. Every game deals these out differently. */
export type Taste = 'love' | 'like' | 'meh';
export const TASTES: Record<Taste, { name: string; worth: number }> = {
  love: { name: 'They love it', worth: 0.85 }, like: { name: 'They like it', worth: 0.2 }, meh: { name: 'They shrug', worth: -0.8 },
};
