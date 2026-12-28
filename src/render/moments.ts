import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MomentId } from '../content/moments';
import type { CityId } from '../sim/types';
import { BIRD, CAT, DOG, ball, block, dye, strut, turned } from './bodies';
import { PLAIN, cyl } from './city';
import { Body, Hold, type Parked } from './life';

type Parts = THREE.BufferGeometry[];
/** How far along it is, in seconds: since it began, since the last tap, and since it was caught or missed. Those last two are -1 until then. */
interface Now { t: number; dt: number; tap: number; taps: number; won: number; lost: number }
interface Scene { props: THREE.Mesh[]; guests: Body[]; car: Parked | null; play(n: Now): void }

const thing = (...parts: Parts): THREE.Mesh => { const m = new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!, PLAIN); m.receiveShadow = true; return m; };
const ease = (k: number): number => { const x = Math.max(0, Math.min(1, k)); return x * x * (3 - 2 * x); }, mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const guest = (kind: number, h: number): Body => { const b = new Body('guest', kind, h, 3 + kind); b.y = 0.2; return b; };
/** Turns somebody toward a place, unless they are busy waving at you. */
const look = (b: Body, x: number, z: number): void => { if (b.greet <= 0) b.face = Math.atan2(x - b.x, z - b.z); };
/** Moves somebody to a place and lets their legs keep up. */
const run = (b: Body, x: number, z: number, dt: number, quick: number): void => { const dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz), v = Math.min(8, d / Math.max(dt, 0.001)); b.x = x; b.z = z; b.pace = v > 0.3 ? quick : 0; if (v > 0.3 && b.greet <= 0) b.face = Math.atan2(dx, dz); };
/** Everything happens along the front of the first block: between the people on the pavement and the cars, or on the open boards of the boardwalk. */
const FRONT: Record<CityId, number> = { lowside: 11.1, costa: 15.6 }, MID = -3.2, HELD = 1.2;

const links = (): THREE.Mesh => thing(...[0, 1, 2, 3].map((i) => dye(new THREE.CapsuleGeometry(0.12, 0.3, 3, 8).rotateX(Math.PI / 2).translate(Math.sin(i * 2) * 0.12, 0, -i * 0.5), i % 2 ? 0xd8402a : 0xf0644a)));
const hatShape = (): THREE.Mesh => thing(dye(turned([[0, 0.34], [0.24, 0.34], [0.28, 0.06], [0.52, 0.03], [0.52, 0], [0, 0]].reverse() as [number, number][], 16), 0x2a6ad8), dye(cyl(0.29, 0.3, 0.09, 16).translate(0, 0.1, 0), 0xffc02e));
/** Runs up and down the street with something that isn't theirs, and faster for a moment after you nearly had them. */
function chase(thief: Body, owner: Body, carry: (x: number, z: number, face: number, n: Now) => void, wide: number, quick: number, Z: number): (n: Now) => void {
  let at = 0; return (n) => {
    if (n.won < 0) at += n.dt * (n.taps && n.tap < 1.2 ? 2.6 : 1.05); const x = MID + Math.sin(at) * wide, back = MID + Math.sin(at - 0.42) * wide;
    if (n.won < 0) { run(thief, x, Z, n.dt, quick); run(owner, back, Z - 0.35, n.dt, 15); } else { thief.pace = 0; const k = ease(n.won / 0.7); owner.x = mix(owner.x, thief.x + HELD, k); owner.pace = k < 0.9 ? 12 : 0; look(owner, thief.x, thief.z); }
    carry(thief.x, thief.z, thief.face, n);
  };
}

