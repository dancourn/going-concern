import type { GameEvent } from './events';
import { CROSSROADS, JUNE, LATER_ON, LIST } from './saga';
import { after, buzz, lean, rep } from './events';
import { size, spell } from './happenings';
import { buyHolding, earn, spend, surpriseBill } from '../sim/books';
import { chance } from '../sim/rng';
import { remember } from '../sim/wire';
import type { State } from '../sim/types';

const did = (key: string) => (s: State): boolean => s.memories[key] !== undefined;
const forget = (s: State, key: string): void => { delete s.memories[key]; };

/** The big ones. Two answers, both permanent, and neither is the right one. */
export const FORKS: GameEvent[] = [
  {
    id: 'fork-crew', needs: 'managers', who: 'dev', followUp: true, title: 'A machine or Dev?', when: (s) => s.month >= 13 && s.shops.some((x) => x.staff > 0),
    text: '"Boss? A company sent us a cooking machine to try. It makes four hundred hot dogs an hour, and it never gets tired." Dev has cooked for you since the start. He looks at the machine, and then at you. "So... do you still need *me*?"',
    choices: [
      { label: 'Make Dev a part owner', hint: 'The crew gets a share', side: { pic: 'dev', gains: ['Crews serve **10% more**', 'Reputation settles **3 higher**'], loses: ['Wages are **8% higher**', 'You send the machine back'] }, run: (s) => { lean(s, 'champion', 2); remember(s, 'kept-crew'); return 'You write it on a napkin, and you both sign it. The next morning Dev is there before you are, and so is the whole crew.'; } },
      { label: 'Use the machine', hint: 'It works all night', side: { pic: 'zane', gains: ['Wages are **22% lower**', 'It never calls in sick'], loses: ['Reputation settles **6 lower**', 'Dev leaves. **For good**'] }, run: (s) => { lean(s, 'shark'); lean(s, 'builder'); remember(s, 'machines'); return 'You plug it in. Dev folds his apron, puts it on the counter, and says goodbye to everybody by name. Then he goes home.'; } },
    ],
  },
  {
    id: 'fork-block', needs: 'plaza', who: 'lorraine', followUp: true, title: "Edna's building", when: (s) => s.month >= 24,
    text: '"I\'m tearing down the old building behind your cart, sweetheart. I\'ll put up expensive apartments, and a gym for dogs. I just need one more signature. *Yours.* Sign, and I\'ll lower your rent for good." Edna lives in that building. She\'s at her window, watering her plants.',
    choices: [
      { label: 'Fight for the building', hint: 'With the neighbors', side: { pic: 'edna', gains: ['**7% more people**. The whole street', 'Edna keeps her home'], loses: ['Rent is **5% higher**', 'Lorraine is angry with you'] }, run: (s) => { lean(s, 'champion', 2); remember(s, 'saved-block'); rep(s, 6); return 'You stand in front of the door with forty neighbors and a trombone. At four o\'clock the bulldozer gives up and drives away. Edna waves at you from her window.'; } },
      { label: 'Sign it', hint: 'Cheaper rent', side: { pic: 'lorraine', gains: ['Rent is **14% lower**, everywhere', 'Lorraine likes you now'], loses: ['Reputation settles **5 lower**', 'Edna moves away. **For good**'] }, run: (s) => { lean(s, 'shark', 2); remember(s, 'sold-block'); return 'It only takes a morning. Edna walks past your cart with one suitcase and one plant. She has stopped here every day since 1974. Today she doesn\'t.'; } },
    ],
  },
  {
    id: 'fork-recipe', needs: 'rival', who: 'marge', followUp: true, title: 'The recipe was stolen', when: (s) => s.month >= 36,
    text: '"Oh dear. I found this in Morty\'s old tin." Marge shows you a recipe card. At the bottom it says *Property of W. Worthington, 1961*. "Your uncle\'s famous hot dog was never his. He copied it from *Chip\'s grandfather*. We can tell everybody, or we can burn this card, and nobody will ever know."',
    choices: [
      { label: 'Tell the truth', hint: 'Call Chip', side: { pic: 'chip', gains: ['Reputation settles **5 higher**', 'Chip **stops fighting** you so hard'], loses: ['Food costs **3% more**. He gets a cut', "People think less of Morty"] }, run: (s) => { lean(s, 'champion', 2); remember(s, 'told-truth'); s.rival.grudge = 0; for (const k of Object.keys(s.rival.reach) as (keyof typeof s.rival.reach)[]) s.rival.reach[k] *= 0.5; return 'Chip doesn\'t say anything for a long time. "My grandfather used to make this for *me*," he says. Then he thanks you. He sounds as surprised as you are.'; } },
      { label: 'Burn the card', hint: 'Keep it a secret', side: { pic: 'skip', gains: ['People pay **$0.20 more** for the "original"', 'Everybody still loves Morty'], loses: ['Marge saw you do it', '**There may be a copy**'] }, run: (s) => { lean(s, 'shark'); lean(s, 'gambler'); remember(s, 'burned-card'); return 'It burns in a few seconds. Marge closes the tin. "I *hope* that was the only one," she says.'; } },
    ],
  },
  {
    id: 'fork-beach', needs: 'sands', who: 'nell', followUp: true, title: 'Who gets the beach?', when: (s) => s.city === 'costa' && s.shops.some((x) => x.site === 'sands'),
    text: '"A rich club wants to rent the beach and close it to everybody else. They want your stand to stay, and their guests would pay you well." Captain Nell looks at the water. "I learned to swim here when I was four. It was *free*. You have a stand here, so they need you to say yes."',
    choices: [
      { label: 'Keep the beach free', hint: 'For everybody', side: { pic: 'palm', gains: ['**12% more people** in Costa Plenty', 'Captain Nell is proud of you'], loses: ['Crews cost **6% more** here', 'You have to keep it clean yourselves'] }, run: (s) => { lean(s, 'champion', 2); remember(s, 'open-beach'); rep(s, 6); return 'By noon there are four hundred towels on the sand, and a kite is stuck in your sign. Captain Nell salutes you.'; } },
      { label: 'Let the club have it', hint: 'Rich guests only', side: { pic: 'hotel', gains: ['People pay **$0.50 more** here', 'Your stand looks very fancy'], loses: ['**10% fewer people** in Costa Plenty', 'Local kids can\'t come in'] }, run: (s) => { lean(s, 'shark', 2); remember(s, 'private-beach'); return 'It\'s very quiet now. The guests pay double and never ask the price. On the other side of the rope, a few kids with buckets look in.'; } },
    ],
  },
  {
    id: 'fork-company', needs: 'crown', who: 'sterling', followUp: true, title: 'Four hundred shops', when: () => true,
    text: (s) => `"Four hundred shop owners signed these leases. Most of them never read what they signed." Those people all pay him high rent, and now they'll pay it to *you*. "You could let them off," says Sterling. "Or you could get very rich." He waits by the door. ${s.traits.shark > s.traits.champion ? '"I think I know which one you\'ll pick," he says.' : '"I can usually guess what people will do," he says. "With you, I really can\'t."'}`,
    choices: [
      { label: 'Tear them up', hint: 'All of them', side: { pic: 'marge', gains: ['**15% more people**, in both cities', 'Reputation settles **8 higher**'], loses: ['The company pays you **60% less**', "You'll never be as rich as he was"] }, run: (s) => { lean(s, 'champion', 3); remember(s, 'tore-leases'); return 'You and Marge tear up paper until it gets dark. Down in the street, people come out of their shops one by one. Somebody starts to clap.'; } },
      { label: 'Keep the leases', hint: 'And the money', side: { pic: 'key', gains: ['The company pays you **60% more**', 'Sterling shakes your hand'], loses: ['Reputation settles **8 lower**', '**You\'re just like him now**'] }, run: (s) => { lean(s, 'shark', 3); remember(s, 'kept-leases'); return '"I knew it," says Sterling. He hands you his key, and he teaches you his famous smile. You\'re already pretty good at it.'; } },
    ],
  },
];

