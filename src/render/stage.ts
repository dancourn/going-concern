import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import type { CharacterId } from '../content/cast';
import { sitesIn } from '../content/cities';
import { SITES } from '../content/sites';
import { isOpen, siteOpen, unlocks, type Unlock } from '../content/levels';
import { settings } from '../settings';
import { framed, glass } from '../ui/phone';
import { STORIES } from '../content/news';
import type { CityId, FlowId, Outfit, Shop, SiteId, State } from '../sim/types';
import { lastFlows } from '../sim/books';
import { FLOWS } from '../content/flows';
import { pic } from '../ui/pictures';
import { calendarMonth, trade } from '../sim/market';
import { dress, type Mood } from './figures';
import { AirPass, SmallPass, type Air } from './cinema';
import { HOME, StageSet, type SetId } from './sets';
import { MarketWeather } from './weather';
import { TowTruck } from './truck';
import { Sky, type Light } from './sky';
import type { Cue } from '../audio/sound';
import { Assembly } from './assembly';
import { Works } from './crane';
import { Estate } from './estate';
import { PLOT_AT } from '../content/land';
import { EmptyLot, FORM, PlayerStall, QUEUE, RivalStall, SPOT, Stall, type RivalSite } from './stalls';
import { HALF, PITCH, atOnce, type CityModel } from './city';
import { Bathers, Crowd, Traffic, type Alive } from './life';
import { StreetMoment } from './moments';
import type { MomentId } from '../content/moments';
import { BeachStall } from './beachstalls';
import { PLACES, blockAt, type Place } from './places';
import { Sea } from './sea';
import { Voyage, type Passage, type Shot, type Style } from './voyage';
import { canvas, glow, texture } from './textures';

/** Where the camera is in a film: what it looks at, from where, through which lens, how much of the world fits across the screen, and what time it is. */
export interface View { at: readonly [x: number, y: number, z: number]; turn: number; pitch: number; fov: number; across: number; hour: number }
/** A smooth line through a row of numbers, `k` of the way along. It starts and stops gently. */
function along(p: readonly number[], k: number): number {
  const e = (k * k * (3 - 2 * k) + k) / 2, n = p.length - 1, i = Math.min(n - 1, Math.floor(e * n)), t = e * n - i, a = p[i]!, b = p[i + 1]!, before = p[i - 1] ?? a, after = p[i + 2] ?? b;
  return a + 0.5 * t * (b - before + t * (2 * before - 5 * a + 4 * b - after + t * (3 * (a - b) + after - before)));
}
/** The block the FRÄNK tower stands on. */
const TOWER = '-2,-2';

export type Burst = 'coins' | 'jackpot' | 'dust' | 'sparks';
/** Somebody you tapped, and the shop of yours they are standing near. */
export interface Passerby { body: Alive; near: SiteId | null }
export type StageTap = { kind: 'site'; site: SiteId } | { kind: 'rival' } | { kind: 'moment' } | { kind: 'life'; life: Passerby };
/** `w` and `h` are measured once, when the pin first shows. */
interface Pin { id: string; at: THREE.Vector3; el: HTMLElement; w: number; h: number; dx: number; dy: number; bubble?: { until: number; calls: boolean } }
interface Box { left: number; right: number; top: number; bottom: number }
const GAP = 8, EDGE = 16;
/** How far your finger may miss, in pixels: somebody walking, and something that is happening. How far around a shop people talk about it. */
const REACH = 34, WIDE_REACH = 58, NEAR = 11;
/** Where birds land. */
const PERCHES: Record<CityId, readonly (readonly [number, number])[]> = { lowside: [[6.7, -5.2], [36.6, 24.4], [-24, 36.6], [2, 25], [24.6, -36.4]], costa: [[-5.6, 7], [-4, 24], [36.6, 24], [36, 7.2]] };
/** The free spot closest to where a name tag wants to be: right there, or up against one of the things in its way. It keeps the side it's on unless another is clearly better, so tags don't flicker. */
function nearest(x: number, y: number, tag: { w: number; h: number; dx: number; dy: number }, taken: readonly Box[], w: number, h: number): { x: number; y: number } | null {
  const within = (v: number): number => Math.max(EDGE, Math.min(w - EDGE - tag.w, v)), far = (a: number, b: number): number => Math.abs(a - x) * 1.6 + Math.abs(b - y);
  const xs = [x, x + tag.dx, EDGE, w - EDGE - tag.w, ...taken.flatMap((t) => [t.left - GAP - tag.w, t.right + GAP])].map(within), ys = [y, y + tag.dy, ...taken.flatMap((t) => [t.top - GAP - tag.h, t.bottom + GAP])].filter((b) => b >= 0 && b + tag.h <= h);
  let best: { x: number; y: number } | null = null, least = Infinity;
  for (const a of xs) for (const b of ys) {
    const cost = far(a, b) - (Math.abs(a - within(x + tag.dx)) + Math.abs(b - y - tag.dy) < 1 ? 14 : 0);
    if (cost < least && !taken.some((t) => a < t.right + GAP - 0.5 && a + tag.w > t.left - GAP + 0.5 && b < t.bottom + GAP - 0.5 && b + tag.h > t.top - GAP + 0.5)) { best = { x: a, y: b }; least = cost; }
  }
  return best;
}
interface Bit { alive: boolean; p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; life: number; kind: Burst }

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
/** What you can afford to cross the sea in: the ferry, the liner, and then your own yacht. */
const FLEET: Record<Outfit, Style> = { 'you-wrinkled': 0, 'you-pressed': 0, 'you-tailored': 1, 'you-linen': 2 };
const AFTERNOON = 14.4, NIGHT = 20.9, BITS = 130;
/** How much gets drawn, from everything to very little. `sharp` is dots per point of screen, and an iPhone has 3. A computer or phone that can't keep up moves down one step at a time. */
const DETAIL = [
  { sharp: 2.6, smooth: 4, beams: true, glow: true },
  { sharp: 2, smooth: 4, beams: true, glow: true },
  { sharp: 1.6, smooth: 2, beams: true, glow: true },
  { sharp: 1.25, smooth: 0, beams: false, glow: true },
  { sharp: 1, smooth: 0, beams: false, glow: false },
] as const;
const SIMPLE = 4;
const usd = (n: number): string => `${n < 0 ? '−' : ''}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;

const GRADE = {
  uniforms: { tDiffuse: { value: null }, small: { value: null }, time: { value: 0 }, dark: { value: 0 }, flash: { value: 0 }, tilt: { value: 0 }, soft: { value: 0 }, old: { value: 0 }, was: { value: null }, melt: { value: 0 }, heat: { value: 1 }, seed: { value: 0 }, px: { value: new THREE.Vector2() }, dot1: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse,small,was; uniform float time,dark,flash,tilt,soft,old,melt,heat,seed; uniform vec2 px,dot1; varying vec2 u;
float r(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+time)*43758.5453); }
vec3 at(vec2 o){ return texture2D(tDiffuse,u+o*dot1).rgb; } float lum(vec3 c){ return dot(c,vec3(.3,.59,.11)); }
/* Finds stair steps in the finished picture and blurs along them, never across. Lit windows and signs are too bright for the usual smoothing. */
vec3 clean(){ vec3 m=at(vec2(0.)); float a=lum(at(vec2(-1.,-1.))),b=lum(at(vec2(1.,-1.))),c=lum(at(vec2(-1.,1.))),e=lum(at(vec2(1.,1.))),n=lum(m),lo=min(n,min(min(a,b),min(c,e))),hi=max(n,max(max(a,b),max(c,e))); if(hi-lo<max(.04,hi*.1)) return m;
vec2 v=vec2(c+e-a-b,a+c-b-e); v=clamp(v/(min(abs(v.x),abs(v.y))+max((a+b+c+e)*.03125,.0078)),-4.,4.);
vec3 x=.5*(at(v*-.1667)+at(v*.1667)), y=x*.5+.25*(at(v*-.5)+at(v*.5)); float q=lum(y); return q<lo||q>hi?x:y; }
void main(){ vec2 d=u-.5; float k=dot(d,d), b=max(smoothstep(.27,.6,abs(u.y-.47))*tilt,soft); vec3 c=clean();
if(b>.01){ vec3 s=vec3(0.); float near=log2(max(1.,b*px.x*float(textureSize(small,0).x)*.6)); for(int i=0;i<12;i++){ float a=float(i)*2.4, q=sqrt((float(i)+.5)/12.); s+=textureLod(small,u+vec2(cos(a),sin(a))*q*b*px,near).rgb; } c=mix(c,s/12.,smoothstep(0.,.3,b)); }
/* Dull colors get richer and loud ones are left alone, shadows lean cool and light leans warm, and a soft curve gives it depth. */
float l=dot(c,vec3(.3,.59,.11)), loud=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)); c=mix(vec3(l),c,1.2-.2*smoothstep(.2,.75,loud)); c*=mix(vec3(.96,.995,1.05),vec3(1.025,1.,.965),smoothstep(.05,.7,l)); c=clamp(c,0.,1.); c=mix(c,c*c*(3.-2.*c),.16); c*=1.-k*.26; c+=(r(u)-.5)*.018; c*=1.-soft*.3;
/* An old film: sepia, a flicker, a scratch now and then, and dark corners. */
if(old>0.){ float f=floor(time*13.), g=dot(c,vec3(.3,.59,.11)); vec3 s=mix(vec3(.075,.04,.025),vec3(1.05,.9,.68),smoothstep(-.03,.95,g)); s*=1.+.045*sin(f*7.3); s+=.13*smoothstep(.0016,0.,abs(u.x-fract(sin(f*12.7)*437.)))*step(.6,fract(f*.37)); s+=(r(u+f)-.5)*.075; s*=1.-smoothstep(.16,.62,k*1.35)*.75; c=mix(c,s,old*.92); }
c=mix(c,vec3(1.,.96,.86),flash);
/* The last picture burns away in soft patches, and light leaks in along the edges of them. */
if(melt>0.){ vec3 w=texture2D(was,(u-.5)*(.95+.05*melt)+.5).rgb; float n=.5+.5*sin(u.x*2.3+seed+sin(u.y*2.6+seed*1.7)*1.3)*cos(u.y*2.1-seed+u.x*1.2), q=smoothstep(n*.5,n*.5+.5,1.-melt), burn=4.*q*(1.-q); c=mix(w,c,q); c=1.-(1.-c)*(1.-mix(vec3(1.,.22,.05),vec3(1.,.72,.36),burn)*burn*.72*heat); }
gl_FragColor=vec4(c*(1.-dark),1.); }`,
};

