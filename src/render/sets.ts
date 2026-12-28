import * as THREE from 'three';
import type { CharacterId } from '../content/cast';
import type { Outfit } from '../sim/types';
import { roomLight, setRims, type Air } from './cinema';
import { figure, type Figure } from './figures';
import { SEASIDE, fuse, type SeasideId } from './seaside';
import { asphalt, bokeh, canvas, glow, lettering, marble, puff, seeded, texture, wood } from './textures';

export type SetId = 'attic' | 'alley' | 'office' | 'bank' | 'penthouse' | 'loft' | 'counter' | 'table' | 'studio' | SeasideId;
/** Where each character receives you. */
export const HOME: Record<CharacterId | Outfit, SetId> = {
  'you-wrinkled': 'alley', 'you-pressed': 'office', 'you-tailored': 'penthouse', 'you-linen': 'terrace',
  morty: 'attic', marge: 'office', gil: 'office', lorraine: 'office', penelope: 'bank', chip: 'penthouse', zane: 'loft', priya: 'office', brenda: 'penthouse',
  sal: 'counter', toni: 'alley', bloom: 'counter', kiki: 'counter', dev: 'counter', rudy: 'alley', edna: 'counter', gus: 'counter', dale: 'alley', quill: 'office', delphine: 'studio',
  nell: 'ferry', skip: 'boardbar', coco: 'boardbar', sterling: 'terrace', bea: 'boardbar', june: 'alley',
};
/** The lights behind the person (left, right), and the colour and thickness of the air. */
const MOOD: Record<SetId, { left: number; right: number; beam: number; shade: number; air: number }> = {
  attic: { left: 0x6a9cff, right: 0xffb060, beam: 0xffb868, shade: 0x1a1410, air: 0.2 },
  office: { left: 0x7ab4ff, right: 0xff9440, beam: 0xff9a50, shade: 0x141c1c, air: 0.17 },
  bank: { left: 0xd4e4ff, right: 0xffc080, beam: 0xc4d8ff, shade: 0x1c2024, air: 0.12 },
  penthouse: { left: 0x6a94ff, right: 0xff9a5a, beam: 0xffa878, shade: 0x1a1626, air: 0.07 },
  loft: { left: 0x4aa8ff, right: 0xff4aa0, beam: 0x5ab4ff, shade: 0x1c1024, air: 0.18 },
  alley: { left: 0x8ab8ff, right: 0xff5230, beam: 0x9cc0ff, shade: 0x141820, air: 0.26 },
  counter: { left: 0xffb060, right: 0x6a9cf0, beam: 0xffb070, shade: 0x1c1618, air: 0.14 },
  table: { left: 0x3fe09a, right: 0xffa04a, beam: 0xffc880, shade: 0x0c1410, air: 0.2 },
  studio: { left: 0x3a84ff, right: 0xff3a6a, beam: 0xa8c8ff, shade: 0x100c24, air: 0.24 },
  boardbar: { left: 0x48d0c8, right: 0xffa040, beam: 0xffb060, shade: 0x2a1c12, air: 0.16 },
  terrace: { left: 0xff4a7a, right: 0xffa060, beam: 0xff9a78, shade: 0x2a1424, air: 0.14 },
  ferry: { left: 0x8ac4e8, right: 0xffb060, beam: 0xb0d0e0, shade: 0x182024, air: 0.2 },
  callbox: { left: 0x3ab4ff, right: 0xff4a6a, beam: 0xb8d8ff, shade: 0x10122a, air: 0.18 },
  winter: { left: 0xa0c8e8, right: 0xffb060, beam: 0xffd098, shade: 0x2c343a, air: 0.24 },
  shopsix: { left: 0xffe0a0, right: 0xffa848, beam: 0xffcc80, shade: 0x1e1610, air: 0.3 },
};
const isSeaside = (id: SetId): id is SeasideId => id in SEASIDE;
/** By the sea everybody's eyes are this high, short or tall, so shelves and horizons always meet the face in the same place. Their feet are never seen. */
const EYES = 1.62;

const std = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial(o);

export class StageSet {
  readonly scene = new THREE.Scene();
  private readonly person: Figure | null;
  private readonly motes: THREE.Points;
  private readonly rain: THREE.LineSegments | null = null;
  private readonly spin: THREE.Object3D[] = [];
  private readonly flicker: { l: THREE.Light; base: number }[] = [];
  private readonly drift: THREE.Sprite[] = [];
  private readonly moves: ((t: number) => void)[] = [];
  private t = 0; private neck = 0; private eyes = 1.5; private tall = 0.8; private room = 0.45;
  readonly exposure: number;
  readonly air: Air;
  private bounced: THREE.WebGLRenderTarget | null = null;