/** What comes back to you later, because of what you chose. */
const ECHOES: GameEvent[] = [
  { id: 'echo-kept-name', who: 'edna', followUp: true, title: 'Friday at Morty\'s', when: (s) => after('kept-name', 7)(s) && !did('sold-block')(s), text: '"You kept his name on the cart, so I have to ask. Every Friday Morty let us old folks sit here from four until closing. The coffee was free. We\'d like our *Fridays* back."',
    choices: [
      { label: 'Fridays are yours again', hint: 'More people, for a year', run: (s) => { lean(s, 'champion'); spell(s, "Morty's Friday table", true, 12, { passers: 1.05 }); return 'They bring their own cushions. By June there\'s a waiting list, and somebody plays the accordion.'; } },
      { label: 'No. In fact, I\'m changing the name', hint: 'You take the other road: your own name on the cart', run: (s) => { lean(s, 'builder'); forget(s, 'kept-name'); remember(s, 'rebranded'); rep(s, -8); return 'Nobody argues with you. They finish their coffee, and each of them touches the old sign on the way out.'; } },
    ] },
  { id: 'echo-new-name', who: 'kiki', followUp: true, title: 'Socks with your name on them', when: after('rebranded', 7), text: '"Okay, so your new name is *everywhere* now? And a sock company called me. They want to put it on socks, and they\'ll pay you for it. For *socks*!"',
    choices: [
      { label: 'Sell them the name', hint: 'Cash now. Reputation settles 2 lower, for good', run: (s) => { lean(s, 'shark'); earn(s, 'Your name, on socks', size(1400)(s), 'A name can be worth more than the thing it is painted on. That is called a brand.'); remember(s, 'licensed-name'); return 'The socks are itchy. They sell out in two days.'; } },
      { label: 'No socks', hint: 'Reputation up 7', run: (s) => { lean(s, 'builder'); rep(s, 7); return '"Wow," says Kiki. "Nobody ever says no to me." She posts about it, and people respect you for it.'; } },
    ] },
  { id: 'echo-crew', needs: 'rival', who: 'dev', followUp: true, title: 'Dev said no to Chip', when: after('kept-crew', 8), text: '"Chip offered me double to come and work for him. I told him I own part of *this* place." Dev puts a notebook on the counter. "Also, I\'ve been working on a recipe. Do you want to try it?"',
    choices: [
      { label: 'Put his recipe on the menu', hint: '8% more people for a year', run: (s) => { lean(s, 'builder'); spell(s, "Dev's own recipe", true, 12, { passers: 1.08 }); return 'It has eleven ingredients, and at least one of them is mayonnaise. People love it.'; } },
      { label: 'Ask what he saw at Chip\'s', hint: 'It helps you beat Chip', run: (s) => { lean(s, 'shark'); s.rival.losingStreak += 2; return 'He saw everything: the prices, the rent, the recipes. You use all of it, and Chip has a very bad month.'; } },
    ] },
  { id: 'echo-machine', who: 'zane', followUp: true, title: 'The machine stopped working', when: after('machines', 8), text: '"So, tiny problem. Your cooking machine is doing an *update*. At noon. On your busiest day. Nobody at my company knows how to stop it, because we fired the people who did."',
    choices: [
      { label: 'Pay an expert to fix it', hint: 'It works again by lunch', price: size(900), run: (s) => { spend(s, 'An expert to fix the machine', size(900)(s), 'Only one person could fix it, so that person could name any price.'); return 'He pushes one button, and gives you a very big bill. He was the only one who knew which button.'; } },
      { label: 'Wait until it\'s done', hint: 'Crews serve 25% less for 2 months', run: (s) => { spell(s, 'The machine is updating', false, 2, { speed: 0.75 }); return 'It says "4% done". The next day it still says "4% done".'; } },
      { label: 'Get rid of it and call Dev', hint: 'You take the other road, and Dev comes back', price: size(1500), run: (s) => { lean(s, 'champion', 2); spend(s, 'Hiring Dev back', size(1500)(s), 'It would have been cheaper to keep him.'); forget(s, 'machines'); remember(s, 'kept-crew'); return 'He makes you say sorry twice. Then he puts his old apron back on. You had kept it.'; } },
    ] },
  { id: 'echo-edna', who: 'edna', followUp: true, title: 'A postcard from Edna', when: after('sold-block', 6), text: '"I live far away now. It\'s fine. It has an elevator. But the hot dogs here come in a *plastic bag*, dear, and nobody knows my name. I just wanted to tell somebody. Edna."',
    choices: [
      { label: 'Bring her lunch every Friday', hint: 'Reputation up 9', price: size(500), run: (s) => { lean(s, 'champion', 2); spend(s, 'Friday lunch for Edna', size(500)(s), 'It makes no money at all. Marge filed it under "other", and smiled.'); rep(s, 9); return '"You\'re late," she says. But she has set the table for two.'; } },
      { label: 'Put it in a drawer', hint: 'Free', run: (s) => { lean(s, 'shark'); return 'You close the drawer. You think about that postcard more often than you\'d like to.'; } },
    ] },
  { id: 'echo-block', who: 'lorraine', followUp: true, title: 'Lorraine makes you an offer', when: after('saved-block', 7), text: '"You stopped me from tearing down that building. Nobody has stopped me since 1998." Lorraine puts two coffees on the counter. "I like that. So come and work *with* me, and I\'ll lower your rent. Or don\'t, and stay out of my way."',
    choices: [
      { label: 'Work with her', hint: 'Rent 12% lower for a year. The neighbors won\'t like it', run: (s) => { lean(s, 'shark'); rep(s, -5); spell(s, 'A deal with Lorraine', true, 12, { rent: 0.88 }); return 'You drink the coffee, and it\'s very good. Across the street, a neighbor sees you and closes the curtain.'; } },
      { label: 'Pour the coffee on the ground', hint: 'Everybody is watching. Reputation up 8', run: (s) => { lean(s, 'champion'); rep(s, 8); buzz(s, 0.2); return 'You pour it out very slowly while she watches. The whole street talks about it for weeks.'; } },
    ] },
  { id: 'echo-card', who: 'chip', followUp: true, title: 'Chip knows about the recipe', when: (s) => after('burned-card', 9)(s) && did('burned-card')(s), text: 'For once, Chip isn\'t smiling. He puts a photocopy of the recipe card on your counter. "You burned the card," he says. "But my grandfather always made a *copy*. So everybody could find out that your uncle stole it. What are you going to do?"',
    choices: [
      { label: 'Pay him to keep quiet', hint: 'The secret stays a secret', price: size(4000), run: (s) => { lean(s, 'shark'); spend(s, "Chip's silence", size(4000)(s), 'A secret can cost you money again and again. Somebody can always ask for more.'); return 'He folds up the copy and takes the money. "This is the first thing I\'ve ever sold by myself," he says. He looks almost proud.'; } },
      { label: 'Tell everybody the truth', hint: 'You take the other road. Reputation down 12', run: (s) => { lean(s, 'champion'); forget(s, 'burned-card'); remember(s, 'told-truth'); rep(s, -12); return 'It\'s in the paper the next day. Some people are angry. Marge reads it twice. "*Good*," she says quietly.'; } },
      { label: 'Say it\'s a fake', hint: 'Half the city might believe you', run: (s) => { lean(s, 'gambler', 2); if (chance(s, 0.5)) { spell(s, 'The big recipe argument', true, 8, { passers: 1.1 }); return 'The whole city argues about it, and everybody comes to taste both hot dogs. Business is great. You don\'t sleep very well.'; } rep(s, -14); return 'Then somebody finds an old photo of Morty copying the recipe. He\'s waving at the camera. Nobody believes you now.'; } },
    ] },
  { id: 'echo-truth', who: 'chip', followUp: true, title: 'Chip wants to stay a while', when: after('told-truth', 8), text: '"I told my father about the recipe card. He only asked how much it was *worth*." Chip sits down behind your counter, next to the buns. "You were honest with me. Can I stay here for a bit? I don\'t want to go home."',
    choices: [
      { label: 'Give him an apron', hint: 'Crews serve 6% more for a year', run: (s) => { lean(s, 'champion'); spell(s, 'Chip helps out', true, 12, { speed: 1.06 }); return 'He\'s terrible at it, and he has never been so happy. He asks if he can come back on Friday.'; } },
      { label: 'Give him a hot dog, and a big bill', hint: 'He\'s rich. He won\'t notice', run: (s) => { lean(s, 'shark'); earn(s, 'One hot dog for a Worthington', size(700)(s), 'Price is whatever somebody will pay.'); return 'He pays without looking at it. You could have asked for his car.'; } },
    ] },
];

