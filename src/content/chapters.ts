export interface Chapter { from: number; title: string; opening: string; letter: string }

/** The story. Morty owned five shops and lost four of them. He left Marge his letters, and she hands one over at the start of each chapter. Each chapter also changes the music. */
export const CHAPTERS: Chapter[] = [
  { from: 1, title: 'The Cart', opening: 'Your uncle Morty has died. He left you his hot dog cart, and the $12,000 he still owed on it.',
    letter: 'Kid, I once owned *five* shops in this city. I lost four of them. I\'d like you to win them back, and not the way I lost them. Marge has five letters from me. She\'ll hand you the next one when you\'re ready for it. Start with the cart.' },
  { from: 6, title: 'The Hustle', opening: 'The cart pays for itself now. Marge opens her drawer and takes out the second letter.',
    letter: 'It took me two years to get where you are. Don\'t tell anyone. My second shop was the *Station Kiosk*. I opened it too early, on borrowed money, and got lucky. Luck is a terrible teacher. When you go after it, keep enough back for a bad month.' },
  { from: 11, title: 'Open for Business', opening: 'Two of Morty\'s five are yours. Marge says he would have cried, and blamed the onions.',
    letter: 'I had a partner once. Best smile in the city. He ran the money, I ran the grill, and we had all five: the cart, the kiosk, the plaza truck, the stadium and the diner. His name was *Worthington*. Hire good people, kid. And read whatever they ask you to sign.' },
  { from: 17, title: 'Big Money', opening: 'The bank has started calling you by your first name. It used to use your account number.',
    letter: 'Here\'s how I lost them. Worthington said grow faster, so I borrowed against all five shops to open a sixth. Then came one bad winter. He had signed nothing. I had signed *everything*. His family took four shops. I kept the cart. His son runs things now, I hear. *Chip*. Nice teeth. You\'ll meet him.' },
  { from: 24, title: 'The Good Life', opening: 'The diner is up for rent. It\'s the last of Morty\'s five. Marge has one letter left.',
    letter: 'If Marge gave you this, you\'re about to finish what I started. So here\'s the truth. I was offered a shop again, twice. I kept the cart, because by then I knew every name in the queue. That\'s my story done, kid. Yours is bigger. Other cities get hungry too.' },
  { from: 26, title: 'The Sixth Shop', opening: 'The key in Morty\'s desk has a paper tag on it. "Six", it says, and under that, in smaller letters, "Costa Plenty".',
    letter: 'I said five letters. I lied. Marge has more, and she only hands them over if you get this far. The sixth shop was by the *sea*, kid. Costa Plenty. I stood on that pier in July and thought every month would be July. Go in summer if you like. *Plan for January.*' },
  { from: 29, title: 'The Long Winter', opening: 'The envelope says "Open this when you think it\'s going well."',
    letter: 'Then you haven\'t met the winter here. The sand goes grey, the hotel turns off its sign, and the rent comes in like it\'s August. I had borrowed for the summer and had nothing for the cold. *A good month is a loan from a bad one.* Put some of it away. I never did.' },
  { from: 33, title: 'Shop Six', opening: 'There\'s a light on at the end of the pier. Sterling Worthington is waiting, with a contract and a very nice pen.',
    letter: 'This is the last one, and it\'s short. I signed Sterling\'s paper without reading it, because he smiled and I was in a hurry. Everything that went wrong was *in there*, in small letters. So sit down. Order something. Make him wait. And read *every line*, kid. Then open the shop I never did.' },
  { from: 34, title: 'The Long Table', opening: 'Marge puts a newspaper on your desk. She has drawn a circle around one very small number.',
    letter: 'All right, there is one more. Marge made me write it, in case you got as far as his front door. For years I thought the Worthingtons were a kind of weather. They\'re not, kid. They\'re a *company*. You can look up the price in the paper, next to the crossword. I looked every single day, and I never once had the money. *Buy when everybody is frightened.* That\'s all I ever learned from him.' },
  { from: 38, title: 'Going Concern', opening: 'The sign came down on a Tuesday. It took four people and a very long ladder. Then the new one went up.',
    letter: 'This envelope is empty, except for a photograph: a cart on a corner, in the rain, with a line around the block. On the back, in Marge\'s writing: *"He never bought it. He wanted you to know that he was happy anyway. I thought you should have both."*' },
];

/** Which chapter a level belongs to, counting from 0. */
export const chapterAt = (level: number): number => CHAPTERS.findLastIndex((c) => level >= c.from);
