import * as THREE from 'three';
import type { CharacterId } from '../content/cast';
import type { Outfit } from '../sim/types';
import { roomLight, setRims, type Air } from './cinema';
import { figure, type Figure, type Mood } from './figures';
import { Behind, cutout } from './lens';
import { LOWSIDE, type LowsideId } from './lowside';
import { SEASIDE, fuse, type Edge, type Kit, type SeasideId } from './seaside';
import { bokeh, canvas, glow, puff, seeded, texture } from './textures';

export type SetId = LowsideId | SeasideId;
/** Where each character receives you. */
export const HOME: Record<CharacterId | Outfit, SetId> = {
  'you-wrinkled': 'alley', 'you-pressed': 'office', 'you-tailored': 'penthouse', 'you-linen': 'terrace',
  morty: 'attic', marge: 'office', gil: 'office', lorraine: 'office', penelope: 'bank', chip: 'penthouse', zane: 'loft', priya: 'office', brenda: 'penthouse',
  sal: 'counter', toni: 'alley', bloom: 'counter', kiki: 'counter', dev: 'counter', rudy: 'alley', edna: 'counter', gus: 'counter', dale: 'alley', quill: 'office', delphine: 'studio',
  nell: 'ferry', skip: 'boardbar', coco: 'boardbar', sterling: 'terrace', bea: 'boardbar', june: 'alley',
};
const ROOMS = { ...LOWSIDE, ...SEASIDE };
/** Everybody's eyes are this high, short or tall, so shelves and horizons always meet the face in the same place. Their feet are never seen. */
const EYES = 1.62;
/** The lens. It takes in this much height for every metre of distance. */
const FOV = 34, VIEW = 2 * Math.tan((FOV * Math.PI) / 360);

/** One scene with somebody in it. The room is one picture, out of focus; the person stands in front of it in light of their own; and something is always in the way at the edge. */
export class StageSet {
  private readonly room = new THREE.Scene(); private readonly front = new THREE.Scene();
  /** What the graphics programs are made for next: first the room, and once that has been photographed, the person. */
  scene = this.room;
  readonly exposure = 1;
  readonly air: Air;
  /** Down to here, as a share of the screen's height, the bar with your money is in the way. */
  bar = 0.095;
  private readonly person: Figure | null; private readonly behind = new Behind(this.room); private readonly tool = new THREE.Group();
  private readonly motes: THREE.Points; private readonly moves: ((t: number) => void)[] = []; private readonly edges: { thing: THREE.Object3D; how: Edge; card: THREE.Mesh; shot: THREE.WebGLRenderTarget | null }[] = [];
  private readonly tilt: number; private readonly bounce: THREE.Color;
  private t = 0; private free = 0; private readonly mid: number; private readonly tall: number;
  private readonly eye = new THREE.Vector3(); private readonly aim = new THREE.Vector3(); private readonly side = new THREE.Vector3(); private readonly up = new THREE.Vector3(); private readonly back = new THREE.Vector3();
  private bounced: THREE.WebGLRenderTarget | null = null; private renderer: THREE.WebGLRenderer | null = null;

