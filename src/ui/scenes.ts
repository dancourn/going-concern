import { CAST } from '../content/cast';
import { debt } from '../sim/books';
import { INVESTORS } from '../sim/partners';
import { billSoFar } from '../sim/scenes/tax';
import { CHIPS, HANDS, MOGULS, betSize, oddsNeeded, stakes, strength, winnings } from '../sim/scenes/poker';
import { QUESTIONS, implied } from '../sim/scenes/pitch';
import { BLOCKS, wayBy } from '../sim/scenes/repo';
import type { Mood } from '../render/figures';
import type { Card, Mogul, PitchScene, PokerScene, RepoScene, Scene, State, TaxScene, Trait } from '../sim/types';
import { money, rich, signed, tone } from './format';
import { ICON } from './icons';
import { pic } from './pictures';
import { bubble, plate, row } from './views';

const first = (who: keyof typeof CAST): string => CAST[who].name.split(' ')[0]!;
const button = (act: string, text: string, note = '', cls = '', off = false): string => `<button class="go ${cls}" data-do="${act}" ${off ? 'disabled' : ''}>${text}${note ? `<small>${note}</small>` : ''}</button>`;
const figures = (...xs: [string, string, string?][]): string => `<div class="stats n${xs.length}">${xs.map(([label, value, cls]) => `<div><small>${label}</small><span class="num ${cls ?? ''}">${value}</span></div>`).join('')}</div>`;

/** What each of them looks like with good cards, and with bad ones. Chip is the one who laughs when he's lying. */
const TELLS: Record<Mogul, [strong: Mood, weak: Mood]> = { chip: ['cross', 'happy'], lorraine: ['happy', 'worried'], delphine: ['calm', 'worried'], zane: ['happy', 'worried'] };
/** What the person across from you thinks of how it's going. */
export function moodOf(x: Scene): Mood {
  switch (x.kind) {
    case 'tax': return !x.result ? 'calm' : x.result.fine > 0 ? 'cross' : 'happy';
    case 'poker': {
      if (x.step === 'over') return winnings(x) > 0 ? 'cross' : 'happy';
      if (x.step === 'shown') return x.won === 'you' ? 'cross' : x.won === 'them' ? 'happy' : 'calm';
      const them = MOGULS[x.who]; return x.tell === them.strong ? TELLS[x.who][0] : x.tell === them.weak ? TELLS[x.who][1] : 'calm';
    }
    case 'pitch': return x.deal ? 'happy' : x.caught ? 'cross' : 'calm';
    case 'contract': return x.result === 'signed' ? 'happy' : x.result ? 'cross' : 'calm';
    case 'repo': case 'idea': case 'rush': return 'calm';
  }
}

/** Every scene opens with who this is and why you've come. The table comes out once you say so. */
const because = (title: string, text: string): string => `<p class="because"><b>${title}</b>${rich(text)}</p>`;

