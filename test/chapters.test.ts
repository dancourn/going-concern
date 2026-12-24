import { describe, expect, it } from 'vitest';
import { CHAPTERS, OWN_NAME, chapterAt } from '../src/content/chapters';
import { LEVELS, isPhoto } from '../src/content/levels';
import { BONDS } from '../src/content/bonds';
import { FIVE, OWN, boardOf } from '../src/content/quest';
import { say } from '../src/content/said';
import { newGame } from '../src/sim/game';
import { TRAIT_IDS } from '../src/sim/standing';
import { STYLES } from '../src/audio/score';

describe('chapters', () => {
  it('start at level 1, go up in order, and each has its own music', () => {
    expect(CHAPTERS.length).toBe(STYLES.length);
    expect(chapterAt(1)).toBe(0);
    CHAPTERS.forEach((c, i) => { expect(chapterAt(c.from)).toBe(i); if (i > 0) expect(chapterAt(c.from - 1)).toBe(i - 1); });
    expect(chapterAt(500)).toBe(CHAPTERS.length - 1);
  });
  it('have a letter for everybody, whatever they did', () => {
    for (const trait of TRAIT_IDS) for (const key of [undefined, 'read-it-all', ...Object.keys(BONDS)]) {
      const s = newGame(1, 0); s.traits[trait] = 9; if (key) s.memories[key] = 1;
      const texts = [...CHAPTERS.flatMap((c) => [c.opening, c.aim, say(c.letter, s)]), ...LEVELS.flatMap((l) => (isPhoto(l.opens) ? [say(l.opens.line, s)] : [l.opens.what, l.opens.how]).concat(l.why, l.hint))];
      for (const x of texts) { expect(x.length).toBeGreaterThan(8); expect(x).not.toMatch(/\u2014|undefined|\bqueue/); }
    }
  });
  it('turn the page once your uncle\'s story is over', () => {
    const s = newGame(1, 0), from = CHAPTERS[OWN_NAME]!.from; s.level = from - 1; expect(boardOf(s)).toBe(FIVE); s.level = from; expect(boardOf(s)).toBe(OWN); expect(OWN.marks.some((x) => x.done(s))).toBe(false);
    expect(CHAPTERS.slice(OWN_NAME).some((c) => c.by === 'morty')).toBe(false); for (const l of LEVELS.slice(from - 1)) expect(l.why).not.toMatch(/Morty/);
  });
});
