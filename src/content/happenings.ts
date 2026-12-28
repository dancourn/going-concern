import type { Mods, SiteId, State } from '../sim/types';
import { allShops, earn, spend, surpriseBill } from '../sim/books';
import { clamp } from '../sim/market';
import { hasLove } from '../sim/tastes';
import { chance } from '../sim/rng';
import { remember } from '../sim/wire';
import { DISHES } from './dishes';
import { isOpen } from './levels';
import { SITES } from './sites';
import type { GameEvent } from './events';

/** Money that keeps its meaning as you grow: this much for a cart, and more for an empire. */
export const size = (n: number) => (s: State): number => { const x = n * Math.max(1, allShops(s).reduce((a, k) => a + (k.last?.sales ?? 0), 0) / 6000), step = x < 1000 ? 50 : x < 20000 ? 500 : 5000; return Math.max(50, Math.round(x / step) * step); };
export const spell = (s: State, label: string, good: boolean, left: number, mods: Partial<Mods>, site: SiteId | null = null): void => { s.spells = [...s.spells.filter((x) => x.label !== label), { label, good, left, site, mods }]; };
const rep = (s: State, n: number): void => { for (const x of s.shops) x.reputation = clamp(x.reputation + n, 0, 100); };
const busiest = (s: State) => [...s.shops].sort((a, b) => (b.last?.sold ?? 0) - (a.last?.sold ?? 0))[0]!;
const staffed = (s: State): boolean => s.shops.some((x) => x.staff > 1);
const year = 14;

