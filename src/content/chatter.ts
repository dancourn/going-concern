import { rankOf, shutOut, TRAIT_IDS } from '../sim/standing';
import { calendarMonth, fairPrice } from '../sim/market';
import { pull } from '../sim/menu';
import { worries } from '../sim/worries';
import type { Shop, State, WorryId } from '../sim/types';
import { DISHES } from './dishes';
import { isOpen } from './levels';
import { MANAGERS } from './sites';
import { STANDING } from './standing';

/** Everybody you can talk to in the street. */
export type Speaker = 'person' | 'kid' | 'line' | 'sprinter' | 'bather' | 'driver' | 'dog' | 'cat' | 'bird';
/** What somebody knows when you tap them: the state of the game, the shop they are standing near, and the weather. */
export interface Ear { s: State; who: Speaker; shop: Shop | null; raining: boolean }
interface Line { id: string; say: string | ((x: Fact) => string); when?: (x: Fact) => boolean; who?: readonly Speaker[]; weight?: number }
interface Fact extends Ear { near: Shop; price: string; ratio: number; food: string; worry: ReadonlySet<WorryId>; month: number; did(what: string): boolean; shut: boolean }

const GROWN: readonly Speaker[] = ['person', 'line', 'bather'], WALKING: readonly Speaker[] = ['person'], ANYBODY: readonly Speaker[] = ['person', 'line', 'bather', 'kid'];
const usd = (n: number): string => `$${n.toFixed(2)}`, lowside = (x: Fact): boolean => x.s.city === 'lowside', costa = (x: Fact): boolean => x.s.city === 'costa';
/** They are next to a shop of yours, it's open, and this is about that shop. */
const shop = (f: (x: Fact) => boolean) => (x: Fact): boolean => x.shop !== null && !x.shut && f(x);
/** True once you did something the whole city heard about, for as long as people talk about it. */
const since = (what: string, months = 40) => (x: Fact): boolean => x.s.memories[what] !== undefined && x.s.month - x.s.memories[what]! < months;

