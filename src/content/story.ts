import type { GameEvent } from './events';
import { CROSSROADS, LATER_ON } from './saga';
import { after, buzz, lean, rep } from './events';
import { size, spell } from './happenings';
import { buyHolding, earn, spend, surpriseBill } from '../sim/books';
import { chance } from '../sim/rng';
import { remember } from '../sim/wire';
import type { State } from '../sim/types';

const did = (key: string) => (s: State): boolean => s.memories[key] !== undefined;
const forget = (s: State, key: string): void => { delete s.memories[key]; };

/** The big ones. Two answers, both permanent, and neither is the right one. */
export const FORKS: GameEvent[] = [
  {
    id: 'fork-crew', needs: 'managers', who: 'dev', followUp: true, title: 'The machine in the kitchen', when: (s) => s.month >= 13 && s.shops.some((x) => x.staff > 0),
    text: 'Zane left it here overnight. It flips four hundred an hour and has never called in sick. Dev is looking at the machine. Then Dev is looking at *you*.',
    choices: [
      { label: 'Give Dev a share instead', hint: 'The crew owns a slice', side: { pic: 'dev', gains: ['Crews serve **10% more**', 'Reputation settles **3 higher**'], loses: ['Wages are **8% higher**', 'The machine goes back'] }, run: (s) => { lean(s, 'champion', 2); remember(s, 'kept-crew'); return 'Dev signs a napkin, because nobody has a contract. The next morning he is there before you are. So is everybody else.'; } },
      { label: 'Plug it in', hint: 'It works nights', side: { pic: 'zane', gains: ['Wages are **22% lower**', 'It never asks for a chair'], loses: ['Reputation settles **6 lower**', 'Dev leaves. **For good**'] }, run: (s) => { lean(s, 'shark'); lean(s, 'builder'); remember(s, 'machines'); return 'It hums. Dev folds his apron, twice, and leaves it on the counter. He takes the chair.'; } },
    ],
  },
  {
    id: 'fork-block', needs: 'plaza', who: 'lorraine', followUp: true, title: 'One more signature', when: (s) => s.month >= 24,
    text: '"The block behind your cart is coming down. Glass flats, a gym for dogs. I need one more name, sweetheart, and your rent falls for good." On the third floor, Edna is watering her plants.',
    choices: [
      { label: 'Stand on the steps with the neighbors', hint: 'She will remember', side: { pic: 'edna', gains: ['**7% more people**. The whole street', 'Edna keeps her window'], loses: ['Rent is **5% higher**', 'Lorraine takes it personally'] }, run: (s) => { lean(s, 'champion', 2); remember(s, 'saved-block'); rep(s, 6); return 'Forty people, nine chairs and one trombone. The bulldozer turns round at four. Edna waves from the third floor with a watering can.'; } },
      { label: 'Sign it', hint: 'Business is business', side: { pic: 'lorraine', gains: ['Rent is **14% lower**, everywhere', 'Lorraine owes you'], loses: ['Reputation settles **5 lower**', 'Edna moves away. **For good**'] }, run: (s) => { lean(s, 'shark', 2); remember(s, 'sold-block'); return 'It takes one morning. Edna goes by with a suitcase and a fern. She has come here since 1974. She does not stop.'; } },
    ],
  },
  {
    id: 'fork-recipe', needs: 'rival', who: 'marge', followUp: true, title: 'The other recipe card', when: (s) => s.month >= 36,
    text: 'At the back of Morty\'s tin is a card in someone else\'s handwriting. *Property of W. Worthington, 1961.* The famous hot dog was never Morty\'s. Marge has matches in one hand and the phone in the other.',
    choices: [
      { label: 'Pick up the phone', hint: 'Tell everybody', side: { pic: 'chip', gains: ['Reputation settles **5 higher**', 'Chip **stops fighting** you so hard'], loses: ['Food costs **3% more**. He gets a cut', "Morty isn't a legend anymore"] }, run: (s) => { lean(s, 'champion', 2); remember(s, 'told-truth'); s.rival.grudge = 0; for (const k of Object.keys(s.rival.reach) as (keyof typeof s.rival.reach)[]) s.rival.reach[k] *= 0.5; return 'There is a very long silence on the line. "My grandfather made this," says Chip, "for *me*." He says thank you. He sounds as surprised as you are.'; } },
      { label: 'Light the match', hint: 'Nobody has to know', side: { pic: 'skip', gains: ['People pay **$0.20 more** for the original', 'Morty stays a legend'], loses: ['Marge saw you do it', '**There may be a copy**'] }, run: (s) => { lean(s, 'shark'); lean(s, 'gambler'); remember(s, 'burned-card'); return 'It burns quickly, for something so old. Marge closes the tin. "That was the only one," she says. It sounds a little like a question.'; } },
    ],
  },
  {
    id: 'fork-beach', needs: 'sands', who: 'nell', followUp: true, title: 'A rope across the sand', when: (s) => s.city === 'costa' && s.shops.some((x) => x.site === 'sands'),
    text: '"A club wants the beach. White chairs, a man with a list. They\'d want your stand in the middle of it." The captain looks at the water. "My mother taught me to swim here. It cost *nothing*."',
    choices: [
      { label: 'Keep it open', hint: 'For everybody', side: { pic: 'palm', gains: ['**12% more people** in Costa Plenty', 'The captain salutes you'], loses: ['Crews cost **6% more** here', 'You sweep the sand yourselves'] }, run: (s) => { lean(s, 'champion', 2); remember(s, 'open-beach'); rep(s, 6); return 'By noon there are four hundred towels and one kite in your sign. The captain salutes. She has never saluted anything on land.'; } },
      { label: 'Hold the rope', hint: 'White chairs', side: { pic: 'hotel', gains: ['People pay **$0.50 more** here', 'White chairs, warm towels'], loses: ['**10% fewer people** in Costa Plenty', 'The children stay outside'] }, run: (s) => { lean(s, 'shark', 2); remember(s, 'private-beach'); return 'It is very quiet. Somebody asks for a hot dog without the bun, and pays double. Along the rope stands a row of small people with buckets.'; } },
    ],
  },
  {
    id: 'fork-company', needs: 'crown', who: 'sterling', followUp: true, title: 'Four hundred leases', when: () => true,
    text: (s) => `"Four hundred shop owners signed these leases. Most of them never read what they signed." Those people all pay him high rent, and now they'll pay it to *you*. "You could let them off," says Sterling. "Or you could get very rich." He waits by the door. ${s.traits.shark > s.traits.champion ? '"I don\'t think I\'ll have to wait long," he says.' : '"I used to be able to tell which kind people were," he says. "With you I honestly can\'t."'}`,
    choices: [
      { label: 'Tear them up', hint: 'All of them', side: { pic: 'marge', gains: ['**15% more people**, in both cities', 'Reputation settles **8 higher**'], loses: ['The company pays you **60% less**', "You'll never be him"] }, run: (s) => { lean(s, 'champion', 3); remember(s, 'tore-leases'); return 'It takes until dark. Marge does the letter W. Below in the street, people begin to come out of their shops, and look up.'; } },
      { label: 'Close the drawer', hint: 'And keep the key', side: { pic: 'key', gains: ['The company pays you **60% more**', 'Sterling shakes your hand'], loses: ['Reputation settles **8 lower**', '**You are him now**'] }, run: (s) => { lean(s, 'shark', 3); remember(s, 'kept-leases'); return '"Ah," says Sterling. He looks relieved, and very old. He hands you the key, and then the smile. It fits.'; } },
    ],
  },
];

