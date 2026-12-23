import type { Outfit } from '../sim/types';

/** What you wear, and the net worth at which you can finally afford it. */
export const OUTFITS: { id: Outfit; from: number; name: string; line: string }[] = [
  { id: 'you-wrinkled', from: -Infinity, name: 'The wrinkled shirt', line: "It was clean once. So were you." },
  { id: 'you-pressed', from: 12000, name: 'A pressed shirt', line: 'You own an iron now. People stand slightly closer.' },
  { id: 'you-tailored', from: 100000, name: 'A tailored suit', line: 'Made for you by a man who sighed the whole time. The bank holds the door.' },
  { id: 'you-linen', from: 600000, name: 'A linen suit', line: 'Wrinkled again. But this time it cost a fortune, so people call it style.' },
];
