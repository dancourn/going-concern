import { store } from './store';

const KEY = 'going-concern-settings';
export interface Settings { music: number; effects: number; calm: boolean; saver: boolean; buzz: boolean }

const DEFAULTS: Settings = { music: 0.7, effects: 0.8, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, saver: false, buzz: true };
const read = (): Settings => { const raw = store.get(KEY); return raw === null ? DEFAULTS : (JSON.parse(raw) as Settings); };

/** What the player chose in Settings. One object, read by everything. */
export const settings: Settings = { ...read() };
export function saveSettings(): void { store.set(KEY, JSON.stringify(settings)); }
/** A small tap you can feel, on phones that have it. */
export const buzz = (ms: number): void => { if (settings.buzz && 'vibrate' in navigator) navigator.vibrate(ms); };
