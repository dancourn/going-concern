import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HALF, PITCH, box, cyl, mergeStatic, type Piece } from './city';
import { FACE, asphalt, canvas, glow, paving, seeded, texture } from './textures';

type Pen = CanvasRenderingContext2D; type Span = readonly [number, number];
/** A part of a picture: left, bottom, right and top, from 0 to 1. */
type Cell = readonly [number, number, number, number];
const std = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial(o);
const PINK = 0xf490a8, ROSE = 0xe8476f, MINT = 0x86cfb4, TEAL = 0x1f9c96, BUTTER = 0xf6cf78, GOLD = 0xf5ac28, SKY = 0x86c4e4, BLUE = 0x2f7fc8, PEACH = 0xf3a683, CORAL = 0xec6a4c, LILAC = 0xb9a2e0, WHITE = 0xfff3e2, INK = 0x2b2a4c, STEEL = 0xb8c4cc, TIMBER = 0xb07a48;

// ---- walls that can turn a corner ----
interface Spot { x: number; z: number; nx: number; nz: number; s: number }
/** The outline of a building, measured from the left end of its beach side, round the front corner, along its street side, and home round the back. */
class Outline {
  private readonly spots: Spot[] = [];
  readonly beach: Span; readonly street: Span; readonly all: Span; readonly corner: number;
  constructor(w: number, d: number, front: number, right = 0.4, back = 0.4, left = 0.4) {
    let s = 0; const add = (x: number, z: number, nx: number, nz: number): void => { const p = this.spots.at(-1); if (p) s += Math.hypot(x - p.x, z - p.z); this.spots.push({ x, z, nx, nz, s }); };
    const turn = (x: number, z: number, r: number, from: number): void => { const n = Math.max(2, Math.round(r * 2.4)); for (let i = 0; i <= n; i++) { const a = from + ((i / n) * Math.PI) / 2; add(x + Math.sin(a) * r, z + Math.cos(a) * r, Math.sin(a), Math.cos(a)); } };
    add(-w / 2 + left, d / 2, 0, 1); turn(w / 2 - front, d / 2 - front, front, 0); this.beach = [0, w - left - front]; const bend = s; turn(w / 2 - right, -d / 2 + right, right, Math.PI / 2); this.street = [bend, bend + d - front - right]; this.corner = (this.beach[1] + bend) / 2;
    turn(-w / 2 + back, -d / 2 + back, back, Math.PI); turn(-w / 2 + left, d / 2 - left, left, Math.PI * 1.5); this.all = [0, s];
  }
  spot(s: number): Spot { const i = Math.max(1, this.spots.findIndex((p) => p.s >= s - 1e-4)), a = this.spots[i - 1]!, b = this.spots[i]!, k = (s - a.s) / (b.s - a.s), mix = (x: number, y: number) => x + (y - x) * k; return { x: mix(a.x, b.x), z: mix(a.z, b.z), nx: mix(a.nx, b.nx), nz: mix(a.nz, b.nz), s }; }
  run([a, b]: Span): Spot[] { return [this.spot(a), ...this.spots.filter((p) => p.s > a + 1e-3 && p.s < b - 1e-3), this.spot(b)]; }
}
/** Where a point lands in a picture: `s` along the wall, `y` up it, and both again as shares from 0 to 1. */
type Paint = (s: number, y: number, k: number, t: number) => readonly [number, number];
const onWall: Paint = (s, y) => [s / 4, y / 4], into = ([u, v, x, y]: Cell): Paint => (_s, _y, k, t) => [u + (x - u) * k, v + (y - v) * t], spread = (g: THREE.BufferGeometry, [u, v, x, y]: Cell): THREE.BufferGeometry => { const a = g.attributes['uv']!; for (let i = 0; i < a.count; i++) a.setXY(i, u + (x - u) * a.getX(i), v + (y - v) * a.getY(i)); return g; };
const shape = (pos: number[], nor: number[], uv: number[], idx: number[]): THREE.BufferGeometry => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; };
/** Pulls a line along an outline. The line is a list of [how far out, how high], from the bottom up its outside. Walls, ledges, windows, awnings and neon tubes are all this. */
function pull(o: Outline, span: Span, line: readonly (readonly [number, number])[], paint: Paint = onWall, ends = false): THREE.BufferGeometry {
  const run = o.run(span), pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], steps = line.slice(1).map((p, i) => Math.hypot(p[0] - line[i]![0], p[1] - line[i]![1])), total = steps.reduce((a, b) => a + b, 0); let done = 0;
  steps.forEach((len, i) => {
    const [o1, y1] = line[i]!, [o2, y2] = line[i + 1]!, side = (y2 - y1) / len, up = (o1 - o2) / len;
    run.forEach((p, n) => { const k = (p.s - span[0]) / (span[1] - span[0]), at = pos.length / 3; for (const [q, y, t] of [[o1, y1, done / total], [o2, y2, (done + len) / total]] as const) { pos.push(p.x + p.nx * q, y, p.z + p.nz * q); nor.push(p.nx * side, up, p.nz * side); uv.push(...paint(p.s, y, k, t)); } if (n) idx.push(at - 2, at, at - 1, at - 1, at, at + 1); }); done += len;
  });
  if (ends) for (const [p, e] of [[run[0]!, -1], [run.at(-1)!, 1]] as const) { const at = pos.length / 3; for (const [q, y] of line) { pos.push(p.x + p.nx * q, y, p.z + p.nz * q); nor.push(p.nz * e, 0, -p.nx * e); uv.push(...paint(p.s, y, 0, 0)); } for (let i = 2; i < line.length; i++) if (e < 0) idx.push(at, at + i - 1, at + i); else idx.push(at, at + i, at + i - 1); }
  return shape(pos, nor, uv, idx);
}
/** The flat top of an outline, `out` further than its walls. */
function lid(o: Outline, out = 0, size = 4): THREE.BufferGeometry {
  const pos = [0, 0, 0], nor = [0, 1, 0], uv = [0, 0], idx: number[] = []; o.run(o.all).forEach((p, i) => { const x = p.x + p.nx * out, z = p.z + p.nz * out; pos.push(x, 0, z); nor.push(0, 1, 0); uv.push(x / size, -z / size); if (i) idx.push(0, i, i + 1); });
  return shape(pos, nor, uv, idx);
}
const TINT = new THREE.Color();
/** Colours a piece. `low` darkens its foot, so a wall looks like it stands on something. A `power` above 1 makes it shine at night. */
function dye(g: THREE.BufferGeometry, tone: number, low = 1, power = 1): THREE.BufferGeometry {
  const at = g.attributes['position']!, c = new Float32Array(at.count * 3); g.computeBoundingBox(); const { min, max } = g.boundingBox!; TINT.setHex(tone);
  for (let i = 0; i < at.count; i++) { const k = (low + (1 - low) * Math.min(1, (at.getY(i) - min.y) / Math.max(0.01, max.y - min.y))) * power; c[i * 3] = TINT.r * k; c[i * 3 + 1] = TINT.g * k; c[i * 3 + 2] = TINT.b * k; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}

// ---- pictures ----
/** All signs, shop windows and bulbs share one picture, so a whole block of them is drawn in one go. */
class Sheet {
  readonly el: HTMLCanvasElement; private pen!: Pen; private readonly tops: number[];
  constructor(private readonly size: number) { this.el = canvas(size, size, (c) => { this.pen = c; }); this.tops = Array<number>(size / 64).fill(0); }
  /** Paints something in the lowest free spot and says where it went. */
  add(w: number, h: number, draw: (c: Pen, w: number, h: number) => void): Cell {
    const n = Math.ceil(w / 64); let col = 0, y = Infinity; for (let i = 0; i + n <= this.tops.length; i++) { const top = Math.max(...this.tops.slice(i, i + n)); if (top < y) { y = top; col = i; } }
    if (y + h > this.size) throw new Error('The sheet of signs is full'); this.tops.fill(y + h, col, col + n); const x = col * 64, c = this.pen, s = this.size;
    c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); draw(c, w, h); c.restore(); return [(x + 2) / s, 1 - (y + h - 2) / s, (x + w - 2) / s, 1 - (y + 2) / s];
  }
}
const css = (tone: number): string => `#${tone.toString(16).padStart(6, '0')}`;
function words(c: Pen, text: string, x: number, y: number, w: number, h: number, ink: string, face: string = FACE.display): void {
  let size = h; c.font = `${size}px ${face}`; const wide = c.measureText(text).width; if (wide > w) size *= w / wide; c.font = `${size}px ${face}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ink; c.fillText(text, x, y + size * 0.05);
}
/** Windows by day (`night` false) and the very same windows by night. Four kinds, four of each. */
function panes(night: boolean): HTMLCanvasElement {
  const S = 256, rnd = seeded(12);
  return canvas(S * 4, S * 4, (c) => {
    c.fillStyle = night ? '#000' : '#fff6e6'; c.fillRect(0, 0, S * 4, S * 4);
    const glass = (x: number, y: number, w: number, h: number, on: number) => { const g = c.createLinearGradient(x, y, x + w * 0.4, y + h); if (night) { g.addColorStop(0, ['#1c1a2c', '#ffdf9c', '#ffb45e', '#9fd8ff'][on]!); g.addColorStop(1, ['#0c0b16', '#f59a48', '#c8602c', '#3f78b8'][on]!); } else { g.addColorStop(0, '#c4eef2'); g.addColorStop(0.45, '#62b2c8'); g.addColorStop(1, '#2f7f9c'); } c.fillStyle = g; c.fillRect(x, y, w, h); if (!night) { c.fillStyle = 'rgba(255,255,255,.34)'; c.beginPath(); c.moveTo(x + w * 0.1, y + h); c.lineTo(x + w * 0.42, y); c.lineTo(x + w * 0.6, y); c.lineTo(x + w * 0.28, y + h); c.fill(); } };
    const drapes = (x: number, y: number, w: number, h: number, tone: string, share: number) => { for (const e of [0, 1]) for (let i = 0; i < 4; i++) { c.fillStyle = tone; c.globalAlpha = night ? 0.75 : 0.92; const q = (w * share) / 4; c.fillRect(e ? x + w - (i + 1) * q : x + i * q, y, q, h); c.fillStyle = 'rgba(60,20,30,.18)'; c.fillRect(e ? x + w - (i + 1) * q : x + i * q, y, q * 0.4, h); c.globalAlpha = 1; } };
    const bars = (x: number, y: number, w: number, h: number, up: number, over: number) => { c.fillStyle = night ? '#1a1008' : '#fff6e6'; for (let i = 1; i < up; i++) c.fillRect(x + (w * i) / up - 6, y, 12, h); for (let i = 1; i < over; i++) c.fillRect(x, y + (h * i) / over - 4, w, 8); };
    for (let k = 0; k < 4; k++) {
      { const x = k * S + 20, y = 20, w = S - 40, h = S - 40; glass(x, y, w, h, [1, 2, 0, 1][k]!); if (k !== 2) drapes(x, y, w, h, ['#f7a8b8', '#fff0d0', '', '#9adcc8'][k]!, 0.24 + rnd() * 0.12); if (k === 1) { c.fillStyle = night ? 'rgba(120,60,20,.6)' : 'rgba(255,250,236,.9)'; for (let i = 0; i < 7; i++) c.fillRect(x, y + i * 13, w, 9); } if (k === 2) { c.fillStyle = night ? '#0a0a14' : '#3f8f58'; for (let i = 0; i < 7; i++) { c.beginPath(); c.ellipse(x + 60 + i * 16, y + h - 34 - Math.sin(i) * 12, 14, 30, (i - 3) * 0.3, 0, 7); c.fill(); } } bars(x, y, w, h, 2, 3); }
      { const x = k * S, y = S + 14, w = S, h = S - 28; glass(x, y, w, h, [1, 0, 2, 1][k]!); if (k % 2 === 0) drapes(x, y, w, h, ['#ffd9a0', '', '#f7a8b8', ''][k]!, 0.2); bars(x, y, w, h, 2, 3); c.fillRect(x, y, 6, h); c.fillRect(x + w - 6, y, 6, h); }
      if (k < 3) { const x = k * S + 16, y = S * 2 + 12, w = S - 32, h = S - 12; glass(x, y, w, h, [1, 0, 2][k]!); drapes(x, y, w, h, ['#fff0d0', '#f7a8b8', '#a8dcf0'][k]!, 0.26); bars(x, y, w, h, 2, 1); c.fillRect(x, y + h * 0.7, w, 8); } else for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = night ? ['#ffe8b0', '#ffd488', '#fff2d0'][(i + j) % 3]! : ['#c8efe6', '#a4dfd8', '#e2f8f0'][(i * 2 + j) % 3]!; c.beginPath(); c.roundRect(k * S + 4 + i * 63, S * 2 + 4 + j * 63, 57, 57, 12); c.fill(); if (!night) { c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(k * S + 14 + i * 63, S * 2 + 14 + j * 63, 20, 7); } }
      if (k < 2) glass(k * S, S * 3, S, S, k + 1); else { c.fillStyle = night ? '#000' : k === 2 ? '#2fa49c' : '#e8607a'; c.fillRect(k * S, S * 3, S, S); c.fillStyle = night ? '#000' : 'rgba(0,30,40,.28)'; for (let i = 0; i < 12; i++) c.fillRect(k * S + 18, S * 3 + 16 + i * 19, S - 36, 7); }
    }
  });
}
const pane = (kind: 0 | 1 | 2 | 3, n: number): Cell => [(n % 4) / 4 + 0.004, (3 - kind) / 4 + 0.004, ((n % 4) + 1) / 4 - 0.004, (4 - kind) / 4 - 0.004];

type Inside = 'towels' | 'cream' | 'boards' | 'hats' | 'toys' | 'games' | 'bar' | 'empty' | 'lotion' | 'lobby';
/** What you see through a shop window. */
const INSIDE: Record<Inside, (c: Pen, rnd: () => number) => void> = {
  towels: (c, r) => { for (let y = 0; y < 3; y++) { c.fillStyle = '#fff4dc'; c.fillRect(0, 74 + y * 56, 512, 8); for (let x = 10; x < 500; x += 33) { c.fillStyle = `hsl(${[345, 170, 42, 200, 14, 280][Math.floor(r() * 6)]!},72%,${58 + r() * 14}%)`; for (let k = 0; k < 2; k++) { c.beginPath(); c.roundRect(x, 36 + y * 56 + k * 19, 29, 17, 8); c.fill(); } } } },
  cream: (c) => { c.fillStyle = '#fff6e4'; c.fillRect(0, 112, 512, 80); c.fillStyle = '#f490a8'; c.fillRect(0, 170, 512, 22); for (let i = 0; i < 13; i++) { c.fillStyle = ['#f7a8c0', '#8fdcc0', '#fff0c0', '#8a5638', '#ffb870', '#b8a0e8'][i % 6]!; c.beginPath(); c.ellipse(22 + i * 39, 116, 19, 15, 0, 0, 7); c.fill(); } for (let i = 0; i < 5; i++) { c.fillStyle = '#c8863c'; c.beginPath(); c.moveTo(56 + i * 100, 46); c.lineTo(96 + i * 100, 46); c.lineTo(76 + i * 100, 92); c.fill(); c.fillStyle = ['#f490a8', '#86cfb4', '#fff3e2', '#f490a8', '#f6cf78'][i]!; c.beginPath(); c.arc(76 + i * 100, 40, 22, 0, 7); c.fill(); } },
  boards: (c) => { for (let i = 0; i < 9; i++) { const x = 30 + i * 56; c.fillStyle = ['#f0567f', '#fff3e2', '#2fb0a8', '#f5b83c', '#3f8fd0'][i % 5]!; c.beginPath(); c.ellipse(x, 108, 20, 84, (i % 3) * 0.05 - 0.05, 0, 7); c.fill(); c.fillStyle = i % 5 === 1 ? '#ec6a4c' : '#fff6e8'; c.fillRect(x - 3, 30, 6, 160); c.fillRect(x - 18, 84 + (i % 2) * 30, 36, 9); } },
  hats: (c) => { for (let y = 0; y < 2; y++) for (let i = 0; i < 7; i++) { const x = 40 + i * 72, h = 74 + y * 76; c.fillStyle = ['#e8c886', '#f490a8', '#fff3e2', '#5fb8d8', '#f0a050'][(i + y * 2) % 5]!; c.beginPath(); c.ellipse(x, h, 33, 9, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(x, h - 6, 18, 20, 0, Math.PI, 0); c.fill(); c.fillStyle = ['#ec6a4c', '#fff3e2', '#1f9c96'][i % 3]!; c.fillRect(x - 18, h - 12, 36, 6); } },
  toys: (c) => { for (let i = 0; i < 8; i++) { const x = 34 + i * 64, y = 150 - (i % 3) * 34; ['#ec6a4c', '#fff3e2', '#f5b83c', '#fff3e2', '#2f8fd0', '#fff3e2'].forEach((t, k) => { c.fillStyle = t; c.beginPath(); c.moveTo(x, y); c.arc(x, y, 29, (k * Math.PI) / 3, ((k + 1) * Math.PI) / 3); c.fill(); }); c.strokeStyle = ['#f490a8', '#86cfb4'][i % 2]!; c.lineWidth = 11; c.beginPath(); c.arc(x + 24, 46, 17, 0, 7); c.stroke(); } },
  games: (c) => { c.fillStyle = '#2b1c50'; c.fillRect(0, 0, 512, 192); for (let i = 0; i < 8; i++) { const x = 8 + i * 63, t = ['#ff5a9c', '#3fe0d8', '#ffd23f', '#8a6aff'][i % 4]!; c.fillStyle = t; c.beginPath(); c.roundRect(x, 36, 52, 160, 8); c.fill(); c.fillStyle = '#120c2c'; c.fillRect(x + 6, 62, 40, 44); c.fillStyle = '#fff8e0'; c.fillRect(x + 8, 42, 36, 13); c.fillStyle = ['#7dff9c', '#ffe05a', '#5ad8ff'][i % 3]!; c.fillRect(x + 12 + (i % 3) * 7, 72, 12, 8); c.fillRect(x + 10, 94, 32, 5); c.beginPath(); c.arc(x + 16, 118, 5, 0, 7); c.arc(x + 34, 118, 5, 0, 7); c.fill(); } },
  bar: (c, r) => { for (let y = 0; y < 2; y++) { c.fillStyle = '#8a5230'; c.fillRect(0, 70 + y * 46, 512, 7); for (let x = 8; x < 500; x += 19) { c.fillStyle = `hsl(${r() * 360},62%,${46 + r() * 22}%)`; c.fillRect(x, 40 + y * 46 + r() * 8, 11, 30); c.fillRect(x + 3, 32 + y * 46, 5, 12); } } c.fillStyle = '#1f9c96'; c.fillRect(0, 140, 512, 52); c.fillStyle = '#fff3e2'; c.fillRect(0, 134, 512, 9); },
  empty: (c) => { c.fillStyle = '#dcebe4'; c.fillRect(0, 0, 512, 192); c.fillStyle = '#fff'; c.fillRect(206, 120, 100, 72); c.lineWidth = 17; ['#ec5a44', '#fff6ea'].forEach((t, k) => { c.strokeStyle = t; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(256, 78, 32, (i + k / 2) * (Math.PI / 2), (i + k / 2 + 0.5) * (Math.PI / 2)); c.stroke(); } }); c.strokeStyle = '#c83a50'; c.lineWidth = 6; for (const x of [120, 340]) { c.beginPath(); c.moveTo(x, 130); c.quadraticCurveTo(x + 26, 158, x + 52, 130); c.stroke(); } c.fillStyle = '#d8a030'; for (const x of [117, 169, 337, 389]) c.fillRect(x, 122, 7, 70); },
  lotion: (c) => { for (let y = 0; y < 3; y++) { c.fillStyle = '#fff'; c.fillRect(0, 70 + y * 56, 512, 7); for (let i = 0; i < 18; i++) { c.fillStyle = ['#f5a828', '#ec6a4c', '#2fb0a8', '#fff3e2'][(i + y) % 4]!; c.beginPath(); c.roundRect(9 + i * 28, 38 + y * 56, 18, 32, 6); c.fill(); c.fillStyle = '#2b2a4c'; c.fillRect(14 + i * 28, 31 + y * 56, 8, 8); } } },
  lobby: (c) => { for (let i = 0; i < 6; i++) { c.fillStyle = '#fff3dc'; c.fillRect(20 + i * 90, 20, 22, 172); } c.fillStyle = '#c8475f'; c.fillRect(150, 136, 212, 56); c.fillStyle = '#ffe08a'; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(76 + i * 90, 38, 15, 0, 7); c.fill(); } c.fillStyle = '#3f9a5c'; for (const x of [66, 440]) for (let k = 0; k < 7; k++) { c.beginPath(); c.ellipse(x + (k - 3) * 11, 128 - Math.abs(k - 3) * -7, 7, 34, (k - 3) * 0.34, 0, 7); c.fill(); } },
};
const window_ = (c: Pen, kind: Inside): void => { const g = c.createLinearGradient(0, 0, 0, 192); g.addColorStop(0, '#fff0c4'); g.addColorStop(0.5, '#ffcf8e'); g.addColorStop(1, '#d98a52'); c.fillStyle = g; c.fillRect(0, 0, 512, 192); INSIDE[kind](c, seeded(kind.length * 9)); for (let i = 0; i < 5; i++) { const x = 52 + i * 102, s = c.createRadialGradient(x, 6, 0, x, 6, 70); s.addColorStop(0, 'rgba(255,250,226,.95)'); s.addColorStop(1, 'rgba(255,236,180,0)'); c.fillStyle = s; c.fillRect(x - 70, 0, 140, 80); } };

// ---- the town ----
type Shop = readonly [name: string, inside: Inside, tone: number, stripe: number];
interface Lot { x: number; z: number; w: number; d: number; /** How round its front corner is. */ r: number; floors: number; wall: number; trim: number; neon: number; look: 'bands' | 'eyes' | 'fins'; beach: Shop | null; street: Shop | null; name?: string; top: 'pool' | 'deck' | 'tank' | 'plain'; /** Whose shutters come down for the winter. */ shut?: boolean }
const BASE = 3.9, FLOOR = 2.8, AT = 0.2;

/** The town also has the ground that gets wet, and the leaves that change with the year. */
export interface Town extends Piece { ground: THREE.MeshStandardMaterial[]; leaves: THREE.MeshStandardMaterial }

/** Puts the town on its tiles, one block at a time. */
export function* buildTown(tileAt: (x: number, z: number) => THREE.Group): Generator<void, Town> {
  const rnd = seeded(41), clock = { value: 0 }, layers = { summer: [] as THREE.Group[], winter: [] as THREE.Group[] };
  let when: 'always' | 'summer' | 'winter' = 'always'; const seasonal = new Map<string, THREE.Group>();
  /** The part of a tile that is only there in one season. */
  const layer = (x: number, z: number): THREE.Group => { const tile = tileAt(x, z); if (when === 'always') return tile; const key = `${when} ${tile.uuid}`, had = seasonal.get(key); if (had) return had; const g = new THREE.Group(); seasonal.set(key, g); layers[when].push(g); tile.add(g); return g; };
  const during = (season: 'summer' | 'winter', build: () => void): void => { when = season; build(); when = 'always'; };
  const put = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, ry = 0, shadow = true): THREE.Mesh => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = shadow; o.receiveShadow = true; layer(x, z).add(o); return o; };
  const tones = new Map<string, THREE.MeshStandardMaterial>(), plain = (tone: number, metal = false): THREE.MeshStandardMaterial => { const key = `${tone}${metal}`, had = tones.get(key); if (had) return had; const m = std({ color: tone, roughness: metal ? 0.35 : 0.75, metalness: metal ? 0.8 : 0 }); tones.set(key, m); return m; };

  // What everything is made of
  const stucco = std({ map: texture(canvas(256, 256, (c) => { const r = seeded(5); c.fillStyle = '#fbf8f4'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 1500; i++) { c.fillStyle = r() < 0.5 ? `rgba(80,50,60,${r() * 0.05})` : `rgba(255,255,255,${r() * 0.5})`; c.fillRect(r() * 256, r() * 256, 3 + r() * 16, 2 + r() * 3); } }), true), roughness: 0.85, vertexColors: true });
  const view = texture(panes(false), true), lit = texture(panes(true), true), glass = [0, 1].map(() => std({ map: view, emissiveMap: lit, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.22, metalness: 0.1 }));
  yield; const sheet = new Sheet(2048), board = texture(sheet.el, true);
  // The colour of a piece also colours its light, so one material can be every neon tube in town.
  const shining = [0, 1, 2].map(() => { const m = std({ map: board, emissiveMap: board, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.5, vertexColors: true, alphaTest: 0.4 }); m.userData = { power: 1 }; m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb; diffuseColor.rgb = min(diffuseColor.rgb, vec3(1.));'); }; return m; });
  const STRIPES: [string, string][] = [['#ec4f74', '#fff6e8'], ['#1f9c96', '#fff6e8'], ['#f5ac28', '#fff6e8'], ['#ec6a4c', '#fff6e8'], ['#2f7fc8', '#fff6e8'], ['#f7a0b4', '#fbe0a0'], ['#8ad2b8', '#fff6e8'], ['#fff6e8', '#f3e4cc']];
  const cloth = std({ map: texture(canvas(256, 512, (c) => STRIPES.forEach((p, r) => { for (let i = 0; i < 8; i++) { c.fillStyle = p[i % 2]!; c.fillRect(i * 32, r * 64, 32, 64); } })), true), roughness: 0.85, side: THREE.DoubleSide });
  const stripe = (row: number, wide = 1): Cell => [0, (7 - row) / 8 + 0.02, wide, (8 - row) / 8 - 0.02];
  const pool = std({ color: 0x3fd0d8, roughness: 0.07, metalness: 0.15 });
  const dot = sheet.add(64, 32, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 64, 32); }), bulb: Paint = () => [(dot[0] + dot[2]) / 2, (dot[1] + dot[3]) / 2], bulbs = (g: THREE.BufferGeometry): THREE.BufferGeometry => { const u = g.attributes['uv']!, [a, b] = bulb(0, 0, 0, 0); for (let i = 0; i < u.count; i++) u.setXY(i, a, b); return g; };
  const seen = new Map<Inside, Cell>(), inside = (k: Inside): Cell => { const had = seen.get(k); if (had) return had; const cell = sheet.add(512, 192, (c) => window_(c, k)); seen.set(k, cell); return cell; };
  const plate = (text: string, tone: number, ink = '#fff6e4', w = 512, h = 96): Cell => sheet.add(w, h, (c) => { c.fillStyle = css(tone); c.fillRect(0, 0, w, h); c.strokeStyle = ink; c.globalAlpha = 0.55; c.lineWidth = 5; c.beginPath(); c.roundRect(12, 12, w - 24, h - 24, 22); c.stroke(); c.globalAlpha = 1; words(c, text, w / 2 + 4, h / 2 + 5, w - 74, h * 0.62, 'rgba(40,10,40,.35)'); words(c, text, w / 2, h / 2, w - 74, h * 0.62, ink); });
  const tower = (text: string, tone: number, ink = '#fff6e4'): Cell => sheet.add(128, text.length * 74 + 36, (c, w, h) => { c.fillStyle = css(tone); c.fillRect(0, 0, w, h); c.strokeStyle = ink; c.globalAlpha = 0.6; c.lineWidth = 6; c.beginPath(); c.roundRect(10, 10, w - 20, h - 20, 40); c.stroke(); c.globalAlpha = 1; [...text].forEach((l, i) => words(c, l, w / 2, 56 + i * 74, 84, 78, ink)); });
  /** Letters with nothing behind them. */
  const cutout = (text: string, w: number, h: number, ink = '#fff', face: string = FACE.display): Cell => sheet.add(w, h, (c) => words(c, text, w / 2, h / 2, w - 16, h * 0.92, ink, face));

  // Ground. The stage tints it when it is wet, so the colour has to be in the picture.
  yield; const a = asphalt(); yield; const p = paving(); yield; const road = std({ map: texture(canvas(512, 512, (c) => { c.drawImage(a.map, 0, 0); c.fillStyle = 'rgba(196,176,184,.44)'; c.fillRect(0, 0, 512, 512); }), true, 26, 26), roughnessMap: texture(a.rough, false, 12, 12) });
  const walk = std({ map: texture(canvas(512, 512, (c) => { const r = seeded(9), tones = ['#e89a86', '#ec a28c', '#e58f7c', '#efac94'].map((t) => t.replace(' ', '')); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = tones[Math.floor(r() * 4)]!; c.fillRect(i * 128, j * 128, 128, 128); } c.fillStyle = '#f6cdb8'; for (let i = 0; i < 4; i++) { c.fillRect(i * 128, 0, 5, 512); c.fillRect(0, i * 128, 512, 5); } for (let i = 0; i < 5000; i++) { c.fillStyle = r() < 0.5 ? `rgba(255,240,220,${r() * 0.3})` : `rgba(120,50,50,${r() * 0.16})`; c.fillRect(r() * 512, r() * 512, 3, 3); } }), true, 0.8, 0.8), roughnessMap: texture(p.rough, false, 0.8, 0.8), normalMap: texture(p.normal, false, 0.8, 0.8) });
  const flat = (x0: number, z0: number, x1: number, z1: number, m: THREE.Material, y: number): void => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), x = (x0 + x1) / 2, z = (z0 + z1) / 2, uv = g.attributes['uv']!, at = g.attributes['position']!; for (let n = 0; n < uv.count; n++) uv.setXY(n, (at.getX(n) + x) / 900 + 0.5, (at.getZ(n) + z) / 900 + 0.5); put(g, m, x, y, z, 0, false); };
  const EDGE = PITCH / 2, line = plain(0xfff0d8), kerbs = [0x9fd8c4, 0xf7b4c0, 0xf8dc9c, 0xa8d6ec];
  const mark = (x: number, z: number, w: number, d: number, m: THREE.Material = line): void => { put(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m, x, 0.02, z, 0, false); };
  const street = (i: number, j: number): void => {
    const x = i * PITCH, z = j * PITCH, coast = j === 0, end = coast ? HALF : EDGE; flat(x - EDGE, z - EDGE, x + EDGE, z + end, road, 0);
    for (let s = -7; s <= 7; s += 3.5) { for (const e of [-1, 1]) mark(x + e * (EDGE - 0.08), z + s, 0.13, 1.8); for (const e of coast ? [-1] : [-1, 1]) mark(x + s, z + e * (EDGE - 0.08), 1.8, 0.13); }
    for (const e of [-1, 1]) for (const f of coast ? [-1] : [-1, 1]) for (const q of [0.6, 1.75, 2.9]) { mark(x + e * (EDGE - q), z + f * (HALF - 0.9), 0.62, 2); mark(x + e * (HALF - 0.9), z + f * (EDGE - q), 2, 0.62); }
    if (coast) for (const e of [-1, 1]) for (const q of [0.6, 1.75, 2.9]) mark(x + e * (EDGE - q), z + 7.6, 0.62, 2, plain([0xf7a0b4, 0xf8d070, 0x7fd0c0][Math.floor(q)]!));
    const o = coast ? new Outline(HALF * 2, HALF * 2, 0.3, 2.2, 2.2, 0.3) : new Outline(HALF * 2, HALF * 2, 2.2, 2.2, 2.2, 2.2), side: Span = coast ? [o.street[0], o.all[1] - 0.5] : o.all;
    put(lid(o), walk, x, AT, z, 0, false); put(pull(o, side, [[0, 0], [0.24, 0], [0.24, 0.16], [0, 0.2]]), plain(kerbs[(i + 2 * j + 8) % 4]!), x, 0, z, 0, false);
  };
  const harbourStreets = (): void => { const x = -PITCH, z = -PITCH; flat(x + HALF, z - EDGE, x + EDGE, z + EDGE, road, 0); flat(x - EDGE, z + HALF, x + HALF, z + EDGE, road, 0); for (let s = -7; s <= 7; s += 3.5) { mark(x + EDGE - 0.08, z + s, 0.13, 1.8); mark(x + s, z + EDGE - 0.08, 1.8, 0.13); } for (const f of [-1, 1]) for (const q of [0.6, 1.75, 2.9]) { mark(x + EDGE - q, z + f * (HALF - 0.9), 0.62, 2); mark(x + f * (HALF - 0.9), z + EDGE - q, 2, 0.62); } };

  // Buildings
  let turn = 0;
  const raise = (l: Lot): void => {
    const { x, z } = l, o = new Outline(l.w, l.d, l.r), n = turn++, S = shining[n % 3]!, G = glass[n % 2]!, y1 = AT + BASE, top = y1 + l.floors * FLOOR;
    const wall = (from: number, to: number, tone: number, low = 1) => put(dye(pull(o, o.all, [[0, from], [0, to]]), tone, low), stucco, x, 0, z);
    const lip = (span: Span, y: number, out: number, h: number, tone: number, inn = 0, shadow = true) => put(pull(o, span, inn ? [[inn, y], [out, y], [out, y + h], [inn, y + h], [inn, y]] : [[inn, y], [out, y], [out, y + h], [inn, y + h]], onWall, span !== o.all), plain(tone), x, 0, z, 0, shadow);
    const neon = (span: Span, y: number, out: number, tone = l.neon, h = 0.14) => put(dye(pull(o, span, [[out - 0.06, y], [out + 0.08, y], [out + 0.08, y + h], [out - 0.06, y + h]], bulb), tone, 1, 3.6), S, x, 0, z, 0, false);
    const show = (span: Span, y: number, h: number, cell: Cell, out: number, power = 0.85) => put(dye(pull(o, span, [[out, y], [out, y + h]], into(cell)), 0xffffff, 1, power), S, x, 0, z, 0, false);
    const look = (span: Span, y: number, h: number, kind: 0 | 1 | 2 | 3, k: number) => put(pull(o, span, [[0.04, y], [0.04, y + h]], into(pane(kind, k))), G, x, 0, z, 0, false);
    // Shops at the bottom
    wall(AT, y1, l.trim, 0.86); lip(o.all, AT, 0.12, 0.42, l.neon);
    const front = (shop: Shop, [s, e]: Span): void => {
      const [name, kind, tone, row] = shop, mid = (s + e) / 2, half = (e - s) / 2, w = Math.min(half * 2 - 0.3, 6.2); show([s, e], 0.95, 2.05, inside(kind), 0.05, 0.95);
      for (let q = 0; q <= 4; q++) { const c = s + (q / 4) * (e - s); lip([c - 0.08, c + 0.08], 0.75, 0.16, 2.35, WHITE, 0, false); } lip([s, e], 0.72, 0.24, 0.2, WHITE, 0, false);
      lip([mid - w / 2 - 0.12, mid + w / 2 + 0.12], 3.02, 0.24, 0.98, WHITE); show([mid - w / 2, mid + w / 2], 3.09, 0.84, plate(name, tone), 0.26);
      const awning = (): void => void put(pull(o, [s + 0.15, e - 0.15], [[1.5, 2.12], [1.5, 2.36], [0.1, 3]], (d, _y, _k, t) => [d / 3.2, stripe(row)[1] + (stripe(row)[3] - stripe(row)[1]) * t], false), cloth, x, 0, z); if (l.shut) during('summer', awning); else awning();
      if (l.shut) during('winter', () => { put(pull(o, [s, e], [[0.2, 0.7], [0.2, 3]], (d, y) => [d / 5, y / 0.5]), plain(0xb9c8c8), x, 0, z); for (let y = 0.9; y < 3; y += 0.3) lip([s, e], y, 0.26, 0.09, 0x93a6a8, 0, false); lip([mid - 1.5, mid + 1.5], 1.5, 0.34, 0.86, WHITE, 0, false); show([mid - 1.42, mid + 1.42], 1.56, 0.74, away(), 0.36, 0.9); });
    };
    const edge = Math.min(0.5, l.r * 0.3);
    if (l.beach) front(l.beach, [o.beach[0] + 0.5, o.beach[1] + edge - 0.3]); if (l.street) front(l.street, [o.street[0] - edge + 0.3, o.street[1] - 0.5]);
    if (l.r > 2) { lip([o.corner - 1, o.corner + 1], 0.2, 0.14, 2.95, WHITE); show([o.corner - 0.86, o.corner + 0.86], 0.25, 2.65, pane3(), 0.16, 1); }
    lip(o.all, y1 - 0.02, 0.62, 0.26, WHITE); neon(o.all, y1 + 0.05, 0.62);
    // Rooms above
    if (l.floors) wall(y1, top, l.wall, 0.9);
    for (let f = 0; f < l.floors; f++) {
      const y = y1 + f * FLOOR, w0 = y + 0.85, h = 1.45;
      if (l.look === 'bands') { const s = o.beach[0] + 0.7, e = o.street[1] - 0.7, count = Math.round((e - s) / 2.3); for (let k = 0; k < count; k++) look([s + ((e - s) * k) / count, s + ((e - s) * (k + 1)) / count], w0, h, 1, k * 3 + f + n); lip(o.all, y + 2.34, 0.55, 0.2, l.trim); lip([s, e], w0 - 0.16, 0.2, 0.16, l.trim, 0, false); lip(o.all, y + 0.36, 0.06, 0.1, l.neon, 0, false); }
      else for (const [s, e] of [o.beach, o.street]) {
        const len = e - s, count = Math.max(1, Math.floor((len - 0.6) / 2.7)); for (let k = 0; k < count; k++) { const c = s + (len * (k + 0.5)) / count; if (l.look === 'fins' && count > 2 && k === (count - 1) / 2) continue; look([c - 0.78, c + 0.78], w0, h, 0, k * 5 + f * 3 + n); lip([c - 1.02, c + 1.02], y + 2.36, 0.6, 0.18, l.trim); lip([c - 0.92, c + 0.92], w0 - 0.15, 0.24, 0.15, l.trim, 0, false); }
      }
      if (l.look !== 'bands' && l.r > 2) { look([o.beach[1] + 0.3, o.street[0] - 0.3], w0, h, 1, f + n); lip([o.beach[1], o.street[0]], y + 2.36, 0.6, 0.18, l.trim); lip([o.beach[1] + 0.1, o.street[0] - 0.1], w0 - 0.15, 0.24, 0.15, l.trim, 0, false); }
    }
    // A stepped top, with fins and a name on it
    const brow = l.floors ? l.wall : l.trim; wall(top, top + 0.75, brow); put(pull(o, o.all, [[0.02, top + 0.75], [-0.4, top + 0.75], [-0.4, top]]), plain(l.trim), x, 0, z, 0, false); lip(o.all, top + 0.62, 0.16, 0.2, l.trim, -0.42); put(lid(o, -0.3), plain(0xe8d8c0), x, top + 0.12, z, 0, false);
    if (l.look === 'fins') for (const [i, [s, e]] of ([o.beach, o.street] as const).entries()) {
      const mid = (s + e) / 2, big = e - s > 5; if (!big) continue; for (const [w, h, t] of [[2.6, 1.05, l.wall], [1.7, 1.8, l.trim]] as const) lip([mid - w, mid + w], top + 0.4, 0.12, h, t, -0.4);
      const foot = y1 + 0.24; lip([mid - 0.95, mid + 0.95], foot, 0.3, top + 2.4 - foot, l.trim, -0.3); for (const e2 of [-1, 1]) { lip([mid + e2 * 1.2 - 0.14, mid + e2 * 1.2 + 0.14], foot, 0.55, top + 1.7 - foot, l.neon, -0.2); neon([mid + e2 * 0.98 - 0.05, mid + e2 * 0.98 + 0.05], foot + 0.1, 0.36, l.neon, top + 2.1 - foot); }
      if (l.name && i === 0) { const h = Math.min(top + 2 - foot, l.name.length * 1.02); show([mid - 0.72, mid + 0.72], top + 2.1 - h, h, tower(l.name, l.neon), 0.34, 1.05); } else show([mid - 0.6, mid + 0.6], foot + 0.3, top + 1.6 - foot, bricks, 0.34, 0.9);
    }
    if (l.look === 'eyes' && l.r > 2) { lip([o.beach[1] - 0.4, o.street[0] + 0.4], top + 0.3, 0.14, 1.2, l.trim, -0.4); neon([o.beach[1] - 0.2, o.street[0] + 0.2], top + 1.1, 0.16); }
    if (l.look === 'bands') { neon([o.beach[0] + 0.3, o.street[1] - 0.3], top + 0.3, 0.06); if (l.r > 2) { const q = o.spot(o.corner), k = 1.4; put(cyl(1.5, 1.6, 2, 24), plain(l.trim), x + q.x - q.nx * k, top + 1.1, z + q.z - q.nz * k); put(cyl(1.75, 1.75, 0.22, 24), plain(l.neon), x + q.x - q.nx * k, top + 2.1, z + q.z - q.nz * k); put(cyl(0.05, 0.08, 2.6, 6), plain(WHITE), x + q.x - q.nx * k, top + 3.4, z + q.z - q.nz * k); } }
    crown(l, top + 0.14);
  };
  let sorry: Cell | null = null; const away = (): Cell => (sorry ??= plate('BACK IN JUNE', INK, '#ffe6a8', 512, 128));
  let door: Cell | null = null; const pane3 = (): Cell => (door ??= sheet.add(192, 256, (c) => { c.fillStyle = '#fff3e0'; c.fillRect(0, 0, 192, 256); for (const e of [0, 1]) { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#ffe6ac'); g.addColorStop(1, '#e8955a'); c.fillStyle = g; c.beginPath(); c.roundRect(10 + e * 90, 10, 82, 240, 8); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(51 + e * 90, 66, 26, 0, 7); c.fill(); c.fillStyle = '#c8475f'; c.fillRect(e ? 108 : 70, 130, 14, 44); } }));
  const bricks = sheet.add(64, 256, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 64, 256); for (let i = 0; i < 2; i++) for (let j = 0; j < 8; j++) { c.fillStyle = (i + j) % 2 ? '#ffe9b8' : '#ffd890'; c.beginPath(); c.roundRect(2 + i * 31, 2 + j * 32, 28, 28, 6); c.fill(); } });

  // On the roofs
  const parasol = (x: number, y: number, z: number, row: number, r = 1.2): void => during('summer', () => { put(cyl(0.05, 0.05, 2.3, 6), plain(WHITE), x, y + 1.15, z, 0, false); put(spread(new THREE.ConeGeometry(r, 0.62, 12, 1, true), stripe(row, 2)), cloth, x, y + 2.3, z, rnd()); });
  const lounger = (x: number, y: number, z: number, ry: number, row: number): void => during('summer', () => { const g = mergeGeometries([box(0.72, 0.14, 1.3).translate(0, 0.32, 0.3), box(0.72, 0.14, 0.95).rotateX(0.62).translate(0, 0.56, -0.7), box(0.62, 0.3, 0.1).translate(0, 0.15, 0.8), box(0.62, 0.3, 0.1).translate(0, 0.15, -0.3)])!; put(g, plain(WHITE), x, y, z, ry, false); put(spread(new THREE.PlaneGeometry(0.6, 1.2).rotateX(-Math.PI / 2), stripe(row, 0.6)), cloth, x + Math.sin(ry) * 0.3, y + 0.4, z + Math.cos(ry) * 0.3, ry, false); });
  const swim = (x: number, y: number, z: number, w: number, d: number): void => { const o = new Outline(w, d, Math.min(w, d) * 0.42, 0.5, 0.5, Math.min(w, d) * 0.42); put(pull(o, o.all, [[0.42, 0], [0.42, 0.34], [0, 0.34], [0, 0.2]]), plain(WHITE), x, y, z); put(lid(o), pool, x, y + 0.24, z, 0, false); };
  const crown = (l: Lot, y: number): void => {
    const { x, z, w, d } = l;
    if (l.top === 'pool') { swim(x - w * 0.1, y, z + d * 0.08, w * 0.5, d * 0.44); parasol(x + w * 0.27, y, z - d * 0.2, 0); parasol(x + w * 0.27, y, z + d * 0.18, 2); lounger(x + w * 0.24, y, z, 0.6, 1); }
    if (l.top === 'deck') { put(box(w * 0.62, 0.12, d * 0.6), plain(TIMBER), x, y + 0.06, z, 0, false); for (let i = 0; i < 3; i++) lounger(x - w * 0.2 + i * w * 0.2, y + 0.12, z + d * 0.08, 0.3, [0, 2, 4][i]!); parasol(x - w * 0.1, y + 0.1, z - d * 0.12, 3); parasol(x + w * 0.16, y + 0.1, z - d * 0.12, 1); }
    if (l.top === 'tank') { const tx = x - w * 0.18, tz = z - d * 0.1; for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) put(cyl(0.09, 0.09, 1.8, 6), plain(STEEL, true), tx + i * 0.8, y + 0.9, tz + j * 0.8); put(cyl(1.5, 1.5, 2, 22), plain(l.trim), tx, y + 2.8, tz); for (const k of [2.3, 3.3]) put(cyl(1.54, 1.54, 0.34, 22), plain(l.neon), tx, y + k, tz); put(new THREE.ConeGeometry(1.75, 0.9, 22), plain(l.neon), tx, y + 4.25, tz); }
    put(box(1.3, 0.8, 1), plain(0xd8dcd8), x - w * 0.3, y + 0.4, z - d * 0.32); put(cyl(0.34, 0.34, 0.08, 12), plain(0x5a6470), x - w * 0.3, y + 0.84, z - d * 0.32, 0, false);
  };

  // Along the streets
  const trunk = (h: number, lean: number): THREE.BufferGeometry => { const g = new THREE.CylinderGeometry(0.13, 0.26, h, 8, 6).translate(0, h / 2, 0), at = g.attributes['position']!; for (let i = 0; i < at.count; i++) { const k = at.getY(i) / h, ring = 1 + (Math.round(k * 6) % 2) * 0.16; at.setXYZ(i, at.getX(i) * ring + lean * k * k, at.getY(i), at.getZ(i) * ring); } g.computeVertexNormals(); return g; };
  const crowns = new Map<THREE.Group, THREE.Matrix4[]>(), place = new THREE.Object3D();
  const palm = (x: number, z: number, h = 6, y = AT): void => { const ry = rnd() * 6.28, lean = 0.3 + rnd() * 0.7; put(trunk(h, lean), plain(0xc8a684), x, y, z, ry); const tile = tileAt(x, z), list = crowns.get(tile) ?? []; crowns.set(tile, list); place.position.set(x + Math.cos(ry) * lean, y + h, z - Math.sin(ry) * lean); place.rotation.set(0, rnd() * 6.28, 0); place.scale.setScalar(0.85 + rnd() * 0.35); place.updateMatrix(); list.push(place.matrix.clone()); };
  const beds = new Map<THREE.Group, THREE.Matrix4[]>(), flowers = [ROSE, GOLD, 0xff8a5c, WHITE, 0xd86ab8];
  const bed = (x: number, z: number, w: number, d: number): void => { put(box(w, 0.42, d), plain(WHITE), x, AT + 0.21, z); const tile = tileAt(x, z), list = beds.get(tile) ?? []; beds.set(tile, list); for (let i = 0; i < w * d * 14; i++) { place.position.set(x + (rnd() - 0.5) * (w - 0.2), AT + 0.5 + rnd() * 0.32, z + (rnd() - 0.5) * (d - 0.2)); place.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); place.scale.setScalar(0.7 + rnd() * 0.5); place.updateMatrix(); list.push(place.matrix.clone()); } for (let i = 0; i < w * d * 3.5; i++) put(new THREE.OctahedronGeometry(0.13 + rnd() * 0.07), plain(flowers[Math.floor(rnd() * 5)]!), x + (rnd() - 0.5) * (w - 0.2), AT + 0.78 + rnd() * 0.18, z + (rnd() - 0.5) * (d - 0.2), rnd() * 3, false); };
  const bench = (x: number, z: number, ry: number, tone = MINT): void => { put(mergeGeometries([box(1.9, 0.1, 0.6).translate(0, 0.48, 0), box(1.9, 0.5, 0.1).rotateX(-0.2).translate(0, 0.84, -0.3), box(0.12, 0.48, 0.5).translate(-0.75, 0.24, 0), box(0.12, 0.48, 0.5).translate(0.75, 0.24, 0)])!, plain(tone), x, AT, z, ry); };
  const poles: [number, number][] = [];
  const lamp = (x: number, z: number): void => { put(cyl(0.09, 0.14, 4.3, 8), plain(TEAL), x, AT + 2.15, z); put(cyl(0.26, 0.32, 0.4, 10), plain(TEAL), x, AT + 0.2, z); put(box(1.5, 0.12, 0.12), plain(TEAL), x, AT + 4.2, z); for (const e of [-0.72, 0.72]) put(dye(bulbs(new THREE.SphereGeometry(0.34, 12, 9)), 0xffe2b0, 1, 3.2), shining[0]!, x + e, AT + 4.5, z, 0, false); poles.push([x, z]); };
  const wheelAt = (z: number, r = 0.27): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, 0.13, 12).rotateZ(Math.PI / 2).translate(0, r, z);
  const scooter = (x: number, z: number, ry: number, tone: number): void => { put(mergeGeometries([box(0.42, 0.42, 0.85).translate(0, 0.62, -0.32), box(0.36, 0.1, 0.8).translate(0, 0.32, 0.25), box(0.44, 0.66, 0.1).rotateX(-0.24).translate(0, 0.66, 0.6), box(0.3, 0.24, 0.24).translate(0, 1.1, 0.5)])!, plain(tone), x, AT, z, ry); put(mergeGeometries([wheelAt(-0.5), wheelAt(0.75), box(0.4, 0.12, 0.7).translate(0, 0.89, -0.32), box(0.72, 0.06, 0.06).translate(0, 1.18, 0.46)])!, plain(INK), x, AT, z, ry); };
  const cruiser = (x: number, z: number, ry: number, tone: number): void => { const ring = (q: number) => new THREE.TorusGeometry(0.42, 0.05, 5, 16).rotateY(Math.PI / 2).translate(0, 0.44, q), bar = (y0: number, z0: number, y1: number, z1: number) => { const len = Math.hypot(y1 - y0, z1 - z0); return box(0.07, len, 0.07).rotateX(Math.atan2(z1 - z0, y1 - y0)).translate(0, (y0 + y1) / 2, (z0 + z1) / 2); }; put(mergeGeometries([ring(-0.62), ring(0.62)])!, plain(INK), x, AT, z, ry); put(mergeGeometries([bar(0.44, -0.62, 0.5, 0), bar(0.5, 0, 0.98, -0.28), bar(0.44, -0.62, 0.88, -0.26), bar(0.5, 0, 0.92, 0.46), bar(0.88, -0.26, 0.92, 0.46), bar(0.44, 0.62, 1.12, 0.42), box(0.6, 0.06, 0.06).translate(0, 1.12, 0.38), box(0.24, 0.1, 0.34).translate(0, 1.02, -0.3), box(0.36, 0.26, 0.28).translate(0, 0.98, 0.66)])!, plain(tone), x, AT, z, ry); };
  const garland = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, sag = 0.9): void => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.7); for (let i = 0; i <= n; i++) { const k = i / n; put(dye(bulbs(new THREE.OctahedronGeometry(0.12)), [0xffe08a, 0xff9ab0, 0x9af0dc, 0xffc06a][i % 4]!, 1, 4), shining[1]!, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * sag, z0 + (z1 - z0) * k, 0, false); } };
  const table = (x: number, z: number, row: number): void => { put(cyl(0.6, 0.6, 0.07, 16), plain(WHITE), x, AT + 0.8, z, 0, false); put(cyl(0.06, 0.2, 0.8, 8), plain(STEEL, true), x, AT + 0.4, z, 0, false); for (const q of [0.6, 2.7, 4.8]) put(cyl(0.24, 0.2, 0.46, 10), plain([CORAL, TEAL, GOLD][row % 3]!), x + Math.cos(q) * 0.95, AT + 0.23, z + Math.sin(q) * 0.95, 0, false); parasol(x, AT, z, row, 1.45); };
  /** Sand the wind has left: a heap against a wall, or long ripples across a road. */
  const drift = (x: number, z: number, r: number, y = AT): void => during('winter', () => { for (let i = 0; i < 5; i++) { const heap = y > 0, g = new THREE.SphereGeometry(1, 10, 4, 0, 6.283, 0, Math.PI / 2).scale(r * (heap ? 0.55 : 0.9) * (1 - i * 0.09), heap ? 0.5 - i * 0.07 : 0.07, heap ? r * 0.4 : 0.24); put(g, plain(0xf0d8a4), x + (heap ? (rnd() - 0.5) * r * 0.9 : (i % 2) * 0.6), y - 0.02, z + (heap ? (rnd() - 0.5) * r * 0.7 : (i - 2) * 0.75), heap ? rnd() * 3 : 0.25, false); } });

  // Landmarks
  const cone = (x: number, y: number, z: number, s: number): void => {
    const g = new THREE.ConeGeometry(1.35 * s, 3.4 * s, 16, 7, true).rotateX(Math.PI).toNonIndexed(), c = new Float32Array(g.attributes['position']!.count * 3); for (let q = 0; q < c.length / 18; q++) { TINT.setHex((q + Math.floor(q / 16)) % 2 ? 0xd9964a : 0xc27a34); for (let v = 0; v < 6; v++) TINT.toArray(c, (q * 6 + v) * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); put(g, stucco, x, y + 1.7 * s, z);
    for (const [r, h, dx, dz, t] of [[1.42, 3.75, 0, 0, PINK], [1.14, 5, 0.1, 0.05, 0x8fdcc0], [0.86, 6.05, -0.05, 0, WHITE]] as const) { put(new THREE.SphereGeometry(r * s, 22, 14), plain(t), x + dx * s, y + h * s, z + dz * s); for (let k = 0; k < 9; k++) { const q = (k / 9) * 6.283; put(new THREE.SphereGeometry(r * 0.27 * s, 8, 6), plain(t), x + (dx + Math.cos(q) * r * 0.86) * s, y + (h - r * (0.5 + (k % 3) * 0.12)) * s, z + (dz + Math.sin(q) * r * 0.86) * s, 0, false); } }
    put(new THREE.SphereGeometry(0.34 * s, 14, 10), plain(0xe0203c), x, y + 7.05 * s, z); put(box(0.24 * s, 1.9 * s, 0.5 * s), plain(0xe0a860), x - 0.75 * s, y + 5.9 * s, z - 0.4 * s).rotation.z = 0.4;
  };
  const duck = (x: number, y: number, z: number, s: number): void => {
    const ball = (r: number, sx: number, sy: number, sz: number, tone: number, dx: number, dy: number, dz: number) => put(new THREE.SphereGeometry(r * s, 24, 16).scale(sx, sy, sz).translate(dx * s, dy * s, dz * s), plain(tone), x, y, z, Math.PI / 4); const Y = 0xffc92e;
    ball(1.5, 1, 0.78, 1.28, Y, 0, 1.1, 0); ball(0.98, 1, 0.98, 1, Y, 0, 2.75, 0.85); ball(0.5, 1.15, 0.34, 1, 0xf2701e, 0, 2.6, 1.85); ball(0.5, 1.02, 0.26, 0.8, 0xd95c14, 0, 2.42, 1.72); ball(0.66, 0.75, 0.8, 1.1, Y, 0, 1.75, -1.65); for (const e of [-1, 1]) { ball(0.17, 1, 1.35, 0.7, 0x1c1830, e * 0.46, 3.05, 1.62); ball(0.06, 1, 1, 1, 0xffffff, e * 0.43, 3.17, 1.74); ball(0.85, 0.4, 0.62, 1.05, 0xf5b31a, e * 1.42, 1.3, -0.1); }
  };
  const claw = (x: number, z: number): void => {
    put(box(3, 1.3, 2.6), plain(0xd8386c), x, AT + 0.65, z); put(box(3.1, 0.14, 2.7), plain(GOLD), x, AT + 1.36, z); for (const i of [-1, 1]) for (const j of [-1, 1]) put(box(0.2, 2.9, 0.2), plain(WHITE), x + i * 1.38, AT + 2.8, z + j * 1.18); put(box(3, 2.8, 0.08), plain(0x5a3a9c), x, AT + 2.8, z - 1.2, 0, false); put(box(0.08, 2.8, 2.3), plain(0x6a48b0), x - 1.42, AT + 2.8, z, 0, false);
    put(box(3.2, 1.2, 2.8), plain(TEAL), x, AT + 4.8, z); const cell = plate('ALMOST!', ROSE, '#fff6c8', 384, 128); put(dye(spread(new THREE.PlaneGeometry(2.9, 0.98), cell), 0xffffff, 1, 1), shining[1]!, x, AT + 4.8, z + 1.42, 0, false); put(dye(spread(new THREE.PlaneGeometry(2.5, 0.9), cell), 0xffffff, 1, 1), shining[1]!, x + 1.62, AT + 4.8, z, Math.PI / 2, false);
    for (let i = 0; i < 26; i++) put(new THREE.SphereGeometry(0.34 + rnd() * 0.1, 10, 8), plain([PINK, GOLD, MINT, SKY, CORAL, LILAC][i % 6]!), x + (rnd() - 0.5) * 2.2, AT + 1.6 + rnd() * 0.55, z + (rnd() - 0.5) * 1.8, 0, false); put(cyl(0.05, 0.05, 1.1, 6), plain(STEEL, true), x + 0.3, AT + 3.6, z, 0, false); for (let k = 0; k < 3; k++) { const m = put(box(0.1, 0.7, 0.1).translate(0, -0.3, 0).rotateX(0.5), plain(STEEL, true), x + 0.3, AT + 3.05, z, (k / 3) * 6.283, false); m.updateMatrix(); }
    for (let k = 0; k < 8; k++) put(dye(bulbs(new THREE.SphereGeometry(0.13, 8, 6)), 0xffe08a, 1, 4), shining[1]!, x - 1.45 + k * 0.415, AT + 5.5, z + 1.35, 0, false);
  };
  const bigSign = (cell: Cell, w: number, h: number, x: number, y: number, z: number, ry: number, tone: number, back: number, S: THREE.Material): void => { for (let k = 0; k < 6; k++) { const q = -k * 0.07; put(dye(spread(new THREE.PlaneGeometry(w, h), cell), k ? back : tone, 1, k ? 0.8 : 2.4), S, x + Math.sin(ry) * q, y, z + Math.cos(ry) * q, ry, false); } };

  const hotel = (cx: number, cz: number): void => {
    const x = cx - 1.6, z = cz - 1.6, o = new Outline(14.6, 14.6, 7), S = shining[2]!, G = glass[0]!, base = 4.3, H = 2.55, floors = 4, y1 = AT + base, top = y1 + floors * H, [a0, a1] = [o.beach[0] + 0.5, o.street[1] - 0.5];
    const wall = (line: [number, number][], tone: number, low = 1, span: Span = o.all) => put(dye(pull(o, span, line), tone, low), stucco, x, 0, z), lip = (span: Span, y: number, out: number, h: number, tone: number, inn = 0, shadow = true) => put(pull(o, span, inn ? [[inn, y], [out, y], [out, y + h], [inn, y + h], [inn, y]] : [[inn, y], [out, y], [out, y + h], [inn, y + h]], onWall, span !== o.all), plain(tone), x, 0, z, 0, shadow);
    const neon = (span: Span, y: number, out: number, tone: number, h = 0.15) => put(dye(pull(o, span, [[out - 0.06, y], [out + 0.09, y], [out + 0.09, y + h], [out - 0.06, y + h]], bulb), tone, 1, 3.6), S, x, 0, z, 0, false), show = (span: Span, y: number, h: number, cell: Cell, out: number, power = 1.2) => put(dye(pull(o, span, [[out, y], [out, y + h]], into(cell)), 0xffffff, 1, power), S, x, 0, z, 0, false);
    wall([[0, AT], [0, y1]], 0xfbe6d8, 0.88); lip(o.all, AT, 0.14, 0.5, ROSE); const bays = 9; for (let k = 0; k < bays; k++) { const s = a0 + ((a1 - a0) * k) / bays, e = a0 + ((a1 - a0) * (k + 1)) / bays; show([s + 0.3, e - 0.3], 0.8, 2.6, inside('lobby'), 0.05, 1); lip([s - 0.16, s + 0.16], AT, 0.42, base - 0.2, WHITE); } lip(o.all, y1 - 0.3, 1.05, 0.36, WHITE); neon(o.all, y1 - 0.2, 1.05, ROSE);
    wall([[0, y1], [0, top]], PINK, 0.92);
    for (let f = 0; f < floors; f++) {
      const y = y1 + f * H, count = 11; for (let k = 0; k < count; k++) { const s = a0 + ((a1 - a0) * k) / count, e = a0 + ((a1 - a0) * (k + 1)) / count; if (Math.abs((s + e) / 2 - o.corner) < 1.2) continue; put(pull(o, [s + 0.25, e - 0.25], [[0.04, y + 0.1], [0.04, y + 2.05]], into(pane(2, (k * 2 + f) % 3))), G, x, 0, z, 0, false);
        lip([s + 0.1, e - 0.1], y - 0.02, 1.15, 0.2, WHITE); put(dye(pull(o, [s + 0.1, e - 0.1], [[1.05, y + 0.18], [1.17, y + 0.18], [1.17, y + 0.8], [1.05, y + 0.8], [1.05, y + 0.18]], onWall, true), (k + f) % 2 ? 0xfac0c8 : WHITE), stucco, x, 0, z, 0, false);
        if ((k * 7 + f * 3) % 5 < 2) during('summer', () => { const c = (s + e) / 2 + ((k % 3) - 1) * 0.25; put(pull(o, [c - 0.36, c + 0.36], [[1.2, y + 0.12], [1.21, y + 0.86], [1, y + 0.87]], (_s, _y, q, t) => [q * 0.5, stripe((k + f * 2) % 7)[1] + 0.085 * t]), cloth, x, 0, z, 0, false); }); }
    }
    lip(o.all, top - 0.1, 0.5, 0.3, WHITE); neon(o.all, top + 0.02, 0.5, 0xffc46a); wall([[0, top + 0.2], [0, top + 1]], PINK); put(pull(o, o.all, [[0, top + 1], [-0.4, top + 1], [-0.4, top]]), plain(WHITE), x, 0, z, 0, false); put(lid(o, -0.3), plain(0xf0dcc0), x, top + 0.2, z, 0, false);
    // The tower behind the pool, stepped like a wedding cake
    const t = new Outline(9, 9, 4), tx = x - 2.6, tz = z - 2.6; for (const [out, y0, y2] of [[0, top + 0.2, top + 3], [-1.1, top + 3, top + 4.5]] as const) { put(dye(pull(t, t.all, [[out, y0], [out, y2]]), PINK, 0.94), stucco, tx, 0, tz); put(pull(t, t.all, [[out - 0.3, y2], [out + 0.35, y2], [out + 0.35, y2 + 0.24], [out - 0.3, y2 + 0.24]]), plain(WHITE), tx, 0, tz); put(lid(t, out + 0.1), plain(0xf0dcc0), tx, y2 + 0.14, tz, 0, false); put(dye(pull(t, t.all, [[out + 0.34, y2 + 0.05], [out + 0.46, y2 + 0.05], [out + 0.46, y2 + 0.18], [out + 0.34, y2 + 0.18]], bulb), ROSE, 1, 3.6), S, tx, 0, tz, 0, false); } for (let k = 0; k < 6; k++) { const s = 0.7 + k * 2.2; put(pull(t, [s, s + 1.5], [[0.04, top + 0.8], [0.04, top + 2.4]], into(pane(0, k))), G, tx, 0, tz, 0, false); }
    put(cyl(0.07, 0.1, 3.4, 8), plain(WHITE), tx, top + 6.2, tz); put(new THREE.SphereGeometry(0.24, 12, 8), plain(GOLD, true), tx, top + 7.9, tz); put(spread(new THREE.PlaneGeometry(1.7, 0.9).translate(0.9, 0, 0), stripe(0, 0.7)), cloth, tx, top + 7.2, tz, 0.4, false);
    swim(x + 3.1, top + 0.2, z + 3.1, 4.6, 4.6); for (const [px, pz, r] of [[5.6, -1.6, 0], [-1.6, 5.6, 2], [0.9, 5.7, 4], [5.8, -4, 5]] as const) { parasol(x + px, top + 0.2, z + pz, r, 1.15); lounger(x + px - 0.2, top + 0.2, z + pz + 0.9, 0.8, r); }
    // Its name, facing whoever arrives by ship
    const q = o.spot(o.corner), k0 = q.nx, foot = y1 + 0.1; for (const [w, out, y2, tone] of [[2.5, 0.9, top + 1.7, WHITE], [1.7, 1.25, top + 2.5, ROSE]] as const) put(box(w, y2 - foot, 1), plain(tone), x + q.x + k0 * (out - 0.5), (foot + y2) / 2, z + q.z + k0 * (out - 0.5), Math.PI / 4); const cell = tower('GRAND', ROSE, '#fff2d0'); put(dye(spread(new THREE.PlaneGeometry(1.6, 7), cell), 0xffffff, 1, 1.1), S, x + q.x + k0 * 1.29, top - 1.6, z + q.z + k0 * 1.29, Math.PI / 4, false);
    const name = cutout('GRAND HOTEL', 896, 160); for (const e of [-1, 1]) for (const k of [0, 1]) put(cyl(0.07, 0.07, 1.6, 6), plain(STEEL, true), tx + 3.2 + e * (1.2 + k * 2.2), top + 3.8, tz + 3.2 - e * (1.2 + k * 2.2)); bigSign(name, 10.4, 1.9, tx + 3.2, top + 5.5, tz + 3.2, Math.PI / 4, 0xff7a9c, 0xa8284c, S);
    // The terrace
    put(cyl(4.6, 4.6, 0.05, 40), plain(0xf7e2cc), cx + 6.3, AT + 0.02, cz + 6.3, 0, false); put(new THREE.RingGeometry(4.2, 4.45, 40).rotateX(-Math.PI / 2), plain(ROSE), cx + 6.3, AT + 0.055, cz + 6.3, 0, false); for (const [px, pz, r] of [[-6.6, 8.2, 0], [-3.4, 8.2, 0], [8.2, -6.6, 0], [8.2, -3.4, 0]] as const) table(cx + px, cz + pz, r); bed(cx - 0.4, cz + 9.6, 2.6, 0.8); bed(cx + 9.6, cz - 0.4, 0.8, 2.6); for (const [px, pz, h] of [[-9.4, 9.5, 6.4], [9.5, -9.4, 6.4], [2.2, 9.6, 5], [9.6, 2.2, 5]] as const) palm(cx + px, cz + pz, h);
  };

  // ---- block by block ----
  const at = (i: number, j: number, f: (x: number, z: number) => void): void => f(i * PITCH, j * PITCH), lots = (i: number, j: number): void => { for (const l of LOTS[`${i},${j}`]!) raise({ ...l, x: i * PITCH + l.x, z: j * PITCH + l.z }); };
  for (const [i, j] of TOWN) { street(i, j); if (LOTS[`${i},${j}`]) lots(i, j); yield; }
  harbourStreets(); at(0, -1, hotel); yield;
  // Your own corner: ice cream, and a sunburst where your stand goes
  { cone(-4.7, AT + BASE + 0.5, 4.5, 0.95); put(cyl(4.3, 4.3, 0.04, 48), plain(0xf9e6cc), 6.6, AT + 0.02, 6.6, 0, false); for (let k = 0; k < 12; k++) { const g = new THREE.CircleGeometry(4.1, 3, (k / 12) * 6.283, 0.26).rotateX(-Math.PI / 2); put(g, plain([CORAL, GOLD, TEAL][k % 3]!), 6.6, AT + 0.05, 6.6, 0, false); } put(new THREE.RingGeometry(4.12, 4.4, 48).rotateX(-Math.PI / 2), plain(TEAL), 6.6, AT + 0.055, 6.6, 0, false);
    for (const [x, z, r] of [[1.6, 6.8, 0], [1.2, 3.2, 2]] as const) table(x, z, r); bench(-8.9, 1.2, Math.PI / 2, CORAL); palm(-9.4, 9.2, 6.5); palm(-9.4, -4, 7); palm(9.5, -9.3, 7); palm(0.2, 9.4, 5.6); bed(-3.2, 9.6, 3, 0.8); bed(9.7, -4.6, 0.8, 3); scooter(3.4, 9.5, 0.3, SKY); scooter(4.6, 9.5, 0.2, ROSE); lamp(9.7, -7.2); lamp(-9.7, 6); garland(8.1, 4.6, -0.2, -1, 4.6, 7.8, 1); garland(8.1, 4.6, -0.2, 0.2, 4.4, 1, 0.4); drift(-1.2, 1, 1.5); drift(8.6, -8.4, 1.8); drift(12.6, 4, 2.2, 0); drift(-12, -3, 2.6, 0); }
  yield;
  // The arcade: a very large duck, and a machine that has never let go of anything
  at(1, 0, (x, z) => { duck(x - 5, AT + 7.6, z - 0.4, 1.2); claw(x - 5.9, z + 6.2); for (const [w, h, t] of [[9.4, 2.4, 0xd8386c], [6.4, 3.6, GOLD], [3.4, 4.6, 0xd8386c]] as const) put(box(w, h, 0.5), plain(t), x, AT + BASE + h / 2 + 2.9, z + 3.7); const name = plate('LAST QUARTER ARCADE', 0x43257c, '#ffe05a', 1024, 160); put(dye(spread(new THREE.PlaneGeometry(9, 1.5), name), 0xffffff, 1, 1.3), shining[1]!, x, AT + 7.9, z + 3.98, 0, false); for (let k = 0; k < 40; k++) { const e = (k / 40) * 2 * (9.3 + 1.7), u = e < 9.3 ? [-4.65 + e, 0.85] : e < 11 ? [4.65, 0.85 - (e - 9.3)] : e < 20.3 ? [4.65 - (e - 11), -0.85] : [-4.65, -0.85 + (e - 20.3)]; put(dye(bulbs(new THREE.SphereGeometry(0.12, 7, 5)), k % 2 ? 0xffe08a : 0xff8ab8, 1, 4), shining[1]!, x + u[0]!, AT + 7.9 + u[1]!, z + 4.05, 0, false); }
    // The shooting gallery
    { const gx = x + 3.8, gz = z + 6; put(box(6.4, 1, 0.7), plain(0xf5ac28), gx, AT + 0.5, gz + 1.1); put(box(6.4, 3.2, 0.2), plain(BLUE), gx, AT + 1.6, gz - 1.1); for (const e of [-3.1, 3.1]) put(box(0.22, 3.2, 2.4), plain(WHITE), gx + e, AT + 1.6, gz); put(spread(box(6.8, 0.12, 3).rotateX(0.2), stripe(0, 3)), cloth, gx, AT + 3.5, gz + 0.1); put(dye(spread(new THREE.PlaneGeometry(5.6, 0.9), plate('NOBODY WINS', CORAL, '#fff6c8')), 0xffffff, 1, 1), shining[0]!, gx, AT + 3.75, gz + 1.62, 0, false); for (let r = 0; r < 2; r++) for (let k = 0; k < 6; k++) { const dx = gx - 2.4 + k * 0.95 + r * 0.3, dy = AT + 1.35 + r * 0.95; put(new THREE.SphereGeometry(0.27, 10, 8).scale(1.2, 0.85, 0.6), plain(0xffc92e), dx, dy, gz - 0.7, 0, false); put(new THREE.SphereGeometry(0.18, 10, 8), plain(0xffc92e), dx + 0.22, dy + 0.3, gz - 0.7, 0, false); put(box(0.18, 0.07, 0.1), plain(CORAL), dx + 0.44, dy + 0.27, gz - 0.68, 0, false); } }
    palm(x - 9.4, z + 9.3, 6.2); palm(x - 9.5, z - 5, 7); palm(x + 9.4, z + 9.2, 6.5); lamp(x - 9.7, z + 2); lamp(x + 9.7, z - 5); scooter(x - 9.6, z - 1.4, 1.6, MINT); scooter(x - 9.6, z - 2.6, 1.6, GOLD); drift(x - 8.2, z + 3, 1.6); drift(x - 12.4, z - 6, 2.4, 0); });
  yield;
  // The cinema's front, and the surf shop
  at(-1, 0, (x, z) => { const now = plate('SHARK 9: STILL HUNGRY', 0xfff3d6, '#c8203c', 768, 128); put(box(2.4, 1.5, 7.4), plain(ROSE), x + 8.6, AT + 4.6, z - 3.4); put(dye(spread(new THREE.PlaneGeometry(7, 1.2), now), 0xffffff, 1, 0.9), shining[0]!, x + 9.82, AT + 4.6, z - 3.4, Math.PI / 2, false); put(dye(spread(new THREE.PlaneGeometry(2.3, 1.2), now), 0xffffff, 1, 0.9), shining[0]!, x + 8.6, AT + 4.6, z + 0.32, 0, false); for (let k = 0; k < 12; k++) put(dye(bulbs(new THREE.SphereGeometry(0.13, 7, 5)), 0xffe08a, 1, 4), shining[0]!, x + 9.7, AT + 3.78, z - 6.9 + k * 0.64, 0, false);
    const sign = tower('RIALTO', INK, '#ff8ab0'); put(box(1.7, 7.4, 0.6), plain(GOLD), x + 9, AT + 9.2, z + 0.7); for (const e of [0, Math.PI]) put(dye(spread(new THREE.PlaneGeometry(1.45, 7), sign), 0xffffff, 1, 1.5), shining[0]!, x + 9, AT + 9.2, z + 0.7 + (e ? -0.33 : 0.33), e, false); put(dye(spread(new THREE.PlaneGeometry(0.55, 7), sign), 0xffffff, 1, 1.5), shining[0]!, x + 9.87, AT + 9.2, z + 0.7, Math.PI / 2, false);
    for (const [bx, t, s] of [[-3, ROSE, WHITE], [-1.6, GOLD, TEAL], [-0.2, WHITE, CORAL], [1.2, TEAL, WHITE]] as const) { put(new THREE.SphereGeometry(1, 16, 10).scale(0.42, 1.75, 0.1).rotateX(-0.12), plain(t), x + bx + 3.4, AT + 1.75, z + 8.35); put(box(0.1, 3, 0.05).rotateX(-0.12), plain(s), x + bx + 3.4, AT + 1.75, z + 8.44, 0, false); }
    put(new THREE.SphereGeometry(1, 20, 12).scale(4.6, 0.2, 1.05), plain(GOLD), x + 1, AT + BASE + 2.4, z + 5.4, 0.18); put(box(8.2, 0.12, 0.2), plain(ROSE), x + 1, AT + BASE + 2.58, z + 5.4, 0.18, false); for (const e of [-2, 2]) put(cyl(0.1, 0.1, 1.6, 6), plain(WHITE), x + 1 + e, AT + BASE + 1.5, z + 5.4);
    palm(x + 9.5, z + 9.2, 6.4); palm(x + 9.6, z - 9.2, 7); palm(x - 9.4, z + 9, 6); lamp(x + 9.7, z + 3.6); cruiser(x + 9.6, z + 5.4, 0.2, CORAL); cruiser(x + 9.6, z + 6.8, 0.1, MINT); drift(x + 8.6, z + 2, 1.5); drift(x + 12.2, z - 6, 2.2, 0); });
  yield;

  // The blocks behind get the same palms, flowers and lamps
  for (const [i, j] of TOWN.slice(4)) at(i, j, (x, z) => { const coast = j === 0; for (const [px, pz] of [[9.5, 9.2], [9.6, 0.6], [9.6, -9.2], [-9.4, 9.4], [0.4, 9.6]] as const) palm(x + px, z + pz, 5.6 + rnd() * 1.8); lamp(x + 9.7, z - 4.6); if (!coast) lamp(x - 4.6, z + 9.7); bed(x + 9.7, z + 4.6, 0.8, 3); bed(x + 5, z + 9.6, 3, 0.8); bench(x + 9.4, z - 1.8, Math.PI / 2, [MINT, CORAL, SKY][(i + 6) % 3]!); scooter(x + 9.6, z - 6.8, 1.6, [ROSE, SKY, GOLD][(j + 6) % 3]!); drift(x + 8.6, z + 7.4, 1.5); drift(x + 12.4, z, 2.2, 0); }); yield;
  at(1, -1, (x, z) => { for (let k = 0; k < 8; k++) put(new THREE.TorusGeometry(1.7, 0.5, 10, 6, Math.PI / 4).rotateZ((k * Math.PI) / 4), plain(k % 2 ? WHITE : CORAL), x - 3.4, AT + BASE + FLOOR + 3, z + 5.6, Math.PI / 4); });
  at(2, 0, (x, z) => { swim(x - 2.5, AT, z + 4, 7, 4.4); for (const [px, r] of [[-7.4, 0], [2.4, 2]] as const) { parasol(x + px, AT, z + 3.4, r); lounger(x + px, AT, z + 5, 0.2, r); } const m = tower('MOTEL', TEAL, '#ffe6a8'); for (const e of [-0.6, 0.6]) put(cyl(0.1, 0.1, 9, 8), plain(STEEL, true), x + 6 + e, AT + 4.5, z + 5 - e); put(box(1.9, 5.4, 0.5), plain(GOLD), x + 6, AT + 6.8, z + 5, Math.PI / 4); put(dye(spread(new THREE.PlaneGeometry(1.6, 5), m), 0xffffff, 1, 1.2), shining[1]!, x + 6.2, AT + 6.8, z + 5.2, Math.PI / 4, false); });
  yield;

  // Palms, flowers, shutters and lamplight, a block's worth in one go
  const frond = ((): THREE.BufferGeometry => {
    const pos: number[] = [], col: number[] = [], tip = new THREE.Color(0x9fcf52), root = new THREE.Color(0x3f8a3c), c = new THREE.Color(), one = (turnTo: number, lift: number, long: number) => { const N = 6, at2 = (i: number, side: number): number[] => { const k = i / N, w = side * (i === 0 ? 0.1 : i === N ? 0 : (i % 2 ? 0.5 : 0.34) * (1.25 - k * 0.7)), r = 0.12 + k * long, y = 0.12 + lift * k - (lift + 1.35) * k * k - Math.abs(w) * 0.5, q = turnTo; return [Math.cos(q) * r - Math.sin(q) * w, y, Math.sin(q) * r + Math.cos(q) * w]; }; for (let i = 0; i < N; i++) for (const side of [-1, 1]) { const A = at2(i, 0), B = at2(i + 1, 0), C = at2(i, side), D = at2(i + 1, side); for (const v of side > 0 ? [A, D, B, A, C, D] : [A, B, D, A, D, C]) { pos.push(...v); c.lerpColors(root, tip, Math.min(1, Math.hypot(v[0]!, v[2]!) / long)); col.push(c.r, c.g, c.b); } } };
    for (let k = 0; k < 7; k++) one((k / 7) * 6.283, 0.55, 2.35); for (let k = 0; k < 5; k++) one((k / 5) * 6.283 + 0.4, 1.35, 1.9); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; })();
  const green = std({ roughness: 0.7, side: THREE.DoubleSide, vertexColors: true });
  green.onBeforeCompile = (s) => { s.uniforms['clock'] = clock; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float clock;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat far=dot(transformed.xz,transformed.xz), wind=clock*1.4+instanceMatrix[3].x*.21+instanceMatrix[3].z*.17; transformed.y+=sin(wind+transformed.x*1.7)*.035*far; transformed.x+=sin(wind*.7)*.02*far;'); };
  for (const [tile, list] of crowns) { const m = new THREE.InstancedMesh(frond, green, list.length); list.forEach((v, n) => { m.setMatrixAt(n, v); m.setColorAt(n, TINT.setScalar(0.82 + rnd() * 0.36)); }); m.castShadow = m.receiveShadow = true; tile.add(m); }
  const leaves = std({ color: 0x5f9a3a, roughness: 0.8, side: THREE.DoubleSide }), leaf = new THREE.CircleGeometry(0.24, 4); for (const [tile, list] of beds) { const m = new THREE.InstancedMesh(leaf, leaves, list.length); list.forEach((v, n) => { m.setMatrixAt(n, v); m.setColorAt(n, TINT.setScalar(0.72 + rnd() * 0.56)); }); m.receiveShadow = true; tile.add(m); }
  const gm = texture(glow(), true), shine = { map: gm, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false } as const, halo = new THREE.MeshBasicMaterial({ ...shine, color: 0xffb860 }), pools = new THREE.MeshBasicMaterial({ ...shine, color: 0xff9c60 });
  // All four corners of a halo sit in the middle of its lamp. The shader pulls them apart, so it always faces the camera.
  halo.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition=modelViewMatrix*vec4(transformed,1.); mvPosition.xy+=(uv-.5)*4.6; gl_Position=projectionMatrix*mvPosition;'); };
  const near = new Map<THREE.Group, [number, number][]>(); for (const [x, z] of poles) { const t = tileAt(x, z); near.set(t, [...(near.get(t) ?? []), [x, z]]); }
  for (const [tile, list] of near) { const h = new THREE.Mesh(mergeGeometries(list.map(([x, z]) => new THREE.PlaneGeometry(0, 0).translate(x, 4.7, z)))!, halo), f = new THREE.Mesh(mergeGeometries(list.map(([x, z]) => new THREE.PlaneGeometry(12, 12).rotateX(-Math.PI / 2).translate(x, 0.24, z)))!, pools); h.frustumCulled = false; tile.add(h, f); }
  for (const g of seasonal.values()) { yield; mergeStatic(g); }

  return {
    leaves, ground: [road, walk], windows: glass, signs: shining, halos: [halo, pools] as unknown as THREE.SpriteMaterial[],
    tick: (time) => { clock.value = time; pool.roughness = 0.07 + Math.sin(time * 1.7) * 0.03; },
    season: (busy) => { for (const g of layers.summer) g.visible = busy > 0.3; for (const g of layers.winter) g.visible = busy < 0.3; },
  };
}

const TOWN: [number, number][] = [[0, 0], [1, 0], [-1, 0], [0, -1], [1, -1], [-2, -1], [-1, -2], [0, -2], [2, 0]];
/** Every building, from the middle of its block. The first shop looks at the beach, the second along the street. */
const LOTS: Record<string, Lot[]> = {
  '0,0': [
    { x: 0, z: -4, w: 16, d: 8, r: 3.2, floors: 3, wall: MINT, trim: WHITE, neon: ROSE, look: 'fins', beach: ['TOWELS, MOSTLY', 'towels', TEAL, 1], street: ['HATS, BRIEFLY', 'hats', CORAL, 3], name: 'BREAKEVEN', top: 'pool' },
    { x: -4.7, z: 4.5, w: 6.8, d: 6.6, r: 2.6, floors: 0, wall: BUTTER, trim: 0xfbdc9a, neon: CORAL, look: 'eyes', beach: ['SECOND BEST ICE CREAM', 'cream', ROSE, 0], street: ['CONES EXTRA', 'cream', TEAL, 0], top: 'plain', shut: true },
  ],
  '1,0': [{ x: 0, z: -2.2, w: 15.6, d: 11.6, r: 1.2, floors: 1, wall: LILAC, trim: WHITE, neon: 0xff4f9a, look: 'bands', beach: ['COINS ONLY', 'games', 0x43257c, 5], street: ['PRIZES (SMALL)', 'games', TEAL, 5], top: 'plain' }],
  '-1,0': [
    { x: 3.2, z: -3.4, w: 9.6, d: 9.2, r: 1, floors: 2, wall: PEACH, trim: WHITE, neon: ROSE, look: 'eyes', beach: null, street: ['TICKETS AND NAPS', 'lobby', ROSE, 0], top: 'plain' },
    { x: 0, z: 5, w: 16, d: 5.6, r: 1, floors: 0, wall: SKY, trim: 0xa8daf0, neon: BLUE, look: 'eyes', beach: ['BOARDS (USED ONCE)', 'boards', BLUE, 4], street: ['WAX', 'boards', GOLD, 2], top: 'plain', shut: true },
    { x: -5.2, z: -3.4, w: 6, d: 9, r: 1, floors: 2, wall: BUTTER, trim: WHITE, neon: TEAL, look: 'bands', beach: null, street: null, top: 'deck' },
  ],
  '1,-1': [
    { x: -4, z: 0, w: 7.6, d: 15.6, r: 1.6, floors: 1, wall: WHITE, trim: 0xf2644e, neon: CORAL, look: 'eyes', beach: ['LIFEGUARD MUSEUM', 'empty', CORAL, 3], street: null, top: 'tank' },
    { x: 4.2, z: 1.5, w: 7.6, d: 12.6, r: 3, floors: 3, wall: SKY, trim: WHITE, neon: BLUE, look: 'bands', beach: ['SHADE BY THE HOUR', 'hats', BLUE, 4], street: ['BAIT & BRUNCH', 'bar', TEAL, 1], top: 'deck', shut: true },
  ],
  '-2,-1': [
    { x: 3.8, z: 0, w: 8.2, d: 15.8, r: 3, floors: 4, wall: BUTTER, trim: WHITE, neon: CORAL, look: 'bands', beach: ['FLIPS (NO FLOPS)', 'toys', CORAL, 3], street: ['SEASHELLS WHOLESALE', 'toys', TEAL, 1], top: 'tank', shut: true },
    { x: -4.4, z: 1, w: 7, d: 13.8, r: 2.4, floors: 3, wall: PINK, trim: WHITE, neon: TEAL, look: 'eyes', beach: ['ALOE EMERGENCY', 'lotion', 0x3f9a5c, 6], street: null, top: 'deck' },
  ],
  '-1,-2': [
    { x: 0, z: 3.6, w: 15.8, d: 8.4, r: 3.2, floors: 4, wall: SKY, trim: WHITE, neon: ROSE, look: 'fins', beach: ['CHOWDER, PROBABLY', 'bar', BLUE, 4], street: ['SUNBURN & CO', 'lotion', CORAL, 3], name: 'SEA VIEW', top: 'pool' },
    { x: 0, z: -4.6, w: 15.8, d: 6.6, r: 1.6, floors: 5, wall: PEACH, trim: WHITE, neon: TEAL, look: 'bands', beach: null, street: ['SAND REMOVAL', 'empty', TEAL, 1], top: 'tank' },
  ],
  '0,-2': [
    { x: -3.6, z: 0, w: 8.6, d: 15.8, r: 3, floors: 3, wall: MINT, trim: WHITE, neon: CORAL, look: 'eyes', beach: ['TATTOOS (WASHABLE)', 'lotion', 0x43257c, 0], street: null, top: 'pool', shut: true },
    { x: 4.8, z: 1.6, w: 6, d: 12.4, r: 2.2, floors: 2, wall: LILAC, trim: WHITE, neon: GOLD, look: 'bands', beach: ['POSTCARDS FROM HERE', 'toys', ROSE, 0], street: ['MAGNETS', 'toys', BLUE, 4], top: 'deck' },
  ],
  '2,0': [
    { x: -2, z: -4.4, w: 12, d: 7.2, r: 2.4, floors: 2, wall: PINK, trim: WHITE, neon: TEAL, look: 'bands', beach: ['VACANCY, ALWAYS', 'lobby', TEAL, 1], street: null, top: 'plain' },
  ],
};
