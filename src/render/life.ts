import * as THREE from 'three';
import { KINDS, carShapes, personShape } from './bodies';
import { PITCH } from './city';
import { glow, seeded, texture } from './textures';

const std = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial(o);

/** Says whether a spot in the city has been built yet. */
export type Built = (x: number, z: number) => boolean;

/** A soft round shadow under each thing that moves. Real shadows are only redrawn when the sun moves. */
function feet(count: number, w: number, d: number): THREE.InstancedMesh {
  const o = new THREE.InstancedMesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: texture(glow(), true), color: 0x0a0f2a, transparent: true, opacity: 0.55, depthWrite: false }), count);
  o.frustumCulled = false; return o;
}

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
/** Cars that keep right, stop at red lights and don't rear-end each other. */
export class Traffic {
  readonly root = new THREE.Group();
  private readonly glow: THREE.MeshBasicMaterial[] = [];
  private readonly parts: { mesh: THREE.InstancedMesh; taxi: boolean }[] = [];
  private readonly cars: { road: number; along: 'x' | 'z'; dir: 1 | -1; s: number; v: number; top: number; taxi: boolean; size: number; k: number }[] = [];
  private readonly under = feet(48, 3.4, 5.6);
  private clock = 0;
  constructor() {
    const count = 48, rnd = seeded(9), shape = carShapes();
    const paint = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 }), head = new THREE.MeshBasicMaterial({ color: 0xfff0d0 }), tail = new THREE.MeshBasicMaterial({ color: 0xff2412 }), sign = new THREE.MeshBasicMaterial({ color: 0xffd860 }); this.glow = [head, tail, sign];
    const tones = [0xf5b51e, 0xe8483a, 0x2f9fb0, 0xf2ead8, 0xf5b51e, 0x3f6fd0, 0x7fbf5a, 0x343a4a]; const colors = Array.from({ length: count }, (_, i) => new THREE.Color(tones[(i * 5 + (i >> 2)) % 8]!));
    for (const [g, m, taxi] of [[shape.paint, paint, false], [shape.glass, std({ color: 0x2c4450, roughness: 0.06, metalness: 0.75 }), false], [shape.trim, std({ vertexColors: true, roughness: 0.45, metalness: 0.15 }), false], [shape.heads, head, false], [shape.tails, tail, false], [shape.sign, sign, true]] as const) { const o = new THREE.InstancedMesh(g, m, count); o.receiveShadow = true; o.frustumCulled = false; if (m === paint) colors.forEach((c, i) => o.setColorAt(i, c)); this.parts.push({ mesh: o, taxi }); this.root.add(o); }
    for (let i = 0; i < count; i++) { const road = (i % 4) - 2 + 0.5; this.cars.push({ road: road * PITCH, along: i % 8 < 4 ? 'x' : 'z', dir: Math.floor(i / 8) % 2 ? 1 : -1, s: -72 + ((i * 61) % 144), v: 5, top: 7 + rnd() * 4, taxi: i % 4 === 0, size: 0.95 + rnd() * 0.12, k: 0 }); }
    this.root.add(this.under);
  }
  tick(dt: number, rush: number, lampsOn: number, built: Built): void {
    this.clock += dt * rush; const green = Math.floor(this.clock / 7) % 2 ? 'x' : 'z', amber = this.clock % 7 > 5.6;
    this.glow.forEach((l, i) => l.color.setHex([0xfff0d0, 0xff2412, 0xffd860][i]!).multiplyScalar([0.9 + lampsOn * 3, 0.7 + lampsOn * 2.4, 0.9 + lampsOn * 1.6][i]!));
    const zero = new THREE.Vector3(0, 0, 0), at = new THREE.Vector3(), size = new THREE.Vector3();
    this.cars.forEach((c, i) => {
      const f = c.s * c.dir, line = Math.ceil((f - 15 + 6.4 + 90 * 2) / PITCH) * PITCH + 15 - 6.4 - 90 * 2; let room = c.along !== green || amber ? line - f : 99;
      for (const o of this.cars) if (o !== c && o.road === c.road && o.along === c.along && o.dir === c.dir) { const gap = o.s * o.dir - f; if (gap > 0) room = Math.min(room, gap - 5.2); }
      const want = Math.min(c.top, Math.max(0, room * 1.6)); c.v += (want - c.v) * Math.min(1, dt * rush * (want < c.v ? 5 : 1.6)); c.s += c.dir * Math.min(c.v * rush * dt, Math.max(0, room)); if (Math.abs(c.s) > 76) c.s = -76 * c.dir;
      const lane = 2.2, x = c.along === 'x' ? c.s : c.road - c.dir * lane, z = c.along === 'x' ? c.road + c.dir * lane : c.s; Q.setFromAxisAngle(UP, c.along === 'x' ? (c.dir * Math.PI) / 2 : c.dir > 0 ? 0 : Math.PI);
      // Cars shrink away before a road that isn't built yet.
      const ahead = c.along === 'x' ? built(x + c.dir * 3.5, z) : built(x, z + c.dir * 3.5); c.k += ((ahead && built(x, z) ? 1 : 0) - c.k) * Math.min(1, dt * 9);
      at.set(x, 0, z); size.setScalar(c.k < 0.02 ? 0 : c.size * c.k); for (const p of this.parts) { M4.compose(at, Q, p.taxi && !c.taxi ? zero : size); p.mesh.setMatrixAt(i, M4); }
      at.y = 0.04; this.under.setMatrixAt(i, M4.compose(at, Q, size));
    });
    for (const p of this.parts) p.mesh.instanceMatrix.needsUpdate = true; this.under.instanceMatrix.needsUpdate = true;
  }
}

