import { describe, expect, it } from 'vitest';
import { endScene, newGame, startScene } from '../src/sim/game';
import { scramble } from '../src/sim/scenes/repo';
import { DAY, GRADES, chestReady, openChest } from '../src/sim/chest';
import { FUSE, countWoes, heed, warning } from '../src/sim/worries';
import { TRAIT_IDS } from '../src/sim/standing';
import type { State, Trait } from '../src/sim/types';
import { play } from './skill';

/** Owes money, and gives up straight away. */
function towed(s: State): void {
  s.cash = -50000; s.phase = 'plan'; s.event = null; startScene(s, 'repo');
  for (let i = 0; s.scene?.kind === 'repo' && !s.scene.result; i++) { if (i > 20) throw new Error('The truck never gets there'); s.cash = -50000; scramble(s, s.scene.offered.find((x) => x !== 'coffee')!); }
}

describe('losing', () => {
  it('gives you one second chance, and then it is over', () => {
    const s = newGame(5, 0); s.month = 20; s.woes = { cheap: { row: 1, months: 6, cost: 9000 }, burn: { row: 1, months: 9, cost: 99999 } };
    s.history = [{ month: 19, cash: 1, netWorth: 4321, profit: 1 } as State['history'][number]];
    towed(s); expect(s.scene).toMatchObject({ result: 'towed' }); endScene(s); expect(s.phase).toBe('plan'); expect(s.cash).toBeGreaterThanOrEqual(0);
    s.month += 5; towed(s); expect(s.scene).toMatchObject({ result: 'ruined' }); endScene(s);
    expect(s.phase).toBe('over'); expect(s.over).toMatchObject({ month: 25, best: 4321 }); expect(s.over!.sank[0]!.id).toBe('cheap'); // running out of money is what happened, not why
  });
  it.each(TRAIT_IDS)('is saved in its own way for a %s', (who: Trait) => {
    const s = newGame(3, 0); s.month = 30; s.traits[who] = 40; towed(s);
    expect(s.scene).toMatchObject({ result: 'towed', by: who }); expect(s.cash).toBeGreaterThanOrEqual(0);
  });
  it('happens to careless players, sometimes to average ones, and hardly ever to careful ones', () => {
    const lost = (k: number): number => Array.from({ length: 24 }, (_, i) => play(i + 1, k, 40)).filter((x) => x.over).length / 24;
    const [careless, average, careful] = [lost(0.3), lost(0.5), lost(0.8)] as [number, number, number];
    console.log({ careless, average, careful });
    expect(careless).toBeGreaterThan(0.4); expect(average).toBeGreaterThan(0.04); expect(average).toBeLessThan(0.45); expect(careful).toBeLessThan(0.05);
  });
  it('is announced a month before something breaks', () => {
    const s = newGame(2, 0); s.month = 9; s.level = 9; s.shops[0]!.reputation = 10; s.shops[0]!.price = 7;
    s.woes = { name: { row: FUSE.name - 2, months: 1, cost: 0 } }; heed(s, 'name'); s.memories['warned-name'] = s.month - 1; countWoes(s);
    for (let i = 0; i < 6; i++) { const w = warning(s); if (!w) break; if (w.worry.id === 'name') { expect(w.threat).toBe('name'); return; } heed(s, w.worry.id); }
    throw new Error('Marge said nothing');
  });
});

describe('the daily chest', () => {
  it('opens once a day, grows with the row, and starts over after a missed day', () => {
    const s = newGame(1, 0), start = 1_800_000_000_000, cash = s.cash;
    expect(openChest(s, start)).toMatchObject({ streak: 1 }); expect(s.cash).toBeGreaterThan(cash);
    expect(chestReady(s, start + DAY - 1)).toBe(false); expect(() => openChest(s, start + DAY - 1)).toThrow();
    expect(openChest(s, start + DAY)).toMatchObject({ streak: 2 }); expect(openChest(s, start + DAY * 4)).toMatchObject({ streak: 1 });
  });
  it('has odds that add up', () => { expect(Object.values(GRADES).reduce((a, g) => a + g.odds, 0)).toBe(100); });
});
