/** One tune, eight arrangements. It starts on a bucket and a borrowed harmonica, and ends on a pier with the whole beach in the band. */
export interface Band { c: BaseAudioContext; out: AudioNode; hiss: AudioBuffer }
/** The band, at the volume that makes every chapter equally loud. */
export type Mixed = Band & { mix: number };
export interface Note { at: number; len: number; vol: number; type?: OscillatorType; /** Seconds to reach full volume. */ soft?: number; /** Muffles everything above this, in Hz. */ cut?: number; /** Where the pitch slides to. */ to?: number; /** Vibrato, in cents. */ shake?: number; tune?: number }

export const NOTE = (n: number): number => 440 * 2 ** ((n - 69) / 12);

function note(b: Mixed, midi: number, n: Note): void { sing(b, NOTE(midi), n); }
export function sing({ c, out, mix }: Mixed, freq: number, { at, len, vol: asked, type = 'triangle', soft = 0.008, cut, to = freq, shake, tune = 0 }: Note): void {
  const o = c.createOscillator(), g = c.createGain(), end = at + len, vol = asked * mix;
  o.type = type; o.detune.value = tune; o.frequency.setValueAtTime(freq, at); o.frequency.exponentialRampToValueAtTime(to, end);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + Math.min(soft, len * 0.4)); g.gain.setTargetAtTime(vol * 0.7, at + soft, len * 0.4); g.gain.setTargetAtTime(0.0001, at + len * 0.72, len * 0.09);
  if (cut === undefined) o.connect(g); else { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 0.7; o.connect(f).connect(g); }
  if (shake) { const v = c.createOscillator(), d = c.createGain(); v.frequency.value = 5.3; d.gain.setValueAtTime(0, at); d.gain.linearRampToValueAtTime(shake, at + Math.min(0.35, len * 0.6)); v.connect(d).connect(o.detune); v.start(at); v.stop(end + 0.05); }
  g.connect(out); o.start(at); o.stop(end + 0.05);
}
function hit({ c, out, hiss, mix }: Mixed, at: number, len: number, vol: number, freq: number, q = 0.8): void {
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = hiss; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol * mix, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  s.connect(f).connect(g).connect(out); s.start(at, Math.random() * 0.5, len);
}

/** A note that is struck and left to ring is a few pure tones: times the pitch, how loud, seconds to bloom, seconds to fade. */
type Tones = [times: number, vol: number, bloom: number, fade: number][];
/** A steel pan: the note, its octave and its twelfth, and a clang that is gone at once. Two octaves a hair apart are the shimmer. */
const PAN: Tones = [[1, 0.5, 0.002, 0.34], [2, 0.32, 0.006, 0.22], [2.008, 0.18, 0.02, 0.3], [3.01, 0.08, 0.004, 0.12], [3.98, 0.18, 0.009, 0.05], [5.33, 0.06, 0.002, 0.04]];
/** A nylon string, plucked where a guitar has its hole. */
const NYLON: Tones = Array.from({ length: 12 }, (_, i) => [i + 1, Math.sin((i + 1) * 0.7) / (i + 1), 0.001, 0.24 / (i + 1)]);
const drawn = new Map<Tones, AudioBuffer>();
/** Works out C5 once. Every other note is the same C5, played faster or slower. */
function draw(c: BaseAudioContext, tones: Tones): AudioBuffer {
  const rate = 24000, buf = c.createBuffer(1, rate * 3, rate), d = buf.getChannelData(0);
  for (const [times, vol, bloom, fade] of tones) for (let i = 0; i < Math.min(d.length, rate * fade * 8); i++) { const t = i / rate; d[i]! += vol * (1 - Math.exp(-t / bloom)) * Math.exp(-t / fade) * Math.sin(2 * Math.PI * NOTE(72) * times * t); }
  drawn.set(tones, buf); return buf;
}
/** Starts a touch sharp, as anything does when you hit it, and has died away after `ring` seconds. */
function strike({ c, out, mix }: Mixed, tones: Tones, midi: number, at: number, vol: number, ring: number): void {
  const s = c.createBufferSource(), g = c.createGain(), rate = NOTE(midi) / NOTE(72);
  s.buffer = drawn.get(tones) ?? draw(c, tones); s.playbackRate.setValueAtTime(rate * 1.012, at); s.playbackRate.exponentialRampToValueAtTime(rate, at + 0.05);
  g.gain.setValueAtTime(vol * mix, at); g.gain.setTargetAtTime(0, at + ring / 2, ring / 8);
  s.connect(g).connect(out); s.start(at); s.stop(at + ring);
}

