import * as THREE from 'three';
import '../../src/ui/fonts.css';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CREW, dress, figure, type Living, unpackPeople } from '../../src/render/figures';
import { PROPS, prop } from './props';

/** Renders every portrait and prop to a picture with a clear background. tools/studio/shoot.cjs saves them. */
await document.fonts.load('20px "Bagel Fat One"'); await unpackPeople();
const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = true; r.setClearColor(0, 0);
const s = new THREE.Scene(); s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.62;
const key = new THREE.DirectionalLight(0xfff0dc, 2.3), rim = new THREE.DirectionalLight(0xbfe0ff, 2.6); key.position.set(2, 4, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.normalBias = 0.02; key.shadow.radius = 5; Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 }); rim.position.set(-3, 2.4, -3); s.add(key, key.target, rim, rim.target);
const small = document.createElement('canvas'), save = (name: string, big: number, size: number) => { small.width = small.height = size; const g = small.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(r.domElement, 0, 0, big, big, 0, 0, size, size); out[name] = small.toDataURL('image/webp', 0.88); }, out: Record<string, string> = {};
r.setSize(512, 512);
const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 30);
for (const id of location.hash.slice(1).split(',')) {
  const person = CREW.includes(id as Living); let o: THREE.Object3D, done = () => {};
  if (person) { await dress(id as Living); const f = figure(id as Living); f.root.traverse((x) => { if (x instanceof THREE.Mesh) x.material.alphaToCoverage = false; /* or the clear background shines through the hair */ }); f.root.rotation.y = 0.24; f.head.rotation.y = -0.14; f.root.updateMatrixWorld(true); const y = new THREE.Vector3().setFromMatrixPosition(f.head.matrixWorld).y; cam.position.set(0, y + 0.16, 1.75); cam.lookAt(0, y + 0.14, 0); key.target.position.y = rim.target.position.y = y; key.position.y = y + 2.4; rim.position.y = y + 1; o = f.root; done = f.dispose; }
  else { o = prop(id); o.rotation.set(0.3, -0.48, 0); const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), size = b.getSize(new THREE.Vector3()); o.position.sub(c); const d = Math.max(size.x, size.y) * 3.05; cam.position.set(0, 0, d); cam.lookAt(0, 0, 0); key.target.position.y = 0; key.position.y = 4; rim.position.y = 2.4; }
  s.add(o); r.render(s, cam); save(id, 512, person ? 256 : 192); s.remove(o); done();
}
Object.assign(window, { pictures: out });
export const ALL = [...CREW, ...Object.keys(PROPS)];