// ---- tax season ----
export function taxView(s: State, t: TaxScene, ready: boolean): string {
  const who = plate(CAST.quill.name, CAST.quill.role), i = t.claims.length, r = t.pile[i];
  if (t.result) {
    const x = t.result;
    const line = x.fine > 0 ? `"About **${x.questioned[0]!.toLowerCase()}**." He says nothing else for some time. "I'm not angry. I'm *itemizing*."` : x.missed > 0 ? `"All correct. You also left out things you were entitled to. I'm not allowed to say which." He looks at the radio.` : '"This is correct." He takes his glasses off. "Forgive me. It\'s just that it\'s *never* correct."';
    return bubble(`${who}<h2>${x.fine > 0 ? 'He has questions' : 'Stamped and filed'}</h2><p class="speech">${rich(line)}</p>${figures(['Tax', money(x.bill)], ['Receipts saved you', money(x.saved), 'up'], x.fine > 0 ? ['Penalty', money(x.fine), 'down'] : ['Left unclaimed', money(x.missed)])}${x.plan > 0 ? `<p class="note">You were ${money(x.plan)} short, so it's now a payment plan at 8% a year. Setting aside a fifth of your profit avoids that.</p>` : ''}${button('leave', 'See him out')}`, x.fine > 0 ? 'fined' : 'filed');
  }
  if (!r) throw new Error('No receipt to show');
  if (i === 0 && !ready) return bubble(`${who}<h2>Tax time</h2><p class="speech">${rich('"Good afternoon. A fifth of your profit is ours. Show me what you spent on the *business*, and we tax less of it."')}</p>${because("Why he's here", s.memories['tax'] === undefined ? "You've started making real money, so the city wants its share. After today, he only comes in **April**." : "It's April. Everyone who made a profit since last April gets a visit from the city.")}${button('reply', 'Get the shoebox')}`, 'tax');
  return bubble(`${who}<p class="speech">${i === 0 ? 'Was this for the business, or was it for you?' : ['"Mm."', '"Interesting."', '"I see."', '"Do go on."', '"Take your time. I have all of it."'][i - 1]}</p>
<div class="shoebox"><div class="slip" data-key="slip${i}"><small>Receipt ${i + 1} of ${t.pile.length}</small><b>${r.what}</b><span class="num">${money(r.amount)}</span></div></div>
<div class="bill"><span>Your profit <b>${money(t.profit)}</b></span><span>Tax so far <b class="num" data-key="bill">${money(billSoFar(t))}</b></span></div>
<div class="three">${button('claim:0', 'Personal', 'Leave it out', 'alt')}${button('claim:0.5', 'Half', `Saves ${money(r.amount * 0.1)}`, 'alt')}${button('claim:1', 'Business', `Saves ${money(r.amount * 0.2)}`)}</div>`, 'tax');
}

// ---- poker night ----
const FACE = ['', '', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'], SUIT = ['♠', '♥', '♣', '♦'];
const card = (c: Card, k: string, i: number): string => `<div class="playcard ${c.suit % 2 ? 'red' : ''}" data-key="${k}${c.rank}-${c.suit}" style="--i:${i}"><b>${FACE[c.rank]}</b><i>${SUIT[c.suit]}</i></div>`;
const backs = (k: string): string => [0, 1].map((i) => `<div class="playcard back" data-key="${k}back${i}" style="--i:${i}"></div>`).join('');
const stack = (n: number): string => `<span class="stack">${Array.from({ length: Math.min(12, Math.ceil(n)) }, (_, i) => `<i style="--n:${i}"></i>`).join('')}</span>`;
const named = (cards: Card[]): string => { const [a, b] = [...cards].sort((x, y) => y.rank - x.rank) as [Card, Card]; return a.rank === b.rank ? `Pair of ${FACE[a.rank]}s` : `${FACE[a.rank]} high`; };
const chips = (n: number): string => `${n % 1 ? n.toFixed(1) : n} ${n === 1 ? 'chip' : 'chips'}`;

export function pokerView(s: State, p: PokerScene, ready: boolean): string {
  const them = MOGULS[p.who], who = plate(CAST[p.who].name, CAST[p.who].role), k = `h${p.hand}`;
  if (p.step === 'stake' && !ready) return bubble(`${who}<h2>The Thursday table</h2><p class="speech">${rich(them.hello)}</p>${because("Why you're here", `The people who run this city do their real business over cards, in the back room at the Roxy. **Beat ${first(p.who)} and you're owed a favor:** ${them.favour.charAt(0).toLowerCase()}${them.favour.slice(1)}`)}${button('reply', 'Sit down')}`, 'stake');
  if (p.step === 'stake') return bubble(`${who}<h2>How much will you play for?</h2><p class="note">A pair beats high cards. Watch their face: it's right most of the time.</p><div class="opts">${stakes(s).map((x) => row({ act: `stake:${x.chip}`, title: `${x.name}, ${money(x.chip * CHIPS)}`, note: `${CHIPS} chips at ${money(x.chip)} each`, off: x.chip * CHIPS > s.cash })).join('')}${row({ act: 'leave', title: 'Go home', note: 'The most reliable strategy in poker' })}</div>`, 'stake');
  if (p.step === 'over') {
    const net = winnings(p);
    return bubble(`${who}<h2>${net > 0 ? 'You read them well' : net === 0 ? 'Dead even' : 'An expensive evening'}</h2><p class="speech">${net > 0 ? `${first(p.who)} counts the chips twice, hoping for a different answer.` : net === 0 ? 'Five hands, no money, one mint.' : `${first(p.who)} is being *very* gracious about it, which is worse.`}</p><span class="num big ${tone(net)}" data-count="${net}" data-plus>${signed(net)}</span>${net > 0 ? because(`${first(p.who)} owes you a favor`, them.favour) : ''}${button('leave', net > 0 ? 'Leave while you can' : 'Go home')}`.replace('*very*', '<em>very</em>'), net > 0 ? 'raked' : 'busted');
  }
  const shown = p.step === 'shown', wins = Math.round(strength(p.yours) * 100), cost = betSize(p), extra = cost - p.call;
  const talk = shown ? `<p class="speech">${p.said} ${p.won === 'you' ? 'The pot is yours.' : ''}</p>` : `<p class="speech tell"><span>${ICON.eye}</span>${rich(p.tell)}</p>`;
  const fact = shown ? '' : `<p class="odds">You beat <b>${wins}%</b> of hands.${p.call > 0 ? ` To be worth it, a call has to win <b>${Math.round(oddsNeeded(p) * 100)}%</b> of the time.` : ' They haven\'t bet.'}</p>`;
  const act = shown ? button('deal', `Deal hand ${p.hand + 1}`) : `<div class="three">${p.call > 0 ? button('fold', 'Fold', 'Lose the ante', 'alt') : ''}${button('see', p.call > 0 ? 'Call' : 'Check', p.call > 0 ? chips(p.call) : 'Show the cards', 'alt')}${button('raise', p.call > 0 ? 'Raise' : 'Bet', extra >= 1 ? chips(cost) : 'All in already', '', extra < 1)}</div>`;
  const reveal = shown && !p.said.startsWith('They fold') && !p.said.startsWith('You fold');
  return bubble(`${who}<div class="seats"><div>${stack(p.them)}<b>${first(p.who)}</b><small>${chips(p.them)}</small></div><div class="pot"><small>Hand ${p.hand} of ${HANDS}</small><b class="num">${p.pot ? `${chips(p.pot)} in the pot` : p.won === 'split' ? 'Split' : p.won === 'you' ? 'You win' : `${first(p.who)} wins`}</b></div><div>${stack(p.you)}<b>You</b><small>${chips(p.you)}</small></div></div>
<div class="hands"><div>${reveal ? p.theirs.map((c, i) => card(c, `${k}t`, i)).join('') : backs(k)}<small>${reveal ? named(p.theirs) : first(p.who)}</small></div><div>${p.yours.map((c, i) => card(c, `${k}y`, i)).join('')}<small>${named(p.yours)}</small></div></div>${talk}${fact}${act}`, 'felt');
}

// ---- the shark pitch ----
const dial = (label: string, value: string, act: string, down: number, up: number): string => `<div class="ask"><small>${label}</small><div><button class="round big" data-do="${act}:${down}" aria-label="Less">${ICON.minus}</button><span class="num big">${value}</span><button class="round big" data-do="${act}:${up}" aria-label="More">${ICON.plus}</button></div></div>`;

export function pitchView(s: State, p: PitchScene, ready: boolean): string {
  if (p.at === -1 && !ready) return bubble(`${plate('The Deep End', 'Live in two minutes')}<h2>You're about to be on TV</h2><p class="speech">${rich("The next shop costs more than you can save quickly. Three rich people are waiting out there. They'll give you cash for **a share of your company**, and they keep that share for good.")}</p>${button('reply', 'Decide what to ask for')}`, 'tv ask-me');
  if (p.at === -1) {
    const says = implied(p), k = says / p.worth, verdict = k > 1.35 ? 'Bold. They will argue about this.' : k < 0.8 ? "That's cheap. They'll love it. Future you won't." : 'Close to what the numbers say.', step = p.worth >= 130000 ? 2000 : p.worth >= 27000 ? 500 : 100;
    return bubble(`${plate('The Deep End', 'Live in two minutes')}<h2>What do you want?</h2>${dial('Cash you want', money(p.cash), 'cash', -step, step)}${dial('Share you offer', `${p.share}%`, 'share', -5, 5)}
<div class="worthy ${k > 1.35 ? 'high' : k < 0.8 ? 'low' : ''}"><small>That says the whole company is worth</small><b class="num">${money(says)}</b><small>${verdict} Marge says ${money(p.worth)}.</small></div>${button('ask', 'Walk out there')}`, 'tv ask-me');
  }
  const asking = p.panel[p.at];
  if (asking) {
    const q = QUESTIONS[asking];
    return bubble(`${plate(CAST[asking].name, CAST[asking].role)}${p.caught && p.at > 0 ? '<p class="caught">Marge, from the wings: "That is <em>not</em> what we made."</p>' : ''}<p class="speech large">${rich(q.ask(s))}</p><p class="note">${INVESTORS[asking].wants}</p><div class="opts">${q.answers.map((a, i) => row({ act: `answer:${i}`, title: rich(a.say), note: a.risk ? 'Impressive, if nobody checks' : '' })).join('')}</div>`, `tv who-${asking}`, 'flick');
  }
  if (p.deal) {
    const o = p.offers.find((x) => x.who === p.deal)!, share = Math.round(o.share * 100);
    return bubble(`${plate(CAST[p.deal].name, 'Your new partner')}<h2>You have a deal</h2><p class="speech">${rich({ delphine: '"You made me *look up*. That doesn\'t happen. Don\'t waste it."', lorraine: '"Partners! I\'ll send over some thoughts. And a nephew."', zane: '"We\'re going to change lunch. Not improve it. *Change* it."' }[p.deal])}</p>${figures(['You got', money(p.cash), 'up'], ['They own', `${share}%`], ['Paid out each month', `${share / 2}% of profit`])}<p class="note">${INVESTORS[p.deal].perk}. You can buy the share back under Money.</p>${button('leave', 'Back to work')}`, 'tv deal');
  }
  const open = p.offers.filter((o) => !o.out);
  const offer = (o: PitchScene['offers'][number]): string => `<div class="offer ${o.out ? 'out' : ''}">${pic(o.who, 'face')}<p><b>${first(o.who)}</b><small>${o.out ? "I'm out." : `${INVESTORS[o.who].perk}.`}</small></p>${o.out ? '' : `<b class="num big">${Math.round(o.share * 100)}%</b><div class="two">${button(`push:${o.who}`, 'Push back', '', 'alt', p.pushed || Math.round(o.share * 100) <= p.share)}${button(`shake:${o.who}`, 'Take it')}</div>`}</div>`;
  return bubble(`${plate('The offers', `${money(p.cash)} each, for a share of you`)}${p.said ? `<p class="speech">${rich(`"${p.said}"`)}</p>` : open.length ? `<p class="note">You offered ${p.share}%. You can push back once. They might meet you halfway, or walk.</p>` : '<p class="speech">Three polite smiles. The red carpet is longer on the way out.</p>'}<div class="offers">${p.offers.map(offer).join('')}</div>${button('leave', open.length ? 'Keep it all. Walk away' : 'Walk out tall', '', 'alt')}`, 'tv table');
}

// ---- the repo run ----
/** Who stops the truck, if somebody does. It depends on how you have been playing. */
const SAVED: Record<Trait, { title: string; text: string }> = {
  champion: { title: 'The whole street shows up', text: 'Your regulars pass a hat around, and it comes back **full**. You were good to them, and they remember. You keep every shop.' },
  shark: { title: 'A man in a gray coat pays', text: 'He counts out cash and doesn\'t blink. "You remind me of me." You keep every shop, but you owe him now, at **32% interest**. Pay him back first.' },
  builder: { title: 'Your builders step in', text: 'They have worked with you for years, so they\'ll wait for their money. You lose your biggest shop, and owe the rest at only **6% interest**.' },
  gambler: { title: 'One card for everything', text: '"Highest card keeps the shops," you say. Lou draws a nine. You draw a **king**. He laughs all the way back to the truck.' },
};
export function repoView(s: State, r: RepoScene): string {
  const need = Math.max(0, -s.cash), done = Math.min(1, 1 - need / r.owed);
  if (r.result === 'saved') return bubble(`${plate('Lou', 'Drives the truck')}<h2>He keeps driving</h2><p class="speech">${rich(r.said)}</p><p class="speech">Lou looks at the money, then at the cart. "Good," he says. "I'd have *hated* that one."</p>`.replace('*hated*', '<em>hated</em>') + `${figures(['Cash left', money(s.cash), 'up'], ['Blocks to spare', String(r.blocks)])}${button('leave', 'Open the shutters')}`, 'spared');
  if (r.result === 'ruined') return bubble(`${plate('Lou', 'Drives the truck')}<h2>He takes off his hat</h2><p class="speech">${rich(r.said)}</p><p class="speech">${rich('"I let you off once," says Lou. "They won\'t let me do it **twice**." He holds out his hand for the keys.')}</p>${figures(['You owe', money(debt(s) - s.cash), 'down'], ['Months in business', String(s.month)])}${button('leave', 'Hand over the keys')}`, 'repo');
  const sold = r.by === null || s.memories['restructured'] === s.month;
  if (r.result === 'towed') return bubble(`${plate('Lou', 'Drives the truck')}<h2>${sold ? 'He hooks it up gently' : SAVED[r.by!].title}</h2><p class="speech">${rich(r.said)}</p><p class="speech">${sold ? `Everything but your first shop is sold at half price. You still owe ${money(debt(s))}, at 19% interest.` : rich(SAVED[r.by!].text)}</p>${r.by === 'gambler' && sold ? '<p class="note">You bet everything on one card. It was the wrong card.</p>' : ''}<p class="last-call">${pic('truck')}<span><b>This only works once.</b> If the truck gets you again in the next two years, the game is over.</span></p>${button('leave', 'Start climbing')}`, 'towed');
  return bubble(`${plate('Tow truck', `${r.blocks} ${r.blocks === 1 ? 'block' : 'blocks'} away`)}<div class="street"><span class="cart">${pic('hotdog')}</span>${Array.from({ length: BLOCKS + 1 }, (_, i) => `<i class="${i < r.blocks ? 'free' : 'gone'}"></i>`).join('')}<span class="lorry" style="--at:${Math.min(BLOCKS + 1, r.blocks) / (BLOCKS + 1)}">${pic('truck')}</span></div>
<div class="short"><span>Still short <b class="num down">${money(need)}</b></span><i><b style="transform:scaleX(${done})"></b></i></div><p class="speech">${rich(r.said || 'You ended the month owing more than you have. The lenders sent Lou. Each thing you try lets him get **one block** closer.')}</p><div class="opts" data-key="ways${r.used.length}">${r.offered.map((id) => { const w = wayBy(id); return row({ act: `way:${id}`, title: w.label, note: w.hint(s, r) }); }).join('')}</div>`, 'chase');
}
