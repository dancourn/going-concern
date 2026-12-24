import type { CityId } from '../sim/types';

/** Things that break. Nobody plans for them, which is the point. `size` is the bill, as a part of what your shops sell in a month. */
export interface Mishap { id: string; pic: string; title: string; what: string; size: number; city?: CityId }
export const MISHAPS: Mishap[] = [
  { id: 'grill', pic: 'grill', title: 'The kitchen gives up', what: 'It made a noise like a trombone and then no noise at all.', size: 0.34 },
  { id: 'pipe', pic: 'shutter', title: 'A pipe bursts', what: 'The good news is that the floor has never been this clean.', size: 0.42 },
  { id: 'fridge', pic: 'lemonade', title: 'The fridge quits overnight', what: 'You find out by smell. So does everybody else on the street.', size: 0.38 },
  { id: 'van', pic: 'truck', title: 'Somebody parks through your window', what: 'He leaves a note. The note says "sorry" and a smiley face, and no phone number.', size: 0.5 },
  { id: 'slip', pic: 'handshake', title: 'A man slips on a pickle', what: 'He is fine. His lawyer is even better.', size: 0.46 },
  { id: 'wiring', pic: 'sign', title: 'The sign catches fire', what: 'Only the vowels. It now says "H T D GS", and people keep asking.', size: 0.3 },
  { id: 'rats', pic: 'butcher', title: 'Something is living in the bun drawer', what: 'It has furniture in there.', size: 0.32, city: 'lowside' },
  { id: 'roof', pic: 'palm', title: 'The roof lands on the beach', what: 'It was windy. A family of four is using it as a table.', size: 0.52, city: 'costa' },
  { id: 'salt', pic: 'grill', title: 'Salt eats the wiring', what: 'The sea air is free. What it does to a cash register is not.', size: 0.4, city: 'costa' },
  { id: 'gull', pic: 'fries', title: 'The gulls have organized', what: 'They took the fries, the napkins, and one entire umbrella.', size: 0.3, city: 'costa' },
];
