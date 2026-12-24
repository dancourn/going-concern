/** One update of the game, told as a newspaper. */
export interface Edition { version: string; lead: string; body: string; pic: string; fresh: [pic: string, title: string, text: string][]; fixed: string[]; ad: string }

/** Every update prints one, newest first. A test refuses to release a version that has no paper. */
export const EDITIONS: [Edition, ...Edition[]] = [
  {
    version: '0.10.0', lead: 'Relative vows to win back four hot dog shops', pic: 'key',
    body: 'Morty had five shops. **The Worthingtons took four.** You have the cart. From now on the game tells you that at the start, reminds you why at every step, and stops throwing everything at you in the first ten minutes.',
    fresh: [
      ['key', 'An opening worth watching', 'Half a minute on what Morty had, who took it, and what you are going to do about it.'],
      ['crown', 'Every goal has a reason', 'Tap the goal at the top. It says why it matters, how to do it, and which of Morty\'s shops are yours so far.'],
      ['hotdog', 'A calm first year', 'One new thing at a time, and a month or two to get used to it. After that the city speeds up, and it keeps speeding up. Nothing has been taken out.'],
      ['photo-first', 'Morty\'s shoebox', 'Twelve old photographs, handed over one by one. Put together, they tell you what really happened.'],
      ['handshake', 'Shops come back with a bang', 'Win one back and the whole street hears about it.'],
      ['edna', 'The name on the cart can wait', 'Edna now asks you about it once you have met her, and not in the first ten seconds.'],
    ],
    fixed: [
      'New players were given a letter, a life decision and nine instructions before selling one hot dog. The lawyer has apologized.',
      'Medals used to arrive three at a time. They now form a line, like everybody else.',
      'You can no longer go up two levels in the same month. If a goal is done early, end the month to collect.',
      'If you were already playing, everything you had opened is still open. Your level has a new number, because there are more of them.',
    ],
    ad: 'WANTED: four hot dog shops, one careful previous owner.',
  },
  {
    version: '0.9.1', lead: 'Mustard now applied evenly', pic: 'hotdog',
    body: 'The opening used to jump from one number to the next while you waited. It now climbs **one percent at a time**, and the mustard, the sign and the crowd keep up with it.',
    fresh: [],
    fixed: ['The loading screen stood still and then leapt ahead. It has been asked to walk.'],
    ad: 'HIRING: person to count to one hundred. Must not skip.',
  },
  {
    version: '0.9.0', lead: 'Cart opens with fireworks. Neighbors file complaint', pic: 'crown',
    body: 'The whole city got **louder, sharper and better at making an entrance**. Nothing in your books has changed. Everything around them has.',
    fresh: [
      ['hotdog', 'A proper opening', 'The grill lights, the sign flickers on letter by letter, and a line forms outside. Tap to raise the shutter.'],
      ['mic', 'Everybody has a voice', 'All twenty-four of them. You can now hear who it is before you look. Dale is not sorry about the pace.'],
      ['eye', 'New glasses for the city', 'The picture is much sharper on phones, and edges are smooth, even on the brightest signs at night.'],
      ['lock', 'Things land', 'Safes thud, receipts print, shutters rattle, papers slap the doormat. Every card has its own sound and its own weight.'],
      ['rush', 'Six ways to change the scene', 'Doors, blinds, a shutter, a clapperboard, the old coin, and one hot dog in a hurry.'],
      ['coins', 'Payday has a crowd', 'They cheer a good month, set off fireworks for a huge one, and are very disappointed by a loss.'],
    ],
    fixed: [
      'The city could go blocky and stay that way on a perfectly good phone, usually one saving its battery. It now checks whether drawing less actually helps, and puts the detail back if not.',
      'The music kept you waiting on the start page. It now starts the moment you touch the shutter.',
      'The game now listens to the silent switch on an iPhone. Flip it back and the band is already playing.',
    ],
    ad: 'LOST: peace and quiet. Last seen before the grand opening.',
  },
  {
    version: '0.8.0', lead: 'City forms opinion of you', pic: 'you',
    body: 'Who you are now **matters**. The way you answer, hire, build and bet makes you a champion, a shark, a builder or a gambler, and each of them opens some doors and shuts others.',
    fresh: [
      ['handshake', 'A reputation with teeth', 'Twelve ranks in four directions. Every one of them helps you, and every one of them costs you. Your office keeps the score.'],
      ['lock', 'Doors for your kind of person', 'Twelve new stories only come to somebody the city knows for the right thing. Some answers do, too.'],
      ['key', 'Decisions for life', 'Six big ones, starting with the name on the cart. Two roads, both permanent. Look down each, then hold the button until you mean it.'],
      ['edna', 'It comes back to you', 'Those decisions return months later. Some people leave for good. Some of them write.'],
      ['paper', 'The news has noticed', 'The ticker has something to say about all of it.'],
    ],
    fixed: [
      'The music stopped when you left the page and never came back. The band now packs up when you go, and is playing again before you sit down.',
      'The Thursday poker table arrived folded in half at the top of the screen. It has been unfolded.',
      'We opened every screen in the game on phones of every size, and straightened what was crooked.',
    ],
    ad: 'WANTED: person of strong character. Any character. Apply at the cart.',
  },
  {
    version: '0.7.0', lead: 'Cart sells tacos. Sheep nervous. Landlord more so', pic: 'tacos',
    body: 'Every stand has its own **menu**, every street has its own **taste**, and no two games will ever agree on either. Level numbers have moved, so you may find yourself further along than you remember.',
    fresh: [
      ['tacos', 'Decide what to sell', 'Sixteen dishes. Some for warm days, some for cold ones. Each street loves something, and it is different in every game.'],
      ['sheep', 'Land you can build on', 'Six plots past the last street, and eight things to put on them. The sheep have been informed.'],
      ['rush', 'The lunch rush', 'Tie on the apron and serve the queue yourself. Pickles count.'],
      ['you', 'Big ideas', 'Every third level you have three thoughts in the shower and keep one. For good.'],
      ['coins', 'The exchange', 'Buy into five companies. Then buy the one that owns your walls.'],
      ['bloom', 'Visitors who matter', 'Twenty-three new ones, by phone, letter, sticky note and picket sign. You now see exactly what your answer changed, and for how long.'],
      ['mic', 'A new song every level', 'And two new bands, for the two new chapters after Shop Six.'],
      ['crown', 'A much longer climb', 'Thirty-eight goals. The fence at the end has been moved a very long way back.'],
    ],
    fixed: [
      'The sound could stop and never come back, and an iPhone on silent never had any. The band now checks that it is actually playing.',
      'Visitors left their name tags lying on top of your menus. They have been handed back.',
      'The camera wandered off and forgot the way home. It is on a lead now: it goes where you tap, and always comes back.',
      'Streets that weren\'t built yet looked like the sea. They are meadows, with bales, signs and the sheep.',
    ],
    ad: 'FOR SALE: field. Quiet. Views of a hot dog stand, getting closer.',
  },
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
