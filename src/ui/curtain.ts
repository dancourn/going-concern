import type { Sound } from '../audio/sound';

/** The game's mark: a hot dog on a gold coin. */
export const COIN = `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="#b8760c"/><circle cx="50" cy="48" r="46" fill="#ffc531"/><circle cx="50" cy="48" r="37" fill="#ffdc70" stroke="#d98a0a" stroke-width="2.5"/><g transform="rotate(-24 50 48)"><rect x="19" y="37" width="62" height="24" rx="12" fill="#d98436"/><rect x="14" y="41" width="72" height="14" rx="7" fill="#e0452a"/><rect x="18" y="43" width="60" height="3.4" rx="1.7" fill="#ff8a68"/><rect x="21" y="50" width="58" height="12" rx="6" fill="#f3b45c"/><path d="M23 46q5-6 9 0t9 0 9 0 9 0 9 0 9 0" fill="none" stroke="#fff4dc" stroke-width="3.4" stroke-linecap="round"/></g></svg>`;

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const frame = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => r()));

/** Covers the screen while the scene behind it changes. The coin keeps flipping even while the phone is busy. */
export class Curtain {
  busy = false;
  constructor(private readonly host: HTMLElement, private readonly sound: Sound) { host.innerHTML = `<div class="flip">${COIN}</div><i></i>`; }
  async over(change: () => void | Promise<void>): Promise<void> {
    if (this.busy) throw new Error('The curtain is already closed');
    this.busy = true;
    this.host.classList.add('shut');
    this.sound.hush();
    await wait(300);
    await Promise.all([change(), wait(620)]); // one full flip of the coin
    await frame(); await frame(); // let the new scene draw once before showing it
    this.host.classList.remove('shut');
    this.sound.swell();
    await wait(260);
    this.busy = false;
  }
}
