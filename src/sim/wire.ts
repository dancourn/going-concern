import { WIRE } from '../content/wire';
import { pick } from './rng';
import type { State } from './types';

const KEPT = 3;
/** Notes that something happened this month. If the city would talk about it, the ticker does. */
export function remember(s: State, what: string, about = ''): void {
  s.memories[what] = s.month;
  const lines = WIRE[what];
  if (!lines) return;
  const said = s.wire.map((x) => x.text), fresh = lines.map((line) => line(about, s)).filter((text) => !said.includes(text));
  if (fresh.length > 0) s.wire = [{ month: s.month, text: pick(s, fresh) }, ...s.wire].slice(0, KEPT);
}

/** What the ticker is still talking about. */
export const onTheWire = (s: State): string[] => s.wire.filter((x) => s.month - x.month <= 1).map((x) => x.text);
