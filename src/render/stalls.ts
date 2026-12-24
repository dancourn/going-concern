import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SITES } from '../content/sites';
import type { Shop, SiteId } from '../sim/types';
import { fullMonth } from '../ui/format';
import { canvas, glow, lettering, texture, wood } from './textures';

/** Every shop stands on the front corner of its own block, where the camera can see it. */
export const SPOT: Record<SiteId, { x: number; z: number; face: number }> = {
  corner: { x: 7.9, z: 7.9, face: Math.PI / 4 }, station: { x: 7.4, z: -22.6, face: Math.PI / 4 }, diner: { x: 34.4, z: 5.4, face: Math.PI / 4 }, plaza: { x: -21, z: 9, face: Math.PI / 4 }, stadium: { x: -21.6, z: -21.6, face: Math.PI / 4 },
  boardwalk: { x: 7.9, z: 7.9, face: Math.PI / 4 }, sands: { x: 3, z: 25, face: Math.PI / 4 }, port: { x: -21.6, z: -21.6, face: Math.PI / 4 }, hotel: { x: 7.4, z: -22.6, face: Math.PI / 4 }, pier: { x: 24, z: 38, face: Math.PI / 4 },
};
/** Where the line starts, seen from the shop, and which way it goes: x, z, then the step for each person. */
export const QUEUE: Record<SiteId, [x: number, z: number, dx: number, dz: number]> = {
  corner: [1.9, 0.6, 0, -1], station: [1.9, 0.6, 0, -1], stadium: [1.9, 0.6, 0, -1], plaza: [2.6, -0.6, 0.25, -1], diner: [2.6, -0.6, 0.25, -1],
  boardwalk: [1.9, 0.6, 0, -1], sands: [2.6, -0.6, 0.25, -1], port: [-2.4, 1.2, -1, 0], hotel: [2.6, -0.6, 0.1, -1], pier: [2.6, -0.6, 0.1, -1],
};
/** FRÄNK only has shops in Lowside. */
export type RivalSite = 'corner' | 'station' | 'diner' | 'plaza' | 'stadium';
export const RIVAL_SPOT: Record<RivalSite, { x: number; z: number; face: number }> = {
  corner: { x: -4.2, z: 8.2, face: 0.25 }, station: { x: 8.4, z: -34.5, face: 1.3 }, diner: { x: 24.6, z: 8, face: 0.25 }, plaza: { x: -33.5, z: 8.2, face: 0.25 }, stadium: { x: -20.9, z: -38.6, face: 1.3 },
};
export const SIZE = 1.5;

const std = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial(o);
export class Stall {
  readonly root = new THREE.Group();
  readonly glowing: THREE.MeshStandardMaterial[] = [];
  protected add(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x: number, y: number, z: number, parent: THREE.Object3D = this.root): THREE.Mesh { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; }
  protected sign(text: string, w: number, h: number, ink: string, bg: string | null, x: number, y: number, z: number, power = 1, font?: string): THREE.Mesh {
    const px = 512, el = lettering(text, px, Math.round((px * h) / w), ink, bg, font), t = texture(el, true);
    const m = std({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.4 * power, transparent: bg === null, roughness: 0.5 }); m.userData = { power }; this.glowing.push(m);
    const o = this.add(new THREE.PlaneGeometry(w, h), m, x, y, z); o.castShadow = false; return o;
  }
  protected steel = std({ color: 0xb4b8ba, roughness: 0.3, metalness: 0.92 });
  protected iron = std({ color: 0x1a1a1c, roughness: 0.55, metalness: 0.6 });
  protected rubber = std({ color: 0x101011, roughness: 0.9 });
  protected bulb = ((): THREE.MeshStandardMaterial => { const m = std({ color: 0xfff0d0, emissive: 0xffb45a, emissiveIntensity: 1 }); m.userData = { power: 3.4 }; this.glowing.push(m); return m; })();
  /** Everything here stands still, so parts made of the same stuff are drawn as one piece. */
  protected fuse(): void {
    this.root.updateMatrixWorld(true);
    const inverse = this.root.matrixWorld.clone().invert(), piles = new Map<string, THREE.Mesh[]>();
    this.root.traverse((o) => { if (o instanceof THREE.Mesh) { const key = `${(o.material as THREE.Material).uuid} ${o.castShadow}`; piles.set(key, [...(piles.get(key) ?? []), o]); } });
    this.root.clear();
    for (const pile of piles.values()) {
      const one = new THREE.Mesh(mergeGeometries(pile.map((o) => (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(inverse.clone().multiply(o.matrixWorld))))!, pile[0]!.material);
      one.castShadow = pile[0]!.castShadow; one.receiveShadow = true; this.root.add(one);
    }
  }
  /** Gives the graphics memory back. Whoever takes a stall off the street must call this. */
  dispose(): void {
    this.root.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; o.geometry.dispose(); for (const m of [o.material].flat() as THREE.MeshStandardMaterial[]) { m.map?.dispose(); m.emissiveMap?.dispose(); m.dispose(); } });
  }
  private dark = false; private pool: THREE.Mesh | null = null;
  /** Turns everything electric on or off. A stand with its lights on lights up the pavement too. */
  power(on: boolean): void {
    this.dark = !on;
    if (!this.pool) { this.pool = this.add(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: texture(glow(), true), color: 0xff9c40, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0.05, 1); this.pool.castShadow = false; }
    this.pool.visible = on;
  }
  setLamps(on: number): void { for (const m of this.glowing) m.emissiveIntensity = (this.dark ? 0 : 0.25 + on * 0.95) * (m.userData['power'] as number); }
}