  constructor(id: SetId, who: CharacterId | Outfit, env: THREE.Texture, calm: boolean) {
    const s = this.scene, rnd = seeded(who.length * 13 + id.length);
    s.environment = env;
    const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; s.add(o); return o; };
    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, ry = 0) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, 0, ry);
    const spot = (color: number, power: number, from: [number, number, number], to: [number, number, number], angle: number, soft = 0.7, shadow = false) => { const l = new THREE.SpotLight(color, power, 24, angle, soft, 1.5); l.position.set(...from); l.target.position.set(...to); if (shadow) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0008; l.shadow.normalBias = 0.02; l.shadow.radius = 5; } s.add(l, l.target); return l; };
    const point = (color: number, power: number, x: number, y: number, z: number, reach = 9) => { const l = new THREE.PointLight(color, power, reach, 1.8); l.position.set(x, y, z); s.add(l); return l; };
    const lightMap = texture(bokeh(), true), glowMap = texture(glow(), true);
    const orbs = (n: number, colors: number[], z: number, wide: number, high: number, size: number, y0 = 0) => { for (let i = 0; i < n; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: lightMap, color: new THREE.Color(colors[i % colors.length]!).multiplyScalar(0.8 + rnd() * 0.8), blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.25 + rnd() * 0.5 })); sp.position.set((rnd() - 0.5) * wide, y0 + rnd() * high, z - rnd() * 4); sp.scale.setScalar(size * (0.5 + rnd() * 0.8)); sp.userData = { a: sp.material.opacity, p: rnd() * 6 }; s.add(sp); this.drift.push(sp); } };
    const flare = (x: number, y: number, z: number, size: number, color: number, a = 0.8) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color, blending: THREE.AdditiveBlending, depthWrite: false, opacity: a })); sp.position.set(x, y, z); sp.scale.setScalar(size); s.add(sp); };
    const oak = std({ map: texture(wood('#3a2215', '#a8703c', 2), true, 2, 2), roughness: 0.42 }), brass = std({ color: 0xb8863a, roughness: 0.28, metalness: 1 }), black = std({ color: 0x101113, roughness: 0.5, metalness: 0.4 }), paper = std({ color: 0xe0d6c0, roughness: 0.9 });
    const floor = (m: THREE.Material) => { add(new THREE.PlaneGeometry(26, 26), m, 0, 0, 0, -Math.PI / 2); };

    let env0 = 0.12, expo = 0.92;
    if (isSeaside(id)) {
      const made = SEASIDE[id]({ add, spot, point, orbs, floor, scene: s, rnd, move: (f) => { f(0); if (!calm) this.moves.push(f); } }); env0 = made.env; expo = made.expo; fuse(s);
    } else if (id === 'attic') {
      const boards = std({ map: texture(wood('#2c1c13', '#7a5636', 7), true, 5, 5), roughness: 0.7 }); floor(boards);
      add(new THREE.PlaneGeometry(14, 7), std({ map: texture(wood('#241710', '#5c4028', 9), true, 3, 2), roughness: 0.85 }), 0, 3, -2.8);
      box(0.72, 1.08, 0.72, oak, 0, 0.54, 0); box(0.84, 0.07, 0.84, oak, 0, 1.1, 0); add(new THREE.SphereGeometry(0.3, 40, 20), std({ color: 0x5a1218, roughness: 0.95 }), 0, 1.15, 0).scale.set(1, 0.32, 0.85);
      const tool = new THREE.Group(); const blade = new THREE.Shape([new THREE.Vector2(-0.075, 0), new THREE.Vector2(0.075, 0), new THREE.Vector2(0.09, 0.24), new THREE.Vector2(-0.09, 0.24)]); for (const x of [-0.045, 0, 0.045]) blade.holes.push(new THREE.Path([new THREE.Vector2(x - 0.011, 0.05), new THREE.Vector2(x + 0.011, 0.05), new THREE.Vector2(x + 0.012, 0.2), new THREE.Vector2(x - 0.012, 0.2)]));
      const steel = std({ color: 0xd4d6d6, roughness: 0.22, metalness: 1 }), b = new THREE.Mesh(new THREE.ExtrudeGeometry(blade, { depth: 0.006, bevelEnabled: false }), steel); b.position.y = 0.36; const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.24, 10), steel); rod.position.y = 0.26; const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.021, 0.18, 6, 14), oak); grip.position.y = 0.08; for (const o of [b, rod, grip]) { o.castShadow = true; tool.add(o); } tool.position.set(0, 1.26, 0); s.add(tool); this.spin.push(tool);
      for (const [x, y, w, h] of [[-1.9, 2.1, 0.8, 1], [1.8, 2.3, 0.7, 0.9], [2.5, 1.4, 0.5, 0.6]] as const) { box(w, h, 0.06, brass, x, y, -2.74); box(w - 0.14, h - 0.14, 0.07, std({ color: 0x1c1410, roughness: 0.4 }), x, y, -2.735); }
      for (const [x, y, z, w] of [[-1.7, 0.3, -1.6, 0.8], [-1.5, 0.8, -1.7, 0.55], [1.9, 0.35, -1.8, 0.9]] as const) box(w, 0.6, 0.6, std({ color: 0x5c4630, roughness: 0.95 }), x, y, z, x * 0.2);
      spot(0xffd9a0, 62, [1.6, 5, 1.2], [0, 1.3, 0], 0.2, 0.7, true);  spot(0x6a8ac0, 26, [-3, 3, -1.5], [0, 1.4, 0], 0.5);
    } else if (id === 'office') {
      floor(std({ map: texture(wood('#2a1a12', '#6a4830', 3), true, 5, 5), roughness: 0.4 })); add(new THREE.PlaneGeometry(14, 7), std({ color: 0x26352f, roughness: 0.92 }), 0, 3, -2.4); add(new THREE.PlaneGeometry(14, 1.2), oak, 0, 0.6, -2.38); box(14, 0.06, 0.05, oak, 0, 1.22, -2.36);
      box(2.6, 0.08, 1.05, oak, 0, 0.8, 0.85); box(2.4, 0.76, 0.1, oak, 0, 0.4, 1.25);
      for (let i = 0; i < 9; i++) { box(0.32, 0.02 + rnd() * 0.012, 0.42, paper, -0.95, 0.86 + i * 0.026, 0.85, (rnd() - 0.5) * 0.3); if (i < 5) box(0.32, 0.024, 0.42, paper, -0.45, 0.86 + i * 0.026, 0.72, (rnd() - 0.5) * 0.3); }
      add(new THREE.CylinderGeometry(0.1, 0.12, 0.03, 28), brass, 0.85, 0.86, 0.8); add(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 10), brass, 0.85, 1.03, 0.8); const shade = add(new THREE.CapsuleGeometry(0.075, 0.26, 8, 22), std({ color: 0x0e5a3c, emissive: 0x1a8a58, emissiveIntensity: 0.55, roughness: 0.15 }), 0.85, 1.23, 0.84, 0, 0, Math.PI / 2); shade.scale.z = 1.15;
      const l = point(0xffc070, 3.6, 0.8, 1.08, 0.9, 5); this.flicker.push({ l, base: 3.6 }); for (const x of [-2.4, 2.3]) { box(1.1, 2.4, 0.5, std({ color: 0x3c4240, roughness: 0.5, metalness: 0.5 }), x, 1.2, -2.05); for (let i = 0; i < 4; i++) box(0.24, 0.035, 0.04, brass, x, 0.45 + i * 0.56, -1.78); }
      // Evening light through blinds, painted into the lamp itself.
      const slats = texture(canvas(128, 256, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 128, 256); c.fillStyle = '#fff'; for (let i = 0; i < 13; i++) c.fillRect(8, 8 + i * 19, 112, 10); }), true); const key = spot(0xff9a50, 190, [4.6, 3.4, 2.2], [-0.4, 1.7, -1.4], 0.42, 0.25, true); key.map = slats; spot(0xffb070, 70, [2.6, 2.7, -1.9], [0, 1.45, 0], 0.5); spot(0x7a9ac8, 26, [-2.8, 2.6, -1.4], [0, 1.5, 0], 0.5);
    } else if (id === 'bank') {
      const stone = std({ map: texture(marble(4), true, 1, 2), roughness: 0.2 }), floorM = std({ map: texture(marble(9, '#3a3c3e', '#8a8680'), true, 4, 4), roughness: 0.1, metalness: 0.15 }); floor(floorM); add(new THREE.PlaneGeometry(18, 9), std({ map: texture(marble(6, '#b8b0a2'), true, 3, 2), roughness: 0.5 }), 0, 4, -5.4);
      for (const x of [-2.4, 2.4]) for (const z of [-1, -3.6]) { add(new THREE.CylinderGeometry(0.4, 0.46, 6.4, 40), stone, x, 3.2, z); box(1.15, 0.28, 1.15, stone, x, 0.14, z); }
      const vault = new THREE.Group(); const ring = (r: number, d: number, m: THREE.Material, z: number) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d, 64), m); o.rotation.x = Math.PI / 2; o.position.z = z; o.castShadow = o.receiveShadow = true; vault.add(o); }; const gun = std({ color: 0x6a7076, roughness: 0.32, metalness: 0.95 }); ring(1.75, 0.3, brass, 0); ring(1.55, 0.5, gun, 0.05); ring(1.12, 0.62, std({ color: 0x8a9096, roughness: 0.2, metalness: 1 }), 0.05); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, o = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), brass); o.position.set(Math.cos(a) * 1.34, Math.sin(a) * 1.34, 0.3); vault.add(o); } const wheel = new THREE.Group(); wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.035, 12, 48), brass)); for (let i = 0; i < 5; i++) { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.1, 10), brass); o.rotation.z = (i * Math.PI) / 5; wheel.add(o); } wheel.position.z = 0.5; vault.add(wheel); this.spin.push(wheel); vault.position.set(0.5, 2.05, -5.1); s.add(vault);
      box(3.4, 1, 0.7, stone, 0, 0.5, 0.95); box(3.6, 0.07, 0.9, floorM, 0, 1.03, 0.95); for (const x of [-1.2, 1.25]) { add(new THREE.CylinderGeometry(0.018, 0.03, 0.3, 12), brass, x, 1.2, 0.95); add(new THREE.SphereGeometry(0.09, 22, 16), std({ color: 0xffffff, emissive: 0xffe0b0, emissiveIntensity: 2.4 }), x, 1.42, 0.95); point(0xffd8a0, 2.4, x, 1.5, 0.9, 4); }
      spot(0xdce8ff, 260, [-3.4, 6.4, -3.4], [0, 1.4, 0], 0.4, 0.7, true);  spot(0xffd9a8, 90, [2.4, 4, 1], [0.5, 2, -5], 0.6); spot(0xffe0c0, 26, [2.6, 2.8, 2.6], [0, 1.5, 0], 0.32); env0 = 0.3;
    } else if (id === 'penthouse') {
      floor(std({ color: 0x15120f, roughness: 0.12, metalness: 0.3 }));
      const view = texture(canvas(1024, 768, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0b1226'); g.addColorStop(0.55, '#5a3a52'); g.addColorStop(0.74, '#e07a48'); g.addColorStop(1, '#2a1a22'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let k = 0; k < 3; k++) for (let x = -20; x < w; x += 34 + rnd() * 50) { const bw = 36 + rnd() * 54, bh = (0.2 + rnd() * 0.36) * h * (1 - k * 0.16) + k * 20; c.fillStyle = ['#5c3e4c', '#33283c', '#14121e'][k]!; c.fillRect(x, h - bh, bw, bh); for (let y = h - bh + 8; y < h; y += 11) for (let q = x + 5; q < x + bw - 5; q += 9) if (rnd() < 0.26) { c.fillStyle = rnd() < 0.8 ? 'rgba(255,205,130,.9)' : 'rgba(190,220,255,.8)'; c.fillRect(q, y, 4, 5); } } }), true); const v = add(new THREE.PlaneGeometry(13, 8.4), new THREE.MeshBasicMaterial({ map: view }), 0, 2.4, -7); v.castShadow = false;
      for (let x = -4.5; x <= 4.5; x += 1.5) box(0.07, 5, 0.1, black, x, 2.5, -2.4); for (const y of [0.05, 3.7]) box(9.4, 0.1, 0.12, black, 0, y, -2.4); box(1.7, 0.42, 0.8, std({ color: 0x3a1c14, roughness: 0.42 }), -1.7, 0.42, -1.1, 0.4); box(1.7, 0.6, 0.18, std({ color: 0x3a1c14, roughness: 0.42 }), -1.55, 0.75, -1.45, 0.4);
      add(new THREE.CylinderGeometry(0.34, 0.34, 0.03, 40), brass, 0.95, 0.72, 0.4); add(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 10), brass, 0.95, 0.36, 0.4); add(new THREE.CylinderGeometry(0.045, 0.036, 0.1, 22), std({ color: 0xc87a2a, roughness: 0.05, transparent: true, opacity: 0.8 }), 0.9, 0.79, 0.45); orbs(18, [0xffb060, 0xffd8a0, 0x9fc4ff], -4.4, 10, 2.4, 0.4, 0.3);
      spot(0xff8a50, 170, [1.8, 2.4, -2.3], [0, 1.5, 0], 0.55, 0.8, true); spot(0x7a9cff, 90, [-2.6, 3, -2], [0, 1.5, 0], 0.5); spot(0xffd0a0, 24, [2, 2.8, 2.6], [0, 1.5, 0], 0.32); env0 = 0.22;
    } else if (id === 'loft') {
      floor(std({ color: 0x2a2c2e, roughness: 0.22, metalness: 0.1 })); add(new THREE.PlaneGeometry(14, 7), std({ color: 0x3c3e40, roughness: 0.9 }), 0, 3, -3.2);
      const neon = std({ color: 0x000000, emissive: 0x6ac8ff, emissiveIntensity: 5 }); add(new THREE.TorusGeometry(1.05, 0.03, 12, 90), neon, 0, 2.05, -3); const say = lettering('move fast', 512, 128, '#fff', null), sm = new THREE.MeshBasicMaterial({ map: texture(say, true), color: new THREE.Color(0xff7ac0).multiplyScalar(2.6), transparent: true }); const sign = add(new THREE.PlaneGeometry(1.7, 0.42), sm, 0, 2.1, -2.98); sign.castShadow = false;
      for (const [x, z, r] of [[-1.9, -1.2, 0.5], [1.9, -1.3, -0.5]] as const) { box(1.2, 0.72, 0.04, black, x, 1.4, z, r); const chart = texture(canvas(256, 160, (c) => { c.fillStyle = '#071018'; c.fillRect(0, 0, 256, 160); c.strokeStyle = '#7affc8'; c.lineWidth = 5; c.beginPath(); for (let i = 0; i < 14; i++) c.lineTo(10 + i * 18, 60 + i * 6 + (rnd() - 0.5) * 30); c.stroke(); }), true); const o = add(new THREE.PlaneGeometry(1.12, 0.64), new THREE.MeshBasicMaterial({ map: chart, color: new THREE.Color(1.5, 1.5, 1.5) }), x + Math.sin(r) * 0.025, 1.4, z + Math.cos(r) * 0.025, 0, r); o.castShadow = false; box(1.4, 0.05, 0.6, oak, x, 0.95, z, r); }
      add(new THREE.SphereGeometry(0.42, 30, 20), std({ color: 0xc4501c, roughness: 0.7 }), 1.3, 0.36, 0.2).scale.y = 0.8; spot(0x5ab4ff, 150, [-1.6, 3, -2.6], [0, 1.5, 0], 0.55, 0.8, true); spot(0xff5aa8, 120, [2, 2.4, -2.4], [0, 1.5, 0], 0.5); spot(0xd8e4ff, 22, [1.6, 2.8, 2.8], [0, 1.5, 0], 0.32); point(0x6ac8ff, 9, 0, 2, -2.5, 8); env0 = 0.16;
    } else if (id === 'table') {
      const felt = std({ color: 0x0f6a46, roughness: 0.95 }), chip = [0xf0452e, 0xffc531, 0x3f8cff, 0xfff4dc]; floor(std({ map: texture(wood('#1c100c', '#4a2c1c', 5), true, 5, 5), roughness: 0.5 }));
      add(new THREE.PlaneGeometry(14, 7), std({ color: 0x3a1218, roughness: 0.9 }), 0, 3, -3); add(new THREE.PlaneGeometry(14, 1.5), oak, 0, 0.75, -2.98); box(14, 0.07, 0.08, brass, 0, 1.52, -2.95);
      add(new THREE.CylinderGeometry(1.75, 1.75, 0.1, 64), oak, 0, 0.8, 1.1); add(new THREE.CylinderGeometry(1.58, 1.58, 0.03, 64), felt, 0, 0.86, 1.1);
      for (const [x, z, n] of [[-0.62, 0.62, 7], [-0.47, 0.74, 4], [0.56, 0.66, 9], [0.72, 0.72, 5], [0.63, 0.82, 3]] as const) for (let k = 0; k < n; k++) add(new THREE.CylinderGeometry(0.062, 0.062, 0.018, 26), std({ color: chip[(k + n) % 4]!, roughness: 0.4 }), x + (rnd() - 0.5) * 0.008, 0.885 + k * 0.019, z);
      for (const [x, z, a] of [[-0.12, 0.72, 0.1], [0.1, 0.7, -0.14]] as const) add(new THREE.BoxGeometry(0.15, 0.006, 0.21), std({ color: 0xc8342a, roughness: 0.45 }), x, 0.88, z, 0, a);
      add(new THREE.CylinderGeometry(0.05, 0.04, 0.12, 22), std({ color: 0xc87a2a, roughness: 0.05, transparent: true, opacity: 0.8 }), 0.98, 0.94, 0.6);
      for (const [x, y, w] of [[-1.9, 2.3, 0.9], [1.95, 2.35, 0.7]] as const) { box(w, w * 0.8, 0.06, brass, x, y, -2.94); box(w - 0.12, w * 0.8 - 0.12, 0.07, std({ color: 0x1c2a24, roughness: 0.5 }), x, y, -2.93); }
      const lampshade = add(new THREE.CylinderGeometry(0.12, 0.46, 0.26, 36, 1, true), std({ color: 0x0e5a3c, side: THREE.DoubleSide, roughness: 0.3 }), 0, 2.62, 0.75); lampshade.castShadow = false; add(new THREE.SphereGeometry(0.09, 20, 14), std({ color: 0xffffff, emissive: 0xffd890, emissiveIntensity: 6 }), 0, 2.54, 0.75).castShadow = false;
      spot(0xffcf8a, 110, [0, 2.9, 1.25], [0, 0.8, 0.95], 0.62, 0.7, true); point(0xffe8cc, 1.1, 0, 1.1, 0.9, 3.4); env0 = 0.2; expo = 1;
    } else if (id === 'studio') {
      floor(std({ color: 0x0c0e1c, roughness: 0.08, metalness: 0.4 })); box(1.5, 0.02, 9, std({ color: 0xb01828, roughness: 0.9 }), 0, 0.012, 3);
      add(new THREE.PlaneGeometry(16, 8), std({ color: 0x0c1230, roughness: 0.9 }), 0, 3.4, -4.2);
      const bar = (x: number, h: number, c: number): void => { const m = std({ color: 0, emissive: c, emissiveIntensity: 3.2 }); box(0.07, h, 0.05, m, x, h / 2 + 0.2, -3.9).castShadow = false; }; for (let k = 0; k < 17; k++) bar(-4 + k * 0.5, 1.4 + Math.abs(Math.sin(k * 0.9)) * 2.2, k % 3 ? 0x2a6aff : 0xff2a5a);
      const name = add(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshBasicMaterial({ map: texture(lettering('THE DEEP END', 1024, 256, '#fff', null), true), color: new THREE.Color(0xffe0a0).multiplyScalar(2.2), transparent: true }), 0, 3.05, -3.8); name.castShadow = false;
      box(0.9, 0.5, 0.75, std({ color: 0x5a1a20, roughness: 0.4 }), 0, 0.42, -0.2); box(0.95, 1.05, 0.18, std({ color: 0x5a1a20, roughness: 0.4 }), 0, 0.92, -0.56); add(new THREE.CylinderGeometry(0.26, 0.26, 0.03, 36), brass, 0.85, 0.66, 0.35); add(new THREE.CylinderGeometry(0.03, 0.03, 0.64, 12), brass, 0.85, 0.34, 0.35); add(new THREE.CylinderGeometry(0.045, 0.036, 0.12, 22), std({ color: 0x8fd0ff, roughness: 0.05, transparent: true, opacity: 0.6 }), 0.85, 0.74, 0.35);
      spot(0xa8c8ff, 230, [-2.4, 5.2, -2.6], [0, 1.3, 0], 0.36, 0.7, true); orbs(14, [0x3a84ff, 0xff3a6a, 0xffd8a0], -3.6, 9, 3, 0.4, 0.6); env0 = 0.22;
    } else {
      const a = asphalt(); floor(std({ map: texture(a.map, true, 6, 6), roughnessMap: texture(a.rough, false, 3, 3), normalMap: texture(a.normal, false, 6, 6), normalScale: new THREE.Vector2(0.3, 0.3), roughness: 1 }));
      const alley = id === 'alley'; orbs(46, alley ? [0xff5a3a, 0x5a9cff, 0xffb060, 0x6affc8] : [0xffb060, 0xffd8a0, 0xff6a3a, 0xa8c8ff], -7, 11, 4.4, 0.85, 0.3);
      if (alley) { const brick = std({ color: 0x3c241c, roughness: 0.95 }); for (const x of [-2.6, 2.6]) { box(0.6, 7, 8, brick, x, 3.5, -2.5); for (let i = 0; i < 4; i++) box(0.12, 0.05, 1.4, black, x - Math.sign(x) * 0.36, 1.6 + i * 1.1, -2.2); } box(0.9, 1, 0.7, std({ color: 0x23423a, roughness: 0.6, metalness: 0.4 }), 1.75, 0.5, -1.3, 0.2); add(new THREE.CylinderGeometry(0.3, 0.27, 0.8, 22), std({ color: 0x5a5e60, roughness: 0.4, metalness: 0.8 }), -1.6, 0.4, -0.9); }
      else { const red = std({ color: 0x9c2a1e, roughness: 0.34 }), steel = std({ color: 0xb8bcbe, roughness: 0.25, metalness: 0.95 }); box(3.2, 0.95, 0.5, red, 0, 0.47, 1.15); box(3.4, 0.05, 0.72, steel, 0, 0.98, 1.15); const meat = std({ color: 0x7a2c18, roughness: 0.3 }); box(0.95, 0.07, 0.44, black, 0.85, 1.03, 1.12); for (let i = 0; i < 8; i++) add(new THREE.CapsuleGeometry(0.032, 0.26, 6, 14), meat, 0.5 + i * 0.1, 1.095, 1.12, Math.PI / 2); for (const [x, c] of [[-0.9, 0xc8861a], [-0.76, 0x9c2016]] as const) { add(new THREE.CylinderGeometry(0.036, 0.04, 0.18, 16), std({ color: c, roughness: 0.28 }), x, 1.1, 1.1); add(new THREE.ConeGeometry(0.018, 0.08, 12), std({ color: c, roughness: 0.28 }), x, 1.23, 1.1); }
        const tent = std({ color: 0x9c2a1e, roughness: 0.92, side: THREE.DoubleSide }); for (let i = 0; i < 11; i++) box(0.34, 0.04, 0.9, i % 2 ? tent : paper, -1.7 + i * 0.34, 2.42, 1).rotation.x = 0.3; for (let i = 0; i < 7; i++) { const x = -1.5 + i * 0.5; add(new THREE.SphereGeometry(0.034, 12, 10), std({ color: 0xffffff, emissive: 0xffb45a, emissiveIntensity: 5 }), x, 2.2 - Math.cos(x) * 0.04, 1.2).castShadow = false; flare(x, 2.2, 1.21, 0.42, 0xffa850, 0.5); } point(0xffb060, 7, 0, 2.05, 1.5, 5); const m = texture(puff(), true); for (let i = 0; i < 7; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: m, transparent: true, depthWrite: false, opacity: 0.2 })); sp.position.set(0.85, 1.2 + i * 0.16, 1.05); sp.scale.setScalar(0.4 + i * 0.09); sp.userData = { steam: i / 7 }; s.add(sp); this.drift.push(sp); } }
      spot(alley ? 0x9cc0ff : 0xffb070, alley ? 230 : 150, [-1.5, 4.4, -2.4], [0, 1.4, 0], 0.5, 0.8, true); spot(alley ? 0xff5a36 : 0x7aa4e8, 90, [2.2, 2.6, -2.2], [0, 1.5, 0], 0.5); spot(0xffdcb8, alley ? 24 : 14, [1.8, 2.8, 2.8], [0, 1.5, 0], 0.32); 
      const n = alley ? 520 : 0; if (n && !calm) { const pos = new Float32Array(n * 6); for (let i = 0; i < n; i++) { const x = (rnd() - 0.5) * 7, y = rnd() * 6, z = 2.2 - rnd() * 8; pos.set([x, y, z, x + 0.015, y + 0.26, z], i * 6); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xa8c4e8, transparent: true, opacity: 0.3 })); s.add(this.rain); }
      env0 = 0.2; expo = 0.95;
    }
    // One strong lamp shapes the face, the room's own bounced light fills it, and two lights behind draw the edge.
    const mood = MOOD[id]; let key: THREE.SpotLight | null = null;
    for (const o of s.children) if (o instanceof THREE.SpotLight) { if (o.castShadow) key ??= o; o.intensity = Math.min(o.castShadow ? 34 : 13, o.intensity * 0.22); o.color.lerp(new THREE.Color(0xffffff), 0.7); } else if (o instanceof THREE.PointLight) { o.intensity *= 0.45; o.color.lerp(new THREE.Color(0xffffff), 0.35); }
    if (!key) throw new Error(`The ${id} has no main light`);
    const front = new THREE.DirectionalLight(0xfff4ea, 2.35); front.position.set(2.3, 2.9, 3.1); front.target.position.set(0, 1.4, 0); s.add(front, front.target, new THREE.HemisphereLight(0xe4ecff, 0x8a7468, 0.8));
    setRims(mood.left, mood.right, 0.7);
    this.air = { light: key, beam: new THREE.Color(mood.beam).multiplyScalar(1.5), shade: new THREE.Color(mood.shade), density: mood.air * 0.42, height: 4, patch: 1.1, reach: 0.3, strength: 1.1 };
    s.environmentIntensity = env0; s.background = new THREE.Color(0x06080a); this.exposure = expo * 1.05;
    this.person = who === 'morty' ? null : figure(who); if (this.person) { this.person.root.rotation.y = id === 'penthouse' ? 0.5 : 0.22; this.person.root.updateMatrixWorld(true); this.neck = this.person.head.position.y; this.eyes = new THREE.Vector3().setFromMatrixPosition(this.person.head.matrixWorld).y + 0.13; this.tall = 0.62; if (isSeaside(id)) { this.person.root.position.y = EYES - this.eyes; this.eyes = EYES; } }
    const dust = new Float32Array(270); for (let i = 0; i < 90; i++) dust.set([(rnd() - 0.5) * 4, rnd() * 3, (rnd() - 0.5) * 3.4], i * 3); const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dust, 3)); this.motes = new THREE.Points(dg, new THREE.PointsMaterial({ map: glowMap, color: 0xffe0b0, size: 0.028, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); s.add(this.motes);
  }

  /** Lets the walls and lamps of the empty room light whoever walks into it. */
  photograph(renderer: THREE.WebGLRenderer): void {
    this.bounced = roomLight(renderer, this.scene, 1.4);
    if (this.person) this.scene.add(this.person.root);
    this.scene.environment = this.bounced.texture; this.scene.environmentIntensity = 1.15;
  }

  /** `room` is how far down the screen stays clear of the speech bubble. The face is framed inside it. */
  tick(dt: number, cam: THREE.PerspectiveCamera, room: number): void {
    this.t += dt; const t = this.t, k = 1 - Math.exp(-t * 0.55);
    this.room += (room - this.room) * Math.min(1, dt * 6);
    const TOP = 0.1, open = this.room - TOP, view = 2 * Math.tan((17 * Math.PI) / 180), far = Math.min(4.6, this.tall / (view * open * 0.82)), y = this.eyes - (0.5 - (TOP + this.room) / 2) * view * far;
    cam.fov = 34; cam.position.set(-0.6 + k * 0.5 + Math.sin(t * 0.22) * 0.07, y + Math.sin(t * 0.3) * 0.012, far + 0.9 * (1 - k)); cam.lookAt(0, y, 0);
    if (this.person) { const { head, chest } = this.person; chest.scale.y = 1 + Math.sin(t * 1.5) * 0.0045; head.rotation.set(Math.sin(t * 0.5) * 0.03 + 0.02, -0.12 + Math.sin(t * 0.37) * 0.16, Math.sin(t * 0.28) * 0.035); head.position.y = this.neck + Math.sin(t * 1.5) * 0.0025; const beat = t % 3.7, wink = t % 9.1; this.person.blink(Math.max(0, 1 - Math.abs(beat - 0.12) / 0.09, 1 - Math.abs(wink - 0.4) / 0.09)); this.person.lift(Math.max(0, Math.sin(t * 0.9)) ** 6); }
    for (const f of this.moves) f(t);
    for (const o of this.spin) o.rotation[o.children.length === 3 ? 'y' : 'z'] += dt * 0.45;
    for (const { l, base } of this.flicker) l.intensity = base * (1 + Math.sin(t * 13) * 0.02 + Math.sin(t * 3.7) * 0.03);
    this.motes.rotation.y = t * 0.02; this.motes.position.y = Math.sin(t * 0.2) * 0.12;
    for (const o of this.drift) { const u = o.userData as { a?: number; p?: number; steam?: number }; if (u.steam !== undefined) { const q = (u.steam + t * 0.16) % 1; o.position.set(0.85 + Math.sin(q * 5) * 0.1, 1.15 + q * 1.1, 1.05); o.scale.setScalar(0.3 + q * 0.8); o.material.opacity = Math.sin(q * Math.PI) * 0.3; } else o.material.opacity = u.a! * (0.85 + Math.sin(t * 0.8 + u.p!) * 0.15); }
    if (this.rain) { const a = this.rain.geometry.attributes['position'] as THREE.BufferAttribute; for (let i = 0; i < a.count; i += 2) { let y = a.getY(i) - dt * 8.5; if (y < 0) y += 6; a.setY(i, y); a.setY(i + 1, y + 0.26); } a.needsUpdate = true; }
  }
  dispose(): void { this.bounced?.dispose(); this.scene.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.LineSegments) { o.geometry.dispose(); } if ('material' in o) { const m = o.material as THREE.MeshStandardMaterial; m.map?.dispose(); m.dispose(); } if (o instanceof THREE.SpotLight || o instanceof THREE.PointLight) o.dispose(); }); }
}
