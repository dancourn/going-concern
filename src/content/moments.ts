import type { CityId, State } from '../sim/types';
import { size } from './happenings';

export type MomentId = 'sausage' | 'balloons' | 'taxi' | 'busker' | 'wallet' | 'boxes' | 'hat' | 'kitten' | 'gull' | 'ball' | 'bottle' | 'crab';
/** Something small in the street that you can catch, if you are quick. Missing it costs nothing. */
export interface Moment {
  id: MomentId; cities: readonly CityId[];
  /** What somebody calls out, or what the button says if it isn't a person who needs you. */
  call: string;
  /** What you hear after each tap that wasn't enough yet. */
  almost: readonly string[];
  thanks: string;
  /** What helping costs. The call says how much, at `{price}`. */
  price?: (s: State) => number;
  /** Points of reputation, or money and where it came from. */
  prize: { points: number } | { cash: (s: State) => number; label: string; why: string };
}

const BOTH: readonly CityId[] = ['lowside', 'costa'];
export const MOMENTS: Record<MomentId, Moment> = {
  sausage: { id: 'sausage', cities: ['lowside'], call: 'Stop that dog! That was my lunch!', almost: ['Too quick! Try again!'], thanks: 'Got him! We decided to share.', prize: { points: 2 } },
  balloons: { id: 'balloons', cities: BOTH, call: 'My balloons! Catch them!', almost: ['Almost! Grab the string!'], thanks: 'You got them! Even the red one!', prize: { points: 2 } },
  taxi: { id: 'taxi', cities: ['lowside'], call: 'Flat tire! Can you help me pump?', almost: ['Keep going! It is rounder!', 'One more!'], thanks: 'Round again! Keep the change.', prize: { cash: size(90), label: 'A grateful taxi driver', why: 'You pumped up his tire. He drove off without starting the meter.' } },
  busker: { id: 'busker', cities: BOTH, call: 'Tap to tip me {price}. I know four songs.', almost: [], thanks: 'This one is about your mustard.', price: size(10), prize: { points: 3 } },
  wallet: { id: 'wallet', cities: BOTH, call: 'Somebody dropped a wallet', almost: [], thanks: 'You found it! Here, I insist.', prize: { cash: size(80), label: 'Finder of a lost wallet', why: 'You gave it back with everything in it. The owner insisted.' } },
  boxes: { id: 'boxes', cities: ['lowside'], call: 'Too many boxes! Hold them!', almost: ['The other side!', 'Now the top one!'], thanks: 'Not one broken! You just saved my job.', prize: { cash: size(70), label: 'A tip from a delivery rider', why: 'You held up his boxes. Usually it is the other way around.' } },
  hat: { id: 'hat', cities: BOTH, call: 'My hat! Somebody grab it!', almost: ['The wind is faster than us!'], thanks: 'My good hat! My head thanks you.', prize: { points: 2 } },
  kitten: { id: 'kitten', cities: ['lowside'], call: "She's stuck up there! Call her down!", almost: ['She is thinking about it.'], thanks: 'She came down! She says it was on purpose.', prize: { points: 2 } },
  gull: { id: 'gull', cities: ['costa'], call: 'That gull has my fries! Scare it!', almost: ['It only came down for more!'], thanks: 'My fries! Well, most of them.', prize: { points: 2 } },
  ball: { id: 'ball', cities: ['costa'], call: 'Our ball! Kick it back!', almost: ['Wrong way! Again!'], thanks: 'What a kick! Same time tomorrow?', prize: { points: 2 } },
  bottle: { id: 'bottle', cities: ['costa'], call: 'A bottle with a message in it', almost: ['The cork moved a little.'], thanks: '"I owe whoever finds this. Sorry. Al."', prize: { cash: size(100), label: 'Message in a bottle', why: 'Al paid his debt in cash, rolled up very small.' } },
  crab: { id: 'crab', cities: ['costa'], call: 'That crab has my flip-flop!', almost: ['It went sideways! It does that!'], thanks: 'My flip-flop! I had already said goodbye.', prize: { points: 2 } },
};
export const MOMENT_IDS = Object.keys(MOMENTS) as MomentId[];
