import { settings } from '../settings';

/** What a finger can do with a menu: pull it down to put it away, and push its pages from side to side. */
interface Hands { close: (how: string) => void; page: (tab: string) => void; tick: () => void }
type Way = 'undecided' | 'down' | 'side' | 'theirs';

/** Past this it goes on by itself, however slowly you let go. */
const FAR = 0.26, FLICK = 0.55;
/** Pulling where there is nothing to pull gives a little, and less the further you go. */
const rubber = (d: number): number => Math.sign(d) * 46 * (1 - 1 / (Math.abs(d) / 90 + 1));

/** Menus follow your finger one to one, and carry on at the speed you let go of them. */
export function hands(host: HTMLElement, to: Hands): void {
  let menu: HTMLElement | null = null, way: Way = 'undecided', x0 = 0, y0 = 0, at = 0, then = 0, speed = 0, past = false;
  const pane = (): HTMLElement | null => menu!.querySelector('.pane'), scrim = (): HTMLElement | null => menu!.previousElementSibling as HTMLElement | null;
  const letGo = (el: HTMLElement): void => {
    const from = el.style.transform; el.style.transform = '';
    if (!settings.calm) el.animate([{ transform: from }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.3,1.5,.5,1)' });
  };
  host.addEventListener('touchstart', (e) => {
    const el = e.target as Element, t = e.touches[0]!;
    menu = e.touches.length === 1 && !el.closest('input') ? el.closest<HTMLElement>('.object:not([data-leaving]):not(.receipt)') : null;
    way = 'undecided'; x0 = t.clientX; y0 = t.clientY; at = 0; speed = 0; then = e.timeStamp; past = false;
  }, { passive: true });
  host.addEventListener('touchmove', (e) => {
    if (!menu || way === 'theirs') return;
    const t = e.touches[0]!, dx = t.clientX - x0, dy = t.clientY - y0, sheet = menu.querySelector('.sheet')!;
    if (way === 'undecided') {
      if (Math.hypot(dx, dy) < 7) return;
      const inside = sheet.contains(e.target as Node);
      way = Math.abs(dx) > Math.abs(dy) * 1.4 ? (menu.classList.contains('tabbed') ? 'side' : 'theirs') : inside && (sheet.scrollTop > 0 || dy < 0) ? 'theirs' : 'down';
      if (way === 'theirs') return;
      x0 = t.clientX; y0 = t.clientY; return e.preventDefault();
    }
    e.preventDefault();
    const now = way === 'down' ? (dy > 0 ? dy : rubber(dy)) : dx, dt = Math.max(1, e.timeStamp - then);
    speed = speed * 0.5 + ((now - at) / dt) * 0.5; at = now; then = e.timeStamp;
    if (way === 'side') { const tabs = [...menu.querySelectorAll('.tabs button')], i = tabs.findIndex((b) => b.classList.contains('on')), open = tabs[i - Math.sign(now)] !== undefined; pane()!.style.transform = `translateX(${open ? now * 0.8 : rubber(now)}px)`; return; }
    menu.style.transform = `translateY(${now}px)`;
    const k = Math.min(1, Math.max(0, now) / menu.offsetHeight), over = k > FAR; if (scrim()) scrim()!.style.opacity = String(1 - k);
    if (over !== past) { past = over; to.tick(); }
  }, { passive: false });
  const done = (): void => {
    if (!menu) return;
    const m = menu, going = way; menu = null;
    if (going === 'down') {
      if (at > 0 && (at / m.offsetHeight > FAR || speed > FLICK)) { m.dataset['leave'] = 'flung'; return to.close((m.previousElementSibling as HTMLElement).dataset['do']!); }
      letGo(m); const s = m.previousElementSibling as HTMLElement | null; if (s) s.style.opacity = '';
    }
    if (going === 'side') {
      const p = m.querySelector<HTMLElement>('.pane')!, tabs = [...m.querySelectorAll<HTMLElement>('.tabs button')], i = tabs.findIndex((b) => b.classList.contains('on')), step = at < 0 ? 1 : -1;
      if (tabs[i + step] && (Math.abs(at) > m.offsetWidth * FAR || Math.abs(speed) > FLICK)) {
        to.page(tabs[i + step]!.dataset['do']!.split(':')[1]!);
        if (!settings.calm) m.querySelector('.pane:last-of-type')!.animate([{ transform: `translateX(${step * 34}%)`, opacity: 0.2 }, { transform: `translateX(${step * -2}%)`, opacity: 1, offset: 0.65 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,.8,.3,1)' });
      } else letGo(p);
    }
  };
  host.addEventListener('touchend', done); host.addEventListener('touchcancel', done);
}
