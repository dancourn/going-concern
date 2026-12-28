import * as THREE from 'three';
import type { Living, Look, Mood } from './figures';
import { seeded } from './textures';

// How somebody behaves while they stand in front of you: they breathe, blink, look around, shift their weight, talk with their hands and show what they think.

interface Limb { upper: THREE.Bone; fore: THREE.Bone; /** Where the upper arm and the forearm point when nobody moves them. */ up: THREE.Vector3; low: THREE.Vector3; wrist: THREE.Vector3; elbow: THREE.Vector3 }
export interface Body {
  root: THREE.Group; chest: THREE.Bone; head: THREE.Bone; limbs: Limb[]; balls: THREE.Group[]; under: THREE.Object3D[];
  /** 0 is open, 1 is shut. */
  blink(k: number): void;
  /** Raises the eyebrows, and tilts them: worried is above zero, stern below. */
  brow(up: number, tilt: number): void;
  /** From grim (-1) to beaming (1), and how wide open it is right now. */
  mouth(smile: number, speak: number): void;
}
type Face = [smile: number, up: number, tilt: number, lid: number, nod: number];
const FACES: Record<Mood, Face> = { calm: [0, 0, 0, 0, 0], happy: [0.75, 0.9, 0.12, 0.05, -0.05], cross: [-0.8, -0.95, -0.95, 0.12, 0.07], worried: [-0.55, 0.75, 1, -0.02, 0.03] };
const HIP = 1.0;
const toward = (v: number, goal: number, speed: number, dt: number): number => v + (goal - v) * (1 - Math.exp(-speed * dt));
const bump = (t: number, from: number, long: number): number => { const u = (t - from) / long; return u <= 0 || u >= 1 ? 0 : Math.sin(u * Math.PI) ** 2; };

