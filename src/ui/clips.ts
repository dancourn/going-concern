import type { Unlock } from '../content/levels';
import type { DishId } from '../sim/types';
import { settings } from '../settings';
import { pic } from './pictures';

/** When, where across (0 to 100), where down (0 to 128), how large, how visible, and how far turned. */
type Key = [t: number, x: number, y: number, scale?: number, seen?: number, turn?: number];
interface Actor { html: string; size: number; keys: Key[] }
/** A few seconds without words that show what something does, with a line underneath for each step. It plays on a loop. */
interface Clip { secs: number; says: [at: number, line: string][]; cast: Actor[] }

const p = (id: string, size: number, ...keys: Key[]): Actor => ({ html: pic(id), size, keys });
const tag = (text: string, tone: string, ...keys: Key[]): Actor => ({ html: `<b class="k-${tone}">${text}</b>`, size: 0, keys });
const block = (cls: string, size: number, ...keys: Key[]): Actor => ({ html: `<i class="${cls.split(' ').map((c) => `k-${c}`).join(' ')}"></i>`, size, keys });
/** Springs into place at `t`, and stays until `end`. */
const pops = (t: number, x: number, y: number, end = 1): Key[] => [[0, x, y, 0, 0], [t, x, y, 0, 0], [t + 0.04, x, y, 1.25, 1], [t + 0.075, x, y, 0.92, 1], [t + 0.1, x, y, 1, 1], ...(end < 1 ? [[end, x, y, 1, 1], [end + 0.03, x, y, 0, 0]] as Key[] : [])];
/** Walks from one side to the other, with a step in it. */
const walks = (from: number, to: number, x0: number, x1: number, y: number): Key[] => { const n = 6; return [[0, x0, y, 1, 0], [Math.max(0.001, from - 0.01), x0, y, 1, 0], ...Array.from({ length: n + 1 }, (_, i): Key => [from + ((to - from) * i) / n, x0 + ((x1 - x0) * i) / n, y - (i % 2) * 6, 1, 1, i % 2 ? 4 : -4]), [Math.min(0.999, to + 0.02), x1, y, 1, 0]]; };
/** Money that jumps out of something and is gone. */
const earns = (text: string, t: number, x: number, y = 60): Actor => tag(text, 'plus', [0, x, y, 0, 0], [t, x, y, 0.4, 0], [t + 0.04, x, y - 18, 1.2, 1], [t + 0.14, x, y - 34, 1, 1], [t + 0.2, x, y - 44, 0.9, 0]);
const still = (x: number, y: number): Key[] => [[0, x, y], [1, x, y]];
const FACES = ['edna', 'dale', 'kiki', 'toni', 'priya', 'gus'];

