import * as THREE from 'three';

interface Hour { t: number; top: number; low: number; glow: number; sun: number; power: number; fill: number; ambient: number; fog: number; haze: number; env: number; lamps: number; expo: number }
/** The look of the avenue through a day. Everything between is interpolated. */
const HOURS: Hour[] = [
  { t: 0, top: 0x05070f, low: 0x1a2238, glow: 0x35405e, sun: 0x8fa9d8, power: 0.55, fill: 0x2a3350, ambient: 0.55, fog: 0x141a2b, haze: 0.0068, env: 0.3, lamps: 1, expo: 1.18 },
  { t: 5.2, top: 0x101a34, low: 0x6b5a72, glow: 0xb87a6a, sun: 0xb8a0c0, power: 0.6, fill: 0x4a4a68, ambient: 0.7, fog: 0x4a4358, haze: 0.0085, env: 0.4, lamps: 1, expo: 1.1 },
  { t: 7, top: 0x3e6590, low: 0xe8b48a, glow: 0xffc890, sun: 0xffc48c, power: 3.2, fill: 0x8fa4bc, ambient: 0.9, fog: 0xcfae98, haze: 0.0075, env: 0.75, lamps: 0.15, expo: 1 },
  { t: 12, top: 0x2f6fb4, low: 0xbcd4e4, glow: 0xffffff, sun: 0xffeccc, power: 4.4, fill: 0xb4d4ff, ambient: 1.1, fog: 0xbfe0f4, haze: 0.004, env: 0.9, lamps: 0, expo: 0.9 },
  { t: 17.6, top: 0x35598a, low: 0xf4b878, glow: 0xffd08a, sun: 0xffbe74, power: 5, fill: 0x9ab4e0, ambient: 0.95, fog: 0xe4bc9a, haze: 0.0044, env: 0.9, lamps: 0.12, expo: 1.02 },
  { t: 19.2, top: 0x1c2748, low: 0xd86a4a, glow: 0xff8a50, sun: 0xff7a48, power: 2.2, fill: 0x5a5a80, ambient: 0.7, fog: 0x8a5450, haze: 0.0075, env: 0.5, lamps: 1, expo: 1.08 },
  { t: 20, top: 0x2b2560, low: 0xe8708e, glow: 0xff8a7a, sun: 0xff8a7a, power: 1.3, fill: 0x62568a, ambient: 0.68, fog: 0x8a5272, haze: 0.0073, env: 0.42, lamps: 1, expo: 1.12 },
  { t: 21, top: 0x070a18, low: 0x2a2a4a, glow: 0x4a4468, sun: 0x8fa9d8, power: 0.5, fill: 0x2c3454, ambient: 0.6, fog: 0x1a1d34, haze: 0.007, env: 0.32, lamps: 1, expo: 1.18 },
  { t: 24, top: 0x05070f, low: 0x1a2238, glow: 0x35405e, sun: 0x8fa9d8, power: 0.55, fill: 0x2a3350, ambient: 0.55, fog: 0x141a2b, haze: 0.0068, env: 0.3, lamps: 1, expo: 1.18 },
];

export interface Light { lamps: number; expo: number; env: number; night: boolean }

export class Sky {
  readonly dome: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  readonly sun = new THREE.DirectionalLight(0xffffff, 3);
  readonly fill = new THREE.HemisphereLight(0xffffff, 0x3a2c24, 1);
  readonly fog = new THREE.FogExp2(0xffffff, 0.006);
  private readonly a = new THREE.Color(); private readonly b = new THREE.Color();