export const stripes = (a: string, b: string, n: number): THREE.CanvasTexture => texture(canvas(512, 256, (c, w, h) => { for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? b : a; c.fillRect((i * w) / n, 0, w / n + 1, h); } const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,.2)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(40,20,10,.28)'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 1600; i++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }), true);

/** How big each shop is: its scale, how far out the racks and the crew stand, its roof, how wide the string lights hang and how far in front, the opening a shutter has to cover (width, height, middle, front), and how the camera frames it (height, distance, lens). */
interface Form { look: [y: number, dist: number, fov: number]; scale: number; side: number; back: number; tall: number; wide: number; front: number; open: [w: number, h: number, y: number, z: number] }
const KIOSK: Form = { look: [1.9, 19, 36], scale: SIZE, side: 2, back: -0.45, tall: 3.2, wide: 1.9, front: 1.5, open: [2.5, 1.1, 1.55, 0.8] };
export const FORM: Record<SiteId, Form> = {
  corner: { ...KIOSK, side: 1.75, tall: 2.5, wide: 1.6 }, station: KIOSK, stadium: KIOSK, plaza: { ...KIOSK, scale: 1.15, side: 3, tall: 3, wide: 2.6 }, diner: { ...KIOSK, look: [2.6, 27, 36], scale: 1.15, side: 5.7, back: -1, tall: 3.6, wide: 5.4, front: 3 },
  boardwalk: { ...KIOSK, look: [2.7, 19, 46], side: 2.3, tall: 3.9, wide: 2.2, front: 1.9, open: [2.8, 1.35, 1.75, 0.86] }, sands: { ...KIOSK, look: [2.9, 23, 40], side: 2.75, tall: 4.2, wide: 2.5, front: 2.1, open: [2.84, 1.1, 1.85, 0.8] }, port: { ...KIOSK, look: [3.1, 18.5, 48], side: 2.75, tall: 3.45, wide: 2.5, front: 1.8, open: [2.55, 1.15, 1.62, 0.98] },
  hotel: { ...KIOSK, look: [3.4, 18.5, 52], side: 2.75, tall: 4.9, wide: 2.5, front: 2.3, open: [2.3, 1.4, 1.9, 1.62] }, pier: { ...KIOSK, look: [5.2, 36, 42], scale: 1.6, side: 3.1, tall: 6.9, wide: 2.9, front: 2.9, open: [2.5, 1.55, 2.1, 1.76] },
};

export class PlayerStall extends Stall {
  constructor(shop: Shop, rebranded: boolean, insured: boolean) {
    super();
    const spot = SPOT[shop.site]; this.root.position.set(spot.x, 0.2, spot.z); this.root.rotation.y = spot.face; this.root.scale.setScalar(FORM[shop.site].scale);
    const hue = rebranded ? 0x1a9a86 : 0xe0412c, paint = rebranded ? '#1a9a86' : '#e0412c';
    this.body(shop, hue, paint, rebranded); this.dress(shop); this.invest(shop, insured); if (shop.shut !== null) this.shutter(shop.site, shop.shut); this.fuse();
  }
  /** Asleep until its month comes round: a shutter over the counter, and a board that says when. */
  private shutter(site: SiteId, until: number): void {
    const [w, h, y, z] = FORM[site].open, slats = std({ color: 0x9aa6b4, roughness: 0.5, metalness: 0.4 }), n = Math.round(h / 0.16);
    for (let i = 0; i < n; i++) this.add(new THREE.BoxGeometry(w, 0.125, 0.07), slats, 0, y - h / 2 + (i + 0.5) * (h / n), z);
    this.add(new THREE.BoxGeometry(1.76, 0.72, 0.06), this.iron, 0, y, z + 0.08); this.sign('CLOSED UNTIL', 1.66, 0.28, '#ffd9a0', '#c7301c', 0, y + 0.17, z + 0.12, 1.2); this.sign(fullMonth(until).toUpperCase(), 1.66, 0.36, '#fff3dc', '#c7301c', 0, y - 0.15, z + 0.12, 1.2);
    for (const m of this.glowing) m.userData['power'] *= 0.14;
  }
  protected body(shop: Shop, hue: number, paint: string, rebranded: boolean): void {
    if (shop.site === 'corner') this.cart(hue, paint, rebranded); else if (shop.site === 'plaza') this.truck(hue, paint); else if (shop.site === 'diner') this.diner(hue, paint); else this.kiosk(hue, paint, shop.site === 'station' ? 'Next dog: now' : 'Half-Time Dogs');
  }
  private readonly leds: THREE.MeshBasicMaterial[] = [0x4affa0, 0xffc040, 0x5ab4ff].map((c) => new THREE.MeshBasicMaterial({ color: c }));
  /** Everything you paid for, standing where people can see it. */
  private invest(shop: Shop, insured: boolean): void {
    const { side, back } = FORM[shop.site], n = Math.min(4, shop.kitchen - 1);
    // A faster kitchen runs on more computers than a hot dog should need.
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group(); g.position.set(-side - i * 0.66, 0, back); this.root.add(g);
      this.add(new THREE.BoxGeometry(0.58, 1.9, 0.6), this.iron, 0, 0.95, 0, g); this.add(new THREE.BoxGeometry(0.62, 0.06, 0.64), this.steel, 0, 1.92, 0, g);
      for (let r = 0; r < 6; r++) this.add(new THREE.BoxGeometry(0.5, 0.2, 0.03), this.steel, 0, 0.3 + r * 0.27, 0.305, g).castShadow = false;
      this.leds.forEach((m, c) => { const at: THREE.BufferGeometry[] = []; for (let r = 0; r < 6; r++) at.push(new THREE.BoxGeometry(0.07, 0.07, 0.03).translate(-0.17 + (((r + i) * 2 + c) % 4) * 0.115, 0.3 + r * 0.27, 0.335)); this.add(mergeGeometries(at)!, m, 0, 0, 0, g).castShadow = false; });
    }
    if (n > 0) { const pipe = this.add(new THREE.CylinderGeometry(0.05, 0.05, side + n * 0.6 - 0.6, 10), this.rubber, -(side + n * 0.6 - 0.6) / 2 - 0.4, 0.12, back + 0.1); pipe.rotation.z = Math.PI / 2; }
    // The crew, in paper hats.
    const red = std({ color: 0xe0321f, roughness: 0.7 }), white = std({ color: 0xfffaf0, roughness: 0.8 }), skin = [0xf0b890, 0x9a6040, 0xffd0ac, 0x6b4028].map((c) => std({ color: c, roughness: 0.55 }));
    for (let i = 0; i < (shop.shut === null ? Math.min(4, shop.staff) : 0); i++) { const x = side - 0.1 + i * 0.55, z = back + (i % 2) * 0.5; this.add(new THREE.CapsuleGeometry(0.2, 0.62, 4, 12), red, x, 0.62, z); this.add(new THREE.BoxGeometry(0.28, 0.5, 0.06), white, x, 0.6, z + 0.19); this.add(new THREE.SphereGeometry(0.23, 18, 14), skin[i % 4]!, x, 1.32, z); this.add(new THREE.BoxGeometry(0.34, 0.14, 0.2), white, x, 1.55, z); }
    // Good sausages arrive in crates that say so.
    if (shop.supplier !== 'standard') { const crate = std({ color: shop.supplier === 'butcher' ? 0xb9784a : 0x8a94a4, roughness: 0.9 }); for (const [x, y, r] of [[0, 0.22, 0], [0.56, 0.22, 0.2], [0.24, 0.64, -0.15]] as const) this.add(new THREE.BoxGeometry(0.5, 0.42, 0.42), crate, side + 0.1 + x, y, 0.75).rotation.y = r; }
    if (insured) { this.add(new THREE.CylinderGeometry(0.13, 0.13, 0.5, 18), red, -side + 0.42, 0.26, 0.72); this.add(new THREE.CylinderGeometry(0.05, 0.08, 0.14, 12), this.iron, -side + 0.42, 0.57, 0.72); }
  }
  /** The racks hum, and their lights chatter. */
  hum(t: number): void { this.leds.forEach((m, i) => { m.color.setHex([0x4affa0, 0xffc040, 0x5ab4ff][i]!).multiplyScalar(1.3 + Math.sin(t * (3.1 + i * 1.7) + i) * 1.1); }); }
  protected sausages(x: number, y: number, z: number, n: number): void { const meat = std({ color: 0x7a2c18, roughness: 0.32 }); for (let i = 0; i < n; i++) { const s = this.add(new THREE.CapsuleGeometry(0.032, 0.2, 6, 12), meat, x + i * 0.085, y, z); s.rotation.x = Math.PI / 2; } }
  private umbrella(x: number, y: number, z: number, r: number, a: string): void {
    this.add(new THREE.CylinderGeometry(0.028, 0.028, y - 0.9, 12), this.steel, x, (y + 0.9) / 2, z);
    const cloth = std({ map: stripes(a, '#fff3dc', 16), roughness: 0.9, side: THREE.DoubleSide });
    this.add(new THREE.LatheGeometry([[r, -0.1], [r * 0.985, 0], [r * 0.7, 0.24], [r * 0.36, 0.42], [0, 0.52]].map(([u, v]) => new THREE.Vector2(u!, v!)), 48), cloth, x, y, z);
    this.add(new THREE.SphereGeometry(0.05, 14, 10), this.steel, x, y + 0.55, z);
  }
  private cart(hue: number, paint: string, rebranded: boolean): void {
    const body = std({ color: hue, roughness: 0.36, metalness: 0.15 });
    this.add(new THREE.BoxGeometry(2.1, 0.62, 0.95), body, 0, 0.72, 0); this.add(new THREE.BoxGeometry(2.24, 0.06, 1.08), this.steel, 0, 1.06, 0); this.add(new THREE.BoxGeometry(2.14, 0.05, 0.99), this.steel, 0, 0.42, 0);
    for (const x of [-0.72, 0.72]) for (const z of [-0.52, 0.52]) { const w = this.add(new THREE.TorusGeometry(0.29, 0.035, 10, 32), this.rubber, x, 0.33, z); w.rotation.y = 0; this.add(new THREE.CylinderGeometry(0.05, 0.05, 0.07, 14), this.steel, x, 0.33, z).rotation.x = Math.PI / 2; for (let k = 0; k < 5; k++) this.add(new THREE.CylinderGeometry(0.008, 0.008, 0.56, 6), this.steel, x, 0.33, z).rotation.z = (k * Math.PI) / 5; }
    this.sign(rebranded ? 'Hot Dogs, Reborn' : "Morty's Hot Dogs", 1.86, 0.46, '#f0dcae', paint, 0, 0.73, 0.482);
    this.add(new THREE.BoxGeometry(0.9, 0.09, 0.66), this.iron, -0.46, 1.12, 0); this.sausages(-0.82, 1.185, 0.02, 9);
    this.add(new THREE.BoxGeometry(0.62, 0.34, 0.6), this.steel, 0.62, 1.25, -0.08); this.add(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 24), this.iron, 0.62, 1.43, -0.08);
    for (const [x, c] of [[0.24, 0xc8861a], [0.36, 0x9c2016]] as const) { this.add(new THREE.CylinderGeometry(0.036, 0.04, 0.17, 14), std({ color: c, roughness: 0.3 }), x, 1.17, 0.34); this.add(new THREE.ConeGeometry(0.02, 0.07, 10), std({ color: c, roughness: 0.3 }), x, 1.29, 0.34); }
    this.umbrella(0.15, 2.45, -0.1, 1.5, paint);
    this.add(new THREE.SphereGeometry(0.06, 14, 10), this.bulb, 0.15, 2.24, 0.1).castShadow = false;
  }
  private counter(w: number, h: number, d: number, hue: number, y0: number): void {
    const body = std({ color: hue, roughness: 0.45, metalness: 0.1 }), dark = std({ color: 0x1c1511, roughness: 0.9 }), warm = std({ color: 0x3a2416, emissive: 0xff9a48, emissiveIntensity: 0.3, roughness: 0.9 }); warm.userData = { power: 0.55 }; this.glowing.push(warm);
    this.add(new THREE.BoxGeometry(w, 1, d), body, 0, y0 + 0.5, 0); this.add(new THREE.BoxGeometry(w, h - 2.05, d), body, 0, y0 + 2.05 + (h - 2.05) / 2, 0);
    for (const s of [-1, 1]) this.add(new THREE.BoxGeometry(0.16, 1.1, d), body, s * (w / 2 - 0.08), y0 + 1.52, 0);
    this.add(new THREE.BoxGeometry(w - 0.3, 1.1, 0.06), warm, 0, y0 + 1.52, -d / 2 + 0.05); this.add(new THREE.BoxGeometry(w - 0.3, 0.04, 0.3), dark, 0, y0 + 1.75, -d / 2 + 0.22);
    this.add(new THREE.BoxGeometry(w + 0.1, 0.06, d + 0.36), this.steel, 0, y0 + 1.03, 0.14); this.sausages(-w * 0.3, y0 + 1.1, d / 2 + 0.05, 8);
    for (let i = 0; i < 3; i++) this.add(new THREE.SphereGeometry(0.055, 12, 10), this.bulb, -w * 0.3 + i * w * 0.3, y0 + 1.94, 0.15).castShadow = false;
  }
  protected awning(w: number, y: number, z: number, a: string): void { const o = this.add(new THREE.BoxGeometry(w, 0.05, 1.1), std({ map: stripes(a, '#fff3dc', 14), roughness: 0.92 }), 0, y, z); o.rotation.x = 0.38; }
  private kiosk(hue: number, paint: string, name: string): void { this.counter(2.7, 2.7, 1.5, hue, 0); this.awning(2.9, 2.2, 1.2, paint); this.sign(name, 2.5, 0.5, '#f6e2b4', '#15110e', 0, 2.98, 0.76, 1.6); this.add(new THREE.BoxGeometry(2.6, 0.56, 0.1), this.iron, 0, 2.98, 0.69); }
  private truck(hue: number, paint: string): void {
    this.counter(4.6, 2.35, 2, hue, 0.5); this.awning(3.2, 2.72, 1.42, paint);
    const cab = std({ color: hue, roughness: 0.3, metalness: 0.2 }), glass = std({ color: 0x0c1114, roughness: 0.06, metalness: 0.9 }); this.add(new THREE.BoxGeometry(1.3, 1.5, 1.94), cab, 2.95, 1.25, 0); this.add(new THREE.BoxGeometry(0.9, 0.7, 1.96), glass, 3.18, 1.72, 0);
    for (const x of [-1.5, 2.8]) for (const z of [-0.9, 0.9]) this.add(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 22), this.rubber, x, 0.42, z).rotation.x = Math.PI / 2;
    this.sign('Dogs, Strictly Business', 3.4, 0.42, '#f6e2b4', paint, 0, 0.98, 1.006);
  }
  private diner(hue: number, paint: string): void {
    const chrome = this.steel, body = std({ color: hue, roughness: 0.35, metalness: 0.3 }), lit = std({ color: 0x5a3820, emissive: 0xffa858, emissiveIntensity: 0.5 }); lit.userData = { power: 1.1 }; this.glowing.push(lit);
    this.add(new THREE.BoxGeometry(10, 1.1, 4), body, 0, 0.65, 0); for (const y of [0.4, 0.7, 1]) this.add(new THREE.BoxGeometry(10.06, 0.07, 4.06), chrome, 0, y, 0);
    this.add(new THREE.BoxGeometry(9.8, 1.4, 3.8), lit, 0, 1.9, 0); for (let i = 0; i < 9; i++) this.add(new THREE.BoxGeometry(0.12, 1.4, 4), chrome, -4.94 + i * 1.235, 1.9, 0);
    this.add(new THREE.CylinderGeometry(2.05, 2.05, 10.1, 32, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.36, 1), chrome, 0, 2.6, 0); this.add(new THREE.BoxGeometry(1.1, 2.2, 0.3), this.iron, 1.8, 1.2, 1.95);
    this.sign("Morty's", 5.4, 1.5, '#ffd9a0', null, -0.4, 4.1, 0.6, 3.4); void paint;
  }
  private dress(shop: Shop): void {
    const { tall, wide, front } = FORM[shop.site];
    for (let i = 1; i < Math.min(shop.kitchen, 5); i++) this.add(new THREE.CylinderGeometry(0.055, 0.055, 0.7 + i * 0.1, 14), this.steel, 0.4 + i * 0.16, (shop.site === 'corner' ? 1.7 : tall) + 0.2, -0.32);
    if (shop.looks >= 1) {
      for (const s of [-1, 1]) this.add(new THREE.CylinderGeometry(0.03, 0.035, 3.2, 8), this.iron, s * wide, 1.6, front);
      for (let i = 0; i <= 14; i++) { const t = i / 7 - 1; this.add(new THREE.SphereGeometry(0.045, 10, 8), this.bulb, t * wide, 2.72 + t * t * 0.45, front).castShadow = false; }
    }
    if (shop.looks >= 2) { this.add(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 8), this.iron, 0, tall + 0.6, -0.2); this.sign('HOT', 1.1, 0.46, '#ff8a5a', null, -0.05, tall + 1.45, -0.12, 4.2); this.sign('Dogs', 1.5, 0.6, '#ffe0a0', null, 0.05, tall + 0.98, -0.12, 3.6); }
  }
}

