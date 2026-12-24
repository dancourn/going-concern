import type { RushScene, State } from '../types';
import { deed } from '../standing';
import { requireOpen, shopAt, useMove } from '../actions';
import { earn } from '../books';
import { modsOf } from '../mods';
import { remember } from '../wire';

export const canRush = (s: State): boolean => s.moves > 0 && s.memories['rush'] !== s.month;
/** You put the apron on yourself, once a month, wherever you are working. */
export function startRush(s: State): RushScene {
  requireOpen(s, 'rush');
  if (s.memories['rush'] === s.month) throw new Error('One lunch rush a month');
  useMove(s);
  remember(s, 'rush');
  return { kind: 'rush', site: s.ownerAt, result: null };
}
/** What people tip depends on how many you serve, on how many of them were big spenders, and on how busy the stand is. */
export function finishRush(s: State, served: number, points: number): void {
  const x = s.scene;
  if (x?.kind !== 'rush' || x.result) throw new Error('No rush to finish');
  const shop = shopAt(s, x.site), tips = Math.round(points * (3 + (shop.last?.sales ?? 3000) * 0.0008) * modsOf(s).rush), before = shop.buzz;
  shop.buzz = Math.min(2.2, shop.buzz + Math.min(34, served) * 0.013);
  if (served >= 18) deed(s, 'rush', 'champion');
  s.rushBest = Math.max(s.rushBest, served);
  if (tips > 0) earn(s, 'Tips from the lunch rush', tips, 'You served them yourself, and they noticed.');
  x.result = { served, tips, crowd: Math.round(((shop.buzz - before) / before) * 100) };
}
