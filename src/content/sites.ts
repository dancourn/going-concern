import type { ManagerId, SiteId, SupplierId } from '../sim/types';

export interface Site {
  id: SiteId; name: string; blurb: string;
  traffic: number; willingness: number; rent: number; openCost: number;
  /** January to December foot traffic multipliers. */
  season: readonly number[];
}

export const SITES: Record<SiteId, Site> = {
  corner: { id: 'corner', name: 'The Corner', blurb: "Morty's old pitch. Steady crowd, sticky pavement.", traffic: 2400, willingness: 0, rent: 600, openCost: 2400, season: [0.85, 0.88, 1, 1.03, 1.08, 1.1, 1.1, 1.08, 1.02, 1, 0.92, 0.95] },
  station: { id: 'station', name: 'Station Kiosk', blurb: 'Thousands of commuters, all late, none picky.', traffic: 4400, willingness: -0.15, rent: 1500, openCost: 7500, season: [1.05, 1.05, 1.03, 1, 1, 0.95, 0.85, 0.82, 1.05, 1.08, 1.08, 0.98] },
  plaza: { id: 'plaza', name: 'Office Plaza Truck', blurb: 'Fewer people, bigger expense accounts.', traffic: 3300, willingness: 1.3, rent: 2300, openCost: 14000, season: [1, 1.05, 1.05, 1.05, 1.05, 1, 0.8, 0.75, 1.05, 1.08, 1.05, 0.75] },
  stadium: { id: 'stadium', name: 'Stadium Stand', blurb: 'Roaring in season. A concrete desert out of it.', traffic: 6200, willingness: 0.9, rent: 3400, openCost: 24000, season: [0.35, 0.4, 0.8, 1.2, 1.35, 1.35, 1.3, 1.35, 1.4, 1.2, 0.5, 0.35] },
  diner: { id: 'diner', name: "Morty's Diner", blurb: 'A real door. Real chairs. A real lease.', traffic: 7000, willingness: 2.2, rent: 6200, openCost: 48000, season: [0.95, 0.98, 1, 1, 1.02, 1, 0.98, 0.98, 1, 1.02, 1.05, 1.15] },
};

export const SUPPLIERS: Record<SupplierId, { name: string; blurb: string; cost: number; quality: number }> = {
  mystery: { name: 'Mystery Tubes Ltd.', blurb: 'The label says "contains food".', cost: 0.9, quality: 32 },
  standard: { name: 'Sal & Family', blurb: "Honest sausages. Sal knows the pigs' names.", cost: 1.4, quality: 56 },
  butcher: { name: 'Heritage Butcher', blurb: 'Each hot dog comes with a biography.', cost: 2.1, quality: 84 },
};

export interface Manager {
  id: ManagerId; name: string; pitch: string; effect: string; salary: number;
  priceNudge: number; output: number; waste: number; reputation: number; rentCut: number;
}

export const MANAGERS: Record<ManagerId, Manager> = {
  brenda: { id: 'brenda', name: 'Brenda Voss', pitch: '"I made a vending machine cry once."', effect: 'Pushes prices and people hard. Customers notice.', salary: 2700, priceNudge: 0.5, output: 1.15, waste: 1, reputation: -9, rentCut: 0 },
  gus: { id: 'gus', name: 'Gus Okafor', pitch: '"Everybody eats. Then we talk business."', effect: 'Beloved. Reputation climbs, prices stay gentle.', salary: 2500, priceNudge: -0.25, output: 1, waste: 1.04, reputation: 12, rentCut: 0 },
  priya: { id: 'priya', name: 'Priya Raman', pitch: '"Your mustard variance is unacceptable."', effect: 'Cuts ingredient waste by 14%.', salary: 3100, priceNudge: 0, output: 1.04, waste: 0.86, reputation: 0, rentCut: 0 },
  dale: { id: 'dale', name: 'Dale Pike', pitch: `"My aunt's your landlord. We're basically family."`, effect: 'Cheap, slow, and gets 25% off the rent.', salary: 1700, priceNudge: 0, output: 0.86, waste: 1.05, reputation: -3, rentCut: 0.25 },
};