export class RivalStall extends Stall {
  constructor(site: RivalSite) {
    super(); const s = RIVAL_SPOT[site]; this.root.position.set(s.x, 0.2, s.z); this.root.rotation.y = s.face; this.root.scale.setScalar(1.25);
    const lacquer = std({ color: 0x0f1013, roughness: 0.14, metalness: 0.5 }), gold = std({ color: 0xc8963e, roughness: 0.24, metalness: 1 }), glass = std({ color: 0x6a5a40, emissive: 0xffd9a0, emissiveIntensity: 0.4, roughness: 0.1 }); glass.userData = { power: 0.7 }; this.glowing.push(glass);
    this.add(new THREE.BoxGeometry(3.4, 1.05, 1.8), lacquer, 0, 0.53, 0); this.add(new THREE.BoxGeometry(3.3, 1.35, 1.7), glass, 0, 1.75, 0); this.add(new THREE.BoxGeometry(3.6, 0.5, 2), lacquer, 0, 2.65, 0);
    for (const y of [1.07, 2.42, 2.9]) this.add(new THREE.BoxGeometry(3.64, 0.05, 2.04), gold, 0, y, 0); for (const x of [-1.68, 0, 1.68]) for (const z of [-0.86, 0.86]) this.add(new THREE.BoxGeometry(0.07, 1.35, 0.07), gold, x, 1.75, z);
    this.sign('FRÄNK', 2.4, 0.46, '#ffdc9a', null, 0, 2.66, 1.01, 2.6); this.sign('elevated tubes', 2, 0.3, '#d8b060', null, 0, 0.6, 0.91); this.fuse();
  }
}

