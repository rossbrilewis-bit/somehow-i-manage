import * as T from 'three'; import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'; import { getBin, pack2d, tex2d } from './core'; import { gunMat, Person } from './people';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
/** Hold points in gun space: muzzle to -Z, y up, trigger at the origin. */
export interface GunShape { muzzle: number; sup: number; eye: [number, number]; grip: [number, number]; fore: [number, number]; bolt: boolean; scopeY: number; fp: [number, number, number]; tint?: number; pump?: boolean; pistol?: boolean }
export const SHAPES: Record<string, GunShape> = {
  mosin: { muzzle: .92, sup: 1.0, eye: [.06, .102], grip: [.075, .0], fore: [-.25, -.002], bolt: true, scopeY: .102 , fp: [.115, -.150, -.29] }, ranger: { muzzle: .80, sup: 1.0, eye: [.16, .083], grip: [.085, -.050], fore: [-.36, -.028], bolt: true, scopeY: .083 , fp: [.115, -.160, -.33] }, vanguard: { muzzle: .715, sup: .9, eye: [.19, .103], grip: [.062, -.062], fore: [-.40, .002], bolt: false, scopeY: .103 , fp: [.115, -.172, -.35] },
  arctic: { muzzle: .865, sup: 1.06, eye: [.18, .1], grip: [.085, -.070], fore: [-.36, -.034], bolt: true, scopeY: .1 , fp: [.115, -.178, -.36], tint: .62 }, sable: { muzzle: .89, sup: 1.09, eye: [.2, .108], grip: [.070, -.072], fore: [-.40, -.034], bolt: true, scopeY: .108 , fp: [.115, -.182, -.36], tint: .62 }, goliath: { muzzle: 1.09, sup: 1.32, eye: [.21, .118], grip: [.068, -.058], fore: [-.44, -.006], bolt: false, scopeY: .118 , fp: [.120, -.200, -.38] },
  karst: { muzzle: .50, sup: .655, eye: [.15, .092], grip: [.062, -.060], fore: [-.235, -.050], bolt: false, scopeY: .092, fp: [.110, -.165, -.30] }, vostok: { muzzle: .512, sup: .675, eye: [.21, .071], grip: [.050, -.052], fore: [-.215, -.008], bolt: false, scopeY: .0705, fp: [.110, -.155, -.31] }, wasp: { muzzle: .315, sup: .495, eye: [.13, .090], grip: [.050, -.056], fore: [-.190, -.018], bolt: false, scopeY: .090, fp: [.105, -.165, -.30] }, stitch: { muzzle: .226, sup: .405, eye: [.13, .094], grip: [.032, -.056], fore: [-.125, -.050], bolt: false, scopeY: .094, fp: [.105, -.165, -.32] },
  anvil: { muzzle: .615, sup: .815, eye: [.16, .112], grip: [.068, -.058], fore: [-.235, -.020], bolt: false, scopeY: .112, fp: [.125, -.190, -.33] }, breaker: { muzzle: .522, sup: .72, eye: [.20, .050], grip: [.095, -.022], fore: [-.255, -.018], bolt: false, scopeY: .0565, fp: [.110, -.145, -.31], pump: true }, sidekick: { muzzle: .131, sup: .263, eye: [.36, .0572], grip: [.052, -.030], fore: [.036, -.036], bolt: false, scopeY: .0572, fp: [.080, -.135, -.42], pistol: true }, marshal: { muzzle: .150, sup: .282, eye: [.37, .0592], grip: [.054, -.034], fore: [.038, -.040], bolt: false, scopeY: .0592, fp: [.080, -.140, -.43], pistol: true },
};
const GL = new GLTFLoader(), cache = new Map<string, Promise<{ root: T.Object3D; c: T.Texture; n: T.Texture; r: T.Texture }>>();
/** The player's own gun fills the screen, so it gets full pictures; guns in other hands get compressed ones. */
const load = (k: string, mine = false) => { const id = k + (mine ? '!' : ''); let p = cache.get(id); if (!p) { p = (async () => { const pic = (q: string, o: { srgb?: boolean; aniso: number }) => mine ? tex2d(`guns/${k}_${q}.webp`, o) : pack2d(`guns/${k}_${q}`, o), [b, c, n, r] = await Promise.all([getBin(`guns/${k}.glb`), pic('c', { srgb: true, aniso: 8 }), pic('n', { aniso: 4 }), pic('r', { aniso: 4 })]); const root = (await GL.parseAsync(b, '')).scene; if (k === 'mosin') root.children.forEach(o => o.position.add(V(0, .012, -.31))); return { root, c, n, r }; })(); cache.set(id, p); } return p; };
const lows = new Map<string, Promise<T.Object3D>>(), light = (k: string) => { let p = lows.get(k); if (!p) { p = getBin(`guns/${k}_l.glb`).then(async b => { const r = (await GL.parseAsync(b, '')).scene; if (k === 'mosin') r.children.forEach(o => o.position.add(V(0, .012, -.31))); return r; }); lows.set(k, p); } return p; };
/** Let go of the full-size pictures of guns the player no longer carries. */
export function dropGuns(keep: string[]) { for (const [id, p] of cache) if (id.endsWith('!') && !keep.includes(id.slice(0, -1))) { cache.delete(id); void p.then(s => { s.c.dispose(); s.n.dispose(); s.r.dispose(); s.root.traverse(o => { if ((o as T.Mesh).isMesh) (o as T.Mesh).geometry.dispose(); }); }); } }
export class Gun {
  root = new T.Group(); mat: T.ShaderMaterial; parts: Record<string, T.Mesh> = {}; shape: GunShape; suppressed = false;
  static async make(k: string) { return new Gun(k, await load(k, true)); }
  /** For soldiers: also carries a light version for when they are further off. */
  static async carried(k: string) { const [s, l] = await Promise.all([load(k), light(k)]), g = new Gun(k, s), r = (g.far = l.clone(true)); r.traverse(o => { const m = o as T.Mesh; if (m.isMesh) { m.material = g.mat; m.frustumCulled = false; m.layers.enable(2); if (m.name === 'sup') g.farSup = m; } }); r.visible = false; g.root.add(r); g.silence(g.suppressed); return g; }
  private far: T.Object3D | null = null; private farSup: T.Mesh | null = null; private near = true;
  detail(near: boolean) { if (!this.far || near === this.near) return; this.near = near; this.far.visible = !near; this.root.children[0].visible = near; }
  constructor(public id: string, s: { root: T.Object3D; c: T.Texture; n: T.Texture; r: T.Texture }) { this.shape = SHAPES[id]; this.mat = gunMat(s.c, s.n, s.r); this.mat.uniforms.uTint.value.setScalar(this.shape.tint ?? 1); const r = s.root.clone(true); r.traverse(o => { const m = o as T.Mesh; if (m.isMesh) { m.material = this.mat; m.frustumCulled = false; m.layers.enable(2); this.parts[m.name] = m; } }); this.root.add(r); this.silence(false); }
  silence(on: boolean) { this.suppressed = on; if (this.parts.sup) this.parts.sup.visible = on; if (this.farSup) this.farSup.visible = on; }
  /** Shotgun pump: 0 forward, 1 fully back. The left hand rides on it. */
  slideTo(k: number) { this.foreZ = k * .085; if (this.parts.pump) this.parts.pump.position.z = this.foreZ; }
  foreZ = 0;
  get tip() { return this.suppressed && this.parts.sup ? this.shape.sup : this.shape.muzzle; }
  /** 0 = closed, 1 = fully open */
  cycle(k: number) { const b = this.parts.bolt; if (!b || !this.shape.bolt) return; const up = Math.min(1, k * 2.2), back = Math.max(0, k * 2.2 - 1) / 1.2; b.rotation.z = up * .95; b.position.z = back * .085; const y = this.id === 'mosin' ? .051 : .031; b.position.y = y - y * Math.cos(up * .95); b.position.x = y * Math.sin(up * .95); }
}
/** Put both hands on a gun that is already placed in the world. */
const X = V(), Y = V(), Z = V(), Qq = new T.Quaternion();
/** Where the supporting wrist can really go: back along the stock by up to `most` until the arm is long enough. In first person the shoulder, which is never seen, then leans in for whatever is left. */
function within(p: Person, to: T.Vector3, back: T.Vector3, most: number, lean: boolean) {
  const U = p.bone('L_UpperArm'), F = p.bone('L_Forearm'), H = p.bone('L_Hand'), rest: T.Vector3 = U.userData.rest ??= U.position.clone(); if (!U.position.equals(rest)) { U.position.copy(rest); U.updateMatrixWorld(true); }
  const a = V().setFromMatrixPosition(U.matrixWorld), f = V().setFromMatrixPosition(F.matrixWorld), e = V().setFromMatrixPosition(H.matrixWorld), L = (a.distanceTo(f) + f.distanceTo(e)) * .97; let k = 0; while (k < most && to.distanceTo(a) > L) { to.addScaledVector(back, .01); k += .01; }
  const d = to.clone().sub(a), over = d.length() - L; if (lean && over > 0) { a.addScaledVector(d.normalize(), over); U.position.copy(U.parent!.worldToLocal(a)); U.updateMatrixWorld(true); } return to;
}
export function holdGun(p: Person, g: Gun, left = 1, rightTo?: T.Vector3, lean = false) {
  g.root.updateMatrixWorld(true); g.root.getWorldQuaternion(Qq); X.set(1, 0, 0).applyQuaternion(Qq); Y.set(0, 1, 0).applyQuaternion(Qq); Z.set(0, 0, 1).applyQuaternion(Qq); const s = g.shape, at = (x: number, y: number, z: number) => g.root.localToWorld(V(x, y, z)); const d = (x: number, y: number, z: number) => V().addScaledVector(X, x).addScaledVector(Y, y).addScaledVector(Z, z);
  // wrist sits behind the grip; fingers wrap forward round it
  const rw = rightTo ?? at(.034, s.grip[1] - .018, s.grip[0] + .088); p.reach('R_UpperArm', 'R_Forearm', 'R_Hand', rw, d(.8, -.75, .2)); p.hand('R', d(-.22, .02, -1), d(-1, .12, .2)); p.curl('R', 1.05, 1.5, .55);
  if (left > 0 && s.pistol) { const lw = at(-.050, s.fore[1] - .034, s.fore[0] + .070); p.reach('L_UpperArm', 'L_Forearm', 'L_Hand', lw, d(-.8, -.8, .15)); p.hand('L', d(.55, .12, -1), d(1, .1, .45)); p.curl('L', .95, 1.35, .5); } else if (left > 0) { const lw = within(p, at(lean ? -.014 : .004, s.fore[1] - .050, s.fore[0] + .080 + g.foreZ), Z, lean || s.pump ? .02 : Math.min(.13, Math.max(0, -.14 - s.fore[0])), lean); p.reach('L_UpperArm', 'L_Forearm', 'L_Hand', lw, d(-.6, -.9, .1)); p.hand('L', d(.5, .16, -1), d(.42, 1, .1)); p.curl('L', .95, 1.2, .35); }
}
