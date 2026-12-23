/** One tune, five arrangements. It starts on a bucket and a borrowed harmonica, and ends with strings and a harp. */
export interface Band { c: BaseAudioContext; out: AudioNode; hiss: AudioBuffer }
/** The band, at the volume that makes every chapter equally loud. */
type Mixed = Band & { mix: number };
interface Note { at: number; len: number; vol: number; type?: OscillatorType; /** Seconds to reach full volume. */ soft?: number; /** Muffles everything above this, in Hz. */ cut?: number; /** Where the pitch slides to. */ to?: number; /** Vibrato, in cents. */ shake?: number; tune?: number }

export const NOTE = (n: number): number => 440 * 2 ** ((n - 69) / 12);

function note(b: Mixed, midi: number, n: Note): void { sing(b, NOTE(midi), n); }
function sing({ c, out, mix }: Mixed, freq: number, { at, len, vol: asked, type = 'triangle', soft = 0.008, cut, to = freq, shake, tune = 0 }: Note): void {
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