/** Little people with big heads. Legs and arms swing in the vertex shader. */
export class Crowd {
  readonly root = new THREE.Group();
  /** One mesh for each kind of person, and what they look like from close up and from far away. */
  private readonly kinds: { mesh: THREE.InstancedMesh; near: THREE.BufferGeometry; far: THREE.BufferGeometry; stride: THREE.InstancedBufferAttribute }[]; private readonly time = { value: 0 };
  private readonly people: { bx: number; bz: number; s: number; v: number; h: number; r: number }[] = [];
  private queue: { x: number; z: number; face: number; phase: number }[] = [];
  static readonly WALKERS = 72; static readonly QUEUE = 48; static readonly MAX = 180;
  private rushers: { x: number; z: number; along: 'x' | 'z'; lane: number; k: number; v: number }[] = [];
  /** Advertising works: people sprint down the pavement to each of these spots. */
  setRushers(spots: { x: number; z: number; n: number }[]): void { this.rushers = spots.flatMap((s) => Array.from({ length: s.n }, (_, i) => ({ x: s.x, z: s.z, along: i % 2 ? 'x' as const : 'z' as const, lane: 1.4 + (i % 3) * 0.55, k: (i * 0.382) % 1, v: 0.3 + (i % 5) * 0.035 }))).slice(0, Crowd.MAX - Crowd.WALKERS - Crowd.QUEUE); }
  private readonly under = feet(Crowd.MAX, 1.15, 1.15); private readonly known: { bx: number; bz: number; s: number; v: number; h: number; r: number }[] = [];
  constructor() {
    const rnd = seeded(6), n = Math.ceil(Crowd.MAX / KINDS), ink = new THREE.Color();
    const tones = { coat: [0xe8573e, 0x2f8f9a, 0xf2b63a, 0x4a5fb0, 0x7fae5a, 0xf0e2c8, 0xa85a98, 0x39404f, 0xf08a5a, 0x8fc4d0], legs: [0x2f3a56, 0x5a4a40, 0x23262f, 0x6a7a8a, 0x8a7a5a], skin: [0xf0b890, 0x9a6040, 0xffd0ac, 0x6b4028, 0xc88a60], hair: [0x2a1a14, 0x6a3f20, 0xc8883a, 0xb8b0a8, 0x1a1416, 0x9a3a1c] };
    const m = std({ vertexColors: true, roughness: 0.72 });
    m.onBeforeCompile = (s) => {
      s.uniforms['clock'] = this.time;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 gait, stride; attribute vec3 coat, legs, skin, hair; attribute float slot; uniform float clock;').replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= slot < .5 ? vec3( 1. ) : slot < 1.5 ? coat : slot < 2.5 ? legs : slot < 3.5 ? skin : hair;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph=clock*stride.y+stride.x, go=step(.1,stride.y), ang=sin(ph)*.6*gait.x*go, ry=transformed.y-gait.y, cz=transformed.z; if(gait.x!=0.){ transformed.y=gait.y+ry*cos(ang)-cz*sin(ang); transformed.z=ry*sin(ang)+cz*cos(ang); } else { float tw=sin(ph)*.09*go; transformed.xz=mat2(cos(tw),sin(tw),-sin(tw),cos(tw))*transformed.xz; } transformed.y+=abs(cos(ph))*.06*go+(1.-go)*sin(clock*2.4+stride.x)*.012*transformed.y;');
    };
    this.kinds = Array.from({ length: KINDS }, (_, kind) => {
      const near = personShape(kind, true), far = personShape(kind, false), stride = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2), wear = Object.entries(tones).map(([k, list]) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); for (let i = 0; i < n; i++) ink.setHex(list[(i * 3 + kind * 7 + (k === 'coat' ? 0 : i % 3)) % list.length]!).toArray(a.array, i * 3); return [k, a] as const; });
      for (const g of [near, far]) for (const [k, a] of [['stride', stride] as const, ...wear]) g.setAttribute(k, a);
      const mesh = new THREE.InstancedMesh(near, m, n); mesh.receiveShadow = true; mesh.frustumCulled = false; this.root.add(mesh); return { mesh, near, far, stride };
    });
    for (let i = 0; i < Crowd.WALKERS; i++) { this.people.push({ bx: 0, bz: 0, s: rnd() * 72, v: (1.3 + rnd() * 0.9) * (rnd() < 0.5 ? 1 : -1), h: 1.02 + rnd() * 0.22, r: 8.4 + rnd() * 1.1 }); }
    this.root.add(this.under);
  }
  /** Gives everybody a block to walk around, and lets them out on the ones that exist. */
  settle(homes: [number, number][], built: Built): void { this.people.forEach((p, i) => { const [a, b] = homes[i % homes.length]!; p.bx = a * PITCH; p.bz = b * PITCH; }); this.known.splice(0, Infinity, ...this.people.filter((p) => built(p.bx, p.bz))); }
  setQueues(spots: { x: number; z: number; dx: number; dz: number; n: number }[]): void { this.queue = spots.flatMap((s) => Array.from({ length: s.n }, (_, i) => ({ x: s.x + s.dx * (i + 1) * 1.05 + Math.sin(i * 2.3) * 0.16, z: s.z + s.dz * (i + 1) * 1.05 + Math.cos(i * 1.7) * 0.16, face: Math.atan2(-s.dx, -s.dz), phase: i * 1.7 }))).slice(0, Crowd.QUEUE); }
  /** `close` is whether the camera is near enough to see faces. */
  tick(dt: number, rush: number, close: boolean): void {
    this.time.value += dt * (rush > 1 ? 1.7 : 1); const at = new THREE.Vector3(), size = new THREE.Vector3(); let n = 0;
    const place = (x: number, z: number, face: number, h: number, pace: number, phase: number) => { Q.setFromAxisAngle(UP, face); M4.compose(at.set(x, 0.2, z), Q, size.setScalar(h)); const who = this.kinds[(n * 5) % KINDS]!, i = Math.floor(n / KINDS); who.mesh.setMatrixAt(i, M4); who.stride.setXY(i, phase, pace); this.under.setMatrixAt(n, M4.setPosition(x, 0.225, z)); n++; };
    this.known.forEach((p, i) => { const L = p.r * 2; p.s = (p.s + p.v * rush * dt + L * 40) % (L * 4); const side = Math.floor(p.s / L), t = p.s - side * L - p.r, [x, z, f] = side === 0 ? [t, p.r, Math.PI / 2] : side === 1 ? [p.r, -t, Math.PI] : side === 2 ? [-t, -p.r, -Math.PI / 2] : [-p.r, t, 0]; place(p.bx + x, p.bz + z, f + (p.v < 0 ? Math.PI : 0), p.h, Math.abs(p.v) * 5, i * 1.3); });
    this.queue.forEach((p, i) => place(p.x, p.z, p.face + Math.sin(this.time.value * 0.5 + p.phase) * 0.35, 1.05 + (i % 4) * 0.06, 0, p.phase));
    this.rushers.forEach((p, i) => { p.k = (p.k + p.v * dt) % 1; const away = (1 - p.k) * 17 + 1.5, size = Math.min(1, p.k * 9, (1 - p.k) * 9) * (1 + (i % 4) * 0.06); if (p.along === 'x') place(p.x - away, p.z + p.lane, Math.PI / 2, size, 15, i * 1.9); else place(p.x + p.lane, p.z - away, 0, size, 15, i * 1.9); });
    this.under.count = n; this.under.instanceMatrix.needsUpdate = true; this.kinds.forEach(({ mesh, near, far, stride }, k) => { mesh.geometry = close ? near : far; mesh.count = Math.floor(n / KINDS) + ((k * 5) % KINDS < n % KINDS ? 1 : 0); mesh.instanceMatrix.needsUpdate = stride.needsUpdate = true; });
  }
}
