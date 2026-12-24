import type { Cue, Sound } from '../audio/sound';
import { VOICES } from '../audio/voices';
import { LAST_LEVEL } from '../content/levels';
import type { Stage, View } from '../render/stage';
import { SPOT } from '../render/stalls';
import { buzz, settings } from '../settings';
import { newGame } from '../sim/game';
import type { SiteId, State } from '../sim/types';
import type { Curtain } from './curtain';

interface Studio { city: Stage; sound: Sound; curtain: Curtain }
/** One shot: what Marge says over it, how long it lasts, how it begins, and what happens at which second. */
interface Shot { say: string; secs: number; begin: () => void; cues?: [at: number, what: () => void][] }

/** What Morty called his five shops, in the order he opened them. */
const FIVE = { corner: 'The Cart', station: 'The Kiosk', plaza: 'The Truck', stadium: 'The Stadium', diner: 'The Diner' } as const;
type Morty = keyof typeof FIVE;
const ALL = Object.keys(FIVE) as Morty[], LOST = ['station', 'plaza', 'stadium', 'diner'] as const;
const OCTOBER = 8, JANUARY = 11, MARCH = 1;

/** The city in some month long ago, with only these stands in it. Morty works at the cart himself. */
function past(month: number, sites: readonly Morty[], morty: boolean): State {
  const s = newGame(1, 0), cart = s.shops[0]!;
  return { ...s, month, phase: 'plan', event: null, level: LAST_LEVEL, shops: sites.map((site) => ({ ...cart, site, staff: morty ? 1 : 0, looks: morty ? 1 : 0 })) };
}

/** The whole neighborhood, from the side where the five stands are closest together. */
const wide = (hour: number, across = 50, turn = 1.12): View => ({ at: [-0.6, 2, -3.8], turn, pitch: 0.6, fov: 30, across, hour });
/** Over the rooftops, on the way from one stand to the next. */
const above = (site: Morty, hour: number, across: number): View => ({ at: [SPOT[site].x, 3, SPOT[site].z], turn: 0.95, pitch: 0.92, fov: 32, across, hour });
/** Down on the pavement, right in front of a stand. */
const close = (site: Morty, hour: number, across: number, turn = 0.95): View => ({ at: [SPOT[site].x, 3.6, SPOT[site].z], turn, pitch: 0.2, fov: across > 12 ? 62 : 46, across, hour }); // a wide lens for the diner, or the camera would be standing inside the houses across the street

/** The words arrive one by one, about as fast as Marge says them. */
function spoken(text: string): string {
  let loud = false;
  return text.split(' ').map((word, n) => {
    const stars = word.split('*').length - 1, shout = loud || stars > 0;
    if (stars % 2) loud = !loud;
    return `<span${shout ? ' class="loud"' : ''} style="--n:${n}">${word.replaceAll('*', '')}</span>`;
  }).join(' ');
}
/** What Marge would have to say out loud. */
const letters = (text: string): number => text.replaceAll('*', '').length;

/**
 * The opening film: Morty's five shops, how he lost four, and why you are here. `before` clears the screen behind the curtain, and `after` puts the game
 * there once the player has pressed the button.
 */
