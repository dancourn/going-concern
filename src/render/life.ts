import * as THREE from 'three';
import type { DishId } from '../sim/types';
import { BIRD, CAT, DOG, KINDS, carShapes, personShape, petShape } from './bodies';
import { PITCH } from './city';
import { glow, seeded, texture } from './textures';

const std = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial(o);

/** Says whether a spot in the city has been built yet. */
export type Built = (x: number, z: number) => boolean;

/** Who you can tap in the street, and so what they talk like. */
export type Who = 'walker' | 'kid' | 'line' | 'sprinter' | 'bather' | 'driver' | 'dog' | 'cat' | 'bird' | 'guest';
/** Somebody or something alive. `top` is just above their head and moves along with them. */
export interface Alive { readonly who: Who; readonly top: THREE.Vector3; readonly shown: boolean; hello(): void }

/** A soft round shadow under each thing that moves. Real shadows are only redrawn when the sun moves. */
function feet(count: number, w: number, d: number): THREE.InstancedMesh {
  const o = new THREE.InstancedMesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: texture(glow(), true), color: 0x0a0f2a, transparent: true, opacity: 0.55, depthWrite: false }), count);
  o.frustumCulled = false; return o;
}

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), AT = new THREE.Vector3(), SIZE = new THREE.Vector3(), LEAN = new THREE.Euler(0, 0, 0, 'YXZ');
/** Lets go of the ground twice, a little lower the second time. `t` runs from 0 to 1. */
const hops = (t: number): number => (t >= 1 ? 0 : t < 0.55 ? Math.sin((t / 0.55) * Math.PI) : Math.sin(((t - 0.55) / 0.45) * Math.PI) * 0.45);