const SCENES: Record<MomentId, (Z: number) => Scene> = {
  sausage: (Z) => {
    const dog = guest(DOG, 1.25), man = guest(6, 1.15), chain = links();
    return { props: [chain], guests: [dog, man], car: null, play: chase(dog, man, (x, z, face, n) => { const drop = ease(n.won / 0.4); chain.rotation.set(-0.25 * (1 - drop), face + Math.sin(n.t * 7) * 0.25, 0); chain.position.set(x + Math.sin(face) * 0.9, mix(1.05, 0.32, drop), z + Math.cos(face) * 0.9); }, 3.4, 17, Z) };
  },
  crab: (Z) => {
    const man = guest(4, 1.15), body = (): Parts => [ball(0.42, [0, 0.42, 0], 12, 8, [1.25, 0.7, 0.95])].map((g) => dye(g, 0xf0482a)), legs = [-1, 1].flatMap((s) => [0, 1, 2].map((i) => dye(strut([s * 0.4, 0.4, -0.22 + i * 0.2], [s * 0.78, 0, -0.34 + i * 0.32], 0.06, 0.03, 5), 0xc8341c)));
    const claws = [-1, 1].flatMap((s) => [dye(strut([s * 0.42, 0.5, 0.2], [s * 0.6, 0.95, 0.35], 0.07, 0.07, 5), 0xc8341c), dye(ball(0.2, [s * 0.58, 1.08, 0.36], 8, 6, [0.8, 1.2, 0.6]), 0xff6a48)]), eyes = [-1, 1].flatMap((s) => [dye(ball(0.1, [s * 0.16, 0.82, 0.24], 6, 5), 0xffffff), dye(ball(0.05, [s * 0.16, 0.83, 0.33], 5, 4), 0x18121a)]);
    const crab = thing(...body(), ...legs, ...claws, ...eyes), shoe = thing(dye(new THREE.CapsuleGeometry(0.24, 0.5, 3, 10).scale(1, 1, 0.3).rotateX(Math.PI / 2), 0x2fc0c8), dye(new THREE.TorusGeometry(0.17, 0.04, 5, 10, Math.PI).translate(0, 0.04, -0.1), 0xffd23f));
    let at = 0; crab.scale.setScalar(1.25); shoe.scale.setScalar(1.25);
    return { props: [crab, shoe], guests: [man], car: null, play: (n) => {
      if (n.won < 0) at += n.dt * (n.taps && n.tap < 1.2 ? 3 : 0.9); const x = MID + Math.sin(at) * 3.2; if (n.won < 0) { crab.position.set(x, 0.2 + Math.abs(Math.sin(n.t * 11)) * 0.08, Z); run(man, MID + Math.sin(at - 0.5) * 3.2, Z - 0.9, n.dt, 14); } else { man.pace = 0; crab.position.x += n.dt * 2.2 * ease(n.won - 0.8); }
      crab.rotation.set(0, Math.PI / 5 + Math.sin(n.t * 5) * 0.12, Math.sin(n.t * 11) * 0.07); const give = ease(n.won / 0.6); shoe.position.set(mix(crab.position.x, man.x + 0.7, give), mix(1.75, 0.35, give) + Math.sin(give * Math.PI) * 0.9, Z); shoe.rotation.set(0.3, n.t * 0.4, Math.sin(n.t * 9) * 0.2);
    } };
  },
  balloons: (Z) => {
    const kid = guest(2, 0.78), bunch = thing(...[[-0.55, 0.1, 0, 0xff4a3a], [0.1, 0.75, 0.1, 0xffc02e], [0.6, 0.05, -0.1, 0x2fb8d8], [0, -0.1, 0.55, 0x6cc84a], [-0.15, 0.3, -0.6, 0xe85ac0]].flatMap(([x, y, z, c]) => [dye(ball(0.48, [x!, y! + 2.2, z!], 12, 9, [1, 1, 1]), c!), dye(new THREE.ConeGeometry(0.1, 0.14, 6).translate(x!, y! + 1.7, z!), c!), dye(strut([0, 0, 0], [x!, y! + 1.68, z!], 0.022, 0.022, 3), 0xffffff)]));
    kid.x = -2; kid.z = Z; let low = 1;
    return { props: [bunch], guests: [kid], car: null, play: (n) => {
      if (n.taps > 0) low += (0.2 - low) * Math.min(1, n.dt * 4); if (n.won < 0 && n.lost < 0 && n.t % 2.4 < n.dt) kid.hello(); const home = ease(n.won / 0.9), up = n.lost < 0 ? 0 : n.lost * n.lost * 5, x = -2 + Math.sin(n.t * 0.9) * 2.1 * low;
      bunch.position.set(mix(x, kid.x - 0.5, home), mix(1.6 + low * 1.8 + Math.sin(n.t * 1.7) * 0.35, 1.05, home) + up, Z + 0.1); bunch.rotation.set(Math.sin(n.t * 1.3) * 0.12, n.t * 0.3, Math.sin(n.t * 1.1) * 0.16); if (n.won < 0) look(kid, bunch.position.x, Z + 1.5);
    } };
  },
  taxi: () => {
    const car: Parked = { x: MID, y: 0, z: 10.8, turn: -Math.PI / 2, lean: 0, hop: 0, k: 1 }, man = guest(3, 1.12), pump = thing(dye(cyl(0.07, 0.07, 0.8, 8).translate(0, 0.4, 0), 0xe23a2a), dye(cyl(0.24, 0.26, 0.08, 10).translate(0, 0.04, 0), 0x3a3f55), dye(block(0.5, 0.08, 0.08, [0, 0.86, 0]), 0x3a3f55)); let flat = 0.15;
    return { props: [pump], guests: [man], car, play: (n) => {
      flat += (0.15 * Math.max(0, 1 - n.taps / 3) - flat) * Math.min(1, n.dt * 8); const push = n.tap < 0.5 && n.taps > 0 ? Math.sin(n.tap * 12.6) : 0, off = n.won < 0 ? 0 : Math.max(0, n.won - 1.3);
      car.lean = flat; car.y = -flat * 0.35; car.hop = Math.max(0, push) * 0.12; car.x = MID - off * off * 5; car.k = Math.max(0, 1 - Math.max(0, off - 0.8) * 2.5);
      man.x = -0.4; man.z = 11.2; man.h = 1.12 * (1 - ease((n.won - 0.8) / 0.4)); look(man, car.x, 11); pump.position.set(-0.9, 0.02, 11.75); pump.scale.set(1, 1 - Math.max(0, push) * 0.3, 1);
    } };
  },
  busker: (Z) => {
    const man = guest(6, 1.2), guitar = thing(dye(cyl(0.3, 0.3, 0.14, 14).rotateX(Math.PI / 2).translate(-0.12, 0, 0), 0xd88a3a), dye(cyl(0.23, 0.23, 0.14, 14).rotateX(Math.PI / 2).translate(0.2, 0.03, 0), 0xd88a3a), dye(cyl(0.09, 0.09, 0.16, 10).rotateX(Math.PI / 2), 0x3a2018), dye(block(0.75, 0.07, 0.07, [0.72, 0.06, 0]), 0x5a3420), dye(block(0.2, 0.12, 0.07, [1.12, 0.07, 0]), 0x3a2018)), hat = hatShape();
    const note = (c: number): THREE.Mesh => thing(dye(ball(0.17, [0, 0, 0], 8, 6, [1.2, 0.85, 0.5]), c), dye(block(0.06, 0.62, 0.06, [0.17, 0.32, 0]), c), dye(block(0.28, 0.12, 0.06, [0.28, 0.58, 0]), c)), notes = [0xffc02e, 0xff6a4a, 0x38c8d8, 0x8ad84a].map(note);
    man.x = -2.6; man.z = Z; man.hold = Hold.Play; hat.position.set(-1.5, 0.62, Z + 0.6); hat.rotation.x = Math.PI;
    return { props: [guitar, hat, ...notes], guests: [man], car: null, play: (n) => {
      const face = Math.PI / 4 + Math.sin(n.t * 1.4) * 0.3; if (man.greet <= 0) man.face = face; man.y = 0.2 + Math.abs(Math.sin(n.t * 4.5)) * 0.07; guitar.position.set(man.x + Math.sin(face) * 0.42, man.y + 1.12, man.z + Math.cos(face) * 0.42); guitar.rotation.set(0, face, 0.32 + Math.sin(n.t * 9) * 0.04);
      const many = n.won < 0 ? 0.6 : 1.2; notes.forEach((o, i) => { const k = (n.t * 0.42 + i / notes.length) % 1; o.position.set(man.x + Math.sin(k * 7 + i * 2) * 0.7 + (i - 1.5) * 0.35, 2.6 + k * 2.6, man.z); o.rotation.set(0, Math.PI / 4, Math.sin(k * 9 + i) * 0.3); o.scale.setScalar(many * Math.sin(k * Math.PI)); });
    } };
  },
  wallet: (Z) => {
    const owner = guest(1, 1.12), wallet = thing(dye(block(0.72, 0.16, 0.52, [0, 0.08, 0]), 0xa8582c), dye(block(0.72, 0.05, 0.05, [0, 0.12, 0.27]), 0xe0a048), dye(block(0.56, 0.06, 0.3, [0.06, 0.18, -0.18]), 0x5cc06a), dye(ball(0.06, [0.24, 0.17, 0.2], 6, 5), 0xffd23f)); owner.h = 0; owner.x = 0.2; owner.z = Z;
    return { props: [wallet], guests: [owner], car: null, play: (n) => {
      const k = n.t % 2.2, up = k < 0.5 ? Math.sin((k / 0.5) * Math.PI) * 0.35 : 0, lift = ease(n.won / 0.5), give = ease((n.won - 1.2) / 0.5); if (n.won >= 0) { owner.h = 1.12 * ease(n.won / 0.3); if (n.won < 1.2) run(owner, mix(0.2, -1.4, ease(n.won / 1.1)), Z, n.dt, 14); else { owner.pace = 0; if (n.won < 1.2 + n.dt) owner.hello(); } }
      wallet.position.set(mix(-2.8, owner.x - 0.35, give), 0.22 + up * (1 - lift) + lift * 1.6 - give * 0.7, mix(Z, owner.z + 0.35, give)); wallet.rotation.set(0.5 * lift, 0.5 + n.t * lift * (1 - give) * 3, up * 0.3); wallet.scale.setScalar(mix(1.5, 0.9, give));
    } };
  },
  boxes: () => {
    const rider = guest(3, 1.12), wheel = (x: number): Parts => [dye(new THREE.TorusGeometry(0.42, 0.055, 6, 18).translate(x, 0.47, 0), 0x2a2d40), dye(cyl(0.07, 0.07, 0.14, 8).rotateX(Math.PI / 2).translate(x, 0.47, 0), 0xd0d4e0)], tube = (a: [number, number, number], b: [number, number, number]): THREE.BufferGeometry => dye(strut(a, b, 0.055, 0.055, 6), 0x18b0a0);
    const bike = thing(...wheel(-0.8), ...wheel(0.75), tube([-0.8, 0.47, 0], [-0.5, 1.15, 0]), tube([-0.5, 1, 0], [0.25, 0.95, 0]), tube([-0.42, 0.95, 0], [0.1, 0.42, 0]), tube([0.1, 0.42, 0], [0.3, 1.05, 0]), tube([0.1, 0.42, 0], [0.75, 0.47, 0]), dye(block(0.9, 0.08, 0.6, [0.85, 1.02, 0]), 0x3a3f55), dye(block(0.08, 0.08, 0.8, [-0.56, 1.22, 0]), 0x2a2d40));
    const stack = [0xe0a868, 0xd09050, 0xe8b878, 0xc88848, 0xf0c488].map((c, i) => thing(dye(block(0.86 - i * 0.05, 0.5, 0.78 - i * 0.04, [0, 0.25, 0]), c), dye(block(0.16, 0.51, 0.8 - i * 0.04, [0, 0.25, 0]), 0xfff0d0))); let sway = 1; const at = { x: -1, z: 11.05 };
    return { props: [bike, ...stack], guests: [rider], car: null, play: (n) => {
      sway += (Math.max(0, 1 - n.taps / 3) - sway) * Math.min(1, n.dt * 5); const off = n.won < 0 ? 0 : Math.max(0, n.won - 1.4), x = at.x - off * off * 4, tip = n.lost < 0 ? 0 : ease(n.lost / 0.8), tilt = Math.sin(n.t * 2.1) * 0.09 * sway;
      bike.position.set(x, 0.05, at.z); bike.rotation.set(tilt, 0, 0); rider.x = x - 0.05; rider.z = at.z - (off ? 0.02 : 0.42); rider.y = off ? 0.42 : 0.05; rider.hold = Hold.Play; rider.pace = off ? 7 : 0; if (rider.greet <= 0) rider.face = -Math.PI / 2;
      let lean = 0; stack.forEach((b, i) => { lean += Math.sin(n.t * 2.1 + i * 0.35) * 0.1 * sway; const fall = Math.min(1, tip * (1 + i * 0.1)); b.position.set(x + 0.85 + lean * 0.8 * (i + 1) * 0.6 + fall * (0.5 + i * 0.45), mix(1.06 + i * 0.5, 0.05, fall * fall), at.z + fall * 0.3 * (i % 2 ? 1 : -1)); b.rotation.set(tilt, 0, -lean * 0.7 - fall * (i % 2 ? 1.57 : 3.14)); });
    } };
  },
  hat: (Z) => {
    const hat = hatShape(), owner = guest(0, 1.15); let at = 0; hat.scale.setScalar(1.35);
    return { props: [hat], guests: [owner], car: null, play: (n) => {
      if (n.won < 0) at += n.dt * (n.taps && n.tap < 1.1 ? 2.3 : 0.9); const x = MID + Math.sin(at) * 3.4, hop = Math.abs(Math.sin(n.t * 3.1)), on = ease(n.won / 0.6), gone = n.lost < 0 ? 0 : n.lost * n.lost * 4;
      if (n.won < 0) run(owner, MID + Math.sin(at - 0.45) * 3.4, Z, n.dt, 15); else owner.pace = 0; if (n.won < 0) hat.position.set(x + gone, 0.45 + hop * 1.5 + gone, Z); else hat.position.lerp(AIM.set(owner.x, owner.top.y - 0.34 * owner.h, owner.z), on);
      hat.rotation.set(n.t * 3 * (1 - on) * (n.won < 0 ? 1 : 0), 0.3, Math.sin(n.t * 4) * 0.5 * (1 - on)); hat.scale.setScalar(mix(1.35, 0.92, on));
    } };
  },
  kitten: () => {
    const cat = guest(CAT, 1.15), lady = guest(5, 1.12), LAMP = [-3, 5.4, 9.7] as const; lady.x = -2.1; lady.z = 11;
    return { props: [], guests: [cat, lady], car: null, play: (n) => {
      const k = ease(n.won / 0.75); cat.x = mix(LAMP[0], lady.x + 0.75, k); cat.z = mix(LAMP[2], 11.1, k); cat.y = mix(LAMP[1], 0.2, k) + Math.sin(k * Math.PI) * 1.2; cat.pace = k > 0 && k < 1 ? 16 : 0; if (cat.greet <= 0) cat.face = Math.PI / 4 + Math.sin(n.t * 1.6) * 0.7;
      if (n.won < 0) { look(lady, LAMP[0], LAMP[2]); if (n.lost < 0 && n.t % 2.8 < n.dt) lady.hello(); }
    } };
  },
  gull: (Z) => {
    const bird = guest(BIRD, 2.3), man = guest(7, 1.15), fries = thing(dye(new THREE.CylinderGeometry(0.26, 0.18, 0.42, 4).rotateY(Math.PI / 4), 0xe8352a), ...[-0.12, -0.04, 0.04, 0.12, 0].map((x, i) => dye(block(0.06, 0.4 + (i % 2) * 0.1, 0.06, [x, 0.3, (i % 3) * 0.07 - 0.07]), 0xffd23f))); man.x = MID; man.z = Z; bird.fly = 1; let ph = 0, up = 1; fries.scale.setScalar(1.25);
    return { props: [fries], guests: [bird, man], car: null, play: (n) => {
      ph += n.dt * 1.7; up += ((n.taps && n.tap < 1.3 && n.won < 0 ? 1.9 : 1) - up) * Math.min(1, n.dt * 5); const r = 1.9, x = MID + Math.cos(ph) * r, z = Z + Math.sin(ph) * 0.9, y = 1.9 + up * 1.4 + Math.sin(n.t * 2.3) * 0.35, go = Math.max(0, n.won, n.lost), drop = ease(n.won / 0.7);
      bird.x = x + go * go * 2; bird.z = z - go * go * 3; bird.y = y + go * go * 3; if (bird.greet <= 0) bird.face = Math.atan2(-Math.sin(ph) * r, Math.cos(ph) * 0.9) + (go ? 1 : 0); bird.greet = 0;
      fries.position.set(mix(bird.x, man.x + 0.5, drop), mix(bird.y - 0.35, 1.45, drop), mix(bird.z, man.z + 0.4, drop)); fries.rotation.set(0, n.t, Math.sin(n.t * 6) * 0.25 * (1 - drop)); if (n.won < 0) { look(man, x, z + 2); if (n.lost < 0 && n.t % 2.6 < n.dt) man.hello(); }
    } };
  },
  ball: (Z) => {
    const kids = [guest(0, 0.76), guest(2, 0.72)], toy = new THREE.Mesh(dye(new THREE.SphereGeometry(0.62, 18, 12), 0xffffff), PLAIN), c = toy.geometry.attributes['color'] as THREE.BufferAttribute, p = toy.geometry.attributes['position'] as THREE.BufferAttribute, ink = new THREE.Color();
    for (let i = 0; i < p.count; i++) { ink.setHex(Math.abs(p.getY(i)) > 0.57 ? 0xffffff : [0xff4a3a, 0xffffff, 0x2f9fe8, 0xffffff, 0xffc02e, 0xffffff][Math.floor((Math.atan2(p.getZ(i), p.getX(i)) / Math.PI + 1) * 2.999)]!); c.setXYZ(i, ink.r, ink.g, ink.b); } let at = 0;
    return { props: [toy], guests: kids, car: null, play: (n) => {
      if (n.won < 0) at += n.dt * (n.taps && n.tap < 1.2 ? 2.4 : 0.8); const x = MID + Math.sin(at) * 3.2, big = n.tap < 1.2 && n.taps ? 1.6 : 1, back = ease(n.won / 0.8);
      toy.position.set(mix(x, -3.4, back), 0.82 + Math.abs(Math.sin(n.t * 2.8)) * 1.9 * big * (n.won > 0.8 ? 0.35 : 1), Z); toy.rotation.set(0.4, 0, -x * 1.4 - n.t * 0.4);
      kids.forEach((k, i) => { if (n.won < 0) run(k, MID + Math.sin(at - 0.42 - i * 0.24) * 3.2, Z - 0.5 + i * 0.4, n.dt, 16); else { k.pace = 0; k.x += (-4.6 + i * 2.6 - k.x) * Math.min(1, n.dt * 5); look(k, toy.position.x, Z); } });
    } };
  },
  bottle: (Z) => {
    const glassy = 0x4ac8a0, bottle = thing(dye(turned([[0, 0], [0.24, 0.02], [0.26, 0.1], [0.26, 0.62], [0.1, 0.86], [0.1, 1.1], [0.13, 1.12], [0.13, 1.18], [0, 1.18]], 14), glassy), dye(cyl(0.262, 0.262, 0.34, 14).translate(0, 0.36, 0), 0xfff2d0)), cork = thing(dye(cyl(0.09, 0.075, 0.2, 9), 0xb87838)), letter = thing(dye(block(1, 0.72, 0.03, [0, 0, 0]), 0xfff2d0), ...[0.18, 0.04, -0.1].map((y) => dye(block(0.7, 0.045, 0.035, [0, y, 0.005]), 0x6a4a30)), dye(block(0.26, 0.05, 0.035, [0.2, -0.24, 0.005]), 0xc0342a));
    return { props: [bottle, cork, letter], guests: [], car: null, play: (n) => {
      const pop = ease(n.won / 0.5), nudge = n.taps && n.tap < 0.6 ? Math.sin(n.tap * 26) * 0.3 * (1 - n.tap / 0.6) : 0, roll = Math.sin(n.t * 1.7) * 0.16 + nudge; bottle.position.set(-2 + roll * 0.4, mix(0.42, 0.22, pop), Z); bottle.scale.setScalar(1.35); bottle.rotation.set(0, 0.5, mix(1.25 + roll, 0, pop));
      cork.scale.setScalar(1.35); if (n.won < 0) { cork.position.set(0, 1.24, 0).multiplyScalar(1.35).applyEuler(bottle.rotation).add(bottle.position); cork.rotation.copy(bottle.rotation); } else { cork.position.x += n.dt * 2.4; cork.position.y = Math.max(0.3, 1.9 + n.won * 5 - n.won * n.won * 7); cork.rotation.z += n.dt * 12; }
      const open = ease((n.won - 0.35) / 0.6); letter.position.set(-2, 1.6 + open * 1.5 + Math.sin(n.t * 2) * 0.06, Z); letter.rotation.set(-0.2, Math.PI / 4, Math.sin(n.t * 1.5) * 0.05); letter.scale.set(1.5 * open + 0.001, 1.5 * open + 0.001, 1);
    } };
  },
};
const AIM = new THREE.Vector3();
/** A yellow ring on the ground says: here is something you can do. */
const RING = new THREE.RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2), GOLD = new THREE.MeshBasicMaterial({ color: 0xffc93c, transparent: true, depthWrite: false });
const STAYS = 5.2, LEAVES = 1.6;