export function acting(id: Living, look: Look, body: Body): { live(t: number, dt: number, calm: boolean): void; react(mood: Mood): void; talk(on: boolean): void } {
  const rnd = seeded(id.length * 31 + id.charCodeAt(0) * 7 + id.charCodeAt(2)), { chest, head, limbs, balls, under } = body, q = new THREE.Quaternion(), still = new THREE.Quaternion(), neck = head.position.clone();
  /** Cheerful people move more. */
  const energy = 0.75 + 0.45 * Math.max(0, look.curve);
  // What an arm can do depends on where it already is: hanging down, held out, folded in front, or on the hip.
  const arms = limbs.map(({ upper, fore, up, low, wrist, elbow }, n) => {
    const s = n ? -1 : 1, held = wrist.y > elbow.y, hangs = !held && Math.abs(wrist.x) > Math.abs(elbow.x) * 0.85, clasped = !held && !hangs && wrist.z > 0.12;
    const to = held ? low.clone().add(new THREE.Vector3(s * 0.12, 0.34, -0.05)) : hangs ? new THREE.Vector3(s * 0.34, 0.95, 0.62) : clasped ? low.clone().add(new THREE.Vector3(0, 0.62, 0.08)) : low.clone(), out = hangs ? up.clone().add(new THREE.Vector3(s * 0.22, 0, -0.05)) : clasped ? up.clone().add(new THREE.Vector3(s * 0.04, 0, 0.12)) : up.clone();
    return { upper, fore, bend: new THREE.Quaternion().setFromUnitVectors(low, to.normalize()), swing: new THREE.Quaternion().setFromUnitVectors(up, out.normalize()), axis: new THREE.Vector3(1, 0, s * 0.25).normalize(), s, held, hangs, clasped, k: 0, goal: 0 };
  });
  const free = arms.filter((a) => a.hangs || a.held);
  let now = 0, mood: Mood = 'calm', since = -99, told: boolean | null = null, blinkAt = 1.3, lookAt = 2.2, lookEnd = 0, shiftAt = 3, shift = 0, lean = 0, gx = 0, gy = 0, wantX = 0, wantY = 0, handAt = 0.55, handEnd = 0, voice = 0;
  const shown: Face = [0, 0, 0, 0, 0];

  const live = (t: number, dt: number, calm: boolean): void => {
    now = t; const talking = told ?? (t > 0.7 && t < 5.2), hello = bump(t, 0.15, 1.5), soft = calm ? 0.25 : 1;
    // The face: whatever they feel, over the face they were born with. It wears off.
    const fade = Math.min(1, Math.max(0, 1 - (t - since - 3.2) / 1.2)), want = FACES[mood]; for (let i = 0; i < 5; i++) shown[i] = toward(shown[i]!, want[i]! * fade, 7, dt);
    const [smile, up, tilt, lid, nod] = shown;
    if (t > blinkAt + 0.12) blinkAt = t + (rnd() < 0.18 ? 0.22 : 2 + rnd() * 3.4);
    body.blink(Math.min(1, Math.max(lid, 1 - Math.abs(t - blinkAt) / 0.085, 0))); const squint = 0.86 - 0.16 * Math.max(0, smile + hello * 0.5) - 0.08 * lid; for (const o of under) o.rotation.x = squint;
    // The voice comes in phrases, and every phrase in syllables.
    const phrase = talking ? Math.min(1, Math.max(0, Math.sin(t * 1.45 + 0.9) * 2 + 1.5)) : 0; voice = toward(voice, phrase * Math.max(0, 0.45 + 0.4 * Math.sin(t * 13.1) + 0.35 * Math.sin(t * 8.3 + 1)), 22, dt); body.mouth(smile + hello * 0.35, Math.min(1, voice));
    const stress = calm ? 0 : phrase * Math.sin(t * 3.3) * Math.sin(t * 2.1 + 1); body.brow(up + hello * 0.8 + Math.max(0, stress) * 0.5 * energy, tilt);
    // Eyes jump, and the head follows a little later. Mostly they look at you.
    if (t > lookAt) { const away = rnd() < (talking ? 0.4 : 0.6); wantX = away ? (rnd() < 0.5 ? -1 : 1) * (0.2 + rnd() * 0.22) : 0; wantY = away ? (rnd() - 0.6) * 0.24 : 0; lookEnd = t + 0.5 + rnd() * 0.8; lookAt = lookEnd + 1.6 + rnd() * 2.6; } if (t > lookEnd) wantX = wantY = 0;
    gx = toward(gx, wantX, 26, dt); gy = toward(gy, wantY, 26, dt);
    if (!calm && t > shiftAt) { shift = (rnd() - 0.5) * 2; shiftAt = t + 3.5 + rnd() * 4; } lean = toward(lean, shift, 1.6, dt);
    const slow = (a: number, b: number): number => Math.sin(t * a + b) * soft, turn = -0.13 + slow(0.37, 0) * 0.07 + gx * 0.42 * soft + stress * 0.05 * energy, dip = 0.015 + slow(0.5, 0) * 0.02 - gy * 0.25 * soft + nod + (calm ? 0 : phrase * Math.sin(t * 5.2) * 0.02 * energy + bump(t, 0.35, 0.8) * 0.09), tip = slow(0.28, 0) * 0.03 - lean * 0.045 + hello * 0.07 * soft + stress * 0.03;
    head.rotation.set(dip, turn, tip); for (const o of balls) o.rotation.set(-gy * 0.9 - dip * 0.5, gx - (turn + body.root.rotation.y) * 0.55, 0);
    // Breathing lifts the chest, and the weight goes from one leg to the other.
    const breath = Math.sin(t * 1.55); chest.scale.set(1 + breath * 0.004, 1 + breath * 0.0035, 1 + breath * 0.009); const roll = lean * 0.026 + slow(0.45, 2) * 0.006, twist = lean * 0.05 + stress * 0.035 * energy + hello * 0.05 * soft; chest.rotation.set(calm ? 0 : hello * 0.03, twist, roll); chest.position.set(Math.sin(roll) * HIP, HIP * (1 - Math.cos(roll)), 0); head.position.y = neck.y + breath * 0.0018;
    // Hands: a gesture for a phrase, then down again.
    if (t > handAt) { if (calm) handAt = Infinity; else if (talking || rnd() < 0.3) { const one = free.length > 1 && rnd() < 0.55 ? free[Math.floor(rnd() * free.length)] : null; for (const a of arms) a.goal = one && a !== one ? 0.12 : 1; handEnd = t + 1.3 + rnd() * 1.5; handAt = handEnd + (talking ? 0.5 + rnd() : 3 + rnd() * 4); } else handAt = t + 3; } if (t > handEnd) for (const a of arms) a.goal = 0;
    for (const a of arms) {
      a.k = toward(a.k, a.goal, a.goal ? 6 : 3.4, dt); const k = a.k * (a.hangs ? 0.92 : Math.min(1, energy)), beat = a.k * (Math.sin(t * 7.4 + a.s) * 0.6 + Math.sin(t * 4.1) * 0.5) * (a.clasped ? 0.07 : a.held || a.hangs ? 0.13 : 0.02) * energy;
      a.upper.quaternion.copy(still).slerp(a.swing, k); a.fore.quaternion.copy(still).slerp(a.bend, k).premultiply(q.setFromAxisAngle(a.axis, -beat - (a.held && !calm ? Math.sin(t * 0.9 + a.s) * 0.04 : 0)));
    }
  };
  return { live, react: (next) => { mood = next; since = now; handAt = Math.min(handAt, now + 0.1); }, talk: (on) => { told = on; if (on) handAt = Math.min(handAt, now + 0.2); } };
}
