import { settings } from '../settings';

/** Small news that never interrupts: slides in at the top, one at a time, and leaves by itself. */
export class Toasts {
  private readonly waiting: string[] = [];
  private showing = false;
  constructor(private readonly host: HTMLElement) {}
  add(html: string): void { this.waiting.push(html); if (!this.showing) void this.run(); }
  private async run(): Promise<void> {
    this.showing = true;
    for (let html = this.waiting.shift(); html !== undefined; html = this.waiting.shift()) {
      this.host.innerHTML = html;
      const el = this.host.firstElementChild!, away = { transform: 'translateY(-140%)' }, here = { transform: 'none' };
      await el.animate([away, here, { ...here, offset: 0.92 }, away].map((k, i) => (i === 1 ? { ...k, offset: 0.09 } : k)), { duration: 3400, easing: settings.calm ? 'step-end' : 'cubic-bezier(.2,.9,.25,1)' }).finished;
      this.host.replaceChildren();
    }
    this.showing = false;
  }
}
