import type { CityId } from '../sim/types';
import { LOWSIDE_CALLS } from './calls';
import { COSTA_CALLS } from './costa/calls';
import { COSTA_EVENTS } from './costa/events';
import { HOMECOMING } from './saga';
import { STORY } from './story';
import { LOWSIDE_EVENTS, type GameEvent } from './events';

/** Who can walk up to you, in the city you're in. */
export const EVENTS: Record<CityId, GameEvent[]> = { lowside: [...HOMECOMING, ...LOWSIDE_EVENTS, ...STORY], costa: [...COSTA_EVENTS, ...STORY] };
/** Who calls you, and about what, when something goes wrong in a city you left. */
export const CALLS: Record<CityId, GameEvent[]> = { lowside: LOWSIDE_CALLS, costa: COSTA_CALLS };

const ALL = new Map([EVENTS, CALLS].flatMap((x) => Object.values(x).flat()).map((e) => [e.id, e]));
export function eventBy(id: string): GameEvent {
  const event = ALL.get(id);
  if (!event) throw new Error(`No event "${id}"`);
  return event;
}
/** A visitor stands in front of you. A caller is on the line from another city. */
export const isCall = (id: string): boolean => Object.values(CALLS).flat().some((e) => e.id === id);
