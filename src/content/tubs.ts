import type { DishId } from '../sim/types';

/** Everything that can go on top of a dish. */
export const TUBS = {
  ketchup: 'Ketchup', mustard: 'Mustard', onion: 'Onions', pickle: 'Pickles', cheese: 'Cheese', pepper: 'Chili', cream: 'Cream', cube: 'Ice', herbs: 'Herbs', straw: 'Straw', cherry: 'Cherry', salt: 'Salt', sugar: 'Sugar', bread: 'Bread',
  choc: 'Chocolate', sprinkles: 'Sprinkles', nuts: 'Nuts', salsa: 'Salsa', lemon: 'Lemon', egg: 'Egg', shrimp: 'Shrimp', bacon: 'Bacon', lettuce: 'Lettuce', butter: 'Butter', 'syrup-red': 'Red syrup', 'syrup-blue': 'Blue syrup', syrup: 'Syrup', pearl: 'Pearls', flake: 'Gold flake', flower: 'Flower',
} as const;
export type Topping = keyof typeof TUBS;
/** What stands on the counter for each dish. */
export const ON_TOP: Record<DishId, [Topping, Topping, Topping, Topping]> = {
  dogs: ['ketchup', 'mustard', 'onion', 'pickle'], chili: ['cheese', 'pepper', 'onion', 'cream'], lemonade: ['cube', 'herbs', 'straw', 'cherry'], pretzel: ['salt', 'mustard', 'cheese', 'sugar'],
  soup: ['bread', 'herbs', 'cream', 'pepper'], icecream: ['choc', 'sprinkles', 'cherry', 'nuts'], tacos: ['salsa', 'cheese', 'lemon', 'pepper'], noodles: ['egg', 'shrimp', 'herbs', 'pepper'],
  fries: ['ketchup', 'cheese', 'bacon', 'salt'], notdogs: ['ketchup', 'mustard', 'lettuce', 'pickle'], fish: ['lemon', 'cream', 'salt', 'pickle'], crab: ['lemon', 'butter', 'lettuce', 'pepper'],
  ice: ['syrup-red', 'syrup-blue', 'cherry', 'sprinkles'], gold: ['flake', 'pearl', 'mustard', 'flower'], tasting: ['flower', 'pearl', 'herbs', 'shrimp'], breakfast: ['egg', 'bacon', 'syrup', 'butter'],
};