class Car implements Alive {
  readonly who = 'driver'; readonly top = new THREE.Vector3(); v = 5; k = 0; beep = 1;
  constructor(readonly road: number, readonly along: 'x' | 'z', readonly dir: 1 | -1, public s: number, readonly best: number, readonly taxi: boolean, readonly size: number) {}
  get shown(): boolean { return this.k > 0.6; }
  hello(): void { this.beep = 0; }
}
/** Where a car waits for a red light, measured from the middle of the crossing: behind the line, and off the stripes. */
const CARS = 48, STOP = 9.6, LIGHT = 7, AMBER = 5.6;
/** A taxi that stands still at the side of the road for a street moment. `lean` is how far it hangs to one side, and `k` how much of it is there. */
export interface Parked { x: number; y: number; z: number; turn: number; lean: number; hop: number; k: number }
/** Cars that keep right, stop at red lights and don't rear-end each other. */
export class Traffic {
  readonly root = new THREE.Group();
  private readonly glow: THREE.MeshBasicMaterial[] = [];
  private readonly parts: { mesh: THREE.InstancedMesh; taxi: boolean }[] = [];
  readonly cars: Car[] = [];
  private readonly under = feet(CARS + 1, 3.4, 5.6);
  parked: Parked | null = null;
  private clock = 0;
  constructor() {
    const count = CARS, rnd = seeded(9), shape = carShapes();
    const paint = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 }), head = new THREE.MeshBasicMaterial({ color: 0xfff0d0 }), tail = new THREE.MeshBasicMaterial({ color: 0xff2412 }), sign = new THREE.MeshBasicMaterial({ color: 0xffd860 }); this.glow = [head, tail, sign];
    const tones = [0xf5b51e, 0xe8483a, 0x2f9fb0, 0xf2ead8, 0xf5b51e, 0x3f6fd0, 0x7fbf5a, 0xff8f5a]; const colors = Array.from({ length: count }, (_, i) => new THREE.Color(tones[(i * 5 + (i >> 2)) % 8]!));
    for (const [g, m, taxi] of [[shape.paint, paint, false], [shape.glass, std({ color: 0x2c4450, roughness: 0.06, metalness: 0.75 }), false], [shape.trim, std({ vertexColors: true, roughness: 0.45, metalness: 0.15 }), false], [shape.heads, head, false], [shape.tails, tail, false], [shape.sign, sign, true]] as const) { const o = new THREE.InstancedMesh(g, m, count + 1); o.receiveShadow = true; o.frustumCulled = false; if (m === paint) [...colors, new THREE.Color(0xf5b51e)].forEach((c, i) => o.setColorAt(i, c)); this.parts.push({ mesh: o, taxi }); this.root.add(o); }
    for (let i = 0; i < count; i++) { const road = (i % 4) - 2 + 0.5; this.cars.push(new Car(road * PITCH, i % 8 < 4 ? 'x' : 'z', Math.floor(i / 8) % 2 ? 1 : -1, -72 + ((i * 61) % 144), 7 + rnd() * 4, i % 4 === 0, 0.95 + rnd() * 0.12)); }
    this.root.add(this.under);
  }
  /** Which way people can start to cross right now and still make it: along x, along z, or not at all. */
  get walk(): 'x' | 'z' | null { return this.clock % LIGHT < 2 ? this.green : null; }
  private get green(): 'x' | 'z' { return Math.floor(this.clock / LIGHT) % 2 ? 'x' : 'z'; }
  tick(dt: number, rush: number, lampsOn: number, built: Built): void {
    this.clock += dt * rush; const green = this.green, amber = this.clock % LIGHT > AMBER;
    this.glow.forEach((l, i) => l.color.setHex([0xfff0d0, 0xff2412, 0xffd860][i]!).multiplyScalar([0.9 + lampsOn * 3, 0.7 + lampsOn * 2.4, 0.9 + lampsOn * 1.6][i]!));
    this.cars.forEach((c, i) => {
      const f = c.s * c.dir, line = Math.ceil((f - 15 + STOP + 90 * 2) / PITCH) * PITCH + 15 - STOP - 90 * 2; let room = c.along !== green || amber ? line - f : 99;
      for (const o of this.cars) if (o !== c && o.road === c.road && o.along === c.along && o.dir === c.dir) { const gap = o.s * o.dir - f; if (gap > 0) room = Math.min(room, gap - 5.2); }
      const want = Math.min(c.best, Math.max(0, room * 1.6)); c.v += (want - c.v) * Math.min(1, dt * rush * (want < c.v ? 5 : 1.6)); c.s += c.dir * Math.min(c.v * rush * dt, Math.max(0, room)); if (Math.abs(c.s) > 76) c.s = -76 * c.dir;
      const lane = 2.2, x = c.along === 'x' ? c.s : c.road - c.dir * lane, z = c.along === 'x' ? c.road + c.dir * lane : c.s, turn = c.along === 'x' ? (c.dir * Math.PI) / 2 : c.dir > 0 ? 0 : Math.PI;
      // Cars shrink away before a road that isn't built yet.
      const ahead = c.along === 'x' ? built(x + c.dir * 3.5, z) : built(x, z + c.dir * 3.5); c.k += ((ahead && built(x, z) ? 1 : 0) - c.k) * Math.min(1, dt * 9);
      if (c.beep < 1) c.beep = Math.min(1, c.beep + dt / 0.75); const up = hops(c.beep), whole = c.k < 0.02 ? 0 : c.size * c.k;
      c.top.set(x, 2.1 + up, z); Q.setFromEuler(LEAN.set(-up * 0.16, turn, Math.sin(c.beep * 16) * 0.09 * (1 - c.beep)));
      for (const p of this.parts) { M4.compose(AT.set(x, up * 0.95, z), Q, SIZE.setScalar(p.taxi && !c.taxi ? 0 : whole)); p.mesh.setMatrixAt(i, M4); }
      this.under.setMatrixAt(i, M4.compose(AT.set(x, 0.04, z), Q.setFromAxisAngle(UP, turn), SIZE.setScalar(whole * (1 - up * 0.25))));
    });
    const c = this.parked, n = CARS; Q.setFromEuler(LEAN.set(0, c?.turn ?? 0, c?.lean ?? 0)); AT.set(c?.x ?? 0, (c?.y ?? 0) + (c?.hop ?? 0), c?.z ?? 0);
    for (const p of this.parts) p.mesh.setMatrixAt(n, M4.compose(AT, Q, SIZE.setScalar(c?.k ?? 0))); AT.y = 0.04; this.under.setMatrixAt(n, M4.compose(AT, Q, SIZE.setScalar(c?.k ?? 0)));
    for (const p of this.parts) p.mesh.count = c ? n + 1 : n; this.under.count = c ? n + 1 : n; for (const p of this.parts) p.mesh.instanceMatrix.needsUpdate = true; this.under.instanceMatrix.needsUpdate = true;
  }
}

/** What somebody has in their hands. The numbers are what the shader calls them. `Play` holds up a guitar, or handlebars. */
export const enum Hold { Nothing, Snack, Cup, Umbrella, Lead, Play }
const HELLO = 2.8, HOP = 0.85, FLIGHT = 3.4;
/** One person, dog, cat or bird. Whoever is in charge of it says where it goes, and the crowd draws it. */
export class Body implements Alive {
  readonly top = new THREE.Vector3(); x = 0; y = 0; z = 0; face = 0; pace = 0; hold: Hold = Hold.Nothing; shown = false;
  /** An arm in the air, a dipped beak, or wings: 0 to 1. */
  wave = 0; dip = 0; fly = 0;
  /** Seconds left of looking at you. */
  greet = 0;
  constructor(readonly who: Who, readonly kind: number, public h: number, readonly phase: number) {}
  /** How much of them is here, from 0 to 1. */
  whole = 1;
  /** Too busy to stop: waves without slowing down. */
  rushed = false;
  hello(): void { this.greet = this.kind >= KINDS ? 1.1 : HELLO; }
}
/** What you eat with your hands. The rest comes in a cup. */
const IN_A_BUN: DishId[] = ['dogs', 'chili', 'notdogs', 'gold', 'crab', 'tacos', 'pretzel', 'breakfast'];
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** What people do between two corners. They only cross where there are stripes, and only when it's their turn. */
interface Walker {
  me: Body; bx: number; bz: number; s: number; v: number; r: number; act: 'walk' | 'stand' | 'wait' | 'cross';
  /** Seconds of standing left, until the next idea, and until they feel like talking or eating again. */
  left: number; next: number; chatty: number; full: number; meal: number; food: Hold; look: number;
  /** How far across the street they are, and which side of the block they were on. */
  over: number; side: number;
  /** Everybody packs an umbrella but the optimists. Some bring a child, some a dog. */
  packed: boolean; mate: Body | null;
}
interface Line { x: number; z: number; dx: number; dz: number; n: number; from: number; pace: number }
interface Flock { birds: { me: Body; dx: number; dz: number; late: number }[]; at: number; to: number; air: number; rest: number }
/** Which way each side of a block runs, and the angle somebody walking there faces. */
const RUN = [[1, 0, Math.PI / 2], [0, -1, Math.PI], [-1, 0, -Math.PI / 2], [0, 1, 0]] as const;
const P = { x: 0, z: 0, face: 0 };

