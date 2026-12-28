import type { CharacterId } from '../content/cast';

/** Nobody in this city speaks words, but you can tell who it is. `pitch` in Hz, `pace` in seconds per syllable, `swing` is how much they sing, and `vol` makes them all equally loud. */
export interface Voice { pitch: number; pace: number; swing: number; wave: OscillatorType; vol: number }
export const VOICES: Record<CharacterId, Voice> = {
  marge: { pitch: 205, pace: 0.115, swing: 0.16, wave: 'sawtooth', vol: 1.3 },
  penelope: { pitch: 235, pace: 0.1, swing: 0.08, wave: 'triangle', vol: 1.3 },
  lorraine: { pitch: 190, pace: 0.135, swing: 0.4, wave: 'sawtooth', vol: 0.9 },
  zane: { pitch: 150, pace: 0.07, swing: 0.3, wave: 'square', vol: 0.8 },
  chip: { pitch: 160, pace: 0.12, swing: 0.24, wave: 'sawtooth', vol: 0.8 },
  sal: { pitch: 92, pace: 0.15, swing: 0.18, wave: 'sawtooth', vol: 1.4 },
  toni: { pitch: 290, pace: 0.075, swing: 0.45, wave: 'square', vol: 0.3 },
  bloom: { pitch: 118, pace: 0.17, swing: 0.05, wave: 'sawtooth', vol: 1.6 },
  kiki: { pitch: 330, pace: 0.065, swing: 0.5, wave: 'triangle', vol: 0.4 },
  dev: { pitch: 140, pace: 0.105, swing: 0.2, wave: 'triangle', vol: 2.5 },
  rudy: { pitch: 128, pace: 0.085, swing: 0.5, wave: 'sawtooth', vol: 1.0 },
  edna: { pitch: 260, pace: 0.14, swing: 0.22, wave: 'triangle', vol: 0.5 },
  gil: { pitch: 175, pace: 0.09, swing: 0.32, wave: 'triangle', vol: 1.6 },
  morty: { pitch: 104, pace: 0.16, swing: 0.2, wave: 'triangle', vol: 2.5 },
  brenda: { pitch: 185, pace: 0.08, swing: 0.1, wave: 'square', vol: 0.6 },
  gus: { pitch: 98, pace: 0.12, swing: 0.34, wave: 'sawtooth', vol: 1.6 },
  priya: { pitch: 220, pace: 0.085, swing: 0.1, wave: 'triangle', vol: 1.0 },
  dale: { pitch: 122, pace: 0.21, swing: 0.1, wave: 'triangle', vol: 2.2 },
  quill: { pitch: 132, pace: 0.15, swing: 0.03, wave: 'sawtooth', vol: 1.3 },
  delphine: { pitch: 170, pace: 0.12, swing: 0.14, wave: 'sawtooth', vol: 0.8 },
  nell: { pitch: 180, pace: 0.11, swing: 0.28, wave: 'sawtooth', vol: 1.1 },
  skip: { pitch: 155, pace: 0.13, swing: 0.36, wave: 'triangle', vol: 2.2 },
  coco: { pitch: 300, pace: 0.09, swing: 0.3, wave: 'triangle', vol: 0.3 },
  bea: { pitch: 212, pace: 0.125, swing: 0.36, wave: 'sawtooth', vol: 1.0 },
  june: { pitch: 285, pace: 0.092, swing: 0.34, wave: 'triangle', vol: 0.32 },
  sterling: { pitch: 84, pace: 0.18, swing: 0.09, wave: 'sawtooth', vol: 1.4 },
};
