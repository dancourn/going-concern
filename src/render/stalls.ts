import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SITES } from '../content/sites';
import type { Shop, SiteId } from '../sim/types';
import { fullMonth } from '../ui/format';
import { canvas, glow, lettering, texture, wood } from './textures';

/** Every shop stands on the front corner of its own block, where the camera can see it, and as far back as there is room, so people can walk past its counter. */
export const SPOT: Record<SiteId, { x: number; z: number; face: number }> = {
  corner: { x: 6.5, z: 6.5, face: Math.PI / 4 }, station: { x: 6.7, z: -23.3, face: Math.PI / 4 }, diner: { x: 33.6, z: 4.6, face: Math.PI / 4 }, plaza: { x: -22.7, z: 7.3, face: Math.PI / 4 }, stadium: { x: -21.6, z: -21.6, face: Math.PI / 4 },
  boardwalk: { x: 7.9, z: 7.9, face: Math.PI / 4 }, sands: { x: 3, z: 25, face: Math.PI / 4 }, port: { x: -21.6, z: -21.6, face: Math.PI / 4 }, hotel: { x: 7.4, z: -22.6, face: Math.PI / 4 }, pier: { x: 24, z: 38, face: Math.PI / 4 },
};
/** Where the line starts, seen from the shop, and which way it goes: x, z, then the step for each person. */
export const QUEUE: Record<SiteId, [x: number, z: number, dx: number, dz: number]> = {
  corner: [3.4, 1.3, 0, -1], station: [3.2, 1.1, 0, -1], stadium: [1.9, 0.6, 0, -1], plaza: [-0.6, 2.5, -1, 0], diner: [6.4, -0.6, 0, -1],
  boardwalk: [1.9, 0.6, 0, -1], sands: [2.6, -0.6, 0.25, -1], port: [-2.4, 1.2, -1, 0], hotel: [2.6, -0.6, 0.1, -1], pier: [2.6, -0.6, 0.1, -1],
};
/** FRÄNK only has shops in Lowside. */
export type RivalSite = 'corner' | 'station' | 'diner' | 'plaza' | 'stadium';
export const RIVAL_SPOT: Record<RivalSite, { x: number; z: number; face: number }> = {
  corner: { x: -4.2, z: 8.2, face: 0.25 }, station: { x: 8.4, z: -34.5, face: 1.3 }, diner: { x: 24.6, z: 8, face: 0.25 }, plaza: { x: -33.5, z: 8.2, face: 0.25 }, stadium: { x: -20.9, z: -38.6, face: 1.3 },
};
export const SIZE = 1.5;

const std = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial(o);
/** All plain paint on every stall is one of these three, with the color in the shape itself, so a whole shop is only a few pieces to draw. They belong to everybody and are never thrown away. */
const SHARED = [0, 1, 2].map((k) => std({ vertexColors: true, roughness: [0.38, 0.8, 0.3][k]!, metalness: k === 2 ? 0.75 : 0 }));
const paintOf = (m: THREE.Material): THREE.MeshStandardMaterial | null => (m instanceof THREE.MeshStandardMaterial && !m.map && m.emissive.getHex() === 0 && m.side === THREE.FrontSide ? SHARED[m.metalness > 0.4 ? 2 : m.roughness < 0.6 ? 0 : 1]! : null);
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
  /** Everything here stands still, so parts made of the same stuff are drawn as one piece. Tiny things don't throw a shadow. */
  protected fuse(): void {
    this.root.updateMatrixWorld(true);
    const inverse = this.root.matrixWorld.clone().invert(), piles = new Map<string, { m: THREE.Material; shadow: boolean; all: THREE.BufferGeometry[] }>(), old = new Set<THREE.Material>();
    this.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return; const own = o.material as THREE.MeshStandardMaterial, paint = paintOf(own), m = paint ?? own, g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(inverse.clone().multiply(o.matrixWorld)) as THREE.BufferGeometry; o.geometry.dispose();
      if (paint) { old.add(own); const n = g.attributes['position']!.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) own.color.toArray(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
      g.computeBoundingSphere(); const shadow = o.castShadow && g.boundingSphere!.radius > 0.14, key = `${m.uuid} ${shadow}`, pile = piles.get(key) ?? { m, shadow, all: [] }; pile.all.push(g); piles.set(key, pile);
    });
    this.root.clear(); for (const m of old) m.dispose();
    for (const { m, shadow, all } of piles.values()) { const one = new THREE.Mesh(mergeGeometries(all), m); one.castShadow = shadow; one.receiveShadow = true; this.root.add(one); }
  }
  /** Gives the graphics memory back. Whoever takes a stall off the street must call this. */
  dispose(): void {
    this.root.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; o.geometry.dispose(); for (const m of [o.material].flat() as THREE.MeshStandardMaterial[]) { if (SHARED.includes(m)) continue; m.map?.dispose(); m.emissiveMap?.dispose(); m.dispose(); } });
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

