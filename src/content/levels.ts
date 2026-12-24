import type { CityId, State, SiteId } from '../sim/types';
import { allShops, netWorth } from '../sim/books';
import { shopsIn } from '../sim/cities';
import { loved } from '../sim/menu';
import { calendarMonth } from '../sim/market';
import { SITES } from './sites';
import type { Said } from './said';

/** Everything that can be opened. The game starts with a cart, a price and nothing else. */
export type Unlock = 'crew' | 'upgrades' | 'visitors' | 'suppliers' | 'vision' | 'paper' | 'bank' | 'station' | 'managers' | 'ads' | 'plaza' | 'rival' | 'stadium' | 'diner' | 'tax' | 'pitch' | 'poker' | 'costa' | 'seasons' | 'sands' | 'shutter' | 'port' | 'hotel' | 'pier' | 'menu' | 'ideas' | 'rush' | 'land' | 'street' | 'bigger' | 'exchange' | 'seafood' | 'takeover' | 'estates' | 'legend' | 'board' | 'crown';

/** `why` is what it has to do with you: what you are building, and who has noticed. */
export interface Goal { text: string; hint: string; why: string; need: number; now: (s: State) => number; show: 'money' | 'count' }
/** Something new you can do. */
export interface Opening { id: Unlock; name: string; pic: string; what: string; how: string }
/** A photograph for the shoebox. It asks nothing of you: a breath, and a piece of the story. `photo` is its picture. */
export interface Photo { photo: string; name: string; line: Said }
interface Level extends Goal {
  /** What reaching the goal gives you. */
  opens: Opening | Photo;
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

/** What you owe on the first day, after everything you own. */
const HOLE = 7800;
/** The debt that came with the cart. */
const OWED = 12000;

/** The last photograph comes from whoever works your first corner now. The note on the back depends on what you did with the leases. */
const lastPhoto = (s: State): string => `Your very first corner, on a rainy night, with a line around the block. The new cook sent it to you. 'My first day,' it says on the back. 'Sold four hundred. Ate three.' ${s.memories['tore-leases'] !== undefined ? "And then: 'My mom has a shop. You tore up her lease, and she cried. The good kind.'" : s.memories['kept-leases'] !== undefined ? "And then: 'My mom rents her shop from you. She says to read everything before I sign it.'" : "And then: 'How did *you* start?'"}`;

/** One goal at a time. In the first year every other goal gives you a photograph instead of something new to learn, so there is time to get used to the last thing. After that the photographs thin out and the pace picks up. */
export const LEVELS: Level[] = [
  { text: 'Make $700 profit in a month', hint: 'At $3 you sell out every day. People would pay *more*.', need: 700, now: profit, show: 'money',
    why: "The cart came with a loan. The bank takes $328 every month. Miss it, and they take the cart.",
    opens: { id: 'crew', name: 'Hiring', pic: 'hire', what: 'You can only serve so many people alone. A crew serves the rest.', how: 'Hiring takes a **move**. You get three moves every month.' } },
  { text: 'Serve 1,100 hot dogs in a month', hint: 'Hire someone, and keep the price low enough that people line up.', need: 1100, now: sold, show: 'count',
    why: "You can't cook, sell and wipe the counter all at once. Now you can pay somebody to help.",
    opens: { photo: 'photo-first', name: 'The first morning', line: "'Day one,' it says on the back. 'Sold four. Ate three.'" } },
  { text: 'Have $6,000 in the bank', hint: 'Save up. Rent comes due whatever the weather does.', need: 6000, now: (s) => Math.max(0, s.cash), show: 'money',
    why: "One slow month can close a shop that has nothing saved. This is your cushion.",
    opens: { id: 'upgrades', name: 'Upgrades', pic: 'grill', what: 'A better grill serves faster. A better sign brings more people past.', how: 'You pay once and it lasts. Tap your cart, then **Grow**.' } },
  { text: 'Buy an upgrade', hint: 'Turning people away? Improve the grill. Quiet cart? Improve the sign.', need: 1, now: (s) => s.shops.reduce((a, x) => a + x.kitchen - 1 + x.looks, 0), show: 'count',
    why: "That grill is older than you are. A better one serves more people every single day.",
    opens: { photo: 'photo-edna', name: 'The first regular', line: "Edna has eaten at this cart since 1974. She made you take her picture. 'For when you're famous,' she said." } },
  { text: 'Own more than you owe', hint: 'Every month you pay some of the debt back. Everything you save counts too.', need: HOLE, now: (s) => Math.max(0, HOLE + netWorth(s)), show: 'money',
    why: "Right now you owe more than you own, so this is really the bank's cart. You just work here.",
    opens: { id: 'visitors', name: 'Visitors', pic: 'edna', what: 'Word is out, and people want things from you. What you choose follows you.', how: 'Your reputation is kept in the **Office**, with your medals.' } },
  { text: 'Hear out a visitor', hint: 'Someone will be at the cart soon. Hear them out.', need: 1, now: (s) => Object.keys(s.eventsSeen).length, show: 'count',
    why: "People in the neighborhood have started to know you. One of them wants to talk.",
    opens: { photo: 'photo-marge', name: 'The woman with the books', line: "Marge, who does your numbers. 'Found nine mistakes today,' she wrote on the back. 'All yours. You're getting better.'" } },
  { text: 'Make $2,000 profit in a month', hint: 'A better price, a better grill, or one more pair of hands.', need: 2000, now: profit, show: 'money',
    why: "The next shop costs $7,500, and this cart has to pay for it.",
    opens: { id: 'menu', name: 'A new menu', pic: 'tacos', what: 'Nobody said it had to be hot dogs. Every neighborhood loves something, and nobody knows what until somebody tries.', how: 'Tap your cart, then **Menu**. Tastes are **different in every game**, so nobody can tell you the answer.' } },
  { text: 'Sell something new', hint: 'Pick a dish on the Menu page of your cart, then end the month to see how it went.', need: 1, now: (s) => allShops(s).reduce((a, x) => a + s.known[x.site].length - 1, 0), show: 'count',
    why: "So far you only sell what your uncle sold. Try something of your own.",
    opens: { photo: 'photo-kiosk', name: 'The line at the station', line: "The Station Kiosk at 8:40 in the morning. It isn't your shop, and that isn't your line. You wrote one word on the back: 'Soon.'" } },
  { text: 'Have $11,000 in the bank', hint: 'Save up, and keep something back. The Kiosk has rent of its own.', need: 11000, now: (s) => Math.max(0, s.cash), show: 'money',
    why: "There's a kiosk for rent at the station. It costs $7,500, and you'll want some left over for a slow month.",
    opens: { id: 'station', name: 'Station Kiosk', pic: 'key', what: 'A second shop. Your uncle had it once, before the Worthingtons did. Thousands of commuters, and a bigger rent.', how: 'Tap its price in the city when you can afford it.' } },
  { text: 'Open the Station Kiosk', hint: 'It costs $7,500. Keep enough back for a bad month.', need: 1, now: has('station'), show: 'count',
    why: "It was Morty's second shop, and the first one the Worthingtons took. Take it back.",
    opens: { id: 'managers', name: 'Managers', pic: 'gus', what: 'You cannot be in two places. A manager runs a shop, even while you are away.', how: 'Tap a shop, then **Crew**.' } },
  { text: 'Hire a manager', hint: 'They cost a salary, and save you three moves a month.', need: 1, now: (s) => s.shops.filter((x) => x.manager).length, show: 'count',
    why: "You have two shops now, and you can only stand in one. Hire help, but look at the numbers yourself.",
    opens: { photo: 'photo-partner', name: 'The landlord', line: "Sterling Worthington. He owns half the buildings in the city, and most of your rent goes to him. Marge keeps him face down in the drawer." } },
  { text: 'Serve 4,000 people in a month', hint: 'Two busy stands with enough crew will get you there.', need: 4000, now: sold, show: 'count',
    why: "Edna, your oldest regular, writes your best month on the wall. She would like a bigger number.",
    opens: { id: 'suppliers', name: 'Suppliers', pic: 'butcher', what: 'Better food costs more, and brings people back. Every dish has **its own three companies**.', how: 'Tap a shop, then **Menu**. A new dish brings a new supplier.' } },
  { text: 'Reach a reputation of 60', hint: 'Better ingredients and shorter lines both help.', need: 60, now: (s) => Math.round(s.shops[0]!.reputation), show: 'count',
    why: "Happy customers come back and tell a friend. Unhappy ones tell ten.",
    opens: { id: 'rush', name: 'Lunch rush', pic: 'rush', what: "Twelve o'clock. Everyone at once. You put on the apron and do it yourself.", how: '**Once a month**, tap Work the lunch rush at your own stand. The more you serve, the more tips, and the more people hear about it.' } },
  { text: 'Serve 8 people in one lunch rush', hint: 'Tap what they ask for. Quick is good. Right is better.', need: 8, now: (s) => s.rushBest, show: 'count',
    why: "Your crew works the noon crowd every day. They'd like to see you try it.",
    opens: { id: 'vision', name: 'Money Vision', pic: 'eye', what: 'See every dollar move through the city. Green comes in, red goes out.', how: 'Tap the **eye** on the right.' } },
  { text: 'Make $5,000 profit in a month', hint: 'Tap the eye and find the thickest red stream. That is your biggest cost.', need: 5000, now: profit, show: 'money',
    why: "A woman from the bank keeps walking past and counting your customers. Give her a good number.",
    opens: { photo: 'photo-five', name: 'The view from the roof', line: "You climbed up to look at the city at night. Two of those lights are your shops. You dropped your sandwich." } },
  { text: 'Have $15,000 in the bank', hint: 'Banks like people who already have money.', need: 15000, now: (s) => Math.max(0, s.cash), show: 'money',
    why: "When the bank looks at you, it only sees the debt. Show them some savings instead.",
    opens: { id: 'bank', name: 'The bank', pic: 'bank', what: 'Now that you have money, they will lend you some. That is how it works.', how: 'Tap **Money** to borrow, repay, and see what you are worth.' } },
  { text: "Pay off Morty's debt", hint: 'Tap **Money** and pay it back early. You save all the interest that was still to come.', need: OWED, now: (s) => OWED - (s.loans.find((l) => l.id === 'morty')?.balance ?? 0), show: 'money',
    why: "It was $12,000 the day you got the cart. Pay it off, and the bank can never take the cart away.",
    opens: { id: 'paper', name: 'The Daily Grind', pic: 'paper', what: 'Three stories a month about what might happen. Pick one to get ready for, and you **earn money** if it comes true.', how: 'Tap **Paper**. Next to each name you see **how often that reporter was right**.' } },
  { text: 'Make $7,000 profit in a month', hint: 'Read the paper, and pick a story by a reporter who is often right.', need: 7000, now: profit, show: 'money',
    why: "People used to call you Morty's relative. Now they call you the boss. Keep it up.",
    opens: { id: 'tax', name: 'Tax season', pic: 'quill', what: 'You have been making money. The city has noticed. A very calm man is here about it.', how: 'What you spent on the business **lowers the bill**. He comes every April.' } },
  { text: 'Serve 5,000 people in a month', hint: 'Two busy stands with enough crew will get you there.', need: 5000, now: sold, show: 'count',
    why: "Two shops can only sell so much. It's time to think bigger than a cart.",
    opens: { id: 'ideas', name: 'Big ideas', pic: 'eye', what: 'Now and then you have a thought in the shower. You get three, you keep one, and it changes your business for good.', how: 'A new one comes **every third level**. You will never see them all in one game.' } },
  { text: 'Make $8,000 profit in a month', hint: 'Better dishes, better machines, fuller stands.', need: 8000, now: profit, show: 'money',
    why: "The city is selling the open land past the last street, but only to people who can afford to build on it.",
    opens: { id: 'land', name: 'The open land', pic: 'farm', what: 'All that grass past the last street is for sale. You decide what goes on it: a farm, a funfair, forty front doors.', how: 'Tap the **sheep** on the right. Each building helps you in its own way, and there are only **six plots**.' } },
  { text: 'Build something on your land', hint: 'Think about what you need most: cheaper food, more people, or steady money.', need: 1, now: (s) => s.land.length, show: 'count',
    why: "Every shop you run is rented, so the rent can go up. On land you own, nobody can raise it.",
    opens: { id: 'pitch', name: 'The Deep End', pic: 'delphine', what: 'A TV show where owners sell a slice of their company for cash. A new shop costs more than most people can save.', how: 'You keep the cash. They keep the slice, **every month after**. Buy it back under **Money**.' } },
  { text: 'Be worth $120,000', hint: 'What you own, minus what you owe. Land counts. So does paying off debt.', need: 120000, now: worth, show: 'money',
    why: "There's a food truck spot at the Office Plaza. It only goes to somebody with real money behind them.",
    opens: { id: 'plaza', name: 'Office Plaza Truck', pic: 'key', what: 'Your third shop, on wheels. Fewer people, but their boss is paying for lunch.', how: 'Office workers pay about **$1.30 more** than at the Corner.' } },
  { text: 'Run 3 shops at once', hint: 'The plaza costs $14,000 to open. A manager helps.', need: 3, now: (s) => s.shops.length, show: 'count',
    why: "Two shops is a good job. Three is a real company, and people have started to notice.",
    opens: { photo: 'photo-pen', name: 'The nice pen', line: "The Worthingtons offered to buy all your shops. They sent a contract and this pen. You said no, and kept the pen." } },
  { text: 'Sell what people love at 2 stands', hint: 'Try dishes, or ask around. A heart means they love it there.', need: 2, now: (s) => loved(s, allShops(s)), show: 'count',
    why: "The Worthingtons sell the same thing on every corner. You can find out what each street really wants.",
    opens: { id: 'street', name: 'Street food', pic: 'noodles', what: 'Four new things to sell. People pay more for them, and the equipment costs more too.', how: 'Find them under **Menu**. Ask around first: it takes a move, and it is cheaper than guessing.' } },
  { text: 'Make $15,000 profit in a month', hint: 'New dishes sell for more. Find out who loves them.', need: 15000, now: profit, show: 'money',
    why: "People in the city have started asking who you are. A month like this is a good answer.",
    opens: { id: 'ads', name: 'Advertising', pic: 'billboard', what: 'Buy a crowd. It fades by almost half each month.', how: 'Find it under **Grow**. Make sure you can serve them all.' } },
  { text: 'Serve 11,000 people in a month', hint: 'Advertise where you have crew to spare.', need: 11000, now: sold, show: 'count',
    why: "Some of the richest people in the city eat at your stands now. Feed enough of them, and one will invite you to play cards.",
    opens: { id: 'poker', name: 'Poker night', pic: 'cards', what: 'The people who run this city play cards on Thursdays, and do their real business between hands. Somebody asked if you play.', how: 'Beat someone and they **owe you a favor**. You can only lose what you sit down with. Find it in the **Office**.' } },
  { text: 'Make $25,000 profit in a month', hint: 'Three stands selling what people love will do it.', need: 25000, now: profit, show: 'money',
    why: "Your new customers used to be the Worthingtons' customers. They're about to notice.",
    opens: { id: 'rival', name: 'A rival', pic: 'chip', what: 'Chip Worthington. His father owns half the street, and he has just noticed that people like you better.', how: 'He copies whatever you do best. Tap his stand in the city to see what he charges.' } },
  { text: 'Outsell Chip 3 months in a row', hint: 'Sell about 60% more than he does each month. Beat him on price, or on quality.', need: 3, now: (s) => (s.rival.defeats > 0 ? 3 : s.rival.losingStreak), show: 'count',
    why: "Chip's family owns the Stadium, and they won't rent you a spot there while he's winning.",
    opens: { id: 'stadium', name: 'Stadium Stand', pic: 'key', what: 'Your fourth shop. Packed when the season is on, empty when it isn\'t.', how: 'Its rent is due in the empty months too.' } },
  { text: 'Run 4 shops at once', hint: 'The stadium costs $24,000 to open. Its winters are long.', need: 4, now: running('lowside'), show: 'count',
    why: "The Stadium is empty all winter, but you still pay rent. Your other shops have to carry it.",
    opens: { photo: 'photo-winter', name: 'Your first January', line: "The Stadium in the snow, with no games and nobody around. 'Sold two,' you wrote on the back. 'One was to me.'" } },
  { text: 'Own 3 plots of land', hint: 'Every one costs about twice the last. The first ones were a bargain.', need: 3, now: (s) => s.land.length, show: 'count',
    why: "A bad winter hurts your shops. Land keeps paying you all year.",
    opens: { id: 'bigger', name: 'Bigger buildings', pic: 'flats', what: 'The council has stopped measuring how tall things are. Everything on your land can be made one size bigger.', how: 'Tap the **sheep**, then a building. Twice the building, twice what it does.' } },
  { text: 'Sell what people love at 4 stands', hint: 'Four streets, four tastes. Ask around where you still sell the wrong thing.', need: 4, now: (s) => loved(s, allShops(s)), show: 'count',
    why: "The Diner is next, the biggest shop in the city. They'll only rent it to somebody people love.",
    opens: { photo: 'photo-signs', name: "Chip's old corner", line: "Chip closed his stand here, so the corner is for rent again. You beat a Worthington. You're allowed to look at this one twice." } },
  { text: 'Be worth $700,000', hint: 'Profit that goes back in earns its own profit.', need: 700000, now: worth, show: 'money',
    why: "The Diner is the last of the five. The Worthingtons know how much you want it, so they're asking a lot.",
    opens: { id: 'diner', name: 'Morty\'s Diner', pic: 'key', what: 'The last of your uncle\'s five shops, and the one he loved most. It has a real door and real chairs.', how: 'It\'s the biggest shop in the city, and the biggest rent.' } },
  { text: "Run all 5 of Morty's shops", hint: "Five shops, five managers' worth of problems. He did it once.", need: 5, now: running('lowside'), show: 'count',
    why: "Your uncle had all five shops for one summer, and then he lost them. You're one shop away from having them all.",
    opens: { photo: 'photo-friday', name: 'Friday at the cart', line: "Your uncle, years ago, after he lost his shops. He still had one cart and all his friends. 'Best year of my life,' he wrote on the back." } },
  { text: 'Have $200,000 in the bank', hint: 'Five shops make more than they need. Let it pile up for once.', need: 200000, now: (s) => Math.max(0, s.cash), show: 'money',
    why: "Your uncle's shops are all back. From now on you're building something of your own, and that takes money.",
    opens: { id: 'exchange', name: 'The stock exchange', pic: 'coins', what: 'Five companies, five lines that go up and down, and a broker who shouts all the numbers.', how: 'Tap **Money**, then **The exchange**. Trading takes no moves. It is **not a profit until you sell**.' } },
  { text: 'Make $25,000 from selling shares', hint: 'In total. Buy when a line has sunk for no good reason. Then wait, which is the hard part.', need: 25000, now: (s) => s.gains, show: 'money',
    why: "A magazine is writing about you. They want to know if you're good with money, or just good with onions.",
    opens: { id: 'costa', name: 'A ticket to Costa Plenty', pic: 'ship', what: 'A woman named Bea read about you in a magazine. She lives in a beach town across the water, and she mailed you a ticket. "You would do well here," she wrote. "Come and see."', how: 'You can\'t run two cities at once. Leave a **manager** in charge and tap the **ship**.' } },
  { text: 'Open a stand in Costa Plenty', hint: 'The crossing pays for your first shop there. Take enough for a quiet month.', need: 1, now: running('costa'), show: 'count',
    why: "Everybody in this city knows you now. In Costa Plenty nobody does. See if you can do it again.",
    opens: { id: 'seasons', name: 'The year ahead', pic: 'calendar', what: 'This town lives on its summers. In January it\'s you and a man with a metal detector.', how: 'Every shop now shows its **whole year**. Save in July for what you\'ll owe in January.' } },
  { text: 'Serve 60,000 people in Costa Plenty', hint: 'In total, not in one month. Summer does most of the work.', need: 60000, now: served('costa'), show: 'count',
    why: "You're new here, so nobody knows your food yet. Every customer you serve is one more who does.",
    opens: { id: 'sands', name: 'The Sands', pic: 'palm', what: 'A stand on the beach itself. The best summer in the country, and the worst winter.', how: 'Look at its **year** before you sign. The rent doesn\'t know what month it is.' } },
  { text: 'Run 2 shops in Costa Plenty', hint: 'Summer pays for the second one. Winter tests it.', need: 2, now: running('costa'), show: 'count',
    why: "In summer two shops are easy. In winter you pay for both, and the beach is empty. Save first.",
    opens: { id: 'shutter', name: 'Closed for the season', pic: 'shutter', what: 'An empty beach costs wages and buys nothing. Now you can pull the shutter down.', how: 'In a dead month, a shop can close until the crowds are back. **No wages, and half the rent.**' } },
  { text: 'Have $750,000 in the bank', hint: 'Savings for the winter. Summer money goes fast if you let it.', need: 750000, now: (s) => Math.max(0, s.cash), show: 'money',
    why: "Summer pays for winter here. Put this much away, and a bad January can't hurt you.",
    opens: { id: 'seafood', name: 'Things from the sea', pic: 'crab', what: 'Crab rolls, fish and chips, and ice with a flavor. The gulls are already in position.', how: 'Find them under **Menu**, in both cities. They cost real money to set up.' } },
  { text: 'Sell what people love at 7 stands', hint: 'In both cities together. Every neighborhood has something it would sell its shoes for.', need: 7, now: (s) => loved(s, allShops(s)), show: 'count',
    why: "Bea Solano runs eleven ice cream parlors in Costa Plenty, because she knows what every street likes. Learn it faster than she did.",
    opens: { id: 'port', name: 'Cruise Port', pic: 'anchor', what: 'The ships come when the beach is empty. Four thousand people, all hungry, all wearing the same lanyard.', how: 'Its busy months are the beach\'s dead ones. **Own both**, and winter stops being scary.' } },
  { text: 'Make a profit here in a winter month', hint: 'November to March. Close what\'s empty, and work where the ships are.', need: 1, now: wintered, show: 'count',
    why: "Most shops here lose money in winter, and a lot of them close for good. Be one that doesn't.",
    opens: { id: 'hotel', name: 'Grand Hotel', pic: 'hotel', what: 'Guests in robes who sign for everything. It belongs to Sterling Worthington, like most of the view.', how: 'They\'d pay **double** for a good hot dog. A bad one, they\'d write a letter about.' } },
  { text: 'Be worth $5,000,000', hint: "It's mostly the same as being worth $700,000, with better chairs.", need: 5000000, now: worth, show: 'money',
    why: "There's an empty shop at the end of the pier, and you have a great idea for it. Sterling Worthington owns it, and he only rents to rich people.",
    opens: { id: 'pier', name: 'Shop Six', pic: 'pier', what: 'An empty shop at the very end of the pier. Nobody has ever managed to open it. You have an idea for it that nobody has tried.', how: 'You rent it from the Worthingtons. **Read the contract before you sign it.** There are tricks in it.' } },
  { text: 'Open Shop Six', hint: 'Out at the end of the pier. Bring a pen, and read the small print.', need: 1, now: has('pier'), show: 'count',
    why: "Nobody has ever opened a shop out there. This one is completely your idea.",
    opens: { id: 'takeover', name: 'Worthington Holdings', pic: 'sterling', what: "Sterling's company owns the walls of half this game. It is also, it turns out, listed on the exchange. Anyone can buy it. Nobody has ever tried.", how: 'Tap **Money**, then **The exchange**. One piece comes up **every month**, and each costs more than the last.' } },
  { text: 'Own 10% of Worthington Holdings', hint: 'Pieces are cheaper when the market has crashed. So are most things.', need: 10, now: (s) => s.stake, show: 'count',
    why: "The Worthingtons own almost every building you rent. Buy part of their company, and part of it is yours.",
    opens: { id: 'estates', name: 'Enormous buildings', pic: 'fair', what: 'You own a tenth of the biggest landlord in two cities. The council returns your calls before you make them.', how: 'Buildings on your land can grow to a **third size**.' } },
  { text: 'Be worth $10,000,000', hint: 'You own several things you have never seen.', need: 10000000, now: worth, show: 'money',
    why: "To buy the Worthingtons' whole company, you need to be richer than they are.",
    opens: { id: 'legend', name: 'The silly money menu', pic: 'gold', what: 'Gold leaf. Twelve courses. Breakfast at ten at night. For people who read the price first and then order.', how: 'Find them under **Menu**. They cost a fortune to set up, and people pay **a great deal more**.' } },
  { text: 'Own 25% of Worthington Holdings', hint: 'A quarter gets you a chair in the room where he decides your rent.', need: 25, now: (s) => s.stake, show: 'count',
    why: "Own a quarter, and you get a seat in the meeting where they decide your rent.",
    opens: { id: 'board', name: 'A seat on the board', pic: 'handshake', what: 'There is a long table, and a jug of water nobody touches, and Sterling at the far end, not smiling for the first time in his life.', how: 'You vote on your own rent now. **Every rent is 25% lower**, in both cities.' } },
  { text: 'Own 40% of Worthington Holdings', hint: 'One piece a month. Keep the cash ready for the day it comes up.', need: 40, now: (s) => s.stake, show: 'count',
    why: "You own a quarter of his company, and Sterling keeps calling you. He sounds nervous. Keep buying.",
    opens: { photo: 'photo-chip', name: 'From Chip', line: "Chip Worthington mailed you this. 'Dad says you're ruining us,' it says on the back. 'Are you hiring?'" } },
  { text: 'Own 51% of Worthington Holdings', hint: "Buy one piece every month. He needs the money more than he says.", need: 51, now: (s) => s.stake, show: 'count',
    why: "Whoever owns more than half is in charge. That's one percent more than Sterling can stop.",
    opens: { id: 'crown', name: 'Your name on the door', pic: 'crown', what: 'It is yours. The hotel, the pier, the corner where the cart stood. The new sign says *Yours*.', how: 'The company pays you **every month** now. Tap **Money Vision** to see it arrive.' } },
  { text: 'Be worth $75,000,000', hint: 'There is nobody left to buy. There is always somebody left to feed.', need: 75000000, now: worth, show: 'money',
    why: "You started with one cart and a debt. Now other people with one cart pay rent to you. See how far you can take this.",
    opens: { photo: 'photo-rain', name: 'Day one', line: lastPhoto } },
];

/** After the last unlock the goals never stop: each one is worth twice the one before. */
const beyond = (level: number): Goal => {
  const need = 150000000 * 2 ** (level - LEVELS.length - 1);
  return { text: `Be worth $${need.toLocaleString('en-US')}`, hint: 'Nobody has ever told you to stop.', why: 'You already have everything. This one is just to see if you can.', need, now: worth, show: 'money' };
};

export const goalOf = (s: State): Goal => LEVELS[s.level - 1] ?? beyond(s.level);
/** What you did to reach this level. */
export const metAt = (level: number): string => (LEVELS[level - 2] ?? beyond(level - 1)).text;
/** What the goal you are on will give you. */
export const nextPrize = (s: State): Opening | Photo | null => LEVELS[s.level - 1]?.opens ?? null;
/** What reaching this level gave you. */
export const prizeAt = (level: number): Opening | Photo | null => LEVELS[level - 2]?.opens ?? null;
export const isPhoto = (x: Opening | Photo): x is Photo => 'photo' in x;
const opening = (l: Level): Unlock[] => (isPhoto(l.opens) ? [] : [l.opens.id]);
export const unlocks = (s: State): Unlock[] => LEVELS.slice(0, s.level - 1).flatMap(opening);
export const isOpen = (s: State, what: Unlock): boolean => unlocks(s).includes(what);
/** The levels that gave you a photograph so far. */
export const album = (s: State): number[] => LEVELS.flatMap((l, i) => (isPhoto(l.opens) && i + 1 < s.level ? [i + 2] : []));
export const goalMet = (s: State): boolean => { const g = goalOf(s); return g.now(s) >= g.need; };
export const siteOpen = (s: State, site: SiteId): boolean => { const needs = SITES[site].needs; return needs === null || isOpen(s, needs); };
/** The goal after which everything that has been built so far is open. */
export const LAST_LEVEL = LEVELS.length + 1;

/** The level you are on once these are open. */
export const levelAfter = (open: Unlock[]): number => Math.max(...open.map((id) => LEVELS.findIndex((l) => opening(l).includes(id))), -1) + 2;