/** What comes back to you later, because of what you chose. */
const ECHOES: GameEvent[] = [
  { id: 'echo-kept-name', who: 'edna', followUp: true, title: "Morty's table", when: (s) => after('kept-name', 7)(s) && !did('sold-block')(s), text: '"We\'d like our Friday back. Morty let us sit from four until the lights went out. He never sent us home, and he never charged for coffee."',
    choices: [
      { label: 'Fridays are yours', hint: 'More people, for a year', run: (s) => { lean(s, 'champion'); spell(s, "Morty's Friday table", true, 12, { passers: 1.05 }); return 'They bring their own cushions. By June there is a waiting list, and an accordion.'; } },
      { label: "Paint over the name. It's my cart now", hint: "Undoes what you promised. You take the other path", run: (s) => { lean(s, 'builder'); forget(s, 'kept-name'); remember(s, 'rebranded'); rep(s, -8); return 'Nobody argues. They finish their coffee, and each of them touches the old sign on the way out.'; } },
    ] },
  { id: 'echo-new-name', who: 'kiki', followUp: true, title: 'People want the name', when: after('rebranded', 7), text: '"Okay so the new name is *everywhere*? There\'s a sock company. They want it on socks. They will pay you for *socks*."',
    choices: [
      { label: 'Sell them the name, for socks', hint: 'Cash now. Reputation settles 2 lower, for good', run: (s) => { lean(s, 'shark'); earn(s, 'Your name, on socks', size(1400)(s), 'A name can be worth more than the thing it is painted on. That is called a brand.'); remember(s, 'licensed-name'); return 'They are itchy. They sell out.'; } },
      { label: 'No socks', hint: 'Reputation up 7', run: (s) => { lean(s, 'builder'); rep(s, 7); return 'Kiki lowers her phone. "Huh," she says. "I think that\'s the first no I\'ve ever filmed."'; } },
    ] },
  { id: 'echo-crew', needs: 'rival', who: 'dev', followUp: true, title: 'Dev said no to somebody', when: after('kept-crew', 8), text: '"FRÄNK offered me double. And a *ceiling*. I told them I own part of this place." He puts a notebook on the counter. "Been working on something."',
    choices: [
      { label: 'Put his recipe on the board', hint: '8% more people for a year', run: (s) => { lean(s, 'builder'); spell(s, "Dev's own recipe", true, 12, { passers: 1.08 }); return 'It has eleven ingredients. One of them is patience, and one is definitely mayonnaise.'; } },
      { label: 'Ask what FRÄNK is paying', hint: 'Their prices, from the inside', run: (s) => { lean(s, 'shark'); s.rival.losingStreak += 2; return 'He knows everything. The rent, the queue, the price of the umlaut. Chip has a worse month than usual.'; } },
    ] },
  { id: 'echo-machine', who: 'zane', followUp: true, title: 'The machine would like to update', when: after('machines', 8), text: '"So it\'s doing a *little* update. At noon. On the busiest day of the year. Nobody at the company knows how to stop it. We let those people go."',
    choices: [
      { label: 'Pay the last man who understands it', hint: 'It works again by lunch', price: size(900), run: (s) => { spend(s, 'The last man who understands it', size(900)(s), 'You replaced ten wages with one person who can name any price.'); return 'He arrives by taxi and leaves in a better one.'; } },
      { label: 'Wait for the update', hint: 'Crews serve 25% less for 2 months', run: (s) => { spell(s, 'Updating, 4%', false, 2, { speed: 0.75 }); return 'It reaches four percent and thinks about it.'; } },
      { label: 'Unplug it. Find Dev', hint: 'You take the other path, if he will have you', price: size(1500), run: (s) => { lean(s, 'champion', 2); spend(s, 'An apology, and a very good chair', size(1500)(s), 'It would have been cheaper the first time.'); forget(s, 'machines'); remember(s, 'kept-crew'); return 'He makes you say it twice. Then he picks up the apron, which is still folded.'; } },
    ] },
  { id: 'echo-edna', who: 'edna', followUp: true, title: 'A postcard from Edna', when: after('sold-block', 6), text: '"The new place is fine. It has an elevator. The hot dogs here come in a *bag*. I am not writing to complain. I only thought somebody should tell you about the bag."',
    choices: [
      { label: 'Send the truck to her door, every Friday', hint: 'Reputation up 9. She may tell people', price: size(500), run: (s) => { lean(s, 'champion', 2); spend(s, 'Lunch for Edna, by truck', size(500)(s), 'It makes no sense on paper. Marge filed it under "other".'); rep(s, 9); return 'She says you\'re late. She has set the table for two.'; } },
      { label: 'Put it in a drawer', hint: 'It is only a postcard', run: (s) => { lean(s, 'shark'); return 'It has a picture of an elevator on it. You close the drawer. You know exactly which drawer.'; } },
    ] },
  { id: 'echo-block', who: 'lorraine', followUp: true, title: 'Lorraine respects it', when: after('saved-block', 7), text: '"You cost me a building. Nobody has cost me a building since 1998." She puts down two coffees, and pushes one toward you. "Come and work *with* me, or stay out of my way."',
    choices: [
      { label: 'Drink the coffee', hint: 'Rent 12% lower for a year. The street will notice', run: (s) => { lean(s, 'shark'); rep(s, -5); spell(s, 'Coffee with Lorraine', true, 12, { rent: 0.88 }); return 'It is excellent coffee. Across the street, somebody lowers a blind.'; } },
      { label: 'Pour it out, slowly', hint: 'Everybody is watching. Reputation up 8', run: (s) => { lean(s, 'champion'); rep(s, 8); buzz(s, 0.2); return 'It takes eleven seconds. People will tell their children it took a minute.'; } },
    ] },
  { id: 'echo-card', who: 'chip', followUp: true, title: 'There was a copy', when: (s) => after('burned-card', 9)(s) && did('burned-card')(s), text: 'Chip isn\'t smiling. He isn\'t doing any of the things he does with his face. He puts a photocopy on the counter. "Grandfather made two," he says. "He made two of *everything*."',
    choices: [
      { label: 'Pay him to forget it', hint: 'You keep the lie', price: size(4000), run: (s) => { lean(s, 'shark'); spend(s, "Chip's silence", size(4000)(s), 'A secret is a debt. Somebody can always ask for it.'); return 'He folds the page into a square. "That," says Chip, "is the first thing I have ever sold."'; } },
      { label: 'Tell everyone, too late', hint: 'You take the other path. Reputation down 12', run: (s) => { lean(s, 'champion'); forget(s, 'burned-card'); remember(s, 'told-truth'); rep(s, -12); return 'The paper prints it under the weather. Marge reads it twice, and goes back to her numbers. "Good," she says, very quietly.'; } },
      { label: 'Say it is a fake', hint: 'Half the city might believe you', run: (s) => { lean(s, 'gambler', 2); if (chance(s, 0.5)) { spell(s, 'The great recipe argument', true, 8, { passers: 1.1 }); return 'The whole city takes sides, and comes to taste. Chip has two copies left. He looks at them for a long time.'; } rep(s, -14); return 'There is a photograph of Morty copying it out. He is even waving.'; } },
    ] },
  { id: 'echo-truth', who: 'chip', followUp: true, title: 'Chip brings a chair', when: after('told-truth', 8), text: '"I told my father about the card. He asked what it was *worth*." Chip sits down on the wrong side of your counter. "I thought I might stay here for a minute."',
    choices: [
      { label: 'Give him an apron', hint: 'Crews serve 6% more for a year', run: (s) => { lean(s, 'champion'); spell(s, 'Chip, in an apron', true, 12, { speed: 1.06 }); return 'He is terrible at it. He has never been so happy. He has asked if there is a word for Friday.'; } },
      { label: 'Give him a hot dog, and the bill', hint: 'A Worthington pays full price', run: (s) => { lean(s, 'shark'); earn(s, 'One hot dog, for a Worthington', size(700)(s), 'Price is whatever somebody will pay.'); return 'He pays without looking. You could have asked for the car. You think about that for a week.'; } },
    ] },
];

