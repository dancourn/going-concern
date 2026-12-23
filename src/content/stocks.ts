import type { StockId } from '../sim/types';

export interface Stock { name: string; tag: string; pic: string; blurb: string; start: number; /** How far it can swing in a month, and what it pays out. */ swing: number; pays: number; drift: number }
export const STOCKS: Record<StockId, Stock> = {
  synrgy: { name: 'Synrgy', tag: 'SYN', pic: 'zane', blurb: 'Has never made anything. Has never been worth more.', start: 40, swing: 0.17, pays: 0, drift: 0.009 },
  pike: { name: 'Pike Homes', tag: 'PIKE', pic: 'lorraine', blurb: 'Owns the walls. Pays you a little of your own rent back.', start: 120, swing: 0.045, pays: 0.005, drift: 0.003 },
  tubes: { name: 'Mystery Tubes', tag: 'TUBE', pic: 'mystery', blurb: 'The annual report also says "contains food".', start: 25, swing: 0.09, pays: 0.009, drift: 0 },
  cruise: { name: 'Costa Cruises', tag: 'SHIP', pic: 'ship', blurb: 'Floats, mostly.', start: 80, swing: 0.11, pays: 0.003, drift: 0.005 },
  press: { name: 'Grind Media', tag: 'NEWS', pic: 'paper', blurb: 'Prints whatever moves its own price.', start: 60, swing: 0.07, pays: 0.004, drift: 0.003 },
};
export const STOCK_IDS = Object.keys(STOCKS) as StockId[];
