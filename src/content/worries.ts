import type { WorryId } from '../sim/types';
import type { Neglect } from '../sim/worries';

/** What Marge says about each thing that sinks a business. `short` fits on the button, `say` is while it can still be fixed, and `sank` is for afterwards. */
export interface Warning { short: string; say: string; do: string; sank: string; pic: string; tab: 'counter' | 'crew' | 'menu' | 'money' }
export const WARNINGS: Record<WorryId, Warning> = {
  burn: { short: 'Money is running out', say: 'More goes out than comes in. Fix the biggest leak **this month**, not next month.', do: 'Start with whatever is losing the most.', sank: 'More went out than came in, for longer than the cash lasted.', pic: 'cash', tab: 'money' },
  cheap: { short: 'Priced too low', say: 'You are practically giving it away. The line is long because it is a **bargain**.', do: 'Tap plus until the line gets a little shorter.', sank: 'The price was too low. You were busy every single day, and it paid for nothing.', pic: 'hotdog', tab: 'counter' },
  dear: { short: 'Priced too high', say: 'They look at the price, and then they look at **somewhere else**.', do: 'Tap minus until people stop walking past.', sank: 'The price was too high. People liked you. They just bought lunch from somebody else.', pic: 'hotdog', tab: 'counter' },
  idle: { short: 'Too many people on the crew', say: 'You are paying somebody to **watch the street**. Wages come out busy or not.', do: 'Let one go, or find them more customers.', sank: 'The crew was bigger than the line. Wages are the same whether anybody is hungry or not.', pic: 'hire', tab: 'crew' },
  queue: { short: 'Not enough hands', say: 'People are giving up and walking off. The ones serving them are **worn out**.', do: 'Hire one more, or charge a little more.', sank: 'There was always a line, and never enough hands. Everything you didn\'t sell was profit walking away.', pic: 'hire', tab: 'crew' },
  name: { short: 'Your name is mud', say: 'Word gets around. People cross the street, and they tell the **others** to cross it too.', do: 'Buy better food, and serve everybody who waits.', sank: 'The food was bad and the word got out. A name takes years to build and one summer to lose.', pic: 'mystery', tab: 'menu' },
  debt: { short: 'Buried in debt', say: 'Half of what the shops make goes straight to the **bank**. You are working for them now.', do: 'Pay down the dearest loan first.', sank: 'The loans ate it. You borrowed for tomorrow, and tomorrow had payments due too.', pic: 'bank', tab: 'money' },
  thin: { short: 'Nothing in the drawer', say: 'One broken fridge, and we are **done**. Keep two weeks of bills in the till. Always.', do: 'Hold off on the next big thing for a month.', sank: 'There was never anything put aside.', pic: 'coins', tab: 'money' },
  alone: { short: 'Nobody in charge', say: 'You can\'t stand in two places. Nobody is running that one, and **it shows**.', do: 'Hire a manager, or go and stand there yourself.', sank: 'You opened more than you could look after. A shop with nobody in charge runs itself, straight into the ground.', pic: 'key', tab: 'crew' },
  loser: { short: 'A shop that loses money', say: 'That one costs more than it brings in, every month. **Hope** is not a business plan.', do: 'Change what it sells, or give up the lease.', sank: 'One shop lost money every month, and you kept it open because you loved it.', pic: 'shutter', tab: 'counter' },
};
/** What is about to happen if nobody does anything, said one month before it does. */
export const THREAT: Record<Neglect, string> = {
  name: 'One more month of this, and the **inspector** comes.', queue: 'One more month of this, and somebody **quits**.', debt: 'One more month of this, and the bank **puts your rates up**.', alone: 'One more month of this, and the till **comes up short**.',
};
/** And then it does. */
export const BLOWS: Record<Neglect, { title: string; text: string; cost: string; learn: string; pic: string }> = {
  name: { title: 'The inspector was here', text: 'He taped a note to your window. It is two pages long, and people are taking pictures of it.', cost: '40% fewer people for two months', learn: 'Quality you save on today is customers you don\'t have tomorrow.', pic: 'mystery' },
  queue: { title: 'Somebody quit', text: 'They served for nine hours, took off the hat, put it on the counter, and walked into the sea. Or toward it.', cost: 'One less on the crew, and the rest are tired', learn: 'People who are always too busy leave, and it is never the bad ones.', pic: 'letgo' },
  debt: { title: 'The bank wrote a letter', text: 'It starts with "Dear valued customer" and gets worse from there.', cost: '3% more interest on everything you owe', learn: 'Lenders charge the most to the people who need it the most. It isn\'t fair. It is a formula.', pic: 'bank' },
  alone: { title: 'The till came up short', text: 'Nobody saw anything. Everybody agrees on that part very quickly.', cost: 'Gone', learn: 'If nobody is responsible for the money, nobody is.', pic: 'coins' },
};
