import { settings } from '../settings';
import { rich } from './format';
import { boxOf, screenH, screenW } from './phone';
import { pic } from './pictures';

interface Box { left: number; top: number; right: number; bottom: number }
const GLIDE = 760, EDGE = 6;
/** Falls in, goes a little too far, and comes back. */
const settle = (k: number): number => 1 - Math.exp(-6.2 * k) * Math.cos(8.4 * k);

/** How far down its menu something is, however much the menu is still bouncing. */
const below = (el: HTMLElement, sheet: HTMLElement): number => { let y = -sheet.offsetTop - 12; for (let e: HTMLElement | null = el; e && e.contains(sheet) === false; e = e.offsetParent as HTMLElement | null) y += e === sheet ? sheet.offsetTop : e.offsetTop; return y; };
/** Marge's lamp: everything goes dark except one thing, the light closes in on it, and she says a line about it. Any tap turns it off, and still does what it was meant to. */
export class Spot {
  private lit: { target: HTMLElement; since: number } | null = null;
  constructor(private readonly host: HTMLElement) { addEventListener('pointerdown', () => { if (this.lit && performance.now() - this.lit.since > 500) this.off(); }, true); }

  on(selector: string, say: string): void {
    const target = document.querySelector<HTMLElement>(selector);
    if (!target) throw new Error(`Nothing on screen matches "${selector}"`);
    this.host.innerHTML = `<div class="beam"><i></i><i></i></div><div class="hey"><p>${rich(say)}</p>${pic('marge')}</div>`;
    const sheet = target.closest<HTMLElement>('.sheet'); if (sheet && sheet !== target) sheet.scrollTo({ top: below(target, sheet), behavior: settings.calm ? 'auto' : 'smooth' });
    const mine = this.lit = { target, since: performance.now() };
    const follow = (): void => { if (this.lit !== mine) return; if (!target.isConnected) return this.off(); this.place(target, (performance.now() - mine.since) / GLIDE); requestAnimationFrame(follow); };
    follow();
  }
  off(): void {
    this.lit = null;
    for (const el of this.host.children) void el.animate({ opacity: 0 }, { duration: 220, fill: 'forwards' }).finished.then(() => el.remove());
  }

  /** The part of the target you can see, with a little air around it, however the menu moves. */
  private seen(target: HTMLElement): Box {
    const r = boxOf(target), sheet = target.closest<HTMLElement>('.sheet'), v = sheet ? boxOf(sheet) : { left: 0, top: 0, right: screenW(), bottom: screenH() };
    return { left: Math.max(v.left + EDGE, r.left - 8), right: Math.min(v.right - EDGE, r.right + 8), top: Math.max(v.top + (sheet === target ? EDGE : 2), r.top - 8), bottom: Math.min(v.bottom - EDGE, r.bottom + 10) };
  }
  private place(target: HTMLElement, k: number): void {
    const beam = this.host.querySelector<HTMLElement>('.beam')!, hey = this.host.querySelector<HTMLElement>('.hey')!, to = this.seen(target), w = screenW(), h = screenH(), e = settings.calm || k >= 1.4 ? 1 : settle(k);
    const left = to.left * e - 40 * (1 - e), top = to.top * e - 40 * (1 - e), right = to.right * e + (w + 40) * (1 - e), bottom = to.bottom * e + (h + 40) * (1 - e);
    Object.assign(beam.style, { transform: `translate(${left}px, ${top}px)`, width: `${right - left}px`, height: `${bottom - top}px`, opacity: String(Math.min(1, k * 3)) });
    const above = to.top - hey.offsetHeight - 14; // she stands on whatever she points at, or under it when there is no room
    hey.style.top = `${above > 70 ? above : Math.min(h - hey.offsetHeight - 12, to.bottom + 14)}px`;
  }
}
