import './chatter.css';
import type { Cue, Sound } from '../audio/sound';
import type { Voice } from '../audio/voices';
import { chatter, type Speaker } from '../content/chatter';
import { MOMENTS, type MomentId } from '../content/moments';
import type { Passerby, Stage } from '../render/stage';
import type { Who } from '../render/life';
import type { StreetMoment } from '../render/moments';
import { beginMoment, finishMoment, momentDue } from '../sim/moments';
import type { State } from '../sim/types';
import type { Bursts } from './burst';
import { money } from './format';

/** What the street needs to know about the game: whether it's just you and the city, something is open on top of it, or the city is busy with something else. */
export interface Eyes { state(): State; mood(): 'idle' | 'busy' | 'gone'; save(): void; reward(action: () => void): void }

const SPEAKER: Record<Exclude<Who, 'guest'>, Speaker> = { walker: 'person', kid: 'kid', line: 'line', sprinter: 'sprinter', bather: 'bather', driver: 'driver', dog: 'dog', cat: 'cat', bird: 'bird' };
const NOISE: Partial<Record<Speaker, Cue>> = { driver: 'honk', dog: 'woof', cat: 'meow', bird: 'coo' };
/** What you hear when one of these begins, and every time you tap it. */
const SOUNDS: Record<MomentId, [start: Cue, tap: Cue]> = {
  sausage: ['woof', 'woof'], balloons: ['squeak', 'squeak'], taxi: ['honk', 'pump'], busker: ['busk', 'coin'], wallet: ['step', 'sparkle'], boxes: ['bike', 'rattle'],
  hat: ['whoosh', 'whoosh'], kitten: ['meow', 'meow'], gull: ['gull', 'gull'], ball: ['boing', 'boing'], bottle: ['clink', 'clink'], crab: ['scuttle', 'scuttle'],
};
/** How many lines have to be said before one comes back. Then in seconds: how long a moment waits for you, and how quiet it has to be before one starts, and before somebody speaks up. */
const LATELY = 45, STAY = 28, SETTLE = 6, SHY = 14, CHATTY = [42, 80] as const;
const usd = (n: number): string => `$${n.toLocaleString('en-US')}`, between = (a: number, b: number): number => a + Math.random() * (b - a);
/** Everybody has a voice of their own. */
const voiceOf = (who: Speaker): Voice => { const deep = Math.random() < 0.5; return { pitch: (who === 'kid' ? 320 : deep ? 115 : 200) + Math.random() * 60, pace: who === 'kid' ? 0.07 : 0.095, swing: 0.3, wave: deep ? 'sawtooth' : 'triangle', vol: deep ? 0.6 : 0.8 }; };

/** The people in the street: they answer when you tap them, now and then they speak up themselves, and sometimes they need a hand. */
export class Street {
  private readonly lately: string[] = [];
  private quiet = 0; private speak = between(...CHATTY); private month = -1;
  private moment: { id: MomentId; show: StreetMoment; left: number; taps: number } | null = null;
  constructor(private readonly city: Stage, private readonly sound: Sound, private readonly pops: Bursts, private readonly eyes: Eyes) { city.onBeat = (dt) => this.beat(dt); }

  /** Somebody got tapped. */
  greet(who: Passerby): void { this.quiet = 0; who.body.hello(); this.chat(who, true); }
  /** You lend a hand. */
  help(): void {
    const m = this.moment; if (!m?.show.open) return;
    const { almost, thanks } = MOMENTS[m.id], last = m.taps === almost.length; this.quiet = 0;
    this.sound.play(SOUNDS[m.id][1]); m.show.tap(last); this.city.hush(true);
    if (!last) { this.city.say(almost[m.taps]!, m.show.top, 0, true); m.taps++; return; }
    let got = ''; this.eyes.reward(() => { const r = finishMoment(this.eyes.state(), m.id); got = 'cash' in r ? `+${usd(r.cash)}` : `Reputation +${r.points}`; });
    const at = this.city.onScreen(m.show.at); this.pops.at(at.x, at.y, got.startsWith('+') ? 'coins' : 'confetti');
    if (this.eyes.mood() === 'idle') this.city.say(thanks, m.show.top, 4.6, false, got);
  }

  /** Every frame the city is on screen. */
  private beat(dt: number): void {
    const mood = this.eyes.mood(), m = this.moment;
    if (mood === 'gone' && m) { this.moment = null; this.city.clearMoment(); }
    if (mood !== 'idle') { this.quiet = 0; this.city.hush(true); this.city.hush(false); return; }
    this.quiet += dt; this.speak -= dt;
    if (m) return this.wait(m, dt);
    const s = this.eyes.state();
    if (this.quiet > SETTLE && s.month !== this.month) { this.month = s.month; if (momentDue(s)) return this.begin(s); }
    if (this.speak < 0 && this.quiet > SHY) { this.speak = between(...CHATTY); const who = this.city.passerby(); if (who) this.chat(who, false); }
  }
  private begin(s: State): void {
    const id = beginMoment(s); this.eyes.save(); if (!id) return;
    this.city.hush(false); this.moment = { id, show: this.city.happen(id), left: STAY, taps: 0 }; this.sound.play(SOUNDS[id][0]);
  }
  /** The clock only runs while you can see it. */
  private wait(m: NonNullable<typeof this.moment>, dt: number): void {
    if (!m.show.open) { if (m.show.over) this.moment = null; return; }
    m.left -= dt; if (m.left < 0) { m.show.miss(); return this.city.hush(true); }
    if (!this.city.calling) this.city.say(m.taps ? MOMENTS[m.id].almost[m.taps - 1]! : MOMENTS[m.id].call.replace('{price}', money(MOMENTS[m.id].price?.(this.eyes.state()) ?? 0)), m.show.top, 0, true);
  }
  private chat({ body, near }: Passerby, aloud: boolean): void {
    if (body.who === 'guest') throw new Error('Guests only talk about their own trouble');
    const s = this.eyes.state(), who = SPEAKER[body.who], line = chatter({ s, who, shop: s.shops.find((x) => x.site === near) ?? null, raining: this.city.raining }, this.lately, Math.random());
    this.lately.push(line.id); if (this.lately.length > LATELY) this.lately.shift();
    this.city.say(line.text, body.top, 2 + line.text.length * 0.045); if (!aloud) return;
    const noise = who === 'bird' && s.city === 'costa' ? 'gull' : NOISE[who]; if (noise) this.sound.play(noise); else this.sound.talk(voiceOf(who), Math.min(40, line.text.length), 0.05);
  }
}
