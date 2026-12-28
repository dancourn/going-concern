import type { Mood } from '../sim/types';
import { settings } from '../settings';
import type { Voice } from './voices';
import { NOTE, STYLES, echo, playBar, sing, type Note } from './score';

/** Every sound is synthesized, so there are no audio files to load. */
export type Cue = 'honk' | 'woof' | 'meow' | 'coo' | 'squeak' | 'pump' | 'busk' | 'bike' | 'clink' | 'scuttle' | 'tap' | 'spot' | 'step' | 'slide' | 'coin' | 'stamp' | 'open' | 'bad' | 'paper' | 'month' | 'first' | 'vision' | 'voice' | 'level' | 'grow' | 'ching' | 'jackpot' | 'horn' | 'gull' | 'splash' | 'bell' | 'anchor' | 'lights' | 'flap' | 'storm' | 'heart' | 'verdict' | 'whoosh' | 'slap' | 'slam' | 'blip' | 'rattle' | 'shutter' | 'creak' | 'ratchet' | 'slash' | 'print' | 'boing' | 'skid' | 'notify' | 'spooky' | 'sizzle' | 'ding' | 'sparkle' | 'cheer' | 'aww' | 'drum' | 'fanfare' | 'bang' | 'tick';
/** Where you are standing, and so what you hear behind the music. */
export type Place = 'street' | 'inside' | 'shore' | 'winter shore' | 'sea';

/** The two notes your mouth makes for ah, eh, ee, oh and oo, in Hz. */
const VOWELS = [[730, 1090], [530, 1840], [310, 2100], [570, 840], [340, 900]] as const;

export class Sound {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private music!: GainNode;
  /** Fades the music under scene changes, on top of the volume setting. */
  private fader!: GainNode;
  private hiss!: AudioBuffer;
  /** How much of the room's echo is mixed in. */
  private hall!: GainNode;
  private bar = 0;
  private nextBar = 0;

  /** Browsers only allow audio after a touch, so every touch calls this. If nothing is really playing, it starts over with new speakers. */
  start(): void {
    this.wanted = true;
    if (!this.ctx || this.dead) this.build();
    else if (this.ctx.state !== 'running') this.allow(this.ctx.resume());
  }
  /** The player has tapped at least once, so the game may make noise. */
  private wanted = false;
  /** Time has stopped for these speakers. A phone does that for a call or another app, and sometimes still says they are playing. */
  private dead = false;
  private last = 0;
  private beat = 0;
  private build(): void {
    // An iPhone then plays this like a game: the switch on its side silences it, and lets it through again the moment it is flipped back.
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession; if (session) session.type = 'ambient';
    this.stop(); this.dead = false; this.last = -1;
    const c = (this.ctx = new AudioContext()), squash = c.createDynamicsCompressor();
    squash.connect(c.destination);
    this.out = c.createGain(); this.out.connect(squash);
    this.music = c.createGain(); this.fader = c.createGain(); this.fader.gain.value = 0;
    this.music.connect(this.fader).connect(squash);
    const room = c.createConvolver(); room.buffer = echo(c); this.hall = c.createGain(); this.hall.gain.value = STYLES[this.chapter]!.hall; this.fader.connect(room).connect(this.hall).connect(squash);
    this.level();
    this.hiss = c.createBuffer(1, c.sampleRate * 4, c.sampleRate);
    const d = this.hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.nextBar = c.currentTime + 0.1;
    this.arrive();
    this.fade(this.full, 0.08);
    this.compose();
    this.beat = window.setInterval(() => { this.dead = c.currentTime === this.last; this.last = c.currentTime; this.compose(); }, 300);
  }
  /** Applies the volumes from Settings. */
  level(): void { if (!this.ctx) return; const t = this.ctx.currentTime; this.out.gain.setTargetAtTime(settings.effects * 0.7, t, 0.03); this.music.gain.setTargetAtTime(settings.music * 0.3, t, 0.05); }
  hush(): void { this.fade(0, 0.12); }
  swell(): void { this.fade(this.full, 0.5); }
  /** How loud the music gets. It stays low while somebody tells a story. */
  private full = 1;
  under(story: boolean): void { this.full = story ? 0.4 : 1; }
  private fade(to: number, pace: number): void { if (this.ctx) this.fader.gain.setTargetAtTime(to, this.ctx.currentTime, pace); }
  /** Goes quiet while the game is in the background. The speakers are given back, because the ones you left behind can't be trusted when you return. */
  sleep(): void { this.stop(); }
  wake(): void { if (this.wanted && !this.ctx) this.build(); }
  private stop(): void { clearInterval(this.beat); void this.ctx?.close(); this.ctx = null; this.mouth = null; }
  /** The speakers aren't ours: a call, another app or the browser itself can refuse them for now. Then the game plays on in silence until the next tap. */
  private allow(asked: Promise<void>): void { asked.catch((e: DOMException) => { if (e.name !== 'InvalidStateError' && e.name !== 'NotAllowedError') throw e; }); }

