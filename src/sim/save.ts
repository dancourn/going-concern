import { goalMet } from '../content/levels';
import type { History, Shop, State } from './types';

/** The last goal that saves from before the second city still share with this version. */
const SHARED_LEVELS = 18;
type OldShop = Omit<Shop, 'shut' | 'served'>;
type OldState = Omit<State, 'version' | 'city' | 'branches' | 'waits' | 'flows' | 'shops' | 'history'> & { version: 3; shops: OldShop[]; history: Omit<History, 'made'>[] };

/** Saves from before there was a second city. Your one city becomes Lowside, and nobody else runs it. */
function fromOneCity(old: OldState): State {
  const s: State = {
    ...old, version: 4, city: 'lowside', branches: [], waits: false, flows: null, level: Math.min(old.level, SHARED_LEVELS),
    shops: old.shops.map((x) => ({ ...x, shut: null, served: 0 })),
    history: old.history.map((h) => ({ ...h, made: h.profit })),
    rival: { ...old.rival, reach: { ...old.rival.reach, boardwalk: 0, sands: 0, port: 0, hotel: 0, pier: 0 } },
  };
  s.ledger = s.ledger.map((e) => ({ ...e, flow: null }));
  if (s.report) s.report = { ...s.report, made: s.report.profit, entries: s.report.entries.map((e) => ({ ...e, flow: null })) };
  s.waits = goalMet(s);
  return s;
}

/** Reads a saved game, however old it is. */
export function openSave(raw: string): State {
  const save = JSON.parse(raw) as State | OldState;
  if (save.version === 4) return save;
  if (save.version === 3) return fromOneCity(save);
  throw new Error(`Can't open a save of version ${(save as { version: unknown }).version}`);
}
