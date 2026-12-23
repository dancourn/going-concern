import type { Shock } from '../news';

/** What can happen to a month in Costa Plenty. */
export const COSTA_SHOCKS: Shock[] = [
  { id: 'jellyfish', city: 'costa', clues: ['Lifeguards order nine nets and a very long spoon', 'Swimmers report the water "looking back"'], result: 'Jellyfish closed the beach.', traffic: { sands: 0.45, boardwalk: 1.15 }, season: [5, 6, 7, 8] },
  { id: 'sandfest', city: 'costa', clues: ['Forty tons of sand delivered to a beach', 'Man seen measuring a dragon'], result: 'The sandcastle championship filled the beach.', traffic: { sands: 1.5, boardwalk: 1.3 }, season: [5, 6, 7] },
  { id: 'doubledock', city: 'costa', clues: ['Harbor orders a second gangway "for a friend"', 'Terminal cafe hides its good chairs'], result: 'Two cruise ships docked at once, every week.', traffic: { port: 1.5, hotel: 1.1 } },
  { id: 'fogged', city: 'costa', clues: ['Foghorn sent out for tuning', 'Harbor pilot takes up knitting'], result: 'Fog kept the ships away.', traffic: { port: 0.5 }, season: [9, 10, 11, 0, 1, 2] },
  { id: 'wedding', city: 'costa', clues: ['Grand Hotel hires eleven harpists', 'Florist buys a second florist'], result: 'A very large wedding took over the hotel.', traffic: { hotel: 1.45, boardwalk: 1.1 } },
  { id: 'regatta', city: 'costa', clues: ['Forty men in identical blazers arrive', 'Harbor sells out of the word "starboard"'], result: 'The regatta brought everyone who owns a hat.', traffic: { boardwalk: 1.3, hotel: 1.25 }, season: [4, 5, 7, 8] },
  { id: 'coldsnap', city: 'costa', clues: ['Ice cream parlor seen selling gloves', 'Gulls spotted walking inland, in a line'], result: 'An early cold snap emptied the sand.', traffic: { sands: 0.55, boardwalk: 0.8 }, season: [2, 3, 8, 9] },
  { id: 'late-summer', city: 'costa', clues: ['Parasol man seen un-packing', 'Lifeguards told to "hold off on the goodbye party"'], result: 'Summer forgot to leave.', traffic: { sands: 1.5, boardwalk: 1.35 }, season: [8, 9] },
  { id: 'movie', city: 'costa', clues: ['Eleven trailers marked "NOT A MOVIE" park by the pier', 'Local gull signs with an agent'], result: 'A film crew ate lunch here all month.', traffic: { boardwalk: 1.25, pier: 1.35 } },
  { id: 'norovirus', city: 'costa', clues: ['Cruise line quietly buys nine thousand lemons', 'Ship\'s buffet described as "resting"'], result: 'Passengers were told to stay on board.', traffic: { port: 0.4 } },
  { id: 'fish-price', city: 'costa', clues: ['Fishing boats return early, looking pleased', 'Fish market runs out of ice, then of space'], result: 'Cheap fish everywhere. The butcher cut prices to keep up.', ingredients: 0.8 },
];

/** Sounds like news. Means nothing. */
export const COSTA_DECOYS = [
  'Seagull "definitely" the same seagull, says man with half a sandwich', 'Sun to be replaced by "something more on brand"',
  'Expert: ice cream may be cold', 'Rumor: the tide is coming in, sources say it does this',
  'Beach towels predicted to double in value', 'Local psychic sees "a shell"',
  'Is sand finished? Our style desk investigates', 'Sunscreen shortage "imminent," says man with a cellar full of sunscreen',
  'Mermaid sighting confirmed by man who sells mermaid tickets', 'Prediction: next summer to be "the summer"',
  'Expert warns of too much horizon', 'Palm tree leans left. Investors unsure what it means',
  'Sea level expected to be at sea level', 'Metal detector man finds metal, calls press conference',
  'Hot dogs to be replaced by a cold drink, says cold drink', 'Everyone leaving town for good, reports taxi driver at bus station',
  'Study: people who buy lunch are often hungry', 'Lucky shell guarantees profits, says owner of shell shop',
  'Is the tide overvalued? We ask the tide', 'Anonymous captain: "Buy rope"',
];

export const COSTA_LEADS: [string, string][] = [
  ['Seafront rents rise "in line with the view"', 'Sterling Worthington, who owns the view, called it "a gift to the skyline".'],
  ['Town votes to keep summer', 'The motion passed. January was not consulted.'],
  ['Lifeguard museum welcomes third visitor', 'The visitor was looking for the restrooms.'],
  ['One hundred towels reserve one hundred chairs', 'Nobody has been seen in the chairs. The towels declined to comment.'],
  ['Old pier "perfectly safe," says man who owns it', 'Sterling Worthington would not be photographed standing on it.'],
  ['Ferry captain retires, ferry gets lost', 'Captain Nell Plum watched it go past twice from a bench.'],
  ['Hotel guest sends back sunset', 'The Grand Hotel has apologized and will try again tomorrow.'],
  ['Metal detector man marks tenth winter', 'He has found nine rings, one anchor and, he says, himself.'],
  ['Ice cream "second best" again', 'The best ice cream in town has never been identified.'],
  ['Shop shuts for winter, owner found smiling', '"I pay half the rent and I sleep till nine," the owner told us, from bed.'],
  ['Twenty years without a Ferris wheel', 'Children who never rode it now have children who ask what it is.'],
];

export const COSTA_ADS = [
  'SUNBURN & CO. You will come back. You will be pink.', 'FOR SALE: snow shovel. Never used. No idea why we have it.', 'CAPTAIN PLUM NO LONGER RUNS THE FERRY. The ferry is late.',
  'LOST: one towel, blue. LOST: one chair, under it.', 'WORTHINGTON HOLDINGS. We own the view, so you don\'t have to.', 'ROOM TO LET. Sea view, if you are tall.',
  'SKIP\'S SURF SCHOOL. Lessons whenever Skip is there.', 'BERNARD, 12:10. You know what I want. (Personal.)',
];

export const COSTA_PICTURED: [RegExp, string][] = [[/Seafront|Sterling/, 'sterling'], [/Town votes/, 'gil'], [/Lifeguard|Metal/, 'dev'], [/pier|Shop shuts/, 'sterling'], [/Captain|Ferry captain/, 'nell'], [/Hotel guest/, 'delphine'], [/Ice cream|towels/, 'coco'], [/Ferris/, 'edna']];
