import { settings } from '../settings';
import { boxOf, screenH, screenW } from './phone';

export type Pop = 'coins' | 'confetti' | 'dust' | 'touch' | 'flare';
interface Bit { x: number; y: number; vx: number; vy: number; spin: number; turn: number; life: number; size: number; color: string; pop: Pop }
interface Flight { x: number; y: number; tx: number; ty: number; bend: number; t: number; land: () => void }
const COLORS: Record<Pop, string[]> = { coins: ['#ffc531', '#ffd96e', '#f2a516'], confetti: ['#f0452e', '#ffc531', '#22b07d', '#3f8cff', '#fff4dc'], dust: ['#e9dcc0', '#cfc0a0'], touch: ['#fff', '#ffe9a8', '#ffc531'], flare: ['#ffd23a', '#ff6a8a', '#5ad1ff', '#8dffc9', '#ffffff', '#ff9a3d'] };
const FORCE: Record<Pop, { n: number; speed: number; pull: number; life: number }> = { coins: { n: 22, speed: 620, pull: 1500, life: 1.1 }, confetti: { n: 46, speed: 760, pull: 900, life: 1.7 }, dust: { n: 26, speed: 420, pull: 60, life: 0.7 }, touch: { n: 9, speed: 300, pull: 300, life: 0.38 }, flare: { n: 54, speed: 400, pull: 190, life: 1.25 } };

/** These go in every direction, the rest goes up. */
const ROUND: Pop[] = ['dust', 'touch', 'flare'];

/** Things that fly out of the menus. Draws only while something is in the air. */
export class Bursts {
  private readonly g: CanvasRenderingContext2D;
  private bits: Bit[] = [];
  private last = 0;
  private flights: Flight[] = [];
  constructor(private readonly canvas: HTMLCanvasElement) { this.g = canvas.getContext('2d')!; }

