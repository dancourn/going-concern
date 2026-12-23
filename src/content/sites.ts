import type { CityId, ManagerId, SiteId, SupplierId } from '../sim/types';
import type { Unlock } from './levels';

export interface Site {
  id: SiteId; city: CityId; name: string; blurb: string;
  /** What has to be open before you can rent it. */
  needs: Unlock | null;
  traffic: number; willingness: number; rent: number; openCost: number;
  /** January to December foot traffic multipliers. */
  season: readonly number[];
}

export const SITES: Record<SiteId, Site> = {
  corner: { id: 'corner', city: 'lowside', needs: null, name: 'The Corner', blurb: "Morty's old pitch. Steady crowd, sticky pavement.", traffic: 2400, willingness: 0, rent: 600, openCost: 2400, season: [0.85, 0.88, 1, 1.03, 1.08, 1.1, 1.1, 1.08, 1.02, 1, 0.92, 0.95] },
  station: { id: 'station', city: 'lowside', needs: 'station', name: 'Station Kiosk', blurb: 'Thousands of commuters, all late, none picky.', traffic: 4400, willingness: -0.15, rent: 1500, openCost: 7500, season: [1.05, 1.05, 1.03, 1, 1, 0.95, 0.85, 0.82, 1.05, 1.08, 1.08, 0.98] },
  plaza: { id: 'plaza', city: 'lowside', needs: 'plaza', name: 'Office Plaza Truck', blurb: 'Fewer people, bigger expense accounts.', traffic: 3300, willingness: 1.3, rent: 2300, openCost: 14000, season: [1, 1.05, 1.05, 1.05, 1.05, 1, 0.8, 0.75, 1.05, 1.08, 1.05, 0.75] },
  stadium: { id: 'stadium', city: 'lowside', needs: 'stadium', name: 'Stadium Stand', blurb: 'Roaring in season. A concrete desert out of it.', traffic: 6200, willingness: 0.9, rent: 3400, openCost: 24000, season: [0.35, 0.4, 0.8, 1.2, 1.35, 1.35, 1.3, 1.35, 1.4, 1.2, 0.5, 0.35] },
  diner: { id: 'diner', city: 'lowside', needs: 'diner', name: "Morty's Diner", blurb: 'A real door. Real chairs. A real lease.', traffic: 7000, willingness: 2.2, rent: 6200, openCost: 48000, season: [0.95, 0.98, 1, 1, 1.02, 1, 0.98, 0.98, 1, 1.02, 1.05, 1.15] },
  boardwalk: { id: 'boardwalk', city: 'costa', needs: 'costa', name: 'The Boardwalk', blurb: 'Every sandal in Costa Plenty walks past. In summer.', traffic: 7000, willingness: 1.6, rent: 5200, openCost: 60000, season: [0.2, 0.25, 0.5, 0.8, 1.2, 1.7, 2, 2, 1.2, 0.6, 0.3, 0.3] },
  sands: { id: 'sands', city: 'costa', needs: 'sands', name: 'The Sands', blurb: 'On the beach itself. Packed in July. In January, one man and a metal detector.', traffic: 7600, willingness: 1.8, rent: 4600, openCost: 75000, season: [0.05, 0.08, 0.3, 0.7, 1.3, 2.1, 2.6, 2.5, 1.2, 0.4, 0.1, 0.1] },
  port: { id: 'port', city: 'costa', needs: 'port', name: 'Cruise Port', blurb: 'The ships come when the beach is empty. Four thousand people, all hungry, all wearing the same lanyard.', traffic: 9500, willingness: 2, rent: 8000, openCost: 120000, season: [1.6, 1.6, 1.4, 1.1, 0.8, 0.5, 0.4, 0.4, 0.7, 1.2, 1.5, 1.7] },
  hotel: { id: 'hotel', city: 'costa', needs: 'hotel', name: 'Grand Hotel', blurb: 'Guests in robes who sign for everything. The rent signs for you.', traffic: 11000, willingness: 3, rent: 13500, openCost: 180000, season: [0.7, 0.8, 0.9, 1, 1, 1.2, 1.3, 1.3, 1, 0.9, 0.8, 1.1] },
  pier: { id: 'pier', city: 'costa', needs: 'pier', name: 'Shop Six', blurb: "The end of the old pier. Morty's name is still on it, if you know where to look.", traffic: 15000, willingness: 2.6, rent: 12500, openCost: 250000, season: [0.4, 0.4, 0.7, 1, 1.3, 1.6, 1.8, 1.8, 1.2, 0.8, 0.5, 0.6] },
};

