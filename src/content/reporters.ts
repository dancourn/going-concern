import type { CityId } from '../sim/types';

/** What a story is about, and so who gets to write it. */
export type Beat = 'weather' | 'food' | 'money' | 'crowd' | 'streets' | 'sport' | 'harbor' | 'beach';
export type ReporterId = 'dot' | 'chaz' | 'winnie' | 'hank' | 'ines' | 'lou' | 'pearl' | 'barnaby' | 'fifi' | 'otto' | 'rex' | 'marina';
/** `right` and `wrong` are what they say when the month is over. Nothing here says how good they are: that is dealt out again in every game (press.ts). */
export interface Reporter { name: string; city: CityId; job: string; beats: [Beat, Beat]; motto: string; right: string; wrong: string }

/** Two people for every beat, so there is always somebody else to believe. */
export const REPORTERS: Record<ReporterId, Reporter> = {
  dot: { name: 'Dot Kowalski', city: 'lowside', job: 'Meat markets', beats: ['food', 'money'], motto: 'I count the food trucks myself, every morning.', right: 'I counted the trucks. Twice.', wrong: 'I counted wrong. Sorry.' },
  chaz: { name: 'Chaz Vandermeer', city: 'lowside', job: 'Gossip', beats: ['crowd', 'food'], motto: 'I know everybody, and everybody talks to me.', right: 'See? My friends know everything.', wrong: 'It was only gossip. *Good* gossip, though.' },
  winnie: { name: 'Winnie Gale', city: 'lowside', job: 'Weather and trains', beats: ['weather', 'streets'], motto: 'I own nine umbrellas, and I check the sky every hour.', right: 'I told you to look at the sky.', wrong: 'The forecast changed. It does that.' },
  hank: { name: 'Hank Mulligan', city: 'lowside', job: 'Sport', beats: ['sport', 'weather'], motto: 'I have never missed a home game. Or a storm.', right: 'We won this one!', wrong: 'We lost this one. Next month is another game.' },
  ines: { name: 'Ines Okafor', city: 'lowside', job: 'City hall', beats: ['streets', 'money'], motto: 'I read every page the city prints, so you don\'t have to.', right: 'It was all in the city\'s papers.', wrong: 'The city changed its plans at the last minute.' },
  lou: { name: 'Lou Sprocket', city: 'lowside', job: 'Crime', beats: ['crowd', 'sport'], motto: 'I hang around, I listen, and I write it down.', right: 'I knew a guy who knew.', wrong: 'The guy I asked was wrong.' },
  pearl: { name: 'Pearl Haddock', city: 'costa', job: 'The harbor', beats: ['harbor', 'food'], motto: 'I talk to every captain who ties up here.', right: 'I told you. *Loudly.*', wrong: 'The captain changed his mind.' },
  barnaby: { name: 'Barnaby Squall', city: 'costa', job: 'Weather', beats: ['weather', 'harbor'], motto: 'Forty years of forecasts. Some of them were right.', right: 'The sky did as I said.', wrong: 'The sky did *not* do as I said.' },
  fifi: { name: 'Fifi Marchetti', city: 'costa', job: 'Hotels and hats', beats: ['crowd', 'money'], motto: 'Hotel staff tell me everything.', right: 'The hotel staff never lie to me.', wrong: 'The hotel staff made that one up.' },
  otto: { name: 'Otto Brine', city: 'costa', job: 'Fish and money', beats: ['food', 'money'], motto: 'I follow the price of fish, and everything else follows fish.', right: 'I saw the prices move first.', wrong: 'I read the prices wrong.' },
  rex: { name: 'Rex Sandoval', city: 'costa', job: 'The beach', beats: ['beach', 'weather'], motto: 'I live on the beach. I see it all first.', right: 'I was *right there*, man.', wrong: 'I may have been asleep.' },
  marina: { name: 'Marina Voss', city: 'costa', job: 'Nights out', beats: ['beach', 'crowd'], motto: 'I am up all night, so I hear it before you do.', right: 'I heard it first. Now I need a nap.', wrong: 'Four people told me. All four were wrong.' },
};
export const REPORTER_IDS = Object.keys(REPORTERS) as ReporterId[];

/** What a story does to you, and so how you get ready for it. */
export type Kind = 'more' | 'fewer' | 'dear' | 'cheap' | 'costly' | 'easy';
interface Prep { act: string; done: string; /** Its line on the receipt, and why. */ won: [string, string]; lost: [string, string] }
export const PREP: Record<Kind, Prep> = {
  more: { act: 'Stock up', done: 'You ordered extra food. **Tip:** in a busy month you can also charge more.', won: ['Ready for the crowd', 'You ordered extra food, a crowd came, and you never ran out.'], lost: ['Extra food nobody ate', 'You ordered extra food for a crowd that never came, and had to throw it away.'] },
  fewer: { act: 'Order less', done: 'You ordered less food. **Tip:** in a quiet month, a lower price helps.', won: ['Ready for a quiet month', 'You ordered less food, few people came, and nothing was wasted.'], lost: ['Not enough food', 'You ordered less, but the usual crowd came. You had to buy more at the last minute, and that is expensive.'] },
  dear: { act: 'Buy now', done: 'You bought food for the whole month at today\'s price.', won: ['Food bought before prices rose', 'You bought your food early, at the old price, while everybody else paid more.'], lost: ['Food bought too early', 'Prices never went up. You paid to keep all that food cold for nothing.'] },
  cheap: { act: 'Wait to buy', done: 'You are waiting for lower prices before you buy.', won: ['Food bought at a low price', 'You waited, prices fell, and you filled the fridge for less.'], lost: ['Food bought too late', 'Prices never fell. You waited until you ran out, and paid extra for fast delivery.'] },
  costly: { act: 'Lock in pay', done: 'You paid your crew a little extra to agree on today\'s pay.', won: ['Pay agreed before it rose', 'Your crew had already agreed on their pay when wages went up everywhere else.'], lost: ['Extra pay for nothing', 'Wages never went up. You paid your crew extra to agree on what they already earned.'] },
  easy: { act: 'Wait to hire', done: 'You are waiting until more people want the work.', won: ['Good people for less', 'You waited, plenty of people wanted the work, and you filled your shifts for less.'], lost: ['Nobody to fill the shifts', 'Nobody new came looking for work. You had to pay temporary staff, and they are expensive.'] },
};
