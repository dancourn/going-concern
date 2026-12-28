import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { glow, texture } from './textures';

// The air over both cities: cloud shadows, wind in the leaves and the washing, smoke, and lights that somebody forgot. All of it happens on the graphics card.

/** The clock everything here runs on, in seconds. A plain list of numbers, because three.js hands those to every material without making a copy. */
const AIR = new Float32Array([0, 0]);
/** Moves the air on. Whichever city is showing calls this every frame. */
export function blow(time: number): void { AIR[0] = time; }

// Soft shadows of clouds drift over everything the sun shines on. Rooms have no fog, and so no clouds either.
THREE.ShaderLib.physical.uniforms['air'] = { value: AIR };
THREE.ShaderChunk.lights_pars_begin += `
#ifdef STANDARD
uniform vec2 air;
vec3 airAt() { return cameraPosition - vViewPosition * mat3( viewMatrix ); }
float airHash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float cloudAt( vec2 p ) { p = p * .034 + air.x * vec2( .034, .021 ); return smoothstep( .5, 1.7, sin( p.x * 1.7 + 1.3 * sin( p.y * 1.3 ) ) + sin( p.y * 2.1 - p.x * .6 + 2. ) + .45 * sin( p.x * 3.7 + p.y * 2.9 + sin( p.x * 2. ) * 1.4 ) ); }
#endif`;
const SUN = 'getDirectionalLightInfo( directionalLight, directLight );';
if (!THREE.ShaderChunk.lights_fragment_begin.includes(SUN)) throw new Error('three.js lights the world differently now');
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(SUN, `${SUN}
#if defined( STANDARD ) && defined( USE_FOG )
directLight.color *= 1. - .5 * cloudAt( airAt().xz );
#endif`);

const std = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial(o);
/** Changes a material's shader. `name` tells it apart from every other one. */
function bend(m: THREE.MeshStandardMaterial, name: string, vertex: [string, string][], fragment: [string, string][] = []): THREE.MeshStandardMaterial {
  const swap = (code: string, list: [string, string][]): string => list.reduce((c, [at, to]) => c.replace(`#include <${at}>`, `#include <${at}>\n${to}`), code);
  m.onBeforeCompile = (s) => { s.vertexShader = swap(s.vertexShader, vertex); s.fragmentShader = swap(s.fragmentShader, fragment); };
  m.customProgramCacheKey = () => name; return m;
}

/** Leaves on trees move one by one. A smooth crown out in the fields leans as a whole, and is lighter on top. */
export const leafy = (): THREE.MeshStandardMaterial => bend(std({ color: 0x5f9a3a, roughness: 0.8, side: THREE.DoubleSide }), 'leafy', [
  ['common', 'uniform vec2 air; varying float vTop; varying vec2 vTree;'],
  ['project_vertex', `{ vec4 at = vec4( transformed, 1. );
#ifdef USE_INSTANCING
at = instanceMatrix * vec4( 0., 0., 0., 1. ); vTop = 1.; float own = 1.;
#else
vTop = .5 + .5 * normal.y; float own = 0.;
#endif
at = modelMatrix * at; vTree = at.xz; float gust = .6 + .4 * sin( air.x * .7 + at.x * .08 + at.z * .05 ), high = smoothstep( .6, 4., at.y ), ph = at.x * 7. + at.z * 11. + at.y * 5.;
vec3 sway = vec3( sin( air.x * 1.5 + at.x * .4 + at.z * .3 ) * .11 + sin( air.x * 5.3 + ph ) * .06 * own, sin( air.x * 6.1 + ph * 1.3 ) * .05 * own, cos( air.x * 1.2 + at.x * .3 ) * .08 ) * gust * high;
mvPosition.xyz += ( viewMatrix * vec4( sway, 0. ) ).xyz; gl_Position = projectionMatrix * mvPosition; }`],
], [
  ['common', 'varying float vTop; varying vec2 vTree;'],
  ['color_fragment', 'diffuseColor.rgb *= mix( vec3( .56, .74, .72 ), vec3( 1.1, 1.06, .9 ), vTop ) * ( .92 + .16 * sin( vTree.x * .7 ) * sin( vTree.y * .9 ) );'],
]);

