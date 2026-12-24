import type { Cue, Sound } from '../audio/sound';
import { pic } from './pictures';

/** The game's mark: a hot dog on a gold coin. */
export const COIN = `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="#b8760c"/><circle cx="50" cy="48" r="46" fill="#ffc531"/><circle cx="50" cy="48" r="37" fill="#ffdc70" stroke="#d98a0a" stroke-width="2.5"/><g transform="rotate(-24 50 48)"><rect x="19" y="37" width="62" height="24" rx="12" fill="#d98436"/><rect x="14" y="41" width="72" height="14" rx="7" fill="#e0452a"/><rect x="18" y="43" width="60" height="3.4" rx="1.7" fill="#ff8a68"/><rect x="21" y="50" width="58" height="12" rx="6" fill="#f3b45c"/><path d="M23 46q5-6 9 0t9 0 9 0 9 0 9 0 9 0" fill="none" stroke="#fff4dc" stroke-width="3.4" stroke-linecap="round"/></g></svg>`;

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const frame = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => r()));
/** Waits until what was just changed can be seen. */
export const shown = async (): Promise<void> => { await frame(); await frame(); };

/** How the screen is covered: the shop doors, blinds, a runaway hot dog, a metal shutter, a clapperboard, or just the coin. Most of the time the city simply melts into what comes next (Stage.cut), and only light passes over the screen. */
export type Look = 'light' | 'coin' | 'doors' | 'blinds' | 'dog' | 'drop' | 'clapper';
const LOOKS: Record<Look, { shut: [cue: Cue, at: number][]; open: Cue }> = {
  light: { shut: [['whoosh', 0]], open: 'sparkle' },
  coin: { shut: [['whoosh', 0]], open: 'sparkle' },
  doors: { shut: [['creak', 0], ['slam', 260]], open: 'ding' },
  blinds: { shut: [['ratchet', 0]], open: 'whoosh' },
  dog: { shut: [['boing', 0], ['whoosh', 80]], open: 'whoosh' },
  drop: { shut: [['rattle', 0], ['slam', 270]], open: 'rattle' },
  clapper: { shut: [['whoosh', 0], ['slap', 270]], open: 'whoosh' },
};

/** Covers the screen while the scene behind it changes. The coin keeps flipping even while the phone is busy. */
export class Curtain {
  busy = false;
  /** Resolves once you can see what is behind it. */
  lifted: Promise<void> = Promise.resolve();
  constructor(private readonly host: HTMLElement, private readonly sound: Sound) { host.innerHTML = `${'<b></b>'.repeat(5)}${'<u></u>'.repeat(3)}<em>${pic('hotdog')}</em><div class="flip">${COIN}</div><i></i>`; }
  private leaving = 0;
  async over(change: () => void | Promise<void>, look: Look = 'coin'): Promise<void> {
    if (this.busy) throw new Error('The curtain is already closed');
    this.busy = true;
    let lift = (): void => {};
    this.lifted = new Promise((r) => { lift = r; });
    clearTimeout(this.leaving); this.host.classList.remove('gone');
    this.host.dataset['look'] = look;
    this.host.getBoundingClientRect(); // takes its place at the edge before it starts to move
    this.host.classList.add('shut');
    for (const [cue, at] of LOOKS[look].shut) setTimeout(() => this.sound.play(cue), at);
    const light = look === 'light';
    if (!light) this.sound.hush();
    await wait(light ? 260 : 380);
    await Promise.all([change(), wait(light ? 0 : 620)]); // one full flip of the coin
    await shown();
    this.host.classList.replace('shut', 'gone');
    this.sound.play(LOOKS[look].open);
    if (!light) this.sound.swell();
    lift();
    await wait(380);
    this.busy = false;
    this.leaving = window.setTimeout(() => this.host.classList.remove('gone'), 700); // the last of the light goes by itself
  }
}