/** Doors that only open for a certain kind of person. */
export const DOORS: GameEvent[] = [
  { id: 'door-tin', door: ['champion', 1], who: 'toni', followUp: true, title: 'The street has a tin', when: () => true, text: '"We passed a hat. Then a bigger hat. It\'s for *you*. For the cart, or whatever. Nobody gets to say no, my dad cried on it."',
    choices: [
      { label: 'Take it, and hug everybody', hint: 'Cash, from people who like you', run: (s) => { earn(s, 'The tin', size(900)(s), 'Goodwill is an asset. It is not in the books, until it is.'); return 'It is mostly coins. It takes Marge an entire evening, and she hums.'; } },
      { label: 'Give it back as a street party', hint: '12% more people for 6 months', run: (s) => { lean(s, 'champion'); spell(s, 'After the street party', true, 6, { passers: 1.12 }); return 'Somebody ties the streetlights together. Nobody goes to work the next day, including you.'; } },
    ] },
  { id: 'door-schools', door: ['champion', 2], who: 'bloom', followUp: true, title: 'Inspector Bloom has a ribbon', when: () => true, text: '"The council wants lunch for every school in the city. They asked who people *trust*." He looks at the vent, for old times\' sake. "I said a name."',
    choices: [
      { label: 'Feed the schools', hint: '15% more people, $0.20 less each, for 2 years', run: (s) => { lean(s, 'champion'); spell(s, 'Lunch for every school', true, 24, { passers: 1.15, worth: -0.2 }); return 'Eleven thousand small people now have opinions about your onions.'; } },
      { label: 'Only on Fridays', hint: 'Reputation up 10', run: (s) => { rep(s, 10); return 'Friday becomes the best-attended day in the history of education.'; } },
    ] },
  { id: 'door-mural', door: ['champion', 3], who: 'kiki', followUp: true, title: 'Four floors tall', when: () => true, text: '"They\'re painting a mural. The *whole* side of the bank. They want a face on it, and nobody even argued. So. Whose?"',
    choices: [
      { label: "Morty's", hint: 'Reputation settles 6 higher, for good', run: (s) => { remember(s, 'mural-morty'); return 'They get the hat right. Marge crosses the street so she can see all of it, and stays there until the lamps come on.'; } },
      { label: 'Mine', hint: '6% more people, for good', run: (s) => { remember(s, 'mural-you'); return 'It is a very good likeness. Pigeons like it too.'; } },
    ] },
  { id: 'door-late', door: ['shark', 1], who: 'penelope', followUp: true, title: 'People who are late', when: () => true, text: '"The bank has a list. People who are *late*. We sell it, for a fraction, to somebody who doesn\'t mind asking twice." Penelope looks at you. "You don\'t seem to mind."',
    choices: [
      { label: 'Buy the list, and ask twice', hint: 'Usually doubles your money', price: size(900), run: (s) => { lean(s, 'shark'); const cost = size(900)(s); spend(s, 'A list of people who are late', cost, 'You bought debts at a discount. What you collect above that is profit.'); if (chance(s, 0.75)) { earn(s, 'They paid', Math.round(cost * 2.1), 'Most people pay, if you ask in the right voice.'); return 'You only had to ask once. You have that voice now.'; } return 'Half of them have moved. The other half is Rudy.'; } },
      { label: 'Buy it, and burn it', hint: 'Reputation up 12', price: size(900), run: (s) => { lean(s, 'champion', 2); spend(s, 'A list, for the stove', size(900)(s), 'Forty people had a very good Tuesday.'); rep(s, 12); return 'You don\'t tell anyone. Penelope tells everyone.'; } },
      { label: 'Leave it on the desk', hint: 'Nothing happens', run: () => 'She writes your name at the bottom of a different list.' },
    ] },
  { id: 'door-bakery', door: ['shark', 2], who: 'lorraine', followUp: true, title: 'A bakery on its worst day', when: () => true, text: '"The oven broke. The son left. He\'ll take *anything* by Friday." Lorraine taps the window with a ring. "You make buns, don\'t you? Imagine not paying for buns."',
    choices: [
      { label: 'Offer him half', hint: 'Food 5% cheaper, for good. Reputation settles 3 lower', price: size(1600), run: (s) => { lean(s, 'shark'); buyHolding(s, 'bakery', 'A bakery', size(1600)(s), 'Buying your supplier turns his margin into yours. Buying him on his worst day makes it cheap.'); remember(s, 'own-bakery'); return 'He takes it. He leaves you the oven gloves, and a note about which door sticks.'; } },
      { label: 'Mend his oven', hint: 'He would never forget it', price: size(1000), run: (s) => { lean(s, 'champion', 3); spend(s, "Somebody else's oven", size(1000)(s), 'Not everything you pay for has to be yours.'); rep(s, 9); s.ingredientDeal *= 0.98; return 'The buns arrive warm now, and there is always one too many.'; } },
      { label: 'Walk on', hint: 'Lorraine is disappointed', run: () => 'By Friday it is a phone shop.' },
    ] },
  { id: 'door-chip', door: ['shark', 3], needs: 'rival', who: 'sterling', followUp: true, title: 'A father makes an offer', when: () => true, text: '"My son is an expensive hobby. Say the word, and FRÄNK closes tonight. He\'ll believe it was the *market*." Sterling straightens his cuffs. "I\'d only want you to have asked."',
    choices: [
      { label: 'Say the word', hint: 'No more FRÄNK, for 5 years', run: (s) => { lean(s, 'shark'); for (const k of Object.keys(s.rival.reach) as (keyof typeof s.rival.reach)[]) s.rival.reach[k] = 0; s.rival.returnsOn = s.month + 60; return 'In the morning the sign is gone. Chip sits across the street, in the car he called the car, not driving it anywhere.'; } },
      { label: 'Tell Chip what he offered', hint: 'Reputation up 12, and a rival who owes you', run: (s) => { lean(s, 'champion', 2); rep(s, 12); s.rival.grudge = 0; return '"He said that?" asks Chip. It isn\'t really a question. He raises his prices the same week, as a sort of present.'; } },
    ] },
  { id: 'door-plans', door: ['builder', 1], who: 'marge', followUp: true, title: 'A drawer full of drawings', when: () => true, text: '"Morty drew this in 1988. A cart where nothing is more than *one step* away. He never had the money." Marge flattens the paper. "I thought you might be the sort."',
    choices: [
      { label: 'Build it', hint: 'Crews serve 5% more, for good', price: size(900), run: (s) => { lean(s, 'builder'); spend(s, "Morty's drawings, built", size(900)(s), 'Fewer steps, more lunches. That is most of what engineers do.'); remember(s, 'plans'); return 'Everything is one step away. Marge walks round it twice. "He\'d have put a radio there," she says. You put a radio there.'; } },
      { label: 'Frame it', hint: 'Reputation up 6', run: (s) => { rep(s, 6); return 'It hangs over the till. People ask about it, and you tell them.'; } },
    ] },
  { id: 'door-permit', door: ['builder', 2], who: 'bloom', followUp: true, title: 'Permission', when: () => true, text: '"You keep *building* things. So the council made you this." It is a permit. It is already signed. Bloom has left the part that says "for what" empty.',
    choices: [
      { label: 'A tram stop, right outside', hint: '10% more people for 2 years', price: size(1200), run: (s) => { lean(s, 'builder'); spend(s, 'A tram stop', size(1200)(s), 'You paid for something everybody uses, and it brings them to your door.'); spell(s, 'The tram stops here', true, 24, { passers: 1.1 }); return 'The driver rings the bell for you. He rings it for everyone, but you like to think so.'; } },
      { label: 'Two hundred trees', hint: 'Reputation up 11', price: size(700), run: (s) => { lean(s, 'champion'); spend(s, 'Two hundred trees', size(700)(s), 'They pay you back in shade, in about thirty years.'); rep(s, 11); return 'They are the size of umbrellas. In thirty years somebody will thank a stranger.'; } },
      { label: 'Hand it back', hint: 'You have enough to do', run: () => 'He files it under "Later", which is a real drawer.' },
    ] },
  { id: 'door-tower', door: ['builder', 3], needs: 'land', who: 'delphine', followUp: true, title: 'What will you leave behind?', when: () => true, text: '"There is one plot left in the middle of the city. Nobody else is *allowed* to ask." Delphine unrolls two drawings, and puts a paperweight on neither of them.',
    choices: [
      { label: 'A tower, with my name on it', hint: 'Land earns 35% more, your bills are 25% higher. For good', price: size(5000), run: (s) => { buyHolding(s, 'tower', 'A tower with your name on it', size(5000)(s), 'It is yours, it is tall, and it has to be cleaned.'); remember(s, 'tower'); return 'You can see it from the cart. You can see it from everywhere. That was the idea.'; } },
      { label: "A library, with nobody's", hint: 'Reputation settles 7 higher, for good', price: size(3000), run: (s) => { lean(s, 'champion'); spend(s, 'A library', size(3000)(s), 'It earns nothing. It is always full.'); remember(s, 'library'); return 'People ask who paid for it. The woman at the desk has been told to say "somebody".'; } },
      { label: 'Leave it as grass', hint: 'The sheep approve', run: (s) => { rep(s, 4); return 'Delphine rolls the drawings up again. "How strange," she says. She sounds as if she means it kindly.'; } },
    ] },
  { id: 'door-horse', door: ['gambler', 1], who: 'rudy', followUp: true, title: 'A horse called Overdraft', when: () => true, text: '"I know a guy who knows a *horse*. She only wins in the rain." Rudy points up. It is raining. "This is the part where you say you trust me."',
    choices: [
      { label: 'Put it on the horse', hint: 'Not quite half the time, you get three times as much', price: size(700), run: (s) => { lean(s, 'gambler'); const bet = size(700)(s); spend(s, 'Overdraft, to win', bet, 'On average this loses money. That is why they let you do it.'); if (chance(s, 0.42)) { earn(s, 'Overdraft wins', bet * 3, 'It was still a bad bet. It only turned out well.'); return 'She wins by a nose. Rudy cries into somebody\'s hat.'; } return 'The rain stops at the second turn. So does she.'; } },
      { label: 'Buy the horse a carrot', hint: 'Go home rich in carrots', run: (s) => { rep(s, 3); return 'She eats it out of your hand. Rudy says that\'s how it starts.'; } },
    ] },
  { id: 'door-show', door: ['gambler', 2], who: 'zane', followUp: true, title: 'Backstage', when: () => true, text: '"One night. A show. Fire, a choir, *maybe* a tiger. Nobody else would even pick up the phone. That\'s why I love you."',
    choices: [
      { label: 'Pay for the tiger', hint: 'Half the time it is a legend for a year', price: size(1300), run: (s) => { lean(s, 'gambler'); spend(s, 'One night, one tiger', size(1300)(s), 'High risk, high return. The return is not promised. It is in the name.'); if (chance(s, 0.55)) { spell(s, 'They still talk about the tiger', true, 12, { passers: 1.14 }); return 'The tiger bows. *The tiger bows.* You could open a stand on the moon, and there would be a line.'; } spell(s, 'They still talk about the tiger', false, 4, { passers: 0.92 }); return 'It turns out that "maybe a tiger" was about right. It was a dog, and it was shy.'; } },
      { label: 'Only the choir', hint: 'Reputation up 7', price: size(400), run: (s) => { spend(s, 'A choir', size(400)(s), 'Smaller, safer, in tune.'); rep(s, 7); return 'They sing the menu. The bass has a solo, about onions.'; } },
      { label: 'Hang up', hint: 'Sleep well', run: () => 'He calls back four times. The last one is mostly tiger.' },
    ] },
  { id: 'door-coin', door: ['gambler', 3], who: 'sterling', followUp: true, title: 'One coin', when: () => true, text: '"They say you can\'t *help* yourself." Sterling puts a silver coin on the table. "Heads, half rent for a year. Tails, half as much again. My father ruined four families with this coin."',
    choices: [
      { label: 'Heads', hint: 'A year of half rent, or a year of one and a half', run: (s) => { lean(s, 'gambler'); if (chance(s, 0.5)) { spell(s, 'Heads', true, 12, { rent: 0.5 }); return 'It lands, and spins, and takes its time. Heads. Sterling looks at the coin as if it had spoken.'; } spell(s, 'Tails', false, 12, { rent: 1.5 }); return 'Tails. "It usually is," he says. He lets you keep the coin. You check it later. There are two sides. You check it again.'; } },
      { label: 'Put the coin in your pocket', hint: 'And leave', run: (s) => { lean(s, 'champion'); rep(s, 6); surpriseBill(s, 'One silver coin', 40, 'He sent an invoice.'); return 'You are in the street before he laughs. It is the first time he has lost it.'; } },
    ] },
];
export const STORY: GameEvent[] = [...CROSSROADS, ...LATER_ON, ...FORKS, ...ECHOES, ...DOORS];