/** Everybody on foot, and everything with paws or feathers. Legs, arms and wings move in the vertex shader. */
export class Crowd {
  readonly root = new THREE.Group();
  /** One mesh for each kind of body, and what people look like from close up and from far away. */
  private readonly kinds: { mesh: THREE.InstancedMesh; near: THREE.BufferGeometry; far: THREE.BufferGeometry; stride: THREE.InstancedBufferAttribute; pose: THREE.InstancedBufferAttribute; coat: THREE.InstancedBufferAttribute; n: number }[];
  private readonly time = { value: 0 }; private readonly shine = { value: 0 }; private readonly far = { value: 0 };
  static readonly WALKERS = 72; static readonly QUEUE = 48; static readonly MAX = 230; private static readonly EACH = 40;
  private readonly walkers: Walker[] = []; private known: Walker[] = [];
  private readonly line: Body[]; private lines: Line[] = [];
  private readonly sprinters: Body[]; private rushers: { x: number; z: number; along: 'x' | 'z'; lane: number; k: number; v: number }[] = [];
  private readonly cat = { me: new Body('cat', CAT, 1.25, 1), at: 0, rest: 9 };
  private readonly flocks: Flock[]; private perches: readonly (readonly [number, number])[] = []; private built: Built = () => false;
  /** People who are only here for a street moment. */
  guests: readonly Body[] = [];
  /** Where people buy something to eat on the way, and what. */
  private stands: { x: number; z: number; dish: DishId }[] = [];
  private readonly rnd = seeded(6);
  private readonly under = feet(Crowd.MAX, 1.15, 1.15);
  /** Everybody who was drawn last time. */
  readonly all: Body[] = [];