interface Bar { chord: number[]; root: number; tune: [beat: number, note: number, length: number][] }
/** When you're rich the tune is in F. */
const MAJOR: Bar[] = [
  { chord: [57, 60, 62, 65], root: 41, tune: [[0, 72, 0.9], [1, 69, 0.6], [1.66, 72, 0.3], [2, 74, 1.6]] },
  { chord: [54, 57, 60, 62], root: 38, tune: [[0, 78, 1.4], [1.66, 76, 0.3], [2, 74, 1.6]] },
  { chord: [55, 58, 62, 65], root: 43, tune: [[0, 74, 0.6], [0.66, 70, 0.3], [1, 74, 0.9], [2, 77, 1.6]] },
  { chord: [52, 55, 58, 60], root: 36, tune: [[0, 76, 0.9], [1, 74, 0.6], [1.66, 72, 0.3], [2, 70, 1.4]] },
  { chord: [55, 57, 60, 64], root: 45, tune: [[0, 72, 0.9], [1, 76, 0.9], [2, 79, 1.6]] },
  { chord: [54, 57, 60, 62], root: 38, tune: [[0, 78, 0.6], [0.66, 76, 0.3], [1, 74, 0.9], [2, 72, 1.6]] },
  { chord: [55, 58, 62, 65], root: 43, tune: [[0, 70, 0.9], [1, 74, 0.6], [1.66, 77, 0.3], [2, 76, 0.9], [3, 74, 0.8]] },
  { chord: [57, 60, 62, 65], root: 41, tune: [[0, 72, 2.4]] },
];
/** When you're poor it's the same tune, but the floor under it is D minor. */
const FLOOR: [chord: number[], root: number][] = [[[57, 62, 65], 38], [[58, 62, 65], 46], [[55, 58, 62], 43], [[55, 58, 60], 36], [[57, 60, 64], 45], [[57, 62, 65], 41], [[55, 58, 62], 43], [[57, 62, 65], 38]];
const MINOR: Bar[] = MAJOR.map((b, i) => ({ chord: FLOOR[i]![0], root: FLOOR[i]![1], tune: i === 7 ? [[0, 74, 2.6]] : b.tune.map(([k, n, len]) => [k, n === 78 ? 77 : n, len]) }));

interface Part { b: Mixed; t: number; beat: number; bar: Bar; next: Bar; sung: boolean; count: number }
interface Style { bpm: number; bars: Bar[]; /** How much of the hall you hear. */ hall: number; mix: number; play: (p: Part) => void }

const walk = ({ b, t, beat, bar: { chord, root }, next }: Part, vol: number, type: OscillatorType, cut?: number): void =>
  [root, chord[1]! - 12, chord[2]! - 12, next.root + (next.root > root ? -1 : 1)].forEach((n, i) => note(b, n, { at: t + i * beat, len: beat * 0.9, vol, type, ...(cut === undefined ? {} : { cut }) }));

/** The beach doesn't swing: off-beats fall exactly halfway. */
const even = (k: number): number => Math.round(k * 2) / 2;
/** What the guitar plays when nobody is singing: [beat, which note of the chord]. */
const LICKS: [beat: number, note: number][][] = [[[0, 1], [0.5, 2], [1.5, 3], [3, 2]], [[0.5, 3], [1, 2], [2, 1], [2.5, 0]], [[0, 1], [0.5, 2], [1.5, 3], [3, 2]], [[0, 3], [1.5, 2], [2, 0]]];
/** The nearest note of the chord that is at least a third below. */
const under = (n: number, chord: number[]): number => Math.max(...chord.flatMap((x) => [x, x + 12]).filter((x) => x < n - 2));

