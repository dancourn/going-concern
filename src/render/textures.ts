import * as THREE from 'three';

export function seeded(seed: number): () => number {
  let a = seed;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
type Ctx = CanvasRenderingContext2D;
export function canvas(w: number, h: number, draw: (c: Ctx, w: number, h: number) => void): HTMLCanvasElement {
  const el = document.createElement('canvas');
  el.width = w; el.height = h;
  draw(el.getContext('2d', { willReadFrequently: true })!, w, h);
  return el;
}
export function texture(el: HTMLCanvasElement, color: boolean, rx = 1, ry = 1): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(el);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const grey = (v: number, a = 1): string => `rgba(${v | 0},${v | 0},${v | 0},${a})`;

function speckle(c: Ctx, w: number, h: number, rnd: () => number, n: number, size: number, dark: number, light: number): void {
  for (let i = 0; i < n; i++) { c.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${dark * rnd()})` : `rgba(255,255,255,${light * rnd()})`; const s = size * (0.4 + rnd()); c.fillRect(rnd() * w, rnd() * h, s, s); }
}
function stains(c: Ctx, w: number, h: number, rnd: () => number, n: number, alpha: number): void {
  for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, r = (0.05 + rnd() * 0.22) * w; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(0,0,0,${alpha * rnd()})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
}

/** Turns a height painting into surface relief that catches the light. */
function relief(height: HTMLCanvasElement, strength: number): HTMLCanvasElement {
  const { width: w, height: h } = height, src = height.getContext('2d')!.getImageData(0, 0, w, h).data;
  return canvas(w, h, (c) => {
    const out = c.createImageData(w, h), at = (x: number, y: number) => src[(((y + h) % h) * w + ((x + w) % w)) * 4]! / 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength, l = 1 / Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
      out.data[i] = (dx * l * 0.5 + 0.5) * 255; out.data[i + 1] = (dy * l * 0.5 + 0.5) * 255; out.data[i + 2] = (l * 0.5 + 0.5) * 255; out.data[i + 3] = 255;
    }
    c.putImageData(out, 0, 0);
  });
}

export type Wall = 'brick' | 'stone' | 'concrete' | 'glass';
export interface FacadeMaps { map: HTMLCanvasElement; orm: HTMLCanvasElement; normal: HTMLCanvasElement; lit: HTMLCanvasElement }
const N = 512, CELLS = 4;

/** Four bays by four floors of building front. */
export function facade(wall: Wall, color: string, seed: number): FacadeMaps {
  const rnd = seeded(seed), cell = N / CELLS;
  const win = wall === 'glass' ? { x: 0.04, y: 0.05, w: 0.92, h: 0.84 } : wall === 'concrete' ? { x: 0.1, y: 0.2, w: 0.8, h: 0.5 } : { x: 0.25, y: 0.16, w: 0.5, h: 0.62 };
  const each = (f: (x: number, y: number, w: number, h: number) => void) => { for (let i = 0; i < CELLS; i++) for (let j = 0; j < CELLS; j++) f((i + win.x) * cell, (j + win.y) * cell, win.w * cell, win.h * cell); };
  const map = canvas(N, N, (c) => {
    c.fillStyle = color; c.fillRect(0, 0, N, N);
    if (wall === 'brick') {
      const rows = 64, rh = N / rows;
      for (let r = 0; r < rows; r++) for (let i = -1; i < 17; i++) { const x = (i + (r % 2) / 2) * 32; c.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${rnd() * 0.26})` : `rgba(255,205,170,${rnd() * 0.14})`; c.fillRect(x + 1, r * rh + 1, 30, rh - 2); }
      c.fillStyle = 'rgba(214,196,178,.16)';
      for (let r = 0; r < rows; r++) c.fillRect(0, r * rh, N, 1.4);
    } else if (wall === 'stone') {
      for (let r = 0; r < 16; r++) for (let i = -1; i < 5; i++) { c.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,246,228'},${rnd() * 0.09})`; c.fillRect((i + (r % 2) / 2) * cell, r * 32, cell - 2, 30); }
    }
    speckle(c, N, N, rnd, 7000, 2, 0.12, 0.07);
    stains(c, N, N, rnd, 14, wall === 'glass' ? 0.03 : 0.07);
    each((x, y, w, h) => {
      if (wall !== 'glass') { c.fillStyle = 'rgba(0,0,0,.42)'; c.fillRect(x - 3, y - 3, w + 6, h + 8); c.fillStyle = wall === 'brick' ? '#b9aa94' : '#cfc5b4'; c.fillRect(x - 7, y + h, w + 14, 7); if (wall === 'brick') c.fillRect(x - 5, y - 9, w + 10, 8); const g = c.createLinearGradient(0, y + h + 7, 0, y + h + 40); g.addColorStop(0, 'rgba(0,0,0,.28)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - 5, y + h + 7, w + 10, 33); }
      const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#a8dcea'); g.addColorStop(0.42, '#4f8aa4'); g.addColorStop(0.5, '#7ab8cc'); g.addColorStop(0.62, '#3c6a84'); g.addColorStop(1, '#5e9cb6'); c.fillStyle = g; c.fillRect(x, y, w, h); if (wall !== 'glass' && rnd() < 0.5) { c.fillStyle = `hsla(${rnd() * 50 + 10},${30 + rnd() * 40}%,72%,.55)`; for (const s of [0, 1]) { c.beginPath(); c.moveTo(x + s * w, y); c.lineTo(x + s * w + (s ? -1 : 1) * w * 0.42, y); c.quadraticCurveTo(x + s * w + (s ? -1 : 1) * w * 0.36, y + h * 0.6, x + s * w + (s ? -1 : 1) * w * 0.12, y + h); c.lineTo(x + s * w, y + h); c.fill(); } }
      if (rnd() < 0.55 && wall !== 'glass') { c.fillStyle = `rgba(226,214,190,${0.35 + rnd() * 0.4})`; c.fillRect(x, y, w, h * (0.15 + rnd() * 0.5)); }
      c.fillStyle = wall === 'glass' ? '#30383c' : '#efe4cf'; if (wall === 'glass') { c.fillRect(x + w / 2 - 1.5, y, 3, h); c.fillStyle = 'rgba(255,255,255,.1)'; c.beginPath(); c.moveTo(x + w * 0.15, y); c.lineTo(x + w * 0.4, y); c.lineTo(x + w * 0.12, y + h); c.lineTo(x, y + h); c.lineTo(x, y + h * 0.5); c.fill(); } else { c.strokeStyle = '#efe4cf'; c.lineWidth = 5; c.strokeRect(x + 2.5, y + 2.5, w - 5, h - 5); c.fillRect(x, y + h / 2 - 2, w, 4); if (wall !== 'concrete') c.fillRect(x + w / 2 - 1.5, y, 3, h); if (wall === 'concrete') for (const k of [0.33, 0.66]) c.fillRect(x + w * k - 2, y, 4, h); }
    });
  });
  const orm = canvas(N, N, (c) => { c.fillStyle = `rgb(0,${wall === 'glass' ? 90 : 225},${wall === 'glass' ? 150 : 0})`; c.fillRect(0, 0, N, N); each((x, y, w, h) => { c.fillStyle = 'rgb(0,22,205)'; c.fillRect(x, y, w, h); }); });
  const normal = relief(canvas(N, N, (c) => {
    c.fillStyle = grey(170); c.fillRect(0, 0, N, N);
    if (wall === 'brick') { c.fillStyle = grey(140); for (let r = 0; r < 64; r++) { c.fillRect(0, r * 8, N, 1.5); for (let i = 0; i < 17; i++) c.fillRect((i + (r % 2) / 2) * 32, r * 8, 1.5, 8); } }
    if (wall === 'stone') { c.fillStyle = grey(110); for (let r = 0; r < 16; r++) { c.fillRect(0, r * 32, N, 3); for (let i = 0; i < 5; i++) c.fillRect((i + (r % 2) / 2) * cell, r * 32, 3, 32); } }
    speckle(c, N, N, rnd, 5000, 2, 0.12, 0.1);
    each((x, y, w, h) => { c.fillStyle = grey(235); if (wall !== 'glass') c.fillRect(x - 7, y + h, w + 14, 7); c.fillStyle = grey(60); c.fillRect(x, y, w, h); });
  }), 2.6);
  const lit = canvas(N, N, (c) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, N, N);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      if (rnd() > (wall === 'glass' ? 0.5 : 0.42)) continue;
      const q = N / 8, rim = wall === 'glass' ? 0 : 2.6, x = (i + win.x) * q + rim, y = (j + win.y) * q + rim, w = win.w * q - rim * 2, h = win.h * q - rim * 2, warm = rnd();
      const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, warm < 0.72 ? '#ffd49a' : '#cfe4ff'); g.addColorStop(1, warm < 0.72 ? '#a8602a' : '#6b87a8'); c.fillStyle = g; c.globalAlpha = 0.35 + rnd() * 0.65; c.fillRect(x, y, w, h);
      c.globalAlpha = 1; if (rnd() < 0.4) { c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(x + rnd() * w * 0.6, y + h * 0.45, w * 0.3, h * 0.55); } if (rim) { c.fillStyle = 'rgba(0,0,0,.75)'; c.fillRect(x, y + h / 2 - 1, w, 2); }
    }
  });
  return { map, orm, normal, lit };
}