export class EmptyLot extends Stall {
  constructor(site: SiteId) {
    super(); const s = SPOT[site]; this.root.position.set(s.x, 0.2, s.z); this.root.rotation.y = s.face; this.root.scale.setScalar(SIZE);
    const board = std({ map: texture(wood('#4a3626', '#8a6a48', 5), true), roughness: 0.9 });
    this.add(new THREE.BoxGeometry(2.1, 1.3, 0.07), board, 0, 1.75, 0); for (const x of [-0.8, 0.8]) this.add(new THREE.BoxGeometry(0.09, 2.3, 0.09), board, x, 1.1, -0.05);
    this.sign('For Lease', 1.9, 0.62, '#2a120c', '#e6dabf', 0, 1.95, 0.04); this.sign(SITES[site].city === 'costa' ? 'Worthington Holdings' : 'Pike Homes', 1.9, 0.36, '#8e2a1e', '#e6dabf', 0, 1.42, 0.04, 1, '700 "Instrument Sans Variable"');
    for (const x of [-1.5, 1.5]) { this.add(new THREE.ConeGeometry(0.16, 0.5, 16), std({ color: 0xc4501c, roughness: 0.8 }), x, 0.26, 0.5); this.add(new THREE.BoxGeometry(0.36, 0.03, 0.36), std({ color: 0xc4501c, roughness: 0.8 }), x, 0.02, 0.5); }
  }
}
