export interface Chapter { from: number; title: string; opening: string; letter: string }

/** The story. Morty owned five shops and lost four of them. He left Marge five letters, and she hands one over at the start of each chapter. Each chapter also changes the music. */
export const CHAPTERS: Chapter[] = [
  { from: 1, title: 'The Cart', opening: 'Your uncle Morty has died. He left you his hot dog cart, and the $12,000 he still owed on it.',
    letter: 'Kid, I once owned *five* shops in this city. I lost four of them. I\'d like you to win them back, and not the way I lost them. Marge has five letters from me. She\'ll hand you the next one when you\'re ready for it. Start with the cart.' },
  { from: 5, title: 'The Hustle', opening: 'The cart pays for itself now. Marge opens her drawer and takes out the second letter.',
    letter: 'It took me two years to get where you are. Don\'t tell anyone. My second shop was the *Station Kiosk*. I opened it too early, on borrowed money, and got lucky. Luck is a terrible teacher. When you go after it, keep enough back for a bad month.' },
  { from: 9, title: 'Open for Business', opening: 'Two of Morty\'s five are yours. Marge says he would have cried, and blamed the onions.',
    letter: 'I had a partner once. Best smile in the city. He ran the money, I ran the grill, and we had all five: the cart, the kiosk, the plaza truck, the stadium and the diner. His name was *Worthington*. Hire good people, kid. And read whatever they ask you to sign.' },
  { from: 13, title: 'Big Money', opening: 'The bank has started calling you by your first name. It used to use your account number.',
    letter: 'Here\'s how I lost them. Worthington said grow faster, so I borrowed against all five shops to open a sixth. Then came one bad winter. He had signed nothing. I had signed *everything*. His family took four shops. I kept the cart. His son runs things now, I hear. *Chip*. Nice teeth. You\'ll meet him.' },
  { from: 18, title: 'The Good Life', opening: 'The diner is up for rent. It\'s the last of Morty\'s five. Marge has one letter left.',
    letter: 'If Marge gave you this, you\'re about to finish what I started. So here\'s the truth. I was offered a shop again, twice. I kept the cart, because by then I knew every name in the queue. That\'s my story done, kid. Yours is bigger. Other cities get hungry too.' },
];

/** Which chapter a level belongs to, counting from 0. */
export const chapterAt = (level: number): number => CHAPTERS.findLastIndex((c) => level >= c.from);
