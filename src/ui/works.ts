import type { Sound } from '../audio/sound';
import { rich } from './format';
import { settings } from '../settings';

const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

/** The board on the fence. It counts the days while something behind it goes up. */
export function signboard(host: HTMLElement, name: string, days: number): { day(k: number): void; done(): void } {
  let el: HTMLElement | null = null, shown = 0;
  return {
    day(k) {
      if (!el) { el = document.createElement('div'); el.className = 'site-sign'; el.innerHTML = `<b>${name}</b><span>Day <em class="num">1</em></span><i></i>`; host.append(el); }
      const now = Math.max(1, Math.ceil(k * days));
      if (now !== shown) { shown = now; el.querySelector('em')!.textContent = String(now); }
      el.querySelector('i')!.style.transform = `scaleX(${k})`;
    },
    done() { const old = el; el = null; if (old) void old.animate({ opacity: 0, transform: 'translate(-50%, 60px) rotate(4deg)' }, { duration: 320, easing: 'cubic-bezier(.5, 0, .9, .4)', fill: 'forwards' }).finished.then(() => old.remove()); },
  };
}

const SCISSORS = '<svg viewBox="0 0 120 80" aria-hidden="true"><g class="blade up"><path d="M58 38 L116 14 Q120 13 118 18 L64 46Z" fill="#dfe6ee" stroke="#232946" stroke-width="3" stroke-linejoin="round"/><circle cx="28" cy="58" r="15" fill="none" stroke="#f0452e" stroke-width="9"/><path d="M40 49 L62 40" stroke="#f0452e" stroke-width="10" stroke-linecap="round"/></g><g class="blade low"><path d="M58 42 L116 66 Q120 67 118 62 L64 34Z" fill="#f7fafd" stroke="#232946" stroke-width="3" stroke-linejoin="round"/><circle cx="28" cy="22" r="15" fill="none" stroke="#f0452e" stroke-width="9"/><path d="M40 31 L62 40" stroke="#f0452e" stroke-width="10" stroke-linecap="round"/></g><circle cx="61" cy="40" r="4" fill="#232946"/></svg>';

/** The ribbon is cut, and it's open. Stays until you tap it, or for a few seconds. */
export async function ribbon(host: HTMLElement, sound: Sound, x: { over: string; name: string; why: string }, cut: () => void): Promise<void> {
  const el = document.createElement('div');
  el.className = 'ribbon'; el.setAttribute('role', 'status');
  el.innerHTML = `<div class="tapes"><i></i><i></i><u></u>${SCISSORS}</div><div class="opens"><small>${x.over}</small><h2 aria-label="${x.name}">${x.name.split(' ').map((word) => `<span aria-hidden="true">${[...word].map((c) => `<b>${c}</b>`).join('')}</span>`).join(' ')}</h2><p>${rich(x.why)}</p></div>`;
  el.querySelectorAll<HTMLElement>('h2 b').forEach((b, i) => { b.style.animationDelay = `${1.02 + i * 0.035}s`; });
  host.append(el); sound.play('whoosh'); sound.play('drum');
  await wait(settings.calm ? 200 : 900);
  sound.play('slash'); sound.play('fanfare'); cut();
  await Promise.race([wait(4600), wait(500).then(() => new Promise<void>((done) => { el.addEventListener('click', () => done(), { once: true }); }))]);
  await el.animate({ opacity: 0 }, { duration: 320, easing: 'ease-in', fill: 'forwards' }).finished;
  el.remove();
}