export interface SurfaceMaps { map: HTMLCanvasElement; rough: HTMLCanvasElement; normal: HTMLCanvasElement }
/** Bare asphalt. */
function tar(): SurfaceMaps {
  const rnd = seeded(3);
  const map = canvas(N, N, (c) => {
    c.fillStyle = '#3a3a3c'; c.fillRect(0, 0, N, N); speckle(c, N, N, rnd, 26000, 1.8, 0.4, 0.16); stains(c, N, N, rnd, 16, 0.3);
    c.strokeStyle = 'rgba(12,12,14,.7)'; c.lineWidth = 1.2; for (let i = 0; i < 6; i++) { let x = rnd() * N, y = rnd() * N; const dx = rnd() < 0.5 ? 1 : 0; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 12; k++) { x += (rnd() - (dx ? 0.1 : 0.5)) * 18; y += (rnd() - (dx ? 0.5 : 0.1)) * 18; c.lineTo(x, y); } c.stroke(); }
  });
  const rough = canvas(N, N, (c) => { c.fillStyle = grey(205); c.fillRect(0, 0, N, N); speckle(c, N, N, rnd, 9000, 2, 0.2, 0.2); puddles(c, rnd); });
  const normal = relief(canvas(N, N, (c) => { c.fillStyle = grey(128); c.fillRect(0, 0, N, N); speckle(c, N, N, rnd, 24000, 2, 0.5, 0.4); }), 1.1);
  return { map, rough, normal };
}
/** Smooth hollows where the rain stays. */
function puddles(c: Ctx, rnd: () => number): void { for (let i = 0; i < 9; i++) { const x = rnd() * N, y = rnd() * N; c.save(); c.translate(x, y); c.scale(1 + rnd() * 1.6, 0.6 + rnd() * 0.6); const g = c.createRadialGradient(0, 0, 0, 0, 0, 58); g.addColorStop(0, grey(18)); g.addColorStop(0.7, grey(34, 0.9)); g.addColorStop(1, grey(120, 0)); c.fillStyle = g; c.fillRect(-60, -60, 120, 120); c.restore(); } }
/** One whole block of road, with the streets running round the edge. From up here a road is only big soft shapes: lighter where tires have polished it, darker along the gutter. */
function lanes(): SurfaceMaps {
  const rnd = seeded(3), S = 512, u = S / 30;
  const map = canvas(S, S, (c) => {
    c.fillStyle = '#56545c'; c.fillRect(0, 0, S, S);
    const lane = (across: number, wide: number, ink: string): void => { for (const turn of [false, true]) { const x = across * u, g = turn ? c.createLinearGradient(0, x - wide * u, 0, x + wide * u) : c.createLinearGradient(x - wide * u, 0, x + wide * u, 0); g.addColorStop(0, `rgba(${ink},0)`); g.addColorStop(0.5, `rgba(${ink},1)`); g.addColorStop(1, `rgba(${ink},0)`); c.fillStyle = g; if (turn) c.fillRect(0, x - wide * u, S, wide * 2 * u); else c.fillRect(x - wide * u, 0, wide * 2 * u, S); } };
    c.globalAlpha = 0.22; for (const e of [0, 30]) for (const d of [-1, 1]) lane(e + d * 2.2, 1.7, '150,144,142'); c.globalAlpha = 0.34; for (const e of [0, 30]) for (const d of [-1, 1]) lane(e + d * 4.3, 0.7, '34,30,40'); c.globalAlpha = 1;
    speckle(c, S, S, rnd, 5000, 1.6, 0.07, 0.06); stains(c, S, S, rnd, 10, 0.12);
  });
  const rough = canvas(N, N, (c) => { c.fillStyle = grey(205); c.fillRect(0, 0, N, N); puddles(c, rnd); });
  const normal = relief(canvas(N, N, (c) => { c.fillStyle = grey(128); c.fillRect(0, 0, N, N); speckle(c, N, N, rnd, 24000, 7, 0.5, 0.4); }), 0.7);
  return { map, rough, normal };
}
/** Big warm paving stones, each a shade of its own. */
export function flagstones(): SurfaceMaps {
  const rnd = seeded(12), rows = 4, k = N / rows;
  const stones = (draw: (x: number, y: number, w: number) => void): void => { for (let j = 0; j < rows; j++) for (let i = 0; i < 4; i++) draw(((i + (j % 2) / 2) % 4) * k, j * k, k); };
  const map = canvas(N, N, (c) => {
    c.fillStyle = '#9c8f86'; c.fillRect(0, 0, N, N);
    stones((x, y, w) => { const v = rnd(); c.fillStyle = `hsl(${24 + rnd() * 14},${13 + rnd() * 9}%,${70 + (v - 0.5) * 13}%)`; for (const wrap of [0, -N]) { c.beginPath(); c.roundRect(x + wrap + 3, y + 3, w - 6, k - 6, 9); c.fill(); } });
    speckle(c, N, N, rnd, 1600, 2.4, 0.05, 0.06); stains(c, N, N, rnd, 10, 0.07);
  });
  const rough = canvas(N, N, (c) => { c.fillStyle = grey(205); c.fillRect(0, 0, N, N); stains(c, N, N, rnd, 12, 0.6); });
  const normal = relief(canvas(N, N, (c) => { c.fillStyle = grey(90); c.fillRect(0, 0, N, N); c.fillStyle = grey(180); stones((x, y, w) => { for (const wrap of [0, -N]) { c.beginPath(); c.roundRect(x + wrap + 3, y + 3, w - 6, k - 6, 9); c.fill(); } }); }), 1.4);
  return { map, rough, normal };
}
/** Painted once, because more than one place is paved with it. */
const once = <T>(make: () => T): (() => T) => { let had: T | null = null; return () => (had ??= make()); };
export const asphalt = once(tar);
export const streets = once(lanes);
export const paving = once((): SurfaceMaps => {
  const rnd = seeded(8), k = N / 4;
  const slabs = (c: Ctx, base: number, vary: number, joint: string, jw: number) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = grey(base + (rnd() - 0.5) * vary); c.fillRect(i * k, j * k, k, k); } c.fillStyle = joint; for (let i = 0; i < 4; i++) { c.fillRect(i * k, 0, jw, N); c.fillRect(0, i * k, N, jw); } };
  const map = canvas(N, N, (c) => { slabs(c, 136, 20, '#3d3a37', 3); c.fillStyle = 'rgba(150,120,80,.10)'; c.fillRect(0, 0, N, N); speckle(c, N, N, rnd, 15000, 2, 0.22, 0.12); stains(c, N, N, rnd, 18, 0.25); for (let i = 0; i < 26; i++) { c.fillStyle = 'rgba(30,28,28,.5)'; c.beginPath(); c.ellipse(rnd() * N, rnd() * N, 3 + rnd() * 3, 2 + rnd() * 3, 0, 0, 7); c.fill(); } });
  const rough = canvas(N, N, (c) => { c.fillStyle = grey(200); c.fillRect(0, 0, N, N); stains(c, N, N, rnd, 12, 0.7); });
  const normal = relief(canvas(N, N, (c) => { slabs(c, 175, 6, grey(70), 5); speckle(c, N, N, rnd, 9000, 2, 0.14, 0.12); }), 1.8);
  return { map, rough, normal };
});

