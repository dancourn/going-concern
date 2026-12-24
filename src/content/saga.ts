import type { GameEvent } from './events';
import { after, buzz, lean, rep } from './events';
import { loudest } from './chapters';
import { size, spell } from './happenings';
import { isHired } from '../sim/actions';
import { earn, spend } from '../sim/books';
import { remember } from '../sim/wire';
import type { State, Trait } from '../sim/types';

const did = (key: string) => (s: State): boolean => s.memories[key] !== undefined;
const years = (s: State): number => Math.floor((s.month + 1) / 12);

/** The second half of the story: what happens to somebody whose own name is on the sign. These are for life, like the forks in story.ts. */
export const CROSSROADS: GameEvent[] = [
  {
    id: 'fork-six', needs: 'pier', who: 'marge', followUp: true, title: 'What will Shop Six be?', when: () => true,
    text: '"You keep drawing two different shops, dear. One has a long table where *everybody* eats together. The other has only twelve chairs, and it\'s very fancy." Marge puts the two drawings side by side. "It\'s a small pier. You have to pick one."',
    choices: [
      { label: 'One long table', hint: 'For everybody', side: { pic: 'hotdog', gains: ['**9% more people** in Costa Plenty', 'Reputation settles **4 higher**'], loses: ['People pay **$0.20 less** there', 'It gets loud. Every night'] }, run: (s) => { lean(s, 'champion', 2); remember(s, 'six-table'); return 'You order a table for forty. The carpenter asks if you\'re sure. Marge says, "Make it fifty."'; } },
      { label: 'Twelve chairs', hint: 'Small, fancy, hard to get into', side: { pic: 'eye', gains: ['People pay **$0.60 more** in Costa Plenty', 'It\'s always fully booked'], loses: ['**6% fewer people** there', 'Your regulars can\'t get a table'] }, run: (s) => { lean(s, 'builder', 2); remember(s, 'six-chairs'); return 'You order twelve very good chairs. The first person calls to book one the same day. There isn\'t even a floor yet.'; } },
    ],
  },
  {
    id: 'fork-bea', needs: 'port', who: 'bea', followUp: true, title: 'Bea wants to team up', when: (s) => s.city === 'costa',
    text: '"I sent you that ticket, you know. I wanted to see if you were as good as the magazine said." Bea runs the eleven ice cream parlors in this town. She puts one ice cream on the counter, with two spoons. "You are. So we can fight over the same customers, or we can *work together*. What do you say?"',
    choices: [
      { label: 'Work with her', hint: 'You share this town', side: { pic: 'handshake', gains: ['Food costs **5% less** in Costa Plenty', '**6% more people** there. She sends you hers'], loses: ['Rent is **7% higher** there. You share her freezers', 'You have to *ask* her about things'] }, run: (s) => { lean(s, 'champion', 2); remember(s, 'with-bea'); return 'You take a spoon and shake on it. By Friday there\'s a sign in all eleven of her shops: *Hungry? Go to Yours.*'; } },
      { label: 'Compete with her', hint: 'May the best shop win', side: { pic: 'cards', gains: ['People pay **$0.30 more** in Costa Plenty', 'Crews serve **4% more** there. They want to win'], loses: ['**5% fewer people** there. She keeps hers', 'She\'ll try to hire **your best people**'] }, run: (s) => { lean(s, 'gambler', 2); remember(s, 'raced-bea'); return '"Good," says Bea, and she smiles. "I was hoping you\'d say that." Then she eats the whole ice cream by herself, looking right at you.'; } },
    ],
  },
  {
    id: 'fork-marge', needs: 'takeover', who: 'marge', followUp: true, title: 'Marge might retire', when: () => true,
    text: (s) => `"I've worked here for ${31 + years(s)} years. My sister wants me to retire and move in with her. She has a porch." Marge straightens the papers on your desk. "I'll go if you want me to. But if I stay, I'd like to *own* a small part of this. I helped build it too, you know."`,
    choices: [
      { label: 'Make her a partner', hint: 'She stays, and owns a part', side: { pic: 'marge', gains: ['Rent is **5% lower**. Nobody argues with her', 'New loans cost **2 points less** a year'], loses: ['Managers cost **15% more**. She gave them a raise', 'She checks *everything* you do'] }, run: (s) => { lean(s, 'builder', 2); remember(s, 'marge-partner'); return 'She writes her own name on the contract, slowly, and then she reads it out loud. "Well," says Marge. "Now I *really* have to be careful with your money."'; } },
      { label: 'Buy her a porch of her own', hint: 'She has earned it', side: { pic: 'palm', gains: ['Reputation settles **5 higher**', 'Managers cost **10% less**. She trained them'], loses: ['Food costs **2% more**. She always caught the mistakes', 'The office is very quiet'] }, run: (s) => { lean(s, 'champion', 2); remember(s, 'marge-porch'); return 'She leaves on Friday, and everybody cries. On Tuesday she\'s back at her desk. "I\'m just *visiting*," says Marge. "Who made this mess?"'; } },
    ],
  },
];