export async function playFilm({ city, sound, curtain }: Studio, before: () => void, after: () => Promise<void>): Promise<void> {
  const layer = document.createElement('div');
  layer.className = 'film';
  layer.innerHTML = '<i class="edge"></i><i class="dip"></i><footer><p aria-live="polite"></p><button class="go">Win them back</button></footer><button class="jump">Skip</button>';
  const part = <T extends HTMLElement>(what: string): T => layer.querySelector<T>(what)!, line = part('footer p');
  const frame = (): void => { city.rail = { left: 0, right: 0, top: 0, bottom: 0 }; city.roof = part('.edge').offsetHeight; city.floor = part('footer').offsetTop; };

  // ---- what can happen in a shot ----
  /** Eases from the first view to the last. With less motion, it stays at the last. */
  const roll = (secs: number, ...path: View[]): void => { void city.roll(settings.calm ? [path.at(-1)!, path.at(-1)!] : path, secs); };
  const lay = (s: State, lit: readonly SiteId[]): void => { city.sync(s, false); city.hidePins(); for (const { site } of s.shops) city.power(site, lit.includes(site)); };
  const label = (site: SiteId, text: string, look = ''): void => city.tag(site, `<b>${text}</b>`, `sign ${look}`);
  const hit = (cue: Cue): void => { sound.play(cue); city.jolt(); buzz(25); };
  const open = (site: Morty): void => { city.power(site, true); city.celebrate(site, 'sparks'); label(site, FIVE[site]); sound.play('ding'); };
  /** Straight to a stand that is still open, and out go the lights. */
  const lose = (site: Exclude<Morty, 'corner'>): void => { city.hidePins(); label(site, FIVE[site]); const across = { station: 9, plaza: 11, stadium: 9, diner: 15 }[site]; roll(1.2, close(site, 20.9, across), close(site, 20.9, across * 0.93)); };
  const dark = (site: Morty): void => { city.power(site, false); city.hidePins(); label(site, 'Closed', 'shut'); hit('slam'); };

  const shots: Shot[] = [
    {
      say: 'Your uncle *Morty* had *five* hot dog shops.', secs: 7,
      begin: () => { lay(past(OCTOBER, ALL, true), []); city.people(true); sound.listen('calm', 'inside'); roll(7, wide(18.7), above('corner', 18.9, 15), above('station', 19, 16), above('plaza', 19.1, 16), above('stadium', 19.2, 16), above('diner', 19.3, 18), wide(19.4)); },
      cues: ALL.map((site, i) => [1.4 + i, () => open(site)]),
    },
    { say: 'He also had a partner. *Worthington*. Lovely\u00a0smile. Lovely\u00a0pen.', secs: 4.4, begin: () => { city.meet(); sound.play('spooky'); }, cues: [[2.6, () => sound.play('sparkle')]] },
    {
      say: 'One bad winter, and one page Morty never read.', secs: 5,
      begin: () => { city.part(); lay(past(JANUARY, ALL, true), ALL); city.people(false); sound.turnPage(6, 1); sound.listen('calm', 'winter shore'); sound.play('storm'); lose(LOST[0]!); },
      cues: LOST.flatMap((site, i): [number, () => void][] => [[0.05 + i * 1.2, () => lose(site)], [0.7 + i * 1.2, () => dark(site)]]),
    },
    {
      say: '*The Worthingtons* took *four* of his five.', secs: 3.6,
      begin: () => { lay(past(JANUARY, ['corner'], true), ['corner']); city.people(false); roll(5, wide(20.9, 47), wide(21, 52)); },
      cues: [...LOST.map((site, i): [number, () => void] => [0.4 + i * 0.35, () => { label(site, 'Worthington', 'taken'); hit('stamp'); }]), [2, () => { label('corner', FIVE.corner); sound.play('ding'); }]],
    },
    { say: 'He kept the *cart*. He ran it until the day he died.', secs: 4.4, begin: () => { lay(past(JANUARY, ['corner'], true), ['corner']); city.people(false); roll(6, close('corner', 22, 11, 1.1), close('corner', 22.4, 7.5)); } },
    {
      say: 'He left it to *you*, and the *$12,000* he still owed on it.', secs: 4.6,
      begin: () => { lay(past(MARCH, ['corner'], false), []); city.people(false); sound.turnPage(0, 1); sound.listen('calm', 'inside'); roll(5, close('corner', 29.6, 7.5), close('corner', 34, 8.5, 0.8)); },
      cues: [[0.9, () => label('corner', 'Closed', 'shut')]],
    },
    {
      say: 'Morty\u00a0had\u00a0five\u00a0shops. The\u00a0Worthingtons\u00a0took\u00a0four. *You\u00a0have\u00a0the\u00a0cart.*', secs: 0,
      begin: () => {
        lay(past(MARCH, ['corner'], false), []); city.people(false); sound.turnPage(0, 1); sound.listen('calm', 'inside'); layer.classList.add('last'); frame();
        layer.insertAdjacentHTML('beforeend', '<div class="note"><div><p>Win them back,</p></div><div><p>kid.</p><b>Morty</b></div></div>');
        roll(8, close('corner', 34, 9, 0.8), close('corner', 34.4, 8, 0.9)); sound.play('paper'); part('.go').focus({ preventScroll: true });
      },
    },
  ];

  // ---- showing it ----
  let onward = (): void => {}, skipped = false;
  layer.addEventListener('click', () => onward());
  part('.jump').addEventListener('click', () => { skipped = true; });
  const start = (shot: Shot): void => {
    part('.dip').animate([{ opacity: 1 }, { opacity: 0 }], 420);
    line.innerHTML = spoken(shot.say); shot.begin(); sound.talk(VOICES.marge, letters(shot.say), 0.25);
  };
  /** Lasts until the shot is over or somebody taps. The city keeps the time, so the film waits while nobody is looking. */
  const run = async (shot: Shot): Promise<void> => {
    const due = [...(shot.cues ?? [])]; let on = true;
    start(shot);
    await Promise.race([new Promise<void>((tapped) => { onward = tapped; }), city.tween(shot.secs, (k) => { while (on && due.length && due[0]![0] <= k * shot.secs) due.shift()![1](); })]);
    on = false;
  };

  await curtain.over(async () => {
    before(); sound.under(true); document.getElementById('curtain')!.before(layer); frame(); city.room = 0.7;
    await city.past(past(OCTOBER, ALL, true), 'sterling', 'office'); lay(past(OCTOBER, ALL, true), []); roll(0.1, wide(18.7), wide(18.7));
  }, 'clapper');
  const last = shots.pop()!;
  for (const shot of shots) if (!skipped) await run(shot);
  start(last);
  await new Promise((pressed) => part('.go').addEventListener('click', pressed, { once: true }));
  sound.shush(); sound.play('open'); buzz(30);
  await curtain.over(() => { layer.remove(); sound.under(false); city.wrap(); return after(); });
}