export function wood(dark: string, light: string, seed: number): HTMLCanvasElement {
  const rnd = seeded(seed);
  return canvas(N, N, (c) => { c.fillStyle = dark; c.fillRect(0, 0, N, N); for (let i = 0; i < 260; i++) { const y = rnd() * N; c.strokeStyle = light; c.globalAlpha = rnd() * 0.22; c.lineWidth = rnd() * 2.6; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(N * 0.3, y + (rnd() - 0.5) * 22, N * 0.6, y + (rnd() - 0.5) * 22, N, y); c.stroke(); } c.globalAlpha = 0.6; c.fillStyle = '#0a0604'; for (let i = 0; i < 4; i++) c.fillRect(0, i * 128, N, 2.5); });
}
export function marble(seed: number, base = '#d9d4ca', vein = '#6b6660'): HTMLCanvasElement {
  const rnd = seeded(seed);
  return canvas(N, N, (c) => { c.fillStyle = base; c.fillRect(0, 0, N, N); stains(c, N, N, rnd, 24, 0.12); for (let i = 0; i < 16; i++) { let x = rnd() * N, y = rnd() * N; c.strokeStyle = vein; c.globalAlpha = 0.12 + rnd() * 0.4; c.lineWidth = 0.6 + rnd() * 2; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 22; k++) { x += 12 + (rnd() - 0.5) * 30; y += (rnd() - 0.4) * 32; c.lineTo(x, y); } c.stroke(); } });
}

