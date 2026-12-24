import type { Cue, Sound } from '../audio/sound';
import { VOICES } from '../audio/voices';
import type { Stage, View } from '../render/stage';
import { buzz, settings } from '../settings';
import type { SiteId, State } from '../sim/types';
import type { Curtain, Look } from './curtain';

export interface Studio { city: Stage; sound: Sound; curtain: Curtain }
/** One shot: what Marge says over it, how long it lasts, how it begins, and what happens at which second. With a `year`, it looks as old as that. A `prop` is held up in front of the camera (props.ts). */
export interface Shot { say: string; secs: number; year?: string; prop?: string; begin: () => void; cues?: [at: number, what: () => void][] }
/** A film: what has to be ready before the first shot, the shots, and maybe a last one that waits for you. */
export interface Reel { look: Look; ready: () => Promise<void>; shots: Shot[]; last?: Shot & { button: string; extra: string; kind: string } }

/** What can happen in a shot. */
export class Set {
  constructor(private readonly city: Stage, readonly sound: Sound) {}
  /** Eases from the first view to the last. With less motion, it stays at the last. */
  roll(secs: number, ...path: View[]): void { void this.city.roll(settings.calm ? [path.at(-1)!, path.at(-1)!] : path, secs); }
  /** The city as Morty knew it, with these stands lit. */
  then(s: State, lit: readonly SiteId[]): void { this.city.part(); this.city.past(s); this.light(s, lit); }
  /** The city as it is, with every light on. */
  now(s: State): void { this.city.part(); void this.city.lay(s); this.city.sync(s, false); this.light(s, s.shops.map((x) => x.site)); }
  private light(s: State, lit: readonly SiteId[]): void { this.city.hidePins(); for (const { site } of s.shops) this.city.power(site, lit.includes(site)); }
  /** Cuts to whoever is waiting. */
  meet(): void { this.city.meet(); }
  label(site: SiteId, text: string, look = ''): void { this.city.tag(site, `<b>${text}</b>`, `sign ${look}`); }
  hit(cue: Cue): void { this.sound.play(cue); this.city.jolt(); buzz('thud'); }
  open(site: SiteId, name: string): void { this.city.power(site, true); this.city.celebrate(site, 'sparks'); this.label(site, name); this.sound.play('ding'); }
  dark(site: SiteId): void { this.city.power(site, false); this.city.hidePins(); this.label(site, 'Closed', 'shut'); this.hit('slam'); }
  taken(site: SiteId): void { this.label(site, 'Worthington', 'taken'); this.hit('stamp'); }
  coins(site: SiteId): void { this.city.celebrate(site, 'jackpot'); this.sound.play('ching'); }
  people(on: boolean): void { this.city.people(on); }
  hidePins(): void { this.city.hidePins(); }
}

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

/** Shows a film. `before` clears the screen while the light changes, and `after` puts the game there once it is over. A tap goes on to the next shot. */
export async function show({ city, sound, curtain }: Studio, reel: Reel, before: () => void, after: () => Promise<void>): Promise<void> {
  const layer = document.createElement('div');
  layer.className = 'film';
  layer.innerHTML = `<i class="edge"><b class="year"></b></i><div class="prop"></div><footer><p aria-live="polite"></p>${reel.last ? `<button class="go">${reel.last.button}</button>` : ''}</footer><button class="jump">Skip</button>`;
  const part = <T extends HTMLElement>(what: string): T => layer.querySelector<T>(what)!, line = part('footer p');
  const frame = (): void => { city.rail = { left: 0, right: 0, top: 0, bottom: 0 }; city.roof = part('.edge').offsetHeight; city.floor = part('footer').offsetTop; };

  let onward = (): void => {}, skipped = false;
  layer.addEventListener('click', () => onward());
  part('.jump').addEventListener('click', () => { skipped = true; });
  const start = (shot: Shot): void => {
    city.cut();
    city.age(shot.year !== undefined); layer.classList.toggle('old', shot.year !== undefined);
    if (shot.year && part('.year').textContent !== shot.year) { part('.year').textContent = shot.year; sound.play('ratchet'); }
    part('.prop').innerHTML = shot.prop ?? ''; layer.classList.toggle('holding', shot.prop !== undefined);
    line.innerHTML = spoken(shot.say); shot.begin(); sound.talk(VOICES.marge, letters(shot.say), 0.25);
  };
  /** Lasts until the shot is over or somebody taps. The city keeps the time, so the film waits while nobody is looking. */
  const run = async (shot: Shot): Promise<void> => {
    const due = [...(shot.cues ?? [])]; let on = true;
    start(shot);
    await Promise.race([new Promise<void>((tapped) => { onward = tapped; }), city.tween(shot.secs, (k) => { while (on && due.length && due[0]![0] <= k * shot.secs) due.shift()![1](); })]);
    on = false;
  };

  const [first, ...rest] = reel.shots; let running: Promise<void> | null = null;
  await curtain.over(async () => {
    before(); sound.under(true); document.getElementById('curtain')!.before(layer); frame(); city.room = 0.7;
    await reel.ready();
    if (reel.look === 'light') running = run(first!); // the light opens on a film that is already going
  }, reel.look);
  await (running ?? run(first!));
  for (const shot of rest) if (!skipped) await run(shot);
  if (reel.last) {
    layer.classList.add('last', reel.last.kind); part('footer .go').insertAdjacentHTML('beforebegin', reel.last.extra); frame();
    start(reel.last); part('.go').focus({ preventScroll: true });
    const pressed = new Promise((done) => part('.go').addEventListener('click', done, { once: true })), due = [...(reel.last.cues ?? [])];
    void city.tween(reel.last.secs, (k) => { while (due.length && due[0]![0] <= k * reel.last!.secs) due.shift()![1](); });
    await pressed; due.length = 0; sound.play('open'); buzz('thud');
  }
  sound.shush();
  await curtain.over(() => { city.cut(); city.age(false); layer.remove(); sound.under(false); city.wrap(); return after(); }, reel.last?.kind === 'noted' ? 'coin' : 'light');
}
