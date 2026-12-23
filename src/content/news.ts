import type { CityId, SiteId } from '../sim/types';
import { COSTA_ADS, COSTA_DECOYS, COSTA_LEADS, COSTA_PICTURED, COSTA_SHOCKS } from './costa/news';

export interface Shock {
  id: string; clues: string[]; result: string; season?: number[];
  /** Only happens here. Without it, it can happen anywhere. */
  city?: CityId;
  traffic?: Partial<Record<SiteId, number>> | number; ingredients?: number; wages?: number;
}

export const SHOCKS: Shock[] = [
  ...COSTA_SHOCKS,
  { id: 'festival', clues: ['Council quietly orders 60 portable toilets for the Corner', 'Accordion rentals sold out across Upper Lowside'], result: 'A street festival packed the Corner.', traffic: { corner: 1.5, diner: 1.2 } },
  { id: 'pork', clues: ['Pig farmers "not returning calls" from wholesalers', 'Refrigerated trucks spotted leaving city, empty'], result: 'A sausage shortage pushed up ingredient prices.', ingredients: 1.4 },
  { id: 'glut', clues: ['Meat wholesaler rents second freezer, then a third', 'Sausage warehouse "running out of places to put sausages"'], result: 'A sausage glut made ingredients cheap.', ingredients: 0.72 },
  { id: 'strike', clues: ['Train crews seen painting signs, stocking up on whistles', 'Transit union books every folding chair in the city'], result: 'A rail strike emptied the station.', traffic: { station: 0.45, corner: 1.1 } },
  { id: 'rain', clues: ['Ducks moving in "with luggage," residents report', 'City drains described as "optimistic"'], result: 'It rained nearly all month.', traffic: 0.78, season: [2, 3, 4, 9, 10, 11] },
  { id: 'heat', clues: ['Hardware store sells last fan, then its display fan', 'Pigeons walking rather than flying, citing effort'], result: 'A heatwave kept everyone outdoors.', traffic: 1.22, season: [5, 6, 7, 8] },
  { id: 'hiring', clues: ['Plaza towers order 900 lanyards', 'Ergonomic chair shortage traced to Office Plaza'], result: 'Offices went on a hiring spree.', traffic: { plaza: 1.45, station: 1.15 } },
  { id: 'layoffs', clues: ['Plaza firms book all conference rooms for "a quick chat"', 'Cardboard box sales triple near Office Plaza'], result: 'Layoffs hollowed out the office crowd.', traffic: { plaza: 0.6, diner: 0.9 } },
  { id: 'roadworks', clues: ['Man with clipboard stares at Corner sidewalk for six hours', 'Traffic cone theft "actually a delivery," council says'], result: 'Road work fenced off half the Corner.', traffic: { corner: 0.65 } },
  { id: 'wages', clues: ['Warehouse outside town offers staff "chairs"', 'Every cafe on Third Street is hiring, politely, then not'], result: 'A tight job market pushed wages up.', wages: 1.15 },
  { id: 'cup', clues: ['Team bus rented "just in case we win"', 'Scarf factory adds a night shift'], result: 'A playoff run filled the stadium.', traffic: { stadium: 1.5, station: 1.12 }, season: [3, 4, 5, 6, 7, 8, 9, 10] },
];

/** Sounds like market news. Means nothing. */
const LOWSIDE_DECOYS = [
  'Experts predict hot dogs to be "over" by Tuesday', 'Mustard futures SOAR, says man selling mustard futures',
  'Is ketchup the new gold? Our lifestyle desk thinks so', 'Psychic warns of "bun-related turbulence"',
  'Economy could go up or down, reveals economist', 'Sources say massive crowds coming, sources decline to say where',
  'Vegan sausage to replace all sausage "within days"', 'Anonymous insider: buy umbrellas',
  "Astrologer: Saturn 'very bad' for street food", 'Study finds customers now prefer paying more, says cafe that raised prices',
  'Trend alert: nobody is eating lunch anymore', 'Rumor: city to ban wheels',
];

const LOWSIDE_LEADS: [string, string][] = [
  ['Startup raises $40M to reinvent the bench', 'Synrgy founder Zane Blockwell calls sitting "a legacy workflow".'],
  ['Landlord unveils "exciting community update"', 'Residents braced. The update was, again, rent.'],
  ['Mayor cuts ribbon on slightly shorter ribbon', 'Savings to be reinvested in scissors.'],
  ['Bank offers umbrella, asks for it back when it rains', 'Penelope Crisp: "We value sunny relationships."'],
  ['Local man diversifies, now loses money in four ways', '"The key is balance," he told reporters from his car.'],
  ['Consultant paid $90,000 to say "synergy"', 'Follow-up invoice covers the word "holistic".'],
  ['Luxury condos sell out to one very wealthy cat', 'The cat plans to visit "maybe twice".'],
  ['City council debates whether to debate', 'Motion to adjourn passes unanimously.'],
  ['Pigeon population reaches "stakeholder" status', 'They have requested a seat on the board, and crumbs.'],
  ['Gym membership king has never met a member', '"That is the entire business model," he confirmed.'],
  ['Influencer discovers sandwich', 'The sandwich has asked for privacy at this time.'],
  ['Parking space sells for more than car', 'The car is said to be hurt.'],
];

const LOWSIDE_ADS = [
  "LAST RESORT CAPITAL. Rates so high you'll get a nosebleed.", 'FOR SALE: treadmill, never used. Also: motivation, same.',
  'Dale Pike, freelance nephew. References available from aunt.', 'LOST: one business plan. Sentimental value only.',
  'Gil Fenwick Insurance. Something will happen. It always does.', 'WANTED: investor. Must have money. No further questions.',
  'Zane Blockwell is speaking at Zane Blockwell Con.', "Edna's Knitting Circle. Bring yarn, leave opinions.",
];

export const DECOYS: Record<CityId, string[]> = { lowside: LOWSIDE_DECOYS, costa: COSTA_DECOYS };
export const LEADS: Record<CityId, [string, string][]> = { lowside: LOWSIDE_LEADS, costa: COSTA_LEADS };
export const ADS: Record<CityId, string[]> = { lowside: LOWSIDE_ADS, costa: COSTA_ADS };

/** Whose face, or which object, goes on the front page. First match wins. */
export const PICTURED: [RegExp, string][] = [
  ...COSTA_PICTURED,
  [/FRÄNK|Worthington/, 'chip'], [/Zane/, 'zane'], [/Landlord/, 'lorraine'], [/Bank/, 'penelope'], [/Morty/, 'hotdog'], [/Influencer/, 'kiki'], [/Consultant/, 'dale'],
  [/Local man/, 'rudy'], [/Mayor|council/, 'gil'], [/cat|Parking/, 'key'], [/Pigeon/, 'edna'], [/Gym/, 'gus'],
];
