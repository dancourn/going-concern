import type { Shock } from '../news';

/** What can happen to a month in Costa Plenty. */
export const COSTA_SHOCKS: Shock[] = [
  { id: 'jellyfish', city: 'costa', clues: ['Lifeguards order nine nets and a very long spoon', 'Swimmers report the water "looking back"'], result: 'Jellyfish closed the beach.', traffic: { sands: 0.45, boardwalk: 1.15 }, season: [5, 6, 7, 8] },
  { id: 'sandfest', city: 'costa', clues: ['Forty tons of sand delivered to a beach', 'Man seen measuring a dragon'], result: 'The sandcastle championship filled the beach.', traffic: { sands: 1.5, boardwalk: 1.3 }, season: [5, 6, 7] },
  { id: 'doubledock', city: 'costa', clues: ['Harbor orders a second gangway "for a friend"', 'Terminal cafe hides its good chairs'], result: 'Two cruise ships docked at once, every week.', traffic: { port: 1.5, hotel: 1.1 } },
  { id: 'fogged', city: 'costa', clues: ['Foghorn sent out for tuning', 'Harbor pilot takes up knitting'], result: 'Fog kept the ships away.', traffic: { port: 0.5 }, season: [9, 10, 11, 0, 1, 2] },
  { id: 'wedding', city: 'costa', clues: ['Grand Hotel hires eleven harpists', 'Florist buys a second florist'], result: 'A very large wedding took over the hotel.', traffic: { hotel: 1.45, boardwalk: 1.1 } },
];

/** Sounds like news. Means nothing. */
export const COSTA_DECOYS = [
  'Seagull "definitely" the same seagull, says man with half a sandwich', 'Sun to be replaced by "something more on brand"',
  'Expert: ice cream may be cold', 'Rumor: the tide is coming in, sources say it does this',
  'Beach towels predicted to double in value', 'Local psychic sees "a shell"',
  'Is sand finished? Our style desk investigates', 'Sunscreen shortage "imminent," says man with a cellar full of sunscreen',
];

export const COSTA_LEADS: [string, string][] = [
  ['Seafront rents rise "in line with the view"', 'Sterling Worthington, who owns the view, called it "a gift to the skyline".'],
  ['Town votes to keep summer', 'The motion passed. January was not consulted.'],
  ['Lifeguard museum welcomes third visitor', 'The visitor was looking for the restrooms.'],
];

export const COSTA_ADS = [
  'SUNBURN & CO. You will come back. You will be pink.', 'FOR SALE: snow shovel. Never used. No idea why we have it.', 'CAPTAIN PLUM NO LONGER RUNS THE FERRY. The ferry is late.',
];

export const COSTA_PICTURED: [RegExp, string][] = [[/Seafront|Sterling/, 'chip'], [/Town votes/, 'gil'], [/Lifeguard/, 'dev']];