/** People you know, a few years on, and the ones who have only heard of you. */
export const LATER_ON: GameEvent[] = [
  {
    id: 'saga-copy', needs: 'sands', who: 'skip', followUp: true, title: 'Somebody is copying you', when: (s) => s.city === 'costa',
    text: '"Boss? There\'s a guy at the marina with a red cart and a striped umbrella, just like yours. He even copied the name. But he spelled it **YOUR\'S**." Skip shows you a photo. "Same menu, same prices. I\'m kind of flattered? But also kind of mad."',
    choices: [
      { label: 'Hire him', hint: 'Crews serve 6% more for a year', price: size(500), run: (s) => { lean(s, 'champion'); spend(s, 'You hired your copycat', size(500)(s), 'He already knew your whole menu, so he needed no training.'); spell(s, 'The kid from the marina', true, 12, { speed: 1.06 }); return 'He\'s nineteen, and he knows your whole menu by heart. He starts on Monday. He asks if he can keep the sign.'; } },
      { label: 'Send him a letter from a lawyer', hint: 'He stops, but people think you\'re mean', run: (s) => { lean(s, 'shark'); rep(s, -4); buzz(s, 0.15); return 'His cart is gone by the weekend. Everybody at the beach is talking about it, and about you.'; } },
      { label: 'Eat at his cart, and be nice about it', hint: 'Reputation up 7', run: (s) => { lean(s, 'gambler'); rep(s, 7); return 'You tell him it needs less onion. He writes that down. People love that you came, and a photo of the two of you goes all over town.'; } },
    ],
  },
  {
    id: 'saga-dale', needs: 'seasons', who: 'dale', followUp: true, title: 'Dale wants to get better', when: () => true,
    text: (s) => `"I read a book. A whole one. It was about running a business." Dale is wearing a tie. "I'm ${20 + Math.min(6, years(s))} now, and I used to be pretty lazy. But you never gave up on me. There's a business school with classes at night. I want to go, but I can't pay for it."`,
    choices: [
      { label: 'Pay for his classes', hint: 'Managers cost 8% less, for good. He trains them', price: size(700), run: (s) => { lean(s, 'builder', 2); spend(s, 'Night school for Dale', size(700)(s), 'Paying for training costs money now, and saves money every month after.'); remember(s, 'dale-school'); return 'He gets the best grade in the class. His aunt Lorraine puts it on her fridge, next to her building permits.'; } },
      { label: 'Give him more responsibility instead', hint: 'Reputation settles 2 higher, for good', run: (s) => { lean(s, 'champion', 2); remember(s, 'dale-keys'); return 'You give him his own set of keys. He opens at six every morning now, and he has never been late. He even came on Christmas. You were closed.'; } },
      { label: 'Tell him he\'s fine as he is', hint: 'Free. Reputation down 3', run: (s) => { lean(s, 'shark'); rep(s, -3); return '"Okay," says Dale. He takes the tie off and goes back to work. The rest of the crew heard it too.'; } },
    ],
  },
  {
    id: 'saga-priya', needs: 'hotel', who: 'priya', followUp: true, title: 'Bea offered Priya a job', when: (s) => did('with-bea')(s) || did('raced-bea')(s),
    text: (s) => `"Bea Solano wants me to run all eleven of her ice cream shops. The pay is good." ${did('with-bea')(s) ? '"She says it is fine, because you two are partners."' : '"She says that you two are competing, so she is allowed to ask."'} Priya loves numbers, so she has made a chart. "${isHired(s, 'priya') ? 'I like it here. But her offer is better by four percent. Can you do anything about that?' : 'I would rather work for you. But you never asked me. Would you like to ask me now?'}"`,
    choices: [
      { label: 'Put her in charge of all your numbers', hint: 'Food 3% cheaper, wages 3% higher, for good', run: (s) => { lean(s, 'builder', 2); remember(s, 'priya-chief'); return 'She says yes before you finish the sentence. On her first day she finds out where all the missing mustard has been going. It was Dale.'; } },
      { label: 'Tell her to take the better job', hint: 'Reputation up 9', run: (s) => { lean(s, 'champion', 2); rep(s, 9); return isHired(s, 'priya') ? 'She looks at you for a long time. "Nobody has ever told me that before," she says. Then she tears up the chart, and stays.' : 'She takes it, and she\'s very happy there. Every December she mails you a list of things you could do better. She\'s always right.'; } },
      { label: 'Tell Bea that Priya is hard to work with', hint: 'A lie. 4% more people for a year, reputation down 5', run: (s) => { lean(s, 'shark'); rep(s, -5); spell(s, 'Bea lost a good manager', true, 12, { passers: 1.04 }); return 'Bea takes the offer back, and Priya never finds out why. You get to keep her away from Bea. You don\'t feel great about it.'; } },
    ],
  },
  {
    id: 'saga-sterling', needs: 'estates', who: 'sterling', followUp: true, title: 'Sterling is being nice to you', when: () => true,
    text: '"I\'ve decided to *lower* your rent." Sterling Worthington has never done that for anybody. You own a tenth of his company now, and he\'s worried you\'ll buy the rest. His hands are shaking so much that his cup rattles. "Is there anything else you want? Anything at all?"',
    choices: [
      { label: 'Take the lower rent', hint: 'Rent 10% lower for a year', run: (s) => { lean(s, 'shark'); spell(s, 'Sterling lowered your rent', true, 12, { rent: 0.9 }); return 'You take it, and you don\'t say thank you. He gets so nervous that he gives you his parking space too.'; } },
      { label: 'Ask him if he\'s okay', hint: 'Reputation up 8', run: (s) => { lean(s, 'champion', 2); rep(s, 8); return '"Nobody ever asks me that," says Sterling. He sits down, and you talk for an hour. He\'s still your rival. But now he waves at you in the street.'; } },
      { label: 'Ask for his famous pen', hint: 'You could sell it', run: (s) => { lean(s, 'gambler'); earn(s, 'You sold Sterling\'s pen', size(1100)(s), 'A museum bought it. Every lease in the city was signed with it.'); return 'He laughs. You don\'t. So he hands it over. It signed every lease in this city, and a museum pays you a lot of money for it.'; } },
    ],
  },
  {
    id: 'saga-chip', needs: 'board', who: 'chip', followUp: true, title: 'Chip wants a job', when: (s) => s.stake >= 40,
    text: (s) => `Chip Worthington used to be your biggest rival. Now he's at your door with an apron, and he has ironed it. "Dad's company is almost yours. So I need a job. ${did('told-truth')(s) ? 'You were honest with me once, when you didn\'t have to be. So I came here first.' : 'I know we fought a lot. I\'m sorry about the free hot dogs.'}" He looks at his shoes. "I've never had to work before. Can you teach me?"`,
    choices: [
      { label: 'Start him on the onions', hint: 'Crews serve 3% more, for good', run: (s) => { lean(s, 'champion', 2); remember(s, 'hired-chip'); s.rival.grudge = 0; return 'He cuts forty pounds of onions, and he cries the whole time. At the end of the day he asks if he can come back tomorrow.'; } },
      { label: 'Put him out front so people can stare', hint: '12% more people for a year. Reputation down 5', run: (s) => { lean(s, 'shark'); rep(s, -5); spell(s, 'A Worthington serves the food', true, 12, { passers: 1.12 }); return 'People come from all over the city to see a rich kid hand out napkins. He thinks they like him. By spring, some of them do.'; } },
      { label: 'Tell him to start his own cart', hint: 'It worked for you', run: (s) => { lean(s, 'builder', 2); buzz(s, 0.1); return 'He does it. It\'s a small cart by the bus stop, and it\'s called **Chip\'s**. On the first day he sells four. He calls you to tell you about every single one.'; } },
    ],
  },
];

