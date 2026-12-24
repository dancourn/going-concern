import type { CityId, SiteId } from '../sim/types';
import { COSTA_ADS, COSTA_LEADS, COSTA_STORIES } from './costa/news';
import type { Beat } from './reporters';

/** Something that bends one month of trading, and what people say about it afterwards. */
export interface Shock { id: string; result: string; traffic?: Partial<Record<SiteId, number>> | number; ingredients?: number; wages?: number }
/** A shock the paper can write about, true or not. The words give nothing away: only the name under them does. */
export interface Story extends Shock {
  beat: Beat; texts: [string, string, string, ...string[]];
  /** January is 0. Without it, it can happen in any month. */
  season?: number[];
  /** Only happens here. Without it, it can happen anywhere. */
  city?: CityId;
}
/** A headline, the line under it, and who or what is in the photo. */
export type Lead = [head: string, body: string, pic: string];

/** What can happen in either city. */
const ANYWHERE: Story[] = [
  { id: 'pork', beat: 'food', ingredients: 1.4, result: 'A sausage shortage pushed up ingredient prices.', texts: ['Pork may run short. Pig farmers have stopped taking calls', 'Pig farms report too few pigs this month', 'Sausage factory cuts its hours: not enough meat', 'Butchers warn of a pork shortage and hug their last hams'] },
  { id: 'glut', beat: 'food', ingredients: 0.72, result: 'A sausage glut made ingredients cheap.', texts: ['Too many sausages in town. Sellers may cut prices', 'Meat seller rents a third freezer because the first two are full', 'Farmers have more pigs than buyers this month', 'Butcher has so much ham he is giving it to strangers'] },
  { id: 'buns', beat: 'food', ingredients: 1.2, result: 'Bakers stopped work, and buns got expensive.', texts: ['Bakers threaten to stop work. Buns could cost more', 'Bakeries may close for a month in a fight over pay', 'Flour prices are up, and bakers say buns are next'] },
  { id: 'onions', beat: 'food', ingredients: 1.16, result: 'A bad onion harvest pushed up food prices.', texts: ['Bad onion harvest. Farmers are crying more than usual', 'Onions could get expensive after a late frost', 'Onion fields flooded. Cooks told to expect higher bills'] },
  { id: 'pricewar', beat: 'food', ingredients: 0.82, result: 'Two food sellers fought over who was cheapest.', texts: ['Two big food sellers are fighting to be the cheapest', 'Food seller cuts prices, and its rival promises to go lower', 'New food seller in town offers low prices to win customers'] },
  { id: 'harvest', beat: 'food', ingredients: 0.86, season: [7, 8, 9], result: 'A great harvest made food cheap.', texts: ['Great harvest this year. Farmers expect food to get cheap', 'Too many tomatoes: farmers ask people to please take some', 'Barns are full, so food prices should come down'] },
  { id: 'tolls', beat: 'food', ingredients: 1.14, result: 'A new road toll made every delivery cost more.', texts: ['New toll on the main road. Food deliveries could cost more', 'Delivery companies plan to raise prices because of road tolls', 'Bridge toll doubles for trucks. Drivers seen counting coins'] },
  { id: 'wages', beat: 'money', wages: 1.15, result: 'A tight job market pushed wages up.', texts: ['Not enough workers in town. Bosses may have to pay more', 'Every restaurant is hiring at once, and cooks can pick', 'Workers ask for higher pay, and many bosses are saying yes'] },
  { id: 'warehouse', beat: 'money', wages: 1.1, result: 'A new warehouse hired cooks away, so wages went up.', texts: ['Huge new warehouse wants to hire hundreds of cooks away', 'Warehouse offers kitchen staff more money, and a chair', 'New warehouse opening soon. Restaurants fear losing their staff'] },
  { id: 'students', beat: 'money', wages: 0.87, season: [4, 5, 6, 7], result: 'Students everywhere wanted a job, so wages fell.', texts: ['School is out. Thousands of students want a summer job', 'Forty students apply for one job mopping floors', 'Students looking for work, any work, say worried parents'] },
  { id: 'cookschool', beat: 'money', wages: 0.9, result: 'Hundreds of new cooks were looking for work, so wages fell.', texts: ['Cooking school graduates 300 new cooks at once', 'Three hundred new cooks, eleven open jobs, says job center', 'Trained cooks cannot find work and may accept less pay'] },
  { id: 'refund', beat: 'money', traffic: 1.18, season: [3, 4, 5], result: 'People got tax money back, and spent it on lunch.', texts: ['Tax refunds go out this month. People may spend them on lunch', 'Tax office found money it owes to half the city', 'Most people to get some tax money back, banks say'] },
  { id: 'rain', beat: 'weather', traffic: 0.78, season: [2, 3, 4, 9, 10, 11], result: 'It rained nearly all month.', texts: ['Rain expected nearly every day this month', 'Forecast: a very wet month. Ducks are pleased', 'Heavy clouds on the way, and they plan to stay', 'Umbrellas are selling out ahead of a rainy month'] },
  { id: 'heat', beat: 'weather', traffic: 1.22, season: [5, 6, 7, 8], result: 'A heatwave kept everyone outdoors.', texts: ['Heatwave coming. People will want to eat outside', 'Hottest month in years on the way, forecast says', 'Stores sell out of fans as a hot month begins', 'Long hot month ahead. Man already frying an egg on his car'] },
  { id: 'mild', beat: 'weather', traffic: 1.2, season: [10, 11, 0, 1, 2], result: 'It was so warm that people ate outside, in winter.', texts: ['Warm winter weather expected. People may eat outdoors', 'No snow this month. The snowman contest is canceled', 'Sunny and mild all month, forecast says. Coat shops are upset'] },
  { id: 'ice', beat: 'weather', traffic: 0.76, season: [11, 0, 1], result: 'Icy sidewalks kept people at home.', texts: ['Icy sidewalks expected. Many people may stay home', 'Freezing month ahead, and the city is nearly out of road salt', 'Ice warning for the whole month. Penguins at the zoo are fine'] },
  { id: 'wind', beat: 'weather', traffic: 0.85, season: [1, 2, 3, 9, 10], result: 'Strong winds kept people indoors.', texts: ['Strong winds all month. Fewer people will want to walk', 'Storm season starts early. Hold on to your hat', 'Wind warning: people told to stay indoors when they can'] },
  { id: 'flu', beat: 'crowd', traffic: 0.8, season: [10, 11, 0, 1, 2], result: 'Half the city was in bed with a cold.', texts: ['Flu is going around. Half the city may stay in bed', 'Doctors expect a bad month for colds', 'Drugstores run out of tissues as a cold spreads fast'] },
  { id: 'diet', beat: 'crowd', traffic: 0.84, result: 'A new diet told everybody to skip lunch.', texts: ['New diet is huge this month. It says to skip lunch', 'Famous trainer tells millions to eat less at noon', 'Gyms are full, and lunch counters could be empty'] },
  { id: 'finale', beat: 'crowd', traffic: 0.86, result: 'People stayed home to watch the last season of a hit show.', texts: ['The most popular TV show is ending. People will stay home to watch', 'City expected to stay in for a month of big TV nights', 'Last season of hit show airs all month, even at lunch'] },
  { id: 'trend', beat: 'crowd', traffic: 1.2, result: 'Eating lunch on the street was suddenly cool.', texts: ['Eating lunch on the street is suddenly cool', 'Teenagers discover street food and tell all their friends', 'Food videos go viral. More people want lunch outdoors'] },
];