/** Doors that only open for a certain kind of person. */
export const DOORS: GameEvent[] = [
  { id: 'door-tin', door: ['champion', 1], who: 'toni', followUp: true, title: 'The street collected money', when: () => true, text: '"Everybody on this street put some money together, and it\'s for *you*! Because you\'re always good to us. You can\'t say no. My dad cried when he put his in."',
    choices: [
      { label: 'Take it, and hug everybody', hint: 'Cash, from people who like you', run: (s) => { earn(s, 'A gift from the street', size(900)(s), 'When people like you, it\'s worth real money. It just never shows up in the books until it does.'); return 'It\'s mostly coins. Marge needs a whole evening to count it, and she hums the entire time.'; } },
      { label: 'Spend it on a street party', hint: '12% more people for 6 months', run: (s) => { lean(s, 'champion'); spell(s, 'After the street party', true, 6, { passers: 1.12 }); return 'It\'s the best night this street has ever had. Nobody goes to work the next day, including you.'; } },
    ] },
  { id: 'door-schools', door: ['champion', 2], who: 'bloom', followUp: true, title: 'Lunch for every school', when: () => true, text: '"The city wants somebody to cook lunch for all of its schools. They asked me who people *trust*." Inspector Bloom almost smiles. "I told them it was you."',
    choices: [
      { label: 'Feed all the schools', hint: '15% more people, $0.20 less each, for 2 years', run: (s) => { lean(s, 'champion'); spell(s, 'Lunch for every school', true, 24, { passers: 1.15, worth: -0.2 }); return 'Eleven thousand kids eat your lunch now. All of them have opinions about the onions.'; } },
      { label: 'Only on Fridays', hint: 'Reputation up 10', run: (s) => { rep(s, 10); return 'Nobody ever misses school on a Friday again. The teachers send you a thank-you card.'; } },
    ] },
  { id: 'door-mural', door: ['champion', 3], who: 'kiki', followUp: true, title: 'A painting four floors tall', when: () => true, text: '"They\'re going to paint a giant face on the side of the bank. *Four floors tall!* The city wants it to be somebody people love. You get to pick. So who is it?"',
    choices: [
      { label: 'My uncle Morty', hint: 'Reputation settles 6 higher, for good', run: (s) => { remember(s, 'mural-morty'); return 'They even get his hat right. Marge crosses the street so she can see all of it, and she stays there until it gets dark.'; } },
      { label: 'Me', hint: '6% more people, for good', run: (s) => { remember(s, 'mural-you'); return 'It looks just like you. Pigeons love to sit on your nose.'; } },
    ] },
  { id: 'door-late', door: ['shark', 1], who: 'penelope', followUp: true, title: 'Buy other people\'s debts', when: () => true, text: '"Some people owe the bank money and don\'t pay it back. We sell those debts *cheap*. You pay us a little now, and then you collect the full amount from them. It isn\'t very nice work." Penelope looks at you. "I thought of you first."',
    choices: [
      { label: 'Buy the debts and collect them', hint: 'Usually doubles your money', price: size(900), run: (s) => { lean(s, 'shark'); const cost = size(900)(s); spend(s, 'Debts you bought cheap', cost, 'You bought debts at a discount. What you collect above that is profit.'); if (chance(s, 0.75)) { earn(s, 'They paid you', Math.round(cost * 2.1), 'Most people pay if you keep asking.'); return 'You only have to ask once. Something about your voice scares them.'; } return 'Half of them have moved away. The other half is your cousin Rudy.'; } },
      { label: 'Buy the debts and cancel them', hint: 'Reputation up 12', price: size(900), run: (s) => { lean(s, 'champion', 2); spend(s, 'Debts you canceled', size(900)(s), 'Forty people had a very good Tuesday.'); rep(s, 12); return 'Forty people get a letter that says they owe nothing. You don\'t tell anybody it was you. Penelope tells everybody.'; } },
      { label: 'No, thank you', hint: 'Nothing happens', run: () => '"That\'s a pity," says Penelope. "You\'d have been good at it."' },
    ] },
  { id: 'door-bakery', door: ['shark', 2], who: 'lorraine', followUp: true, title: 'A bakery in trouble', when: () => true, text: '"The baker down the street is broke. His oven died and he can\'t pay the rent. He\'d sell you the whole bakery at *half price*, if you ask today." Lorraine smiles. "Think about it. You\'d never pay for buns again."',
    choices: [
      { label: 'Buy it at half price', hint: 'Food 5% cheaper, for good. Reputation settles 3 lower', price: size(1600), run: (s) => { lean(s, 'shark'); buyHolding(s, 'bakery', 'A bakery', size(1600)(s), 'If you own your supplier, you keep his profit too. If you buy him on his worst day, it\'s cheap.'); remember(s, 'own-bakery'); return 'He says yes, because he has to. He leaves you his oven gloves, and a note about which door gets stuck.'; } },
      { label: 'Pay to fix his oven', hint: 'He would never forget it', price: size(1000), run: (s) => { lean(s, 'champion', 3); spend(s, "A new oven for the baker", size(1000)(s), 'You don\'t have to own something to pay for it.'); rep(s, 9); s.ingredientDeal *= 0.98; return 'He cries a little. Your buns are always warm now, and he always gives you a few extra.'; } },
      { label: 'Leave him alone', hint: 'Nothing happens', run: () => 'By Friday the bakery is gone. It\'s a phone shop now.' },
    ] },
  { id: 'door-chip', door: ['shark', 3], needs: 'rival', who: 'sterling', followUp: true, title: 'Sterling offers to stop his son', when: () => true, text: '"My son Chip loses money every month. If you ask me to, I\'ll close his stands *tonight*, and you\'ll have no rival. He\'ll never know it was us." Sterling smiles. "You just have to say it."',
    choices: [
      { label: 'Do it', hint: 'Chip is gone for 5 years', run: (s) => { lean(s, 'shark'); for (const k of Object.keys(s.rival.reach) as (keyof typeof s.rival.reach)[]) s.rival.reach[k] = 0; s.rival.returnsOn = s.month + 60; return 'In the morning all of his signs are gone. Chip sits in his car across the street. He doesn\'t know where to go.'; } },
      { label: 'Tell Chip what his father said', hint: 'Reputation up 12, and Chip owes you one', run: (s) => { lean(s, 'champion', 2); rep(s, 12); s.rival.grudge = 0; return '"He really said that?" asks Chip. He\'s quiet for a while. The next week he raises his prices, so more people come to you. It\'s his way of saying thanks.'; } },
    ] },
  { id: 'door-plans', door: ['builder', 1], who: 'marge', followUp: true, title: 'Morty\'s dream cart', when: () => true, text: '"Morty drew this in 1988. It\'s a cart where everything is just *one step* away, so you can work much faster. He never had the money to build it." Marge smooths out the paper. "You could."',
    choices: [
      { label: 'Build it', hint: 'Crews serve 5% more, for good', price: size(900), run: (s) => { lean(s, 'builder'); spend(s, "Morty's dream cart", size(900)(s), 'Fewer steps means more lunches. Small changes add up when you make them every day.'); remember(s, 'plans'); return 'It works just like he drew it. "He\'d want a radio," says Marge. So you put in a radio.'; } },
      { label: 'Hang it on the wall', hint: 'Reputation up 6', run: (s) => { rep(s, 6); return 'You frame it. Customers ask about it, and you tell them about your uncle.'; } },
    ] },
  { id: 'door-permit', door: ['builder', 2], who: 'bloom', followUp: true, title: 'Build something for the city', when: () => true, text: '"You\'re always *building* things. So the city is giving you a permit to build one more, for everybody to use. It\'s already signed." Inspector Bloom hands you a pen. "You decide what it is."',
    choices: [
      { label: 'A tram stop, right outside', hint: '10% more people for 2 years', price: size(1200), run: (s) => { lean(s, 'builder'); spend(s, 'A tram stop', size(1200)(s), 'You paid for something everybody can use, and it brings them right to your door.'); spell(s, 'The tram stops here', true, 24, { passers: 1.1 }); return 'The tram stops right in front of your counter now. The driver rings the bell when he sees you.'; } },
      { label: 'Two hundred trees', hint: 'Reputation up 11', price: size(700), run: (s) => { lean(s, 'champion'); spend(s, 'Two hundred trees', size(700)(s), 'In thirty years they\'ll be worth a lot. In shade, not in money.'); rep(s, 11); return 'They\'re still small. A little girl gives every one of them a name.'; } },
      { label: 'No, I have enough to do', hint: 'Nothing happens', run: () => 'He puts the permit back in his bag. "Nobody has ever said no to a free permit," says Bloom. He writes that down.' },
    ] },
  { id: 'door-tower', door: ['builder', 3], needs: 'land', who: 'delphine', followUp: true, title: 'The last empty lot downtown', when: () => true, text: '"There\'s one empty lot left in the middle of the city, and they\'ll only sell it to *you*. Everybody will see what you build there for a hundred years." Delphine shows you two drawings. "So. What do you want to be remembered for?"',
    choices: [
      { label: 'A tower with my name on it', hint: 'Land earns 35% more, your bills are 25% higher. For good', price: size(5000), run: (s) => { buyHolding(s, 'tower', 'A tower with your name on it', size(5000)(s), 'It\'s yours, it\'s tall, and it has a lot of windows to clean.'); remember(s, 'tower'); return 'You can see it from everywhere in the city. People use it to find their way home.'; } },
      { label: 'A free library', hint: 'Reputation settles 7 higher, for good', price: size(3000), run: (s) => { lean(s, 'champion'); spend(s, 'A library', size(3000)(s), 'It earns nothing, and it\'s always full.'); remember(s, 'library'); return 'There\'s no name on it. When people ask who paid for it, the librarian just points at your cart.'; } },
      { label: 'Leave it as a park', hint: 'Free. Reputation up 4', run: (s) => { rep(s, 4); return '"You could have had *anything*," says Delphine. Then she takes off her shoes and walks on the grass.'; } },
    ] },
  { id: 'door-horse', door: ['gambler', 1], who: 'rudy', followUp: true, title: 'A horse called Overdraft', when: () => true, text: '"I know a horse that only wins when it *rains*." Your cousin Rudy points at the sky. It\'s raining. "The race is in an hour! Come on. When have I ever been wrong?" You can think of eleven times.',
    choices: [
      { label: 'Bet on the horse', hint: 'Wins a bit less than half the time. Pays three times your bet', price: size(700), run: (s) => { lean(s, 'gambler'); const bet = size(700)(s); spend(s, 'A bet on Overdraft', bet, 'If you made this bet a hundred times, you\'d lose money. That\'s why they let you do it.'); if (chance(s, 0.42)) { earn(s, 'Overdraft wins', bet * 3, 'It was still a bad bet. It just turned out well this time.'); return 'She wins by a nose! Rudy hugs you, and then he hugs a stranger.'; } return 'The rain stops halfway through the race. So does the horse.'; } },
      { label: 'Buy the horse a carrot instead', hint: 'Reputation up 3', run: (s) => { rep(s, 3); return 'She eats it out of your hand. It\'s the best money anybody spent at that racetrack all day.'; } },
    ] },
  { id: 'door-show', door: ['gambler', 2], who: 'zane', followUp: true, title: 'The biggest show in town', when: () => true, text: '"I want to put on a huge show at your place, for one night. Fire! Singers! *Maybe* a tiger! It might make you famous, or it might be a disaster. Everybody else hung up on me. Are you in?"',
    choices: [
      { label: 'Pay for all of it, even the tiger', hint: 'Half the time people talk about it for a year', price: size(1300), run: (s) => { lean(s, 'gambler'); spend(s, 'One show, one tiger', size(1300)(s), 'High risk, high reward. The reward isn\'t promised. That\'s the risk part.'); if (chance(s, 0.55)) { spell(s, 'Everybody loved the tiger', true, 12, { passers: 1.14 }); return 'The tiger *bows* at the end. The crowd goes crazy, and everybody wants to eat where it happened.'; } spell(s, 'Nobody liked the "tiger"', false, 4, { passers: 0.92 }); return 'It isn\'t a tiger. It\'s a dog with stripes painted on, and it\'s shy. People want their money back.'; } },
      { label: 'Only pay for the singers', hint: 'Reputation up 7', price: size(400), run: (s) => { spend(s, 'Some singers', size(400)(s), 'Smaller and safer, and people still have a nice time.'); rep(s, 7); return 'They sing your whole menu. The man with the deep voice sings the part about the onions.'; } },
      { label: 'Say no', hint: 'Nothing happens', run: () => 'He calls back four times. On the last call you can hear something growling.' },
    ] },
  { id: 'door-coin', door: ['gambler', 3], who: 'sterling', followUp: true, title: 'Flip a coin for the rent', when: () => true, text: '"I hear you can\'t say no to a bet." Sterling puts a silver coin on the table. "Heads, you pay *half* the rent for a year. Tails, you pay *half more*. I\'ll even let you flip it."',
    choices: [
      { label: 'Flip it', hint: 'Half the rent for a year, or 50% more for a year', run: (s) => { lean(s, 'gambler'); if (chance(s, 0.5)) { spell(s, 'You won the coin flip', true, 12, { rent: 0.5 }); return '*Heads!* Sterling picks up the coin and looks at both sides. He can\'t believe it.'; } spell(s, 'You lost the coin flip', false, 12, { rent: 1.5 }); return '*Tails.* "Bad luck," says Sterling, and he smiles. He lets you keep the coin.'; } },
      { label: 'Put the coin in your pocket and leave', hint: 'Reputation up 6. He sends a small bill', run: (s) => { lean(s, 'champion'); rep(s, 6); surpriseBill(s, 'One silver coin', 40, 'He sent you a bill for it.'); return 'You\'re out the door before he understands what happened. The next day a bill comes in the mail: one coin, $40.'; } },
    ] },
];
export const STORY: GameEvent[] = [...CROSSROADS, ...LATER_ON, ...JUNE, ...LIST, ...FORKS, ...ECHOES, ...DOORS];
