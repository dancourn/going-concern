import type { State, Trait } from '../sim/types';
import type { CharacterId } from './cast';
import type { Said } from './said';

/** `opening` is where you are now, `by` is who wrote to you about it, and `aim` is what you are trying to do until the next one. */
export interface Chapter { from: number; title: string; opening: string; by: CharacterId; letter: Said; aim: string }

/** What the city would say about you first. */
export const loudest = (s: State): Trait => (Object.keys(s.traits) as Trait[]).reduce((a, b) => (s.traits[b] > s.traits[a] ? b : a));
const did = (s: State, key: string): boolean => s.memories[key] !== undefined;

/** Kiki asked the city about you. This is what they said. */
const QUOTED: Record<Trait, string> = {
  champion: 'They told me you know their names, and what they always order.',
  shark: 'They told me you\'re tough. One man asked me not to print his name.',
  builder: 'They told me you never stop building things.',
  gambler: 'They told me you take crazy risks, and somehow it keeps working.',
};

/** The story. The first five chapters win back what your uncle lost. Then the page turns, and it is about you. Somebody writes to you at the start of each. Each chapter also changes the music. */
export const CHAPTERS: Chapter[] = [
  { from: 1, title: 'The Cart', opening: 'Your uncle Morty had five hot dog shops. The Worthingtons took four. He left you the cart, and the $12,000 he still owed on it.', by: 'morty',
    letter: 'Kid, I once owned *five* shops in this city. The Worthingtons have four of them. I\'d like you to win them back, and not the way I lost them. Marge has my letters. She\'ll hand you the next one when you\'re ready for it. Start with the cart.',
    aim: 'Make the cart pay its own way.' },
  { from: 7, title: 'The Hustle', opening: 'You own more than you owe now. Marge has written you a letter of her own.', by: 'marge',
    letter: 'I did your uncle\'s books for thirty-one years, so I know a good start when I see one. You raised your price and people still came. You pay the bank on time. *That\'s you, dear, not Morty.* Next we want the Station Kiosk. Keep some money back when you open it. The first month is always slow.',
    aim: 'Open a second shop: the Station Kiosk.' },
  { from: 11, title: 'Open for Business', opening: 'You have two shops. Marge says you\'re ready for another letter from your uncle.', by: 'morty',
    letter: 'Now the part I\'m not proud of. I had a partner. Best smile in the city. He ran the money, I ran the grill, and I never once checked the numbers. His name was *Worthington*. So hire good people, kid. And then check.',
    aim: 'Pay off the debt, and grow into more than a cart.' },
  { from: 23, title: 'Big Money', opening: 'The debt is gone, and you own land. Edna, your oldest regular, left a letter on the counter.', by: 'edna',
    letter: 'I\'ve eaten here since 1974, dear, so I can say this. You\'re not the new one anymore. Your crew looks up to you. And there\'s a young man across the street counting your customers. That\'s *Chip Worthington*. His father owns half the city, so he never had to try. *You did.* That\'s why you\'ll beat him. P.S. Go easy on the mustard.',
    aim: 'Open the Truck and the Stadium, and beat Chip Worthington.' },
  { from: 33, title: 'The Last of the Five', opening: 'The Diner is up for rent. It\'s the last of the five shops, and Marge has one letter left from your uncle.', by: 'morty',
    letter: 'Here\'s how I lost them. I borrowed the money for one more shop, and promised them my other five if I couldn\'t pay. Then came one bad winter, and I couldn\'t pay. I had never read *what I signed*. You\'ve done better than I did, kid. Get the Diner, and then stop doing this for me. *Do something of your own.* It will be bigger than mine.',
    aim: 'Open the Diner. That makes five.' },
  { from: 34, title: 'Your Own Name', opening: 'All five shops are back, and your uncle\'s story is finished. Now it\'s your turn. The sign painter asked what to call your company. "It\'s mine," you said. So he painted *Yours*. You decided to keep it.', by: 'kiki',
    letter: (s) => `I write for a magazine now! I asked them for one page about you, and they gave me the *cover*. I talked to forty people in the city. ${QUOTED[loudest(s)]} So here's my last question. Your uncle had all of these shops before you did. *What are you going to make that's all yours?* Tell me when you know. I'll come and take the picture.`,
    aim: 'Earn some money of your own, and take the ship to a town where nobody knows you.' },
  { from: 39, title: 'The Long Winter', opening: 'You have two shops by the sea, and summer is over. The beach is empty already.', by: 'bea',
    letter: 'You\'re still here! Most new people leave in October. I run the ice cream parlors in this town, so I know our winters. Nobody comes, and the rent is the same as in August. *Save in the good months for the bad ones.* It\'s the only trick there is. My grandmother taught me, and now I\'ve told you, so please don\'t beat me with it.',
    aim: 'Make money in Costa Plenty in the winter.' },
  { from: 43, title: 'The Empty Pier', opening: 'There\'s an empty shop at the end of the pier. Sterling Worthington owns it, and he\'s waiting there with a contract.', by: 'marge',
    letter: 'I found drawings on the back of eleven of my invoices. It\'s a little shop at the end of a pier, and it\'s *good*. Nobody asked you to draw it. That\'s how I know it\'s yours. Now, be careful with Sterling. He hides bad deals in the small print, and he\'ll try to rush you. Order lunch, so he has to wait. *Read every line* before you sign.',
    aim: 'Open Shop Six, the first shop that was your own idea.' },
  { from: 44, title: 'The Long Table', opening: 'Shop Six is open, and people love it. But you still pay the Worthingtons rent for almost everything. Marge has found out that anybody can buy shares in their company.', by: 'sterling',
    letter: (s) => `Congratulations on your little shop. ${did(s, 'read-it-all') ? 'You\'re the first person who ever read my whole contract. I did not enjoy it.' : 'Thank you for signing so quickly.'} My board asked who you are. "Just somebody who rents from us," I said. Now I hear you want to buy *shares* in my company. Please don't. If you owned more than half of it, you would be in charge of me. *We would both hate that.*`,
    aim: 'Buy Worthington Holdings one piece at a time. More than half makes it yours.' },
  { from: 49, title: 'Going Concern', opening: 'You own the Worthingtons\' company now. Their sign came down on a Tuesday, and yours went up on the same wall.', by: 'marge',
    letter: (s) => `${did(s, 'marge-partner') ? 'Well, partner, we did it.' : did(s, 'marge-porch') ? 'I\'m retired, so I\'m only writing to say well done.' : 'I checked the numbers twice, because I didn\'t believe them.'} Four hundred shops pay their rent to *you* now. Some of them are just one person with one cart, trying to make it to the end of the month. You remember what that was like. ${did(s, 'kept-leases') ? 'You kept their rents high, and I don\'t like it. I\'m staying, so I can keep telling you.' : 'So be a better landlord than he was.'} *And keep the lights on, dear.*`,
    aim: 'It\'s all yours. See how far it goes.' },
];
/** From here on the story is about your own name. */
export const OWN_NAME = 5;

/** Which chapter a level belongs to, counting from 0. */
export const chapterAt = (level: number): number => CHAPTERS.findLastIndex((c) => level >= c.from);