const shop = (crowd: string[], start: string, end: string): Clip => ({ secs: 6, says: [[0, start], [0.3, 'You turn the key'], [0.55, end]], cast: [
  p('key', 46, [0, 14, 62], [0.12, 20, 56], [0.28, 46, 66], [0.33, 46, 66, 1.1, 1, 90], [0.4, 46, 66, 0, 0, 90]),
  block('front', 92, ...still(50, 60)), block('roller', 76, [0, 50, 66], [0.34, 50, 66], [0.5, 50, 10, 1, 1], [0.501, 50, 10, 1, 0]), p('hotdog', 44, ...pops(0.5, 50, 68)),
  ...crowd.map((id, i) => p(id, 38, ...walks(0.52 + i * 0.06, 0.86 + i * 0.04, i % 2 ? 108 : -8, i % 2 ? 66 : 34, 102))), earns('+$', 0.7, 40, 50), earns('+$', 0.8, 60, 50),
] });
const dishes = (ids: DishId[], end: string): Clip => ({ secs: 7, says: [[0, 'Pick something new to sell'], [0.36, 'They try it. Some shrug'], [0.68, end]], cast: [
  ...ids.slice(0, 3).map((id, i) => p(id, 56, ...(i < 2 ? pops(0.02 + i * 0.32, 30, 66, 0.3 + i * 0.33) : pops(0.67, 30, 66)))),
  p('dale', 52, [0, 74, 70], [0.4, 74, 70], [0.44, 74, 70, 1, 1, -8], [0.5, 74, 70, 1, 1, 8], [0.62, 74, 70], [0.66, 110, 70]), tag('Hmm', 'meh', ...pops(0.42, 76, 24, 0.6)),
  p('edna', 52, [0, 112, 70, 1, 0], [0.67, 112, 70], [0.74, 74, 70], [0.8, 74, 56], [0.86, 74, 70], [0.92, 74, 58], [1, 74, 70]), p('heart', 36, ...pops(0.76, 76, 22)), earns('+$$', 0.84, 50, 62),
] });
const grows = (sizes: [number, number][], says: Clip['says'], what: string): Clip => ({ secs: 6, says, cast: [
  block('meadow', 100, ...still(50, 104)), p('sheep', 38, [0, 24, 86], [0.2, 32, 82, 1, 1, 6], [0.4, 22, 86], [0.7, 14, 84, 1, 1, -6], [1, 24, 86]),
  p(what, 92, ...sizes.flatMap(([t, k], i): Key[] => [[Math.max(0.0001 * (i + 1), t), 56, 92 - 40 * (sizes[i - 1]?.[1] ?? 0), sizes[i - 1]?.[1] ?? 0, i ? 1 : 0], [t + 0.05, 56, 92 - 40 * k * 1.15, k * 1.15, 1], [t + 0.1, 56, 92 - 40 * k, k, 1]]), [1, 56, 92 - 40 * sizes.at(-1)![1], sizes.at(-1)![1], 1]),
  ...sizes.map(([t], i) => earns('+$'.padEnd(i + 2, '$'), Math.min(0.78, t + 0.14), 84, 74)),
] });
const chart = (points: string, says: Clip['says'], extra: Actor[]): Clip => ({ secs: 6, says, cast: [{ html: `<svg class="k-plot" viewBox="0 0 100 60" preserveAspectRatio="none"><path pathLength="1" d="${points}"/></svg>`, size: 0, keys: still(50, 64) }, ...extra] });
const months = (heights: number[]): Actor[] => heights.map((h, i) => ({ html: `<i class="k-month ${h > 0.6 ? 'k-busy' : h < 0.3 ? 'k-dead' : ''}" style="height:${Math.round(h * 88)}px"></i>`, size: 0, keys: [[0, 8 + i * 7.6, 116, 0.05, 0], [0.04 + i * 0.03, 8 + i * 7.6, 116, 0.05, 0], [0.09 + i * 0.03, 8 + i * 7.6, 116, 1.12, 1], [0.13 + i * 0.03, 8 + i * 7.6, 116, 1, 1], [1, 8 + i * 7.6, 116, 1, 1]] }));
const YEAR = [0.16, 0.2, 0.36, 0.5, 0.72, 0.9, 1, 0.96, 0.66, 0.42, 0.24, 0.16];
const flows: Actor[] = [0, 0.1, 0.2, 0.5, 0.6, 0.7].flatMap((t, i): Actor[] => [block('bead in', 13, [0, 12, 64, 1, 0], [t, 12, 64, 1, 0], [t + 0.02, 12, 64, 1, 1], [t + 0.22, 46, 64, 1, 1], [t + 0.23, 46, 64, 1, 0]), block('bead out', 11, [0, 54, 64, 1, 0], [t + 0.06, 54, 64, 1, 0], [t + 0.08, 54, 64, 1, 1], [t + 0.26, 88, i % 2 ? 28 : 100, 1, 1], [t + 0.27, 88, i % 2 ? 28 : 100, 1, 0])]);

