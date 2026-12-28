import { arrive, retire } from './morph';

interface News { html: string; said: () => void }

/** Small news that never interrupts: it waits until nothing else is open, comes one at a time, and makes room for whatever opens next. */
export class Toasts {
  private readonly waiting: News[] = [];
  private up: Element | null = null;
  private free = false;
  constructor(private readonly host: HTMLElement) {}
  add(html: string, said: () => void): void { this.waiting.push({ html, said }); this.next(); }
  room(free: boolean): void { this.free = free; if (free) this.next(); else if (this.up) this.leave(this.up); }
  private next(): void {
    if (!this.free || this.up) return;
    const news = this.waiting.shift();
    if (!news) return;
    this.host.innerHTML = news.html;
    const el = this.up = this.host.firstElementChild!;
    arrive(el); news.said();
    setTimeout(() => this.leave(el), 3180);
  }
  private leave(el: Element): void {
    if (this.up !== el || el.hasAttribute('data-leaving')) return;
    void retire(el).then(() => { this.up = null; this.next(); });
  }
}