  constructor() {
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, dir: { value: new THREE.Vector3() }, time: { value: 0 }, cover: { value: 0.45 }, dim: { value: 1 }, night: { value: 0 } },
      vertexShader: 'varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 top,low,glow,dir; uniform float time,cover,dim,night; varying vec3 v;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.; a*=.5; } return s; }
void main(){ vec3 d=normalize(v); float y=max(d.y,0.); vec3 c=mix(low,top,pow(min(y*1.7,1.),.62));
float s=max(dot(d,normalize(dir)),0.); c+=glow*(pow(s,7.)*.55+pow(s,60.)*.8+smoothstep(.9994,.9998,s)*9.*(1.-night*.6));
if(d.y>.015){ vec2 p=d.xz/(d.y+.14)*1.5+vec2(time*.012,0.); float k=smoothstep(1.-cover-.12,1.-cover+.32,fbm(p)); vec3 cl=mix(low*.95,glow*1.05+.08,pow(s,2.)*.75+.18); c=mix(c,cl,k*.72*smoothstep(.0,.2,d.y)); }
if(night>.0&&d.y>.02){ vec2 p=d.xz/(1.+d.y)*110.,g=floor(p); float w=h(g); c+=step(.97,w)*smoothstep(.42,.0,length(fract(p)-.5))*(.25+.75*h(g+9.))*(.75+.25*sin(time*3.+w*900.))*night*smoothstep(.02,.2,d.y)*1.3; }
gl_FragColor=vec4(c*dim,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
    }));
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.05;
  }

  private readonly centre = new THREE.Vector3();
  /** Fits the shadows to the part of the city that exists. */
  frame(x: number, z: number, radius: number): void {
    this.centre.set(x, 0, z); const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -radius; cam.right = cam.top = radius; cam.near = 5; cam.far = 320; cam.updateProjectionMatrix();
  }

  /** `gloom` darkens for bad weather, `vision` for Money Vision. The air clears as the camera climbs to `distance`. */
  set(hour: number, gloom: number, vision: number, distance: number): Light {
    const t = ((hour % 24) + 24) % 24, i = HOURS.findIndex((h) => h.t > t), p = HOURS[i - 1]!, q = HOURS[i]!, k = (t - p.t) / (q.t - p.t);
    const col = (key: 'top' | 'low' | 'glow' | 'sun' | 'fill' | 'fog'): THREE.Color => this.a.setHex(p[key]).lerp(this.b.setHex(q[key]), k).clone();
    const num = (key: 'power' | 'ambient' | 'haze' | 'env' | 'lamps' | 'expo'): number => p[key] + (q[key] - p[key]) * k;
    const grey = new THREE.Color(0x707a86), deep = new THREE.Color(0x04070a), keep = 1 - vision * 0.9;
    const day = t > 5.6 && t < 20, a = day ? ((t - 5.6) / 14.4) * Math.PI : 2.1;
    const dir = day ? new THREE.Vector3(Math.cos(a) * 0.95, Math.max(0.12, Math.sin(a) * 0.95), 0.52).normalize() : new THREE.Vector3(-0.5, 0.8, 0.45).normalize();
    this.sun.position.copy(dir).multiplyScalar(160).add(this.centre);
    this.sun.target.position.copy(this.centre);
    // The light fades out before the sun hands over to the moon, so nothing jumps.
    const handover = Math.min(1, Math.min(Math.abs(t - 5.6), Math.abs(t - 20)) / 0.7);
    this.sun.color.copy(col('sun')); this.sun.intensity = num('power') * (1 - gloom * 0.62) * keep * handover;
    this.fill.color.copy(col('fill')); this.fill.groundColor.set(0x6a5648).lerp(this.sun.color, 0.35).multiplyScalar(0.55 + 0.1 * num('power')); this.fill.intensity = num('ambient') * 1.5 * (1 - gloom * 0.15) * (1 - vision * 0.93);
    this.fog.color.copy(col('fog').lerp(grey, gloom * 0.55 * num('env')).lerp(deep, vision)); this.fog.density = num('haze') * Math.min(1, 30 / distance) * (1 + gloom * 0.7);
    const u = this.dome.material.uniforms, set = (key: string, c: THREE.Color) => (u[key]!.value as THREE.Color).copy(c);
    set('top', col('top').lerp(grey, gloom * 0.5 * num('env'))); set('low', col('low').lerp(grey, gloom * 0.6 * num('env'))); set('glow', col('glow').multiplyScalar((1 - gloom * 0.85) * handover));
    (u['dir']!.value as THREE.Vector3).copy(dir); u['cover']!.value = 0.44 + gloom * 0.42; u['dim']!.value = 1 - vision * 0.94;
    const night = t < 5.6 || t > 20; u['night']!.value = night ? handover : 0;
    return { lamps: Math.max(num('lamps'), gloom * 0.8) * (1 - vision * 0.85), expo: num('expo'), env: num('env') * (1 - gloom * 0.35) * (1 - vision * 0.94), night };
  }
}
