import { LAST_LEVEL, goalMet, levelAfter, type Unlock } from '../content/levels';
import { BLANK, LIVING, clean, freshStart } from './game';
import { printPaper } from './press';
import type { FlowId, History, Shop, ShopMonth, State } from './types';

/** Saves from before you could lose. */
type State6 = Omit<State, 'version' | 'paper' | keyof ReturnType<typeof clean>> & { version: 6 };

/** The paper used to be printed very differently, so today's comes fresh off the press. If the month is already over, its stories no longer matter. */
function reprint(s: State): State {
  const paper = printPaper(s, null);
  s.paper = s.phase === 'report' ? { ...paper, headlines: [] } : paper;
  return s;
}

/** Saves from before there were photographs between the goals. */
type State5 = Omit<State6, 'version' | 'leveled'> & { version: 5 };
/** What each level opened back then, in order. One goal opened nothing, and then they went on forever. */
const OPENED_5: Unlock[] = ['crew', 'upgrades', 'visitors', 'menu', 'suppliers', 'vision', 'ideas', 'bank', 'station', 'managers', 'rush', 'tax', 'paper', 'land', 'pitch', 'plaza', 'street', 'ads', 'poker', 'rival', 'stadium', 'bigger', 'diner', 'exchange', 'costa', 'seasons', 'sands', 'shutter', 'seafood', 'port', 'hotel', 'pier', 'takeover', 'estates', 'legend', 'board', 'crown'];
/** Everything that was open stays open. */
function addPhotographs(old: State5): State {
  const past = old.level - OPENED_5.length - 2;
  const s: State = { ...old, ...clean(), version: 7, paper: BLANK, leveled: old.month, level: past >= 0 ? LAST_LEVEL + past : levelAfter(OPENED_5.slice(0, old.level - 1)) };
  s.waits = goalMet(s);
  return reprint(s);
}

/** Saves from before there was a menu, land or an exchange. */
type Shop4 = Omit<Shop, 'dish'>;
type State4 = Omit<State5, 'version' | 'shops' | 'branches' | keyof ReturnType<typeof freshStart>> & { version: 4; shops: Shop4[]; branches: (Omit<State['branches'][number], 'shops'> & { shops: Shop4[] })[] };
/** What each level opened back then, in order. */
const OPENED_4: Unlock[] = ['crew', 'upgrades', 'visitors', 'suppliers', 'vision', 'bank', 'station', 'managers', 'tax', 'paper', 'pitch', 'plaza', 'ads', 'poker', 'rival', 'stadium', 'diner', 'costa', 'seasons', 'sands', 'shutter', 'port', 'hotel', 'pier'];
/** Everything that was open stays open, and what has been built since arrives along with it. Every stand goes on selling hot dogs. */
function addMenu(old: State4): State {
  const cook = (x: Shop4): Shop => ({ ...x, dish: 'dogs' });
  const s: State = { ...old, ...clean(), version: 7, paper: BLANK, leveled: old.month, ...freshStart(old.rng), shops: old.shops.map(cook), branches: old.branches.map((b) => ({ ...b, shops: b.shops.map(cook) })), level: levelAfter(OPENED_4.slice(0, old.level - 1)) };
  if (s.flows) s.flows = { ...s.flows, land: 0 };
  s.waits = goalMet(s);
  return reprint(s);
}

/** The last goal that saves from before the second city still share with this version. */
const SHARED_LEVELS = 18;
type OldShop = Omit<Shop4, 'shut' | 'served'>;
type OldState = Omit<State4, 'version' | 'city' | 'branches' | 'waits' | 'flows' | 'shops' | 'history'> & { version: 3; shops: OldShop[]; history: Omit<History, 'made'>[] };

/** Those saves didn't keep last month's money map, so it's worked out from what is left of the month. */
function oldFlows(s: State4): Record<FlowId, number> {
  const of = (f: (m: ShopMonth) => number): number => s.shops.reduce((a, x) => a + (x.last ? f(x.last) : 0), 0);
  const customers = of((m) => m.sales), supplier = of((m) => m.ingredients), rent = of((m) => m.rent), wages = of((m) => m.wages + m.managerPay), bank = s.loans.reduce((a, l) => a + Math.min(l.payment, l.balance), 0);
  return { customers, home: 0, land: 0, supplier, rent, wages, bank, living: LIVING, partners: 0, kept: customers - supplier - rent - wages - bank - LIVING };
}
/** Saves from before there was a second city. Your one city becomes Lowside, and nobody else runs it. */
function fromOneCity(old: OldState): State4 {
  const s: State4 = {
    ...old, version: 4, city: 'lowside', branches: [], waits: false, flows: null, level: Math.min(old.level, SHARED_LEVELS),
    shops: old.shops.map((x) => ({ ...x, shut: null, served: 0 })),
    history: old.history.map((h) => ({ ...h, made: h.profit })),
    rival: { ...old.rival, reach: { ...old.rival.reach, boardwalk: 0, sands: 0, port: 0, hotel: 0, pier: 0 } },
  };
  s.ledger = s.ledger.map((e) => ({ ...e, flow: null }));
  if (s.report) s.report = { ...s.report, made: s.report.profit, entries: s.report.entries.map((e) => ({ ...e, flow: null })) };
  s.flows = old.shops.some((x) => x.last) ? oldFlows(s) : null;
  return s;
}

/** Reads a saved game, however old it is. */
export function openSave(raw: string): State {
  const save = JSON.parse(raw) as State | State6 | State5 | State4 | OldState;
  if (save.version === 7) return save;
  if (save.version === 6) return reprint({ ...save, ...clean(), version: 7, scene: save.scene?.kind === 'repo' ? { ...save.scene, by: null } : save.scene, paper: BLANK });
  if (save.version === 5) return addPhotographs(save);
  if (save.version === 4) return addMenu(save);
  if (save.version === 3) return addMenu(fromOneCity(save));
  throw new Error(`Can't open a save of version ${(save as { version: unknown }).version}`);
}