const LOWSIDE: Story[] = [
  { id: 'festival', city: 'lowside', beat: 'crowd', traffic: { corner: 1.5, diner: 1.2 }, result: 'A street festival packed the Corner.', texts: ['Street festival coming to the Corner, with 60 toilets', 'City plans a big party at the Corner this month', 'Forty bands booked to play at the Corner, all on accordion'] },
  { id: 'treasure', city: 'lowside', beat: 'crowd', traffic: { corner: 1.35 }, result: 'A treasure hunt brought crowds to the Corner.', texts: ['Rich man says he hid cash near the Corner. Crowds expected', 'Treasure hunt at the Corner could bring people all month', 'Radio station to hide a prize at the Corner'] },
  { id: 'roadworks', city: 'lowside', beat: 'streets', traffic: { corner: 0.65 }, result: 'Road work fenced off half the Corner.', texts: ['City to dig up the street at the Corner this month', 'Fences going up around the Corner for road repairs', 'New pipes planned under the Corner. Half the sidewalk will close'] },
  { id: 'pigeons', city: 'lowside', beat: 'streets', traffic: { corner: 0.75 }, result: 'Rare birds nested at the Corner, and part of it was roped off.', texts: ['Rare birds nest at the Corner. Part of it may be roped off', 'City asks people to walk around the Corner to protect a nest', 'Bird experts want the Corner kept quiet this month'] },
  { id: 'strike', city: 'lowside', beat: 'streets', traffic: { station: 0.45, corner: 1.1 }, result: 'A rail strike emptied the station.', texts: ['Train drivers may go on strike this month', 'Train union votes on Friday: work, or stay home', 'No deal on train pay. The station could be empty'] },
  { id: 'timetable', city: 'lowside', beat: 'streets', traffic: { station: 1.4 }, result: 'New trains packed the rush hour.', texts: ['More trains to stop at the station from this month', 'New train line opens. The station expects bigger crowds', 'Eleven extra trains a day, promises the train company'] },
  { id: 'leaves', city: 'lowside', beat: 'weather', traffic: { station: 0.7 }, season: [8, 9, 10], result: 'Wet leaves stopped the trains, and the station was quiet.', texts: ['Fallen leaves on the tracks could stop trains all month', 'Trains may be canceled because of wet leaves. Again', 'Train company surprised by fall and warns of long delays'] },
  { id: 'hiring', city: 'lowside', beat: 'money', traffic: { plaza: 1.45, station: 1.15 }, result: 'Offices went on a hiring spree.', texts: ['Offices at the Plaza plan to hire hundreds of people', 'New company moves into the Plaza with 400 workers', 'Office Plaza orders 900 new chairs for new staff'] },
  { id: 'layoffs', city: 'lowside', beat: 'money', traffic: { plaza: 0.6, diner: 0.9 }, result: 'Layoffs hollowed out the office crowd.', texts: ['Big Plaza offices may cut jobs this month', 'Office workers at the Plaza told to expect bad news', 'Plaza company to let 600 people go. Boss is sad, on video'] },
  { id: 'remote', city: 'lowside', beat: 'money', traffic: { plaza: 0.68, station: 0.85 }, result: 'Plaza offices sent everyone home to work.', texts: ['Plaza offices may tell everyone to work from home', 'Offices at the Plaza to close their desks for a month', 'Work from home is back. Plaza sidewalks could be quiet'] },
  { id: 'conference', city: 'lowside', beat: 'crowd', traffic: { plaza: 1.35 }, result: 'A big conference filled the Plaza.', texts: ['Four thousand visitors expected for a meeting at the Plaza', 'Huge business fair comes to the Plaza this month', 'Plaza hotels are full ahead of a big conference'] },
  { id: 'cup', city: 'lowside', beat: 'sport', traffic: { stadium: 1.5, station: 1.12 }, season: [3, 4, 5, 6, 7, 8, 9, 10], result: 'A playoff run filled the stadium.', texts: ['The home team could reach the finals. Full stadium expected', 'Stadium tickets sell fast as the team keeps winning', 'Three big home games planned at the stadium this month'] },
  { id: 'losing', city: 'lowside', beat: 'sport', traffic: { stadium: 0.62 }, season: [2, 3, 4, 5, 6, 7, 8, 9, 10], result: 'The team kept losing, and the stadium stayed half empty.', texts: ['The team keeps losing, and fans say they will stay home', 'Star player hurt. The stadium could be half empty', 'Fans give up on the team. Even the mascot wants out'] },
  { id: 'concert', city: 'lowside', beat: 'sport', traffic: { stadium: 1.6 }, result: 'A week of concerts filled the stadium.', texts: ['Famous rock band to play the stadium for a week', 'Stadium books big concerts all month. Neighbors buy earplugs', 'Pop star adds five more shows at the stadium'] },
  { id: 'fighters', city: 'lowside', beat: 'crowd', traffic: { station: 1.25, corner: 1.1 }, result: 'Costume fans filled the station on the way to a big event.', texts: ['Costume fans will change trains here on the way to a big event', 'Station to fill with visitors dressed as wizards', 'Thousands of costume fans expected at the station this month'] },
  { id: 'critic', city: 'lowside', beat: 'food', traffic: { diner: 1.35 }, result: 'A TV chef praised Morty\'s Diner, and people came to try it.', texts: ['TV chef plans to praise Morty\'s Diner on air', 'Famous food critic seen eating at Morty\'s Diner, smiling', 'Morty\'s Diner may be on a TV show about great lunches'] },
  { id: 'gas', city: 'lowside', beat: 'streets', traffic: { diner: 0.68 }, result: 'A gas leak closed the street outside Morty\'s Diner.', texts: ['Gas leak found near Morty\'s Diner. The street may close', 'Street outside Morty\'s Diner could be shut for repairs', 'Gas company to dig in front of Morty\'s Diner this month'] },
];