export const FACE = { display: '"Lilita One"', sans: '"Nunito Variable"' };
/** A sign board: `bg` null gives glowing letters on nothing. */
export function lettering(text: string, w: number, h: number, ink: string, bg: string | null, font = `400 ${FACE.display}`): HTMLCanvasElement {
  return canvas(w, h, (c) => {
    if (bg) { c.fillStyle = bg; c.fillRect(0, 0, w, h); }
    const [, style, family] = /^(.*?)\s(".*)$/.exec(font)!;
    let size = h * 0.72; c.font = `${style} ${size}px ${family}`; const wide = c.measureText(text).width; if (wide > w * 0.88) size *= (w * 0.88) / wide;
    c.font = `${style} ${size}px ${family}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ink; c.fillText(text, w / 2, h * 0.53);
  });
}

/** What a shop sells. It decides what stands in the window, what hangs over the corner, and what is put out on the pavement. */
export type Trade = 'laundry' | 'keys' | 'noodles' | 'pawn' | 'books' | 'gym' | 'plants' | 'hats' | 'bread' | 'movies' | 'homes' | 'offices';
/** The things in a shop window, big enough to be recognized from the other side of town. */
const GOODS: Record<Trade, string[]> = { laundry: ['#ffffff', '#ff8fa0', '#7fd0e0', '#ffd25a'], keys: ['#f5c23a', '#e8973a', '#d8dfe4'], noodles: ['#e8432e', '#ffd25a', '#fff3dc'], pawn: ['#c8783a', '#f5c23a', '#7f9fb8'], books: ['#e8573e', '#3f8fd0', '#f5c23a', '#4fae7a', '#a86ac0'], gym: ['#3a4a5a', '#e8573e', '#d8dfe4'], plants: ['#5fbf5a', '#8fd06a', '#ff8fa0'], hats: ['#d8588a', '#f5c23a', '#3f8fd0', '#fff3dc'], bread: ['#e8a850', '#c8783a', '#f5cf8a'], movies: ['#f5c23a', '#e8432e', '#3f8fd0'], homes: ['#ff9f7a', '#7fd0e0', '#f5c23a'], offices: ['#d8dfe4', '#5fbf5a', '#7fb0d0'] };
/** The front of a shop: a broad sign, and warm windows with something in them. Used as both paint and light. */
export function shopfront(name: string, accent: string, trade: Trade, seed: number, w = 768, h = 256): { map: HTMLCanvasElement; lit: HTMLCanvasElement } {
  const sign = 86, sill = h - 40, bays = 4, gap = 16, bw = (w - gap * (bays + 1)) / bays, door = 1 + (seed % 2);
  const draw = (c: Ctx, light: boolean): void => {
    const rnd = seeded(seed), frame = light ? '#000' : '#fff3dc'; c.fillStyle = light ? '#000' : accent; c.fillRect(0, 0, w, h);
    for (let i = 0; i < bays; i++) {
      const x = gap + i * (bw + gap), y = sign + 12, low = i === door ? h - 6 : sill, bh = low - y; c.fillStyle = frame; c.fillRect(x - 6, y - 6, bw + 12, bh + 12);
      const g = c.createLinearGradient(0, y, 0, low); g.addColorStop(0, '#fff0bf'); g.addColorStop(0.55, '#ffc46e'); g.addColorStop(1, '#d9803e'); c.fillStyle = g; c.fillRect(x, y, bw, bh);
      if (i === door) { c.fillStyle = light ? '#5a3010' : accent; c.fillRect(x + bw * 0.22, y, bw * 0.56, bh); c.fillStyle = '#fff0bf'; c.fillRect(x + bw * 0.3, y + 10, bw * 0.4, bh * 0.6); c.fillStyle = '#f5c23a'; c.fillRect(x + bw * 0.66, y + bh * 0.72, 7, 12); continue; }
      for (let s = 0; s < 2; s++) { const shelf = y + bh * (s ? 0.98 : 0.5); c.fillStyle = 'rgba(110,56,24,.8)'; c.fillRect(x, shelf - 5, bw, 6); for (let k = 0, at = x + 12; at < x + bw - 26; k++) { const gw = 18 + rnd() * 16, gh = bh * (0.22 + rnd() * 0.14); c.fillStyle = GOODS[trade][Math.floor(rnd() * GOODS[trade].length)]!; c.beginPath(); c.roundRect(at, shelf - 5 - gh, gw, gh, trade === 'books' ? 1 : [gw / 2, gw / 2, 3, 3]); c.fill(); at += gw + (trade === 'books' ? 2 : 9); } }
      if (!light) { c.fillStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.moveTo(x + bw * 0.12, y); c.lineTo(x + bw * 0.34, y); c.lineTo(x + bw * 0.14, low); c.lineTo(x, low); c.lineTo(x, y + bh * 0.4); c.fill(); }
    }
    if (!light) { c.fillStyle = 'rgba(20,10,30,.24)'; c.fillRect(0, 0, w, sign); c.fillStyle = '#fff3dc'; c.fillRect(0, sign - 5, w, 5); }
    c.drawImage(lettering(name, w - 24, sign + 6, '#fff3dc', null), 12, -1);
  };
  return { map: canvas(w, h, (c) => draw(c, false)), lit: canvas(w, h, (c) => draw(c, true)) };
}

/** Where each trade sits on the sheet of round shop signs. */
export const BADGES: readonly Trade[] = ['laundry', 'keys', 'noodles', 'pawn', 'books', 'gym', 'plants', 'hats', 'bread', 'movies', 'homes', 'offices'];
/** The round signs that hang over the shops, four by three: one plain picture each, no words. */
export const badges = (): HTMLCanvasElement => canvas(1024, 768, (c) => {
  const CREAM = '#fff3dc', INK = '#2b2a4c', blob = (ink: string, ...r: [number, number, number, number, number?][]): void => { c.fillStyle = ink; for (const [x, y, w, h, q] of r) { c.beginPath(); c.roundRect(x, y, w, h, q ?? 0); c.fill(); } }, disc = (ink: string, ...r: [number, number, number][]): void => { c.fillStyle = ink; for (const [x, y, q] of r) { c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); } };
  const poly = (ink: string, ...p: [number, number][]): void => { c.fillStyle = ink; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
  const art: Record<Trade, [string, () => void]> = {
    laundry: ['#1f9e9a', () => { blob(CREAM, [-62, -70, 124, 140, 16]); disc(INK, [0, 14, 46]); disc('#7fd8ee', [0, 14, 36]); disc('#ffffff', [-12, 4, 10], [12, 24, 7], [10, 0, 5]); disc('#e8432e', [-38, -52, 8]); disc('#f5c23a', [-14, -52, 8]); }],
    keys: ['#2f6fb8', () => { disc('#f5c23a', [-34, 0, 42]); disc('#2f6fb8', [-40, 0, 18]); blob('#f5c23a', [0, -12, 84, 24, 6], [44, 6, 16, 30, 4], [68, 6, 16, 24, 4]); }],
    noodles: ['#d63a2a', () => { c.strokeStyle = '#ffd25a'; c.lineWidth = 11; for (const x of [-34, -10, 14, 38]) { c.beginPath(); c.moveTo(x, 4); c.quadraticCurveTo(x + 16, -20, x, -44); c.stroke(); } c.fillStyle = CREAM; c.beginPath(); c.arc(0, 2, 68, 0, Math.PI); c.fill(); blob(INK, [-76, -4, 152, 12, 6]); poly('#c8783a', [26, -84], [38, -80], [-6, 4], [-16, 4]); }],
    pawn: ['#2e8a5e', () => { disc('#f5c23a', [-40, -14, 32], [40, -14, 32], [0, 44, 32]); blob('#f5c23a', [-44, -70, 88, 14, 6]); disc('#ffe9a0', [-50, -24, 8], [30, -24, 8], [-10, 34, 8]); }],
    books: ['#5a4fb0', () => { blob('#e8573e', [-66, 24, 132, 34, 6]); blob(CREAM, [-54, 32, 120, 18]); blob('#f5c23a', [-54, -14, 116, 34, 6]); blob(CREAM, [-54, -6, 104, 18]); blob('#4fc0a0', [-64, -52, 112, 34, 6]); blob(CREAM, [-52, -44, 100, 18]); }],
    gym: ['#e06a2a', () => { blob(INK, [-84, -30, 22, 60, 8], [62, -30, 22, 60, 8], [-60, -48, 26, 96, 8], [34, -48, 26, 96, 8]); blob(CREAM, [-36, -11, 72, 22, 6]); }],
    plants: ['#f0a838', () => { disc('#3f9a4a', [-28, -34, 32], [28, -34, 32], [0, -62, 32]); disc('#7fce5a', [0, -28, 30]); poly('#c8542e', [-44, 6], [44, 6], [32, 74], [-32, 74]); blob('#e8704a', [-52, -4, 104, 22, 6]); }],
    hats: ['#b0489a', () => { blob(INK, [-84, 26, 168, 22, 11]); blob(INK, [-46, -62, 92, 96, 14]); blob('#f5c23a', [-46, 2, 92, 22]); }],
    bread: ['#8a4a2a', () => { c.save(); c.rotate(-0.5); blob('#e8a850', [-80, -34, 160, 68, 34]); c.strokeStyle = '#fbdda0'; c.lineWidth = 13; c.lineCap = 'round'; for (const x of [-42, 0, 42]) { c.beginPath(); c.moveTo(x - 12, 16); c.lineTo(x + 12, -16); c.stroke(); } c.restore(); }],
    movies: ['#c8302a', () => { blob(CREAM, [-44, -26, 88, 92, 4]); for (const x of [-30, 2, 34]) blob('#e8432e', [x - 8, -26, 15, 92]); disc('#ffe08a', [-32, -38, 24], [0, -50, 26], [32, -38, 24], [-14, -28, 20], [16, -28, 20]); }],
    homes: ['#2f8f9a', () => { poly('#e8573e', [-80, 0], [0, -74], [80, 0]); blob(CREAM, [-54, -4, 108, 72, 4]); blob('#8a4a2a', [-14, 22, 28, 46, 4]); blob('#ffd25a', [-42, 12, 22, 22, 3], [22, 12, 22, 22, 3]); }],
    offices: ['#3a5a7a', () => { poly('#f5c23a', ...Array.from({ length: 10 }, (_, i): [number, number] => { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 34 : 78; return [Math.cos(a) * r, Math.sin(a) * r]; })); }],
  };
  BADGES.forEach((t, i) => { const [bg, draw] = art[t]; c.save(); c.translate(128 + (i % 4) * 256, 128 + (i >> 2) * 256); c.fillStyle = CREAM; c.fillRect(-128, -128, 256, 256); disc(bg, [0, 0, 112]); draw(); c.restore(); });
});

export const glow = (): HTMLCanvasElement => canvas(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,.5)'); g.addColorStop(0.5, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
/** An out-of-focus light: flat, with a brighter rim, as a lens draws it. */
export const bokeh = (): HTMLCanvasElement => canvas(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 60); g.addColorStop(0, 'rgba(255,255,255,.42)'); g.addColorStop(0.82, 'rgba(255,255,255,.5)'); g.addColorStop(0.93, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
export const puff = (): HTMLCanvasElement => { const rnd = seeded(2); return canvas(128, 128, (c) => { for (let i = 0; i < 26; i++) { const a = rnd() * 7, r = rnd() * 30, x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, s = 14 + rnd() * 18, g = c.createRadialGradient(x, y, 0, x, y, s); g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); } }); };
