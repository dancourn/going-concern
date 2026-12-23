import type { CityId, State, SiteId } from '../sim/types';
import { allShops, netWorth } from '../sim/books';
import { shopsIn } from '../sim/cities';
import { loved } from '../sim/menu';
import { calendarMonth } from '../sim/market';
import { SITES } from './sites';

/** Everything that can be opened. The game starts with a cart, a price and nothing else. */
export type Unlock = 'crew' | 'upgrades' | 'visitors' | 'suppliers' | 'vision' | 'paper' | 'bank' | 'station' | 'managers' | 'ads' | 'plaza' | 'rival' | 'stadium' | 'diner' | 'tax' | 'pitch' | 'poker' | 'costa' | 'seasons' | 'sands' | 'shutter' | 'port' | 'hotel' | 'pier' | 'menu' | 'ideas' | 'rush' | 'land' | 'street' | 'bigger' | 'exchange' | 'seafood' | 'takeover' | 'estates' | 'legend' | 'board' | 'crown';

export interface Goal { text: string; hint: string; need: number; now: (s: State) => number; show: 'money' | 'count' }
export interface Opening { id: Unlock; name: string; pic: string; what: string; how: string }
interface Level extends Goal {
  /** What reaching the goal opens. The last one opens nothing: the rest is still being built. */
  opens: Opening | null;
}

const last = (s: State) => s.history.at(-1);
const profit = (s: State): number => Math.max(0, last(s)?.profit ?? 0);
const sold = (s: State): number => (s.month === 1 ? 0 : s.shops.reduce((a, x) => a + (x.last?.sold ?? 0), 0));
const worth = (s: State): number => Math.max(0, netWorth(s));
const has = (site: SiteId) => (s: State): number => (allShops(s).some((x) => x.site === site) ? 1 : 0);
const running = (city: CityId) => (s: State): number => shopsIn(s, city).length;
const served = (city: CityId) => (s: State): number => shopsIn(s, city).reduce((a, x) => a + x.served, 0);
/** November to March, when the beach is empty. */
export const WINTER = [10, 11, 0, 1, 2];
const wintered = (s: State): number => (last(s) && WINTER.includes(calendarMonth(last(s)!.month)) && shopsIn(s, 'costa').reduce((a, x) => a + (x.last?.profit ?? 0), 0) > 0 ? 1 : 0);