/** Where the kitchen stands: this far from the middle of the shop (x, z), on the pavement next to it, clear of the line and of everybody who walks by. `size` is how big it may be there. */
interface Yard { x: number; z: number; size: number }
/** How big each shop is: its scale, how far out its left and right ends are, where the kitchen goes, where the crew stand behind the counter (height, depth), where the crates go (x, z), its roof, how wide the string lights hang and how far in front, the opening a shutter has to cover (width, height, middle, front), and how the camera frames it (height, distance, lens). */
interface Form { yard: Yard; crew: [y: number, z: number]; crates: [x: number, z: number]; look: [y: number, dist: number, fov: number]; scale: number; side: number; tall: number; wide: number; front: number; open: [w: number, h: number, y: number, z: number] }
const KIOSK: Form = { yard: { x: -4.3, z: 0.5, size: 1.4 }, crew: [0, -0.2], crates: [2.15, -1], look: [1.9, 19, 36], scale: SIZE, side: 2, tall: 3.2, wide: 1.9, front: 1.5, open: [2.5, 1.1, 1.55, 0.8] };
export const FORM: Record<SiteId, Form> = {
  corner: { ...KIOSK, yard: { x: -3.5, z: 0.9, size: 1.4 }, crew: [0, -0.95], crates: [1.9, -0.95], side: 1.75, tall: 2.5, wide: 1.6, front: 1.2 }, station: KIOSK, stadium: { ...KIOSK, yard: { x: -3.5, z: 1.45, size: 1 } }, plaza: { ...KIOSK, yard: { x: -4.6, z: 0.4, size: 1.3 }, crew: [0.5, -0.3], crates: [-2.95, 0], scale: 1.15, side: 3, tall: 3, wide: 2.6 }, diner: { ...KIOSK, yard: { x: -5.4, z: -0.4, size: 1.5 }, crew: [0, 2.3], crates: [-5.5, -1.2], look: [2.6, 27, 36], scale: 1.15, side: 5.7, tall: 3.6, wide: 5.4, front: 3 },
  boardwalk: { ...KIOSK, crew: [0, -0.15], crates: [2.4, 0.75], yard: { x: -3.6, z: 4, size: 1.4 }, look: [2.7, 19, 46], side: 2.3, tall: 3.9, wide: 2.2, front: 1.9, open: [2.8, 1.35, 1.75, 0.86] }, sands: { ...KIOSK, crew: [0.25, -0.15], crates: [2.85, 0.75], yard: { x: -3.1, z: 2.3, size: 1.3 }, look: [2.9, 23, 40], side: 2.75, tall: 4.2, wide: 2.5, front: 2.1, open: [2.84, 1.1, 1.85, 0.8] }, port: { ...KIOSK, crew: [0.1, -0.15], crates: [2.85, 0.75], yard: { x: -5.8, z: -2.4, size: 1.4 }, look: [3.1, 18.5, 48], side: 2.75, tall: 3.45, wide: 2.5, front: 1.8, open: [2.55, 1.15, 1.62, 0.98] },
  hotel: { ...KIOSK, crew: [0.2, -0.15], crates: [2.85, 0.75], yard: { x: -4.8, z: 0, size: 1.3 }, look: [3.4, 18.5, 52], side: 2.75, tall: 4.9, wide: 2.5, front: 2.3, open: [2.3, 1.4, 1.9, 1.62] }, pier: { ...KIOSK, crew: [0.35, -0.15], crates: [3.2, 0.75], yard: { x: -3.55, z: 3.75, size: 1.1 }, look: [5.2, 36, 42], scale: 1.6, side: 3.1, tall: 6.9, wide: 2.9, front: 2.9, open: [2.5, 1.55, 2.1, 1.76] },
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
    const { side, crew, crates } = FORM[shop.site], n = Math.min(4, shop.kitchen - 1);
    if (n > 0) this.kitchen(shop.site, n);
    // The crew, in paper hats, behind the counter where they belong. The diner's stand at the door.
    const red = std({ color: 0xe0321f, roughness: 0.7 }), white = std({ color: 0xfffaf0, roughness: 0.8 }), skin = [0xf0b890, 0x9a6040, 0xffd0ac, 0x6b4028].map((c) => std({ color: c, roughness: 0.55 })), ink = std({ color: 0x2a1a14, roughness: 0.5 }), hands = shop.shut === null ? Math.min(4, shop.staff) : 0;
    for (let i = 0; i < hands; i++) { const x = (i - (hands - 1) / 2) * 0.6 + (shop.site === 'diner' ? 3.6 : 0), [y, z] = crew; this.add(new THREE.CapsuleGeometry(0.2, 0.62, 4, 12), red, x, y + 0.62, z); this.add(new THREE.BoxGeometry(0.28, 0.5, 0.06), white, x, y + 0.6, z + 0.19); this.add(new THREE.SphereGeometry(0.24, 14, 10), skin[i % 4]!, x, y + 1.34, z); for (const e of [-0.09, 0.09]) this.add(new THREE.SphereGeometry(0.034, 8, 6), ink, x + e, y + 1.36, z + 0.225).castShadow = false; this.add(new THREE.TorusGeometry(0.07, 0.018, 5, 8, Math.PI).rotateZ(Math.PI), ink, x, y + 1.28, z + 0.225).castShadow = false; this.add(new THREE.BoxGeometry(0.36, 0.15, 0.22), white, x, y + 1.59, z); this.add(new THREE.BoxGeometry(0.37, 0.05, 0.23), red, x, y + 1.55, z); }
    // Good sausages arrive in crates that say so.
    if (shop.supplier !== 'standard') { const crate = std({ color: shop.supplier === 'butcher' ? 0xb9784a : 0x8a94a4, roughness: 0.9 }); for (const [x, y, r] of [[0, 0.22, 0], [0.56, 0.22, 0.2], [0.24, 0.64, -0.15]] as const) this.add(new THREE.BoxGeometry(0.5, 0.42, 0.42), crate, crates[0] + x, y, crates[1]).rotation.y = r; }
    if (insured) { this.add(new THREE.CylinderGeometry(0.13, 0.13, 0.5, 18), red, -side + 0.42, 0.26, 0.72); this.add(new THREE.CylinderGeometry(0.05, 0.08, 0.14, 12), this.iron, -side + 0.42, 0.57, 0.72); }
  }
  /** A better kitchen is a taller kitchen. Every step puts one more machine on top of the others: a range, a fridge, a boiler, and a hood with a hot dog on it. It looks as if it might fall over, and it never has. */
  private kitchen(site: SiteId, n: number): void {
    const { scale, yard } = FORM[site], face = SPOT[site].face, k = yard.size / scale, all = new THREE.Group(), cos = Math.cos(face), sin = Math.sin(face); this.root.add(all);
    all.position.set((yard.x * cos - yard.z * sin) / scale, 0, (yard.x * sin + yard.z * cos) / scale); all.rotation.y = -face; all.scale.setScalar(k); // it stands square to the street, whichever way the shop looks
    const cream = std({ color: 0xfff3dc, roughness: 0.45 }), red = std({ color: 0xe8452f, roughness: 0.4 }), teal = std({ color: 0x1f9e96, roughness: 0.4 }), sun = std({ color: 0xffc22e, roughness: 0.4 }), copper = std({ color: 0xe08a4a, roughness: 0.3, metalness: 0.45 }), hot = std({ color: 0xff9a3a, emissive: 0xff8a2a, emissiveIntensity: 0.6, roughness: 0.6 }), cold = std({ color: 0xd8f6ff, emissive: 0xa8e8ff, emissiveIntensity: 0.4, roughness: 0.5 }); hot.userData = { power: 1.5 }; cold.userData = { power: 0.8 }; this.glowing.push(hot, cold);
    const storey = (y: number, tilt: number): THREE.Group => { const g = new THREE.Group(); g.position.y = y; g.rotation.z = tilt; all.add(g); return g; }, box = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d), rod = (r: number, h: number, m = 16, top = r): THREE.BufferGeometry => new THREE.CylinderGeometry(top, r, h, m);
    /** Little lights that chatter, one of each color in every row. */
    const lights = (g: THREE.Group, x: number, y: number, z: number, side: boolean): void => this.leds.forEach((m, i) => { this.add(new THREE.SphereGeometry(0.055, 8, 6), m, side ? x : x + i * 0.17, y, side ? z - i * 0.17 : z, g).castShadow = false; });
    /** Both sides that the camera can see get the same treatment: turned by a quarter, `at` runs along the right side. */
    const sides = (draw: (put: (g: THREE.BufferGeometry, m: THREE.Material, along: number, y: number, out: number) => THREE.Mesh) => void, g: THREE.Group, w: number, d: number): void => { draw((q, m, a, y, o) => this.add(q, m, a, y, d / 2 + o, g)); draw((q, m, a, y, o) => this.add(q.rotateY(Math.PI / 2), m, w / 2 + o, y, -a, g)); };
    { const g = storey(0, 0); for (const x of [-0.55, 0.55]) for (const z of [-0.45, 0.45]) this.add(rod(0.07, 0.16, 8), this.iron, x, 0.08, z, g);
      this.add(box(1.4, 1.02, 1.2), red, 0, 0.66, 0, g); this.add(box(1.5, 0.1, 1.3), this.steel, 0, 1.2, 0, g); this.add(box(1.44, 0.1, 1.24), cream, 0, 0.18, 0, g);
      sides((put) => { put(box(0.98, 0.52, 0.06), cream, 0, 0.56, 0.01); put(box(0.82, 0.36, 0.06), hot, 0, 0.56, 0.03).castShadow = false; put(box(0.72, 0.06, 0.08), this.steel, 0, 0.88, 0.07); for (const a of [-0.2, 0, 0.2]) put(new THREE.CapsuleGeometry(0.05, 0.18, 4, 8).rotateZ(Math.PI / 2), this.iron, a, 0.46, 0.07); }, g, 1.4, 1.2);
      lights(g, -0.5, 1.03, 0.62, false); lights(g, 0.72, 1.03, 0.4, true);
      if (n === 1) { this.add(rod(0.3, 0.3, 18), copper, -0.3, 1.4, 0.05, g); this.add(rod(0.32, 0.05, 18), this.steel, -0.3, 1.57, 0.05, g); this.add(rod(0.26, 0.09, 18), this.iron, 0.4, 1.3, 0.1, g); } }
    if (n > 1) { const g = storey(1.25, 0.035); this.add(box(1.28, 1.1, 1.08), teal, 0, 0.55, 0, g); this.add(box(1.36, 0.1, 1.16), cream, 0, 1.12, 0, g);
      sides((put) => { put(box(0.94, 0.82, 0.05), cream, 0, 0.56, 0.01); put(box(0.8, 0.68, 0.05), cold, 0, 0.56, 0.02).castShadow = false; put(box(0.8, 0.05, 0.06), cream, 0, 0.56, 0.05); for (const y of [0.24, 0.6]) [red, sun, teal, red].forEach((m, i) => put(rod(0.075, 0.22, 8, 0.05), m, -0.29 + i * 0.195, y + 0.11, 0.07).castShadow = false); }, g, 1.28, 1.08); }
    if (n > 2) { const g = storey(2.42, -0.05); this.add(rod(0.56, 0.86, 22), copper, 0, 0.5, 0, g); this.add(new THREE.SphereGeometry(0.56, 22, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 1), copper, 0, 0.93, 0, g); for (const y of [0.12, 0.86]) this.add(rod(0.6, 0.09, 22), cream, 0, y, 0, g);
      for (const a of [0, Math.PI / 2]) { this.add(rod(0.24, 0.08, 18).rotateX(Math.PI / 2).translate(0, 0, 0.56).rotateY(a), cream, 0, 0.5, 0, g); this.add(rod(0.175, 0.1, 18).rotateX(Math.PI / 2).translate(0, 0, 0.57).rotateY(a), hot, 0, 0.5, 0, g).castShadow = false; } this.add(rod(0.07, 0.7, 8), this.steel, -0.62, 0.62, 0.2, g); this.add(new THREE.SphereGeometry(0.13, 10, 8), red, -0.62, 1, 0.2, g); }
    if (n > 3) { const g = storey(3.6, 0.03); this.add(rod(0.62, 0.5, 4, 0.34).rotateY(Math.PI / 4), this.steel, 0, 0.22, 0, g); this.add(rod(0.2, 0.7, 14), red, -0.1, 0.75, -0.1, g); this.add(rod(0.29, 0.12, 14), cream, -0.1, 1.12, -0.1, g);
      this.add(new THREE.CapsuleGeometry(0.2, 0.75, 6, 12).rotateZ(Math.PI / 2 - 0.35), std({ color: 0xf0b45a, roughness: 0.6 }), 0.42, 0.98, 0.42, g); this.add(new THREE.CapsuleGeometry(0.15, 1.1, 6, 12).rotateZ(Math.PI / 2 - 0.35), std({ color: 0xc8402a, roughness: 0.3 }), 0.42, 1.09, 0.46, g); this.add(rod(0.06, 0.5, 8), this.steel, 0.42, 0.6, 0.38, g); }
    // The gas line that joins it to the shop, painted so nobody trips over it.
    const from = all.position, len = Math.hypot(from.x, from.z), pipe = this.add(rod(0.045, len, 8).rotateX(Math.PI / 2), sun, from.x / 2, 0.05, from.z / 2); pipe.rotation.y = Math.atan2(from.x, from.z);
  }
  /** The kitchen hums, and its lights chatter. */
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
    const body = std({ color: hue, roughness: 0.45, metalness: 0.1 }), dark = std({ color: 0x5a3420, roughness: 0.9 }), warm = std({ color: 0xc98a50, emissive: 0xff9a48, emissiveIntensity: 0.3, roughness: 0.9 }); warm.userData = { power: 0.55 }; this.glowing.push(warm);
    this.add(new THREE.BoxGeometry(w, 1, d), body, 0, y0 + 0.5, 0); this.add(new THREE.BoxGeometry(w, h - 2.05, d), body, 0, y0 + 2.05 + (h - 2.05) / 2, 0);
    for (const s of [-1, 1]) this.add(new THREE.BoxGeometry(0.16, 1.1, d), body, s * (w / 2 - 0.08), y0 + 1.52, 0);
    this.add(new THREE.BoxGeometry(w - 0.3, 1.1, 0.06), warm, 0, y0 + 1.52, -d / 2 + 0.05); for (const y of [1.36, 1.74]) { this.add(new THREE.BoxGeometry(w - 0.3, 0.05, 0.3), dark, 0, y0 + y, -d / 2 + 0.22); [0xffc22e, 0xe8452f, 0x1f9e96, 0xfff3dc].forEach((c, k) => { const jar = std({ color: c, roughness: 0.4 }); for (let i = k; i < w * 3.4; i += 4) this.add(new THREE.CylinderGeometry(0.075, 0.085, 0.2 + (i % 3) * 0.04, 10), jar, -w / 2 + 0.3 + i * 0.27, y0 + y + 0.13, -d / 2 + 0.24); }); }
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
    const chrome = this.steel, body = std({ color: hue, roughness: 0.35, metalness: 0.3 }), lit = std({ color: 0xffb45e, emissive: 0xffa858, emissiveIntensity: 0.4 }), cream = std({ color: 0xfff3dc, roughness: 0.5 }), glass = std({ color: 0xb8643a, roughness: 0.5 }); lit.userData = { power: 0.8 }; this.glowing.push(lit);
    this.add(new THREE.BoxGeometry(10, 1.1, 4), body, 0, 0.65, 0); for (const y of [0.4, 0.7, 1]) this.add(new THREE.BoxGeometry(10.06, 0.07, 4.06), chrome, 0, y, 0);
    this.add(new THREE.BoxGeometry(9.8, 1.4, 3.8), lit, 0, 1.9, 0); for (let i = 0; i < 9; i++) this.add(new THREE.BoxGeometry(0.12, 1.4, 4), chrome, -4.94 + i * 1.235, 1.9, 0);
    this.add(new THREE.CylinderGeometry(2.05, 2.05, 10.1, 32, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.36, 1), chrome, 0, 2.6, 0); this.add(new THREE.BoxGeometry(1.1, 2.2, 0.3), this.iron, 1.8, 1.2, 1.95);
    this.add(new THREE.CapsuleGeometry(0.72, 4.3, 6, 22).rotateZ(Math.PI / 2).scale(1, 1, 0.16), body, -0.4, 4.05, 0.42); this.add(new THREE.CapsuleGeometry(0.8, 4.3, 6, 22).rotateZ(Math.PI / 2).scale(1, 1, 0.1), cream, -0.4, 4.05, 0.38); for (const x of [-2.4, 1.6]) this.add(new THREE.CylinderGeometry(0.07, 0.07, 1, 8), chrome, x, 3.3, 0.35); this.sign("Morty's", 4.6, 1.3, '#fff3dc', null, -0.4, 4.05, 0.56, 1.8); 
    // Red stools and tables behind the glass, a striped awning over the door, and a hot dog where other diners have a clock.
    for (let i = 0; i < 6; i++) { const x = -3.7 + i * 1.235; if (i === 4) continue; this.add(new THREE.BoxGeometry(1, 0.34, 0.06), glass, x, 2.36, 1.93); this.add(new THREE.ConeGeometry(0.24, 0.24, 12), this.bulb, x, 2.12, 1.98).castShadow = false; this.add(new THREE.BoxGeometry(0.8, 0.12, 0.1), cream, x, 1.62, 1.92); this.add(new THREE.CapsuleGeometry(0.14, 0.3, 4, 10), body, x - 0.24, 1.5, 1.88); this.add(new THREE.CapsuleGeometry(0.14, 0.3, 4, 10), body, x + 0.24, 1.5, 1.88); }
    this.awning(2.3, 2.62, 2.45, paint); this.add(new THREE.BoxGeometry(0.86, 1.5, 0.06), lit, 1.8, 1.32, 2.1);
  }
  private dress(shop: Shop): void {
    const { tall, wide, front } = FORM[shop.site];
    if (shop.looks >= 1) {
      const pole = std({ color: 0xfff3dc, roughness: 0.6 });
      for (const s of [-1, 1]) this.add(new THREE.CylinderGeometry(0.045, 0.055, 3.2, 8), pole, s * wide, 1.6, front);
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
    this.sign('For Lease', 1.9, 0.62, '#2a120c', '#e6dabf', 0, 1.95, 0.04); this.sign(SITES[site].city === 'costa' ? 'Worthington Holdings' : 'Pike Homes', 1.9, 0.36, '#8e2a1e', '#e6dabf', 0, 1.42, 0.04, 1, '700 "Nunito Variable"');
    for (const x of [-1.5, 1.5]) { this.add(new THREE.ConeGeometry(0.16, 0.5, 16), std({ color: 0xc4501c, roughness: 0.8 }), x, 0.26, 0.5); this.add(new THREE.BoxGeometry(0.36, 0.03, 0.36), std({ color: 0xc4501c, roughness: 0.8 }), x, 0.02, 0.5); }
  }
}