  /** Goes off once the thing is there: `data-lands` says how many milliseconds its entrance takes. */
  from(el: Element, pop: Pop): void { setTimeout(() => { const r = boxOf(el); this.at(r.left + r.width / 2, r.top + r.height / 2, pop); }, Number(el.getAttribute('data-lands'))); }
  at(x: number, y: number, pop: Pop): void {
    if (settings.calm) return;
    const f = FORCE[pop]; this.wake();
    for (let i = 0; i < f.n; i++) { const a = ROUND.includes(pop) ? Math.random() * 7 : -Math.PI / 2 + (Math.random() - 0.5) * 2.6, v = f.speed * (pop === 'flare' ? 0.8 + Math.random() * 0.25 - (i % 3 ? 0 : 0.35) : 0.35 + Math.random() * 0.65); this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, spin: (Math.random() - 0.5) * 16, turn: Math.random() * 7, life: f.life * (0.7 + Math.random() * 0.3), size: pop === 'dust' ? 14 + Math.random() * 22 : 7 + Math.random() * 6, color: COLORS[pop][i % COLORS[pop].length]!, pop }); }
  }
  /** Rockets over the city, one after another. `bang` is called as each one opens. */
  fireworks(n: number, bang: () => void): void {
    if (settings.calm) return;
    for (let i = 0; i < n; i++) setTimeout(() => { this.at(screenW() * (0.14 + Math.random() * 0.72), screenH() * (0.1 + Math.random() * 0.3), 'flare'); bang(); }, i * 260 + Math.random() * 130);
  }
  /** Coins falling from above, all over the screen. */
  rain(n: number): void {
    if (settings.calm || n === 0) return;
    this.wake();
    for (let i = 0; i < n; i++) this.bits.push({ x: Math.random() * screenW(), y: -20 - Math.random() * screenH() * 0.9, vx: (Math.random() - 0.5) * 60, vy: 160 + Math.random() * 200, spin: 6 + Math.random() * 10, turn: Math.random() * 7, life: 2.2, size: 7 + Math.random() * 7, color: COLORS.coins[i % 3]!, pop: 'coins' });
  }
  /** Coins that fly from one place to another, and say when they land. */
  fly(from: { x: number; y: number }, to: { x: number; y: number }, n: number, land: () => void): void {
    if (settings.calm) return;
    this.wake();
    for (let i = 0; i < n; i++) this.flights.push({ x: from.x + (Math.random() - 0.5) * 26, y: from.y + (Math.random() - 0.5) * 18, tx: to.x, ty: to.y, bend: (Math.random() - 0.5) * 170, t: -i * 0.09, land });
  }
  private get idle(): boolean { return this.bits.length === 0 && this.flights.length === 0; }
  private wake(): void {
    if (!this.idle) return;
    const d = Math.min(2, devicePixelRatio); this.canvas.width = screenW() * d; this.canvas.height = screenH() * d; this.g.setTransform(d, 0, 0, d, 0, 0); this.last = performance.now(); requestAnimationFrame((t) => this.tick(t));
  }
  private tick(now: number): void {
    const dt = Math.min(0.05, (now - this.last) / 1000), g = this.g; this.last = now; g.clearRect(0, 0, screenW(), screenH());
    for (const b of this.bits) {
      const f = FORCE[b.pop]; b.life -= dt; b.vy += f.pull * dt; const drag = b.pop === 'dust' ? 4 : b.pop === 'flare' ? 2.6 : 1.2; b.vx *= 1 - dt * drag; if (ROUND.includes(b.pop)) b.vy *= 1 - dt * drag; b.x += b.vx * dt; b.y += b.vy * dt; b.turn += b.spin * dt;
      g.save(); g.translate(b.x, b.y); g.globalAlpha = Math.min(1, Math.max(0, b.life * (b.pop === 'dust' ? 1 : 4))); g.fillStyle = b.color;
      if (b.pop === 'coins') { g.scale(Math.max(0.12, Math.abs(Math.cos(b.turn))), 1); g.beginPath(); g.arc(0, 0, b.size, 0, 7); g.fill(); g.lineWidth = 2; g.strokeStyle = '#b8760c'; g.stroke(); }
      else if (b.pop === 'confetti') { g.rotate(b.turn); g.scale(1, Math.cos(b.turn * 1.7)); g.fillRect(-b.size / 2, -b.size * 0.8, b.size, b.size * 1.6); }
      else if (b.pop === 'flare') { g.globalCompositeOperation = 'lighter'; g.strokeStyle = b.color; g.lineWidth = 2.6; g.lineCap = 'round'; g.globalAlpha = Math.min(1, b.life * 1.6) * (b.life < 0.5 ? 0.45 + Math.random() * 0.55 : 1); g.beginPath(); g.moveTo(0, 0); g.lineTo(-b.vx * 0.055, -b.vy * 0.055); g.stroke(); }
      else if (b.pop === 'touch') { g.beginPath(); g.arc(0, 0, b.size * 0.4, 0, 7); g.fill(); }
      else { g.globalAlpha *= 0.6; g.beginPath(); g.arc(0, 0, b.size, 0, 7); g.fill(); }
      g.restore();
    }
    this.bits = this.bits.filter((b) => b.life > 0);
    for (const f of this.flights) {
      f.t += dt / 0.72; if (f.t < 0) continue; if (f.t >= 1) { f.land(); continue; }
      const k = f.t * f.t * (3 - 2 * f.t), x = f.x + (f.tx - f.x) * k + Math.sin(k * Math.PI) * f.bend, y = f.y + (f.ty - f.y) * k - Math.sin(k * Math.PI) * 40;
      g.save(); g.translate(x, y); g.scale(Math.max(0.15, Math.abs(Math.cos(f.t * 11))), 1); g.beginPath(); g.arc(0, 0, 9 - k * 2, 0, 7); g.fillStyle = '#ffc531'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#b8760c'; g.stroke(); g.restore();
    }
    this.flights = this.flights.filter((f) => f.t < 1);
    if (!this.idle) requestAnimationFrame((t) => this.tick(t)); else g.clearRect(0, 0, screenW(), screenH());
  }
}
