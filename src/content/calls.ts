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
  {
    id: 'call-chip', who: 'gus', title: 'Gus is calling. He is whispering', when: () => true,
    text: '"Chip is giving hot dogs away. *Free*. With a tiny flag in them. My regulars came back to show me the flags. I said they were nice flags."',
    choices: [
      { label: 'Give away coffee instead', hint: '$3,000, and people stay to drink it', cost: 3000, run: (s) => { spend(s, 'Free coffee, all of Lowside', 3000, 'He gives away the thing he sells. You gave away the thing that makes people stay.'); s.traits.builder += 1; return 'They take his free hot dog and drink your free coffee, and then they buy lunch from you. Gus keeps one of the flags.'; } },
      { label: 'Let him run out of money', hint: 'He may have quite a lot', run: (s) => { if (chance(s, 0.5)) return 'He stops after nine days. Free turns out to be expensive. The flags are everywhere until spring.'; leaveBroken(s, 'lowside', 'Chip is giving hot dogs away.', 0.3); return 'He has quite a lot.'; } },
    ],
  },
  {
    id: 'call-inspector', who: 'bloom', title: 'Inspector Bloom, calling from your kitchen', when: () => true,
    text: '"I found a *sock*." There is a long silence on the line. "It is not a hygiene matter yet. It is a very clean sock. But I have to write **something**."',
    choices: [
      { label: 'Pay for a proper deep clean', hint: '$3,800', cost: 3800, run: (s) => { spend(s, 'Deep clean, every shop', 3800, 'The owner is responsible for the sock, even from another city.'); return '"No sock," she writes. She underlines it. She sounds moved.'; } },
      { label: 'Ask whose sock it is', hint: 'It could go either way', run: (s) => { if (chance(s, 0.5)) return 'It is hers. She is quiet for a while. "I was never here," she says.'; leaveBroken(s, 'lowside', 'The inspector closed two kitchens.', 0.3); return 'Nobody owns up. The report has a photograph of the sock, and it is on the front page.'; } },
    ],
  },
  {
    id: 'call-power', who: 'priya', title: 'Priya is calling in the dark', when: () => true,
    text: '"The power is out on four blocks. I have calculated that we lose **one sausage every nine seconds**. I would like permission to raise my voice."',
    choices: [
      { label: 'Rent generators', hint: '$4,500', cost: 4500, run: (s) => { spend(s, 'Four generators', 4500, 'A sudden cost to stop a bigger one. She did the sum before she called.'); return 'You are the only light on Third Street. People come for the hot dogs and stay for the plug sockets.'; } },
      { label: 'Sell everything half price, by candlelight', hint: 'Free, and rather nice', run: (s) => { s.traits.champion += 1; if (chance(s, 0.6)) return 'It is the best night of the year. Somebody proposes. Priya logs it as "waste: none".'; leaveBroken(s, 'lowside', 'The power keeps going out.', 0.25); return 'It is a lovely night. Then the power fails again on Tuesday, and on Wednesday, and candles are only lovely once.'; } },
    ],
  },
  {
    id: 'call-poach', who: 'marge', title: 'Marge is calling. Sit down', when: () => true,
    text: '"FRÄNK has offered your best cook double. *Double*. I looked at the numbers. We can\'t match it. We could, however, do something he can\'t: **mean it**."',
    choices: [
      { label: 'A bonus, and a card everyone signs', hint: '$2,600', cost: 2600, run: (s) => { spend(s, 'A bonus and a card', 2600, 'Replacing somebody good costs months of their pay. Keeping them costs less, and it is nicer.'); s.traits.champion += 1; return 'Marge writes "Don\'t" on the card. The cook stays. It is the most emotional thing Marge has ever put in writing.'; } },
      { label: 'Wish them luck', hint: 'Costs you a quarter of Lowside until you go back', run: (s) => { leaveBroken(s, 'lowside', 'Your best cook works for FRÄNK now.', 0.25); return 'Half the line follows the cook across the street. People really like that cook.'; } },
    ],
  },
  {
    id: 'call-pigeon', who: 'edna', title: 'Edna is calling about a pigeon', when: () => true,
    text: '"It walked in, dear, and it sat in *my* booth. It has been there since Tuesday. People have started ordering what it\'s having."',
    choices: [
      { label: 'Leave it. It\'s good for business', hint: 'You may be right', run: (s) => { if (chance(s, 0.6)) return 'The pigeon gets a write-up in the Daily Grind. Two stars, but a very warm two stars.'; leaveBroken(s, 'lowside', 'The pigeon has brought friends.', 0.2); return 'It was good for business. Then it told the others.'; } },
      { label: 'Pay for a very polite removal', hint: '$700', cost: 700, run: (s) => { spend(s, 'One pigeon, removed politely', 700, 'Small problems are cheapest on the first day.'); return 'It leaves with its head high. Edna gets her booth back. She says it\'s not the same.'; } },
    ],
  },
  {
    id: 'call-machine', who: 'brenda', title: 'Brenda is calling. You\'re on speaker', when: () => true,
    text: '"I have found a machine that does the work of three people. It costs **nine thousand** and it never blinks. Neither do I. Say *yes*."',
    choices: [
      { label: 'Yes', hint: '$9,000. It works nights', cost: 9000, run: (s) => { spend(s, 'The machine that never blinks', 9000, 'You swapped a cost that comes every month for one that came once.'); s.traits.shark += 1; return 'It makes eleven hundred hot dogs an hour and one very sad noise. The three people now look after the machine. It needs a lot of looking after.'; } },
      { label: 'No', hint: 'She will be disappointed, loudly', run: (s) => { if (chance(s, 0.7)) return '"Fine." She hangs up. You are still on speaker. You hear applause.'; leaveBroken(s, 'lowside', 'Brenda is doing three jobs, angrily.', 0.2); return 'She lets three people go anyway and does it all herself. The customers are a little afraid of her.'; } },
    ],
  },
];
