import { dishesOpen, knows, tasteOf } from './menu';
import type { DishId, SiteId, State } from './types';

/** A dish this neighborhood loves and you don't know about yet. */
export const hasLove = (s: State, site: SiteId): DishId | null => dishesOpen(s).find((d) => !knows(s, site, d) && tasteOf(s, site, d) === 'love') ?? null;
