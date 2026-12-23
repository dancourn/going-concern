import type { CityId, SiteId } from '../sim/types';
import { SITES } from './sites';

export interface City { name: string; /** The shop you arrive at. It can't be closed. */ first: SiteId; paper: string }
export const CITIES: Record<CityId, City> = {
  lowside: { name: 'Lowside', first: 'corner', paper: 'The Daily Grind' },
  costa: { name: 'Costa Plenty', first: 'boardwalk', paper: 'The Daily Gull' },
};
export const sitesIn = (city: CityId): SiteId[] => (Object.keys(SITES) as SiteId[]).filter((k) => SITES[k].city === city);
