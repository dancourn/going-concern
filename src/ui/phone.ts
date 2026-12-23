import { store } from '../store';
import { COIN } from './curtain';
import { pic } from './pictures';

/** On a computer the game lives inside a phone you can launch it from. On a real phone, the real phone is the phone. index.html decides before the first frame. */
export const framed = document.documentElement.classList.contains('framed');
const phone = document.getElementById('phone')!, glassEl = document.getElementById('glass')!;

/** A point on the glass, in the phone's own pixels, however large the phone is drawn. */
export const glass = (at: { clientX: number; clientY: number }): { x: number; y: number } => { const r = glassEl.getBoundingClientRect(), k = glassEl.offsetWidth / r.width; return { x: (at.clientX - r.left) * k, y: (at.clientY - r.top) * k }; };
/** Where something is on the glass, in the phone's own pixels. */
export function boxOf(el: Element): { left: number; top: number; right: number; bottom: number; width: number; height: number } {
  const r = el.getBoundingClientRect(), a = glass({ clientX: r.left, clientY: r.top }), b = glass({ clientX: r.right, clientY: r.bottom });
  return { left: a.x, top: a.y, right: b.x, bottom: b.y, width: b.x - a.x, height: b.y - a.y };
}
export const screenW = (): number => glassEl.offsetWidth;
export const screenH = (): number => glassEl.offsetHeight;

const SEEN = 'going-concern-phone';
interface Joke { pic: string; name: string; says: string[] }
/** The rest of what's on this phone. None of it helps. */
const APPS: Joke[] = [
  { pic: 'coins', name: 'HotDogCoin', says: ['Your 41 million coins are worth lunch. Half a lunch.', 'Down 98% today. "Buy the dip," says Rudy, from a bus stop.'] },
  { pic: 'bank', name: 'Reluctant', says: ['We noticed you opened the app. Is everything all right?', 'Your balance is private, even from you. Please call us.'] },
  { pic: 'paper', name: 'Daily Grind', says: ['LOCAL PERSON LOOKS AT PHONE. Experts: "Common."', 'You have read your 1 free headline this month.'] },
  { pic: 'eye', name: 'Synrgy', says: ['Zane went live: "Why I fired my chair."', 'Zane endorsed you for: Breathing.'] },
  { pic: 'key', name: 'Lettr', says: ['Lorraine raised your rent to celebrate your birthday.', 'A cupboard near you is now a "studio".'] },
  { pic: 'butcher', name: 'Sal', says: ['Sal sent a photo of a pig. His name is Dennis.', 'Sal sent another photo. It is still Dennis.'] },
  { pic: 'lock', name: 'Willpower', says: ['Day 1 of not checking HotDogCoin. Again.'] },
];
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** The home screen, and the app that opens out of it. */
export class Phone {
  private readonly home = document.getElementById('home')!;
  private readonly told = new Map<string, number>();
  private banner = 0;
  onLeave: () => void = () => {};
  onReturn: () => void = () => {};

  constructor() {
    const app = (id: string, art: string, name: string): string => `<button class="app" data-app="${id}"><span>${art}</span>${name}</button>`;
    this.home.innerHTML = `<div class="when"><b></b><i></i></div><div class="apps">${APPS.map((a) => app(a.name, pic(a.pic), a.name)).join('')}</div>
<div class="dock">${app('game', COIN, 'Going Concern')}</div><div class="banner" role="status"></div>`;
    this.home.addEventListener('click', (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-app]'); if (b) this.tap(b); });
    phone.querySelector('.homebar')!.addEventListener('click', () => this.leave());
    const clock = (): void => { const now = new Date(), time = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/ [AP]M/, ''); for (const el of phone.querySelectorAll('.when b, .status time')) el.textContent = time; this.home.querySelector('.when i')!.textContent = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }); };
    clock(); setInterval(clock, 5000);
    const first = store.get(SEEN) === null;
    void wait(900).then(() => { if (!this.open) this.say('marge', 'Marge', first ? 'Your uncle left you something. It has wheels. Open **Going Concern**, dear.' : 'The cart is where you left it. So are the bills.'); });
  }

  get open(): boolean { return phone.classList.contains('open'); }
  /** Resolves the first time the game is launched. */
  launched(): Promise<void> { return new Promise((go) => { this.onReturn = go; }); }

  private tap(b: HTMLElement): void {
    const id = b.dataset['app']!;
    if (id === 'game') { store.set(SEEN, '1'); this.launch(b); return; }
    const joke = APPS.find((a) => a.name === id)!, n = this.told.get(id) ?? 0;
    this.told.set(id, n + 1);
    b.animate([{ transform: 'none' }, { transform: 'rotate(-6deg)' }, { transform: 'rotate(6deg)' }, { transform: 'rotate(-3deg)' }, { transform: 'none' }], 380);
    this.say(joke.pic, joke.name, joke.says[n % joke.says.length]!);
  }
  /** The app grows out of its icon. */
  private launch(from: Element): void {
    const r = boxOf(from.querySelector('span')!), app = document.getElementById('app')!;
    app.style.transformOrigin = `${r.left + r.width / 2}px ${r.top + r.height / 2}px`;
    this.hush();
    phone.classList.add('open');
    app.animate([{ transform: 'scale(.15)', opacity: 0, borderRadius: '90px' }, { opacity: 1, offset: 0.35 }, { transform: 'none', opacity: 1, borderRadius: '55px' }], { duration: 480, easing: 'cubic-bezier(.3,.9,.3,1)' }).addEventListener('finish', () => { if (this.open) this.home.style.visibility = 'hidden'; }); // nothing keeps moving behind the game
    this.onReturn();
  }
  private leave(): void {
    if (!this.open) return;
    this.onLeave();
    this.home.style.visibility = '';
    const app = document.getElementById('app')!;
    app.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.6 }, { transform: 'scale(.15)', opacity: 0 }], { duration: 360, easing: 'cubic-bezier(.4,0,.6,1)' }).addEventListener('finish', () => phone.classList.remove('open'));
  }
  private say(art: string, who: string, text: string): void {
    const el = this.home.querySelector('.banner')!, id = ++this.banner;
    el.innerHTML = `${pic(art)}<p><b>${who}</b>${text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')}</p>`;
    el.classList.remove('on'); void (el as HTMLElement).offsetWidth; el.classList.add('on');
    void wait(5200).then(() => { if (id === this.banner) this.hush(); });
  }
  private hush(): void { this.home.querySelector('.banner')!.classList.remove('on'); }
}