  constructor() {
    const rnd = this.rnd, n = Crowd.EACH, ink = new THREE.Color();
    const people = { coat: [0xff5a40, 0x1fb0b8, 0xffc02e, 0x4f7bf0, 0x7ccb4a, 0xfff1d6, 0xd45ac0, 0xff7fa8, 0xff9a4a, 0x86d6ee], legs: [0x4a6ab8, 0xc8a070, 0x3a4668, 0x8fa4c0, 0xe8dcc4], skin: [0xffc49a, 0xb87850, 0xffdabc, 0x8a5638, 0xdc9c70], hair: [0x4a2c20, 0x8a5428, 0xe0a048, 0xd8d0c8, 0x33262c, 0xc2502a] };
    const fur = { [DOG]: { coat: [0xe0a058, 0xfff0dc, 0x9a6238, 0xf2c078], hair: [0x8a5428, 0xc87a3a, 0x5a3420, 0xb8763a] }, [CAT]: { coat: [0xff9a3c], hair: [0xff9a3c] }, [BIRD]: { coat: [0x9fb0c8, 0xb8c4d6, 0x8a9ab8], hair: [0x5f7fa0, 0x7a6aa0, 0x5f8f98] } } as Record<number, Partial<typeof people>>;
    const m = std({ vertexColors: true, roughness: 0.72 });
    m.onBeforeCompile = (s) => {
      s.uniforms['clock'] = this.time; s.uniforms['shine'] = this.shine; s.uniforms['far'] = this.far;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 gait, stride; attribute vec4 pose; attribute vec3 coat, legs, skin, hair; attribute float slot; uniform float clock, far;')
        .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= slot < .5 ? vec3( 1. ) : slot < 1.5 ? coat : slot < 2.5 ? legs : slot < 3.5 ? skin : slot < 4.5 ? hair : slot > 8.5 ? coat : slot > 6.5 && slot < 7.5 && position.y > 2.3 ? mix( coat.gbr, vec3( 1. ), .12 ) : vec3( 1. );')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
float ph = clock * stride.y + stride.x, go = step( .1, stride.y ), hold = pose.y, left = step( 1., gait.y ) * step( .01, gait.x ), right = step( 1., gait.y ) * step( .01, - gait.x ), down = gait.y - transformed.y;
transformed *= slot > 4.5 && slot < 8.5 ? step( abs( hold - slot + 4. ), .5 ) : 1.;
float ang = sin( ph ) * .6 * gait.x * go, bite = 1.7 + .45 * smoothstep( .5, .95, sin( clock * 1.7 + stride.x ) ), up = hold < .5 ? 0. : hold < 2.5 ? bite : hold < 3.5 ? 1.3 : hold < 4.5 ? .7 : 1.15;
ang = mix( ang, - up, left * step( .01, up ) ); transformed.x += left * step( .01, up ) * .36 * down;
ang = mix( ang, hold > 4.5 ? - .95 - .3 * sin( clock * 9. ) : - 2.75, right * max( pose.x, step( 4.5, hold ) ) ); transformed.x += right * pose.x * down * ( .3 * sin( clock * 13. ) - .15 );
ang += step( .01, gait.y ) * step( gait.y, .28 ) * pose.x;
float ry = transformed.y - gait.y, cz = transformed.z;
if ( gait.x != 0. ) { transformed.y = gait.y + ry * cos( ang ) - cz * sin( ang ); transformed.z = ry * sin( ang ) + cz * cos( ang ); } else { float tw = sin( ph ) * .09 * go; transformed.xz = mat2( cos( tw ), sin( tw ), - sin( tw ), cos( tw ) ) * transformed.xz; if ( position.y > 1.42 && slot < 4.5 ) { transformed.y -= 1.4; transformed *= 1. + pose.z * .34 + far * .12; transformed.y += 1.4; } }
if ( slot > 8.5 ) { transformed.y += abs( transformed.x ) * pose.w * 1.5 * sin( clock * 27. + stride.x ); transformed.x *= mix( .42, 1.15, pose.w ); }
transformed.y += abs( cos( ph ) ) * .06 * go + ( 1. - go ) * sin( clock * 2.4 + stride.x ) * .012 * transformed.y;`);
      // A little light of their own, most of it along the edges, so nobody disappears into the shadow of a building.
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float shine;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat rim = 1. - saturate( dot( normal, normalize( vViewPosition ) ) ); totalEmissiveRadiance += vColor.rgb * shine * ( .55 + 1.3 * rim * rim );');
    };
    this.kinds = Array.from({ length: KINDS + 3 }, (_, kind) => {
      const pet = kind >= KINDS, near = pet ? petShape(kind) : personShape(kind, true), far = pet ? near : personShape(kind, false), stride = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2), pose = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), tones = { ...people, ...fur[kind] };
      const wear = Object.entries(tones).map(([k, list]) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); for (let i = 0; i < n; i++) ink.setHex(list[(i * 3 + kind * 7 + (k === 'coat' ? 0 : i % 3)) % list.length]!).toArray(a.array, i * 3); return [k, a] as const; });
      for (const g of new Set([near, far])) for (const [k, a] of [['stride', stride] as const, ['pose', pose] as const, ...wear]) g.setAttribute(k, a);
      const mesh = new THREE.InstancedMesh(near, m, n); mesh.receiveShadow = true; mesh.frustumCulled = false; this.root.add(mesh); return { mesh, near, far, stride, pose, coat: wear.find(([k]) => k === 'coat')![1], n: 0 };
    });
    const CHILD = [0, 1, 7, 2, 3];
    for (let i = 0; i < Crowd.WALKERS; i++) {
      const mate = i % 5 === 1 ? new Body('kid', CHILD[(i / 5 | 0) % 5]!, 0.66 + rnd() * 0.08, i * 2.1) : i % 7 === 3 ? new Body('dog', DOG, 0.8 + rnd() * 0.35, i) : null;
      this.walkers.push({ me: new Body('walker', (i * 5) % KINDS, 1.02 + rnd() * 0.2, i * 1.3), bx: 0, bz: 0, s: rnd() * 72, v: (1.2 + rnd() * 0.8) * (rnd() < 0.5 ? 1 : -1), r: (i % 2 ? 9 : 9.85) + (rnd() - 0.5) * 0.3, act: 'walk', left: 0, next: rnd() * 12, chatty: rnd() * 10, full: rnd() * 14, meal: 0, food: Hold.Snack, look: 0, over: 0, side: 0, packed: i % 6 !== 0, mate });
    }
    this.line = Array.from({ length: Crowd.QUEUE }, (_, i) => new Body(i % 7 === 4 ? 'kid' : 'line', i % 7 === 4 ? CHILD[i % 5]! : (i * 3 + 1) % KINDS, i % 7 === 4 ? 0.72 : 1.05 + (i % 4) * 0.05, i * 1.7));
    this.sprinters = Array.from({ length: 40 }, (_, i) => new Body('sprinter', (i * 3 + 2) % KINDS, 1 + (i % 4) * 0.06, i * 1.9)); for (const b of this.sprinters) b.rushed = true;
    this.flocks = [0, 1].map((f) => { const flock: Flock = { birds: [], at: f, to: f, air: -1, rest: 0 }; for (let i = 0; i < 6; i++) { const me = new Body('bird', BIRD, 1.15 + rnd() * 0.3, rnd() * 20), a = i * 1.05 + f; me.face = rnd() * 6; me.hello = () => { this.startle(flock); }; flock.birds.push({ me, dx: Math.cos(a) * (0.4 + rnd() * 0.9), dz: Math.sin(a) * (0.4 + rnd() * 0.9), late: rnd() * 0.12 }); } return flock; });
    this.cat.me.hello = () => { this.cat.me.greet = 1.1; this.cat.rest = Math.min(this.cat.rest, 1.1); };
    this.root.add(this.under);
  }

  /** Gives everybody a block to walk around, and lets them out on the ones that exist. `gulls` wear white. */
  settle(homes: [number, number][], built: Built, perches: readonly (readonly [number, number])[], gulls: boolean): void {
    this.built = built; this.perches = perches.filter(([x, z]) => built(x, z));
    this.walkers.forEach((w, i) => { const [a, b] = homes[i % homes.length]!; w.bx = a; w.bz = b; w.act = 'walk'; w.meal = 0; this.path(w, w.s); w.me.x = P.x; w.me.z = P.z; w.me.face = P.face; if (w.mate) { w.mate.x = P.x; w.mate.z = P.z; } });
    this.homes = new Set(homes.filter(([a, b]) => built(a * PITCH, b * PITCH)).map(String)); this.known = this.walkers.filter((w) => this.homes.has(`${w.bx},${w.bz}`));
    this.flocks.forEach((f, i) => { f.at = f.to = i; f.air = -1; }); const coat = this.kinds[BIRD]!.coat, ink = new THREE.Color(); for (let i = 0; i < Crowd.EACH; i++) ink.setHex(gulls ? 0xffffff : [0x9fb0c8, 0xc4cede, 0x8496b8][i % 3]!).toArray(coat.array, i * 3); coat.needsUpdate = true;
  }
  private homes = new Set<string>();
  setQueues(spots: { x: number; z: number; dx: number; dz: number; n: number }[]): void { let from = 0; this.lines = spots.map((s, i) => { const n = Math.min(s.n, Crowd.QUEUE - from), l = { ...s, n, from, pace: 5.5 + (i * 1.7) % 3 }; from += n; return l; }); }
  /** Where the open stands are. Some of the people who come past walk on with something to eat. */
  setStands(stands: { x: number; z: number; dish: DishId }[]): void { this.stands = stands; }
  /** Advertising works: people sprint down the pavement to each of these spots. */
  setRushers(spots: { x: number; z: number; n: number }[]): void { this.rushers = spots.flatMap((s) => Array.from({ length: s.n }, (_, i) => ({ x: s.x, z: s.z, along: i % 2 ? 'x' as const : 'z' as const, lane: 1.4 + (i % 3) * 0.55, k: (i * 0.382) % 1, v: 0.3 + (i % 5) * 0.035 }))).slice(0, this.sprinters.length); }

  /** Where somebody `s` along their walk around the block is, going round anything in the way. */
  private path(w: Walker, s: number): void {
    const L = w.r * 2, all = (s + L * 40) % (L * 4), side = Math.min(3, Math.floor(all / L)), t = all - side * L - w.r, [hx, hz, f] = RUN[side]!;
    P.x = w.bx * PITCH + (side === 1 ? w.r : side === 3 ? -w.r : hx * t); P.z = w.bz * PITCH + (side === 0 ? w.r : side === 2 ? -w.r : hz * t); P.face = f + (w.v < 0 ? Math.PI : 0);
  }
  /** Steps round stands and lines, never through them. */
  private dodge(): void {
    for (const s of this.stands) { const dx = P.x - s.x, dz = P.z - s.z, d = Math.hypot(dx, dz); if (d < 2.7) { P.x = s.x + (dx / d) * 2.7; P.z = s.z + (dz / d) * 2.7; } }
    for (const l of this.lines) {
      const len = l.n * 1.05, k = Math.max(0, Math.min(len, (P.x - l.x) * l.dx + (P.z - l.z) * l.dz)), dx = P.x - l.x - l.dx * k, dz = P.z - l.z - l.dz * k, d = Math.hypot(dx, dz);
      if (d < 0.8 && l.n) { const ax = d > 0.01 ? dx / d : l.dz, az = d > 0.01 ? dz / d : -l.dx; P.x += ax * (0.8 - d); P.z += az * (0.8 - d); }
    }
  }
  private stroll(w: Walker, dt: number, rush: number, rain: boolean, walk: 'x' | 'z' | null): void {
    const { me } = w, L = w.r * 2, busy = me.greet > 0; w.chatty -= dt; w.full -= dt; w.meal -= dt;
    let going = 0;
    if (w.act === 'cross') {
      const [hx, hz, f] = RUN[w.side]!, way = Math.sign(w.v), wide = PITCH - L, step = Math.max(2.9, Math.abs(w.v)) * rush * dt; w.over += step; going = 2.9;
      this.path(w, w.v > 0 ? (w.side + 1) * L - 0.001 : w.side * L); P.x += hx * way * w.over; P.z += hz * way * w.over; P.face = f + (way < 0 ? Math.PI : 0);
      if (w.over >= wide) { w.bx += hx * way; w.bz += hz * way; w.s = w.v > 0 ? w.side * L : (w.side + 1) * L - 0.001; w.act = 'walk'; }
    } else {
      if (w.act === 'walk' && !busy) {
        const side = Math.floor(w.s / L); w.s += w.v * rush * dt; going = Math.abs(w.v);
        if (Math.floor(w.s / L) !== side) { const [hx, hz] = RUN[side]!, way = Math.sign(w.v); if (this.rnd() < 0.42 && this.homes.has(`${w.bx + hx * way},${w.bz + hz * way}`)) { w.act = 'wait'; w.side = side; w.over = 0; w.left = 16; w.s = w.v > 0 ? (side + 1) * L - 0.001 : side * L; } else w.s = (w.s + L * 4) % (L * 4); }
      }
      this.path(w, w.s);
      if (w.act === 'wait') { const [hx, , f] = RUN[w.side]!; P.face = f + (w.v < 0 ? Math.PI : 0); w.left -= dt * rush; if (walk === (hx ? 'x' : 'z') && !busy) w.act = 'cross'; }
      else if (w.act === 'stand') { P.face = w.look; if (!busy) w.left -= dt; if (w.left <= 0) w.act = 'walk'; }
      else if (!busy) this.idea(w, dt);
      this.dodge();
    }
    const ease = Math.min(1, dt * 7); me.x += (P.x - me.x) * Math.min(1, dt * 10); me.z += (P.z - me.z) * Math.min(1, dt * 10); me.y = Math.max(Math.abs(P.x - w.bx * PITCH), Math.abs(P.z - w.bz * PITCH)) > 10.6 ? 0.02 : 0.2; me.pace = going * 5; me.face += wrap(P.face - me.face) * ease;
    me.hold = rain && w.packed ? Hold.Umbrella : w.meal > 0 ? w.food : Hold.Nothing; me.rushed = w.act === 'cross';
    if (w.mate) this.follow(w, w.mate, dt, going);
  }
  /** Now and then somebody stops: for a window, for their phone, or for lunch. */
  private idea(w: Walker, dt: number): void {
    w.next -= dt;
    if (w.full < 0) for (const s of this.stands) if (Math.hypot(P.x - s.x, P.z - s.z) < 3.6) { w.full = 34 + this.rnd() * 20; if (this.rnd() < 0.55) { w.act = 'stand'; w.left = 1.8; w.look = Math.atan2(s.x - P.x, s.z - P.z); w.meal = 26; w.food = IN_A_BUN.includes(s.dish) ? Hold.Snack : Hold.Cup; } return; }
    if (w.next > 0) return;
    w.next = 7 + this.rnd() * 16; if (this.rnd() < 0.6) { w.act = 'stand'; w.left = 2.5 + this.rnd() * 4; w.look = RUN[Math.floor(w.s / (w.r * 2)) % 4]![2] + (this.rnd() < 0.7 ? Math.PI / 2 : -Math.PI / 2); }
  }
  /** Two people who come past each other sometimes know each other. */
  private meet(): void {
    for (let i = 0; i < this.known.length; i++) {
      const a = this.known[i]!; if (a.act !== 'walk' || a.chatty > 0) continue;
      for (let j = i + 1; j < this.known.length; j++) {
        const b = this.known[j]!; if (b.act !== 'walk' || b.chatty > 0 || b.bx !== a.bx || b.bz !== a.bz) continue;
        const dx = b.me.x - a.me.x, dz = b.me.z - a.me.z, d = Math.hypot(dx, dz); if (d > 1.7 || d < 0.85) continue;
        const talk = this.rnd() < 0.65; a.chatty = b.chatty = talk ? 30 : 4; if (!talk) break;
        a.act = b.act = 'stand'; a.left = b.left = 5 + this.rnd() * 6; a.look = Math.atan2(dx, dz); b.look = a.look + Math.PI; break;
      }
    }
  }
  /** A child keeps up on the inside, and a dog pulls ahead on its lead. Whoever they are with stands still when you say hello to them. */
  private follow(w: Walker, pal: Body, dt: number, going: number): void {
    const { me } = w, dog = pal.who === 'dog', c = Math.cos(me.face), s = Math.sin(me.face), k = me.h, side = dog ? 0.5 * k : 0.74, ahead = dog ? 1.05 * k : -0.12, tx = me.x + c * side + s * ahead, tz = me.z - s * side + c * ahead, near = Math.min(1, dt * 6);
    P.x = tx; P.z = tz; this.dodge(); const dx = P.x - pal.x, dz = P.z - pal.z; pal.x += dx * near; pal.z += dz * near; pal.y = me.y; pal.pace = going ? (dog ? 13 : 8.5) : 0; pal.face += wrap(me.face - pal.face) * near; pal.hold = dog ? Hold.Lead : Hold.Nothing; if (pal.greet > 0) me.greet = Math.max(me.greet, 0.2);
  }
  /** Lines move up: whoever is at the counter is served, everybody takes a step, and somebody new joins at the end. */
  private shuffle(l: Line, calm: number): void {
    const beat = this.time.value / l.pace, turn = Math.floor(beat), k = Math.max(0, (beat - turn - 0.84) / 0.16), step = k * k * (3 - 2 * k);
    for (let i = 0; i < l.n; i++) {
      const b = this.line[l.from + ((i + turn) % l.n)]!, at = (i + 1 - step) * 1.05, last = i === l.n - 1, first = i === 0;
      b.x = l.x + l.dx * at + Math.sin(b.phase * 1.35) * 0.14; b.z = l.z + l.dz * at + Math.cos(b.phase) * 0.14; b.y = 0.2; b.pace = k > 0 ? 9 : 0; b.face = Math.atan2(-l.dx, -l.dz) + (k > 0 ? 0 : Math.sin(calm * 0.5 + b.phase) * 0.4);
      this.draw(b, (first ? 1 - step : 1) * (last ? Math.min(1, (beat - turn) * 4) : 1));
    }
  }
  private startle(f: Flock): void { if (f.air >= 0 || this.perches.length === 0) return; f.air = 0; f.to = this.perches.length > 2 ? (f.at + 1 + Math.floor(this.rnd() * (this.perches.length - 1))) % this.perches.length : f.at; if (this.flocks.some((o) => o !== f && o.to === f.to)) f.to = f.at; }
  /** Birds peck about until somebody walks into them, and come down somewhere else. */
  private flutter(f: Flock, dt: number): void {
    const from = this.perches[f.at], to = this.perches[f.to]; if (!from || !to) return;
    if (f.air >= 0) { f.air += dt / FLIGHT; if (f.air > 1.14) { f.air = -1; f.at = f.to; f.rest = 6; } }
    else { f.rest -= dt; if (f.rest < 0 && this.known.some((w) => w.act !== 'stand' && Math.hypot(w.me.x - from[0], w.me.z - from[1]) < 1.1)) this.startle(f); }
    for (const { me, dx, dz, late } of f.birds) {
      const t = f.air < 0 ? 0 : Math.max(0, Math.min(1, f.air - late)), e = t * t * (3 - 2 * t), up = Math.sin(t * Math.PI), beat = this.time.value * 0.55 + me.phase, pecks = f.air < 0 && beat % 1 < 0.45;
      const x = from[0] + (to[0] - from[0]) * e + dx + Math.sin(t * Math.PI * 2 + dx) * 2.6, z = from[1] + (to[1] - from[1]) * e + dz + Math.sin(t * Math.PI * 2 + dz) * 2.2;
      if (f.air >= 0 && (me.x !== x || me.z !== z)) me.face = Math.atan2(x - me.x, z - me.z); else if (beat % 1 > 0.97) me.face += dt * 9;
      me.x = x; me.z = z; me.y = 0.2 + up * 6.5; me.fly = up > 0.02 ? 1 : 0; me.dip = pecks ? Math.max(0, Math.sin(this.time.value * 13 + me.phase)) : 0; this.draw(me, 1);
    }
  }
  /** There is one cat. It has two favorite spots and visits both of them. */
  private prowl(dt: number): void {
    const { cat } = this, { me } = cat, spots = Crowd.CAT; if (!this.built(...spots[0]!)) return;
    const [x, z] = spots[cat.at]!; if (me.x === 0) { me.x = x; me.z = z; me.face = 0.7; } me.y = 0.2;
    const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz); cat.rest -= dt;
    if (d > 0.1) { me.pace = 15; me.x += (dx / d) * Math.min(d, dt * 3.4); me.z += (dz / d) * Math.min(d, dt * 3.4); me.face += wrap(Math.atan2(dx, dz) - me.face) * Math.min(1, dt * 9); } else { me.pace = 0; me.face += wrap(0.7 + Math.sin(this.time.value * 0.3) * 0.7 - me.face) * Math.min(1, dt * 3); }
    if (cat.rest < 0) { cat.rest = 24 + this.rnd() * 26; cat.at = 1 - cat.at; } this.draw(me, 1);
  }
  private static readonly CAT = [[6, 10.12], [-1.2, 6.3]] as const;

  private yaw = 0; private zoom = 1; private dt = 0;
  private draw(b: Body, k: number): void {
    const kind = this.kinds[b.kind]!, i = kind.n++, n = this.all.length; if (i >= Crowd.EACH || n >= Crowd.MAX) throw new Error(`The street is full: ${n} bodies, ${i} of kind ${b.kind}`);
    const pet = b.kind >= KINDS, helloed = b.greet > 0, since = HELLO - b.greet, up = helloed ? hops((pet ? 1.1 - b.greet : since) / HOP) * (pet ? 0.8 : 0.6) : 0; if (helloed) { b.greet -= this.dt; if (!pet && !b.rushed) b.face += wrap(this.yaw - b.face) * Math.min(1, this.dt * 14); }
    b.wave += ((helloed && !pet ? 1 : 0) - b.wave) * Math.min(1, this.dt * 12); const h = b.h * k * this.zoom, still = helloed && !b.rushed;
    M4.compose(AT.set(b.x, b.y + up, b.z), Q.setFromAxisAngle(UP, b.face), SIZE.setScalar(h)); kind.mesh.setMatrixAt(i, M4); kind.stride.setXY(i, b.phase, still ? 0 : b.pace); kind.pose.setXYZW(i, pet ? b.dip : b.wave, b.hold, b.h < 0.85 && !pet ? 1 : 0, b.fly);
    this.under.setMatrixAt(n, M4.compose(AT.set(b.x, (b.y > 0.5 ? 0.2 : b.y) + 0.025, b.z), Q, SIZE.setScalar(h * (pet ? (b.kind === BIRD ? 0.55 : 0.9) : 1) * (1 - Math.min(0.5, up * 0.4))))); b.top.set(b.x, b.y + up + h * (b.kind === BIRD ? 0.6 : pet ? 1.05 : 2.05), b.z); b.shown = k > 0.5; this.all.push(b);
  }
  /** `away` is how far the camera is, `yaw` where it looks from, `wet` how hard it rains, and `dark` how many lamps are on. From far away everybody is drawn a little bigger. */
  tick(dt: number, rush: number, away: number, yaw: number, wet: number, dark: number, walk: 'x' | 'z' | null): void {
    this.time.value += dt * (rush > 1 ? 1.7 : 1); this.dt = dt; this.yaw = yaw; this.all.length = 0; for (const k of this.kinds) k.n = 0;
    const far = THREE.MathUtils.smoothstep(away, 45, 120); this.zoom = 1 + far * 0.34; this.far.value = far; this.shine.value = (0.1 + far * 0.2) * (1 - dark * 0.72);
    this.meet(); for (const w of this.known) { this.stroll(w, dt, rush, wet > 0.3, walk); this.draw(w.me, 1); } for (const w of this.known) if (w.mate) this.draw(w.mate, 1);
    for (const l of this.lines) this.shuffle(l, this.time.value);
    this.rushers.forEach((p, i) => { p.k = (p.k + p.v * dt) % 1; const b = this.sprinters[i]!, off = (1 - p.k) * 17 + 1.5; b.y = 0.2; b.pace = 15; if (p.along === 'x') { b.x = p.x - off; b.z = p.z + p.lane; b.face = Math.PI / 2; } else { b.x = p.x + p.lane; b.z = p.z - off; b.face = 0; } this.draw(b, Math.min(1, p.k * 9, (1 - p.k) * 9)); });
    for (const f of this.flocks) this.flutter(f, dt); this.prowl(dt); for (const g of this.guests) this.draw(g, g.whole);
    this.under.count = this.all.length; this.under.instanceMatrix.needsUpdate = true; for (const { mesh, near, far: plain, stride, pose, n } of this.kinds) { mesh.geometry = away < 60 ? near : plain; mesh.count = n; mesh.instanceMatrix.needsUpdate = stride.needsUpdate = pose.needsUpdate = true; }
  }
}

/** The people on the beach belong to the beach, which moves them itself. This finds them there, and lets them look up when you call. */
export class Bathers {
  private readonly folk: { readonly who: 'bather'; readonly top: THREE.Vector3; shown: boolean; hello(): void; since: number }[] = [];
  private readonly turn = new THREE.Quaternion(); private readonly pos = new THREE.Vector3(); private readonly size = new THREE.Vector3();
  private readonly mesh: THREE.InstancedMesh | null;
  constructor(city: THREE.Object3D) {
    const found: THREE.InstancedMesh[] = []; city.traverse((o) => { if (o instanceof THREE.InstancedMesh && 'skinTone' in o.geometry.attributes) found.push(o); }); this.mesh = found[0] ?? null;
    for (let i = 0; i < (this.mesh?.count ?? 0); i++) { const b = { who: 'bather' as const, top: new THREE.Vector3(), shown: false, since: HELLO, hello: () => { b.since = 0; } }; this.folk.push(b); }
  }
  get all(): readonly Alive[] { return this.folk; }
  tick(dt: number, yaw: number): void {
    const { mesh, pos, turn, size } = this; if (!mesh) return;
    this.folk.forEach((b, i) => {
      mesh.getMatrixAt(i, M4); M4.decompose(pos, turn, size); b.shown = size.x > 0.5; const lies = Math.abs(turn.x) > 0.3 || Math.abs(turn.z) > 0.3;
      if (b.since < HELLO) { b.since += dt; pos.y += hops(b.since / HOP) * 0.55; if (!lies) turn.setFromAxisAngle(UP, yaw); mesh.setMatrixAt(i, M4.compose(pos, turn, size)); }
      b.top.copy(pos); b.top.y += lies ? 0.6 : 2 * size.x;
    });
  }
}