type Shops = Map<SiteId, { key: string; view: Stall }>; type Rivals = Map<SiteId, Stall>;
/** A city that stands ready behind the scenes, in the `wings`, with its stalls and the ship that goes there. */
interface Abroad { model: CityModel; shops: Shops; rivals: Rivals; wings: THREE.Group; trip: Voyage | null }

/** Everything seen through the lens: the city, the sets, the weather and the camera. */
const BUSIEST = 1.5, DOCKED = 0.55;
const CRASH_GLOOM = 0.7, DUSK = 19.1;
const SIREN_RED = new THREE.Color(0xff2a1a), SIREN_BLUE = new THREE.Color(0x2a6aff);

export class Stage {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly cam = new THREE.PerspectiveCamera(24, 1, 0.5, 900);
  private readonly world = new THREE.Scene();
  private readonly sky = new Sky();
  private place: Place; private city: CityModel; private readonly sea = new Sea(); private crossing: Voyage | null = null;
  private readonly traffic = new Traffic();
  private readonly crowd = new Crowd(); private bathers: Bathers; private moment: StreetMoment | null = null;
  private readonly market = new MarketWeather();
  private readonly composer: EffectComposer; private readonly airPass: AirPass; private readonly bloom: UnrealBloomPass; private readonly grade: ShaderPass;
  private readonly envDay: THREE.Texture;
  private readonly shops: Shops = new Map();
  private readonly rivals: Rivals = new Map();
  private readonly pins: Pin[] = [];
  private readonly tweens: { t: number; dur: number; step: (k: number) => void; done: () => void }[] = [];
  private readonly bits: Bit[] = Array.from({ length: BITS }, () => ({ alive: false, p: V(0, 0, 0), v: V(0, 0, 0), r: new THREE.Euler(), w: V(0, 0, 0), life: 0, kind: 'coins' }));
  private readonly coins: THREE.InstancedMesh; private readonly specks: THREE.InstancedMesh; private readonly steamMap: THREE.Texture;
  private readonly weather: THREE.LineSegments; private readonly snow: THREE.Points;
  private readonly flows = new THREE.Group(); private readonly tubes: { m: THREE.ShaderMaterial; id: FlowId }[] = [];
  /** The one payment the player asked about. The others step back. */
  private followed: FlowId | null = null;
  private set: StageSet | null = null;
  private shot: Shot = { at: V(0, 2, 0), turn: Math.PI / 4, pitch: 0.64, dist: 180, fov: 24, lift: 0.03 };
  private hour = AFTERNOON; private rush = 1; private vision = 0; private visionGoal = 0; private gloom = 0; private gloomGoal = 0; private wet = 0; private snowing = 0; private shake = 0; private flash = 0; private time = 0; private queueSync = '';
  private readonly built = new Set<string>();
  private readonly isBuilt = (x: number, z: number): boolean => this.built.has(blockAt(x, z));
  private readonly drivable = (x: number, z: number): boolean => this.isBuilt(x, z) && this.place.road(x, z);
  /** How full the beach is, whether the pier is lit, and how much haze hangs in the streets. There is none out at sea. */
  private busy = -1; private lit = false; private haze = 1;
  /** Seconds for which something that casts a shadow is moving. */
  private readonly estate = new Estate();
  private stir = 1; private readonly sunWas = V(0, 0, 0);
  private get calm(): boolean { return settings.calm; }
  /** How far down the screen the current scene can be seen, from 0 to 1. */
  room = 0.45;
  /** Labels in the city stay below this many pixels, clear of the bar and the goal, and off the round buttons. */
  roof = 172; floor = 700; rail: Box = { left: 0, right: 0, top: 0, bottom: 0 };
  /** The size of the screen, so nothing has to ask the page for it in the middle of a frame. */
  private w = 1; private h = 1;
  /** The browser took the graphics away. Nothing more can be drawn on this page. */
  onLost: () => void = () => {};
  onTap: (t: StageTap) => void = () => {};

  /** The street is on screen, and this many seconds went by. */
  onBeat: (dt: number) => void = () => {};
  /** Something out there makes a sound. */
  onCue: (sound: Cue) => void = () => {};