export const SUPPLIERS: Record<SupplierId, { name: string; blurb: string; cost: number; quality: number }> = {
  mystery: { name: 'Mystery Tubes Ltd.', blurb: 'The label says "contains food".', cost: 0.9, quality: 32 },
  standard: { name: 'Sal & Family', blurb: "Honest sausages. Sal knows the pigs' names.", cost: 1.4, quality: 56 },
  butcher: { name: 'Heritage Butcher', blurb: 'Each hot dog comes with a biography.', cost: 2.1, quality: 84 },
};

export interface Manager {
  id: ManagerId; city: CityId; name: string; pitch: string; effect: string; salary: number;
  priceNudge: number; output: number; waste: number; reputation: number; rentCut: number;
  /** As your deputy: the part of the profit they keep, how often something goes wrong in a month, and what they say about it. */
  share: number; trouble: number; promise: string;
}

export const MANAGERS: Record<ManagerId, Manager> = {
  brenda: { id: 'brenda', city: 'lowside', name: 'Brenda Voss', pitch: '"I made a vending machine cry once."', effect: 'Pushes prices and people hard. Customers notice.', salary: 2700, priceNudge: 0.5, output: 1.15, waste: 1, reputation: -9, rentCut: 0, share: 0.2, trouble: 0.05, promise: '"They will miss you. I will see to it that they don\'t."' },
  gus: { id: 'gus', city: 'lowside', name: 'Gus Okafor', pitch: '"Everybody eats. Then we talk business."', effect: 'Beloved. Reputation climbs, prices stay gentle.', salary: 2500, priceNudge: -0.25, output: 1, waste: 1.04, reputation: 12, rentCut: 0, share: 0.15, trouble: 0.07, promise: '"Go. Everybody here is fine. Everybody here is *family*."' },
  priya: { id: 'priya', city: 'lowside', name: 'Priya Raman', pitch: '"Your mustard variance is unacceptable."', effect: 'Cuts ingredient waste by 14%.', salary: 3100, priceNudge: 0, output: 1.04, waste: 0.86, reputation: 0, rentCut: 0, share: 0.18, trouble: 0.05, promise: '"I have made a chart of your absence. It goes up."' },
  dale: { id: 'dale', city: 'lowside', name: 'Dale Pike', pitch: `"My aunt's your landlord. We're basically family."`, effect: 'Cheap, slow, and gets 25% off the rent.', salary: 1700, priceNudge: 0, output: 0.86, waste: 1.05, reputation: -3, rentCut: 0.25, share: 0.1, trouble: 0.16, promise: '"Easy. Aunt Lorraine says I am a natural."' },
  nell: { id: 'nell', city: 'costa', name: 'Captain Nell Plum', pitch: '"I ran a ferry for forty years. You are a slow queue on dry land."', effect: 'Runs a stand like a ship. Fast, and nobody is late twice.', salary: 3400, priceNudge: 0, output: 1.14, waste: 0.95, reputation: -3, rentCut: 0, share: 0.18, trouble: 0.04, promise: '"Go. I have had the bridge before."' },
  skip: { id: 'skip', city: 'costa', name: 'Skip Anand', pitch: '"I can start any time. Not mornings."', effect: 'Cheap and slow. Gone when the waves are good.', salary: 1800, priceNudge: -0.25, output: 0.84, waste: 1.05, reputation: 3, rentCut: 0, share: 0.1, trouble: 0.15, promise: '"No worries. Like, at all. That\'s the plan."' },
  coco: { id: 'coco', city: 'costa', name: 'Coco Glow', pitch: '"My sister has a million followers. I have customers."', effect: 'Learns every name. Reputation climbs fast.', salary: 2900, priceNudge: 0, output: 1, waste: 1.02, reputation: 14, rentCut: 0, share: 0.15, trouble: 0.07, promise: '"I\'ll write you a letter. On paper. You\'ll like it."' },
};
