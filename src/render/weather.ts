import * as THREE from 'three';
import type { Mood } from '../sim/types';

const FLAKES = 340, SPREAD = 62, HIGH = 46, LOOP = 15;
const UP = new THREE.Vector3(0, 1, 0);
const plain = (color: number, roughness = 0.4, metalness = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const put = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; };

/** What the economy looks like from the pavement: gold in the air in a boom, sirens and ringing phones in a crash. */
export class MarketWeather {
  readonly root = new THREE.Group();
  /** How strongly each one is felt right now, from 0 to 1. */
  boom = 0; crash = 0;
  private mood: Mood = 'calm';
  private readonly gold: THREE.InstancedMesh;
  private readonly flakes = Array.from({ length: FLAKES }, (_, i) => ({ x: ((i * 0.618) % 1 - 0.5) * 2 * SPREAD, z: ((i * 0.414) % 1 - 0.5) * 2 * SPREAD, y: (i * 0.273 % 1) * HIGH, fall: 3 + (i % 7) * 0.5, spin: 2 + (i % 5) }));
  private readonly booths: THREE.Group[] = [];
  private readonly patrol: THREE.Group[] = [];
  private readonly red = new THREE.MeshBasicMaterial(); private readonly blue = new THREE.MeshBasicMaterial();

  constructor() {
    this.gold = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.85, 1.25), new THREE.MeshStandardMaterial({ color: 0xffd23a, emissive: 0xffb820, emissiveIntensity: 0.8, roughness: 0.3, metalness: 0.3, side: THREE.DoubleSide }), FLAKES);
    this.gold.frustumCulled = false; this.root.add(this.gold);
    for (const [x, z, turn] of [[9.2, -1.6, Math.PI / 2], [0.2, 9.2, 0]] as const) this.booths.push(this.booth(x, z, turn));
    for (let i = 0; i < 2; i++) this.patrol.push(this.police());
  }
  set(mood: Mood): void { this.mood = mood; }
  /** No easing in: this is how the city already was. */
  settle(): void { this.boom = this.mood === 'boom' ? 1 : 0; this.crash = this.mood === 'crash' ? 1 : 0; }

  private booth(x: number, z: number, turn: number): THREE.Group {
    const g = new THREE.Group(), red = plain(0xe0321f, 0.35), glass = new THREE.MeshStandardMaterial({ color: 0xbfe6ff, emissive: 0xffd890, emissiveIntensity: 0.9, roughness: 0.1 });
    put(g, new THREE.BoxGeometry(1.5, 0.2, 1.5), red, 0, 0.1, 0); put(g, new THREE.BoxGeometry(1.5, 0.5, 1.5), red, 0, 3.2, 0); put(g, new THREE.BoxGeometry(1.2, 2.8, 1.2), glass, 0, 1.6, 0);
    for (const a of [-0.65, 0.65]) for (const b of [-0.65, 0.65]) put(g, new THREE.BoxGeometry(0.2, 3, 0.2), red, a, 1.6, b);
    put(g, new THREE.BoxGeometry(0.5, 0.7, 0.2), plain(0x232946), 0, 1.7, 0.62);
    g.position.set(x, 0.2, z); g.rotation.y = turn; g.visible = false; this.root.add(g); return g;
  }
  private police(): THREE.Group {
    const g = new THREE.Group(), white = plain(0xf4f6fb, 0.3, 0.1), ink = plain(0x232946, 0.35), rubber = plain(0x1b1c22, 0.9);
    put(g, new THREE.BoxGeometry(1.95, 0.6, 3.9), white, 0, 0.8, 0); put(g, new THREE.BoxGeometry(1.97, 0.3, 1.9), ink, 0, 0.8, 0); put(g, new THREE.BoxGeometry(1.7, 0.62, 2), ink, 0, 1.38, -0.15);
    for (const x of [-0.9, 0.9]) for (const z of [-1.2, 1.2]) put(g, new THREE.CylinderGeometry(0.44, 0.44, 0.3, 16).rotateZ(Math.PI / 2), rubber, x, 0.44, z);
    put(g, new THREE.BoxGeometry(0.7, 0.3, 0.4), this.red, -0.42, 1.86, -0.1).castShadow = false; put(g, new THREE.BoxGeometry(0.7, 0.3, 0.4), this.blue, 0.42, 1.86, -0.1).castShadow = false;
    g.scale.setScalar(1.2); g.visible = false; this.root.add(g); return g;
  }

  /** Which way a pair of siren lights leans, from -1 (red) to 1 (blue). Slow enough to be safe to look at. */
  siren(t: number): number { return Math.sin(t * 8); }
  /** How lit a window is while the power struggles. Each group dips on its own, about once a second at most. */
  power(t: number, i: number): number { return 1 - this.crash * 0.8 * Math.max(0, Math.sin(t * 4.3 + i * 2.1) * Math.sin(t * 1.7 + i)) ** 0.5; }

  tick(dt: number, t: number, calm: boolean): void {
    const ease = 1 - Math.exp(-dt * 1.4);
    this.boom += ((this.mood === 'boom' ? 1 : 0) - this.boom) * ease; this.crash += ((this.mood === 'crash' ? 1 : 0) - this.crash) * ease;
    this.gold.visible = this.boom > 0.02;
    if (this.gold.visible) {
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), at = new THREE.Vector3(), size = new THREE.Vector3().setScalar(this.boom), turn = new THREE.Euler();
      this.flakes.forEach((f, i) => { f.y -= f.fall * dt * (calm ? 0.4 : 1); if (f.y < 0) f.y += HIGH; m.compose(at.set(f.x + Math.sin(t * 0.8 + i) * 1.4, f.y, f.z + Math.cos(t * 0.6 + i) * 1.4), q.setFromEuler(turn.set(t * f.spin * (calm ? 0.3 : 1), i, t * f.spin * 0.6)), size); this.gold.setMatrixAt(i, m); });
      this.gold.instanceMatrix.needsUpdate = true;
    }
    const on = this.crash > 0.05;
    for (const g of [...this.booths, ...this.patrol]) g.visible = on;
    if (!on) return;
    const lean = this.siren(t); this.red.color.setHex(0xff1a10).multiplyScalar(0.5 + Math.max(0, -lean) * 4); this.blue.color.setHex(0x1a5aff).multiplyScalar(0.5 + Math.max(0, lean) * 4);
    this.booths.forEach((g, i) => { const ring = calm ? 0 : Math.max(0, Math.sin(t * 2.6 + i * 1.9)); g.rotation.z = Math.sin(t * 46) * 0.07 * ring; g.position.y = 0.2 + Math.abs(Math.sin(t * 23)) * 0.22 * ring; g.scale.setScalar(this.crash * (1.15 + ring * 0.06)); });
    this.patrol.forEach((g, i) => {
      const s = (t * 15 + i * LOOP * 4) % (LOOP * 8), side = Math.floor(s / (LOOP * 2)), k = s - side * LOOP * 2 - LOOP;
      const [x, z, face] = [[k, LOOP, Math.PI / 2], [LOOP, -k, Math.PI], [-k, -LOOP, -Math.PI / 2], [-LOOP, k, 0]][side]! as [number, number, number];
      g.position.set(x, 0.1, z); g.quaternion.slerp(new THREE.Quaternion().setFromAxisAngle(UP, face), 1 - Math.exp(-dt * 9));
    });
  }
}
