import type { CityId, State } from '../sim/types';
import { branchIn } from '../sim/cities';
import { spend } from '../sim/books';
import { chance } from '../sim/rng';
import type { GameEvent } from './events';

/** Leaves something broken in a city you aren't in. It costs that part of the customers until you go back. */
export function leaveBroken(s: State, city: CityId, what: string, cut: number): void {
  const branch = branchIn(s, city);
  if (!branch) throw new Error(`Nothing of yours is run by a deputy in ${city}`);
  branch.trouble = { what, cut };
}

/** What can go wrong in Lowside while you're away. */
export const LOWSIDE_CALLS: GameEvent[] = [
  {
    id: 'call-strike', who: 'dev', title: 'Dev is calling from Lowside', when: () => true,
    text: '"So nobody is *on strike*. We\'re all just standing outside. With signs. Your deputy timed our lunch with a **stopwatch**."',
    choices: [
      { label: 'Pay everyone for the trouble', hint: '$4,000, and the signs go away', cost: 4000, run: (s) => { spend(s, 'Lunch money for the crew', 4000, 'A strike costs more than what the strikers want. Usually both sides know it, and wait anyway.'); return '"Cool. Cool cool cool." The signs go in the recycling. The stopwatch goes in the fryer.'; } },
      { label: 'Tell your deputy to fix it', hint: 'Half the time, that works', run: (s) => { if (chance(s, 0.5)) return 'Your deputy buys forty coffees and says sorry in front of everybody. It works. Nobody is more surprised than your deputy.'; leaveBroken(s, 'lowside', 'The crew is on strike.', 0.35); return 'Your deputy "fixes it" with a second stopwatch. The crew goes home. They\'ll talk to *you*, in person.'; } },
      { label: 'Let them stand there', hint: 'Costs you a third of Lowside until you go back', run: (s) => { leaveBroken(s, 'lowside', 'The crew is on strike.', 0.35); s.traits.shark += 1; return 'Dev sends a photo. It is a good sign, honestly. It has your face on it.'; } },
    ],
  },
];
