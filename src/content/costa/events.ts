import { spend } from '../../sim/books';
import type { GameEvent } from '../events';

/** Who walks up to you in Costa Plenty. */
export const COSTA_EVENTS: GameEvent[] = [
  {
    id: 'nell-welcome', who: 'nell', title: 'The captain wants a word', when: () => true, followUp: true,
    text: '"I had a ferry. Then I had an argument with a harbor. Now I have *time*." She looks at your queue the way other people look at weather.',
    choices: [
      { label: 'Ask her what she sees', hint: 'Free', run: (s) => { s.shops[0]!.reputation = Math.min(100, s.shops[0]!.reputation + 6); return '"Two lines, not one. And you, with the tongs: *stop apologizing*." The queue moves twice as fast by lunch. She says she might be free for a job.'; } },
      { label: 'Buy her a proper breakfast', hint: '$60', cost: 60, run: (s) => { spend(s, 'Breakfast with the captain', 60, 'Some of the best money you spend buys you an hour with somebody who knows the place.'); s.traits.champion += 1; s.shops[0]!.reputation = Math.min(100, s.shops[0]!.reputation + 10); return 'By the second coffee you know who owns what in this town. It is mostly one family. "You\'ve met the son," she says.'; } },
    ],
  },
];