/** What the street says. Lines about your shops say what is really going on there, so listening is a way to find out what to change. */
export const CHATTER: Line[] = [
  // ---- the price ----
  { id: 'cheap-two', say: (x) => `${x.price}? I'll take two.`, when: shop((x) => x.ratio < 0.8), weight: 8 },
  { id: 'cheap-how', say: (x) => `${x.price}! How do you make any money?`, when: shop((x) => x.ratio < 0.75), weight: 6 },
  { id: 'cheap-more', say: "I'd pay more for this. Don't tell them.", when: shop((x) => x.worry.has('cheap')), weight: 7 },
  { id: 'dear-that', say: (x) => `${x.price}? For ${x.food}?`, when: shop((x) => x.ratio > 1.2), weight: 8 },
  { id: 'dear-home', say: 'At that price I can cook at home.', when: shop((x) => x.ratio > 1.15), weight: 6 },
  { id: 'dear-look', say: (x) => `I looked at the ${x.price} sign. I kept walking.`, when: shop((x) => x.worry.has('dear')), weight: 7 },
  { id: 'fair', say: (x) => `${x.price} is about right, I think.`, when: shop((x) => x.ratio > 0.9 && x.ratio < 1.08), weight: 3 },
  // ---- the line and the crew ----
  { id: 'line-shorter', say: "I'd come if the line was shorter.", when: shop((x) => x.worry.has('queue')), who: WALKING, weight: 9 },
  { id: 'line-gaveup', say: 'I gave up on that line yesterday.', when: shop((x) => (x.near.last?.turnedAway ?? 0) > 150), who: WALKING, weight: 6 },
  { id: 'line-birthday', say: 'I had a birthday in this line.', when: (x) => (x.near.last?.turnedAway ?? 0) > 60, who: ['line'], weight: 6 },
  { id: 'line-cook', say: 'One more pair of hands would help.', when: (x) => x.worry.has('queue'), who: ['line'], weight: 8 },
  { id: 'line-worth', say: 'This line had better be worth it.', who: ['line'], weight: 2 },
  { id: 'line-moving', say: 'Oh good, we moved!', who: ['line'], weight: 2 },
  { id: 'line-order', say: "I'm next! I still don't know what I want.", who: ['line'], weight: 2 },
  { id: 'line-smell', say: 'It smells even better from here.', who: ['line', 'kid'], when: (x) => x.near.supplier !== 'mystery', weight: 2 },
  { id: 'idle-crew', say: 'The crew waved at me. They looked bored.', when: shop((x) => x.worry.has('idle')), weight: 9 },
  { id: 'quick', say: 'No line at all! That was quick.', when: shop((x) => (x.near.last?.turnedAway ?? 1) === 0), who: WALKING, weight: 2 },
  { id: 'alone', say: "It's not the same when you're not there.", when: shop((x) => x.worry.has('alone')), weight: 7 },
  // ---- the food ----
  { id: 'dry', say: 'The last one was a bit dry.', when: shop((x) => x.near.supplier === 'mystery' && isOpen(x.s, 'suppliers')), weight: 7 },
  { id: 'what-in-it', say: "What's in it? No, don't tell me.", when: shop((x) => x.near.supplier === 'mystery' && isOpen(x.s, 'suppliers')), weight: 5 },
  { id: 'butcher', say: 'You can taste that it comes from a real butcher.', when: shop((x) => x.near.supplier === 'butcher'), weight: 5 },
  { id: 'better-food', say: 'Good. With better ingredients it would be great.', when: shop((x) => x.near.supplier === 'standard' && isOpen(x.s, 'suppliers')), weight: 3 },
  { id: 'cooked-slow', say: 'That kitchen has seen better days.', when: shop((x) => x.near.kitchen === 0 && isOpen(x.s, 'upgrades')), weight: 5 },
  { id: 'kitchen', say: 'Is that a new grill? It smells like a new grill.', when: shop((x) => x.near.kitchen > 1), weight: 3 },
  { id: 'just-had', say: (x) => `I came for ${x.food}. I stayed for more ${x.food}.`, when: shop((x) => x.near.reputation > 60), weight: 3 },
  { id: 'craze', who: ANYBODY, say: (x) => `Everybody wants ${DISHES[x.s.craze!.dish].unit} right now!`, when: (x) => x.s.craze !== null, weight: 5 },
  { id: 'hot-soup', say: (x) => `Hot ${x.food}? In this heat?`, when: shop((x) => DISHES[x.near.dish].climate === 'cold' && x.month >= 5 && x.month <= 7), weight: 7 },
  { id: 'cold-ice', say: (x) => `${DISHES[x.near.dish].name}, in winter? My teeth hurt.`, when: shop((x) => DISHES[x.near.dish].climate === 'hot' && (x.month < 2 || x.month === 11)), weight: 7 },
  // ---- how it looks and what people think ----
  { id: 'sign', who: ANYBODY, say: 'Is that the new sign?', when: shop((x) => x.near.looks > 0), weight: 4 },
  { id: 'handsome', who: ANYBODY, say: 'That is a very handsome stand.', when: shop((x) => x.near.looks > 1), weight: 4 },
  { id: 'no-sign', say: "Is that place open? It's hard to tell.", when: shop((x) => x.near.looks === 0 && isOpen(x.s, 'upgrades')), weight: 5 },
  { id: 'bad-name', say: 'My cousin ate there. We light a candle for him.', when: shop((x) => x.near.reputation < 35), weight: 8 },
  { id: 'bad-word', say: 'People are saying things. Not nice things.', when: shop((x) => x.worry.has('name')), weight: 7 },
  { id: 'best', say: "Best in the city. I've told everyone.", when: shop((x) => x.near.reputation > 70), weight: 5 },
  { id: 'mother', say: 'Even my mother likes it. She likes nothing.', when: shop((x) => x.near.reputation > 80), weight: 5 },
  { id: 'flyer', who: ANYBODY, say: 'I saw the flyer! Is it still going on?', when: shop((x) => x.near.buzz > 1.25), weight: 6 },
  { id: 'shut', who: ANYBODY, say: "It's closed? I got dressed for this.", when: (x) => x.shut, weight: 12 },
  { id: 'loser', say: 'I hope they stay open. It looks quiet.', when: shop((x) => x.worry.has('loser')), weight: 8 },
  { id: 'manager', say: (x) => `${MANAGERS[x.near.manager!].name} knows my order by now.`, when: shop((x) => x.near.manager !== null), weight: 5 },
  { id: 'brenda', say: 'Brenda looked at me. I stood up straight.', when: shop((x) => x.near.manager === 'brenda'), weight: 6 },
  { id: 'gus', say: 'Gus asked about my knee. He remembered!', when: shop((x) => x.near.manager === 'gus'), weight: 6 },
  { id: 'priya', say: 'Priya measures the mustard. With a ruler.', when: shop((x) => x.near.manager === 'priya'), weight: 6 },
  { id: 'dale', say: 'Dale said five minutes. That was at noon.', when: shop((x) => x.near.manager === 'dale'), weight: 6 },
  { id: 'nell', say: 'The captain told me to eat faster.', when: shop((x) => x.near.manager === 'nell'), weight: 6 },
  { id: 'skip', say: 'Skip went surfing. My order went with him.', when: shop((x) => x.near.manager === 'skip'), weight: 6 },
  { id: 'coco', say: 'Coco knew my name. I never told her.', when: shop((x) => x.near.manager === 'coco'), weight: 6 },
  // ---- the rival and the times ----
  { id: 'rival-cheap', say: (x) => `FRÄNK is only ${usd(x.s.rival.price)}, you know.`, when: shop((x) => x.s.rival.reach[x.near.site] > 0 && x.s.rival.price < x.near.price), weight: 7 },
  { id: 'rival-dear', say: (x) => `FRÄNK wants ${usd(x.s.rival.price)}. I want my money.`, when: shop((x) => x.s.rival.reach[x.near.site] > 0 && x.s.rival.price > x.near.price), weight: 6 },
  { id: 'rival-napkin', say: 'FRÄNK gave me a napkin with a logo. No food.', when: (x) => lowside(x) && isOpen(x.s, 'rival'), weight: 3 },
  { id: 'crash', say: 'Money is tight. I still eat, though.', when: (x) => x.s.market.mood === 'crash', weight: 7 },
  { id: 'crash-split', say: 'We used to buy two. Now we share.', when: (x) => x.s.market.mood === 'crash', weight: 6 },
  { id: 'boom', say: "I got a raise! I'm buying lunch for a stranger.", when: (x) => x.s.market.mood === 'boom', weight: 7 },
  { id: 'boom-barber', say: 'My barber gives stock tips now.', when: (x) => x.s.market.mood === 'boom', weight: 6 },
  // ---- the weather and the time of year ----
  { id: 'rain', who: ANYBODY, say: 'Lovely weather, if you are a duck.', when: (x) => x.raining, weight: 9 },
  { id: 'rain-bun', who: ANYBODY, say: 'Quick, before the bun gets wet!', when: (x) => x.raining, weight: 7 },
  { id: 'january', say: 'New year, new me. Same lunch.', when: (x) => x.month === 0, weight: 5 },
  { id: 'winter', say: 'Something warm in my hands. That is all I ask.', when: (x) => lowside(x) && (x.month < 2 || x.month === 11), weight: 5 },
  { id: 'spring', who: ANYBODY, say: 'First day without a coat. I miss the pockets.', when: (x) => x.month >= 2 && x.month < 5, weight: 4 },
  { id: 'summer', say: "It's so hot the pigeons are walking.", when: (x) => lowside(x) && x.month >= 5 && x.month < 8, weight: 4 },
  { id: 'autumn', say: 'I love it when the leaves do that.', when: (x) => lowside(x) && x.month >= 8 && x.month < 11, weight: 4 },
  { id: 'december', say: 'I still need eleven presents.', when: (x) => x.month === 11, weight: 6 },
  // ---- who you are ----
  { id: 'nickname', say: (x) => `You're "${known(x.s)!}", right?`, when: (x) => known(x.s) !== null, weight: 5 },
  { id: 'champion', say: "It's you! My whole street says hello.", when: (x) => rankOf(x.s, 'champion') > 0 && !shutOut(x.s, 'champion'), weight: 4 },
  { id: 'shark', say: "I'm not nervous. You're nervous.", when: (x) => rankOf(x.s, 'shark') > 0 && !shutOut(x.s, 'shark'), weight: 4 },
  { id: 'builder', say: 'Whatever you are building next, I want a window.', when: (x) => rankOf(x.s, 'builder') > 0 && !shutOut(x.s, 'builder'), weight: 4 },
  { id: 'gambler', say: 'Heads or tails? No, wait. Not with you.', when: (x) => rankOf(x.s, 'gambler') > 0 && !shutOut(x.s, 'gambler'), weight: 4 },
  { id: 'shirt', say: 'Nice shirt. Did it lose a fight?', when: (x) => x.s.outfit === 'you-wrinkled', weight: 2 },
  { id: 'suit', say: 'Look at that suit! You used to be one of us.', when: (x) => x.s.outfit === 'you-tailored', weight: 3 },
  { id: 'linen', say: 'Is that linen? My iron is afraid of linen.', when: (x) => x.s.outfit === 'you-linen', weight: 3 },
  // ---- what you did ----
  { id: 'kept-name', say: 'You kept his name on it. That was nice.', when: (x) => lowside(x) && x.did('kept-name') && !x.did('rebranded'), weight: 4 },
  { id: 'rebranded', say: 'Your own name on the cart! Morty would grin.', when: (x) => lowside(x) && since('rebranded')(x), weight: 4 },
  { id: 'raccoons', say: 'I saw a raccoon with a receipt.', when: (x) => lowside(x) && since('raccoons', 14)(x), weight: 5 },
  { id: 'edna-tab', say: 'My knitting circle eats here. On your tab.', when: (x) => lowside(x) && since('edna-tab')(x), weight: 4 },
  { id: 'library', say: 'Somebody paid for our library. Was it you?', when: (x) => lowside(x) && x.did('library'), weight: 4 },
  { id: 'toni-friend', say: 'Toni says you are one of the good ones. Loudly.', when: (x) => lowside(x) && x.did('toni-friend'), weight: 4 },
  { id: 'toni-enemy', say: "Toni has a song about you. It's catchy.", when: (x) => lowside(x) && x.did('toni-enemy'), weight: 5 },
  { id: 'helped-sal', say: 'Sal still talks about what you did for him.', when: (x) => lowside(x) && x.did('helped-sal'), weight: 4 },
  { id: 'own-sal', say: 'So you own the sausage company too? All of it?', when: (x) => x.did('own-sal'), weight: 4 },
  { id: 'saved-block', say: 'I still have my home, thanks to you.', when: (x) => lowside(x) && x.did('saved-block'), weight: 6 },
  { id: 'sold-block', say: 'I used to live on that block.', when: (x) => lowside(x) && x.did('sold-block'), weight: 6 },
  { id: 'mural-morty', say: 'They got his hat exactly right on that wall.', when: (x) => lowside(x) && x.did('mural-morty'), weight: 5 },
  { id: 'mural-you', say: 'You look bigger on the wall.', when: (x) => lowside(x) && x.did('mural-you'), weight: 5 },
  { id: 'hired-chip', say: 'Is that Chip? Chopping onions? Is he crying?', when: (x) => lowside(x) && x.did('hired-chip'), weight: 6 },
  { id: 'mocked-chip', say: 'I watched you roast that rich kid nine times.', when: (x) => lowside(x) && since('mocked-chip', 20)(x), weight: 5 },
  { id: 'exposed-chip', say: 'Napkingate! I read all of it on the bus.', when: (x) => lowside(x) && since('exposed-chip', 20)(x), weight: 5 },
  { id: 'told-truth', say: "It was his grandpa's recipe? And you told him?", when: (x) => lowside(x) && x.did('told-truth'), weight: 5 },
  { id: 'kept-crew', say: 'You sent the robot back. Dev bought cake.', when: (x) => x.did('kept-crew'), weight: 5 },
  { id: 'machines', say: 'The machine said "enjoy". I miss Dev.', when: (x) => x.did('machines'), weight: 6 },
  { id: 'tower', say: 'I can see your name from my bathtub.', when: (x) => lowside(x) && x.did('tower'), weight: 5 },
  { id: 'socks', say: "I'm wearing your socks. They itch.", when: (x) => x.did('licensed-name'), weight: 5 },
  { id: 'cartel', say: 'You and FRÄNK cost the same now. Funny, that.', when: (x) => lowside(x) && since('cartel', 14)(x), weight: 6 },
  { id: 'kid-buns', say: 'That girl with the little stand says you are fair.', when: (x) => x.did('kid-buns'), weight: 4 },
  { id: 'six-table', say: 'I sat next to a stranger. We are friends now.', when: (x) => costa(x) && x.did('six-table'), weight: 5 },
  { id: 'six-chairs', say: "I've booked a chair for next summer.", when: (x) => costa(x) && x.did('six-chairs'), weight: 5 },
  { id: 'with-bea', say: "Bea's sign told me to come to you.", when: (x) => costa(x) && x.did('with-bea'), weight: 5 },
  { id: 'raced-bea', say: "You're racing Bea? Does she know she's winning?", when: (x) => costa(x) && since('raced-bea')(x), weight: 5 },
  { id: 'open-beach', who: ANYBODY, say: 'Free beach! I brought four hundred towels.', when: (x) => costa(x) && x.did('open-beach'), weight: 5 },
  { id: 'private-beach', say: 'My kids look at the sea from behind a rope now.', when: (x) => costa(x) && x.did('private-beach'), weight: 6 },
  { id: 'pier-fund', say: 'You paid for the lights on the pier. I cried.', when: (x) => costa(x) && x.did('pier-fund'), weight: 5 },
  { id: 'tore-leases', say: 'You tore up the leases. My mom has your picture up.', when: (x) => x.did('tore-leases'), weight: 6 },
  { id: 'kept-leases', say: 'You smile just like Worthington did.', when: (x) => x.did('kept-leases'), weight: 6 },
  { id: 'award', say: 'Business of the Year! Do we bow?', when: since('award', 10), weight: 5 },
  { id: 'came-clean', say: "You said sorry in the paper. That's rare.", when: (x) => lowside(x) && since('came-clean', 14)(x), weight: 4 },
  // ---- just talking ----
  { id: 'fun-shoes', say: 'These are my running shoes. I do not run.' },
  { id: 'fun-late', say: "I'm not late. The clock is early." },
  { id: 'fun-diet', say: 'I start my diet on Monday. Any Monday.' },
  { id: 'fun-mustard', say: 'Do I have mustard on my face?' },
  { id: 'fun-lost', say: "I'm not lost. I live around here somewhere." },
  { id: 'fun-meeting', say: 'This walk is a meeting. Look busy.' },
  { id: 'fun-circle', say: "Haven't I walked past this wall before?", who: WALKING },
  { id: 'fun-hello', say: 'Hello! Do we know each other?' },
  { id: 'fun-sky', say: 'Did somebody just poke me from the sky?' },
  { id: 'fun-lamp', say: 'I said hello to a lamp post. It was polite.' },
  { id: 'fun-pocket', say: 'I have eleven keys. I know what two are for.' },
  { id: 'costa-hat', say: 'The wind has eaten three of my hats.', when: costa, weight: 2 },
  { id: 'costa-gull', say: 'Never look a gull in the eye.', when: costa, weight: 2 },
  { id: 'costa-stay', say: 'We came for a weekend. That was in March.', when: costa, weight: 2 },
  { id: 'costa-empty', say: 'I like it when it is empty. Me and the sea.', when: (x) => costa(x) && (x.month < 3 || x.month > 9), weight: 5 },
  { id: 'costa-full', say: 'I put my towel down. Now I have neighbors.', when: (x) => costa(x) && x.month >= 5 && x.month < 8, weight: 5 },
  { id: 'bath-sand', say: 'There is sand in my sandwich. It adds up.', who: ['bather'], weight: 4 },
  { id: 'bath-red', say: "I'm not red. This is my beach color.", who: ['bather'], weight: 4 },
  { id: 'bath-book', say: 'I have read this page nine times.', who: ['bather'], weight: 4 },
  { id: 'bath-hungry', say: 'Swimming makes me hungry. So does sitting.', who: ['bather'], weight: 4 },
  { id: 'bath-burn', say: 'Five more minutes. I said that at noon.', who: ['bather'], weight: 4 },
  { id: 'kid-want', say: 'Can I have two? I am two people tall.', who: ['kid'], weight: 5 },
  { id: 'kid-seven', say: "I'm seven and a half. The half is important.", who: ['kid'], weight: 5 },
  { id: 'kid-boss', say: 'When I grow up I want to be a hot dog.', who: ['kid'], weight: 5 },
  { id: 'kid-stripes', say: 'I only step on the white stripes.', who: ['kid'], weight: 5 },
  { id: 'kid-dog', say: 'Is it a real dog?', who: ['kid'], when: (x) => x.near.dish === 'dogs', weight: 5 },
  { id: 'run-sale', say: "Can't stop! Lunch!", who: ['sprinter'] }, { id: 'run-flyer', say: 'I saw the ad! Out of my way!', who: ['sprinter'] }, { id: 'run-last', say: 'Is there any left?', who: ['sprinter'] }, { id: 'run-legs', say: 'My legs are faster than me!', who: ['sprinter'] },
  { id: 'car-honk', say: 'Beep! Yes, you!', who: ['driver'] }, { id: 'car-jump', say: 'Whoa! Who did that?', who: ['driver'] }, { id: 'car-park', say: "I've been looking for parking since Tuesday.", who: ['driver'] }, { id: 'car-spring', say: 'My mechanic said it would not do that.', who: ['driver'] }, { id: 'car-smell', say: 'I can smell lunch with the windows closed!', who: ['driver'] },
  { id: 'car-line', say: 'Is that a line, or did the whole city stop?', who: ['driver'], when: (x) => x.s.shops.some((k) => (k.last?.turnedAway ?? 0) > 150), weight: 4 }, { id: 'car-dodge', say: 'I only drive around this block. Nobody knows.', who: ['driver'] },
  { id: 'dog-woof', say: 'Woof!', who: ['dog'] }, { id: 'dog-sausage', say: 'Woof? (Sausage?)', who: ['dog'], weight: 2 }, { id: 'dog-good', say: 'Woof. (I am a good boy.)', who: ['dog'], weight: 2 }, { id: 'dog-owner', say: 'Woof! (This human is mine.)', who: ['dog'], weight: 2 },
  { id: 'cat-no', say: 'Meow. (No.)', who: ['cat'], weight: 2 }, { id: 'cat-work', say: 'Meow. (I own this street.)', who: ['cat'], weight: 2 }, { id: 'cat-fish', say: 'Meow? (Do you have fish?)', who: ['cat'], weight: 2 }, { id: 'cat-pet', say: 'Purr. (Two seconds. Then I bite.)', who: ['cat'], weight: 2 },
  { id: 'bird-coo', say: 'Coo!', who: ['bird'], when: lowside }, { id: 'bird-bun', say: 'Coo. (Bun?)', who: ['bird'], when: lowside, weight: 2 }, { id: 'bird-gull', say: 'Mine! Mine!', who: ['bird'], when: costa, weight: 2 }, { id: 'bird-fries', say: 'Squawk! (Fries?)', who: ['bird'], when: costa, weight: 2 },
];
/** The most famous thing the city calls you. */
function known(s: State): string | null {
  const top = TRAIT_IDS.filter((t) => rankOf(s, t) > 0 && !shutOut(s, t)).sort((a, b) => rankOf(s, b) - rankOf(s, a) || s.traits[b] - s.traits[a])[0];
  return top ? STANDING[top][rankOf(s, top) - 1]!.title : null;
}

