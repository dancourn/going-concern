import * as THREE from 'three';

/** Lou's tow truck. It's nothing personal. Drives towards +x. */
export class TowTruck {
  readonly root = new THREE.Group();
  private readonly beacon = new THREE.PointLight(0xff9a20, 0, 26, 1.4);
  private readonly bulb = new THREE.MeshBasicMaterial({ color: 0xff9a20 });
  private readonly wheels: THREE.Mesh[] = [];
  private readonly hook = new THREE.Group();

  constructor() {
    const paint = (color: number, roughness = 0.34): THREE.Material => new THREE.MeshPhysicalMaterial({ color, roughness, clearcoat: 0.8, clearcoatRoughness: 0.12 });
    const yellow = paint(0xffc531), ink = paint(0x232946), red = paint(0xf0452e), glass = paint(0x1c3a4a, 0.06), rubber = new THREE.MeshStandardMaterial({ color: 0x1b1c22, roughness: 0.9 }), steel = new THREE.MeshStandardMaterial({ color: 0xc8ccd4, roughness: 0.3, metalness: 0.9 });
    const put = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D = this.root): THREE.Mesh => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
    put(new THREE.BoxGeometry(5.6, 0.5, 2.1), ink, 0, 0.85, 0);
    put(new THREE.BoxGeometry(1.7, 1.7, 2.1), yellow, 1.3, 1.9, 0); put(new THREE.BoxGeometry(1.1, 0.95, 2.14), yellow, 2.6, 1.4, 0);
    put(new THREE.BoxGeometry(0.1, 0.8, 1.8), glass, 2.16, 2.2, 0); put(new THREE.BoxGeometry(0.9, 0.66, 2.16), glass, 1.35, 2.25, 0);
    put(new THREE.BoxGeometry(2.6, 0.5, 2), red, -1.4, 1.3, 0);
    for (const x of [-1.6, 2.1]) for (const z of [-0.95, 0.95]) { this.wheels.push(put(new THREE.CylinderGeometry(0.56, 0.56, 0.4, 20).rotateX(Math.PI / 2), rubber, x, 0.56, z)); put(new THREE.CylinderGeometry(0.24, 0.24, 0.44, 14).rotateX(Math.PI / 2), steel, x, 0.56, z); }
    const boom = put(new THREE.BoxGeometry(3.7, 0.28, 0.3), yellow, -2.1, 2.6, 0); boom.rotation.z = -0.62;
    this.hook.position.set(-3.55, 3.55, 0); this.root.add(this.hook);
    put(new THREE.CylinderGeometry(0.035, 0.035, 1.7, 8), steel, 0, -0.85, 0, this.hook); put(new THREE.TorusGeometry(0.24, 0.07, 10, 20, 4.4), steel, 0, -1.9, 0, this.hook);
    put(new THREE.CylinderGeometry(0.2, 0.24, 0.3, 16), this.bulb, 1.3, 2.92, 0).castShadow = false;
    for (const z of [-0.7, 0.7]) put(new THREE.SphereGeometry(0.17, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff0d0).multiplyScalar(2.6) }), 3.16, 1.35, z).castShadow = false;
    this.beacon.position.set(1.3, 3.5, 0); this.root.add(this.beacon); this.root.scale.setScalar(1.15);
  }

  /** The beacon flashes and the hook swings, whether or not it's moving. */
  tick(t: number): void {
    if (!this.root.parent) return;
    const flash = Math.max(0, Math.sin(t * 7)) ** 3;
    this.beacon.intensity = 40 + flash * 420; this.bulb.color.setHex(0xff9a20).multiplyScalar(0.8 + flash * 5);
    this.hook.rotation.z = Math.sin(t * 2.1) * 0.12;
    for (const w of this.wheels) w.rotation.z = -this.root.position.x / 0.64;
  }
}
