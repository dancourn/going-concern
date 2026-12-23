import { describe, expect, it } from 'vitest';
import { CHAPTERS, chapterAt } from '../src/content/chapters';
import { STYLES } from '../src/audio/score';

describe('chapters', () => {
  it('start at level 1, go up in order, and each has its own music', () => {
    expect(CHAPTERS.length).toBe(STYLES.length);
    expect(chapterAt(1)).toBe(0);
    CHAPTERS.forEach((c, i) => { expect(chapterAt(c.from)).toBe(i); if (i > 0) expect(chapterAt(c.from - 1)).toBe(i - 1); });
    expect(chapterAt(500)).toBe(CHAPTERS.length - 1);
  });
});