/** What the city says about you when you have been somewhere else. */
const MISSED: Record<Trait, string> = { champion: '"Everybody missed you."', shark: '"Some people were hoping you\'d stay away. Not me!"', builder: '"You own so many buildings here, and you\'re never *in* any of them."', gambler: '"People were betting on whether you\'d come back. I won ten dollars."' };
const news = (s: State): string => (did('sold-block')(s) ? 'Edna\'s old building is a gym for dogs now.' : did('saved-block')(s) ? 'Edna still has her window, thanks to you.' : 'The laundry turned into a bank, and then the bank turned into a gym.');
const gone = (n: number): string => (n < 12 ? `${n} months` : n < 24 ? 'over a year' : `over ${Math.floor(n / 12)} years`);
/** Only when you step off the ship in Lowside. How long you were gone is in `away`. */
export const HOMECOMING: GameEvent[] = [
  {
    id: 'home-street', who: 'toni', followUp: true, title: 'You\'re back!', when: (s) => (s.memories['away'] ?? 0) >= 6,
    text: (s) => `"You were gone for *${gone(s.memories['away']!)}*! So much has changed." ${s.month >= 48 ? 'Toni is on the city council now, and still just as loud. ' : ''}"${news(s)} And the new people on this street only know you from the magazine." ${MISSED[loudest(s)]}`,
    choices: [
      { label: 'Work at the cart yourself today', hint: 'Reputation up 10', run: (s) => { lean(s, 'champion', 2); rep(s, 10); return 'You put on the old apron. Somebody recognizes you after nine minutes. By dinner the line goes around the block, and everybody has a story to tell you.'; } },
      { label: 'Buy lunch for the whole street', hint: '10% more people for 9 months', price: size(900), run: (s) => { lean(s, 'builder'); spend(s, 'Lunch for the whole street', size(900)(s), 'You were gone for a long time. This is how you say sorry to a lot of people at once.'); spell(s, 'The day you came back', true, 9, { passers: 1.1 }); return 'They close the road and put tables on it. Somebody finds an accordion. New people meet you, and old friends forgive you.'; } },
      { label: 'Say you were busy', hint: 'More people for now. Reputation down 4', run: (s) => { lean(s, 'shark'); rep(s, -4); buzz(s, 0.25); return '"Sure," says Toni. It\'s the quietest thing Toni has ever said.'; } },
    ],
  },
  {
    id: 'home-kid', needs: 'pier', who: 'marge', followUp: true, title: 'A girl with a cart', when: (s) => (s.memories['away'] ?? 0) >= 2 && after('sailed', 1)(s),
    text: '"A girl has opened a hot dog cart two blocks from here. She started with nothing, just like you. Yesterday she sold *four*." Marge looks at you over her glasses. "She copies your prices. But you buy your buns by the truck, so they\'re cheap for you. She pays double. She\'ll be broke by winter."',
    choices: [
      { label: 'Sell her buns at the price you pay', hint: 'Reputation settles 3 higher, for good', run: (s) => { lean(s, 'champion', 2); remember(s, 'kid-buns'); return 'She reads the bill twice, looking for the trick. There isn\'t one. The next day she sells eleven, and she runs over to tell you.'; } },
      { label: 'Raise your prices a little, so she can too', hint: 'People pay $0.10 more, for good', run: (s) => { lean(s, 'builder'); remember(s, 'kid-room'); return 'You charge ten cents more. An hour later, so does she. Now you both earn a little more, and nobody minds ten cents.'; } },
      { label: 'Do nothing. She has to learn', hint: 'Nothing changes', run: (s) => { lean(s, 'gambler'); return '"You had *me* to help you," says Marge. At lunch she goes for a walk, and she takes her calculator with her.'; } },
    ],
  },
];
