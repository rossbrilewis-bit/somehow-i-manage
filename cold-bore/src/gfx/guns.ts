import * as T from 'three'; import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'; import { getBin, tex2d } from './core'; import { gunMat, Person } from './people';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
/** Hold points in gun space: muzzle to -Z, y up, trigger at the origin. */
export interface GunShape { muzzle: number; sup: number; eye: [number, number]; grip: [number, number]; fore: [number, number]; bolt: boolean; scopeY: number; fp: [number, number, number]; tint?: number }
export const SHAPES: Record<string, GunShape> = {
  mosin: { muzzle: .92, sup: 1.0, eye: [.06, .102], grip: [.075, .0], fore: [-.25, -.002], bolt: true, scopeY: .102 , fp: [.115, -.150, -.29] }, ranger: { muzzle: .80, sup: 1.0, eye: [.16, .083], grip: [.085, -.050], fore: [-.36, -.028], bolt: true, scopeY: .083 , fp: [.115, -.160, -.33] }, vanguard: { muzzle: .715, sup: .9, eye: [.19, .103], grip: [.062, -.062], fore: [-.40, .002], bolt: false, scopeY: .103 , fp: [.115, -.172, -.35] },
  arctic: { muzzle: .865, sup: 1.06, eye: [.18, .1], grip: [.085, -.070], fore: [-.36, -.034], bolt: true, scopeY: .1 , fp: [.115, -.178, -.36], tint: .62 }, sable: { muzzle: .89, sup: 1.09, eye: [.2, .108], grip: [.070, -.072], fore: [-.40, -.034], bolt: true, scopeY: .108 , fp: [.115, -.182, -.36], tint: .62 }, goliath: { muzzle: 1.09, sup: 1.32, eye: [.21, .118], grip: [.068, -.058], fore: [-.44, -.006], bolt: false, scopeY: .118 , fp: [.120, -.200, -.38] },
};
const GL = new GLTFLoader(), cache = new Map<string, Promise<{ root: T.Object3D; c: T.Texture; n: T.Texture; r: T.Texture }>>();
const load = (k: string) => { let p = cache.get(k); if (!p) { p = (async () => { const [b, c, n, r] = await Promise.all([getBin(`guns/${k}.glb`), tex2d(`guns/${k}_c.webp`, { srgb: true, aniso: 8 }), tex2d(`guns/${k}_n.webp`, { aniso: 4 }), tex2d(`guns/${k}_r.webp`, { aniso: 4 })]); const root = (await GL.parseAsync(b, '')).scene; if (k === 'mosin') root.children.forEach(o => o.position.add(V(0, .012, -.31))); return { root, c, n, r }; })(); cache.set(k, p); } return p; };
export class Gun {
  root = new T.Group(); mat: T.ShaderMaterial; parts: Record<string, T.Mesh> = {}; shape: GunShape; suppressed = false;
  static async make(k: string) { return new Gun(k, await load(k)); }
  constructor(public id: string, s: { root: T.Object3D; c: T.Texture; n: T.Texture; r: T.Texture }) { this.shape = SHAPES[id]; this.mat = gunMat(s.c, s.n, s.r); this.mat.uniforms.uTint.value.setScalar(this.shape.tint ?? 1); const r = s.root.clone(true); r.traverse(o => { const m = o as T.Mesh; if (m.isMesh) { m.material = this.mat; m.frustumCulled = false; m.layers.enable(2); this.parts[m.name] = m; } }); this.root.add(r); this.silence(false); }
  silence(on: boolean) { this.suppressed = on; if (this.parts.sup) this.parts.sup.visible = on; }
  get tip() { return this.suppressed && this.parts.sup ? this.shape.sup : this.shape.muzzle; }
  /** 0 = closed, 1 = fully open */
  cycle(k: number) { const b = this.parts.bolt; if (!b || !this.shape.bolt) return; const up = Math.min(1, k * 2.2), back = Math.max(0, k * 2.2 - 1) / 1.2; b.rotation.z = up * .95; b.position.z = back * .085; const y = this.id === 'mosin' ? .051 : .031; b.position.y = y - y * Math.cos(up * .95); b.position.x = y * Math.sin(up * .95); }
}
/** Put both hands on a gun that is already placed in the world. */
const X = V(), Y = V(), Z = V(), Qq = new T.Quaternion();
export function holdGun(p: Person, g: Gun, left = 1, rightTo?: T.Vector3) {
  g.root.updateMatrixWorld(true); g.root.getWorldQuaternion(Qq); X.set(1, 0, 0).applyQuaternion(Qq); Y.set(0, 1, 0).applyQuaternion(Qq); Z.set(0, 0, 1).applyQuaternion(Qq); const s = g.shape, at = (x: number, y: number, z: number) => g.root.localToWorld(V(x, y, z)); const d = (x: number, y: number, z: number) => V().addScaledVector(X, x).addScaledVector(Y, y).addScaledVector(Z, z);
  // wrist sits behind the grip; fingers wrap forward round it
  const rw = rightTo ?? at(.034, s.grip[1] - .018, s.grip[0] + .088); p.reach('R_UpperArm', 'R_Forearm', 'R_Hand', rw, d(.8, -.75, .2)); p.hand('R', d(-.22, .02, -1), d(-1, .12, .2)); p.curl('R', 1.05, 1.5, .55);
  if (left > 0) { const lw = at(.004, s.fore[1] - .050, s.fore[0] + .080); p.reach('L_UpperArm', 'L_Forearm', 'L_Hand', lw, d(-.6, -.9, .1)); p.hand('L', d(.5, .16, -1), d(.42, 1, .1)); p.curl('L', .95, 1.2, .35); }
}