  private tone(freq: number, at: number, len: number, vol: number, type: OscillatorType = 'triangle', to = freq): void {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, at); o.frequency.exponentialRampToValueAtTime(to, at + len);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g).connect(this.out); o.start(at); o.stop(at + len + 0.02);
  }
  private noise(at: number, len: number, vol: number, freq: number): void {
    const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.hiss; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    s.connect(f).connect(g).connect(this.out); s.start(at, Math.random() * 0.5, len);
  }
  private voice(freq: number, n: Note, out: AudioNode = this.out): void { sing({ c: this.ctx!, out, hiss: this.hiss, mix: 1 }, freq, n); }
  /** Noise that swells and sinks away: a wave, a gust, thunder. It is muffled above `low`, and above `high` at its loudest. `howl` makes it whistle, in dB. */
  private wash(at: number, rise: number, fall: number, vol: number, low: number, high: number, out: AudioNode = this.out, howl = 0): void {
    const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), top = at + rise, end = top + fall;
    s.buffer = this.hiss; s.loop = true; f.type = 'lowpass'; f.Q.value = howl; f.frequency.setValueAtTime(low, at); f.frequency.exponentialRampToValueAtTime(high, top); f.frequency.exponentialRampToValueAtTime(low, end);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, top); g.gain.exponentialRampToValueAtTime(0.0001, end);
    s.connect(f).connect(g).connect(out); s.start(at, Math.random() * 4); s.stop(end);
  }
  /** One long cry and two short ones, laughing. Each jumps up and then tumbles down. */
  private gull(at: number, vol: number, out: AudioNode = this.out): void {
    const c = this.ctx!;
    for (const [k, len, high] of [[0, 0.42, 1650], [0.52, 0.24, 1540], [0.8, 0.26, 1430]] as const) {
      const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), t = at + k;
      o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 2200; o.frequency.setValueAtTime(high * 0.6, t);
      for (const [when, pitch] of [[0.2, 1], [0.5, 0.88], [1, 0.52]] as const) o.frequency.exponentialRampToValueAtTime(high * pitch, t + when * len);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.2 * len); g.gain.exponentialRampToValueAtTime(0.001 * vol, t + len);
      o.connect(f).connect(g).connect(out); o.start(t); o.stop(t + len);
    }
  }

  /** An old cash register: the drawer slams, then the bell. */
  private till(t: number, loud: number): void { this.noise(t, 0.06, 0.4 * loud, 1800); this.tone(180, t, 0.09, 0.35 * loud, 'square', 90); for (const n of [88, 95, 100]) this.tone(NOTE(n), t + 0.09, 0.8, 0.1 * loud, 'sine'); }

  private mouth: GainNode | null = null;
  /** Whoever is talking has left the room. */
  shush(): void { if (this.mouth && this.ctx) this.mouth.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03); this.mouth = null; }
  /** Somebody says something of about this many letters. Returns how long they take, in seconds. */
  talk(v: Voice, letters: number, wait: number): number {
    const n = Math.min(13, Math.max(3, Math.round(letters / 9))), c = this.ctx;
    if (!c) return n * v.pace;
    this.shush();
    const mouthpiece = (this.mouth = c.createGain()); mouthpiece.gain.value = v.vol; mouthpiece.connect(this.out);
    let at = c.currentTime + wait;
    for (let i = 0; i < n; i++) {
      const o = c.createOscillator(), g = c.createGain(), len = v.pace * (0.7 + Math.random() * 0.5), mouth = VOWELS[Math.floor(Math.random() * VOWELS.length)]!, f = v.pitch * (1 + (Math.random() - 0.4) * v.swing) * (i === n - 1 ? 0.86 : 1);
      o.type = v.wave; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f * (0.9 + Math.random() * 0.16), at + len);
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.5, at + 0.014); g.gain.setValueAtTime(0.5, at + len * 0.6); g.gain.linearRampToValueAtTime(0, at + len);
      for (const [hz, q, vol] of [[mouth[0], 6, 1], [mouth[1], 9, 0.6]] as const) { const b = c.createBiquadFilter(), k = c.createGain(); b.type = 'bandpass'; b.frequency.value = hz; b.Q.value = q; k.gain.value = vol; o.connect(b).connect(k).connect(g); }
      g.connect(mouthpiece); o.start(at); o.stop(at + len + 0.02);
      at += len + (i % 5 === 4 ? v.pace * 0.9 : v.pace * 0.12);
    }
    return at - c.currentTime - wait;
  }

  play(cue: Cue): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    switch (cue) {
      case 'tap': { const n = NOTE([72, 74, 76, 79, 81][Math.floor(Math.random() * 5)]!); this.tone(n, t, 0.07, 0.15, 'triangle', n * 1.35); this.noise(t, 0.015, 0.14, 2600); break; }
      case 'tick': this.tone(1500, t, 0.025, 0.1, 'square', 1100); this.noise(t, 0.012, 0.3, 3000); break;
      case 'whoosh': this.wash(t, 0.1, 0.24, 0.42, 260, 2600); break;
      case 'slash': this.wash(t, 0.03, 0.2, 0.5, 900, 7000); this.tone(1900, t, 0.16, 0.05, 'sawtooth', 500); break;
      case 'slap': this.noise(t, 0.08, 0.9, 1500); this.tone(150, t, 0.12, 0.6, 'sine', 60); break;
      case 'slam': this.tone(110, t, 0.45, 1.3, 'sine', 38); this.noise(t, 0.22, 1.1, 300); this.noise(t, 0.04, 0.5, 1900); break;
      case 'step': this.tone(130, t, 0.07, 0.4, 'sine', 70); this.noise(t, 0.03, 0.22, 700); break;
      case 'rattle': for (let i = 0; i < 12; i++) this.noise(t + i * 0.026, 0.022, 0.16 + (i % 2) * 0.12, 1500 + Math.random() * 1200); this.tone(120, t + 0.3, 0.12, 0.4, 'sine', 60); break;
      case 'shutter': for (let i = 0; i < 34; i++) { const k = t + 0.95 * (i / 34) ** 1.25; this.noise(k, 0.03, 0.22 + Math.random() * 0.2, 1100 + i * 50); if (i % 4 === 0) this.tone(150 + i * 3, k, 0.05, 0.2, 'square', 90); } this.wash(t, 0.7, 0.5, 0.25, 120, 700); this.tone(80, t + 0.98, 0.4, 0.9, 'sine', 34); this.noise(t + 0.98, 0.14, 0.6, 800); break;
      case 'creak': for (let i = 0; i < 11; i++) this.tone(170 + i * 13 + Math.random() * 20, t + i * 0.036, 0.034, 0.09, 'sawtooth', 150 + i * 13); break;
      case 'ratchet': for (let i = 0; i < 8; i++) { this.noise(t + i * 0.042, 0.014, 0.32, 3200); this.tone(900 + i * 40, t + i * 0.042, 0.02, 0.05, 'square'); } break;
      case 'print': for (let i = 0; i < 15; i++) { this.noise(t + i * 0.028, 0.016, 0.45, 2400 + (i % 3) * 500); this.tone(310 + (i % 3) * 60, t + i * 0.028, 0.02, 0.04, 'square'); } break;
      case 'boing': this.tone(150, t, 0.15, 0.4, 'sine', 460); this.tone(460, t + 0.14, 0.18, 0.22, 'sine', 230); break;
      case 'skid': this.tone(1250, t, 0.34, 0.05, 'sawtooth', 820); this.noise(t, 0.34, 0.4, 2500); break;
      case 'notify': this.tone(NOTE(88), t, 0.12, 0.16, 'sine'); this.tone(NOTE(95), t + 0.11, 0.35, 0.16, 'sine'); for (let i = 0; i < 6; i++) this.tone(72, t + 0.02 + i * 0.05, 0.04, 0.22, 'square'); break;
      case 'spooky': this.tone(NOTE(74), t, 0.7, 0.1, 'sine', NOTE(81)); this.tone(NOTE(75), t + 0.3, 0.9, 0.08, 'sine', NOTE(69)); this.wash(t, 0.4, 0.8, 0.12, 200, 900, this.out, 10); break;
      case 'sizzle': for (let i = 0; i < 26; i++) this.noise(t + Math.random() * 0.6, 0.03, 0.12 + Math.random() * 0.2, 4500 + Math.random() * 2500); break;
      case 'ding': for (const [k, vol] of [[1, 0.13], [2.76, 0.05], [5.4, 0.02]] as const) { this.tone(NOTE(91) * k, t, 0.7, vol, 'sine'); this.tone(NOTE(87) * k, t + 0.13, 0.8, vol * 0.8, 'sine'); } break;
      case 'sparkle': [96, 100, 103, 108, 112].forEach((n, i) => this.tone(NOTE(n), t + i * 0.045, 0.35, 0.045, 'sine')); break;
      case 'cheer': this.wash(t, 0.35, 1.5, 0.26, 500, 2100); for (let i = 0; i < 60; i++) this.noise(t + Math.random() * 1.7, 0.028, 0.09 + Math.random() * 0.12, 1000 + Math.random() * 900); for (let i = 0; i < 6; i++) { const f = 300 + Math.random() * 380; this.voice(f, { at: t + Math.random() * 0.4, len: 0.7, vol: 0.035, type: 'sawtooth', soft: 0.1, cut: 1500, to: f * 1.25 }); } break;
      case 'aww': [58, 57, 56, 55].forEach((n, i) => this.voice(NOTE(n), { at: t + i * 0.28, len: i === 3 ? 0.9 : 0.25, vol: 0.2, type: 'sawtooth', soft: 0.04, cut: 900, to: NOTE(n) * (i === 3 ? 0.93 : 0.99) })); break;
      case 'drum': for (let i = 0; i < 20; i++) this.noise(t + i * 0.031, 0.05, 0.12 + 0.045 * i, 420 + (i % 2) * 60); break;
      case 'fanfare': [[0, 67], [0.11, 67], [0.22, 67], [0.33, 72], [0.33, 76], [0.33, 79]].forEach(([k, n]) => this.voice(NOTE(n!), { at: t + k!, len: k === 0.33 ? 1 : 0.1, vol: 0.12, type: 'sawtooth', soft: 0.015, cut: 2600 })); this.tone(65, t + 0.33, 0.5, 0.7, 'sine', 42); this.noise(t + 0.33, 0.9, 0.16, 6000); break;
      case 'bang': this.tone(90, t, 0.4, 0.6, 'sine', 34); this.noise(t, 0.4, 0.6, 520); for (let i = 0; i < 12; i++) this.noise(t + 0.16 + Math.random() * 0.6, 0.02, 0.1, 3800 + Math.random() * 2500); break;
      case 'coin': { const n = 84 + Math.floor(Math.random() * 4) * 2; this.tone(NOTE(n), t, 0.07, 0.07, 'square'); this.tone(NOTE(n + 5), t + 0.055, 0.2, 0.06, 'square'); break; }
      case 'heart': this.tone(62, t, 0.14, 0.9, 'sine', 40); this.tone(54, t + 0.17, 0.16, 0.6, 'sine', 36); break;
      case 'verdict': this.tone(110, t, 1.2, 0.9, 'sine', 30); this.noise(t, 0.5, 0.5, 300); for (const n of [38, 50, 57, 62]) this.tone(NOTE(n), t + 0.06, 2.6, 0.09, 'triangle'); break;
      case 'stamp': this.tone(150, t, 0.16, 0.8, 'sine', 48); this.noise(t, 0.09, 0.5, 900); break;
      case 'open': [60, 64, 67, 72, 76].forEach((n, i) => this.tone(NOTE(n), t + i * 0.07, 0.4, 0.16)); this.tone(110, t, 0.3, 0.5, 'sine', 45); break;
      case 'bad': this.tone(196, t, 0.3, 0.16, 'sawtooth', 180); this.tone(147, t + 0.2, 0.55, 0.16, 'sawtooth', 110); break;
      case 'paper': this.noise(t, 0.16, 0.3, 3200); this.noise(t + 0.12, 0.12, 0.22, 4200); break;
      case 'month': this.noise(t, 0.05, 0.3, 5000); this.tone(NOTE(96), t + 0.08, 0.7, 0.16, 'sine'); this.tone(NOTE(88), t + 0.08, 0.7, 0.12, 'sine'); break;
      case 'ching': this.till(t, 1); break;
      case 'jackpot': this.till(t, 1.5); this.till(t + 0.26, 1.7); for (let i = 0; i < 22; i++) this.tone(NOTE(84 + Math.floor(Math.random() * 6) * 2), t + 0.5 + i * 0.05, 0.12, 0.045, 'square'); [60, 67, 72, 76, 79, 84].forEach((n) => this.tone(NOTE(n), t + 0.5, 1.5, 0.09)); this.tone(70, t + 0.26, 0.5, 0.7, 'sine', 38); break;
      case 'first': [72, 76, 79, 84, 88].forEach((n, i) => this.tone(NOTE(n), t + i * 0.09, 0.7, 0.13, 'sine')); break;
      case 'vision': this.tone(110, t, 0.6, 0.18, 'sawtooth', 880); this.tone(1760, t + 0.3, 0.5, 0.06, 'sine', 2200); break;
      case 'level': [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => this.tone(NOTE(n), t + i * 0.06, 0.5, 0.15, 'triangle')); [72, 76, 79].forEach((n) => this.tone(NOTE(n), t + 0.5, 1.1, 0.12)); this.noise(t + 0.5, 0.5, 0.12, 6500); break;
      case 'grow': this.tone(52, t, 1.1, 0.5, 'sine', 92); this.noise(t, 1, 0.16, 260); this.tone(70, t + 1.1, 0.28, 0.8, 'sine', 40); this.noise(t + 1.1, 0.16, 0.35, 700); break;
      case 'horn': [87.3, 130.2].forEach((f, i) => this.voice(f, { at: t + i * 0.07, len: 1.55, vol: 0.2, type: 'sawtooth', soft: 0.14, cut: 440, to: f * 0.985 })); break;
      case 'gull': this.gull(t, 0.07); break;
      case 'splash': this.wash(t, 0.08, 2.2, 0.6, 180, 1000); this.wash(t + 0.1, 0.2, 1.8, 0.13, 800, 3600); break;
      case 'bell': for (const s of [0, 0.45]) for (const [k, len, vol] of [[0.5, 1.8, 0.04], [1, 1.6, 0.13], [1.19, 1.1, 0.03], [2, 0.9, 0.06], [2.66, 0.5, 0.035], [4.2, 0.25, 0.02]] as const) this.tone(NOTE(84) * k, t + s, len, vol, 'sine'); break;
      case 'anchor': for (let i = 0; i < 19; i++) { const k = t + i * 0.048 + Math.random() * 0.02, loud = 0.6 + i / 30; this.noise(k, 0.04, 0.4 * loud, 2300); this.tone(1700 - i * 35 + Math.random() * 500, k, 0.06, 0.09 * loud, 'triangle'); } this.tone(95, t + 0.98, 0.5, 0.65, 'sine', 38); this.noise(t + 0.98, 0.3, 0.5, 320); break;
      case 'lights': [0, 0.28, 0.54, 0.78].forEach((k, i) => { this.noise(t + k, 0.06, 0.45, 1400); this.tone(150 + i * 25, t + k, 0.14, 0.45, 'sine', 60); }); [77, 81, 84, 86, 89, 93, 96, 98, 101].forEach((n, i) => this.tone(NOTE(n), t + 1 + i * 0.055, 0.9, 0.08, 'sine')); this.wash(t + 0.95, 0.5, 1, 0.04, 1500, 5000); break;
      case 'flap': for (let i = 0; i < 28; i++) this.noise(t + 0.7 * (i / 28) ** 1.3, 0.025, 0.25 + Math.random() * 0.25, 1300 + Math.random() * 1300); break;
      case 'storm': [0, 0.4, 0.95, 1.5].forEach((k, i) => this.wash(t + k, 0.15 + Math.random() * 0.2, 3 - k, 1.1 - i * 0.2, 70, 380 - i * 60)); break;
      case 'spot': [79, 83, 86, 91].forEach((n, i) => { this.tone(NOTE(n), t + i * 0.07, 0.5 - i * 0.06, 0.1, 'sine', NOTE(n)); this.tone(NOTE(n + 12), t + i * 0.07, 0.24, 0.03, 'triangle', NOTE(n + 12)); }); this.noise(t, 0.3, 0.05, 5200); break;
      case 'blip': this.tone(NOTE(84), t, 0.26, 0.09, 'sine', NOTE(84)); this.tone(NOTE(91), t + 0.05, 0.3, 0.05, 'sine', NOTE(91)); break;
      case 'slide': this.noise(t, 0.09, 0.12, 1900); this.tone(NOTE(76), t + 0.03, 0.08, 0.1, 'triangle', NOTE(81)); break;
      case 'honk': for (const [k, len] of [[0, 0.11], [0.17, 0.26]] as const) for (const f of [392, 494]) this.voice(f, { at: t + k, len, vol: 0.1, type: 'square', soft: 0.012, cut: 1500 }); break;
      case 'woof': for (const k of [0, 0.2]) { this.tone(430, t + k, 0.12, 0.22, 'sawtooth', 170); this.noise(t + k, 0.07, 0.3, 850); } break;
      case 'meow': this.voice(520, { at: t, len: 0.24, vol: 0.13, type: 'sawtooth', soft: 0.05, cut: 1700, to: 780 }); this.voice(780, { at: t + 0.22, len: 0.36, vol: 0.13, type: 'sawtooth', soft: 0.03, cut: 1500, to: 470 }); break;
      case 'coo': for (const [k, len, f] of [[0, 0.13, 400], [0.17, 0.3, 455], [0.5, 0.2, 390]] as const) this.voice(f, { at: t + k, len, vol: 0.2, type: 'sine', soft: 0.04, cut: 900, to: f * 0.94 }); for (let i = 0; i < 12; i++) this.noise(t + 0.1 + i * 0.05, 0.03, 0.22 - i * 0.014, 900 + (i % 2) * 500); break;
      case 'squeak': for (const k of [0, 0.13]) this.tone(900 + k * 1400, t + k, 0.1, 0.06, 'sawtooth', 1500 + k * 1500); this.noise(t, 0.2, 0.12, 2600); break;
      case 'pump': this.wash(t, 0.16, 0.12, 0.5, 500, 3800); this.tone(120, t + 0.24, 0.09, 0.5, 'sine', 62); break;
      case 'busk': [[0, 55], [0, 62], [0, 67], [0.22, 71], [0.36, 67], [0.5, 74], [0.72, 71], [0.86, 67], [1, 72], [1, 64]].forEach(([k, n]) => this.tone(NOTE(n!), t + k!, 0.7, 0.12, 'triangle')); break;
      case 'bike': for (const k of [0, 0.11, 0.34, 0.45]) { this.tone(NOTE(98), t + k, 0.24, 0.08, 'sine'); this.tone(NOTE(98) * 2.76, t + k, 0.12, 0.03, 'sine'); } break;
      case 'clink': for (const k of [1, 2.32, 4.25]) this.tone(1650 * k, t, 0.3 / k + 0.06, 0.1 / k, 'sine'); this.noise(t, 0.02, 0.25, 4500); break;
      case 'scuttle': for (let i = 0; i < 9; i++) this.tone(900 + (i % 3) * 260, t + i * 0.045, 0.022, 0.09, 'square', 620); break;
      case 'voice': for (let i = 0; i < 5; i++) this.tone(180 + Math.random() * 170, t + i * 0.075, 0.06, 0.07, 'square', 160 + Math.random() * 160); break;
    }
  }

  private mood: Mood = 'calm';
  private place: Place = 'inside';
  private nextNoise = 0;
  /** Each place has its own air, so what you leave behind fades out under what comes next. */
  private air!: GainNode;
  listen(mood: Mood, place: Place): void {
    this.mood = mood;
    if (place === this.place) return;
    this.place = place;
    if (!this.ctx) return;
    this.air.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
    this.arrive();
  }
  private arrive(): void {
    const c = this.ctx!;
    this.air = c.createGain(); this.air.connect(this.out); this.air.gain.setValueAtTime(0, c.currentTime); this.air.gain.setTargetAtTime(1, c.currentTime, 0.3);
    this.nextNoise = 0;
  }
  private murmur(): void {
    const t = this.ctx!.currentTime + 0.05;
    if (t < this.nextNoise) return;
    switch (this.place) {
      case 'inside': break;
      case 'street': this.street(t); break;
      case 'shore': this.nextNoise = t + 6 + Math.random() * 3; this.wash(t, 2.4, 6, 0.05, 160, 700, this.air); this.wash(t + 1.2, 1.6, 4, 0.012, 900, 2800, this.air); if (Math.random() < 0.15) this.gull(t + 3, 0.008, this.air); break;
      case 'winter shore': this.nextNoise = t + 8 + Math.random() * 3; this.wash(t, 3.6, 7, 0.05, 130, 420, this.air); this.wash(t + 1, 3, 5, 0.012, 380, 700 + Math.random() * 300, this.air, 9); break;
      case 'sea': this.nextNoise = t + 3 + Math.random(); this.wash(t, 0.8, 3, 0.04, 260, 1300, this.air); for (let i = 0; i < 8; i++) this.voice(62, { at: t + i * 0.42, len: 0.42, vol: 0.05, type: 'sine', soft: 0.12 }, this.air); break;
    }
  }
  /** What the street sounds like while the market is booming or crashing. */
  private street(t: number): void {
    if (this.mood === 'calm') return;
    this.nextNoise = t + 3.6 + Math.random() * 3;
    if (this.mood === 'boom') { [84, 88, 91, 96, 100].forEach((n, i) => this.tone(NOTE(n), t + i * 0.08, 0.5, 0.025, 'sine')); this.noise(t, 1.6, 0.035, 1300); return; }
    if (Math.random() < 0.55) for (const burst of [0, 0.55]) for (let i = 0; i < 9; i++) this.tone(i % 2 ? 1320 : 1660, t + burst + i * 0.042, 0.05, 0.035, 'square');
    else for (let i = 0; i < 3; i++) { this.tone(520, t + i * 1.1, 0.55, 0.03, 'triangle', 880); this.tone(880, t + 0.55 + i * 1.1, 0.55, 0.03, 'triangle', 520); }
  }

  /** Plays the chapter's arrangement a bar at a time. */
  private compose(): void {
    const c = this.ctx!;
    if (c.state !== 'running') return;
    this.murmur();
    if (this.nextBar < c.currentTime) this.nextBar = c.currentTime + 0.1;
    while (this.nextBar < c.currentTime + 0.8) {
      this.nextBar += playBar({ c, out: this.music, hiss: this.hiss }, this.chapter, this.song, this.bar, this.nextBar);
      this.bar++;
    }
  }
  private chapter = 0;
  private song = 1;
  /** The old band packs up, there's a breath of quiet, and the new one starts from the top. */
  turnPage(chapter: number, song: number): void {
    if (chapter === this.chapter && song === this.song) return;
    this.chapter = chapter; this.song = song;
    if (!this.ctx) return;
    this.hush();
    this.bar = 0;
    this.nextBar = this.ctx.currentTime + 1.5;
    this.fader.gain.setTargetAtTime(this.full, this.ctx.currentTime + 1.4, 0.3);
    this.hall.gain.setTargetAtTime(STYLES[chapter]!.hall, this.ctx.currentTime + 1, 0.2);
  }
}