export const STORIES: Story[] = [...ANYWHERE, ...LOWSIDE, ...COSTA_STORIES];

const LOWSIDE_LEADS: Lead[] = [
  ['Startup gets $40 million to build a smarter bench', 'You need an app to sit on it. Founder Zane Blockwell says that is the point.', 'zane'],
  ['Landlord raises rents all over town', 'She called it "exciting news". Nobody who pays rent was excited.', 'lorraine'],
  ['Mayor cuts the ribbon on a new bus stop', 'There is no bus yet. The ribbon was very nice.', 'gil'],
  ['Bank stops lending when people need it most', 'Tip from our money desk: borrow when business is good. That is when the bank says yes.', 'penelope'],
  ['Man starts four businesses, loses money in all of them', 'He says he should have fixed the first one before he started the second.', 'rudy'],
  ['Company pays an adviser $90,000', 'He told them to spend less money. They have asked him back.', 'dale'],
  ['Whole apartment building sold to one rich buyer', 'He plans to live there two weeks a year. His cat gets the top floor.', 'key'],
  ['City council meeting ends after nine hours', 'They agreed on one thing: to meet again next week.', 'gil'],
  ['Pigeons take over the park', 'Neighbors ask everybody to stop feeding them. The pigeons ask for the opposite.', 'edna'],
  ['Gym owner admits most members never show up', 'They pay every month anyway. Check what *you* pay for every month.', 'gus'],
  ['Internet star eats a sandwich, 2 million people watch', 'The sandwich shop sold out in an hour. Good word travels fast.', 'kiki'],
  ['Parking space sells for more than the car in it', 'The space has a nicer view, says the agent.', 'key'],
  ['Health inspector visits forty kitchens in one week', 'Thirty-nine passed. The last one had a goat in it.', 'bloom'],
  ['New doorbell only rings if you pay every month', 'Most people have gone back to knocking, which is free.', 'dev'],
  ['Prices at the supermarket go up again', 'Shoppers say they notice small steps less than big ones. So do shops.', 'toni'],
  ['New tower blocks the view it is named after', 'Everybody who lives in Park View Tower can see another tower.', 'delphine'],
  ['Museum opens a room full of old phone chargers', 'Most visitors said they have the same room at home.', 'office'],
  ['Money expert was wrong about everything last year', 'He is sure about this year. Look at how often somebody was right before you listen.', 'quill'],
  ['Office workers now spend half the week in meetings', 'The other half is spent planning them.', 'calendar'],
  ['Coffee shop removes its chairs and sells more coffee', 'People who stand leave faster, and that makes room for the next one.', 'sign'],
];

