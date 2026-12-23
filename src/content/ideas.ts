import type { IdeaId, Mods, State } from '../sim/types';
import { calendarMonth } from '../sim/market';

export interface Idea { name: string; pic: string; blurb: string; effect: string; mods: (s: State) => Partial<Mods> }
const always = (m: Partial<Mods>) => (): Partial<Mods> => m;
const during = (months: number[], m: Partial<Mods>) => (s: State): Partial<Mods> => (months.includes(calendarMonth(s.month)) ? m : {});

/** Every few levels you get one of three. You keep it for good, and you never see them all. */
export const IDEAS: Record<IdeaId, Idea> = {
  sauce: { name: 'Secret sauce', pic: 'chili', blurb: 'It is mayonnaise. Never tell anyone it is mayonnaise.', effect: 'People pay about **$0.30 more**, everywhere.', mods: always({ worth: 0.3 }) },
  drill: { name: 'Kitchen drill', pic: 'grill', blurb: 'Nobody enjoys it. Everybody is faster.', effect: 'Every crew serves **12% more**.', mods: always({ speed: 1.12 }) },
  bulk: { name: 'Buy by the ton', pic: 'butcher', blurb: 'You own a forklift now. Emotionally as well.', effect: 'Food costs **10% less**.', mods: always({ cost: 0.9 }) },
  charm: { name: 'Landlord whisperer', pic: 'lorraine', blurb: 'You asked how her knee was. Nobody ever asks.', effect: 'Rents are **20% lower**.', mods: always({ rent: 0.8 }) },
  gossip: { name: 'Word of mouth', pic: 'edna', blurb: 'Edna tells four people. Those are her words, not a figure of speech.', effect: 'Buzz fades **half as fast**.', mods: always({ fade: 0.5 }) },
  coffee: { name: 'The fourth coffee', pic: 'calendar', blurb: 'Your hands shake, but so much gets done.', effect: '**One more move** every month.', mods: always({ moves: 1 }) },
  coats: { name: 'Heated benches', pic: 'soup', blurb: 'They came for the warmth. They stayed because of the zipper.', effect: '**18% more people** from November to February.', mods: during([10, 11, 0, 1], { passers: 1.18 }) },
  shade: { name: 'Free sun hats', pic: 'palm', blurb: 'Your logo, on every head, in every holiday photo.', effect: '**15% more people** from May to August.', mods: during([4, 5, 6, 7], { passers: 1.15 }) },
  cards: { name: 'Tenth one free', pic: 'cards', blurb: 'The card gets lost at nine. That is how the math works.', effect: 'Reputation settles **10 points higher**.', mods: always({ rep: 10 }) },
  autopilot: { name: 'Trust the managers', pic: 'gus', blurb: 'You stopped calling on Sundays. They got better at Sundays.', effect: 'Managers cost **40% less**.', mods: always({ pay: 0.6 }) },
  napkins: { name: 'Cloth napkins', pic: 'tasting', blurb: 'The same food, served by someone who sighs.', effect: 'People pay **$0.75 more**. **13% fewer** of them come.', mods: always({ worth: 0.75, passers: 0.87 }) },
  bargain: { name: 'Pile it high', pic: 'coins', blurb: 'If you lose a little on each, you had better sell a lot.', effect: '**24% more people**. They pay **$0.50 less**.', mods: always({ passers: 1.24, worth: -0.5 }) },
  payroll: { name: 'Paid in tips', pic: 'hire', blurb: 'And in "experience", which the bank still won\'t accept.', effect: 'Wages are **15% lower**. Reputation settles **4 lower**.', mods: always({ wages: 0.85, rep: -4 }) },
  golf: { name: 'Golf with Penelope', pic: 'penelope', blurb: 'You let her win. She knows. It still works.', effect: 'Loans cost **3 points less** a year, and the bank lends half as much again.', mods: always({ rate: -0.03, lend: 1.5 }) },
  boat: { name: 'The boat is an office', pic: 'quill', blurb: 'Walter has questions about the boat. You have answers about the boat.', effect: 'You pay **30% less tax**.', mods: always({ tax: 0.7 }) },
  famous: { name: 'A jingle', pic: 'mic', blurb: 'It is four notes long and nobody in the city can get rid of it.', effect: '**8% more people** walk your way.', mods: always({ passers: 1.08 }) },
  acres: { name: 'Green fingers', pic: 'farm', blurb: 'You talk to the soil. It has begun to invoice.', effect: 'Your land earns **50% more**.', mods: always({ land: 1.5 }) },
  purist: { name: 'One thing, done well', pic: 'dogs', blurb: 'Morty wrote this on a wall once. It was not his wall.', effect: 'At any stand selling plain **hot dogs**, people pay **$0.80 more**.', mods: always({ purist: 0.8 }) },
  variety: { name: 'Something for everyone', pic: 'tacos', blurb: 'Eleven menus. One very tired printer.', effect: 'People pay **$0.09 more** for every different dish you sell across your stands.', mods: (s) => ({ worth: 0.09 * new Set(s.shops.map((x) => x.dish)).size }) },
  tips: { name: 'Lunch rush legend', pic: 'rush', blurb: 'You flip things now. You never used to flip things.', effect: 'Working a **lunch rush** pays **double**.', mods: always({ rush: 2 }) },
  doorstep: { name: 'We come to you', pic: 'truck', blurb: 'Bicycles, bells, and a great deal of lukewarm soup.', effect: '**5% more people**, and crews serve **5% more**.', mods: always({ passers: 1.05, speed: 1.05 }) },
  frugal: { name: 'Live above the shop', pic: 'key', blurb: 'The stairs smell of onions. The rent smells of nothing.', effect: 'You live for **free**, and food costs **5% less**.', mods: always({ living: 0, cost: 0.95 }) },
};
export const IDEA_IDS = Object.keys(IDEAS) as IdeaId[];
