import { HAPPENINGS } from '../happenings';
import { addLoan, buyHolding, earn, paymentFor, post, spend, surpriseBill } from '../../sim/books';
import { calendarMonth } from '../../sim/market';
import { chance } from '../../sim/rng';
import type { Shop, State } from '../../sim/types';
import { remember } from '../../sim/wire';
import { bound } from '../../sim/lease';
import { after, buzz, lean, rep, type GameEvent } from '../events';
import { SITES } from '../sites';

const during = (...months: number[]) => (s: State): boolean => months.includes(calendarMonth(s.month));
const stand = (s: State): Shop => s.shops[0]!;
/** Rent moves in whole dollars. */
const reprice = (shop: Shop, by: number): void => { shop.rent = Math.round(shop.rent * by); };

/** Who walks up to you in Costa Plenty. */
export const COSTA_EVENTS: GameEvent[] = [
  ...HAPPENINGS,
  {
    id: 'nell-welcome', who: 'nell', title: 'The captain wants a word', when: () => true, followUp: true,
    text: '"I drove a ferry for forty years. Then I had a fight with my boss. Now I have a lot of *time*." Captain Nell looks at your line of customers. "And I can see three things you\'re doing wrong.',
    choices: [
      { label: 'Ask her what she sees', hint: 'Free', run: (s) => { rep(s, 6); return '"Two lines, not one. And you, with the tongs: *stop apologizing*." The line moves twice as fast by lunch. She says she might be free for a job.'; } },
      { label: 'Buy her a proper breakfast', hint: '$60', cost: 60, run: (s) => { spend(s, 'Breakfast with the captain', 60, 'Some of the best money you spend buys you an hour with somebody who knows the place.'); lean(s, 'champion'); rep(s, 10); return 'By the second coffee you know who owns what in this town. It is mostly one family. "You\'ve met the son," she says.'; } },
    ],
  },
  // ---- Sterling, who has never once raised his voice ----
  {
    id: 'sterling-hello', who: 'sterling', title: 'The landlord says hello', when: () => true,
    text: '"Morty\'s family! He was like a *brother* to me." The smile arrives a second before he does. "Let me help. Thirty percent off the rent on your stand, for **six months**. Sign here."',
    choices: [
      { label: 'Sign it', hint: 'Rent down 30% for now. He folds the paper very quickly', run: (s) => { reprice(stand(s), 0.7); remember(s, 'teaser'); return '"Wonderful." He is already walking. You notice there was a second page.'; } },
      { label: 'Ask what month seven costs', hint: 'He may stop smiling', run: (s) => { lean(s, 'builder', 2); remember(s, 'asked-sterling'); reprice(stand(s), 0.95); return 'He stops smiling, briefly, like a light flickering. "Fifteen percent *more*," he says. You keep the old lease. He takes 5% off it, just to change the subject.'; } },
    ],
  },
  {
    id: 'sterling-second-page', who: 'sterling', title: 'Page two', followUp: true, when: after('teaser', 6),
    text: '"Six months already! How time *flies* when it is cheap." He unfolds the second page. "And now the normal rent. Plus fifteen percent, for the paperwork."',
    choices: [
      { label: 'Pay it', hint: 'Rent goes 15% above where it started', run: (s) => { reprice(stand(s), 1.15 / 0.7); return 'You do the sum on a napkin. The discount is paid back in a year, and then it goes on forever. The napkin goes in your wallet.'; } },
      { label: 'Buy your way out', hint: '$9,000 once, and the old rent comes back', cost: 9000, run: (s) => { spend(s, 'Out of the second page', 9000, 'You paid once to stop paying every month. Whether that is a good deal depends on how long you stay.'); reprice(stand(s), 1 / 0.7); lean(s, 'builder'); return '"A pleasure," he says, which is what he says when it was not.'; } },
    ],
  },
  {
    id: 'chip-dad', who: 'chip', title: 'Chip is on a bench', needs: 'port', when: () => true,
    text: '"I came to see my father. He gave me *four minutes*." Chip Worthington is holding an ice cream he does not seem to want. He looks about nine years old.',
    choices: [
      { label: 'Give him a hot dog', hint: 'He has never had one of yours', run: (s) => { lean(s, 'champion', 2); s.rival.grudge = Math.max(0, s.rival.grudge - 1); remember(s, 'chip-tip'); return 'He eats all of it. "It\'s annoyingly good." Then, quietly: "When you meet him about the pier, read the *polite* ones twice. That\'s where he puts things."'; } },
      { label: 'Tell him you\'re busy', hint: 'You are, technically', run: (s) => { lean(s, 'shark'); s.rival.grudge += 1; return '"Sure. Everybody is." He leaves the ice cream on the bench. A gull gets it. The gull doesn\'t want it either.'; } },
    ],
  },
  {
    id: 'lorraine-holiday', who: 'lorraine', title: 'Lorraine is on vacation', when: (s) => stand(s).rent > 4500,
    text: '"I\'m not working. I\'m just *looking* at your lease." Lorraine Pike has read it twice through her sunglasses. "Oh, honey. Who negotiated this? *August?*"',
    choices: [
      { label: 'Hire her for the afternoon', hint: '$2,500. She wants to do this', cost: 2500, run: (s) => { spend(s, 'Lorraine vs. Worthington Holdings', 2500, 'You paid once to lower a bill that comes every month. After that, every month is a refund.'); reprice(stand(s), 0.9); return 'You hear laughing from his office, and then you don\'t. Your rent drops 10%. "Sign leases in *January*," she says. "Everyone\'s charming in January."'; } },
      { label: 'Let her enjoy the beach', hint: 'Free advice, at least', run: (s) => { lean(s, 'champion'); return 'She lasts eleven minutes in the chair. "Rent never takes a vacation," she says, and goes to argue with the man who rents out the chairs.'; } },
    ],
  },
  {
    id: 'lorraine-upward', who: 'lorraine', title: 'Lorraine has drawn you a graph', followUp: true, when: (s) => s.shops.some((x) => x.site === 'pier' && bound(s, 'pier', 'upward') && x.rent > SITES.pier.rent * 1.7),
    text: '"Ten percent a year. Sounds like *nothing*, doesn\'t it?" She unfolds it. She has to keep unfolding it. "It **doubles** every seven years, honey. Then it doubles the double. He\'ll be charging you rent on the moon."',
    choices: [
      { label: 'Let her at him', hint: '$60,000, and the clause comes out for good', cost: 60000, run: (s) => { spend(s, 'Lorraine vs. the word "upward"', 60000, 'A lot of money, once. The clause would have cost more than that every few years, and then every few months.'); delete s.memories['signed-upward']; lean(s, 'builder', 2); return 'It takes her nine minutes. She comes out with the page, folded into a small boat. "*Upward*," she says, and floats it off the pier.'; } },
      { label: 'Ask her what else you could do', hint: 'Free', run: (s) => { lean(s, 'builder'); return '"Hand him back the keys. Give up the lease, wait a month, and sit down with him *again*. And this time, sweetheart, order the shrimp and read."'; } },
    ],
  },
  // ---- Planning around the calendar ----
  {
    id: 'marge-envelope', who: 'marge', title: 'Marge took a day off', when: (s) => during(5, 6, 7)(s) && s.cash > 60000,
    text: '"First one in thirty-one years. I don\'t care for it." Marge puts an empty tin on your counter. "Put **$25,000** in there. I\'ll sit on it until January. Morty never let me."',
    choices: [
      { label: 'Fill the tin', hint: '$25,000 now, back in January with interest', cost: 25000, run: (s) => { const months = (12 - calendarMonth(s.month)) % 12; s.receivables.push({ id: 'tin', from: "Marge's tin", amount: 25600, due: s.month + months }); post(s, { label: "Into Marge's tin", cash: -25000, profit: 600, group: 'finance', why: 'Not spent, only moved. Money you put away in July is worth more in January, because in January you need it.' }); lean(s, 'builder', 2); remember(s, 'marges-tin'); return 'She sits on it. Actually sits on it, for a while. "There," she says. "Now it\'s winter\'s."'; } },
      { label: 'It\'s July, Marge', hint: 'Keep the cash working', run: (s) => { lean(s, 'gambler'); return '"That\'s what he said." She folds her towel into a perfect square and goes home on the next boat.'; } },
    ],
  },
  {
    id: 'summer-hands', who: 'nell', title: 'Eleven students want jobs', when: during(3, 4, 5),
    text: '"They arrive with the swallows and leave with the towels." Nell has lined them up by height. "Take them for the *summer*, or take them for good. Different sums."',
    choices: [
      { label: 'Just for the summer', hint: '$4,500 once. Extra hands while it is busy', cost: 4500, run: (s) => { spend(s, 'Summer students', 4500, 'Dearer by the month, cheaper by the year. You pay for the busy months and nothing for the quiet ones.'); buzz(s, 0.3); rep(s, 4); return 'They are fast, cheerful and gone by September. One leaves you a very moving note about mustard.'; } },
      { label: 'Two of them, for good', hint: 'Two more on the wages, every month', run: (s) => { stand(s).staff += 2; rep(s, 3); return 'They are thrilled. They will be equally thrilled in January, when there is nobody to serve. Watch the *wages* line.'; } },
      { label: 'You have enough people', hint: 'Free', run: () => '"Those people in line don\'t think so," says Nell, but she salutes.' },
    ],
  },
  {
    id: 'winter-heaters', who: 'dev', title: "Dev has a warm idea", when: during(10, 11, 0),
    text: '"My brother says nobody buys lunch outside in winter. But what if outside was, like, *warm*?" Dev has brought one patio heater on the ferry. It had its own seat.',
    choices: [
      { label: 'Buy a row of them', hint: '$3,500. People stay longer when they\'re warm', cost: 3500, run: (s) => { spend(s, 'Patio heaters', 3500, 'You can\'t change the season. You can sometimes rent a small piece of a different one.'); buzz(s, 0.4); rep(s, 4); return 'By Friday, half the town is having lunch at your counter, and the other half is just standing near it. You start charging for *standing*, as a joke. Two people pay.'; } },
      { label: 'Sell soup instead', hint: '$400 for a very large pot', cost: 400, run: (s) => { spend(s, 'A very large pot', 400, 'A small bet that costs little if it is wrong.'); buzz(s, 0.18); return 'Hot dog soup. Nobody asks for the recipe. Everybody finishes it.'; } },
      { label: 'Wait for spring', hint: 'Free', run: () => '"Respect," says Dev. He sits under the heater by himself all afternoon. He looks very comfortable.' },
    ],
  },
  {
    id: 'gil-storm', who: 'gil', title: 'The barometer is falling', when: (s) => during(7, 8, 9)(s) && !s.insured,
    text: '"I came for the *beach*. But look at that sky." Gil Fenwick is holding his hat on with both hands. "I say this as a friend, and also as somebody with a form in his pocket. You are **not insured**."',
    choices: [
      { label: 'Get insured, today', hint: 'A small bill, every month from now on', run: (s) => { s.insured = true; lean(s, 'builder'); return 'The storm takes the roof off the bandstand and carries it to the mini golf. It takes your sign too. You are paid for the sign by Thursday.'; } },
      { label: 'It\'ll blow over', hint: 'Four in ten it doesn\'t', run: (s) => { lean(s, 'gambler', 2); if (!chance(s, 0.4)) return 'It blows over. Gil looks almost disappointed. "Well," he says. "There is always *next* year."'; const bill = surpriseBill(s, 'Storm damage', 14000, 'A big rare bill. Insurance is paying a little every month so that this line never appears.'); return `It does not blow over. It blows *through*. Your awning is found in another postcode, and the repairs cost $${bill.toLocaleString('en-US')}.`; } },
    ],
  },
  {
    id: 'skip-boards', who: 'skip', title: 'Skip has a business plan', when: () => true,
    text: '"So we rent out surfboards. From the stand. People fall off, they get hungry, they buy a hot dog. It\'s like, *vertical*?" It is written on a surfboard. It is not bad.',
    choices: [
      { label: 'Buy twenty boards', hint: '$5,000. Pays back faster in summer', cost: 5000, run: (s) => { const summer = during(4, 5, 6, 7)(s), amount = summer ? 9000 : 5600; buyHolding(s, `boards-${s.month}`, 'Twenty surfboards', 2000, 'You own things now that you can rent out more than once. That is the whole trick.'); spend(s, 'Wax, racks and a waiver', 3000, 'The boards are an asset. The wax is gone by Tuesday.'); s.receivables.push({ id: 'boards', from: 'Board rentals', amount, due: s.month + 4 }); post(s, { label: 'Board rentals, booked ahead', profit: amount, group: 'sales', why: 'Booked now, paid at the end of the season. It is profit today and cash in four months.' }); lean(s, 'builder'); return summer ? 'They are gone by nine every morning. Skip has a waiting list. He has lost the waiting list, but still.' : 'The sea is eleven degrees. Two people rent a board, and one of them is Skip. It will come right by summer.'; } },
      { label: 'Ask him about winter', hint: 'Free', run: (s) => { lean(s, 'builder'); return 'Skip thinks for a long time. "We could rent out *jackets*," he says. You both write that down.'; } },
    ],
  },
  // ---- People, and what they're worth ----
  {
    id: 'coco-names', who: 'coco', title: 'Coco knows everybody', when: () => true,
    text: '"That\'s Bernard. He comes every day at ten past twelve. Do you know what he *orders*?" You don\'t. "A customer who comes back is worth ten who don\'t. Bernard is worth **$1,900 a year**."',
    choices: [
      { label: 'Give the regulars a card', hint: '$1,200. Tenth hot dog free', cost: 1200, run: (s) => { spend(s, 'Regulars\' cards', 1200, 'It costs a lot to make somebody walk over the first time. It costs very little to make them do it again.'); rep(s, 9); return 'Bernard cries a little. He keeps the card in a frame, which rather defeats the point.'; } },
      { label: 'Learn ten names yourself', hint: 'Free, and harder than it sounds', run: (s) => { lean(s, 'champion', 2); rep(s, 6); return 'You learn eleven. The eleventh is a dog called Kevin, who is also a regular.'; } },
    ],
  },
  {
    id: 'kiki-sister', who: 'kiki', title: 'Kiki films everything', when: during(5, 6, 7, 8),
    text: '"My sister won\'t be in my videos. *You* will. Three thousand for a whole day at your stand, or I just film the line and we see what the internet does."',
    choices: [
      { label: 'Pay for the day', hint: '$3,000. She is very good at this', cost: 3000, run: (s) => { spend(s, 'A day with Kiki', 3000, 'Attention rents by the day. It pays if the people it brings come back.'); buzz(s, 0.6); return 'Four million people watch you drop a hot dog. The line goes all the way to the ferry. Coco pretends not to know either of you.'; } },
      { label: 'Let the internet decide', hint: 'Free. Half the time it is kind', run: (s) => { if (chance(s, 0.5)) { buzz(s, 0.45); return 'The clip is called "sausage person has kind eyes". You sell out three days running.'; } rep(s, -4); return 'The clip is called "is this a FOOT". It was not a foot. It does not matter now.'; } },
    ],
  },
  {
    id: 'edna-visit', who: 'edna', title: "Nell's sister is in town", when: () => true,
    text: '"I haven\'t been here since Morty\'s party. He stood on that pier in *June* and said, \'Look at that line, Edna.\' And I said, \'Morty, it\'s June.\'" She looks at the dark pier for a while.',
    choices: [
      { label: 'Ask her what happened then', hint: 'She has waited years for someone to ask', run: (s) => { lean(s, 'builder'); rep(s, 3); remember(s, 'edna-told'); return '"He bought for July until it was November. There were nine thousand buns in that shed. Then the bills came, and Mr. Worthington came with them, *smiling*." She pats your hand. "You count your buns, dear."'; } },
      { label: 'Give her and Nell a table by the water', hint: '$150, and everything on the house', cost: 150, run: (s) => { spend(s, 'A table for two sisters', 150, 'Nobody will ever be able to prove what this was worth.'); lean(s, 'champion', 2); rep(s, 7); return 'They argue about a tuna from 1984 until the sun goes down. People stop to listen, and then they order.'; } },
    ],
  },
  {
    id: 'rudy-timeshare', who: 'rudy', title: 'Rudy has a presentation', when: () => true,
    text: '"Two words: *time. Share*. You pay eighteen thousand, and one week every February this beautiful apartment is YOURS. And if you bring me three friends..." There is a free toaster.',
    choices: [
      { label: 'Buy the week', hint: '$18,000. "You can always sell it," he says', cost: 18000, run: (s) => { buyHolding(s, `timeshare-${s.month}`, 'One week in February', 3000, 'What something costs and what someone else would pay for it are two different numbers. Rudy only mentioned the first.'); spend(s, "Rudy's commission", 15000, 'The part of the price that was never the apartment.'); lean(s, 'gambler'); remember(s, 'timeshare'); return 'It rains for all seven days. The apartment has a view of another apartment. You do love the toaster.'; } },
      { label: 'Ask who would buy it from you', hint: 'Watch his face', run: (s) => { lean(s, 'builder', 2); return 'Rudy opens his mouth. Rudy closes his mouth. "Nobody\'s ever *asked* that," he says, and sits down on the toaster.'; } },
      { label: 'Take the toaster and go', hint: 'Free toaster', run: (s) => { lean(s, 'shark'); return 'You were in there for nine minutes. It is a genuinely good toaster.'; } },
    ],
  },
  {
    id: 'zane-beach', who: 'zane', title: 'Zane has pivoted to sand', needs: 'sands', when: (s) => s.cash > 40000,
    text: '"Beach. As a *service*." Zane is wearing a headset on the sand. "People subscribe to a towel. Twenty thousand gets you in early. We\'re pre-revenue, pre-towel and honestly pre-**sleep**."',
    choices: [
      { label: 'Put in $20,000', hint: 'One in five it makes $110,000. Otherwise, nothing', cost: 20000, run: (s) => { spend(s, 'Towelr, seed round', 20000, 'Four of these in five go to zero. The fifth has to pay for all of them, and it only might.'); lean(s, 'gambler', 2); if (chance(s, 0.2)) { earn(s, 'Towelr was bought', 110000, 'One in five. It feels like skill. It was one in five.'); return 'A hotel chain buys it before anybody finds out about the towels. Zane cries into the headset.'; } return 'The app launches. It is a map showing where you left your towel. You are standing next to it.'; } },
      { label: 'Sell him lunch', hint: 'He has forty engineers', run: (s) => { earn(s, 'Lunch for forty engineers', 3200, 'In a gold rush, the people selling lunch do fine.'); return 'Forty engineers, forty lunches, paid up front. By Friday there are eleven engineers. They are still hungry.'; } },
    ],
  },
  {
    id: 'quill-holiday', who: 'quill', title: 'Mr. Quill is not working', when: () => true,
    text: '"I am on vacation." Walter Quill is wearing a tie with a palm tree on it. "I would like one hot dog. I would also like, *purely as a civilian*, a receipt."',
    choices: [
      { label: 'Write him a perfect receipt', hint: 'Itemized. With the mustard', run: (s) => { lean(s, 'builder', 2); s.credit = Math.min(100, s.credit + 4); return 'He holds it up to the sun. "*Mustard, one serving, no charge.*" His voice goes. He mentions you to someone at the bank.'; } },
      { label: '"It\'s on the house"', hint: 'He may not know what to do', run: (s) => { if (chance(s, 0.5)) { lean(s, 'champion'); return 'He stands there for a full minute. "Then I shall *declare* it," he says at last, and seems happy.'; } const bill = surpriseBill(s, 'Undeclared hot dog', 850, 'Small, silly, and still a bill. Paperwork is cheap until it is missing.'); return `"An unrecorded gift to a public official." He sighs. He did not want to do this. It costs you $${bill.toLocaleString('en-US')}.`; } },
    ],
  },
  // ---- The harbor, the hotel and the pier ----
  {
    id: 'cruise-map', who: 'delphine', title: 'A place on the map', needs: 'port', when: (s) => s.shops.some((x) => x.site === 'port'),
    text: '"Every passenger gets a little map, darling. Four thousand maps a week. There are *six* stars on it, and one of them has just closed." Delphine draws a star in the air, with a fork.',
    choices: [
      { label: 'Buy the star', hint: '$9,000 for the season', cost: 9000, run: (s) => { spend(s, 'A star on the cruise map', 9000, 'You paid to be there at the one moment people decide where to eat. Most advertising is paying to be there at every other moment.'); const port = s.shops.find((x) => x.site === 'port')!; port.buzz = Math.min(2.2, port.buzz + 0.9); return 'By noon there are nine hundred lanyards at your window. They all say "Is this the star?"'; } },
      { label: 'Stand on the quay with a tray', hint: '$700 in free samples', cost: 700, run: (s) => { spend(s, 'Samples on the quay', 700, 'Cheap, slow, and it works on everyone who smells it.'); const port = s.shops.find((x) => x.site === 'port')!; port.buzz = Math.min(2.2, port.buzz + 0.35); rep(s, 3); return 'The gangway smells of onions all morning. The captain comes down twice, in a different hat.'; } },
      { label: 'They\'ll find you', hint: 'Free. Some of them will', run: () => 'Some do. They come in backward, holding the map upside down, looking for a museum.' },
    ],
  },
  {
    id: 'hotel-breakfast', who: 'delphine', title: 'Breakfast under silver', needs: 'hotel', when: (s) => s.shops.some((x) => x.site === 'hotel'),
    text: '"The Grand wants your hot dogs at breakfast. Under a *silver lid*. They order in bulk, they are thrilled, and they pay after ninety days." She smiles. "That last part is where people drown."',
    choices: [
      { label: 'Take the order', hint: '$14,000 to fill it. $24,000 comes in three months', cost: 14000, run: (s) => { spend(s, "The Grand's breakfast order", 14000, 'You paid for everything today, and the customer pays in three months. That gap is what working capital is for.'); s.receivables.push({ id: 'grand', from: 'The Grand Hotel', amount: 24000, due: s.month + 3 }); post(s, { label: 'Invoice to the Grand Hotel', profit: 24000, group: 'sales', why: 'You did the work, so it counts as profit. The cash is ninety days behind it.' }); lean(s, 'builder', 2); return 'A duke lifts the lid, stares, and asks for another. The invoice goes into a drawer with a lot of other invoices.'; } },
      { label: 'Ask for half up front', hint: 'They may say no', run: (s) => { if (chance(s, 0.55)) { earn(s, 'Half up front from the Grand', 12000, 'Their money, before your work. The nicest kind.'); spend(s, "The Grand's breakfast order", 12000, 'The same order, paid for with their money instead of yours.'); s.receivables.push({ id: 'grand', from: 'The Grand Hotel', amount: 9000, due: s.month + 3 }); post(s, { label: 'Invoice to the Grand Hotel', profit: 9000, group: 'sales', why: 'The other half. You earned it now, and it arrives in ninety days.' }); return 'The manager looks at you with new respect, and a small amount of pain. "*Half*," he agrees.'; } return '"The Grand does not pay *up front*," says the manager, as if you had asked to borrow his shoes.'; } },
      { label: 'Say no', hint: 'Keep your cash close', run: () => 'They serve waffles instead. The duke never knows what he missed.' },
    ],
  },
  {
    id: 'pier-fund', who: 'nell', title: 'Twenty years of dark', needs: 'port', when: () => true,
    text: '"Every captain on this coast used to steer by that pier." Nell doesn\'t look at it when she says it. "The town wants the lights back. The *landlord* says the wiring is a private matter. We\'re passing a hat."',
    choices: [
      { label: 'Put $8,000 in the hat', hint: 'People will remember who did', cost: 8000, run: (s) => { spend(s, 'The hat for the pier', 8000, 'Nothing comes back from this that a bank would count.'); lean(s, 'champion', 3); rep(s, 8); buzz(s, 0.2); remember(s, 'pier-fund'); return 'One bulb comes on at the end of the pier. Just one. The whole town comes out to look at it. Sterling Worthington closes his blinds.'; } },
      { label: 'Ask why it went dark', hint: 'Free', run: (s) => { lean(s, 'builder'); remember(s, 'asked-pier'); return '"The family who ran the wheel couldn\'t pay August\'s bill in February. They switched it off *themselves*, so the meter would stop." She clears her throat. "They left the wheel turning till midnight, though. For the kids."'; } },
    ],
  },
  {
    id: 'penelope-seaside', who: 'penelope', title: 'The seaside branch', needs: 'hotel', when: (s) => s.credit > 55 && !s.loans.some((l) => l.id === 'winter-line'),
    text: '"You have become a *very* reasonable person." Penelope sounds worried about it. "The bank would lend you $80,000 at 6%. Borrow when you don\'t need it, dear. When you do, we won\'t be here."',
    choices: [
      { label: 'Take it, and hold it for winter', hint: '$80,000 at 6% a year, over four years', run: (s) => { addLoan(s, { id: 'winter-line', label: 'Seaside loan', balance: 80000, rate: 0.06, payment: paymentFor(80000, 0.06, 48) }, 'Cheap, and offered while you look strong. A bank sells umbrellas when the sun is out.'); lean(s, 'builder'); return 'She stamps it with a small shell. "I have never seen anyone take one *before* the disaster," she says.'; } },
      { label: 'You don\'t need it', hint: 'No debt, no cushion', run: () => '"That is exactly when to take it," says Penelope. She writes something down, and underlines it.' },
    ],
  },
];
