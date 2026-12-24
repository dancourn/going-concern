import { CAST } from '../content/cast';
import { SITES } from '../content/sites';
import { REVIEW } from '../sim/lease';
import { CLAUSES, GOODWILL, canOrder, nextOrder, trapsLeft } from '../sim/scenes/contract';
import type { ContractScene, State, Trap } from '../sim/types';
import { bubble, plate } from './views';
import { money, rich } from './format';

const RENT = SITES.pier.rent;
/** What each trap you left in will do to you, on the way out. */
const LATER: Record<Trap, string> = {
  upward: `Rent goes up every January. ${money(RENT * REVIEW)} more a month, for a start.`,
  share: 'A tenth of everything Shop Six sells is his.',
  sausages: 'His cousin supplies Shop Six. Forever.',
  always: 'Shop Six can never close for winter.',
  guarantee: 'If you go broke, the tow truck starts closer.',
};
const dots = (n: number, of: number): string => Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');

export function contractView(s: State, x: ContractScene): string {
  const who = plate(CAST.sterling.name, CAST.sterling.role);
  if (x.result) return after(x, who);
  const { what, price } = nextOrder(x), late = x.minutes === 0;
  const clauses = x.clauses.map((c, i) => {
    const w = CLAUSES[c.id], open = x.open === c.id;
    return `<li class="${c.struck ? 'struck' : ''} ${open ? 'open' : ''}" data-key="${c.id}"><button data-do="read:${c.id}" ${c.struck || (late && !c.read) ? 'disabled' : ''} aria-expanded="${open}"><span>${i + 1}.</span><b>${w.title}<s></s></b><em>${c.struck ? 'Struck' : c.read ? 'Read' : 'Read it'}</em></button>${open ? `<div><p>${rich(w.small)}</p><button class="pen" data-do="strike:${c.id}">Strike it out</button></div>` : ''}</li>`;
  }).join('');
  return bubble(`${who}<p class="speech">${rich(x.said)}</p>
<div class="gauges"><div class="${late ? 'late' : ''}"><small>He'll wait</small><b>${x.minutes} min</b></div><div><small>His patience</small><span>${dots(x.goodwill, GOODWILL)}</span></div></div>
<div class="lease-paper"><header><b>Worthington Holdings</b><p>Lease for Shop Six. Tenant: <strong>You</strong></p></header><ol>${clauses}</ol></div>
<div class="table"><button class="go alt" data-do="order" ${canOrder(s, x) ? '' : 'disabled'}>Order ${what}<small>${money(price)}. He has to wait 3 more minutes</small></button><div class="two"><button class="go alt" data-do="standup">Stand up<small>Try again next month</small></button><button class="go" data-do="sign">Sign it<small>${money(SITES.pier.openCost)}</small></button></div></div>`, 'contract-scene');
}

function after(x: ContractScene, who: string): string {
  const out = (text: string): string => `<button class="go" data-do="leave">${text}</button>`;
  if (x.result === 'walked') return bubble(`${who}<h2>You stood up</h2><p class="speech">${rich('"Nobody stands up." He says it twice. The paper stays on the table, and so does the pier. It has waited this long.')}</p>${out('Walk out into the sun')}`, 'walked');
  if (x.result === 'refused') return bubble(`${who}<h2>He folded the paper</h2><p class="speech">${rich('"I\'m a *reasonable* man." You struck too many lines that were fair, and now he isn\'t. **Come back next month**, and keep your pen for the ones that cost you.')}</p>${out('Finish the shrimp')}`, 'walked');
  const left = trapsLeft(x), clean = left.length === 0;
  return bubble(`${who}<div class="sealing"><b>6</b></div><h2>${clean ? 'You read every line' : 'Signed'}</h2><p class="speech">${rich(clean ? '"Nobody has ever read the whole thing before," says Sterling. "I know," you say. "That\'s why I did."' : left.length > 2 ? '"Wonderful." He smiles more than you would like. "Nobody ever reads it."' : '"A pleasure." He blows on the ink, and folds it before you can look again.')}</p>${clean ? '<p class="note">All five traps are out. Shop Six is yours, on fair terms, for as long as you want it.</p>' : `<ul class="bites">${left.map((id) => `<li>${LATER[id]}</li>`).join('')}</ul>`}${out('Turn on the lights')}`, clean ? 'signed clean' : 'signed');
}