export const CLIPS: Record<Unlock, Clip> = {
  crew: { secs: 7, says: [[0, 'Alone, you serve one at a time'], [0.36, 'Hire somebody'], [0.55, 'Now the whole line gets served']], cast: [
    p('hotdog', 62, ...still(20, 74)), p('hire', 44, ...pops(0.38, 20, 28)),
    ...FACES.slice(0, 5).map((id, i): Actor => p(id, 40, [0, 46 + i * 13, 84], [0.12, 46 + i * 13, 84], [0.18, 46 + i * 13 - (i ? 3 : 14), 84], [0.55 + i * 0.05, 43 + i * 13 - (i ? 0 : 11), 84], [0.61 + i * 0.06, 34, 78], [0.65 + i * 0.06, 34, 40, 0.4, 0], [1, 34, 40, 0.4, 0])),
    ...[0, 1, 2, 3, 4].map((i) => earns('+$', 0.6 + i * 0.06, 14 + (i % 3) * 7, 60)),
  ] },
  upgrades: { secs: 6, says: [[0, 'This grill has a limit'], [0.3, 'Pay once for a better one'], [0.6, 'It serves faster, forever']], cast: [
    p('grill', 72, [0, 32, 70, 0.8], [0.32, 32, 70, 0.8], [0.37, 32, 56, 1.35, 1, -5], [0.42, 32, 74, 0.98], [0.46, 32, 68, 1.12], [1, 32, 68, 1.12]), tag('Level 2', 'gold', ...pops(0.38, 32, 14)),
    ...[0.04, 0.2, 0.52, 0.58, 0.64, 0.7, 0.76, 0.82].map((t) => p('dogs', 34, [0, 44, 70, 0.3, 0], [t, 44, 70, 0.3, 0], [t + 0.03, 52, 46, 1, 1], [t + 0.12, 90, 78, 1, 1, 60], [t + 0.15, 98, 84, 0.6, 0, 80])),
  ] },
  visitors: { secs: 7, says: [[0, 'Somebody knocks'], [0.3, 'They want something from you'], [0.62, 'What you pick, people remember']], cast: [
    p('sal', 78, [0, -20, 72], [0.1, 24, 70, 1, 1, 5], [0.16, 24, 74], [0.6, 24, 74], [0.7, 24, 64, 1.06], [0.76, 24, 74], [1, 24, 74]), tag('Say yes', 'pick', ...pops(0.3, 70, 38)), tag('Say no', 'pick', ...pops(0.36, 70, 78)),
    block('finger', 30, [0, 96, 130, 1, 0], [0.48, 96, 130, 1, 0], [0.56, 78, 50, 1, 1], [0.6, 78, 46, 0.8, 1], [0.64, 78, 50, 1, 1], [0.72, 96, 130, 1, 0]), p('heart', 34, ...pops(0.66, 38, 26)), tag('+ Good egg', 'plus', ...pops(0.74, 70, 114)),
  ] },
  menu: dishes(['lemonade', 'soup', 'tacos'], 'Somebody will love one of them'), street: dishes(['noodles', 'fries', 'notdogs'], 'This one costs more, and earns more'), seafood: dishes(['ice', 'fish', 'crab'], 'The right one, on the right beach'), legend: dishes(['breakfast', 'tasting', 'gold'], 'They pay silly money for it'),
  station: shop(['edna', 'dale', 'kiki'], 'Morty\'s second shop is closed', 'Thousands of commuters walk past'), plaza: shop(['priya', 'zane', 'penelope'], 'The truck is empty', 'Office workers pay more'), stadium: shop(['toni', 'gus', 'dale', 'kiki'], 'It is quiet between games', 'And then there is a game'), diner: shop(['edna', 'gus', 'marge', 'sal'], 'His name is still over the door', 'Everybody comes back'),
  sands: shop(['skip', 'coco', 'kiki'], 'A shutter, right on the beach', 'All summer long'), port: shop(['nell', 'edna', 'dale', 'gus'], 'Then a ship comes in', 'Four thousand hungry people'), hotel: shop(['coco', 'sterling', 'delphine'], 'Guests in robes, and no lunch', 'They sign for everything'), pier: shop(['marge', 'edna', 'gus', 'sal'], 'The shop he never got to open', 'Now it is open'),
  managers: { secs: 7, says: [[0, 'You can only be in one place'], [0.3, 'A manager takes the other shop'], [0.62, 'It earns while you sleep']], cast: [
    block('front small', 58, ...still(25, 78)), block('front small', 58, ...still(75, 78)), p('you-wrinkled', 48, [0, 25, 72], [0.1, 25, 72], [0.2, 75, 72], [0.28, 25, 72], [1, 25, 72]), p('gus', 50, [0, 112, 72, 1, 0], [0.3, 112, 72], [0.38, 75, 60], [0.42, 75, 74], [1, 75, 74]),
    block('moon', 26, [0, 50, 60, 0.5, 0], [0.62, 50, 60, 0.5, 0], [0.72, 50, 20, 1, 1], [1, 50, 16, 1, 1]), tag('zzz', 'meh', ...pops(0.68, 34, 34)), ...[0.68, 0.76, 0.8].map((t, i) => earns('+$', t, 68 + i * 8, 60)),
  ] },
  suppliers: { secs: 8, says: [[0, 'Cheap food costs you regulars'], [0.34, 'Better food costs more'], [0.68, 'Every dish has its own three']], cast: [
    p('van-mystery', 76, [0, 116, 74], [0.08, 34, 74], [0.12, 38, 74], [0.3, 38, 74], [0.36, -20, 74], [1, -20, 74]), p('dale', 44, [0, 78, 84, 1, 1], [0.14, 78, 84, 1, 1], [0.18, 78, 84, 1, 1, -10], [0.24, 78, 84, 1, 1, 10], [0.32, 116, 84], [1, 116, 84]), tag('Bleh', 'bad', ...pops(0.14, 78, 36, 0.28)),
    p('van-butcher', 76, [0, 116, 74, 1, 0], [0.34, 116, 74], [0.43, 34, 74], [0.46, 38, 74], [0.64, 38, 74], [0.7, -20, 74], [1, -20, 74]), p('edna', 44, [0, 116, 84, 1, 0], [0.42, 116, 84], [0.48, 78, 84], [0.54, 78, 70], [0.58, 78, 84], [0.66, 78, 84], [0.7, 116, 84], [1, 116, 84]), p('heart', 30, ...pops(0.5, 80, 36, 0.62)),
    ...(['dogs', 'lemonade', 'tacos'] as const).flatMap((id, i) => [p(id, 40, ...pops(0.7 + i * 0.05, 20 + i * 30, 34)), p('van-standard', 50, ...pops(0.74 + i * 0.05, 20 + i * 30, 88))]),
  ] },
  rush: { secs: 6, says: [[0, 'Once a month, at noon'], [0.28, 'Match every order, fast'], [0.7, 'Tips, and people talk about it']], cast: [
    p('rush', 64, [0, 20, 66], [0.1, 20, 66, 1.1, 1, -8], [0.16, 20, 66, 1.1, 1, 8], [0.22, 20, 66], [1, 20, 66]), ...FACES.slice(0, 5).map((id, i) => p(id, 42, [0, 112, 82, 1, 0], [0.24 + i * 0.08, 112, 82], [0.32 + i * 0.08, 56, 82], [0.36 + i * 0.08, 50, 56, 1.1], [0.4 + i * 0.08, 46, 30, 0.4, 0], [1, 46, 30, 0.4, 0])), ...[0, 1, 2, 3, 4].map((i) => earns(i === 4 ? '+$$$' : '+$', 0.36 + i * 0.09, 40 + (i % 2) * 14, 56)),
  ] },
  vision: { secs: 5, says: [[0, 'Green is what comes in'], [0.5, 'Red is what goes out']], cast: [p('eye', 58, [0, 50, 64], [0.25, 50, 64, 1.08], [0.5, 50, 64], [0.75, 50, 64, 1.08], [1, 50, 64]), ...flows, p('edna', 34, ...still(10, 64)), p('hire', 32, ...still(92, 28)), p('lorraine', 34, ...still(92, 100))] },
  bank: { secs: 7, says: [[0, 'Borrow it today'], [0.34, 'Use it to earn more'], [0.68, 'Pay it back, and a little extra']], cast: [
    p('bank', 58, ...still(16, 72)), p('hotdog', 54, ...still(80, 76)), p('cash', 40, [0, 24, 60, 0.4, 0], [0.06, 24, 60, 1], [0.24, 66, 40], [0.3, 78, 70, 0.4, 0], [1, 78, 70, 0.4, 0]), ...[0.36, 0.44, 0.52, 0.6].map((t) => earns('+$', t, 82, 62)),
    ...[0.68, 0.75, 0.82].map((t) => p('coins', 30, [0, 72, 70, 0.4, 0], [t, 72, 70, 0.4, 0], [t + 0.02, 70, 60, 1, 1], [t + 0.1, 30, 48], [t + 0.13, 18, 70, 0.4, 0])), tag('+9%', 'bad', ...pops(0.84, 18, 24)),
  ] },
  paper: { secs: 7.5, says: [[0, 'She says it will be busy'], [0.24, 'She is usually right'], [0.44, 'So you get ready'], [0.7, 'It comes true, and it pays']], cast: [
    p('paper', 74, [0, 50, -50, 0.4, 1, 260], [0.08, 26, 70, 1.1], [0.11, 26, 70], [1, 26, 70]), p('press-dot', 50, ...pops(0.13, 26, 52, 0.66)), tag('Right 9 of 10', 'plus', ...pops(0.25, 30, 16, 0.66)), p('hotdog', 50, ...still(76, 84)),
    ...[0, 1, 2].map((i): Actor => p('dogs', 32, ...pops(0.45 + i * 0.05, 62 + i * 14, 46))), ...['kiki', 'dale', 'toni', 'gus'].map((id, i) => p(id, 38, ...walks(0.68 + i * 0.03, 0.9 + i * 0.02, 112, 58 + i * 11, 98))), tag('Came true', 'stampy', ...pops(0.72, 26, 66)), earns('+$$', 0.78, 66, 52), earns('+$$', 0.86, 82, 52),
  ] },
  tax: { secs: 7, says: [[0, 'Your profit, over a year'], [0.34, 'What you spent on the shop comes off'], [0.68, 'Walter takes a fifth of the rest']], cast: [
    ...[0, 1, 2, 3, 4].map((i): Actor => p('coins', 40, [0, 16 + i * 13, -30, 1, 0], [0.04 + i * 0.05, 16 + i * 13, -30, 1, 1], [0.1 + i * 0.05, 16 + i * 13, 86, 1, 1], [0.13 + i * 0.05, 16 + i * 13, 78], [0.16 + i * 0.05, 16 + i * 13, 86], ...(i === 4 ? [[0.7, 68, 86], [0.8, 88, 70, 0.8, 1], [0.84, 88, 70, 0.2, 0], [1, 88, 70, 0.2, 0]] as Key[] : [[1, 16 + i * 13, 86]] as Key[]))),
    p('grill', 40, ...pops(0.36, 26, 32, 0.66)), tag('− $', 'plus', ...pops(0.42, 48, 32, 0.66)), p('quill', 54, [0, 118, 60], [0.64, 118, 60], [0.7, 88, 60], [1, 88, 60]),
  ] },
  ideas: { secs: 6, says: [[0, 'You get three thoughts'], [0.4, 'You can only keep one'], [0.65, 'And it is yours for good']], cast: [0, 1, 2].map((i) => p((['mic', 'crown', 'calendar'] as const)[i]!, 56, [0, 50, 150, 0.4, 0], [0.04 + i * 0.07, 50, 150, 0.4, 1], [0.14 + i * 0.07, 20 + i * 30, 58, 1.1, 1], [0.18 + i * 0.07, 20 + i * 30, 66, 1, 1], [0.44, 20 + i * 30, 66, 1, 1], ...(i === 1 ? [[0.54, 50, 58, 1.5, 1, -6], [0.6, 50, 62, 1.3, 1, 4], [1, 50, 62, 1.3]] : [[0.54, i ? 120 : -20, 90, 0.6, 0, i ? 40 : -40], [1, i ? 120 : -20, 90, 0.6, 0]]) as Key[])) },
  land: grows([[0.22, 0.8]], [[0, 'Grass earns nothing'], [0.24, 'Build something on it'], [0.55, 'It helps every month']], 'farm'), bigger: grows([[0.02, 0.6], [0.4, 0.95]], [[0, 'You already own this'], [0.4, 'Make it one size bigger'], [0.62, 'It does everything twice']], 'flats'), estates: grows([[0.02, 0.5], [0.28, 0.78], [0.54, 1.08]], [[0, 'Small'], [0.28, 'Large'], [0.54, 'Enormous']], 'fair'),
  pitch: { secs: 7, says: [[0, 'This is your company'], [0.3, 'Sell a slice for cash, today'], [0.66, 'The slice earns for them, every month']], cast: [
    block('pie', 78, [0, 28, 64, 0.2, 0], [0.05, 28, 64, 1.15, 1], [0.1, 28, 64], [1, 28, 64]), block('slice', 78, [0, 28, 64, 0.2, 0], [0.05, 28, 64, 1.15, 1], [0.1, 28, 64], [0.32, 28, 64], [0.46, 78, 60, 0.8, 1, 30], [1, 78, 60, 0.8, 1, 30]), p('delphine', 48, [0, 118, 86], [0.24, 118, 86], [0.34, 84, 86], [1, 84, 86]),
    p('cash', 46, [0, 84, 70, 0.4, 0], [0.42, 84, 70, 0.4, 0], [0.46, 72, 40, 1, 1], [0.58, 30, 34, 1.2, 1], [0.62, 28, 60, 0.4, 0], [1, 28, 60, 0.4, 0]), ...[0.68, 0.78].map((t) => p('coins', 28, [0, 34, 60, 0.4, 0], [t, 34, 60, 0.4, 0], [t + 0.03, 40, 40, 1, 1], [t + 0.12, 80, 66, 0.8, 1], [t + 0.14, 84, 80, 0.2, 0])),
  ] },
  ads: { secs: 7, says: [[0, 'Buy a billboard'], [0.28, 'A crowd turns up'], [0.68, 'Next month, half of them forget']], cast: [
    p('billboard', 74, [0, 24, 160], [0.08, 24, 52, 1.1], [0.13, 24, 64], [1, 24, 64]), ...[0, 1, 2, 3, 4, 5].map((i): Actor => p(FACES[i]!, 38, [0, 116, 92, 1, 0], [0.26 + i * 0.04, 116, 92], [0.38 + i * 0.04, 46 + i * 9.5, i % 2 ? 98 : 78], [0.7, 46 + i * 9.5, i % 2 ? 98 : 78], ...(i % 2 ? [[0.86, 118, 98], [1, 118, 98]] : [[1, 46 + i * 9.5, 78]]) as Key[])),
  ] },
  poker: { secs: 6, says: [[0, 'Sit down with a little cash'], [0.3, 'Read their faces'], [0.62, 'Win, and they owe you a favor']], cast: [
    p('cards', 58, [0, 50, 170, 1, 1, 40], [0.1, 50, 78, 1.1, 1, -6], [0.14, 50, 84], [1, 50, 84]), p('chip', 46, ...pops(0.06, 16, 52)), p('zane', 46, ...pops(0.12, 84, 52)), tag('...', 'meh', ...pops(0.32, 16, 14, 0.52)), tag('!', 'bad', ...pops(0.42, 84, 14, 0.58)), p('coins', 40, [0, 50, 84, 0.3, 0], [0.62, 50, 84, 0.3, 0], [0.68, 50, 30, 1.2, 1], [0.74, 50, 40], [1, 50, 40]), tag('Favor owed', 'gold', ...pops(0.72, 50, 12)),
  ] },
  rival: { secs: 6.5, says: [[0, 'He has opened across the street'], [0.34, 'He copies what you do best'], [0.66, 'Sell more than him, and he loses']], cast: [
    p('hotdog', 54, ...still(20, 80)), p('you-wrinkled', 40, ...still(20, 38)), p('chip', 50, [0, 120, 48], [0.12, 80, 44], [0.16, 80, 50], [0.66, 80, 50], [0.8, 80, 58, 0.9, 1, 12], [1, 80, 58, 0.9, 1, 12]), p('dogs', 44, ...pops(0.14, 80, 92)), tag('$4', 'gold', ...pops(0.2, 34, 100)), tag('$3.90', 'bad', ...pops(0.36, 64, 108)), ...['edna', 'dale', 'kiki'].map((id, i): Actor => p(id, 34, [0, 50, 76, 1, 0], [0.38 + i * 0.04, 50, 140, 1, 1], [0.5 + i * 0.04, 60 - i * 4, 74], [0.66, 60 - i * 4, 74], [0.76 + i * 0.03, 34 - i * 3, 70], [1, 34 - i * 3, 70])),
  ] },
  exchange: chart('M2 18 L16 24 L28 20 L42 46 L52 52 L64 38 L78 24 L98 8', [[0, 'Prices wander'], [0.38, 'Buy when they are scared'], [0.72, 'Sell when they are not']], [tag('Buy', 'plus', ...pops(0.46, 52, 110)), tag('Sell', 'gold', ...pops(0.76, 86, 20))]),
  takeover: { secs: 6, says: [[0, 'His company, for sale in pieces'], [0.4, 'One piece a month'], [0.75, 'Past half, it is yours']], cast: [p('sterling', 60, [0, 18, 70], [0.72, 18, 70], [0.8, 18, 80, 0.8, 1, -10], [1, 18, 80, 0.8, 1, -10]), ...[0, 1, 2, 3, 4, 5].map((i) => block(`brick ${i < 4 ? 'won' : ''}`, 22, [0, 42 + i * 10, 64, 1, 0.25], [0.2 + i * 0.13, 42 + i * 10, 64, 1, 0.25], [0.23 + i * 0.13, 42 + i * 10, 52, 1.35, 1], [0.27 + i * 0.13, 42 + i * 10, 64, 1, 1], [1, 42 + i * 10, 64, 1, 1])), p('crown', 38, ...pops(0.8, 68, 22))] },
  costa: { secs: 7, says: [[0, 'Leave a manager in charge'], [0.3, 'Sail across'], [0.68, 'They send you the money every month']], cast: [
    block('sea', 100, ...still(50, 112)), p('office', 46, ...still(10, 74)), p('palm', 52, ...still(90, 70)), p('gus', 36, ...pops(0.04, 24, 60)), p('ship', 56, [0, 26, 88], [0.28, 26, 88], [0.36, 36, 84, 1, 1, -4], [0.46, 50, 90, 1, 1, 4], [0.56, 62, 84, 1, 1, -4], [0.64, 72, 88], [1, 72, 88]), ...[0.68, 0.76].map((t) => p('cash', 28, [0, 26, 50, 0.4, 0], [t, 26, 50, 0.4, 0], [t + 0.02, 30, 40, 1, 1], [t + 0.13, 72, 30, 1, 1], [t + 0.16, 86, 60, 0.4, 0])),
  ] },
  seasons: { secs: 6, says: [[0, 'This is a year at the beach'], [0.5, 'July pays for January']], cast: [...months(YEAR), p('palm', 34, ...pops(0.45, 54, 14)), p('coins', 30, [0, 60, 40, 0.3, 0], [0.55, 60, 40, 0.3, 0], [0.6, 60, 20, 1.1, 1], [0.76, 92, 60, 1, 1], [0.82, 92, 92, 1, 1], [1, 92, 92, 1, 1])] },
  shutter: { secs: 6, says: [[0, 'These months lose money'], [0.45, 'Pull the shutter down'], [0.68, 'No wages, and half the rent']], cast: [...months(YEAR), ...[0, 1, 10, 11].map((i) => p('shutter', 30, [0, 8 + i * 7.6, -30], [0.46, 8 + i * 7.6, -30], [0.56, 8 + i * 7.6, 104], [0.6, 8 + i * 7.6, 96], [0.64, 8 + i * 7.6, 104], [1, 8 + i * 7.6, 104])), tag('½ rent', 'plus', ...pops(0.72, 14, 60))] },
  board: { secs: 6, says: [[0, 'You get a chair and a vote'], [0.45, 'Every rent goes down']], cast: [p('handshake', 60, ...still(20, 70)), ...[0, 1, 2].map((i) => block('front small', 46, ...still(48 + i * 20, 82))), ...[0, 1, 2].map((i) => tag('−25%', 'plus', ...pops(0.46 + i * 0.08, 48 + i * 20, 36)))] },
  crown: { secs: 5, says: [[0, 'Everything he owned'], [0.5, 'Now pays you']], cast: [p('crown', 60, [0, 50, 60], [0.25, 50, 52, 1.05, 1, -3], [0.5, 50, 60], [0.75, 50, 52, 1.05, 1, 3], [1, 50, 60]), ...(['hotel', 'pier', 'flats'] as const).map((id, i) => p(id, 42, ...still([12, 88, 14][i]!, [36, 40, 98][i]!))), ...[0, 0.16, 0.32, 0.5, 0.66].map((t, i): Actor => block('bead in', 13, [0, 14, 40, 1, 0], [t, i % 2 ? 84 : 16, i % 3 ? 44 : 92, 1, 0], [t + 0.02, i % 2 ? 84 : 16, i % 3 ? 44 : 92, 1, 1], [t + 0.22, 50, 62, 1, 1], [t + 0.24, 50, 62, 0.3, 0]))] },
};