const LOWSIDE_ADS = [
  'LAST RESORT CAPITAL. Loans in five minutes. Paying them back takes longer.', 'FOR SALE: running machine. Used once, as a coat rack.',
  'DALE PIKE, looking for work. Hard worker, says his aunt.', 'LOST: my business plan. If found, please finish it.',
  'GIL FENWICK INSURANCE. Pay a little now, so you never pay a lot later.', 'WANTED: a business partner with money. I have the ideas.',
  'ZANE BLOCKWELL LIVE. Two hours about himself. Tickets $200.', "EDNA'S KNITTING CLUB. Bring wool. Leave with a hat.",
  'GUITAR LESSONS. Please. My neighbors are begging me.', 'FORTUNE TELLER. Closed today because of something unexpected.',
  'FOUND: one umbrella. Will return it when the rain stops.', 'LEARN TO JUGGLE. Bring three balls and somebody to pick them up.',
  'FOR RENT: small room. You can touch all four walls.', 'CORRECTION: yesterday we said it was Tuesday. It was Wednesday.',
  'USED CARS. Some of them start.', 'YOUR LUCKY NUMBER TODAY IS 7. Yesterday it was 7 as well.',
];

export const LEADS: Record<CityId, Lead[]> = { lowside: LOWSIDE_LEADS, costa: COSTA_LEADS };
export const ADS: Record<CityId, string[]> = { lowside: LOWSIDE_ADS, costa: COSTA_ADS };
