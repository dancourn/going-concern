/** One update of the game, told as a newspaper. */
export interface Edition { version: string; lead: string; body: string; pic: string; fresh: [pic: string, title: string, text: string][]; fixed: string[]; ad: string }

/** Every update prints one, newest first. A test refuses to release a version that has no paper. */
export const EDITIONS: [Edition, ...Edition[]] = [
  {
    version: '0.6.1', lead: 'Speakers refuse to speak. City carries on', pic: 'mic',
    body: 'Coming back to the game could stop everything because **the sound would not start**. The show now goes on without it.',
    fresh: [],
    fixed: [
      'We reported that "something broke" when another app was using your speakers. Nothing had. The sound comes back with your next tap.',
    ],
    ad: 'QUIET PLEASE. Lost one trombone player, last seen in another app.',
  },
  {
    version: '0.6.0', lead: 'Hot dog boss buys ticket. City "will cope"', pic: 'ship',
    body: 'Across the water lies **Costa Plenty**: huge summers, dead winters, and a landlord who smiles too much.',
    fresh: [
      ['palm', 'A whole second city', 'Sail there at level 19, with no cuts on the way. Pack accordingly.'],
      ['handshake', 'Leave somebody in charge', 'A deputy runs the city you left and keeps a slice. They call when it goes wrong. It goes wrong.'],
      ['shutter', 'Closing for the winter', 'Seasons change who is hungry. Sometimes the profitable thing to do is nothing.'],
      ['sterling', 'Lunch with Sterling Worthington', 'He has a contract. Read it. Then find out what he did to Morty.'],
      ['pier', 'Shop Six', 'The last key on the ring opens something. Bring a coat, it is a late show.'],
      ['nell', 'Twenty-one new visitors', 'And 14 phone calls, a local paper, three new bands and seven new medals.'],
    ],
    fixed: [
      'Name tags in the city stood behind the bottom panel on small phones. They have been asked to stand where people can see them.',
      'Every popup used to arrive the same way. Rudy now trips. This is on purpose.',
      'The shelf in the office was drawn through the medals. The carpenter has been spoken to.',
      'The news ticker kept talking over your level-up. It has been told to wait its turn.',
      'Shop menus hid their own headings under the awning. The awning has apologized.',
    ],
    ad: 'THE CITY ENDS AT LEVEL 26, FOR NOW. Keep playing behind the fence. We are pouring concrete.',
  },
  {
    version: '0.5.1', lead: 'Local loans finally told apart', pic: 'bank',
    body: 'Two bank loans were sharing **one name**. Paying the wrong one stopped the whole city.',
    fresh: [],
    fixed: [
      'Chip came back stronger after every defeat, forever. He now has limits, like other people.',
      'Opening a shop counts for your goal the moment you open it.',
      'The poker table has a limit, and Chip only sits down when he is in town.',
      'Prices and signs show what you really pay.',
      'Raccoons can no longer steal more than you have.',
    ],
    ad: 'RACCOONS. If you see one, act natural.',
  },
];
