import type { Unlock } from './levels';

/** Where Marge points when you ask to be shown something, and what she says about it. Nothing, for the ones that start with a visit. */
const lease = (say: string) => ({ at: '.lease .sheet', say });
const dishes = (say: string) => ({ at: '[data-part=menu]', say });
export const POINTERS: Record<Unlock, { at: string; say: string } | null> = {
  crew: { at: '[data-part=crew]', say: 'Tap **Hire**, see what it does, then **lock it in**. That is one of your three moves.' },
  upgrades: { at: '[data-part=upgrades]', say: 'Pay once, keep it forever. A better **machine** serves faster, a better **sign** pulls more people in. Sell something else, and the machine changes with it.' },
  ads: { at: '[data-part=ads]', say: 'A crowd, delivered. Make sure you can **serve them** before you pay for them.' },
  suppliers: { at: '[data-part=suppliers]', say: 'Three vans for every dish. The bar is **quality**. Good food brings people back.' },
  managers: { at: '[data-part=managers]', say: 'Each one is good at something else. They get a salary, and you get your **time** back.' },
  menu: dishes('Tap one to weigh it up. The **question mark** means nobody here has tasted it yet.'),
  street: dishes('Four new ones. **Asking around** is cheaper than guessing wrong.'), seafood: dishes('Mind the little **sun and snowflake**. They tell you when it sells.'), legend: dishes('Expensive to set up. People pay **a great deal more** for it.'),
  station: lease('Look at the **rent** first. It comes due every month, busy or not.'), plaza: lease('Fewer people, but every one of them pays **more**.'), stadium: lease('The rent is due in the **empty months** too.'), diner: lease('The biggest shop in the city. This was **his favorite**.'),
  sands: lease('Look at the **whole year** before you sign.'), port: lease('Busy exactly when the beach is **dead**.'), hotel: lease('They pay double for a **good** one.'), pier: lease('He never got to open it. Bring your **reading glasses**.'),
  rush: { at: '[data-do="play:rush"]', say: 'Once a month, whenever you like. Your feet will know about it.' },
  vision: { at: '.eye', say: 'That is all of it. Tap any **picture** on the map to see who gets the money, and why.' },
  crown: { at: '.eye', say: 'There. That line is **the company**, paying you.' },
  bank: { at: '.safe .sheet', say: 'What you own, what you owe, and what they would **lend** you.' },
  paper: { at: '.news .inside', say: 'Look at **how often each reporter was right**. Then pick one story, or none.' },
  rival: { at: '.rival .sheet', say: 'That is him, and that is you. Beat him on **price or quality**, and he copies you.' },
  ideas: null, visitors: null, tax: null, pitch: null, poker: null,
  land: { at: '[data-part=build]', say: 'Six plots, and each one costs more than the last. Pick what you **need most**.' }, bigger: { at: '.land .sheet', say: 'Tap something you built, and make it **bigger**.' }, estates: { at: '.land .sheet', say: 'Everything here can grow **one more time**.' },
  exchange: { at: '[data-part=board]', say: 'Five lines. Buy what sank for **no reason**.' }, takeover: { at: '[data-part=stake]', say: 'One piece a month. Past half, he works for **you**.' }, board: { at: '[data-part=stake]', say: 'That is your chair. Every rent is **25% lower** now.' },
  costa: { at: '.ship .sheet', say: 'Leave somebody in charge first. Then **buy the ticket**.' },
  seasons: { at: '[data-part=year]', say: 'The tall ones pay for the short ones. **Save in July.**' }, shutter: { at: '[data-part=year]', say: 'When a month costs more than it brings in, **close** until it is over.' },
};