/** Paint for things out in the fields. A corner with a `hop` above zero jumps for joy now and then, each at its own moment. */
export const lively = (): THREE.MeshStandardMaterial => bend(std({ vertexColors: true, roughness: 0.85 }), 'lively', [
  ['common', 'uniform vec2 air; attribute float hop;'],
  ['begin_vertex', 'float leap = fract( air.x * .09 + hop * 7.31 ) * 15.; transformed.y += step( .001, hop ) * step( leap, 2. ) * abs( sin( leap * 3.1416 ) ) * .55;'],
]);
/** Cloth on a line. Each corner has a `loose`: how far the wind can carry it. */
export const washing = (): THREE.MeshStandardMaterial => bend(std({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), 'washing', [
  ['common', 'uniform vec2 air; attribute float loose;'],
  ['begin_vertex', 'transformed += vec3( .8, .25, 1. ) * loose * ( sin( air.x * 2.6 + position.x * 1.5 + position.z * 1.2 - position.y * 1.8 ) * .75 + .35 * sin( air.x * 1.1 + position.x * .3 ) );'],
]);
/** Marks how loose each corner of a piece of cloth is, by how far it hangs below `top`. */
export function hung(g: THREE.BufferGeometry, top: number, k: number): THREE.BufferGeometry {
  const at = g.attributes['position']!, a = new Float32Array(at.count); for (let i = 0; i < a.length; i++) a[i] = Math.max(0, top - at.getY(i)) * k;
  g.setAttribute('loose', new THREE.BufferAttribute(a, 1)); return g;
}

/** Still water in a garden: a net of light on the bottom, rings, and the sun in it now and then. */
export const pool = (): THREE.MeshStandardMaterial => bend(std({ color: 0x35b4d2, roughness: 0.16, metalness: 0.1 }), 'pool', [], [
  ['color_fragment', `vec3 spotAt = airAt(); vec2 w = spotAt.xz; float t = air.x, net = pow( 1. - abs( sin( w.x * 2.1 + sin( w.y * 1.7 + t * .8 ) * 1.3 + t * .3 ) + cos( w.y * 1.9 - t * .35 + sin( w.x * 1.5 - t * .5 ) * 1.4 ) ) * .5, 9. );
diffuseColor.rgb = mix( diffuseColor.rgb * .9, vec3( .6, .93, 1. ), net * .55 );`],
  ['emissivemap_fragment', '{ vec2 g = floor( w * 1.6 ), f = fract( w * 1.6 ) - .5; float h = airHash( g ); totalEmissiveRadiance += vec3( 1., .97, .85 ) * smoothstep( .3, 0., length( f ) ) * pow( max( 0., sin( t * ( 1.2 + h ) + h * 40. ) ), 14. ) * step( .55, h ) * directionalLights[ 0 ].color * .5; }'],
]);

/** Gives a wall people: now and then a window goes dark, and another one lights up. */
export function lived(m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  return bend(m, 'lived', [], [['emissivemap_fragment', '{ vec2 cell = floor( vEmissiveMapUv * 8. ); float h = airHash( cell ); totalEmissiveRadiance *= .06 + .94 * smoothstep( .2, .204, fract( h * 7. + air.x * ( .006 + .012 * h ) ) ); }']]);
}

/** Where smoke comes from, and how big the puffs are. */
export interface Vent { x: number; y: number; z: number; size: number }
const PUFFS = 6, CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const;
/** Puffs of steam and chimney smoke. One material does for a whole city. */
export const smoky = (): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { air: { value: AIR }, tone: { value: new THREE.Color() } },
  vertexShader: `uniform vec2 air; attribute vec4 puff; varying vec2 vC; varying float vA;
void main() { float k = fract( puff.z + air.x * .085 ), s = puff.w; vC = puff.xy; vA = sin( k * 3.1416 ) * ( 1. - k * .35 );
  vec3 p = position + vec3( k * k * 2.6 + sin( k * 5. + position.x ) * .3, k * 5., sin( k * 4. + position.z ) * .3 ) * s; vec4 mv = viewMatrix * modelMatrix * vec4( p, 1. ); mv.xy += puff.xy * s * ( .34 + k * 1.15 ); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: 'uniform vec3 tone; varying vec2 vC; varying float vA; void main() { gl_FragColor = vec4( tone, vA * .62 * smoothstep( 1., .45, length( vC ) ) ); }',
});
export function smoke(vents: readonly Vent[], m: THREE.ShaderMaterial): THREE.Mesh {
  const pos: number[] = [], puff: number[] = []; for (const { x, y, z, size } of vents) for (let i = 0; i < PUFFS; i++) for (const [a, b] of CORNERS) { pos.push(x, y, z); puff.push(a, b, i / PUFFS + ((x * 0.37) % 1), size); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('puff', new THREE.Float32BufferAttribute(puff, 4)); const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o;
}

/** The glow round street lamps and the pools of light under them. The stage turns up its `opacity` when it gets dark. */
export function glowing(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ map: texture(glow(), true), vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 corner;').replace('#include <project_vertex>', '#include <project_vertex>\nmvPosition.xy += corner; gl_Position = projectionMatrix * mvPosition;'); };
  m.customProgramCacheKey = () => 'glowing'; return m;
}
/** All the lamps of one block in one piece. */
export function glows(at: readonly (readonly [x: number, y: number, z: number])[], m: THREE.MeshBasicMaterial): THREE.Mesh {
  const one = (x: number, y: number, z: number, size: number, flat: boolean, hex: number): THREE.BufferGeometry => {
    const g = new THREE.PlaneGeometry(size, size), n = 4, p = g.attributes['position']!, corner = new Float32Array(n * 2), c = new THREE.Color(hex), color = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = p.getX(i), b = p.getY(i); if (flat) p.setXYZ(i, x + a, y, z - b); else { corner.set([a, b], i * 2); p.setXYZ(i, x, y, z); } c.toArray(color, i * 3); }
    g.setAttribute('corner', new THREE.BufferAttribute(corner, 2)); g.setAttribute('color', new THREE.BufferAttribute(color, 3)); return g;
  };
  const o = new THREE.Mesh(mergeGeometries(at.flatMap(([x, y, z]) => [one(x, y, z, 4.4, false, 0xffb860), one(x, 0.24, z, 11, true, 0xff9c40)])), m); o.frustumCulled = false; return o;
}
