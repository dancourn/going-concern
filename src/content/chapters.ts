/** `opening` is where you are now, and `aim` is what you are trying to do until the next one. */
export interface Chapter { from: number; title: string; opening: string; letter: string; aim: string }

/** The story. Morty owned five shops and lost four of them. He left Marge his letters, and she hands one over at the start of each chapter. Each chapter also changes the music. */
export const CHAPTERS: Chapter[] = [
  { from: 1, title: 'The Cart', opening: 'Your uncle Morty had five hot dog shops. The Worthingtons took four. He left you the cart, and the $12,000 he still owed on it.',
    letter: 'Kid, I once owned *five* shops in this city. The Worthingtons have four of them. I\'d like you to win them back, and not the way I lost them. Marge has my letters. She\'ll hand you the next one when you\'re ready for it. Start with the cart.',
    aim: 'Make the cart pay its own way.' },
  { from: 7, title: 'The Hustle', opening: 'You own more than you owe now. Marge opens her drawer and takes out the second letter.',
    letter: 'It took me two years to get where you are. Don\'t tell anyone. My second shop was the *Station Kiosk*. I opened it too early, on borrowed money, and got lucky. Luck is a terrible teacher. When you go after it, keep enough back for a bad month.',
    aim: 'Win back the first shop: the Station Kiosk.' },
  { from: 11, title: 'Open for Business', opening: 'Two of the five are yours. Marge says he would have cried, and blamed the onions.',
    letter: 'Now the part I\'m not proud of. I had a partner. Best smile in the city. He ran the money, I ran the grill, and I never once checked the numbers. His name was *Worthington*. So hire good people, kid. And then check.',
    aim: 'Pay off Morty\'s debt, and grow into more than a cart.' },
  { from: 23, title: 'Big Money', opening: 'Morty\'s debt is gone. The bank has started calling you by your first name. It used to use your account number.',
    letter: 'Here\'s how I lost them. Worthington said grow faster, so I borrowed the money for a sixth shop, and promised them my other five if I couldn\'t pay. Then came one bad winter, and I couldn\'t pay. I had never read *what I signed*. His son runs things now, I hear. *Chip*. Nice teeth. He\'s going to notice you.',
    aim: 'Win back the Truck and the Stadium, and get past Chip Worthington.' },
  { from: 33, title: 'The Good Life', opening: 'The Diner is up for rent. It\'s the last of the five, and Marge has one letter left.',
    letter: 'If Marge gave you this, you\'re about to finish what I started. So here\'s the truth. I was offered a shop again, twice. I kept the cart, because by then I knew every name in the line. That\'s my story done, kid. *Yours is bigger.*',
    aim: 'Win back the Diner. That makes five.' },
  { from: 36, title: 'The Sixth Shop', opening: 'The last key on Morty\'s ring has a paper tag. "Six", it says, and under that, in smaller letters, "Costa Plenty".',
    letter: 'Marge says I told you there was one letter left. I lied. This is the shop I risked the other five for. It\'s by the *sea*, kid. I stood on that pier in July and thought every month would be July. Go in summer if you like. *Plan for January.*',
    aim: 'Get a foothold in Costa Plenty, the town that ruined Morty.' },
  { from: 39, title: 'The Long Winter', opening: 'The envelope says "Open this when you think it\'s going well."',
    letter: 'Then you haven\'t met the winter here. The sand goes gray, the hotel turns off its sign, and the rent comes in like it\'s August. I had borrowed for the summer and had nothing for the cold. *Save in the good months for the bad ones.* I never did.',
    aim: 'Survive the winter that Morty didn\'t.' },
  { from: 43, title: 'Shop Six', opening: 'There\'s a light on at the end of the pier. Sterling Worthington is waiting, with a contract and a very nice pen.',
    letter: 'I signed Sterling\'s paper without reading it, because he smiled and I was in a hurry. Everything that went wrong was *in there*, in small letters. So sit down. Order something. Make him wait. Read *every line*, kid. Then open the shop I never did.',
    aim: 'Open the shop Morty lost everything for.' },
  { from: 44, title: 'The Long Table', opening: 'All six are yours, and the Worthingtons still own the walls. Marge puts a newspaper on your desk. She has drawn a circle around one very small number.',
    letter: 'For years I thought the Worthingtons were a kind of weather. They\'re not, kid. They\'re a *company*. You can look up the price in the paper, next to the crossword. I looked every single day, and I never once had the money. *Buy when everybody is frightened.* That\'s all I ever learned from him.',
    aim: 'Buy Worthington Holdings, one piece at a time, until it\'s yours.' },
  { from: 49, title: 'Going Concern', opening: 'The Worthington sign came down on a Tuesday. It took four people and a very long ladder. Then the new one went up.',
    letter: 'If you\'re reading this, Marge owes me five dollars. *She* said you\'d sell up and move somewhere warm. There\'s one photograph left, and she won\'t hand it over until she thinks you\'re done. You won\'t be. That\'s how I know you\'re one of us. *Keep the lights on, kid.*',
    aim: 'It\'s all yours. See how far it goes.' },
];

/** Which chapter a level belongs to, counting from 0. */
export const chapterAt = (level: number): number => CHAPTERS.findLastIndex((c) => level >= c.from);
