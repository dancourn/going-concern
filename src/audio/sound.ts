import type { Mood } from '../sim/types';
import { settings } from '../settings';
import { NOTE, STYLES, echo, playBar } from './score';

/** Every sound is synthesized, so there are no audio files to load. */
type Cue = 'tap' | 'coin' | 'stamp' | 'open' | 'bad' | 'paper' | 'month' | 'first' | 'vision' | 'voice' | 'level' | 'grow' | 'ching' | 'jackpot';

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
    this.hiss = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.nextBar = c.currentTime + 0.1;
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
      case 'voice': for (let i = 0; i < 5; i++) this.tone(180 + Math.random() * 170, t + i * 0.075, 0.06, 0.07, 'square', 160 + Math.random() * 160); break;
    }
  }

  /** What the street sounds like while the market is booming or crashing. */
  private mood: Mood = 'calm';
  private nextNoise = 0;
  listen(mood: Mood): void { this.mood = mood; }
  private murmur(): void {
    const c = this.ctx!, t = c.currentTime + 0.05;
    if (this.mood === 'calm' || t < this.nextNoise) return;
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
