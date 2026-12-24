import { describe, expect, it } from 'vitest';
import type { State } from '../src/sim/types';
import { achieve, endMonth, endScene, newGame, nextMonth, startScene } from '../src/sim/game';
import { CLAUSES, TRAPS, canMeet, canOrder, order, read, sign, standUp, startContract, strike } from '../src/sim/scenes/contract';
import { canShut, openShop, setSupplier, shopAt } from '../src/sim/actions';
import { startRepo } from '../src/sim/scenes/repo';
import { equity } from '../src/sim/books';
import { SITES } from '../src/content/sites';
import { levelAfter } from '../src/content/levels';
import { playScene } from './players';

/** Standing on the seafront with enough for the pier, in the month asked for. Month 11 is January. */
function seaside(seed = 1, month = 11): State {
  const s = newGame(seed, 0);
  Object.assign(s, { phase: 'plan', event: null, city: 'costa', month, level: levelAfter(['pier']), cash: 900000, openingCash: 900000, ledger: [] });
  s.shops[0]!.site = 'boardwalk'; s.ownerAt = 'boardwalk'; s.shops[0]!.rent = SITES.boardwalk.rent;
  return s;
}
/** Reads everything, and strikes whatever `out` says. */
function negotiate(s: State, out: (id: keyof typeof CLAUSES) => boolean): void {
  startScene(s, 'contract');
  const x = s.scene!; if (x.kind !== 'contract') throw new Error('Not the contract');
  for (const { id } of x.clauses) { if (x.minutes === 0) order(s); read(s, id); if (out(id)) strike(s, id); }
  sign(s); endScene(s);
}
const pier = (s: State) => shopAt(s, 'pier');

describe('the lease for Shop Six', () => {
  it('can be signed on fair terms by somebody who takes the time', () => {
    const s = seaside(); expect(canMeet(s)).toBe(true);
    const before = s.level; expect(achieve(s, () => negotiate(s, (id) => CLAUSES[id].trap))).toBe(true); expect(s.level).toBe(before + 1);
    expect(s.insured).toBe(true); expect(s.memories['read-it-all']).toBe(s.month); expect(Object.keys(s.memories).filter((k) => k.startsWith('signed-'))).toEqual([]);
    expect(s.moves).toBe(2); expect(pier(s).rent).toBe(SITES.pier.rent); expect(canShut(s, 'pier')).toBe(true);
  });
  it('does what it says in the small print, if you let it', () => {
    const fair = seaside(), s = seaside(); negotiate(fair, (id) => CLAUSES[id].trap); negotiate(s, () => false);
    expect(TRAPS.every((id) => s.memories[`signed-${id}`] !== undefined)).toBe(true); expect(s.memories['like-morty']).toBe(s.month);
    expect(pier(s).supplier).toBe('mystery'); expect(() => setSupplier(s, 'pier', 'butcher')).toThrow(/lease/); expect(canShut(s, 'pier')).toBe(false);
    expect(startRepo({ ...s, cash: -5000 }).blocks).toBe(startRepo({ ...fair, cash: -5000 }).blocks - 2);
    const m = endMonth(s).shops.find((x) => x.site === 'pier')!.result; expect(m.sales).toBeGreaterThan(0); expect(m.rent).toBe(SITES.pier.rent + Math.round(m.sales * 0.1));
    endMonth(fair); expect(pier(fair).last!.rent).toBe(SITES.pier.rent);
    for (let i = 0; i < 12; i++) for (const x of [s, fair]) { x.cash = 500000; nextMonth(x); if (x.phase !== 'plan') { x.phase = 'plan'; x.event = null; x.scene = null; } endMonth(x); }
    expect(pier(s).rent).toBe(Math.round(SITES.pier.rent * 1.16)); expect(pier(fair).rent).toBe(Math.round(SITES.pier.rent * 1.08));
  });
  it('makes him leave if you strike what is fair, and lets you try again next month', () => {
    const s = seaside(); startScene(s, 'contract'); const x = s.scene!; if (x.kind !== 'contract') throw new Error();
    expect(() => strike(s, 'sign')).toThrow(/Can't strike/);
    for (const id of ['insured', 'sign', 'quiet'] as const) { read(s, id); strike(s, id); }
    expect(x.result).toBe('refused'); endScene(s); expect(canMeet(s)).toBe(false); s.month += 1; expect(canMeet(s)).toBe(true);
    startScene(s, 'contract'); standUp(s); endScene(s); expect(canMeet(s)).toBe(false); expect(s.shops).toHaveLength(1);
  });
  it('gives you three minutes, unless you order something', () => {
    const s = seaside(), x = startContract(s); s.scene = x; s.phase = 'scene'; const cash = s.cash;
    for (const c of x.clauses.slice(0, 3)) read(s, c.id); expect(() => read(s, x.clauses[3]!.id)).toThrow(/No time/); read(s, x.clauses[0]!.id);
    order(s); expect(s.cash).toBe(cash - 9); expect(x.minutes).toBe(3); read(s, x.clauses[3]!.id);
    s.cash = SITES.pier.openCost + 5; expect(canOrder(s, x)).toBe(false); sign(s); expect(s.cash).toBe(5);
  });
  it('never gets stuck, and always balances', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 300; seed++) {
      const s = seaside(seed), worth = equity(s); startScene(s, 'contract'); const x = s.scene!; playScene(s); if (x.kind === 'contract') seen.add(x.result!);
      expect(s.cash).toBeGreaterThanOrEqual(0); expect(s.cash).toBe(900000 + s.ledger.reduce((a, e) => a + e.cash, 0)); expect(equity(s) - worth).toBe(s.ledger.reduce((a, e) => a + e.profit + e.capital, 0));
    }
    expect([...seen].sort()).toEqual(['refused', 'signed', 'walked']); expect(() => openShop(seaside(), 'pier')).not.toThrow();
  });
});