/** Everything this person could say right now, and how much they would like to. */
export function choices(ear: Ear): { id: string; text: string; weight: number }[] {
  const { s, shop } = ear, near = shop ?? s.shops[0]!, x: Fact = {
    ...ear, near, price: usd(near.price), ratio: near.price / Math.max(0.5, fairPrice(near.reputation, near.site) + pull(s, near.site, near.dish)), food: DISHES[near.dish].unit, shut: shop !== null && shop.shut !== null,
    worry: new Set(shop ? worries(s).filter((w) => w.site === shop.site).map((w) => w.id) : []), month: calendarMonth(s.month), did: (what) => s.memories[what] !== undefined,
  };
  return CHATTER.filter((l) => (l.who ?? GROWN).includes(ear.who) && (l.when?.(x) ?? true)).map((l) => ({ id: l.id, text: typeof l.say === 'string' ? l.say : l.say(x), weight: l.weight ?? 1 }));
}
/** Picks a line nobody has said lately. `lately` is oldest first; when everything has been said, the oldest comes back. `luck` runs from 0 to 1. */
export function chatter(ear: Ear, lately: readonly string[], luck: number): { id: string; text: string } {
  const all = choices(ear), fresh = all.filter((l) => !lately.includes(l.id)); if (all.length === 0) throw new Error(`Nobody taught a ${ear.who} to talk`);
  if (fresh.length === 0) return all.sort((a, b) => lately.lastIndexOf(a.id) - lately.lastIndexOf(b.id))[0]!;
  let left = luck * fresh.reduce((a, l) => a + l.weight, 0); return fresh.find((l) => (left -= l.weight) <= 0) ?? fresh.at(-1)!;
}
