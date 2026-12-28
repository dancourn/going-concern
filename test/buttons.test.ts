import { describe, expect, it } from 'vitest';
import main from '../src/main.ts?raw';

const views = Object.values(import.meta.glob('../src/ui/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>).join('\n');
const handler = main.slice(main.indexOf('private handle('), main.indexOf('private toggle(')), verbs = [...handler.matchAll(/^ {6}((?:case '[a-z]+': ?)+)/gm)].flatMap((x) => [...x[1]!.matchAll(/'([a-z]+)'/g)].map((y) => y[1]!));

describe('buttons', () => {
  it('each do one thing', () => { expect(verbs.length).toBeGreaterThan(60); expect(verbs.filter((v, i) => verbs.indexOf(v) !== i)).toEqual([]); });
  it('all do something', () => {
    const asked = [...views.matchAll(/data-do="([a-z]+)[:"]/g), ...views.matchAll(/act: [`']([a-z]+)[:`']/g)].map((x) => x[1]!);
    expect(new Set(asked).size).toBeGreaterThan(50);
    expect([...new Set(asked)].filter((v) => !verbs.includes(v))).toEqual([]);
  });
});
