import { spend } from '../../sim/books';
import { chance } from '../../sim/rng';
import { leaveBroken } from '../calls';
import type { GameEvent } from '../events';

/** What can go wrong in Costa Plenty while you're away. */
export const COSTA_CALLS: GameEvent[] = [
  {
    id: 'call-gulls', who: 'skip', title: 'Skip is calling from the beach', when: () => true,
    text: '"Hey boss. Quick one. The gulls have, like, *organized*? They take the hot dogs out of people\'s hands. There\'s a **leader**."',
    choices: [
      { label: 'Hire a man with a hawk', hint: '$3,500. He comes highly recommended', cost: 3500, run: (s) => { spend(s, 'The man with the hawk', 3500, 'Some problems are cheaper to pay for once than to live with every month.'); return 'The hawk\'s name is Susan. The gulls leave by Tuesday. Susan asks for nothing.'; } },
      { label: 'Ask Skip to handle it', hint: 'It\'s Skip', run: (s) => { if (chance(s, 0.35)) return 'Skip learns to speak gull. Nobody asks. It works.'; leaveBroken(s, 'costa', 'The gulls run the beach.', 0.3); return 'Skip feeds them so they\'ll like him. They like him. There are now four hundred.'; } },
      { label: 'They\'re birds', hint: 'Costs you a third of Costa Plenty until you go back', run: (s) => { leaveBroken(s, 'costa', 'The gulls run the beach.', 0.3); return '"Copy that," says Skip. In the background, somebody screams about a sandwich.'; } },
    ],
  },
];
