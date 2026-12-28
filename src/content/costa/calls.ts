import { spend } from '../../sim/books';
import { calendarMonth } from '../../sim/market';
import { chance } from '../../sim/rng';
import type { State } from '../../sim/types';
import { leaveBroken } from '../calls';
import type { GameEvent } from '../events';

const during = (...months: number[]) => (s: State): boolean => months.includes(calendarMonth(s.month));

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
  {
    id: 'call-sand', who: 'nell', title: 'Nell is calling. She sounds gritty', when: () => true,
    text: '"There is *sand* in the grill. There is sand in the buns, the till and the inspector. The wind changed. I have asked it to change back."',
    choices: [
      { label: 'Pay for glass screens', hint: '$5,000, and it never happens again this year', cost: 5000, run: (s) => { spend(s, 'Glass wind screens', 5000, 'Prevention looks expensive right up to the day it doesn\'t.'); return '"Shipshape," says Nell. The wind presses its face against the glass and goes away.'; } },
      { label: 'Tell them to keep wiping', hint: 'Half the time the wind turns', run: (s) => { if (chance(s, 0.5)) return 'The wind turns on its own. Nell takes the credit. Nobody argues with her.'; leaveBroken(s, 'costa', 'There is sand in everything.', 0.25); return 'The hot dogs are now described as "crunchy". This is not on the menu.'; } },
    ],
  },
  {
    id: 'call-sculpture', who: 'coco', title: 'Coco is calling, very calmly', when: during(5, 6, 7),
    text: '"Somebody has built a sand castle. Around the stand. It has a *moat*. Children are guarding it, and I think one of them has a **lawyer**."',
    choices: [
      { label: 'Pay the children', hint: '$600 in ice cream. They negotiated', cost: 600, run: (s) => { spend(s, 'Ice cream, for the garrison', 600, 'The other side had all the leverage, and they were seven.'); s.traits.champion += 1; return 'They sign. In crayon. People line up along the moat now, and honestly it works better than before.'; } },
      { label: 'Wait for the tide', hint: 'Costs you a fifth of Costa Plenty until you go back', run: (s) => { leaveBroken(s, 'costa', 'There is a moat around the stand.', 0.2); return 'They have built it above the tide line. They planned this. You are a little proud of them.'; } },
    ],
  },
  {
    id: 'call-freezer', who: 'skip', title: 'Skip is calling from inside a freezer', when: () => true,
    text: '"So good news, it\'s super *warm* in here now." There is a pause, and some dripping. "I think that might be the bad news?"',
    choices: [
      { label: 'Buy a new freezer today', hint: '$6,500', cost: 6500, run: (s) => { spend(s, 'A new freezer', 6500, 'It cost more because it had to be today. Hurry is the most expensive thing you can buy.'); return 'It arrives by boat, wrapped in a bow. Skip waves at it.'; } },
      { label: 'Fill it with ice and hope', hint: 'Works about four times in ten', run: (s) => { if (chance(s, 0.4)) return 'Six hundred bags of ice and one very cold surfer later, it starts humming again.'; leaveBroken(s, 'costa', 'The freezer has given up.', 0.35); return 'By evening the whole seafront smells of a decision you made.'; } },
    ],
  },
  {
    id: 'call-sterling', who: 'coco', title: 'Coco is calling about the landlord', when: () => true,
    text: '"Mr. Worthington has painted the *step*. Our step. He says it\'s his step, and he\'d like it back, and in the meantime there\'s a **rope**."',
    choices: [
      { label: 'Have a lawyer write one letter', hint: '$2,800', cost: 2800, run: (s) => { spend(s, 'One very short letter', 2800, 'You are allowed to read your lease back to the person who wrote it.'); s.traits.builder += 1; return 'The letter is one line long: the number of a page. The rope is gone by lunch.'; } },
      { label: 'Step over the rope', hint: 'Not everybody will', run: (s) => { leaveBroken(s, 'costa', 'There is a rope across the step.', 0.2); return 'You could. Bernard could not. He stands there with his card until somebody walks him home.'; } },
    ],
  },
  {
    id: 'call-ship', who: 'nell', title: 'Nell is calling about a ship', when: during(9, 10, 11, 0, 1, 2),
    text: '"Four thousand passengers, coming in at *noon*, and three of my crew have the flu. I can cook or I can take money. I have only the two arms."',
    choices: [
      { label: 'Send a crew on the next ferry', hint: '$4,200', cost: 4200, run: (s) => { spend(s, 'An emergency crew, by ferry', 4200, 'Being short of hands on your best day costs more than the hands.'); return 'They walk off one ship as four thousand people walk off the other. Nell calls it "nearly adequate". They frame that.'; } },
      { label: 'She has two good arms', hint: 'She might just do it', run: (s) => { if (chance(s, 0.45)) return 'She does it. Nobody knows how. She will not discuss it.'; leaveBroken(s, 'costa', 'Half the crew is in bed.', 0.3); return 'She serves nine hundred people, which is astonishing, and three thousand don\'t get lunch, which is arithmetic.'; } },
    ],
  },
  {
    id: 'call-wheel', who: 'skip', title: 'Skip is calling from the Ferris wheel', when: () => true,
    text: '"I\'m up here *right now*, and I can totally see the stand. Nobody\'s in it." He thinks. "Oh. Because I\'m up here."',
    choices: [
      { label: 'Get him down', hint: '$900 for a man with a ladder', cost: 900, run: (s) => { spend(s, 'A man with a ladder', 900, 'A cheap manager costs you in other places.'); return 'The man with the ladder also turns out to be somebody\'s cousin. He takes the afternoon shift. He is excellent.'; } },
      { label: 'Tell him to enjoy the view', hint: 'Costs you a fifth of Costa Plenty until you go back', run: (s) => { leaveBroken(s, 'costa', 'Nobody is in the stand.', 0.2); s.traits.champion += 1; return '"You\'re the *best* boss," says Skip. This is the problem.'; } },
    ],
  },
];