/** Things that happen to a business, in any city and more than once. Each one changes the months that follow, and says for how long. */
export const HAPPENINGS: GameEvent[] = [
  { id: 'h-film', who: 'kiki', look: 'phone', again: year, title: 'They want to film here', when: (s) => s.month > 6, text: '"Okay so a *streaming show* wants your stand. It is about a chef who is sad. They will close the street for a week, or you can be in the background, being sad."',
    choices: [
      { label: 'Close for the shoot', hint: 'Cash now. 20% fewer people for 2 months', run: (s) => { const pay = size(2200)(s); earn(s, 'Location fee', pay, 'Rent, for once going the other way.'); spell(s, 'Film crew in the way', false, 2, { passers: 0.8 }); return 'They repaint your wall to look more like a wall. The check clears. The crowd eats somewhere else for a while.'; } },
      { label: 'Stay open, in the background', hint: '15% more people for 4 months, if the show is any good', run: (s) => { if (chance(s, 0.65)) { spell(s, 'As seen on TV', true, 4, { passers: 1.15 }); return 'You are on screen for nine seconds, looking devastated. People travel to see where it happened.'; } spell(s, 'That awful show', false, 2, { passers: 0.95 }); return 'The show is about a sad chef and it makes everyone sad. People associate you with this.'; } },
    ] },
  { id: 'h-heat', who: 'dev', look: 'note', again: year, title: 'The crew has a list', when: staffed, text: '"So we made a list. It\'s one thing. It\'s money." He turns the page. "There\'s a second page. It says *please*."',
    choices: [
      { label: 'Give them a raise', hint: 'Wages 8% up for a year. Crews serve 12% more', run: (s) => { s.traits.champion += 1; spell(s, 'A crew that likes you', true, 12, { wages: 1.08, speed: 1.12 }); return 'Someone starts whistling on shift. By Thursday it is a harmony.'; } },
      { label: 'Give them a pizza party', hint: 'Cheap. It might not work', price: size(120), run: (s) => { spend(s, 'Pizza party', size(120)(s), 'Morale, sliced.'); if (chance(s, 0.4)) { spell(s, 'Full of pizza', true, 3, { speed: 1.06 }); return 'Against all evidence, it works. It was very good pizza.'; } spell(s, 'Everyone is working to rule', false, 4, { speed: 0.88 }); return '"We are a hot dog stand," says Dev, looking at the pizza. Everything takes slightly longer after that.'; } },
      { label: 'Say no', hint: 'Crews serve 15% less for 4 months', run: (s) => { s.traits.shark += 1; spell(s, 'Everyone is working to rule', false, 4, { speed: 0.85 }); return 'Nobody shouts. They simply begin washing their hands for the full recommended time.'; } },
    ] },
  { id: 'h-critic', who: 'delphine', look: 'letter', again: year, title: 'A table for one, under a false name', when: (s) => s.month > 8, text: 'She has ordered one of everything and written nothing down. You recognize her from television. She knows that you know. *She is waiting to see what you do.*',
    choices: [
      { label: 'Treat her like everyone else', hint: 'Depends on how good you really are', run: (s) => { const good = busiest(s).reputation > 62; rep(s, good ? 9 : -5); spell(s, good ? 'A glowing review' : 'A chilly review', good, 4, { worth: good ? 0.7 : -0.4 }); return good ? '"Unpretentious," she writes, "in a way that cannot be faked. I tried to catch them faking it."' : '"I was served," she writes, "and that is the kindest word I have."'; } },
      { label: 'Send out something special', hint: 'Better odds, and it costs you', price: size(400), run: (s) => { spend(s, 'Something special', size(400)(s), 'Truffle, for one person, once.'); if (chance(s, 0.75)) { spell(s, 'A glowing review', true, 4, { worth: 0.6 }); return 'She eats it slowly. "*Desperate*," she writes, "but delicious."'; } rep(s, -4); return 'She pushes it away. "I asked for the hot dog," she says, and everybody in line hears it.'; } },
    ] },
  { id: 'h-bulk', who: 'sal', look: 'note', again: 11, title: 'Sal has a warehouse problem', when: (s) => s.month > 5, text: '"I bought too many. Don\'t ask how many. If I stack them any higher they become a *building*. Take half a year\'s worth off me, cheap."',
    choices: [
      { label: 'Take the lot', hint: 'Food costs 20% less for 6 months', price: size(900), run: (s) => { s.traits.gambler += 1; spend(s, 'Half a year of sausages', size(900)(s), 'Paid now, eaten later. Buying ahead is a bet that you will still need it.'); spell(s, 'A mountain of cheap stock', true, 6, { cost: 0.8 }); return 'Three trucks arrive. You have a cousin with a garage. Now you have a garage that hums.'; } },
      { label: 'Take a little', hint: 'Food costs 8% less for 3 months', price: size(250), run: (s) => { spend(s, 'A few extra crates', size(250)(s), 'A small bet.'); spell(s, 'A few cheap crates', true, 3, { cost: 0.92 }); return 'He is grateful, and slightly less surrounded.'; } },
      { label: 'Pass', hint: 'Nothing changes', run: () => '"No, no, smart," says Sal, gently patting a wall of sausages.' },
    ] },
  { id: 'h-roadworks', who: 'gil', look: 'letter', again: 13, title: 'They are digging up your street', when: (s) => s.month > 7, text: '"The council is looking for a pipe. They know there *was* a pipe. It will take four months, or two if somebody were to buy them a second shovel."',
    choices: [
      { label: 'Buy the second shovel', hint: '18% fewer people at your busiest stand, for 2 months', price: size(600), run: (s) => { spend(s, 'A second shovel', size(600)(s), 'It is a very good shovel.'); spell(s, 'Roadworks', false, 2, { passers: 0.82 }, busiest(s).site); return 'Two people dig now. Three supervise. It is still faster.'; } },
      { label: 'Wait it out', hint: '18% fewer people there, for 4 months', run: (s) => { spell(s, 'Roadworks', false, 4, { passers: 0.82 }, busiest(s).site); return 'They find a pipe. It is not the pipe.'; } },
      { label: 'Feed the diggers for free', hint: 'They tell everyone. Or they never leave', run: (s) => { if (chance(s, 0.55)) { s.traits.champion += 1; spell(s, 'Friends in high vests', true, 4, { passers: 1.08 }); return 'They move the whole hole so it isn\'t in the way of your line. There is now a bench.'; } spell(s, 'Roadworks', false, 5, { passers: 0.84 }, busiest(s).site); return 'The food is so good that the pipe is never found. Nobody is looking very hard.'; } },
    ] },
  { id: 'h-copy', who: 'chip', look: 'phone', again: 16, title: 'Somebody has stolen your look', when: (s) => s.month > 12, text: '"It\'s an *homage*." Chip has put a striped awning on a coffee chain. Your awning. Your stripes. "You should be flattered. My lawyers say I should say that you should be flattered."',
    choices: [
      { label: 'Sue him', hint: 'Half the time you win six times the cost', price: size(700), run: (s) => { s.traits.shark += 1; const cost = size(700)(s); spend(s, 'Lawyers', cost, 'Paid by the hour. They speak slowly.'); if (chance(s, 0.5)) { earn(s, 'The awning settlement', cost * 6, 'He paid to make it stop.'); return 'The judge asks to see both awnings. The judge has seen your awning. The judge *eats* at your awning.'; } return 'The judge rules that nobody can own a stripe. Your lawyer agrees, warmly, and sends an invoice.'; } },
      { label: 'Make fun of him in public', hint: '12% more people for 3 months', run: (s) => { spell(s, 'The awning joke', true, 3, { passers: 1.12 }); return 'You hang a sign: *THE ONE HE COPIED.* It is photographed more than the food.'; } },
      { label: 'Change yours', hint: 'New stripes. People pay $0.35 more for 6 months', price: size(500), run: (s) => { s.traits.builder += 1; spend(s, 'New awning', size(500)(s), 'Four stripes instead of three.'); spell(s, 'A handsome new awning', true, 6, { worth: 0.35 }); return 'The new one is better. He has already ordered two hundred of the old one.'; } },
    ] },
  { id: 'h-race', who: 'rudy', look: 'note', again: year, title: 'Rudy knows a horse', when: (s) => s.month > 4, text: '"Listen. *Listen.* The horse is called Quarterly Results. It can\'t lose. It\'s in the name. I only need a little bit of money, and I only need it now."',
    choices: [
      { label: 'Give him the money', hint: 'One in four. It pays five to one', price: size(400), run: (s) => { s.traits.gambler += 2; const cost = size(400)(s); spend(s, "Rudy's horse", cost, 'A bet that pays five to one, one time in four. Do it often enough and you will know exactly what that costs.'); if (chance(s, 0.25)) { earn(s, 'Quarterly Results, by a nose', cost * 5, 'Luck. It looks just like skill from the front.'); return 'It wins. Rudy cries. The horse, too, seems surprised.'; } return 'Quarterly Results came in below expectations.'; } },
      { label: 'Give him a job instead', hint: 'Crews serve 5% more for 5 months. Probably', run: (s) => { s.traits.champion += 1; const good = chance(s, 0.6); spell(s, good ? 'Rudy, employed' : 'Rudy, "helping"', good, 5, { speed: good ? 1.05 : 0.95 }); return good ? 'He is on time every day. Nobody in the family believes you.' : 'He reorganizes the kitchen by color.'; } },
      { label: 'Tell him no', hint: 'Nothing changes', run: () => 'He nods, wounded, and goes to ask somebody else\'s cousin.' },
    ] },
  { id: 'h-inspector', who: 'bloom', look: 'clipboard', again: 15, title: 'A surprise inspection', when: (s) => s.month > 6, text: 'Inspector Bloom runs one white glove along the counter, looks at the glove, looks at you, and writes for a *very* long time.',
    choices: [
      { label: 'Close for a deep clean', hint: '8% fewer people for 2 months. Reputation up 8', run: (s) => { rep(s, 8); spell(s, 'Smells of bleach', false, 2, { passers: 0.92 }); return 'You find a coin from 1974 and a spatula nobody recognizes. The glove comes back white.'; } },
      { label: 'Argue every point', hint: 'Half the time there is a fine', run: (s) => { if (chance(s, 0.5)) { surpriseBill(s, 'Hygiene fine', size(900)(s), 'It had a photograph attached.'); rep(s, -5); return '"And *that*," says the inspector, pointing at the thing you had hoped was a raisin.'; } rep(s, 3); return 'You win on a technicality. The technicality is that the raisin was a raisin.'; } },
      { label: 'Offer lunch', hint: 'Some people would call it a bribe', price: size(150), run: (s) => { s.traits.shark += 1; spend(s, 'Lunch for the inspector', size(150)(s), 'Hospitality.'); if (chance(s, 0.6)) return 'The inspector eats it standing up, in total silence, and draws a small star on the form.'; rep(s, -7); return '"This goes on the form as well," says the inspector, chewing.'; } },
    ] },
  { id: 'h-choir', who: 'edna', look: 'note', again: 13, title: 'Edna has started a petition', when: (s) => s.month > 9, text: '"Four hundred signatures. We want the *old prices*. I also signed for my late husband, he felt very strongly about onions."',
    choices: [
      { label: 'Give regulars a discount', hint: 'People pay $0.35 less for 6 months. Reputation up 10', run: (s) => { s.traits.champion += 1; rep(s, 10); spell(s, "Edna's discount", true, 6, { worth: -0.35, passers: 1.1 }); return 'She frames the letter. She tells everyone. She tells *everyone*.'; } },
      { label: 'Hold firm', hint: 'Fewer people for 3 months', run: (s) => { rep(s, -3); spell(s, "Edna's boycott", false, 3, { passers: 0.93 }); return 'She stands across the street with a folding chair and a very small sign.'; } },
      { label: 'Name something after her', hint: '6% more people for 8 months', price: size(200), run: (s) => { spend(s, 'New menu boards', size(200)(s), 'THE EDNA, in gold.'); spell(s, 'The Edna', true, 8, { passers: 1.06 }); return 'It is exactly the same, with extra onions. She orders it every day and corrects how you make it.'; } },
    ] },
  { id: 'h-blackout', who: 'priya', look: 'clipboard', again: 17, title: 'The power is about to go', when: (s) => s.month > 10, text: '"I have looked at the grid. I would describe it as *a rumor*. We will lose power this month. I made three plans. I have ranked them."',
    choices: [
      { label: 'Rent a generator', hint: 'You are the only light on the street', price: size(700), run: (s) => { spend(s, 'Generator', size(700)(s), 'Insurance that hums.'); spell(s, 'The only light on the street', true, 2, { passers: 1.3 }); return 'The whole neighborhood goes dark, except you. They come like moths, but hungry.'; } },
      { label: 'Go cold: salads and candles', hint: 'Crews serve 12% less. People pay $0.50 more. 2 months', run: (s) => { spell(s, 'Dinner by candlelight', true, 2, { speed: 0.88, worth: 0.5 }); return 'You call it a concept. Two people get engaged.'; } },
      { label: 'Hope', hint: 'It was ranked third', run: (s) => { if (chance(s, 0.35)) return 'The lights stay on. Priya updates the chart and does not look at you.'; surpriseBill(s, 'Everything in the freezer', size(1100)(s), 'It was all fine at the time.'); return 'They go out at noon on Saturday. By Sunday the freezer has opinions.'; } },
    ] },
  { id: 'h-app', who: 'zane', look: 'phone', again: 15, title: 'Zane has disrupted lunch', when: (s) => s.month > 9, text: '"It\'s an *app*. People tap, a guy on a scooter comes. We take thirty percent, but like, of *more*. It\'s giving scale."',
    choices: [
      { label: 'Join the app', hint: '30% more people, who pay $0.70 less. 6 months', run: (s) => { spell(s, 'On the lunch app', true, 6, { passers: 1.3, worth: -0.7 }); return 'Orders arrive from people who live upstairs.'; } },
      { label: 'Buy your own scooters', hint: '10% more people for 10 months', price: size(1200), run: (s) => { s.traits.builder += 1; spend(s, 'Six scooters', size(1200)(s), 'You own the last mile. It has potholes.'); spell(s, 'Your own scooters', true, 10, { passers: 1.1 }); return 'They have little flags. Children wave at them. No child has ever waved at an app.'; } },
      { label: 'Stay offline', hint: 'Nothing changes', run: () => '"That\'s so *brave*," says Zane, already on another call.' },
    ] },
  { id: 'h-lottery', who: 'marge', look: 'letter', again: 20, title: 'An envelope behind the filing cabinet', when: (s) => s.month > 11, text: '"It has Morty\'s writing on it. It says *Rainy day.* I\'ve known about it for years. I wanted to see if you\'d ever move the cabinet."',
    choices: [
      { label: 'Bank it', hint: 'Cash now', run: (s) => { earn(s, "Morty's rainy day", size(1500)(s), 'He saved something after all.'); return 'It is all in small notes, and it smells of mustard. Marge counts it twice, for old times\' sake.'; } },
      { label: 'Spend it on the crew', hint: 'Crews serve 8% more for 9 months', run: (s) => { s.traits.champion += 2; spell(s, "Morty's rainy day", true, 9, { speed: 1.08 }); return 'You read them the envelope. Nobody says anything. Everyone stays late.'; } },
      { label: 'Spend it on a big sign', hint: '7% more people for 9 months', run: (s) => { s.traits.builder += 1; spell(s, 'A very big sign', true, 9, { passers: 1.07 }); return 'It says *MORTY WOULD HAVE LIKED THIS.* Nobody knows if that is true.'; } },
    ] },
  { id: 'h-strike', who: 'toni', look: 'placard', again: 18, title: 'The delivery drivers walk out', when: (s) => s.month > 13, text: '"We want eight more minutes for lunch! It\'s *ironic* and we KNOW it\'s ironic!" Toni has organized the drivers. Nothing is being delivered.',
    choices: [
      { label: 'Join the picket line', hint: 'Food costs 12% more for 3 months. Reputation up 9', run: (s) => { s.traits.champion += 2; rep(s, 9); spell(s, 'Drivers on strike', false, 3, { cost: 1.12 }); return 'You bring food. You hold a sign. It is spelled correctly, which Toni notices.'; } },
      { label: 'Hire other drivers', hint: 'It works. People will talk', price: size(500), run: (s) => { s.traits.shark += 2; spend(s, 'Other drivers', size(500)(s), 'They asked for cash and no photographs.'); rep(s, -8); return 'The deliveries arrive. Your name is on several signs now, and one of them is *very* good.'; } },
      { label: 'Sell what you have', hint: 'Food costs 25% more for 2 months', run: (s) => { spell(s, 'Drivers on strike', false, 2, { cost: 1.25 }); return 'By the second week you are buying buns from a man in a parking lot.'; } },
    ] },
  { id: 'h-tourists', who: 'coco', look: 'phone', again: 12, title: 'Four buses, one tiny flag', when: (s) => s.month > 8, text: '"There are *two hundred* of them and they all want lunch at the same time. The guide says they\'ll come every week, if you can be quick."',
    choices: [
      { label: 'Say yes to all of it', hint: '20% more people for 5 months. Reputation down 5', run: (s) => { rep(s, -5); spell(s, 'The tour buses', true, 5, { passers: 1.2 }); return 'They photograph the food, the stand, the napkins, and you, chewing.'; } },
      { label: 'Charge them the tourist price', hint: 'People pay $0.55 more for 3 months', run: (s) => { s.traits.shark += 1; spell(s, 'Tourist prices', true, 3, { worth: 0.55 }); return 'You hang up a second menu. It is the same menu, in a bigger font.'; } },
      { label: 'Keep it for the locals', hint: 'Reputation up 6', run: (s) => { s.traits.champion += 1; rep(s, 6); return 'The buses go to the place next door. The regulars say nothing, and tip.'; } },
    ] },
  { id: 'h-spy', who: 'brenda', look: 'note', again: 18, title: 'Brenda found something in a bin', when: (s) => s.month > 14, text: '"It\'s a *price list*. Theirs. Next month\'s. I am not going to tell you how deep the bin was."',
    choices: [
      { label: 'Use it', hint: 'People pay $0.60 more for 3 months', run: (s) => { s.traits.shark += 1; spell(s, "You've seen their prices", true, 3, { worth: 0.6 }); return 'For three months you are always exactly ten cents cleverer than everybody else.'; } },
      { label: 'Give it back', hint: 'Reputation up 7', run: (s) => { s.traits.champion += 1; rep(s, 7); return 'You post it to them. They are so confused that they send flowers.'; } },
      { label: 'Sell it to the paper', hint: 'Cash now', run: (s) => { s.traits.gambler += 1; earn(s, 'An anonymous source', size(1300)(s), 'You are the anonymous source.'); return 'THE GRIND HAS SEEN DOCUMENTS, says the front page. It has seen *one* document.'; } },
    ] },
  { id: 'h-school', who: 'gus', look: 'letter', again: 16, title: 'The school needs a cook', when: (s) => s.month > 10, text: '"Three hundred kids. They pay almost nothing. But listen, *listen*: every one of them grows up, and every one of them has a mother."',
    choices: [
      { label: 'Cook for the school', hint: 'Crews serve 8% less for 6 months. Then 10% more people for a year', run: (s) => { s.traits.champion += 2; spell(s, 'Cooking for the school', false, 6, { speed: 0.92 }); spell(s, 'Three hundred mothers', true, 18, { passers: 1.1 }); return 'The first day they throw it. By Friday they are asking for the recipe.'; } },
      { label: 'Send money instead', hint: 'Reputation up 8', price: size(600), run: (s) => { s.traits.champion += 1; spend(s, 'New school kitchen', size(600)(s), 'There is a small plaque.'); rep(s, 8); return 'The plaque has your name on it. A child has already added a mustache.'; } },
      { label: 'You have a business to run', hint: 'Nothing changes', run: () => '"Sure, sure," says Gus, in a tone that will be with you for some time.' },
    ] },
  { id: 'h-odd-crate', who: 'skip', look: 'note', again: 15, title: 'Something fell off a boat', when: (s) => s.month > 9, text: '"So it\'s like, a crate? Of *grills*? And nobody\'s looking for it? Very much? And I\'m not saying anything, I\'m just standing next to it."',
    choices: [
      { label: 'Buy the grills', hint: 'Crews serve 15% more for 8 months. Or the police come', price: size(500), run: (s) => { s.traits.gambler += 1; spend(s, 'A crate', size(500)(s), 'No receipt.'); if (chance(s, 0.7)) { spell(s, 'Very good grills', true, 8, { speed: 1.15 }); return 'They are magnificent. The manual is in a language nobody can identify.'; } surpriseBill(s, 'A misunderstanding', size(900)(s), 'You explained it to a detective.'); rep(s, -5); return 'Somebody *was* looking for it. Very much.'; } },
      { label: 'Return it', hint: 'There might be a reward', run: (s) => { s.traits.champion += 1; if (chance(s, 0.5)) { earn(s, 'A finder\'s reward', size(500)(s), 'Honesty, paid once.'); return 'A captain with tears in his eyes gives you an envelope and a small brass anchor.'; } rep(s, 4); return 'No reward. But the port talks about it, and the port eats lunch.'; } },
    ] },
  { id: 'h-swan', who: 'nell', look: 'clipboard', again: 19, title: 'Storm warning', when: (s) => s.month > 12, text: '"My knee says Thursday. The radio says it\'ll pass. My knee has been right *every time since 1981.*"',
    choices: [
      { label: 'Board everything up', hint: '10% fewer people for 1 month, and nothing breaks', run: (s) => { spell(s, 'Boarded up', false, 1, { passers: 0.9 }); return 'It comes on Thursday. It takes the roof off the place that listened to the radio.'; } },
      { label: 'Trust the radio', hint: 'Usually fine. Expensive when it isn\'t', run: (s) => { s.traits.gambler += 1; if (chance(s, 0.6)) { spell(s, 'The only place open', true, 1, { passers: 1.2 }); return 'A light drizzle. Everyone else is boarded up. You sell out by noon. Nell looks at her knee as if it has betrayed her.'; } surpriseBill(s, 'Storm damage', size(1400)(s), 'It arrived on Thursday.'); return 'On Thursday the awning leaves town.'; } },
    ] },
  { id: 'h-dish', who: 'gus', look: 'phone', needs: 'menu', again: 10, title: 'Everybody is asking for it', when: (s) => s.shops.some((x) => hasLove(s, x.site)), text: '"I stood in the line for an hour. Just listening. You learn a lot when people think you\'re *only hungry*."',
    choices: [
      { label: 'Ask what they want', hint: 'Tells you a dish that one of your neighborhoods loves', run: (s) => { const site = s.shops.find((x) => hasLove(s, x.site))!.site, dish = hasLove(s, site)!; s.known[site].push(dish); return `"At ${SITES[site].name}? *${DISHES[dish].name}.* They would sell their shoes for it."`; } },
      { label: 'Ask what they\'d pay', hint: 'People pay $0.40 more for 3 months', run: (s) => { spell(s, 'You know what they\'d pay', true, 3, { worth: 0.4 }); return '"More," says Gus. "They would pay more. They just don\'t want to be *asked*."'; } },
    ] },
  { id: 'h-tower', who: 'lorraine', look: 'letter', again: 18, title: 'Lorraine is "restructuring"', when: (s) => s.shops.length > 1, text: '"I need money by Friday, for reasons that are *none of your business*. Pay me a year of goodwill now, and I\'ll forget to raise anything."',
    choices: [
      { label: 'Pay up front', hint: 'Rents 25% lower for a year', price: size(1500), run: (s) => { s.traits.builder += 1; spend(s, 'A year of goodwill', size(1500)(s), 'Paying early is a loan with better manners.'); spell(s, 'Paid up front', true, 12, { rent: 0.75 }); return 'She signs it on the hood of a car that is, you notice, being towed.'; } },
      { label: 'Decline politely', hint: 'Rents 8% higher for 6 months', run: (s) => { spell(s, 'Lorraine is annoyed', false, 6, { rent: 1.08 }); return '"I\'ll remember this," she says, and does.'; } },
    ] },
  { id: 'h-influence', who: 'kiki', look: 'phone', again: 14, title: 'Your food is a dance now', when: (s) => s.month > 7, text: '"So there\'s this *challenge*? You eat it without using your hands? Nine million views. One man is in hospital but he said it was *worth it*."',
    choices: [
      { label: 'Lean into it', hint: '28% more people for 2 months. Then it is over', run: (s) => { s.traits.gambler += 1; spell(s, 'The no-hands challenge', true, 2, { passers: 1.28 }); return 'The line goes around the block. None of them are using their hands. You have run out of napkins forever.'; } },
      { label: 'Sell a bib', hint: 'Cash now, and no strings', run: (s) => { s.traits.shark += 1; earn(s, 'Official bibs', size(1000)(s), 'They cost forty cents and say CHAMPION.'); return 'You sell the solution to a problem that did not exist on Tuesday.'; } },
      { label: 'Put up a warning', hint: 'Reputation up 5', run: (s) => { rep(s, 5); return 'PLEASE USE YOUR HANDS. It becomes a t-shirt. You do not get paid for the t-shirt.'; } },
    ] },
  { id: 'h-insure', who: 'gil', look: 'letter', again: 16, title: 'Gil has done the math', when: (s) => s.month > 15, text: '"Statistically, something falls on you this year. I can\'t say what. I *can* say that it\'s heavy."',
    choices: [
      { label: 'Fix everything he found', hint: 'Crews serve 6% more for a year', price: size(800), run: (s) => { s.traits.builder += 1; spend(s, 'Repairs', size(800)(s), 'A shelf, a step, a wire, a second shelf.'); spell(s, 'Nothing falls on anyone', true, 12, { speed: 1.06 }); return 'Everything is bolted to something. Work goes faster when you aren\'t looking up.'; } },
      { label: 'Ignore him', hint: 'Two times in three, nothing happens', run: (s) => { if (chance(s, 0.66)) return 'Nothing falls. Gil seems, if anything, disappointed.'; surpriseBill(s, 'The shelf', size(1600)(s), 'It was heavy.'); return 'It was the shelf. It was *full*.'; } },
    ] },
  { id: 'h-award', who: 'penelope', look: 'letter', again: 20, title: 'You have been nominated', when: (s) => isOpen(s, 'bank'), text: '"Small Business of the Year. The bank sponsors it. You would be amazed how often the winner has *an account with us*."',
    choices: [
      { label: 'Go, in your best shoes', hint: 'Win and people pay $0.50 more for 6 months', price: size(300), run: (s) => { spend(s, 'Table for ten', size(300)(s), 'The chicken was dry.'); if (chance(s, 0.55)) { s.credit = clamp(s.credit + 8, 0, 100); spell(s, 'Business of the Year', true, 6, { worth: 0.5 }); remember(s, 'award'); return 'You win. You thank Marge, Morty, and by accident a man called Colin. The bank likes you more now.'; } return 'You lose to a shop that sells candles for dogs. The speech is very moving.'; } },
      { label: 'Send Marge', hint: 'Your credit score goes up 6', run: (s) => { s.credit = clamp(s.credit + 6, 0, 100); return 'She comes home at four in the morning with two loan officers and the centerpiece.'; } },
    ] },
];