export const clip = (id: Unlock): string => {
  const x = CLIPS[id];
  return `<div class="clip" data-clip="${id}"><div class="k-set">${x.cast.map((a) => `<span style="--z:${a.size}px">${a.html}</span>`).join('')}<u></u></div><p class="k-says">${x.says.map(([, line]) => `<b>${line}</b>`).join('')}</p></div>`;
};

const frame = ([t, x, y, scale = 1, seen = 1, turn = 0]: Key): Keyframe => ({ offset: Math.min(1, t), opacity: seen, transform: `translate(${x}cqw, ${y}px) translate(-50%, -50%) rotate(${turn}deg) scale(${scale})`, easing: 'cubic-bezier(.4, .1, .4, 1)' });
const playing = new WeakSet<Element>();
/** Starts a clip that has just come on screen. `step` is called when each line first appears. */
export function roll(el: HTMLElement, step: () => void): void {
  if (playing.has(el)) return;
  playing.add(el);
  const x = CLIPS[el.dataset['clip'] as Unlock], delay = 900, timing: KeyframeAnimationOptions = { duration: x.secs * 1000, iterations: Infinity, delay, fill: 'backwards' }, runs: Animation[] = [];
  el.querySelectorAll<HTMLElement>('.k-set > span').forEach((node, i) => {
    const keys = x.cast[i]!.keys, last = keys.at(-1)!;
    runs.push(node.animate([...(keys[0]![0] > 0 ? [[0, ...keys[0]!.slice(1)] as Key] : []), ...keys, ...(last[0] < 1 ? [[1, ...last.slice(1)] as Key] : [])].map(frame), timing));
  });
  el.querySelectorAll('.k-says > b').forEach((node, i) => {
    const from = x.says[i]![0], to = x.says[i + 1]?.[0] ?? 1, on = { opacity: 1, transform: 'none' }, off = { opacity: 0, transform: 'translateY(9px) scale(.94)' };
    runs.push(node.animate([{ offset: 0, ...(i ? off : on) }, ...(i ? [{ offset: from, ...off }, { offset: from + 0.03, ...on }] : []), { offset: to - 0.02, ...on }, ...(to < 1 ? [{ offset: to, ...off, transform: 'translateY(-9px)' }, { offset: 1, ...off }] : [{ offset: 1, opacity: 0 }])], timing));
    if (!settings.calm) setTimeout(() => { if (el.isConnected) step(); }, delay + from * x.secs * 1000);
  });
  if (settings.calm) for (const a of runs) { a.pause(); a.currentTime = delay + x.secs * 930; }
}