  constructor(private readonly host: HTMLElement, private readonly labels: HTMLElement, private here: CityId) {
    this.place = PLACES[here]; this.city = atOnce(this.place.build()); this.bathers = new Bathers(this.city.root);
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }));
    r.debug.checkShaderErrors = import.meta.env.DEV; /* checking makes the browser wait for every program */ r.shadowMap.enabled = true; r.shadowMap.autoUpdate = false; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NeutralToneMapping; r.setSize(host.clientWidth, host.clientHeight);
    host.append(r.domElement); r.domElement.addEventListener('webglcontextlost', () => this.onLost());
    const pm = new THREE.PMREMGenerator(r), skyOnly = new THREE.Scene(); skyOnly.add(this.sky.dome);
    this.sky.set(14.4, 0, 0, 50); this.envDay = pm.fromScene(skyOnly, 0, 1, 1000).texture;

    const w = this.world; w.fog = this.sky.fog; w.environment = this.envDay; w.add(this.sky.dome, this.sky.sun, this.sky.sun.target, this.sky.fill, this.sea.mesh, this.city.root, this.traffic.root, this.crowd.root, this.market.root, this.flows);
    this.steamMap = texture(glow(), true);
    const face = texture(canvas(128, 128, (c) => { c.fillStyle = '#c89a3c'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#7a5416'; c.lineWidth = 5; c.beginPath(); c.arc(64, 64, 52, 0, 7); c.stroke(); c.fillStyle = '#7a5416'; c.font = '88px "Lilita One"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', 64, 68); }), true), gold = new THREE.MeshStandardMaterial({ map: face, metalness: 0.9, roughness: 0.26, emissive: 0x6a3c08, emissiveIntensity: 0.5 }), rim = new THREE.MeshStandardMaterial({ color: 0xc89a3c, metalness: 1, roughness: 0.3 });
    this.coins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.34, 0.34, 0.07, 26), [rim, gold, gold], BITS); this.specks = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.13), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.7, 0.7) }), BITS); for (const m of [this.coins, this.specks]) { m.frustumCulled = false; w.add(m); }
    const drops = 900, pos = new Float32Array(drops * 6), fl = new Float32Array(1400 * 3); for (let i = 0; i < drops; i++) { const x = (Math.random() - 0.5) * 90, y = Math.random() * 40, z = (Math.random() - 0.5) * 90; pos.set([x, y, z, x + 0.05, y + 1.3, z], i * 6); } for (let i = 0; i < 1400; i++) fl.set([(Math.random() - 0.5) * 90, Math.random() * 40, (Math.random() - 0.5) * 90], i * 3);
    this.weather = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.LineBasicMaterial({ color: 0xb8c8d8, transparent: true, opacity: 0 })); this.snow = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(fl, 3)), new THREE.PointsMaterial({ map: this.steamMap, color: 0xffffff, size: 0.42, transparent: true, opacity: 0, depthWrite: false })); this.weather.frustumCulled = this.snow.frustumCulled = false; w.add(this.weather, this.snow);

    const size = r.getDrawingBufferSize(new THREE.Vector2());
    this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, depthBuffer: false }));
    this.airPass = new AirPass(w, this.cam); this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.3, 0.6, 1); this.grade = new ShaderPass(GRADE);
    const small = new SmallPass(); this.grade.uniforms['small']!.value = small.target.texture;
    for (const p of [this.airPass, this.bloom, new OutputPass(), small, this.grade]) this.composer.addPass(p);
    new ResizeObserver(() => this.resize()).observe(host); this.resize(); this.controls(); if (this.unaided) this.rung = SIMPLE; this.tune();
    let last = 0; /* The browser's own frame clock from the first frame on, so time never runs backwards. Fast monitors get at most 75 pictures a second, and saving battery halves that. */ this.loop = (now) => { if (now - last < (settings.saver ? 30 : 13)) return; const dt = Math.min(0.25, (now - last) / 1000); last = now; this.tick(dt); };
  }

  /** What the browser draws with. */
  get card(): string { const gl = this.renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); return /ANGLE \([^,]+, (.+?)(?: \(0x| Direct3D|, |\)$)/.exec(name)?.[1] ?? name; }
  /** The browser isn't using a graphics card at all, so the processor has to paint every dot. */
  get unaided(): boolean { return /SwiftShader|llvmpipe|Basic Render/i.test(this.card); }
  /** Pictures a second, over the last second and a half. */
  speed = 60;
  private readonly loop: (now: number) => void;
  /** Stops drawing while nobody is looking. The first moments after that are always rough, so they don't count. */
  rest(on: boolean): void { this.look(3); this.renderer.setAnimationLoop(on ? null : this.loop); }
  private rung = 0;
  private get level(): number { return Math.max(this.rung, settings.saver ? SIMPLE : 0); }
  /** Draws at the current level of detail. A computer's screen has far fewer dots than a phone's, so the phone on it needs less, and is drawn a little finer than shown. */
  tune(): void {
    const d = DETAIL[this.level]!, ratio = framed ? Math.min(d.sharp * 0.6, devicePixelRatio * 1.5) : Math.min(d.sharp, devicePixelRatio);
    this.airPass.detail(d.smooth, d.beams); this.bloom.enabled = d.glow;
    this.renderer.setPixelRatio(ratio); this.composer.setPixelRatio(ratio);
    this.resize();
  }
  /** Prepares everything the city will ever show, and draws it once, so nothing is left to do when the shutter goes up. */
  async ready(): Promise<void> {
    for (const x of this.pictures(this.world)) this.renderer.initTexture(x);
    await this.prepare(this.world);
    this.tick(1 / 60);
  }
  private pictures(root: THREE.Object3D): Set<THREE.Texture> { const all = new Set<THREE.Texture>(); root.traverse((o) => { if ('material' in o) for (const m of [o.material].flat() as THREE.Material[]) for (const x of Object.values(m)) if (x instanceof THREE.Texture) all.add(x); }); return all; }
  /** Builds the graphics programs a scene needs without holding anything up. They depend on what is being drawn into, so that has to be the real thing. */
  private async prepare(scene: THREE.Object3D): Promise<void> {
    this.renderer.setRenderTarget(this.airPass.shot);
    const built = this.renderer.compileAsync(scene, this.cam, scene instanceof THREE.Scene ? scene : this.world);
    this.renderer.setRenderTarget(null);
    await built;
  }
  /** Programs are small, and slow to build. Counting each one as used means it is never thrown away. */
  private kept = 0;
  private keep(): void { const all = this.renderer.info.programs!; for (; this.kept < all.length; this.kept++) all[this.kept]!.usedTimes++; }

  private wide(): Shot { const grown = Math.min(1, (this.built.size - 1) / 8); return { at: V(1.5 - grown * 1.5, 2, 0.5 - grown * 1.5), turn: Math.PI / 4, pitch: 0.64, dist: this.host.clientWidth < this.host.clientHeight ? (186 + grown * 26) * Math.max(1, 780 / this.host.clientHeight) : 118 + grown * 22, fov: 24, lift: 0.03 }; }

  private resize(): void { const { clientWidth: w, clientHeight: h } = this.host; if (!w || !h) return; this.w = w; this.h = h; this.renderer.setSize(w, h); this.composer.setSize(w, h); this.bloom.resolution.set(w / 2, h / 2); (this.grade.uniforms['px']!.value as THREE.Vector2).set(9 / w, 9 / h); const k = this.renderer.getPixelRatio(); (this.grade.uniforms['dot1']!.value as THREE.Vector2).set(1 / (w * k), 1 / (h * k)); this.cam.aspect = w / h; }

  // ---- what the game asks for ----
  /** Lays out the streets this save has reached, in the city it is in. Without a save, everything there is. */
  async lay(s: State | null): Promise<void> {
    if (s) this.estate.sync(s.land);
    if (s && s.city !== this.here) return this.raise(s);
    this.plan(s);
    for (const t of this.city.tiles) { t.root.visible = this.built.has(`${t.i},${t.j}`); t.root.position.y = 0; }
    for (const f of this.city.fields.plots) { f.root.visible = !this.built.has(`${f.i},${f.j}`); f.root.position.y = 0; }
    this.estate.root.visible = this.here === 'lowside'; this.world.add(this.estate.root);
    if (this.city.blimp) this.city.blimp.visible = s === null || isOpen(s, 'rival');
    this.settle(); this.market.set(s?.market.mood ?? 'calm'); this.market.settle(); this.gloom = s?.market.mood === 'crash' ? CRASH_GLOOM : 0;
  }
  /** The blocks this save has reached, in the city it is in. Without a save, every block here. */
  private streets(s: State | null): Set<string> { const { start, streets } = s ? PLACES[s.city] : this.place; return new Set([...start, ...(s ? unlocks(s).flatMap((u) => streets[u] ?? []) : Object.values(streets).flat())].map(String)); }
  private plan(s: State | null): void { this.built.clear(); for (const b of this.streets(s)) this.built.add(b); }
  /** Takes the old city away and puts up the one this save is in. */
  private async raise(s: State): Promise<void> {
    const next = (await this.pack(s, { wanted: true }, null))!;
    if (this.crossing) { this.world.remove(this.crossing.root); this.crossing.dispose(); this.crossing = null; }
    this.moveIn(next, s)(); await this.lay(s); this.sync(s, false);
  }

  // ---- the other city, behind the scenes ----
  private next: { job: { wanted: boolean }; ready: Promise<Abroad | null> } | null = null;
  /** Starts putting up the city of this save where nobody sees it, and the ship that goes there. By the time the player has picked who stays behind, both are waiting. */
  expect(s: State, known: boolean): void {
    this.forget(); const job = { wanted: true }, trip: Passage = { from: this.here, to: s.city, outfit: s.outfit, style: FLEET[s.outfit], known, docked: this.crossing !== null };
    this.next = { job, ready: this.tween(0.8, () => {}).then(() => this.pack(s, job, trip)) }; // the menu it hides behind has to be open first
  }
  /** Resolves once the ship can leave. */
  async packed(): Promise<void> { if (!this.next) throw new Error('No trip was planned'); await this.next.ready; }
  /** The trip is off. */
  forget(): void { if (this.next) this.next.job.wanted = false; this.next = null; }
  /** Builds, furnishes and draws a city a little at a time, so that moving there later takes no time at all. Null when nobody wants it any more. */
  private async pack(s: State, job: { wanted: boolean }, trip: Passage | null): Promise<Abroad | null> {
    const work = PLACES[s.city].build(); let step = work.next(); while (!step.done) { await this.breathe(); if (!job.wanted) return null; step = work.next(); }
    if (trip) await dress(trip.outfit);
    const next: Abroad = { model: step.value, shops: new Map(), rivals: new Map(), wings: new THREE.Group(), trip: trip && new Voyage(trip, this.sea) }, { model, wings } = next, here = this.streets(s);
    for (const t of model.tiles) t.root.visible = here.has(`${t.i},${t.j}`); for (const f of model.fields.plots) f.root.visible = !here.has(`${f.i},${f.j}`); if (model.blimp) model.blimp.visible = isOpen(s, 'rival');
    this.furnishStreets(s, next, wings, false); wings.visible = false; wings.add(model.root); if (next.trip) wings.add(next.trip.root); this.world.add(wings);
    model.season(this.crowding(s)); model.tick(this.time, 10, 0); // everything that grows, fills up or fades in has done so before anybody looks
    for (const x of this.pictures(wings)) { this.renderer.initTexture(x); await this.breathe(); }
    const programs: Promise<void>[] = []; for (const piece of [...model.root.children, ...wings.children.filter((o) => o !== model.root)]) { programs.push(this.prepare(piece)); await this.breathe(); }
    await Promise.all(programs); await this.practice(next); if (job.wanted) return next;
    this.world.remove(wings); this.discard(next); next.trip?.dispose(); return null;
  }
  /** Draws every piece once, a few at a time, into a corner nobody sees. That puts its shapes on the graphics card. Layer 1 is only for this. */
  private async practice(next: Abroad): Promise<void> {
    const { shot } = this.airPass, all: THREE.Object3D[] = [], eye = this.cam.clone(), frame = shot.viewport.clone(); eye.layers.set(1); next.wings.traverse((o) => { if ('material' in o) all.push(o); });
    for (const l of [this.sky.sun, this.sky.fill, ...next.model.lamps]) l.layers.enable(1);
    while (all.length) {
      const some = all.splice(0, 10), culled = some.map((o) => o.frustumCulled);
      for (const o of some) { o.layers.enable(1); o.frustumCulled = false; if (o instanceof THREE.InstancedMesh) o.computeBoundingSphere(); else if (o instanceof THREE.Mesh) o.geometry.computeBoundingSphere(); }
      next.wings.visible = true; shot.viewport.set(0, 0, 16, 16); this.renderer.shadowMap.needsUpdate = true; this.renderer.setRenderTarget(shot); this.renderer.render(this.world, eye); this.renderer.setRenderTarget(null); shot.viewport.copy(frame); next.wings.visible = false; this.stir = 0.3;
      some.forEach((o, i) => { o.layers.disable(1); o.frustumCulled = culled[i]!; }); await this.tween(0, () => {});
    }
  }
  private resumed = 0;
  /** Lets the picture move on once this frame has done its share of the work. */
  private async breathe(): Promise<void> { if (performance.now() - this.resumed < 6) return; await this.tween(0, () => {}); this.resumed = performance.now(); }
  /** Swaps the city that stands here for the one behind the scenes, in one go. What it returns throws the old one away. */
  private moveIn(next: Abroad, s: State): () => void {
    const old = { model: this.city, shops: new Map(this.shops), rivals: new Map(this.rivals) }, stalls = (x: { shops: Shops; rivals: Rivals }): Stall[] => [...[...x.shops.values()].map((v) => v.view), ...x.rivals.values()];
    this.world.remove(next.wings, old.model.root, ...stalls(old).map((v) => v.root)); this.world.add(next.model.root, ...stalls(next).map((v) => v.root));
    this.shops.clear(); next.shops.forEach((v, k) => this.shops.set(k, v)); this.rivals.clear(); next.rivals.forEach((v, k) => this.rivals.set(k, v));
    this.here = s.city; this.place = PLACES[s.city]; this.city = next.model; this.bathers = new Bathers(next.model.root); this.clearMoment(); this.lit = false; this.busy = this.crowding(s); this.plan(s); this.settle(); this.sync(s, false);
    return () => this.discard(old);
  }
  private discard(x: Pick<Abroad, 'model' | 'shops' | 'rivals'>): void { x.model.dispose(); for (const { view } of x.shops.values()) view.dispose(); for (const v of x.rivals.values()) v.dispose(); }
  /** How full the beach is this month. */
  private crowding(s: State): number { return SITES[sitesIn(s.city)[0]!].season[calendarMonth(s.month)]! / BUSIEST; }

  /** The circle around everything that has been built. */
  private ground(): { x: number; z: number; radius: number } {
    const at = [...this.built].map((k) => k.split(',').map(Number) as [number, number]), xs = at.map((a) => a[0]), zs = at.map((a) => a[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    return { x: ((x0 + x1) / 2) * PITCH, z: ((z0 + z1) / 2) * PITCH, radius: (Math.hypot(x1 - x0 + 1, z1 - z0 + 1) / 2) * PITCH + 8 };
  }
  private settle(): void {
    const { x, z, radius } = this.ground(); this.sky.frame(x, z, radius); this.crowd.settle(this.place.homes, this.isBuilt, PERCHES[this.here], this.here === 'costa'); this.stir = 0.3;
  }
  /** New streets go up piece by piece, with a crane on every block, while the days fly by. */
  async grow(what: Unlock, s: State, day: (k: number) => void): Promise<void> {
    const mine = (this.place.streets[what] ?? []).map(String), rising = this.city.tiles.filter((t) => mine.includes(`${t.i},${t.j}`) && !t.root.visible);
    if (rising.length) {
      const spots = rising.map((t) => V(t.i * PITCH, 0, t.j * PITCH)), mid = spots.reduce((a, p) => a.add(p), V(0, 0, 0)).divideScalar(rising.length), far = Math.max(...spots.map((p) => p.distanceTo(mid))), wide = this.wide();
      const jobs = rising.map((t, i) => {
        const tall = new THREE.Box3().setFromObject(t.root).max.y, works = new Works(HALF, Math.min(34, tall + 5), false), plot = this.city.fields.plots.find((f) => f.i === t.i && f.j === t.j);
        works.root.position.copy(spots[i]!); return { job: new Assembly([t.root]), works, start: (k: number) => { t.root.visible = true; if (plot) plot.root.visible = k < 0.14; } };
      });
      await this.erect(jobs, { ...wide, at: mid.clone().setY(5), dist: Math.min(wide.dist * 1.05, wide.dist * 0.56 + far * 2.6) }, rising.length > 1 ? 7 : 5.6, 2, day);
      for (const k of mine) this.built.add(k); this.jolt(); this.settle();
      for (const p of spots) this.burst(p.setY(8), 'sparks', 24);
    }
    if (what === 'rival') this.city.blimp!.visible = true;
    this.sync(s, false);
  }
  /** The crossing that is playing, and whether the clock on the wall is the film's. */
  private reel: { t: number; dur: number } | null = null; private asea = false;
  /** Crosses to the city the game is now in, without a cut. Your ship stays at the quay until you leave again. `midway`: the old city is out of sight. */
  async voyage(s: State, midway: () => void): Promise<void> {
    const next = (await this.next!.ready)!, trip = next.trip!, old = this.crossing; this.next = null; let tidy = (): void => {};
    this.clearPins(); this.moveId++; this.drifting = false; this.away = this.travelling = this.asea = true; this.look(3600); const start = this.told(this.hour);
    this.world.add(trip.root); this.crossing = trip; if (old) { this.world.remove(old.root); old.dispose(); }
    await trip.sail({
      look: (shot) => { this.shot = { ...shot, at: shot.at.clone() }; this.stir = 0.3; }, now: () => this.shot, rest: () => this.wide(), swap: () => { tidy = this.moveIn(next, s); midway(); },
      roll: (seconds, step) => { const played = this.tween(seconds, step); this.reel = this.tweens.at(-1)!; return played; }, hours: [start, this.told(AFTERNOON)], hour: (h) => { this.hour = h; }, haze: (k) => { this.haze = k; },
      shade: (ship, both) => { const land = this.ground(), r = 24, apart = Math.hypot(ship.x - land.x, ship.z - land.z), radius = Math.max(land.radius, (apart + land.radius + r) / 2), far = apart ? (radius - land.radius) / apart : 0; this.sky.frame(land.x + (ship.x - land.x) * far * both, land.z + (ship.z - land.z) * far * both, land.radius + (radius - land.radius) * both); },
      alone: (ship) => { this.sky.frame(ship.x, ship.z, 24); }, cue: (sound) => this.onCue(sound),
    });
    this.reel = null; this.asea = this.travelling = this.away = false; this.hour = AFTERNOON; this.settle(); tidy(); this.pinSites(s); this.look(3);
  }
  /** What the clock on the wall says. In a crash it is always nearly dark. */
  private told(hour: number): number { return Math.max(hour, hour + this.market.crash * (DUSK - hour)); }
  /** Melts from wherever the ship is to the quay it is going to. */
  private dock(reel: { t: number; dur: number }): void { if (reel.t < 1 || reel.t > reel.dur - 1) return; this.cut(1, 0.3); reel.t = reel.dur; this.reel = null; }
  /** Where a shop is on the screen, in pixels. */
  spot(site: SiteId): { x: number; y: number } { const p = SPOT[site], v = V(p.x, 3, p.z).project(this.cam); return { x: ((v.x + 1) / 2) * this.host.clientWidth, y: ((1 - v.y) / 2) * this.host.clientHeight }; }

  private clear(stall: Stall): void { this.world.remove(stall.root); stall.dispose(); }
  sync(s: State, celebrate: boolean): void {
    this.estate.sync(s.land); this.estate.root.visible = this.here === 'lowside';
    const month = calendarMonth(s.month), season = ([0, 1, 11].includes(month) ? 'winter' : month < 5 ? 'spring' : month < 8 ? 'summer' : 'autumn') as keyof Place['leaves'];
    this.city.leaves.color.setHex(this.place.leaves[season]); this.city.fields.lawn.color.setHex(this.place.lawn[season]); this.snowing = this.place.snow && season === 'winter' ? 1 : 0;
    this.fill(this.crowding(s));
    const pier = s.city === 'costa' && s.shops.some((x) => x.site === 'pier'); if (pier && !this.lit) this.city.wake(!celebrate); this.lit = pier;
    const wetClue = s.phase === 'report' && s.report!.shocks.includes(STORIES.find((x) => x.id === 'rain')!.result);
    this.gloomGoal = wetClue ? 1 : s.market.mood === 'crash' ? CRASH_GLOOM : season === 'winter' ? 0.38 : 0; this.market.set(s.market.mood);
    this.furnishStreets(s, { shops: this.shops, rivals: this.rivals }, this.world, celebrate);
    const key = JSON.stringify(s.shops.map((x) => [x.site, x.shut, x.last?.sold, x.last?.turnedAway, x.price]));
    if (key !== this.queueSync) { this.queueSync = key; this.crowd.setQueues(s.shops.map((x) => this.queueOf(s, x))); }
    this.crowd.setStands(s.shops.filter((x) => x.shut === null).map((x) => ({ x: SPOT[x.site].x, z: SPOT[x.site].z, dish: x.dish })));
    this.crowd.setRushers(s.shops.map((x) => ({ x: SPOT[x.site].x, z: SPOT[x.site].z, n: x.shut !== null ? 0 : Math.min(22, Math.round((x.buzz - 1) * 26) + (s.market.mood === 'boom' ? 8 : 0)) })).filter((x) => x.n > 0));
    this.drawFlows(s); if (!this.away) this.pinSites(s); this.stir = Math.max(this.stir, celebrate ? 1.6 : 0.2);
  }
  /** Puts up the stands this save has, yours and theirs, and takes down the ones it hasn't. */
  private furnishStreets(s: State, { shops, rivals }: { shops: Shops; rivals: Rivals }, to: THREE.Object3D, celebrate: boolean): void {
    const paint = s.memories['rebranded'] !== undefined;
    for (const site of sitesIn(s.city)) {
      if (!siteOpen(s, site)) { const old = shops.get(site); if (old) { this.clear(old.view); shops.delete(site); } continue; }
      const shop = s.shops.find((x) => x.site === site), key = shop ? `${shop.kitchen} ${shop.looks} ${shop.staff} ${shop.supplier} ${shop.shut} ${s.insured} ${paint}` : 'empty', old = shops.get(site);
      if (old?.key !== key) { if (old) this.clear(old.view); const view = shop ? new (s.city === 'costa' ? BeachStall : PlayerStall)(shop, paint, s.insured) : new EmptyLot(site); view.root.userData = { tap: { kind: 'site', site } }; to.add(view.root); shops.set(site, { key, view }); if (celebrate && old && shop) this.arrive(view.root, old.key === 'empty', site); }
      const open = s.rival.reach[site] > 0, rival = rivals.get(site);
      if (open && !rival) { const v = new RivalStall(site as RivalSite); v.root.userData = { tap: { kind: 'rival' } }; to.add(v.root); rivals.set(site, v); if (celebrate) this.arrive(v.root, true, null); }
      if (!open && rival) { rivals.delete(site); void this.tween(1.1, (k) => { rival.root.rotation.z = k * k * 0.5; rival.root.position.y = 0.2 - k * k * 4.6; }).then(() => { this.clear(rival); }); }
    }
  }
  /** The beach fills up or empties out. The cruise ship needs a while to leave, and its shadow with it. */
  private fill(busy: number): void { if (busy === this.busy) return; this.stir = Math.max(this.stir, busy > DOCKED !== this.busy > DOCKED ? 8 : 2.5); this.busy = busy; this.city.season(busy); }
  private queueOf(s: State, shop: Shop): { x: number; z: number; dx: number; dz: number; n: number } {
    const m = shop.last ?? trade(s, shop, []), p = SPOT[shop.site], n = shop.shut !== null ? 0 : Math.min(12, 1 + Math.round(m.sold / 420) + Math.round((m.turnedAway / Math.max(1, m.capacity)) * 6));
    const [x, z, dx, dz] = QUEUE[shop.site]; return { x: p.x + x, z: p.z + z, dx, dz, n };
  }

  private pinSites(s: State): void {
    this.clearPins();
    if (this.visionGoal || s.phase !== 'plan') return;
    for (const site of sitesIn(s.city)) {
      if (!siteOpen(s, site)) continue;
      const shop = s.shops.find((x) => x.site === site), p = SPOT[site]; this.pin(`site:${site}`, V(p.x, shop ? 7.6 : 6.6, p.z), shop ? `<b>${site === 'corner' ? (s.memories['rebranded'] !== undefined ? 'Your cart' : "Morty's cart") : SITES[site].name}</b>${shop.last ? `<span class="${shop.last.profit < 0 ? 'down' : 'up'}">${usd(shop.last.profit)}</span>` : 'Tap to run it'}` : `<b>${usd(SITES[site].openCost)}</b>${SITES[site].name}`, shop ? 'mine' : 'lease'); }
  }
  private clearPins(): void { this.pins.length = 0; this.labels.replaceChildren(); }
  private pin(id: string, at: THREE.Vector3, html: string, cls: string): void { const el = document.createElement(id ? 'button' : 'div'); el.className = `pin ${cls}`; el.innerHTML = html; if (id) el.dataset['do'] = id; this.labels.append(el); this.pins.push({ id, at, el, w: 0, h: 0, dx: 0, dy: 0 }); }

  /** Money Vision: every arc is a real payment to somebody who is really there, and its thickness is its size. */
  private drawFlows(s: State): void {
    for (const c of this.flows.children) if (c instanceof THREE.Mesh) { c.geometry.dispose(); (c.material as THREE.Material).dispose(); }
    this.flows.clear(); this.tubes.length = 0;
    if (!s.flows) return;
    const sums = lastFlows(s), cart = V(8, 3, 8), big = Math.max(sums.customers, 1);
    for (const shop of s.shops) if (shop !== s.shops[0]) { const p = SPOT[shop.site]; this.arc('customers', V(p.x, 3, p.z), cart, (shop.last ?? trade(s, shop, [])).sales, big); }
    const { stop } = this.place; for (const id of Object.keys(stop) as (keyof typeof stop)[]) { const at = V(...stop[id]); if (id === 'customers') this.arc(id, at, cart, sums[id], big); else this.arc(id, cart, at, sums[id], big); }
    if (!this.visionGoal) return;
    this.clearPins();
    const who = FLOWS[s.city];
    // What you keep sits in the middle, so it takes whatever room the others leave.
    for (const id of (Object.keys(who) as FlowId[]).sort((a, b) => Number(a === 'kept') - Number(b === 'kept'))) if (sums[id] !== 0) this.pin(`flow:${id}`, id === 'kept' ? V(8, 9, 8) : V(...stop[id]), `${pic(who[id].pic(s), 'face')}<span>${who[id].label}<b>${usd(sums[id])}</b></span>`, `flow ${id === 'customers' || (id === 'kept' && sums.kept > 0) ? 'in' : 'out'} ${id === this.followed ? 'on' : ''}`);
  }
  /** Picks one payment out of the crowd. The lines and faces stay exactly where they are. */
  follow(id: FlowId | null): void { this.followed = id; for (const p of this.pins) p.el.classList.toggle('on', p.id === `flow:${id}`); }
  private arc(id: FlowId, a: THREE.Vector3, b: THREE.Vector3, amount: number, biggest: number): void {
    if (amount <= 0) return; const mid = a.clone().add(b).multiplyScalar(0.5); mid.y += 3 + a.distanceTo(b) * 0.3;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(id === 'customers' ? 0x6affc4 : id === 'living' ? 0xffb84a : 0xff6a4a) }, t: { value: 0 }, a: { value: 0 }, n: { value: Math.max(2, Math.round(a.distanceTo(b) * 0.28)) } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; uniform float t,a,n; varying vec2 u; void main(){ float p=fract(u.x*n-t*1.1); float b=smoothstep(.55,1.,p)*smoothstep(1.,.96,p); gl_FragColor=vec4(c*(.42+b*4.2)*a*smoothstep(0.,.04,u.x)*smoothstep(1.,.96,u.x),1.); }' });
    this.tubes.push({ m, id }); const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 48, 0.09 + 0.62 * Math.sqrt(amount / biggest), 8), m); o.renderOrder = 5; this.flows.add(o);
  }

  setVision(on: boolean, s: State): void { this.visionGoal = on ? 1 : 0; this.followed = null; this.flash = on ? 0.35 : 0; void (on ? this.move({ ...this.wide(), at: V(3, 5, 2), pitch: 0.5, dist: this.wide().dist * 1.1, turn: Math.PI / 4 - 0.12 }, 1.1) : this.back(1.1)); this.drawFlows(s); if (!on) this.pinSites(s); }
  get visionOn(): boolean { return this.visionGoal === 1; }
  hidePins(): void { this.clearPins(); }
  /** It rains until the city is next brought up to date. */
  downpour(): void { this.gloomGoal = 1; }

  private was = new THREE.FramebufferTexture(1, 1); private cuts = 0;
  /** Call this just before the picture changes all at once. What you see now stays, and burns away into whatever comes next. `heat` is how much light leaks in. */
  cut(secs = 1.15, heat = 1): void {
    const u = this.grade.uniforms, size = this.renderer.getDrawingBufferSize(new THREE.Vector2()), id = ++this.cuts;
    if (u['melt']!.value < 1) { // otherwise the last picture is still the one on screen
      if (this.was.image.width !== size.x || this.was.image.height !== size.y) { this.was.dispose(); this.was = new THREE.FramebufferTexture(size.x, size.y); }
      this.composer.render(0); this.renderer.setRenderTarget(null); this.renderer.copyFramebufferToTexture(this.was);
      u['was']!.value = this.was; u['seed']!.value = Math.random() * 40; u['melt']!.value = 1;
    }
    u['heat']!.value = this.calm ? 0 : heat;
    void this.tween(this.calm ? 0.4 : secs, (k) => { if (id === this.cuts) u['melt']!.value = 1 - k; });
  }
  /** Lets the city go soft behind a menu, so the menu is what you look at. */
  soften(on: boolean): void { this.softGoal = on ? 1 : 0; }
  private softGoal = 0;
  /** Shows the city the way Morty's old films would. */
  age(old: boolean): void { this.grade.uniforms['old']!.value = old ? 1 : 0; }

  /** Cut to an interior. */
  async enter(who: CharacterId | Outfit, room: SetId = HOME[who]): Promise<void> { const next = await this.furnish(who, room); this.cut(); this.set?.dispose(); this.clearPins(); this.set = next; }
  private async furnish(who: CharacterId | Outfit, room: SetId): Promise<StageSet> { if (who !== 'morty') await dress(who); const next = new StageSet(room, who, this.envDay, this.calm); this.renderer.shadowMap.needsUpdate = true; await this.prepare(next.scene); next.photograph(this.renderer); await this.prepare(next.scene); return next; }
  leave(s: State): void { if (!this.set) return; this.cut(); this.set.dispose(); this.set = null; this.stir = 0.3; this.shot = { ...this.wide(), pitch: 0.95, dist: this.wide().dist * 1.35, turn: 0.5 }; void this.back(1.5); this.pinSites(s); }
  get inside(): boolean { return this.set !== null; }
  feel(mood: Mood): void { this.set?.feel(mood); }
  speak(on: boolean): void { this.set?.speak(on); }

  /** Swoops down to the pavement in front of a shop. */
  focus(site: SiteId): void { const p = SPOT[site], [y, dist, fov] = FORM[site].look; this.clearPins(); this.move({ at: V(p.x, y, p.z), turn: Math.PI / 4 + 0.16, pitch: 0.17, dist, fov, lift: 0.265 }, 1.25); }
  /** Flies out to one of your plots, to watch what goes up there. */
  survey(plot: number): void { const [i, j] = PLOT_AT[plot]!; this.clearPins(); void this.move({ at: V(i * PITCH, 3, j * PITCH), turn: Math.PI / 4, pitch: 0.92, dist: this.host.clientWidth < this.host.clientHeight ? 104 : 70, fov: 30, lift: 0.2 }, 1.4); }
  /** Puts up what you just paid for on your land, from the ground. */
  async construct(plot: number, day: (k: number) => void): Promise<void> {
    const round = PLOT_AT[plot]![0] < -2 ? -1 : 1, root = this.estate.at(plot), works = new Works(HALF + 1.5, 21, true); works.root.position.copy(root.position); this.clearPins();
    await this.erect([{ job: new Assembly([root]), works, start: () => {} }], { at: V(root.position.x, 6, root.position.z), turn: Math.PI / 4 + round * 0.3, pitch: 0.72, dist: this.host.clientWidth < this.host.clientHeight ? 118 : 78, fov: 28, lift: 0.02 }, 7.5, 3, day, round);
    this.jolt(); this.burst(root.position.clone().setY(9), 'sparks', 40);
  }
  /** Days and nights go over, the crane swings, and piece after piece drops into place. */
  private async erect(jobs: { job: Assembly; works: Works; start(k: number): void }[], from: Shot, secs: number, days: number, day: (k: number) => void, round = 1): Promise<void> {
    this.clearPins(); this.rushing = 1; this.world.add(...jobs.map((x) => x.works.root)); jobs.forEach((x) => { x.start(0); x.works.tick(0, 0, 0, 0); });
    const ready = this.prepare(this.world), long = this.calm ? 3 : secs, slow = (k: number): number => k * k * (3 - 2 * k), clock = this.hour, dawn = clock + this.market.crash * (DUSK - clock);
    await Promise.all([this.move({ ...from, turn: from.turn - round * 0.16, dist: from.dist * 1.08 }, 1.2), ready]);
    this.rush = 2.4; this.travelling = true; let was = 0, next = 0.1, n = 0;
    await this.tween(long, (k) => {
      const dt = (k - was) * long; was = k; this.stir = 0.3; day(k);
      jobs.forEach(({ job, works, start }, i) => { const late = (i / jobs.length) * 0.12; job.set(Math.min(1, Math.max(0, (k - 0.08 - late) / 0.72))); works.tick(k, k * long + i * 2, dt, this.dark); start(k - late); });
      if (!this.calm) { const d = days * slow(k), NIGHTFALL = 0.43; this.hour = dawn + 24 * (d + 0.13 * (Math.sin((d - NIGHTFALL) * 2 * Math.PI) + Math.sin(NIGHTFALL * 2 * Math.PI))); this.shot = { ...this.shot, turn: from.turn + round * (0.34 * slow(k) - 0.16), dist: from.dist * (1.08 - 0.1 * slow(k)) }; }
      if (k > next && k < 0.84) { next += 0.042; n++; jobs[n % jobs.length]!.works.dust(n % 3 ? 2 : 6, HALF * (0.3 + Math.random() * 0.7)); this.onCue(n % 4 === 0 ? 'slam' : n % 2 ? 'step' : 'rattle'); }
    });
    for (const { job, works } of jobs) { job.finish(); this.world.remove(works.root); works.dispose(); }
    this.hour = clock; this.rush = 1; this.rushing = 0; this.travelling = false; this.stir = 0.6;
  }
  /** Something is going up, and a tap makes it go faster. */
  get working(): boolean { return this.rushing > 0; }
  home(s: State): void { this.back(1.2); this.pinSites(s); }
  /** The slow drift behind the start screen. */
  opening(): void { this.shot = { ...this.wide(), turn: 0.35, pitch: 0.58, dist: this.wide().dist * 0.96, lift: -0.05 }; this.drifting = true; }

  /** One sunset. The camera holds still, and every sale is reported so coins can fly to the till. */
  async sunset(s: State, progress: (k: number) => void, onSale: (site: SiteId) => void): Promise<void> {
    this.clearPins(); void this.back(0.6); this.rush = 2; let due = 0.06;
    await this.tween(this.calm ? 0.8 : 2.5, (k) => { this.hour = AFTERNOON + (NIGHT - AFTERNOON) * k * k * (3 - 2 * k); progress(k); if (k < due || k > 0.86) return; due = k + 0.075; for (const shop of s.shops) if (shop.last!.sold > 0) onSale(shop.site); });
    this.rush = 1;
  }
  /** Morning comes up under the next month. */
  sunrise(): void { const from = this.hour; if (from === AFTERNOON) return; void this.tween(this.calm ? 0.3 : 1.7, (k) => { this.hour = k === 1 ? AFTERNOON : from + (AFTERNOON + 24 - from) * (1 - (1 - k) ** 2); }); }
  /** The night Shop Six opens: the pier wakes up, one light after another, and the camera stays to watch. */
  async premiere(): Promise<void> {
    this.clearPins(); const narrow = this.host.clientWidth < this.host.clientHeight, turn = Math.PI / 4 + 0.22, from = this.hour, dusk = this.calm ? 0.4 : 2.2;
    void this.move({ at: V(24.5, 14, 26), turn, pitch: 0.3, dist: narrow ? 142 : 90, fov: 30, lift: 0.02 }, dusk);
    await this.tween(dusk, (k) => { this.hour = from + (NIGHT - 0.5 - from) * k * k * (3 - 2 * k); });
    await this.tween(this.calm ? 4 : 11.5, (k) => { this.shot.turn = turn - k * 0.16; });
    this.sunrise(); await this.back(1.2);
  }
  // ---- films ----
  /** Somebody who is already dressed and lit, so cutting to them takes no time. */
  private wings: StageSet | null = null;
  /** Lays out the city as Morty knew it: every street, no FRÄNK, and nothing on the land. */
  past(s: State): void {
    for (const [site, stall] of this.rivals) { this.clear(stall); this.rivals.delete(site); }
    this.away = true; void this.lay(s); this.sync(s, false); this.estate.root.visible = false;
    for (const t of this.city.tiles) if (`${t.i},${t.j}` === TOWER) t.root.visible = false;
    for (const f of this.city.fields.plots) if (`${f.i},${f.j}` === TOWER) f.root.visible = true;
    this.city.blimp!.visible = false;
  }
  /** Gets everything a film shows ready to be drawn, so that no cut has to wait for it. */
  async rehearse(s: State | null): Promise<void> { this.away = true; if (s) { await this.lay(s); this.past(s); } await this.prepare(this.world); }
  /** Dresses somebody who is cut to later on. */
  async cast(who: CharacterId, room: SetId): Promise<void> { await this.prepare(this.world); this.wings = await this.furnish(who, room); }
  /** Cuts to whoever is waiting, and back to the city. */
  meet(): void { if (!this.wings) throw new Error('Nobody is waiting'); this.clearPins(); this.set = this.wings; this.wings = null; }
  part(): void { this.set?.dispose(); this.set = null; this.stir = 0.3; }
  /** Cuts to the first view and travels through the others. The clock runs along with the camera. */
  async roll(path: readonly View[], secs: number): Promise<void> {
    const id = ++this.moveId; this.away = this.travelling = true; this.drifting = false; this.gloom = this.gloomGoal; this.stir = 0.3;
    const film = (k: number): void => {
      const at = (what: (v: View) => number): number => along(path.map(what), k), top = this.roof / this.h, low = this.floor / this.h, fov = at((v) => v.fov);
      const dist = (at((v) => v.across) / (2 * Math.tan((fov * Math.PI) / 360))) * Math.max(this.h / this.w, 1.25 / (low - top)); // it has to fit between the bars, whatever the shape of the screen
      this.shot = { at: V(at((v) => v.at[0]), at((v) => v.at[1]), at((v) => v.at[2])), turn: at((v) => v.turn), pitch: at((v) => v.pitch), dist, fov, lift: 0.5 - (top + low) / 2 }; this.hour = at((v) => v.hour);
      this.snow.scale.setScalar(Math.min(1, dist / 60)); // up close, the same snow falls in a smaller space
    };
    film(0); await this.tween(secs, (k) => { if (id === this.moveId) film(k); });
  }
  /** Turns the power at a stand on or off. */
  power(site: SiteId, on: boolean): void { this.shops.get(site)!.view.power(on); }
  /** Hangs a sign over a stand. */
  tag(site: SiteId, html: string, cls: string): void { const p = SPOT[site]; this.pin('', V(p.x, 6.6, p.z), html, cls); }
  /** Whether anybody is out. */
  people(out: boolean): void { this.crowd.root.visible = this.traffic.root.visible = out; }
  /** The film is over, and everything it borrowed goes back. Its stands go too, because their lights may be off. */
  wrap(): void { for (const [site, { view }] of this.shops) { this.clear(view); this.shops.delete(site); } for (const [site, stall] of this.rivals) { this.clear(stall); this.rivals.delete(site); } this.moveId++; this.travelling = false; this.wings?.dispose(); this.wings = null; this.part(); this.clearPins(); this.people(true); this.snow.scale.setScalar(1); this.hour = AFTERNOON; }

  // ---- the repo run ----
  private readonly truck = new TowTruck();
  /** The tow truck waits this many blocks from the cart. The street empties to watch. */
  async chase(blocks: number): Promise<void> {
    const cart = SPOT.corner, z = PITCH / 2 - 1.9, { block, run } = this.place.chase, goal = cart.x + 1 - blocks * block, first = this.truck.root.parent === null, from = first ? goal - run : this.truck.root.position.x;
    if (first) { this.world.add(this.truck.root); this.traffic.root.visible = false; this.hour = 18.7; void this.move({ at: V(cart.x - 9, 1, cart.z + 3), turn: Math.PI / 4 + 0.1, pitch: 0.5, dist: this.host.clientWidth < this.host.clientHeight ? 74 : 52, fov: 30, lift: 0.2 }, 1.3); }
    await this.tween(this.calm ? 0.3 : 1.5, (k) => { const e = k * k * (3 - 2 * k); this.truck.root.position.set(from + (goal - from) * e, 0, z); this.stir = 0.3; });
  }
  endChase(): void { this.world.remove(this.truck.root); this.traffic.root.visible = true; this.hour = AFTERNOON; }
  morning(): void { this.hour = AFTERNOON; }
  /** Finishes whatever is playing right now. */
  hurry(): void { if (this.rushing) this.rushing = 5; else if (this.asea) { if (this.reel) this.dock(this.reel); } else for (const t of this.tweens) t.t = t.dur; }
  /** How fast the building site works, and 0 when there is none. */
  private rushing = 0;
  celebrate(site: SiteId, kind: Burst): void { const p = SPOT[site]; this.burst(V(p.x, 3, p.z), kind, { coins: 10, jackpot: 60, dust: 30, sparks: 40 }[kind]); }
  jolt(): void { if (!this.calm) this.shake = 0.6; }

  private burst(at: THREE.Vector3, kind: Burst, n: number): void { for (const b of this.bits) { if (n <= 0) return; if (b.alive) continue; n--; const a = Math.random() * 6.28, v = (kind === 'jackpot' ? 6 : 3) * Math.random(); b.alive = true; b.kind = kind; b.p.copy(at); b.v.set(Math.cos(a) * v, (kind === 'dust' ? 3 : 7) + Math.random() * (kind === 'jackpot' ? 9 : 4), Math.sin(a) * v); b.w.set(Math.random() * 14, Math.random() * 14, Math.random() * 14); b.life = 1.1 + Math.random() * 0.9; } }
  private arrive(o: THREE.Object3D, big: boolean, site: SiteId | null): void {
    const y = o.position.y; if (!big) { if (site) this.celebrate(site, 'sparks'); return; }
    if (site) this.focus(site); o.position.y = y + 26;
    void this.tween(0.75, (k) => { o.position.y = y + 26 * (1 - k * k * k); }).then(() => { this.jolt(); this.flash = 0.25; this.burst(o.position.clone(), 'sparks', 60); if (site) this.burst(o.position.clone().add(V(0, 1.5, 0)), 'jackpot', 40); return this.tween(0.4, (k) => { o.scale.set(1 + Math.sin(k * 3.14) * 0.05, 1 - Math.sin(k * 3.14) * 0.08, 1 + Math.sin(k * 3.14) * 0.05); }); });
  }
  private moveId = 0; private drifting = false;
  /** The camera is on its way somewhere. Until it gets there, fingers and mouse can't touch it. */
  private travelling = false;
  /** Whether the camera has gone off to look at something. */
  away = false;
  private back(dur: number): Promise<void> { const trip = this.move(this.wide(), dur); this.away = false; return trip; }
  private async move(to: Shot, dur: number): Promise<void> {
    this.away = true;
    const id = ++this.moveId, a: Shot = { ...this.shot, at: this.shot.at.clone() }; this.drifting = false; this.travelling = true;
    await this.tween(dur, (k) => { if (id !== this.moveId) return; const e = k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2, mix = (x: number, y: number): number => x + (y - x) * e; this.shot = { at: a.at.clone().lerp(to.at, e), turn: mix(a.turn, to.turn), pitch: mix(a.pitch, to.pitch), dist: Math.exp(mix(Math.log(a.dist), Math.log(to.dist))), fov: mix(a.fov, to.fov), lift: mix(a.lift, to.lift) }; });
    if (id === this.moveId) this.travelling = false;
  }
  tween(dur: number, step: (k: number) => void): Promise<void> { return new Promise((done) => this.tweens.push({ t: 0, dur, step, done })); }

  /** The camera belongs to the game. A finger on the city only ever taps on things. */
  private controls(): void { const el = this.renderer.domElement; el.addEventListener('click', (e) => { const at = glass(e); this.tapAt(at.x, at.y); }); }
  private tapAt(x: number, y: number): void {
    if (this.set || this.travelling) return; const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((x / this.host.clientWidth) * 2 - 1, 1 - (y / this.host.clientHeight) * 2), this.cam);
    const targets = [...[...this.shops.values()].map((v) => v.view.root), ...[...this.rivals.values()].map((v) => v.root)], hit = targets.map((o) => ({ o, d: ray.ray.intersectBox(new THREE.Box3().setFromObject(o).expandByScalar(0.8), V(0, 0, 0))?.distanceTo(this.cam.position) })).filter((h) => h.d !== undefined).sort((a, b) => a.d! - b.d!)[0];
    if (hit) return this.onTap(hit.o.userData['tap'] as StageTap);
    if (!this.crowd.root.visible) return;
    if (this.moment?.open && [this.moment.at, ...this.moment.guests.map((b) => b.top)].some((p, i) => { const s = this.onScreen(p); return Math.hypot(s.x - x, s.y - y) < (i ? REACH : WIDE_REACH); })) return this.onTap({ kind: 'moment' });
    const far = (a: Alive): number => { const s = this.onScreen(V(a.top.x, a.top.y - 0.9, a.top.z)); return Math.hypot(s.x - x, s.y - y); };
    const body = this.living.map((a) => ({ a, d: far(a) })).filter((k) => k.d < REACH).sort((a, b) => a.d - b.d).slice(0, 5).find((k) => this.inSight(k.a.top))?.a;
    if (body) this.onTap({ kind: 'life', life: { body, near: this.shopBy(body) } });
  }

  // ---- everybody in the street ----
  private get living(): Alive[] { return [...this.crowd.all, ...this.traffic.cars, ...this.bathers.all].filter((a) => a.shown && a.who !== 'guest'); }
  /** Where something is on the screen, in pixels. */
  onScreen(p: THREE.Vector3): { x: number; y: number; behind: boolean } { const v = V(p.x, p.y, p.z).project(this.cam); return { x: ((v.x + 1) / 2) * this.w, y: ((1 - v.y) / 2) * this.h, behind: v.z > 1 }; }
  /** Whether no building stands between you and this point. */
  private inSight(p: THREE.Vector3): boolean { const way = V(p.x, p.y, p.z).sub(this.cam.position), ray = new THREE.Raycaster(this.cam.position, way.clone().normalize(), 1, way.length() - 1.2); ray.camera = this.cam; return !ray.intersectObjects(this.city.tiles.filter((t) => t.root.visible).map((t) => t.root)).some((h) => h.object instanceof THREE.Mesh && !(h.object.material as THREE.Material).transparent); }
  private shopBy(a: Alive): SiteId | null { const near = [...this.shops].filter(([, x]) => x.key !== 'empty').map(([site]) => ({ site, d: Math.hypot(SPOT[site].x - a.top.x, SPOT[site].z - a.top.z) })).sort((x, y) => x.d - y.d)[0]; return near && near.d < NEAR ? near.site : null; }
  /** Somebody on foot you can see right now, well inside the picture. */
  passerby(): Passerby | null {
    const seen = this.living.filter((a) => (a.who === 'walker' || a.who === 'line' || a.who === 'kid') && ((s) => !s.behind && s.x > 70 && s.x < this.w - 70 && s.y > this.roof + 70 && s.y < this.floor - 30)(this.onScreen(a.top)));
    for (let i = 0; i < 6 && seen.length; i++) { const body = seen.splice(Math.floor(Math.random() * seen.length), 1)[0]!; if (this.inSight(body.top)) return { body, near: this.shopBy(body) }; }
    return null;
  }
  /** Puts words over somebody's head for a while. They follow whoever says them, and signs make way for them. A `calls` bubble stays until it is hushed, and is a button. */
  say(text: string, at: THREE.Vector3, secs: number, calls = false, prize = ''): void {
    this.hush(calls); const el = document.createElement(calls ? 'button' : 'div'); el.className = `pin chat ${calls ? 'calls' : ''}`; const words = document.createElement('div'); words.textContent = text; el.style.maxWidth = `${Math.min(214, (text.length > 26 ? Math.ceil(text.length / 2) + 3 : 26) * 7.2 + 28)}px`; el.append(words); // two even lines, with no empty paper beside them
    if (prize) { const b = document.createElement('b'); b.textContent = prize; words.append(b); } if (calls) el.addEventListener('click', () => this.onTap({ kind: 'moment' }));
    this.labels.append(el); this.pins.push({ id: '', at, el, w: 0, h: 0, dx: 0, dy: 0, bubble: { until: this.time + secs, calls } });
  }
  /** Takes away what somebody said, or what somebody is calling. */
  hush(calls: boolean): void { for (const p of this.pins.filter((x) => x.bubble?.calls === calls)) this.unpin(p); }
  get calling(): boolean { return this.pins.some((p) => p.bubble?.calls); }
  private unpin(p: Pin): void { this.pins.splice(this.pins.indexOf(p), 1); p.el.remove(); }
  /** People have their umbrellas up. */
  get raining(): boolean { return this.wet > 0.3; }
  /** Something happens in the street. */
  happen(id: MomentId): StreetMoment { this.clearMoment(); const m = this.moment = new StreetMoment(id, this.here); this.crowd.guests = m.guests; this.traffic.parked = m.car; this.world.add(m.root); return m; }
  clearMoment(): void { const m = this.moment; if (!m) return; this.moment = null; this.crowd.guests = []; this.traffic.parked = null; this.world.remove(m.root); m.dispose(); }

  // ---- every frame ----
  private tick(dt: number): void {
    this.time += dt; this.pace(dt);
    const step = Math.min(dt, 0.05) * Math.max(1, this.rushing); for (const t of [...this.tweens]) { t.t += step; const k = Math.min(1, t.t / t.dur); t.step(k); if (k === 1) { this.tweens.splice(this.tweens.indexOf(t), 1); t.done(); } }
    const ease = 1 - Math.exp(-dt * 3.2); this.vision += (this.visionGoal - this.vision) * ease; this.gloom += (this.gloomGoal - this.gloom) * ease * 0.5; this.wet += ((this.gloomGoal === 1 ? 1 : 0) - this.wet) * ease * 0.5; this.shake *= Math.exp(-dt * 5); this.flash *= Math.exp(-dt * 6);
    const { w, h } = this, u = this.grade.uniforms; u['time']!.value = this.time % 10; u['flash']!.value = this.flash; u['soft']!.value += (this.softGoal - u['soft']!.value) * (1 - Math.exp(-dt * 7)); if (u['soft']!.value < 0.004) u['soft']!.value = 0;
    let lift: number;
    if (this.set) { u['tilt']!.value = 0; this.renderer.shadowMap.needsUpdate = true; this.set.tick(this.calm ? 0.02 : dt, this.cam, this.room); this.airPass.scene = this.set.scene; this.airPass.air = this.set.air; this.renderer.toneMappingExposure = this.set.exposure; this.bloom.strength = 0.1; lift = 0; }
    else { lift = this.shot.lift; this.airPass.scene = this.world; this.airPass.air = this.outside; this.outdoors(dt); }
    this.cam.setViewOffset(w, h, 0, lift * h, w, h); this.cam.updateProjectionMatrix();
    this.composer.render(dt); this.keep(); this.placePins(w, h);
  }

  /**
   * Looks every second and a half. Too few pictures: draws more simply. If that didn't bring more of them, drawing wasn't what held them up
   * (a phone saving its battery only ever shows 30 a second), so the detail comes back and that is as fast as this screen goes.
   */
  private judged = 1.5; private began = 0; private drawn = 0; private late = 0; private best = 60; private tried: number | null = null;
  private pace(dt: number): void {
    const goal = settings.saver ? Math.min(this.best, 30) : this.best;
    this.drawn++; if (dt > 1 / (goal * 0.75)) this.late++;
    if (this.time < this.judged) return;
    this.speed = Math.round(this.drawn / (this.time - this.began));
    const { speed, tried } = this;
    this.tried = null;
    if (tried !== null && speed < tried * 1.12) { this.rung--; this.tune(); this.best = tried; }
    else if (this.late > this.drawn / 2 && this.level < DETAIL.length - 1) { this.rung = this.level + 1; this.tune(); this.tried = speed; }
    else this.best = Math.min(60, Math.max(this.best, speed));
    this.look(1.5);
  }
  private look(secs: number): void { this.began = this.time; this.judged = this.time + secs; this.drawn = this.late = 0; }

  private readonly outside: Air = { light: this.sky.sun, beam: new THREE.Color(), shade: new THREE.Color(), density: 0, height: 4.5, patch: 0.055, reach: 2.8, strength: 1 };
  /** From 0 in daylight to 1 when every lamp is on. */
  private dark = 0;
  private outdoors(dt: number): void {
    const u = this.grade.uniforms;
    const s = this.city, mood = this.market, hurry = this.rush * (1 + mood.boom * 0.8 + mood.crash * 0.5), rush = this.calm ? Math.min(1.4, hurry) : hurry, light: Light = this.sky.set((this.asea ? this.hour : this.told(this.hour)) + (this.rush === 1 ? Math.sin(this.time * 0.05) * 0.12 : 0), this.gloom, this.vision, this.shot.dist);
    const { beam, shade } = this.outside, near = Math.min(1, 40 / this.shot.dist); beam.copy(this.sky.sun.color).multiplyScalar(this.sky.sun.intensity * 0.2); shade.copy(this.sky.fog.color).multiplyScalar(0.42); this.outside.density = (0.006 + near * 0.004 + this.gloom * 0.012) * (1 - this.vision) * this.haze;
    this.estate.tick(this.calm ? dt * 0.4 : dt);
    this.dark = light.lamps; this.stir -= dt; if (this.stir > 0 || this.sunWas.distanceTo(this.sky.sun.position) > 3) { this.sunWas.copy(this.sky.sun.position); this.renderer.shadowMap.needsUpdate = true; }
    this.world.environmentIntensity = light.env; this.renderer.toneMappingExposure = light.expo; u['tilt']!.value = Math.min(1, this.shot.dist / 80); this.bloom.strength = 0.06 + light.lamps * 0.4 + this.vision * 0.5; this.sky.dome.material.uniforms['time']!.value = this.time + this.hour * 3;
    for (const [i, m] of s.windows.entries()) m.emissiveIntensity = light.lamps * 0.95 * (this.calm ? 1 : mood.power(this.time, i)); for (const [i, m] of s.signs.entries()) m.emissiveIntensity = (0.22 + light.lamps * 0.8) * (this.calm ? 1 : mood.power(this.time, i + 3)) * (m.userData['power'] as number) * (1 - this.vision * 0.85); for (const m of s.halos) m.opacity = light.lamps * 0.55; for (const [i, l] of s.lamps.entries()) { const blue = i % 2 === 1, lean = mood.siren(this.time) * (blue ? 1 : -1); l.color.setHex(0xffb878).lerp(blue ? SIREN_BLUE : SIREN_RED, mood.crash); l.intensity = light.lamps * 60 * (1 - mood.crash) + mood.crash * (20 + Math.max(0, lean) * 260); }
    for (const v of [...[...this.shops.values()].map((x) => x.view), ...this.rivals.values()]) v.setLamps(light.lamps * (1 - this.vision * 0.6));
    for (const [i, m] of s.ground.entries()) { m.roughness = 1 - this.wet * 0.62; m.color.setScalar(1 - this.wet * 0.42).lerp(new THREE.Color(1.9, 1.95, 2.05), i === 0 ? this.snowing * 0.16 : this.snowing * 0.75); }
    s.tick(this.time, dt, light.lamps); this.sea.tick(dt); this.crossing?.tick(this.cam);
    this.truck.tick(this.time); this.traffic.tick(dt, rush, light.lamps, this.drivable); this.onBeat(dt); this.moment?.tick(dt); if (this.moment?.over) this.clearMoment(); this.crowd.tick(dt, rush, this.shot.dist, this.shot.turn, this.wet, light.lamps, this.traffic.walk); this.bathers.tick(dt, this.shot.turn); mood.tick(dt, this.time, this.calm); for (const { view } of this.shops.values()) if (view instanceof PlayerStall) view.hum(this.time);
    const wind = (o: THREE.BufferGeometry, step: number, fall: number, high: number) => { const a = o.attributes['position'] as THREE.BufferAttribute; for (let i = 0; i < a.count; i += step) { let y = a.getY(i) - fall * dt; if (y < 0) y += high; a.setY(i, y); if (step === 2) a.setY(i + 1, y + 1.3); else a.setX(i, a.getX(i) + Math.sin(this.time + i) * dt * 0.35); } a.needsUpdate = true; };
    (this.weather.material as THREE.LineBasicMaterial).opacity = this.wet * 0.36; this.weather.visible = this.wet > 0.02; if (this.weather.visible) wind(this.weather.geometry, 2, 46, 40); (this.snow.material as THREE.PointsMaterial).opacity = this.snowing * 0.8 * (1 - this.vision); this.snow.visible = this.snowing > 0; if (this.snow.visible) wind(this.snow.geometry, 1, 3.2, 40);
    this.weather.position.set(this.shot.at.x, 0, this.shot.at.z); this.snow.position.copy(this.weather.position);
    this.flows.visible = this.vision > 0.02; for (const { m, id } of this.tubes) { m.uniforms['t']!.value = this.time; const a = m.uniforms['a']!, goal = this.vision * (this.followed === null || this.followed === 'kept' || this.followed === id ? 1 : 0.16); a.value += (goal - a.value) * (1 - Math.exp(-dt * 9)); }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), zero = V(0, 0, 0), one = V(1, 1, 1);
    this.bits.forEach((b, i) => { if (b.alive) { b.life -= dt; b.v.y -= 18 * dt; b.p.addScaledVector(b.v, dt); b.r.x += b.w.x * dt; b.r.y += b.w.y * dt; if (b.p.y < 0.2) { b.p.y = 0.2; b.v.multiplyScalar(0.45); b.v.y = Math.abs(b.v.y); } if (b.life < 0) b.alive = false; } const coin = b.kind === 'coins' || b.kind === 'jackpot'; m4.compose(b.p, q.setFromEuler(b.r), b.alive && coin ? one : zero); this.coins.setMatrixAt(i, m4); m4.compose(b.p, q, b.alive && !coin ? one : zero); this.specks.setMatrixAt(i, m4); }); this.coins.instanceMatrix.needsUpdate = this.specks.instanceMatrix.needsUpdate = true;
    if (this.drifting) this.shot.turn += dt * 0.022;
    const { at, turn, pitch, dist, fov } = this.shot, sway = this.calm ? 0 : 1, yaw = turn + Math.sin(this.time * 0.21) * 0.012 * sway, flat = Math.cos(pitch) * dist;
    this.cam.fov = fov; this.cam.position.set(at.x + Math.sin(yaw) * flat, at.y + Math.sin(pitch) * dist, at.z + Math.cos(yaw) * flat).add(V(Math.sin(this.time * 61) * this.shake * 0.5, Math.cos(this.time * 73) * this.shake * 0.5, 0)); this.cam.lookAt(at); this.sky.dome.position.copy(this.cam.position); this.sea.follow(this.cam.position);
  }

  /** A bubble floats over a head, next to it, or under it. Whoever is off the screen keeps quiet. */
  private placeBubble(p: Pin, b: { until: number; calls: boolean }, taken: Box[]): void {
    const at = this.onScreen(p.at), x = at.x - p.w / 2, y = at.y - p.h - 9, head: Box = { left: at.x - 6, right: at.x + 6, top: at.y, bottom: at.y + 16 }, spot = at.behind || at.x < 0 || at.x > this.w || at.y < this.roof || at.y > this.floor ? null : nearest(x, y, p, [...taken, head], this.w, this.h), fits = spot !== null && Math.abs(spot.x - x) < p.w / 2 + 34 && Math.abs(spot.y - y) < 110;
    if (!b.calls && (!fits || this.time > b.until)) return this.unpin(p);
    p.el.style.visibility = fits ? 'visible' : 'hidden'; if (!fits) return;
    taken.push({ left: spot.x, right: spot.x + p.w, top: spot.y, bottom: spot.y + p.h }); p.dx = spot.x - x; p.dy = spot.y - y; p.el.style.transform = `translate(${spot.x}px, ${spot.y}px)`;
    p.el.style.setProperty('--tail', `${Math.max(18, Math.min(p.w - 18, at.x - spot.x))}px`); p.el.classList.toggle('under', spot.y > at.y); p.el.classList.toggle('aside', spot.y <= at.y && spot.y + p.h > at.y + 2);
  }

  private placePins(w: number, h: number): void {
    for (const p of this.pins) if (p.w === 0) { p.w = p.el.offsetWidth; p.h = p.el.offsetHeight; } // all measured before any is moved, so the page settles once
    const taken: Box[] = [{ left: 0, right: w, top: 0, bottom: this.roof }, this.rail, { left: 0, right: w, top: this.floor, bottom: h }], room = taken.length, talk = [...taken];
    for (const p of [...this.pins]) if (p.bubble) this.placeBubble(p, p.bubble, talk);
    for (const p of this.pins) {
      if (p.bubble) continue;
      const v = p.at.clone().project(this.cam), x = ((v.x + 1) / 2) * w - p.w / 2, y = ((1 - v.y) / 2) * h - p.h / 2, spot = nearest(x, y, p, taken, w, h);
      if (spot) { taken.push({ left: spot.x, right: spot.x + p.w, top: spot.y, bottom: spot.y + p.h }); p.dx = spot.x - x; p.dy = spot.y - y; p.el.style.transform = `translate(${spot.x}px, ${spot.y}px)`; }
      const seen = p.id || (Math.abs(v.x) < 1 && y > this.roof && y + p.h < this.floor); // a sign without a button is only there for what you are looking at
      p.el.style.visibility = v.z > 1 || !spot || !seen ? 'hidden' : 'visible';
      p.el.classList.toggle('yields', spot !== null && talk.slice(room).some((b) => spot.x < b.right && spot.x + p.w > b.left && spot.y < b.bottom && spot.y + p.h > b.top)); // a sign makes way for whoever is talking
    }
  }
}