  constructor(id: SetId, who: CharacterId | Outfit, env: THREE.Texture, private readonly calm: boolean) {
    const s = this.room, rnd = seeded(who.length * 13 + id.length); s.environment = env;
    const lights: THREE.SpotLight[] = [], cloudy = texture(puff(), true), round = texture(bokeh(), true), plain = texture(canvas(4, 4, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 4, 4); }), true);
    const spot = (color: number, power: number, from: [number, number, number], to: [number, number, number], angle: number, soft = 0.7, shadow = false): THREE.SpotLight => { const l = new THREE.SpotLight(color, power, 24, angle, soft, 1.5); l.position.set(...from); l.target.position.set(...to); if (shadow) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0008; l.shadow.normalBias = 0.02; l.shadow.radius = 4; } lights.push(l); s.add(l, l.target); return l; };
    const sky = new THREE.HemisphereLight(0xe4ecff, 0x8a7468, 0.8), wash = new THREE.DirectionalLight(0xfff4ea, 0); wash.position.set(2.3, 2.9, 3.1); wash.target.position.set(0, 1.4, 0); s.add(sky, wash, wash.target);
    const kit: Kit = {
      scene: s, rnd, who, spot,
      add: (g, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; s.add(o); return o; },
      point: (color, power, x, y, z, reach = 9) => { const l = new THREE.PointLight(color, power, reach, 1.8); l.position.set(x, y, z); s.add(l); return l; },
      sun: (color, power, from, to, angle) => { const l = spot(color, power, from, to, angle, 0.35, true); l.decay = 0; l.distance = 0; l.map = plain; l.shadow.camera.near = 1; l.shadow.normalBias = 0.04; l.shadow.autoUpdate = false; l.shadow.needsUpdate = true; },
      fill: (above, below, power) => { sky.color.set(above); sky.groundColor.set(below); sky.intensity = power; },
      orbs: (n, colors, z, wide, high, size, y0 = 0) => { for (let i = 0; i < n; i++) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: round, color: new THREE.Color(colors[i % colors.length]!).multiplyScalar(0.8 + rnd() * 0.8), blending: THREE.AdditiveBlending, depthWrite: false })), bright = 0.25 + rnd() * 0.5, late = rnd() * 6; o.position.set((rnd() - 0.5) * wide, y0 + rnd() * high, z - rnd() * 4); o.scale.setScalar(size * (0.5 + rnd() * 0.8)); s.add(o); kit.move((t) => { o.material.opacity = bright * (0.85 + Math.sin(t * 0.8 + late) * 0.15); }); } },
      floor: (m) => { kit.add(new THREE.PlaneGeometry(26, 26), m, 0, 0, 0, -Math.PI / 2); },
      move: (f) => { f(0); if (!calm) this.moves.push(f); },
      puff: (color) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudy, color, transparent: true, depthWrite: false })); s.add(o); return o; },
      edge: (thing, how) => { thing.position.set(0, EYES, 0.9); thing.visible = false; const card = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); card.renderOrder = 10; card.frustumCulled = false; this.front.add(card); this.edges.push({ thing, how, card, shot: null }); },
    };
    const made = ROOMS[id](kit); fuse(s); this.tilt = made.tilt; this.bounce = new THREE.Color(made.bounce); s.environmentIntensity = made.env; s.background = this.bounce;
    // Rooms by the sea were lit for a stronger lens than this one.
    if (id in SEASIDE) { wash.intensity = 2.35; for (const l of lights) { l.intensity = Math.min(l.castShadow ? 34 : 13, l.intensity * 0.22); l.color.lerp(new THREE.Color(0xffffff), 0.7); } }
    if (!lights.some((l) => l.castShadow)) throw new Error(`The ${id} has no main light`);

    // A person is lit like in a film: a big soft lamp beside the camera, a weak cool one opposite, the room's own light all around, and two bright ones behind that draw the edge.
    this.person = who === 'morty' ? null : figure(who); const f = this.front;
    const key = new THREE.SpotLight(0xfff0de, 11.5, 12, 0.24, 1, 1.2); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.012; key.shadow.radius = 9; key.shadow.camera.near = 0.8; key.position.set(1.8, EYES + 1.3, 2.5); key.target.position.set(0, EYES - 0.12, 0);
    const other = new THREE.DirectionalLight(0xd4e4ff, 0.55); other.position.set(-2.4, EYES + 0.4, 2.2); other.target.position.set(0, EYES, 0); f.add(key, key.target, other, other.target, new THREE.HemisphereLight(0xffffff, 0xd8a890, 0.35), this.behind.screen);
    setRims(made.look.left, made.look.right, 0.8);
    this.air = { light: key, beam: new THREE.Color(made.look.beam).multiplyScalar(0.9), shade: new THREE.Color(made.look.beam).multiplyScalar(0.12), density: made.look.air * 0.25, height: 6, patch: 1.1, reach: 0.22, strength: 0.75 };
    if (this.person) { const p = this.person; p.root.rotation.y = 0.16; p.root.position.y += EYES - p.eyes; f.add(p.root); this.mid = EYES + (p.crown + p.chin) / 2; this.tall = p.crown - p.chin; } else { this.mid = EYES; this.tall = 0.42; this.tongs(); }
    const dust = new Float32Array(180); for (let i = 0; i < 60; i++) dust.set([(rnd() - 0.5) * 3, rnd() * 3, -rnd() * 2.2 + 0.4], i * 3); const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dust, 3)); this.motes = new THREE.Points(dg, new THREE.PointsMaterial({ map: texture(glow(), true), color: made.look.beam, size: 0.022, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })); f.add(this.motes);
  }
  /** What Morty left behind, on its own in the light. */
  private tongs(): void {
    const steel = new THREE.MeshStandardMaterial({ color: 0xd4d6d6, roughness: 0.22, metalness: 1 }), oak = new THREE.MeshStandardMaterial({ color: 0x8a5230, roughness: 0.42 }), blade = new THREE.Shape([new THREE.Vector2(-0.075, 0), new THREE.Vector2(0.075, 0), new THREE.Vector2(0.09, 0.24), new THREE.Vector2(-0.09, 0.24)]);
    for (const x of [-0.045, 0, 0.045]) blade.holes.push(new THREE.Path([new THREE.Vector2(x - 0.011, 0.05), new THREE.Vector2(x + 0.011, 0.05), new THREE.Vector2(x + 0.012, 0.2), new THREE.Vector2(x - 0.012, 0.2)]));
    for (const [g, m, y] of [[new THREE.ExtrudeGeometry(blade, { depth: 0.006, bevelEnabled: false }), steel, 0.04], [new THREE.CylinderGeometry(0.009, 0.009, 0.24, 10), steel, -0.06], [new THREE.CapsuleGeometry(0.021, 0.18, 6, 14), oak, -0.24]] as const) { const o = new THREE.Mesh(g, m); o.position.y = y; o.castShadow = true; this.tool.add(o); }
    this.tool.position.y = EYES; this.front.add(this.tool);
  }

  /** Lets the walls and lamps of the empty room light whoever walks into it, and takes the pictures of what stands in front. */
  photograph(renderer: THREE.WebGLRenderer): void {
    this.renderer = renderer; this.bounced = roomLight(renderer, this.room, EYES);
    for (const e of this.edges) { e.shot = cutout(renderer, this.room, e.thing, e.how.size); (e.card.material as THREE.MeshBasicMaterial).map = e.shot.texture; }
    this.front.environment = this.bounced.texture; this.front.environmentIntensity = 0.7; this.scene = this.front;
  }

  /** Lets the person show how they take something. It fades after a few seconds. */
  react(mood: Mood): void { this.person?.react(mood); }
  /** Whether the person is saying something at the moment. */
  talk(on: boolean): void { this.person?.talk(on); }

  /** `room` is how far down the screen stays clear of the speech bubble. The whole head is always framed between there and the bar. */
  tick(dt: number, cam: THREE.PerspectiveCamera, room: number): void {
    if (this.t === 0) this.free = room; this.t += dt; this.free += (room - this.free) * Math.min(1, dt * 7);
    const { bar, calm, eye, aim } = this, t = this.t, open = Math.max(0.1, this.free - bar), head = Math.min(open * 0.74, 0.115 + open * 0.22), k = calm ? 1 : 1 - Math.exp(-t * 1.1);
    const dist = this.tall / (VIEW * head) + 0.45 * (1 - k), high = VIEW * dist, from = 0.5 - (bar + open * 0.47), aside = -0.045 * high * Math.min(1, cam.aspect), sway = calm ? 0 : t;
    aim.set(aside, this.mid - from * high, 0); eye.set(aside - 0.3 * (1 - k) + Math.sin(sway * 0.22) * 0.05, aim.y + from * high * this.tilt + Math.sin(sway * 0.3) * 0.012, dist);
    cam.fov = FOV; cam.position.copy(eye); cam.lookAt(aim); cam.clearViewOffset(); cam.updateMatrixWorld();
    this.person?.live(t, dt, calm); this.tool.rotation.y = calm ? 0.4 : t * 0.45;
    for (const f of this.moves) f(t);
    if (!calm) { this.motes.rotation.y = Math.sin(t * 0.05) * 0.2; this.motes.position.y = Math.sin(t * 0.2) * 0.12; }
    const near = dist - 0.8, tall = VIEW * near, wide = tall * cam.aspect, { side, up, back } = this; cam.matrixWorld.extractBasis(side, up, back);
    for (const { card, how } of this.edges) { const size = Math.min(how.tall * open * tall, wide * 0.42), x = how.side * (wide / 2 - size * 0.3), y = how.top ? (0.5 - bar * 0.55) * tall - size * 0.36 : (0.5 - this.free) * tall + size * 0.34; card.scale.setScalar(how.side ? size : wide * 1.04); card.position.copy(eye).addScaledVector(back, -near).addScaledVector(side, x + Math.sin(sway * 0.4 + how.size) * size * 0.012).addScaledVector(up, how.side ? y : (0.5 - bar * 0.5) * tall - wide * 0.06); card.quaternion.copy(cam.quaternion); if (!calm) card.rotateZ(Math.sin(sway * 0.7 + how.side) * 0.012); }
    // The room is painted first, and its shadows only once. Then the lamps are handed over to the person.
    const r = this.renderer!; this.behind.draw(r, cam, dist, 0.011); r.shadowMap.needsUpdate = true;
  }
  /** Shows what they think of what you just said. */
  feel(mood: Mood): void { this.person?.react(mood); }
  speak(on: boolean): void { this.person?.talk(on); }
  dispose(): void {
    this.bounced?.dispose(); this.behind.dispose(); this.person?.dispose(); for (const e of this.edges) e.shot?.dispose();
    for (const s of [this.room, this.front]) s.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.LineSegments) o.geometry.dispose(); if ('material' in o) { const m = o.material as THREE.MeshStandardMaterial; m.map?.dispose(); m.dispose(); } if (o instanceof THREE.SpotLight || o instanceof THREE.PointLight) o.dispose(); });
  }
}
