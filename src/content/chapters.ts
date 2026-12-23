export interface Chapter { from: number; title: string; opening: string; letter: string }

/** The story, in five letters Morty left with Marge. Each one opens at a level, and changes the music. */
export const CHAPTERS: Chapter[] = [
  { from: 1, title: 'The Cart', opening: 'One umbrella. Two working wheels. Twelve thousand dollars of somebody else\'s mistakes.',
    letter: 'I left Marge five letters. She\'ll give you one each time you\'ve earned it. This one\'s free. The cart isn\'t the business, kid. *You* are. The cart is just where people can find you.' },
  { from: 5, title: 'The Hustle', opening: 'The cart pays for itself. Nobody on the Corner can quite believe it, including you.',
    letter: 'It took me two years to get where you are. Don\'t tell anyone. Now, something I never put in the will: this cart was once one of *five*. Ask yourself where the other four went. I still do.' },
  { from: 9, title: 'Open for Business', opening: 'Two addresses. People on the payroll. A pen that works.',
    letter: 'The trick is to hire people who are better than you, and then survive how that feels. I had a partner once. Best smile in the city. His name was *Worthington*.' },
  { from: 13, title: 'Big Money', opening: 'The bank has started calling you by your first name. It used to use your account number.',
    letter: 'They returned my calls too. Worthington said grow faster, so we borrowed against all five shops to open a sixth. Then came one bad winter. He had signed nothing. I had signed *everything*. He has a son now, I hear. Nice teeth.' },
  { from: 18, title: 'The Good Life', opening: 'There is a man whose whole job is your lapels.',
    letter: 'If Marge gave you this, you have more than I ever lost. So here\'s the truth. I was offered a shop again, twice. I kept the cart, because by then I knew every name in the queue. You\'ve won the money part. Now find out what it\'s *for*.' },
];

/** Which chapter a level belongs to, counting from 0. */
export const chapterAt = (level: number): number => CHAPTERS.findLastIndex((c) => level >= c.from);