/** One street moment while it is there: the people and things in it, and where to tap. */
export class StreetMoment {
  readonly root = new THREE.Group();
  readonly guests: Body[]; readonly car: Parked | null;
  /** The middle of it all, and the point over everybody's head where a bubble goes. */
  readonly at = new THREE.Vector3(); readonly top = new THREE.Vector3();
  private readonly now: Now = { t: 0, dt: 0, tap: 99, taps: 0, won: -1, lost: -1 }; private readonly scene: Scene; private readonly ring = new THREE.Mesh(RING, GOLD); private readonly sizes: { b: Body; h: number }[]; private readonly box = new THREE.Box3();
  constructor(readonly id: MomentId, here: CityId) {
    this.scene = SCENES[id](FRONT[here]); this.guests = this.scene.guests; this.car = this.scene.car; this.ring.renderOrder = 2; this.root.add(this.ring, ...this.scene.props); this.sizes = this.guests.map((b) => ({ b, h: b.h })); for (const p of this.scene.props) p.frustumCulled = false; this.tick(0);
  }
  /** You can still do something about it. */
  get open(): boolean { return this.now.won < 0 && this.now.lost < 0; }
  /** It has played to the end, and nobody is left. */
  get over(): boolean { return this.now.won > STAYS || this.now.lost > LEAVES; }
  tap(caught: boolean): void { if (!this.open) throw new Error(`"${this.id}" is already over`); this.now.tap = 0; this.now.taps++; if (caught) { this.now.won = 0; for (const b of this.guests) b.hello(); } }
  miss(): void { this.now.lost = 0; }
  tick(dt: number): void {
    const n = this.now; n.dt = dt; n.t += dt; n.tap += dt; if (n.won >= 0) n.won += dt; if (n.lost >= 0) n.lost += dt; this.scene.play(n);
    // Everything grows in at the start and shrinks away at the end, so nobody appears out of thin air.
    const k = ease(n.t / 0.45) * (1 - ease((n.won - STAYS + 0.5) / 0.5)) * (1 - ease((n.lost - LEAVES + 0.6) / 0.6)); this.root.scale.setScalar(1); for (const p of this.scene.props) p.visible = k > 0.02; for (const { b } of this.sizes) b.whole = k; if (this.car) this.car.k = Math.min(this.car.k, k);
    this.box.makeEmpty(); for (const b of this.guests) if (b.h > 0.1) this.box.expandByPoint(AIM.set(b.x, b.y, b.z)).expandByPoint(AIM.set(b.x, b.y + b.h * 1.9, b.z)); const first = this.scene.props[0]; if (first && this.id !== 'taxi') this.box.expandByPoint(first.position); if (this.car) this.box.expandByPoint(AIM.set(this.car.x + 1.6, 0, this.car.z)).expandByPoint(AIM.set(this.car.x - 1.6, 2, this.car.z));
    const { min, max } = this.box; this.at.set((min.x + max.x) / 2, (min.y + Math.min(max.y, 3.4)) / 2, (min.z + max.z) / 2); this.top.set(this.at.x, Math.min(max.y, 5) + 0.7, this.at.z);
    const beat = (n.t * 0.8) % 1, wide = Math.max(1.5, (max.x - min.x) / 2 + 0.9); this.ring.visible = this.open; this.ring.position.set(this.at.x, 0.27, this.at.z); this.ring.scale.set(wide * (1 + beat * 0.25), 1, Math.min(1.5, wide) * (1 + beat * 0.25)); GOLD.opacity = (1 - beat) * 0.95;
  }
  dispose(): void { for (const p of this.scene.props) p.geometry.dispose(); }
}
