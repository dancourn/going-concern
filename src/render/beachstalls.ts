import * as THREE from 'three';
import type { Shop, SiteId } from '../sim/types';
import { PlayerStall, stripes } from './stalls';

const box = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d);
const rod = (r: number, h: number, n = 14, top = r): THREE.BufferGeometry => new THREE.CylinderGeometry(top, r, h, n);
const ball = (r: number, n = 18): THREE.BufferGeometry => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));
const CREAM = 0xfff3dc, WHITE = 0xfffaf0, PINK = 0xff9fb4, TEAL = 0x1f9e9a, GOLD = 0xe8a92e, SUN = 0xffc531, BUN = 0xe0a04c, MEAT = 0xc4402a, INK = 0x15161c, BAMBOO = 0xd8a850, NAVY = 0x20305c;

/** The five shops in Costa Plenty. Each front faces +z, with its counter one metre up. */
export class BeachStall extends PlayerStall {
  /** One material for each colour, so everything in it is drawn as one piece. */
  private tones?: Map<string, THREE.MeshStandardMaterial>;
  private tone(color: number, roughness = 0.6, metalness = 0): THREE.MeshStandardMaterial {
    const key = `${color} ${roughness}`, all = (this.tones ??= new Map()), old = all.get(key); if (old) return old;
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness }); all.set(key, m); return m;
  }
  /** Bulbs along a line that sags between two points. */
  private string(ax: number, ay: number, az: number, bx: number, by: number, bz: number, n: number, sag = 0.35): void {
    for (let i = 0; i <= n; i++) { const k = i / n; this.add(ball(0.055, 8), this.bulb, ax + (bx - ax) * k, ay + (by - ay) * k - Math.sin(k * Math.PI) * sag, az + (bz - az) * k).castShadow = false; }
  }
  /** The lit inside of a stand, behind the counter. */
  private inside(w: number, h: number, y: number, z: number): void {
    const warm = new THREE.MeshStandardMaterial({ color: 0x5a3820, emissive: 0xffa858, emissiveIntensity: 0.4, roughness: 0.9 }); warm.userData = { power: 0.9 }; this.glowing.push(warm);
    this.add(box(w, h, 0.06), warm, 0, y, z).castShadow = false; this.add(box(w * 0.94, 0.05, 0.26), this.tone(INK), 0, y + h * 0.12, z + 0.16);
    for (let i = 0; i < 7; i++) this.add(rod(0.055, 0.2 + (i % 3) * 0.05, 10), this.tone([SUN, MEAT, TEAL, CREAM][i % 4]!), -w * 0.4 + i * w * 0.13, y + h * 0.12 + 0.13, z + 0.16);
  }
  private lifebuoy(x: number, y: number, z: number, r: number): void { for (let i = 0; i < 8; i++) { const a = this.add(new THREE.TorusGeometry(r, r * 0.28, 8, 5, Math.PI / 4), this.tone(i % 2 ? 0xe8402c : WHITE), x, y, z); a.rotation.z = (i * Math.PI) / 4; } }

  protected override body(shop: Shop, hue: number, paint: string): void {
    const build: Partial<Record<SiteId, () => void>> = { boardwalk: () => this.promenade(hue, paint), sands: () => this.shack(hue, paint), port: () => this.container(hue), hotel: () => this.pavilion(), pier: () => this.shopSix(hue, paint) };
    build[shop.site]!();
  }

  /** A striped promenade stand with the most relaxed hot dog in the world lying on its roof. */
  private promenade(hue: number, paint: string): void {
    const band = new THREE.MeshStandardMaterial({ map: stripes(paint, '#fff3dc', 12), roughness: 0.7 }), cream = this.tone(CREAM);
    this.add(box(3, 1, 1.6), band, 0, 0.5, 0); this.add(box(3.14, 0.1, 1.9), cream, 0, 1.04, 0.08); this.add(box(3.1, 0.12, 1.7), this.tone(TEAL), 0, 0.06, 0);
    for (const x of [-1.42, 1.42]) for (const z of [-0.72, 0.72]) this.add(rod(0.07, 1.5), cream, x, 1.8, z);
    this.inside(2.8, 1.1, 1.62, -0.72); this.sausages(-0.9, 1.13, 0.6, 8);
    this.add(box(3.3, 0.36, 1.9), this.tone(hue), 0, 2.68, 0); this.add(box(3.4, 0.08, 2), cream, 0, 2.88, 0); this.awning(3.2, 2.36, 1.36, paint);
    this.sign('SUNNY SIDE DOGS', 2.7, 0.34, '#fff3dc', paint, 0, 2.68, 0.956, 1.5);
    // He never takes the glasses off.
    const bun = this.tone(BUN), meat = this.tone(MEAT, 0.35), y = 3.42;
    for (const z of [-0.26, 0.3]) this.add(new THREE.CapsuleGeometry(0.36, 1.5, 8, 18).rotateZ(Math.PI / 2), bun, 0.42, y - 0.1, z); this.add(new THREE.CapsuleGeometry(0.33, 2.7, 8, 18).rotateZ(Math.PI / 2), meat, 0, y + 0.2, 0.02);
    const wave = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => new THREE.Vector3(-0.3 + i * 0.14, y + 0.52, 0.02 + (i % 2 ? 0.13 : -0.13)))); this.add(new THREE.TubeGeometry(wave, 40, 0.055, 6), this.tone(SUN, 0.35), 0, 0, 0);
    for (const x of [-1.42, -0.98]) { this.add(rod(0.2, 0.08, 20).rotateX(Math.PI / 2), this.tone(INK, 0.12), x, y + 0.26, 0.4); this.add(rod(0.05, 0.02, 10).rotateX(Math.PI / 2), this.tone(WHITE), x - 0.07, y + 0.33, 0.45); } this.add(box(0.5, 0.07, 0.08), this.tone(INK, 0.12), -1.2, y + 0.38, 0.4); this.add(new THREE.TorusGeometry(0.16, 0.04, 8, 14, Math.PI).rotateZ(Math.PI), this.tone(WHITE), -1.2, y + 0.06, 0.36);
    for (const s of [-1, 1]) { this.add(rod(0.05, 3.9), cream, s * 1.95, 1.95, 1.1); this.add(ball(0.12), this.tone(SUN), s * 1.95, 3.94, 1.1); this.string(s * 1.95, 3.8, 1.1, 0, 3, 1.15, 7); }
  }

  /** Bamboo, palm leaves, and a surfboard that has seen things. */
  private shack(hue: number, paint: string): void {
    const cane = this.tone(BAMBOO), dark = this.tone(0xa87a34), leaf = this.tone(0xc8a048, 0.95), under = this.tone(0x9a7430, 0.95);
    this.add(box(3.7, 0.16, 2.6), this.tone(0xc89058, 0.85), 0, 0.3, 0.1); for (const x of [-1.7, 0, 1.7]) for (const z of [-1, 1.2]) this.add(rod(0.09, 0.4), dark, x, 0.12, z);
    for (let i = 0; i < 19; i++) this.add(rod(0.08, 0.86, 10), i % 5 === 2 ? dark : cane, -1.44 + i * 0.16, 0.8, 0.68); for (const s of [-1, 1]) for (let i = 0; i < 8; i++) this.add(rod(0.08, 0.86, 10), cane, s * 1.46, 0.8, -0.6 + i * 0.17);
    this.add(box(3.2, 0.09, 0.62), this.tone(0x8a5a30), 0, 1.27, 0.74); this.inside(2.8, 1.1, 1.85, -0.62); this.sausages(-0.95, 1.36, 0.74, 7);
    for (const x of [-1.46, 1.46]) for (const z of [-0.62, 0.68]) this.add(rod(0.085, 2.2, 10), cane, x, 1.45, z);
    // Four skirts of palm leaf, each smaller than the one below.
    for (let k = 0; k < 4; k++) { const roof = this.add(new THREE.CylinderGeometry(2.0 - k * 0.52, 2.5 - k * 0.52, 0.5, 28), k % 2 ? under : leaf, 0, 2.66 + k * 0.36, 0.02); roof.scale.z = 0.72; for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, r = 2.5 - k * 0.52, tip = this.add(new THREE.ConeGeometry(0.2, 0.42, 4), k % 2 ? under : leaf, Math.cos(a) * r, 2.36 + k * 0.36, 0.02 + Math.sin(a) * r * 0.72); tip.rotation.x = Math.PI; } }
    this.add(ball(0.2), dark, 0, 4.12, 0.02);
    // The sign is a surfboard. The bite in it is not explained.
    const board = this.add(ball(0.5, 26), this.tone(hue, 0.35), 0, 3.02, 1.62); board.scale.set(3.3, 0.62, 0.16); this.sign('THE SANDS', 2.3, 0.4, '#fff3dc', null, 0, 3.02, 1.72, 1.8);
    for (const [x, c, r] of [[1.95, TEAL, -0.16], [2.32, SUN, -0.24]] as const) { const o = this.add(ball(0.5, 20), this.tone(c, 0.35), x, 1.35, 0.5); o.scale.set(0.5, 2.5, 0.12); o.rotation.z = r; }
    for (const s of [-1, 1]) { this.add(rod(0.05, 2.1, 8), dark, s * 2.1, 1.1, 1.35); this.add(rod(0.09, 0.26, 10, 0.14), this.tone(0x5a3a20), s * 2.1, 2.2, 1.35); this.add(new THREE.ConeGeometry(0.11, 0.34, 10), this.bulb, s * 2.1, 2.5, 1.35).castShadow = false; } void paint;
  }

  /** A shipping container that was lost for a year, and came back with a funnel. */
  private container(hue: number): void {
    const red = this.tone(hue, 0.5), trim = this.tone(0x8e2318), white = this.tone(WHITE), navy = this.tone(NAVY);
    this.add(box(4.4, 1, 1.9), red, 0, 0.55, 0); this.add(box(4.4, 0.62, 1.9), red, 0, 2.5, 0); for (const s of [-1, 1]) this.add(box(0.9, 1.2, 1.9), red, s * 1.75, 1.6, 0);
    for (let i = 0; i < 15; i++) if (Math.abs(i - 7) > 4) this.add(box(0.13, 2.1, 0.08), trim, -2.1 + i * 0.3, 1.6, 0.96); for (let i = 0; i < 9; i++) this.add(box(0.13, 0.9, 0.08), trim, -1.2 + i * 0.3, 0.56, 0.96); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) this.add(box(0.08, 2.4, 0.13), trim, s * 2.21, 1.6, -0.8 + i * 0.32);
    for (const x of [-2.18, 2.18]) for (const z of [-0.93, 0.93]) this.add(box(0.16, 2.86, 0.16), navy, x, 1.48, z); for (const y of [0.1, 2.84]) this.add(box(4.52, 0.14, 2.02), navy, 0, y, 0);
    this.inside(2.5, 1.1, 1.62, -0.5); this.add(box(2.7, 0.09, 0.5), white, 0, 1.1, 1.05); this.sausages(-0.7, 1.19, 1.08, 7); this.awning(2.7, 2.36, 1.42, '#20305c');
    for (const s of [-1, 1]) { this.add(new THREE.TorusGeometry(0.24, 0.06, 10, 22), this.tone(GOLD, 0.3, 0.6), s * 1.76, 1.72, 1.02); this.add(rod(0.22, 0.04, 20).rotateX(Math.PI / 2), this.bulb, s * 1.76, 1.72, 0.99).castShadow = false; }
    // The funnel. Nobody has asked what it burns.
    this.add(rod(0.46, 1.5, 24), red, -1.1, 3.66, -0.2); this.add(rod(0.475, 0.36, 24), white, -1.1, 3.8, -0.2); this.add(rod(0.49, 0.26, 24), this.tone(INK), -1.1, 4.42, -0.2);
    this.add(box(2.2, 0.62, 0.1), navy, 0.75, 3.3, 0.7); this.sign('DOCK DOGS', 2.05, 0.5, '#fff3dc', '#20305c', 0.75, 3.3, 0.76, 1.7); for (const x of [0, 1.5]) this.add(rod(0.05, 0.5), this.steel, x, 3.05, 0.62);
    // Signal flags. They spell "lunch".
    this.add(rod(0.05, 2.6), white, 2.0, 4.1, -0.6); const flags = [SUN, hue, TEAL, WHITE, NAVY, SUN, hue]; flags.forEach((c, i) => { const k = (i + 0.6) / flags.length, f = this.add(new THREE.ConeGeometry(0.15, 0.32, 3), this.tone(c), 2.0 - k * 2.9, 5.3 - k * 0.8 - Math.sin(k * Math.PI) * 0.22, -0.6 + k * 0.4); f.rotation.x = Math.PI; f.scale.z = 0.2; });
    this.lifebuoy(-1.76, 0.62, 1.04, 0.27);
  }

  /** The Grand Hotel wouldn't have a stand on its terrace. It has a pavilion. */
  private pavilion(): void {
    const white = this.tone(WHITE, 0.4), pink = this.tone(PINK, 0.5), gold = this.tone(GOLD, 0.25, 0.75), silver = this.tone(0xdfe4ea, 0.12, 0.85);
    for (const [r, y] of [[2.35, 0.08], [2.12, 0.22]] as const) this.add(rod(r, 0.15, 40), white, 0, y, 0);
    const skirt = new THREE.MeshStandardMaterial({ map: stripes('#ff9fb4', '#fffaf0', 24), roughness: 0.6 }); this.add(rod(1.72, 0.8, 40), skirt, 0, 0.7, 0); this.add(new THREE.TorusGeometry(1.74, 0.05, 8, 40).rotateX(Math.PI / 2), gold, 0, 0.36, 0); this.add(rod(1.9, 0.1, 40), white, 0, 1.14, 0); this.add(new THREE.TorusGeometry(1.9, 0.045, 8, 40).rotateX(Math.PI / 2), gold, 0, 1.14, 0);
    this.inside(1.9, 1.1, 1.75, -0.85); this.sausages(0.45, 1.24, 1.45, 5);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8, x = Math.cos(a) * 1.72, z = Math.sin(a) * 1.72; this.add(rod(0.075, 1.5, 14), white, x, 1.9, z); this.add(rod(0.13, 0.12, 14, 0.09), gold, x, 2.6, z); }
    this.add(rod(2.1, 0.22, 40), white, 0, 2.76, 0); this.add(new THREE.TorusGeometry(2.1, 0.06, 8, 40).rotateX(Math.PI / 2), gold, 0, 2.76, 0);
    const dome = this.add(new THREE.SphereGeometry(1.95, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2), pink, 0, 2.86, 0); dome.scale.y = 0.78; for (let i = 0; i < 12; i++) { const rib = this.add(new THREE.TorusGeometry(1.95, 0.04, 6, 14, Math.PI / 2), gold, 0, 2.86, 0); rib.rotation.y = (i / 12) * Math.PI * 2; rib.scale.y = 0.78; }
    this.add(rod(0.16, 0.36, 16, 0.08), gold, 0, 4.52, 0); this.add(ball(0.17), gold, 0, 4.82, 0);
    // Room service. The hot dog arrives under silver, and nobody mentions that it is a hot dog.
    this.add(rod(0.62, 0.05, 30), silver, -0.45, 1.22, 1.35); this.add(new THREE.SphereGeometry(0.5, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2), silver, -0.45, 1.25, 1.35); this.add(ball(0.09, 12), gold, -0.45, 1.8, 1.35);
    const plate = this.add(box(2.5, 0.42, 0.08), gold, 0, 3.2, 1.86); plate.rotation.x = -0.12; const s = this.sign('THE GRAND DOG', 2.36, 0.32, '#8a2c44', '#fff3dc', 0, 3.2, 1.92, 1.4); s.rotation.x = -0.12;
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; this.add(ball(0.06, 8), this.bulb, Math.cos(a) * 2.12, 2.62, Math.sin(a) * 2.12).castShadow = false; }
    for (const x of [-2.05, 2.05]) { this.add(rod(0.24, 0.44, 18, 0.32), white, x, 0.44, 1.35); for (const [dx, dy, dz] of [[0, 0.86, 0], [-0.17, 0.74, 0.1], [0.17, 0.74, 0.06], [0, 0.74, -0.16]] as const) this.add(ball(0.22, 12), this.tone(0x4f9a3f), x + dx, dy, 1.35 + dz); for (const [dx, dy] of [[-0.12, 0.98], [0.14, 0.92], [0.02, 0.8]] as const) this.add(ball(0.07, 8), pink, x + dx, dy, 1.55); }
  }

  /** The one Morty never opened: a round pavilion at the end of the pier, under a six you can see from the sea. */
  private shopSix(hue: number, paint: string): void {
    const white = this.tone(WHITE, 0.45), red = this.tone(hue, 0.45), gold = this.tone(GOLD, 0.25, 0.75), navy = this.tone(NAVY, 0.45), teal = this.tone(TEAL, 0.5);
    for (const [r, y, m] of [[2.75, 0.08, white], [2.5, 0.22, teal], [2.26, 0.36, white]] as const) this.add(rod(r, 0.15, 12), m, 0, y, 0);
    const skirt = new THREE.MeshStandardMaterial({ map: stripes(paint, '#fff3dc', 24), roughness: 0.6 }); this.add(rod(1.86, 0.78, 40), skirt, 0, 0.82, 0); this.add(rod(2.05, 0.11, 40), white, 0, 1.26, 0); this.add(new THREE.TorusGeometry(2.05, 0.055, 8, 40).rotateX(Math.PI / 2), gold, 0, 1.26, 0);
    this.inside(2.2, 1.15, 1.9, -0.9); this.sausages(-1.1, 1.36, 1.5, 10);
    for (let i = 0; i < 10; i++) { const a = ((i + 0.5) / 10) * Math.PI * 2, x = Math.cos(a) * 1.92, z = Math.sin(a) * 1.92; this.add(rod(0.085, 1.75, 14), white, x, 2.15, z); this.add(ball(0.13, 12), gold, x, 3.0, z); }
    // A tent of a roof, with a scalloped edge and a bulb on every scallop.
    const cloth = new THREE.MeshStandardMaterial({ map: stripes(paint, '#fff3dc', 20), roughness: 0.75, side: THREE.DoubleSide });
    this.add(new THREE.LatheGeometry([[2.62, 0], [2.6, 0.12], [1.9, 0.62], [1.15, 1.0], [0.62, 1.28]].map(([u, v]) => new THREE.Vector2(u!, v!)), 40), cloth, 0, 3.06, 0);
    for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, x = Math.cos(a) * 2.58, z = Math.sin(a) * 2.58; const flap = this.add(new THREE.CircleGeometry(0.4, 12, Math.PI, Math.PI), i % 2 ? white : red, x, 3.08, z); flap.rotation.y = Math.PI / 2 - a; this.add(ball(0.07, 8), this.bulb, x * 1.02, 2.68, z * 1.02).castShadow = false; }
    this.add(rod(0.7, 0.42, 24), white, 0, 4.5, 0); this.add(new THREE.TorusGeometry(0.72, 0.05, 8, 30).rotateX(Math.PI / 2), gold, 0, 4.34, 0);
    // The six: a round face on both sides, a ring of neon, and more bulbs than the wiring allows.
    this.add(rod(1.16, 0.26, 40).rotateX(Math.PI / 2), navy, 0, 5.86, 0); this.add(new THREE.TorusGeometry(1.18, 0.09, 10, 44), gold, 0, 5.86, 0);
    const neon = new THREE.MeshStandardMaterial({ color: 0xff7a5a, emissive: 0xff4a30, emissiveIntensity: 1 }); neon.userData = { power: 3.4 }; this.glowing.push(neon);
    const curve = new THREE.CatmullRomCurve3([[0.36, 0.66], [0.02, 0.6], [-0.32, 0.16], [-0.38, -0.3], [0, -0.62], [0.38, -0.34], [0.32, 0.04], [0, 0.16], [-0.34, -0.1]].map(([x, y]) => new THREE.Vector3(x!, y!, 0)));
    for (const s of [-1, 1]) { this.add(new THREE.TorusGeometry(0.98, 0.045, 8, 44), neon, 0, 5.86, s * 0.17).castShadow = false; const six = this.add(new THREE.TubeGeometry(curve, 48, 0.12, 10), this.bulb, 0, 5.86, s * 0.2); six.castShadow = false; if (s < 0) six.rotation.y = Math.PI; }
    // His name was here first. Nobody painted over it.
    const old = this.sign("MORTY'S", 2.2, 0.44, '#c9a070', '#7d6248', 0, 3.0, 2.72, 0.7); old.rotation.x = -0.08; this.add(box(2.34, 0.56, 0.08), this.tone(0x6a5240, 0.9), 0, 3.0, 2.67).rotation.x = -0.08;
    for (const s of [-1, 1]) { this.add(rod(0.06, 3.5), white, s * 2.75, 1.85, 1.5); this.add(ball(0.17), this.bulb, s * 2.75, 3.7, 1.5).castShadow = false; this.string(s * 2.75, 3.55, 1.5, s * 0.5, 4.5, 0.6, 8, 0.4); }
  }
}
