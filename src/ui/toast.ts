import { arrive, retire } from './morph';

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Small news that never interrupts: arrives at the top, one at a time, and leaves by itself. */
export class Toasts {
  private readonly waiting: string[] = [];
  private showing = false;
  constructor(private readonly host: HTMLElement) {}
  add(html: string): void { this.waiting.push(html); if (!this.showing) void this.run(); }
  private async run(): Promise<void> {
    this.showing = true;
    for (let html = this.waiting.shift(); html !== undefined; html = this.waiting.shift()) {
      this.host.innerHTML = html;
      const el = this.host.firstElementChild!;
      arrive(el);
      await wait(3180);
      await retire(el);
    }
    this.showing = false;
  }
}
