import { TIPS, TOUR, type Step, type Tip, type View } from '../content/guide';
import { isOpen } from '../content/levels';
import type { State } from '../sim/types';
import { store } from '../store';
import { rich } from './format';
import { boxOf, screenH } from './phone';
import { pic } from './pictures';

const KEY = 'going-concern-guide-2';
interface Progress { step: number; seen: string[] }

/** Marge: the first-month tour, and the tips after it. Remembers what this player has already been told. */
export class Guide {
  private progress: Progress;
  private view: View | null = null;
  private lit = ''; private spot = '';
  constructor(private readonly host: HTMLElement) {
    const raw = store.get(KEY);
    this.progress = raw === null ? { step: 0, seen: [] } : (JSON.parse(raw) as Progress);
    const follow = (): void => { this.place(); requestAnimationFrame(follow); }; requestAnimationFrame(follow);
  }
  private save(): void { store.set(KEY, JSON.stringify(this.progress)); }

  get touring(): boolean { return this.progress.step < TOUR.length; }
  get notebook(): Tip[] { return TIPS.filter((t) => this.progress.seen.includes(t.id)); }
  /** Marge keeps quiet in a month that already brought something new. */
  tip(s: State): Tip | null { return this.touring || s.phase !== 'plan' || s.leveled === s.month ? null : (TIPS.find((t) => !this.progress.seen.includes(t.id) && (t.needs === undefined || isOpen(s, t.needs)) && t.when(s)) ?? null); }
  /** Files the tip away in the notebook. */
  heard(id: string): void { this.progress.seen.push(id); this.save(); }

  next(): void { this.progress.step++; this.save(); this.show(this.view!); }
  /** Skips to the short version, so nobody starts without knowing how the game works. */
  skip(): void { this.progress.step = TOUR.length - 1; this.save(); this.show(this.view!); }
  replay(): void { this.progress.step = 0; this.save(); }

  /** While something is lit up, only that thing and Marge can be tapped. */
  allows(el: Element | null): boolean {
    const step = this.current;
    if (!step || step.free || el?.closest('#panel, .gear')) return true;
    return el !== null && (this.host.contains(el) || (step.target !== undefined && el.closest(step.target) !== null));
  }
  private get current(): Step | null { const step = TOUR[this.progress.step], v = this.view; return step && v && !v.busy && step.ready(v) ? step : null; }

  show(v: View): void {
    this.view = v;
    while (this.touring && !v.busy && TOUR[this.progress.step]!.done?.(v)) { this.progress.step++; this.save(); }
    const step = this.current, key = step ? String(this.progress.step) : '';
    if (key === this.lit) return;
    this.lit = key;
    this.spot = '';
    const last = this.progress.step === TOUR.length - 1;
    this.host.innerHTML = step ? `<div class="ring ${step.target ? '' : 'none'}"></div><div class="coach col">${pic('marge')}<div class="say"><p>${rich(step.say)}</p>${step.points ? `<ul>${step.points.map(([id, line]) => `<li>${pic(id)}<span>${rich(line)}</span></li>`).join('')}</ul>` : ''}<div class="row">${step.next ? `<button class="go" data-do="tournext">${step.next}</button>` : ''}${last ? '' : '<button class="skip" data-do="tourskip">Skip</button>'}</div></div></div>` : '';
  }
  /** Keeps the light on its target, which may be moving with the camera. */
  private place(): void {
    const step = this.current, ring = this.host.querySelector<HTMLElement>('.ring'), coach = this.host.querySelector<HTMLElement>('.coach');
    if (!step || !ring || !coach) return;
    const target = step.target ? document.querySelector(step.target) : null;
    ring.style.opacity = !step.target || target ? '1' : '0';
    const r = target ? boxOf(target) : null, tall = screenH(), now = `${r?.left} ${r?.top} ${r?.width} ${r?.height} ${tall}`;
    if (now === this.spot) return; // nothing moved
    this.spot = now;
    if (!r) { coach.style.top = `${Math.max(80, (tall - coach.offsetHeight) * (step.points ? 0.5 : 0.78))}px`; return; }
    const pad = 8, h = coach.offsetHeight, below = r.bottom + pad + 16;
    Object.assign(ring.style, { left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });
    coach.style.top = `${below + h < tall - 8 ? below : Math.max(8, r.top - pad - 16 - h)}px`;
  }
}
