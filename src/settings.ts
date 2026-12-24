import { store } from './store';

const KEY = 'going-concern-settings';
export interface Settings { music: number; effects: number; calm: boolean; saver: boolean; buzz: boolean }

const DEFAULTS: Settings = { music: 0.7, effects: 0.8, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, saver: false, buzz: true };
const read = (): Settings => { const raw = store.get(KEY); return raw === null ? DEFAULTS : (JSON.parse(raw) as Settings); };

/** What the player chose in Settings. One object, read by everything. */
export const settings: Settings = { ...read() };
export function saveSettings(): void { store.set(KEY, JSON.stringify(settings)); }
/** What every kind of moment feels like in your hand: milliseconds on, off, on, off. */
const FEEL = {
  tap: [8], tick: [14], rattle: [22, 30, 22, 30, 22], thud: [30], slam: [55], heart: [26, 90, 16],
  coin: [16, 45, 24], ching: [20, 50, 20, 50, 45], jackpot: [25, 35, 25, 35, 25, 35, 25, 60, 140], bad: [80, 60, 130], quake: [40, 30, 70, 30, 110, 30, 180],
} satisfies Record<string, number[]>;
export type Feel = keyof typeof FEEL;
/** Whether this browser lets a page move the phone at all. On an iPhone, none do. */
export const canBuzz = 'vibrate' in navigator;
export const buzz = (feel: Feel): void => { if (settings.buzz && canBuzz) navigator.vibrate(FEEL[feel]); };
