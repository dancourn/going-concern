import type { Mood } from '../sim/types';
import { settings } from '../settings';
import { NOTE, STYLES, echo, playBar, sing, type Note } from './score';

/** Every sound is synthesized, so there are no audio files to load. */
type Cue = 'tap' | 'coin' | 'stamp' | 'open' | 'bad' | 'paper' | 'month' | 'first' | 'vision' | 'voice' | 'level' | 'grow' | 'ching' | 'jackpot' | 'horn' | 'gull' | 'splash' | 'bell' | 'anchor' | 'lights' | 'flap' | 'storm';
/** Where you are standing, and so what you hear behind the music. */
export type Place = 'street' | 'inside' | 'shore' | 'winter shore' | 'sea';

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

  /** Browsers only allow audio after a tap, so the first tap calls this. */
  start(): void {
    if (this.ctx) return;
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
    this.swell();
    setInterval(() => this.compose(), 300);
  }
  /** Applies the volumes from Settings. */
  level(): void { if (!this.ctx) return; const t = this.ctx.currentTime; this.out.gain.setTargetAtTime(settings.effects * 0.7, t, 0.03); this.music.gain.setTargetAtTime(settings.music * 0.3, t, 0.05); }
  hush(): void { this.fade(0, 0.12); }
  swell(): void { this.fade(1, 0.5); }
  private fade(to: number, pace: number): void { if (this.ctx) this.fader.gain.setTargetAtTime(to, this.ctx.currentTime, pace); }
  /** Goes quiet while the game is in the background. */
  sleep(): void { void this.ctx?.suspend(); }
  wake(): void { void this.ctx?.resume(); }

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
  /** Three cries, each a little lower and further away. */
  private gull(at: number, vol: number, out: AudioNode = this.out): void { [0, 0.34, 0.62].forEach((k, i) => this.voice(1700 - i * 90, { at: at + k, len: 0.3, vol: vol * (1 - i * 0.25), type: 'sawtooth', soft: 0.03, cut: 2400, to: 950 - i * 40 }, out)); }

  /** An old cash register: the drawer slams, then the bell. */
  private till(t: number, loud: number): void { this.noise(t, 0.06, 0.4 * loud, 1800); this.tone(180, t, 0.09, 0.35 * loud, 'square', 90); for (const n of [88, 95, 100]) this.tone(NOTE(n), t + 0.09, 0.8, 0.1 * loud, 'sine'); }

  play(cue: Cue): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    switch (cue) {
      case 'tap': this.tone(520, t, 0.06, 0.16, 'triangle', 760); break;
      case 'coin': { const n = 84 + Math.floor(Math.random() * 4) * 2; this.tone(NOTE(n), t, 0.07, 0.07, 'square'); this.tone(NOTE(n + 5), t + 0.055, 0.2, 0.06, 'square'); break; }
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
      case 'horn': for (const f of [87.3, 90]) this.voice(f, { at: t, len: 1.6, vol: 0.3, type: 'sawtooth', soft: 0.12, cut: 480 }); break;
      case 'gull': this.gull(t, 0.05); break;
      case 'splash': this.wash(t, 0.07, 1.1, 0.5, 200, 1100); this.wash(t + 0.08, 0.16, 1, 0.12, 900, 4200); break;
      case 'bell': for (const s of [0, 0.42]) for (const [k, len, vol] of [[1, 1.6, 0.14], [2, 1, 0.08], [2.76, 0.6, 0.05], [4.1, 0.3, 0.03]] as const) this.tone(NOTE(84) * k, t + s, len, vol, 'sine'); break;
      case 'anchor': for (let i = 0; i < 18; i++) { this.noise(t + i * 0.05, 0.035, 0.2, 2400); this.tone(1100 + Math.random() * 700, t + i * 0.05, 0.05, 0.05, 'triangle'); } this.tone(95, t + 0.95, 0.5, 0.8, 'sine', 36); this.noise(t + 0.95, 0.25, 0.4, 320); break;
      case 'lights': [0, 0.28, 0.54, 0.78].forEach((k, i) => { this.noise(t + k, 0.05, 0.35, 1500); this.tone(150 + i * 25, t + k, 0.14, 0.45, 'sine', 60); }); [77, 81, 84, 86, 89, 93, 96, 98, 101].forEach((n, i) => this.tone(NOTE(n), t + 1 + i * 0.055, 0.7, 0.08, 'sine')); break;
      case 'flap': for (let i = 0; i < 28; i++) this.noise(t + i * 0.025, 0.02, 0.1 + Math.random() * 0.15, 2000 + Math.random() * 1200); break;
      case 'storm': this.wash(t, 0.3, 2.2, 0.9, 60, 240); this.wash(t + 0.5, 0.15, 1.2, 0.6, 80, 380); break;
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
      this.nextBar += playBar({ c, out: this.music, hiss: this.hiss }, this.chapter, this.bar, this.nextBar);
      this.bar++;
    }
  }
  private chapter = 0;
  /** The old band packs up, there's a breath of quiet, and the new one starts from the top. */
  turnPage(chapter: number): void {
    if (chapter === this.chapter) return;
    this.chapter = chapter;
    if (!this.ctx) return;
    this.hush();
    this.bar = 0;
    this.nextBar = this.ctx.currentTime + 1.5;
    this.fader.gain.setTargetAtTime(1, this.ctx.currentTime + 1.4, 0.3);
    this.hall.gain.setTargetAtTime(STYLES[chapter]!.hall, this.ctx.currentTime + 1, 0.2);
  }
}