/** One goal at a time, and one new thing for reaching it. */
export const LEVELS: Level[] = [
  { text: 'Make $700 profit in a month', hint: 'At $3 you sell out every day. People would pay *more*.', need: 700, now: profit, show: 'money',
    opens: { id: 'crew', name: 'Hiring', pic: 'hire', what: 'You can only serve so many people alone. A crew serves the rest.', how: 'Hiring takes a **move**. You get three moves every month.' } },
  { text: 'Serve 1,100 hot dogs in a month', hint: 'Hire someone, and keep the price low enough to fill the queue.', need: 1100, now: sold, show: 'count',
    opens: { id: 'upgrades', name: 'Upgrades', pic: 'grill', what: 'A better grill serves faster. A better sign brings more people past.', how: 'You pay once and it lasts. Look for **Upgrades** at your cart.' } },
  { text: 'Buy an upgrade', hint: 'Turning people away? Improve the grill. Quiet cart? Improve the sign.', need: 1, now: (s) => s.shops.reduce((a, x) => a + x.kitchen - 1 + x.looks, 0), show: 'count',
    opens: { id: 'visitors', name: 'Visitors', pic: 'edna', what: 'Word is out, and people want things from you. What you choose follows you.', how: 'Your reputation is kept in the **Office**, with your medals.' } },
  { text: 'Deal with a visitor', hint: 'Someone will be at the cart soon. Hear them out.', need: 1, now: (s) => Object.keys(s.eventsSeen).length - 1, show: 'count',
    opens: { id: 'menu', name: 'A new menu', pic: 'tacos', what: 'Nobody said it had to be hot dogs. Every neighborhood loves something, and nobody knows what until somebody tries.', how: 'Look for **What you sell** at your cart. Tastes are **different in every game**, so nobody can tell you the answer.' } },
  { text: 'Sell something new', hint: 'Pick a dish under What you sell, then end the month to see how it went.', need: 1, now: (s) => allShops(s).reduce((a, x) => a + s.known[x.site].length - 1, 0), show: 'count',
    opens: { id: 'suppliers', name: 'Suppliers', pic: 'butcher', what: 'Better sausages cost more, and bring people back. Cheap ones do the opposite.', how: 'Pick yours under **Supplier** at your cart.' } },
  { text: 'Reach a reputation of 60', hint: 'Better ingredients and shorter queues both help.', need: 60, now: (s) => Math.round(s.shops[0]!.reputation), show: 'count',
    opens: { id: 'vision', name: 'Money Vision', pic: 'eye', what: 'See every dollar move through the city. Green comes in, red goes out.', how: 'Tap the **eye** on the right.' } },
  { text: 'Make $2,000 profit in a month', hint: 'Find the thickest red stream. That is your biggest cost.', need: 2000, now: profit, show: 'money',
    opens: { id: 'ideas', name: 'Big ideas', pic: 'eye', what: 'Now and then you have a thought in the shower. You get three, you keep one, and it changes your business for good.', how: 'A new one comes **every third level**. You will never see them all in one game.' } },
  { text: 'Have $5,000 in the bank', hint: 'Save up. Rent comes due whatever the weather does.', need: 5000, now: (s) => Math.max(0, s.cash), show: 'money',
    opens: { id: 'bank', name: 'The bank', pic: 'bank', what: 'Now that you have money, they will lend you some. That is how it works.', how: 'Tap **Money** to borrow, repay, and see what you are worth.' } },
  { text: 'Have $11,000 in the bank', hint: 'Save up, or borrow it. Both work. One of them costs more.', need: 11000, now: (s) => Math.max(0, s.cash), show: 'money',
    opens: { id: 'station', name: 'Station Kiosk', pic: 'key', what: 'The second of Morty\'s five shops. Thousands of commuters, and a bigger rent.', how: 'Tap its price in the city when you can afford it.' } },
  { text: 'Open the Station Kiosk', hint: 'It costs $7,500. Keep enough back for a bad month.', need: 1, now: has('station'), show: 'count',
    opens: { id: 'managers', name: 'Managers', pic: 'gus', what: 'You cannot be in two places. A manager runs a shop, even while you are away.', how: 'Look for **Manager** at either shop.' } },
  { text: 'Hire a manager', hint: 'They cost a salary, and save you three moves a month.', need: 1, now: (s) => s.shops.filter((x) => x.manager).length, show: 'count',
    opens: { id: 'rush', name: 'Lunch rush', pic: 'rush', what: "Twelve o\\'clock. Everyone at once. You put on the apron and do it yourself.", how: '**Once a month**, tap Work the lunch rush at your own stand. The more you serve, the more tips, and the more people hear about it.' } },
  { text: 'Serve 8 people in one lunch rush', hint: 'Tap what they ask for. Quick is good. Right is better.', need: 8, now: (s) => s.rushBest, show: 'count',
    opens: { id: 'tax', name: 'Tax season', pic: 'quill', what: 'You have been making money. The city has noticed. A very calm man is here about it.', how: 'What you spent on the business **lowers the bill**. He comes every April.' } },
  { text: 'Serve 5,000 people in a month', hint: 'Two busy stands with enough crew will get you there.', need: 5000, now: sold, show: 'count',
    opens: { id: 'paper', name: 'The Daily Grind', pic: 'paper', what: 'Some of its stories hint at what happens this month. Most are nonsense.', how: 'Tap **Paper**. You can spend a move to check a story.' } },
  { text: 'Make $7,000 profit in a month', hint: 'Check the paper before a big month. Then price for it.', need: 7000, now: profit, show: 'money',
    opens: { id: 'land', name: 'The open land', pic: 'farm', what: 'All that grass past the last street is for sale. You decide what goes on it: a farm, a funfair, forty front doors.', how: 'Tap the **sheep** on the right. Each building helps you in its own way, and there are only **six plots**.' } },
  { text: 'Build something on your land', hint: 'Think about what you need most: cheaper food, more people, or steady money.', need: 1, now: (s) => s.land.length, show: 'count',
    opens: { id: 'pitch', name: 'The Deep End', pic: 'delphine', what: 'A TV show where owners sell a slice of their company for cash. A new shop costs more than most people can save.', how: 'You keep the cash. They keep the slice, **every month after**. Buy it back under **Money**.' } },
  { text: 'Be worth $120,000', hint: 'What you own, minus what you owe. Land counts. So does paying off debt.', need: 120000, now: worth, show: 'money',
    opens: { id: 'plaza', name: 'Office Plaza Truck', pic: 'key', what: 'The third of Morty\'s five. Fewer people, bigger expense accounts.', how: 'Office workers pay about **$1.30 more** than at the Corner.' } },
  { text: 'Run 3 shops at once', hint: 'The plaza costs $14,000 to open. A manager helps.', need: 3, now: (s) => s.shops.length, show: 'count',
    opens: { id: 'street', name: 'Street food', pic: 'noodles', what: 'Four new things to sell, and four new things to be wrong about. People pay more for them, and the equipment costs more too.', how: 'Find them under **What you sell**. Ask around first: it takes a move, and it is cheaper than guessing.' } },
  { text: 'Sell what people love at 2 stands', hint: 'Try dishes, or ask around. A heart means they love it there.', need: 2, now: (s) => loved(s, allShops(s)), show: 'count',
    opens: { id: 'ads', name: 'Advertising', pic: 'billboard', what: 'Buy a crowd. It fades by almost half each month.', how: 'Find it under **Upgrades**. Make sure you can serve them all.' } },
  { text: 'Serve 11,000 people in a month', hint: 'Advertise where you have crew to spare.', need: 11000, now: sold, show: 'count',
    opens: { id: 'poker', name: 'Poker night', pic: 'cards', what: 'The people who run this city play cards on Thursdays, and do their real business between hands. Morty\'s old chair is free.', how: 'Beat someone and they **owe you a favor**. You can only lose what you sit down with. Find it in the **Office**.' } },
  { text: 'Make $25,000 profit in a month', hint: 'Three stands selling what people love will do it.', need: 25000, now: profit, show: 'money',
    opens: { id: 'rival', name: 'A rival', pic: 'chip', what: 'Chip Worthington. His father took four shops from Morty, and he has just noticed you.', how: 'He copies whatever you do best. Tap his stand in the city to see what he charges.' } },
  { text: 'Outsell Chip 3 months in a row', hint: 'A month counts when you sell more than 8 for every 5 of his. Beat him on price or on quality.', need: 3, now: (s) => (s.rival.defeats > 0 ? 3 : s.rival.losingStreak), show: 'count',
    opens: { id: 'stadium', name: 'Stadium Stand', pic: 'key', what: 'The fourth of Morty\'s five. Roaring in season, a concrete desert out of it.', how: 'Its rent is due in the empty months too.' } },
  { text: 'Own 3 plots of land', hint: 'Every one costs about twice the last. The first ones were a bargain.', need: 3, now: (s) => s.land.length, show: 'count',
    opens: { id: 'bigger', name: 'Bigger buildings', pic: 'flats', what: 'The council has stopped measuring how tall things are. Everything on your land can be made one size bigger.', how: 'Tap the **sheep**, then a building. Twice the building, twice what it does.' } },
  { text: 'Be worth $700,000', hint: 'Profit that goes back in earns its own profit.', need: 700000, now: worth, show: 'money',
    opens: { id: 'diner', name: 'Morty\'s Diner', pic: 'key', what: 'The last of Morty\'s five. A real door, real chairs, and his name still over it.', how: 'It\'s the biggest shop in the city, and the biggest rent.' } },
  { text: "Run all 5 of Morty's shops", hint: "Five shops, five managers' worth of problems. He did it once.", need: 5, now: running('lowside'), show: 'count',
    opens: { id: 'exchange', name: 'The stock exchange', pic: 'coins', what: 'Five companies, five lines that go up and down, and a broker who has met your uncle.', how: 'Tap **Money**, then **The exchange**. Trading takes no moves. It is **not a profit until you sell**.' } },
  { text: 'Make $25,000 from selling shares', hint: 'In total. Buy when a line has sunk for no good reason. Then wait, which is the hard part.', need: 25000, now: (s) => s.gains, show: 'money',
    opens: { id: 'costa', name: 'A ticket to Costa Plenty', pic: 'ship', what: 'There is a key in Morty\'s desk that fits none of his five shops. Marge has found the lock. It\'s in the sun, by the sea, on the other end of a ship.', how: 'You can\'t run two cities at once. Leave a **manager** in charge and tap the **ship**.' } },
  { text: 'Open a stand in Costa Plenty', hint: 'The crossing pays for your first shop there. Take enough for a quiet month.', need: 1, now: running('costa'), show: 'count',
    opens: { id: 'seasons', name: 'The year ahead', pic: 'calendar', what: 'This town lives on its summers. In January it\'s you and a man with a metal detector.', how: 'Every shop now shows its **whole year**. Save in July for what you\'ll owe in January.' } },
  { text: 'Serve 60,000 people in Costa Plenty', hint: 'In total, not in one month. Summer does most of the work.', need: 60000, now: served('costa'), show: 'count',
    opens: { id: 'sands', name: 'The Sands', pic: 'palm', what: 'A stand on the beach itself. The best summer in the country, and the worst winter.', how: 'Look at its **year** before you sign. The rent doesn\'t know what month it is.' } },
  { text: 'Run 2 shops in Costa Plenty', hint: 'Summer pays for the second one. Winter tests it.', need: 2, now: running('costa'), show: 'count',
    opens: { id: 'shutter', name: 'Closed for the season', pic: 'shutter', what: 'An empty beach costs wages and buys nothing. Now you can pull the shutter down.', how: 'In a dead month, a shop can close until the crowds are back. **No wages, and half the rent.**' } },
  { text: 'Have $750,000 in the bank', hint: 'A fund for the winter. Morty never had one.', need: 750000, now: (s) => Math.max(0, s.cash), show: 'money',
    opens: { id: 'seafood', name: 'Things from the sea', pic: 'crab', what: 'Crab rolls, fish and chips, and ice with a flavor. The gulls are already in position.', how: 'Find them under **What you sell**, in both cities. They cost real money to set up.' } },
  { text: 'Sell what people love at 7 stands', hint: 'In both cities together. Every neighborhood has something it would sell its shoes for.', need: 7, now: (s) => loved(s, allShops(s)), show: 'count',
    opens: { id: 'port', name: 'Cruise Port', pic: 'anchor', what: 'The ships come when the beach is empty. Four thousand people, all hungry, all wearing the same lanyard.', how: 'Its busy months are the beach\'s dead ones. **Own both**, and winter stops being scary.' } },
  { text: 'Make a profit here in a winter month', hint: 'November to March. Close what\'s empty, and work where the ships are.', need: 1, now: wintered, show: 'count',
    opens: { id: 'hotel', name: 'Grand Hotel', pic: 'hotel', what: 'Guests in robes who sign for everything. It belongs to Sterling Worthington, like most of the view.', how: 'They\'d pay **double** for a good hot dog. A bad one, they\'d write a letter about.' } },
  { text: 'Be worth $5,000,000', hint: "It's mostly the same as being worth $700,000, with better chairs.", need: 5000000, now: worth, show: 'money',
    opens: { id: 'pier', name: 'Shop Six', pic: 'pier', what: 'At the end of the old pier there\'s a shop with its shutters down. Morty signed for it, and never got to open it.', how: 'The Worthingtons still hold the lease. This time, **read what they ask you to sign**.' } },
  { text: 'Open Shop Six', hint: 'Out at the end of the pier. Bring a pen, and read the small print.', need: 1, now: has('pier'), show: 'count',
    opens: { id: 'takeover', name: 'Worthington Holdings', pic: 'sterling', what: "Sterling's company owns the walls of half this game. It is also, it turns out, listed on the exchange. Anyone can buy it. Nobody has ever tried.", how: 'Tap **Money**, then **The exchange**. One piece comes up **every month**, and each costs more than the last.' } },
  { text: 'Own 10% of Worthington Holdings', hint: 'Pieces are cheaper when the market has crashed. So are most things.', need: 10, now: (s) => s.stake, show: 'count',
    opens: { id: 'estates', name: 'Enormous buildings', pic: 'fair', what: 'You own a tenth of the biggest landlord in two cities. The council returns your calls before you make them.', how: 'Buildings on your land can grow to a **third size**.' } },
  { text: 'Be worth $10,000,000', hint: 'You own several things you have never seen.', need: 10000000, now: worth, show: 'money',
    opens: { id: 'legend', name: 'The silly money menu', pic: 'gold', what: 'Gold leaf. Twelve courses. Breakfast at ten at night. For people who read the price first and then order.', how: 'Find them under **What you sell**. They cost a fortune to set up, and people pay **a great deal more**.' } },
  { text: 'Own 25% of Worthington Holdings', hint: 'A quarter gets you a chair in the room where he decides your rent.', need: 25, now: (s) => s.stake, show: 'count',
    opens: { id: 'board', name: 'A seat on the board', pic: 'handshake', what: 'There is a long table, and a jug of water nobody touches, and Sterling at the far end, not smiling for the first time in his life.', how: 'You vote on your own rent now. **Every rent is 25% lower**, in both cities.' } },
  { text: 'Own 51% of Worthington Holdings', hint: "He'll sell. They always sell. Morty did.", need: 51, now: (s) => s.stake, show: 'count',
    opens: { id: 'crown', name: "Morty's name on the door", pic: 'crown', what: 'It is yours. The hotel, the pier, the corner where the cart stood. Marge has already ordered the sign.', how: 'The company pays you **every month** now. Tap **Money Vision** to see it arrive.' } },
  { text: 'Be worth $75,000,000', hint: 'There is nobody left to buy. There is always somebody left to feed.', need: 75000000, now: worth, show: 'money', opens: null },
];