export const STYLES: Style[] = [
  { // The Cart: a bucket, a tin, a guitar with three strings, and a harmonica.
    bpm: 74, bars: MINOR, hall: 0.05, mix: 1.35, play: ({ b, t, beat, bar: { chord, root, tune }, sung, count }) => {
      for (const k of count % 2 ? [0, 2] : [0, 1.66, 2]) { sing(b, 96, { at: t + k * beat, len: 0.26, vol: k === 1.66 ? 0.22 : 0.5, type: 'sine', to: 46 }); hit(b, t + k * beat, 0.05, 0.2, 420); }
      for (const k of [1, 3]) { hit(b, t + k * beat, 0.07, 0.2, 2700, 5); sing(b, 610, { at: t + k * beat, len: 0.09, vol: 0.035, type: 'square', to: 580 }); }
      for (const [k, n] of [[0, root + 12], [0.66, chord[1]!], [1.66, chord[2]!], [2.66, chord[0]!], [3.33, chord[1]!]] as const) note(b, n, { at: t + k * beat, len: 0.7, vol: 0.17, cut: 1300, tune: -9 });
      for (let i = 0; i < 5; i++) hit(b, t + Math.random() * 4 * beat, 0.012, 0.07, 5200);
      if (sung) for (const [k, n, len] of tune) for (const tuned of [-7, 6]) note(b, n, { at: t + k * beat, len: len * beat, vol: 0.075, type: 'sawtooth', soft: 0.06, cut: 1500, shake: 22, tune: tuned });
    } },
  { // The Hustle: a street band. Snaps, a real bass, a clarinet.
    bpm: 94, bars: MINOR, hall: 0.09, mix: 1.02, play: (p) => {
      const { b, t, beat, bar: { chord, tune }, sung } = p; walk(p, 0.4, 'triangle', 700);
      for (const k of [1, 3]) { hit(b, t + k * beat, 0.05, 0.3, 2300, 2.5); hit(b, t + k * beat + 0.012, 0.03, 0.16, 3100, 3); }
      for (let i = 0; i < 4; i++) for (const k of [0, 0.66]) hit(b, t + (i + k) * beat, 0.035, k ? 0.05 : 0.08, 7000);
      for (const k of [0.66, 2.66]) for (const n of chord) note(b, n, { at: t + k * beat, len: 0.2, vol: 0.085, cut: 2200 });
      if (sung) for (const [k, n, len] of tune) note(b, n, { at: t + k * beat, len: len * beat, vol: 0.13, type: 'square', soft: 0.03, cut: 1250, shake: 12 });
    } },
  { // Open for Business: the shop is busy, the radio is on, somebody is whistling.
    bpm: 104, bars: MAJOR, hall: 0.1, mix: 0.84, play: (p) => {
      const { b, t, beat, bar: { chord, tune }, sung } = p; walk(p, 0.42, 'sine');
      for (const [k, v] of [[1, 0.1], [1.66, 0.06], [3, 0.1]] as const) for (const n of chord) note(b, n, { at: t + k * beat, len: beat * 0.7, vol: v });
      for (let i = 0; i < 4; i++) { hit(b, t + i * beat, 0.05, 0.09, 8200); if (i % 2) { hit(b, t + (i + 0.66) * beat, 0.03, 0.07, 9200); hit(b, t + i * beat, 0.1, 0.14, 1900); } }
      if (sung) for (const [k, n, len] of tune) { note(b, n, { at: t + k * beat, len: len * beat, vol: 0.17, type: 'sine' }); note(b, n + 12, { at: t + k * beat, len: len * beat * 0.6, vol: 0.03, type: 'sine' }); }
    } },
  { // Big Money: the whole horn section, on salary.
    bpm: 118, bars: MAJOR, hall: 0.2, mix: 1, play: (p) => {
      const { b, t, beat, bar: { chord, tune }, sung, count } = p; walk(p, 0.42, 'triangle', 900);
      for (let i = 0; i < 4; i++) { hit(b, t + i * beat, 0.16, 0.08, 9000); if (i % 2) { hit(b, t + (i + 0.66) * beat, 0.1, 0.06, 9400); hit(b, t + i * beat, 0.09, 0.17, 2100); } else sing(b, 90, { at: t + i * beat, len: 0.16, vol: 0.3, type: 'sine', to: 48 }); }
      for (const k of count % 2 ? [0, 1.66] : [1.66, 3]) for (const n of chord) note(b, n, { at: t + k * beat, len: 0.2, vol: 0.05, type: 'sawtooth', soft: 0.014, cut: 2300 });
      if (sung) for (const [k, n, len] of tune) { note(b, n, { at: t + k * beat, len: len * beat, vol: 0.085, type: 'sawtooth', soft: 0.025, cut: 2600, shake: 9 }); note(b, n - 12, { at: t + k * beat, len: len * beat, vol: 0.07, type: 'sawtooth', soft: 0.03, cut: 1500 }); }
      else [0, 0.66, 1, 1.66, 2, 2.66].forEach((k, i) => note(b, chord[i % 4]! + 12 + (i > 3 ? 12 : 0), { at: t + k * beat, len: 0.4, vol: 0.075 }));
    } },
  { // The Good Life: strings, a harp, and nobody hitting anything.
    bpm: 78, bars: MAJOR, hall: 0.42, mix: 1.5, play: ({ b, t, beat, bar: { chord, root, tune }, sung, count }) => {
      for (const n of chord) for (const tuned of [-6, 6]) note(b, n, { at: t, len: beat * 4.6, vol: 0.026, type: 'sawtooth', soft: 0.6, cut: 1000, tune: tuned });
      note(b, root, { at: t, len: beat * 4.2, vol: 0.2, soft: 0.16, cut: 520, shake: 6 }); note(b, root + 7, { at: t + 2 * beat, len: beat * 2.2, vol: 0.09, soft: 0.2, cut: 520 });
      for (let i = 0; i < 8; i++) { const up = i < 5 ? i : 8 - i; note(b, chord[up % 4]! + 12 * Math.floor(up / 4) + 12, { at: t + (i / 2) * beat, len: 1.1, vol: 0.075 - i * 0.004 }); }
      if (count % 8 === 0) note(b, 96, { at: t, len: 2.2, vol: 0.03, type: 'sine' });
      for (const [k, n, len] of tune) if (sung) { note(b, n, { at: t + k * beat, len: len * beat * 1.12, vol: 0.075, type: 'sawtooth', soft: 0.1, cut: 2300, shake: 17 }); note(b, n - 12, { at: t + k * beat, len: len * beat * 1.12, vol: 0.05, type: 'sawtooth', soft: 0.12, cut: 1300, shake: 12 }); }
      else if (k % 1 === 0) note(b, n + 12, { at: t + k * beat, len: 1.3, vol: 0.06, type: 'sine' });
    } },
  { // The Sixth Shop: high summer. A steel pan, a nylon guitar, and nobody in a hurry.
    bpm: 104, bars: MAJOR, hall: 0.16, mix: 0.92, play: ({ b, t, beat, bar: { chord, root, tune }, next, sung, count }) => {
      for (const [k, n, len] of [[0, root, 1.4], [1.5, root + 7, 0.45], [2, root + 7, 1.4], [3.5, next.root + 7, 0.45]] as const) note(b, n, { at: t + k * beat, len: len * beat, vol: 0.4, cut: 600 });
      for (const k of count % 2 ? [1, 2.5, 3.5] : [0.5, 1.5, 3]) (k > 3 ? next.chord : chord).forEach((n, i) => strike(b, NYLON, n, t + k * beat + i * 0.009, 0.09, 0.42));
      for (let i = 0; i < 8; i++) hit(b, t + (i / 2) * beat, 0.06, i % 2 ? 0.12 : 0.06, 5200, 1.2);
      for (const k of count % 2 ? [1, 2.5] : [0, 1.5, 3]) hit(b, t + k * beat, 0.03, 0.24, 1900, 4);
      if (sung) for (const [k, n, len] of tune) { strike(b, PAN, n, t + even(k) * beat, 0.34, 1.3); if (count % 32 > 15 && len > 1.3) strike(b, PAN, under(n, chord), t + k * beat, 0.2, 1.3); }
      else { for (const [k, i] of LICKS[count % 4]!) strike(b, NYLON, chord[i]! + 12, t + k * beat, 0.3, 1.2); if (count % 2) for (const k of [3, 3.5]) strike(b, PAN, next.chord[k > 3 ? 3 : 2]! + 12, t + k * beat, 0.16, 1.2); }
    } },
  { // The Long Winter: the same town with nobody in it, and an accordion a long way off.
    bpm: 68, bars: MINOR, hall: 0.5, mix: 1.95, play: ({ b, t, beat, bar: { chord, root, tune }, sung, count }) => {
      strike(b, NYLON, root, t, 0.28, beat * 3.4);
      if (sung || count % 2 === 0) chord.forEach((n, i) => strike(b, NYLON, n, t + beat + i * 0.03, 0.08, beat * 2.8));
      if (sung) for (const [k, n, len] of tune) { note(b, n, { at: t + k * beat, len: len * beat, vol: 0.075, type: 'square', soft: 0.12, cut: 1000 }); note(b, n - 12, { at: t + k * beat, len: len * beat, vol: 0.05, type: 'sawtooth', soft: 0.14, cut: 700 }); }
      else for (const [k, n] of count % 2 ? [tune[0]!] : [tune[0]!, tune.at(-1)!]) strike(b, PAN, n, t + k * beat, 0.26, 3);
      if (sung && count % 2) strike(b, PAN, chord[0]! + 24, t + 3 * beat, 0.14, 3);
    } },
  { // Shop Six: the pier lights up, and the whole beach is in the band.
    bpm: 124, bars: MAJOR, hall: 0.18, mix: 0.92, play: (p) => {
      const { b, t, beat, bar: { chord, tune }, sung, count } = p; walk(p, 0.42, 'triangle', 900);
      const pans = (k: number, n: number, vol: number): void => { strike(b, PAN, n, t + k * beat, vol, 0.8); strike(b, PAN, under(n, chord), t + k * beat, vol * 0.7, 0.8); };
      const horns = (k: number, up = 0): void => chord.forEach((n, i) => note(b, i < up ? n + 12 : n, { at: t + k * beat, len: 0.19, vol: 0.075, type: 'sawtooth', soft: 0.014, cut: 2300 }));
      for (let i = 0; i < 8; i++) hit(b, t + (i / 2) * beat, 0.07, i % 2 ? 0.12 : 0.05, 6500, 2);
      for (const k of [1, 3]) { hit(b, t + k * beat, 0.012, 0.3, 1700, 1.5); hit(b, t + k * beat + 0.016, 0.1, 0.36, 1500, 1.2); sing(b, 90, { at: t + (k - 1) * beat, len: 0.16, vol: 0.32, type: 'sine', to: 48 }); }
      if (sung) { for (const [k, n] of tune) pans(even(k), n, 0.26); for (const k of count % 2 ? [3, 3.5] : [0, 1.5]) horns(k); }
      else if (count % 8 === 7) { horns(0); [72, 74, 77, 79, 81, 84, 86, 89].forEach((n, i) => strike(b, PAN, n, t + (2 + i / 4) * beat, 0.2 + i * 0.01, 0.45)); }
      else if (count % 2) [0, 0.5, 1.5, 3, 3.5].forEach((k, i) => horns(k, Math.max(0, i - 1)));
      else [0, 0.5, 1, 2, 2.5].forEach((k, i) => pans(k, chord[(count % 4 ? [3, 2, 1, 2, 0] : [1, 2, 3, 2, 3])[i]!]! + 12, 0.26));
    } },
];

/** Plays one bar and says how long it lasts. The tune sits out every other time round. */
export function playBar(b: Band, chapter: number, count: number, t: number): number {
  const s = STYLES[chapter]; if (!s) throw new Error(`No music for chapter ${chapter}`);
  const beat = 60 / s.bpm;
  s.play({ b: { ...b, mix: s.mix }, t, beat, bar: s.bars[count % 8]!, next: s.bars[(count + 1) % 8]!, sung: count % 16 < 8, count });
  return beat * 4;
}

/** The echo of a room about as grand as you are. */
export function echo(c: BaseAudioContext, seconds = 1.9): AudioBuffer {
  const buf = c.createBuffer(2, Math.round(c.sampleRate * seconds), c.sampleRate);
  for (const ch of [0, 1]) { const d = buf.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.2; }
  return buf;
}
