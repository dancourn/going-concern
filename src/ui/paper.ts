import { CITIES } from '../content/cities';
import { PREP, REPORTERS, REPORTER_IDS, type ReporterId } from '../content/reporters';
import { ifTrue, isBet, kindOf, storyBy, winnings } from '../sim/press';
import type { Headline, Outcome, Paper, State } from '../sim/types';
import { fullMonth, money, rich, signed, tone, yearOf } from './format';
import { pic } from './pictures';
import { help, object, tools, type Draft } from './views';

const mug = (id: ReporterId): string => `<span class="mug">${pic(`press-${id}`)}</span>`;
/** How often they were right. The bar gets longer the more they have written, because three stories prove very little. */
function record(s: State, id: ReporterId): string {
  const { right, wrong } = s.desk[id]!, all = right + wrong, full = Math.min(1, 0.3 + all / 24) * 44;
  return `<span class="record"><b>Right ${right} of ${all}</b><i style="width:${full.toFixed(0)}px"><i style="width:${((right / all) * 100).toFixed(0)}%"></i></i></span>`;
}

/** What came of last month's stories, stamped. The one you acted on speaks for itself. */
function verdicts(p: Paper): string {
  if (p.last.length === 0) return '';
  const yours = p.last.find((x) => x.made !== 0), who = yours && REPORTERS[yours.by];
  const cell = (x: Outcome): string => `<div class="told ${x.made !== 0 ? 'yours' : ''}">${mug(x.by)}<b class="verdict ${x.holds}">${x.holds ? 'Came true' : 'Not true'}</b><small>${REPORTERS[x.by].name.split(' ')[0]}${x.made !== 0 ? ` <b class="${tone(x.made)}">${signed(x.made)}</b>` : ''}</small></div>`;
  return `<div class="tolds"><div class="row"><h4>Last month</h4>${p.last.map(cell).join('')}</div>${yours ? `<p class="said">${who!.name}: ${rich(`"${yours.holds ? who!.right : who!.wrong}"`)}</p>` : ''}</div>`;
}

const FRONTS = 4;
const front = (p: Paper, month: number): string => `<div class="cover f${month % FRONTS}"><h3 class="lead">${p.lead}</h3><div class="photo">${pic(p.pic)}</div><p>${rich(p.leadBody)}</p></div>`;

/** One story: who says it, what it would do to you, and the button that gets you ready. */
function item(s: State, h: Headline, i: number): string {
  const story = storyBy(h.shock), { text, good } = ifTrue(s, story), prep = PREP[kindOf(story)], on = isBet(s.paper, h);
  return `<div class="item ${on ? 'on' : ''}">${mug(h.by)}<div class="by"><span>${REPORTERS[h.by].name}</span>${record(s, h.by)}</div><strong>${h.text}</strong><p class="then ${good ? 'good' : 'poor'}">${on ? `<span>${rich(prep.done)}</span>` : `<span><b>If true:</b> ${text}</span>`}</p><button class="bet" data-do="bet:${i}" aria-pressed="${on}">${on ? 'Ready!<small>Undo</small>' : prep.act}</button></div>`;
}
const elsewhere = (s: State): boolean => s.paper.bet !== null && !s.paper.headlines.some((h) => isBet(s.paper, h));

export function paperSheet(s: State, d: Draft): string {
  const p = s.paper, city = CITIES[s.city];
  return object(`news ${s.city} v${s.month % 3}`, `<div class="mast"><div class="lid"><h2>${city.paper}</h2>${tools()}</div><p><span>${fullMonth(s.month)}, year ${yearOf(s.month)}</span><span>Some of it comes true</span></p></div>`, `${help('paper', d)}${front(p, s.month)}${verdicts(p)}
<div class="inside bets"><h4>What might happen?</h4><p class="rule">Pick <b>one or none</b>. True: <b class="up">${signed(winnings(p.stake))}</b>. False: <b class="down">${money(-p.stake)}</b>.</p>${elsewhere(s) ? `<p class="rule">You are still ready for a story from the other city: <b>${p.bet!.text}</b>. If you pick one here, that one is canceled.</p>` : ''}${p.headlines.map((h, i) => item(s, h, i)).join('')}</div>
<p class="ad">${p.ad}</p>
<div class="inside desks"><h4>Our reporters</h4>${REPORTER_IDS.filter((id) => REPORTERS[id].city === s.city).map((id) => `<div class="writer">${mug(id)}<p><strong>${REPORTERS[id].name}</strong><small>${REPORTERS[id].job}</small></p>${record(s, id)}<q>${REPORTERS[id].motto}</q></div>`).join('')}</div>`, '', 'toss');
}