/** After the last unlock the goals never stop: each one is worth twice the one before. */
const beyond = (level: number): Goal => {
  const need = 150000000 * 2 ** (level - LEVELS.length - 1);
  return { text: `Be worth $${need.toLocaleString('en-US')}`, hint: 'Nobody has ever told you to stop.', need, now: worth, show: 'money' };
};

export const goalOf = (s: State): Goal => LEVELS[s.level - 1] ?? beyond(s.level);
export const nextUnlock = (s: State): Level['opens'] | null => LEVELS[s.level - 1]?.opens ?? null;
export const unlocks = (s: State): Unlock[] => LEVELS.slice(0, s.level - 1).flatMap((l) => l.opens?.id ?? []);
export const isOpen = (s: State, what: Unlock): boolean => unlocks(s).includes(what);
export const goalMet = (s: State): boolean => { const g = goalOf(s); return g.now(s) >= g.need; };
export const openedAt = (level: number): Level['opens'] | null => LEVELS[level - 2]?.opens ?? null;
export const siteOpen = (s: State, site: SiteId): boolean => { const needs = SITES[site].needs; return needs === null || isOpen(s, needs); };
/** The goal after which everything that has been built so far is open. */
export const LAST_LEVEL = LEVELS.length + 1;

/** The level you are on once these are open. */
export const levelAfter = (open: Unlock[]): number => Math.max(...open.map((id) => LEVELS.findIndex((l) => l.opens?.id === id)), -1) + 2;
