import * as T from 'three'; import { Person } from './people'; import { Gun, holdGun } from './guns';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), clamp = T.MathUtils.clamp, q1 = new T.Quaternion(), q2 = new T.Quaternion(), e1 = new T.Euler(0, 0, 0, 'YXZ');
export type Stance = 'stand' | 'crouch' | 'prone' | 'climb';
/** Pose state for an armed soldier. yaw 0 faces -Z, like the camera. */
export interface Pose { x: number; y: number; z: number; yaw: number; pitch: number; vx: number; vz: number; stance: Stance; aim: number; air?: boolean; climb?: number }
export class Soldier {
  gun!: Gun; gunRoot = new T.Group(); private legYaw = 0; crouch = 0; prone = 0; climb = 0; aim = 0; kick = 0; reload = 0; bolt = 0; private crawl = 0; private speed = 0; private first = true;
  constructor(public p: Person, gun: Gun) { this.setGun(gun); }
  static async make(name: string, gun: string) { const [p, g] = await Promise.all([Person.make(name), Gun.carried(gun)]); return new Soldier(p, g); }
  setGun(g: Gun) { this.gun?.root.removeFromParent(); this.gun = g; this.gunRoot.add(g.root); }
  add(s: T.Object3D) { s.add(this.p.root, this.gunRoot); } remove() { this.p.root.removeFromParent(); this.gunRoot.removeFromParent(); }
  show(v: boolean) { this.p.root.visible = v; this.gunRoot.visible = v; }
  update(dt: number, s: Pose) {
    const p = this.p, k = this.first ? 1 : Math.min(1, dt * 9); if (p.rag) { p.update(dt); return; }
    this.crouch += ((s.stance === 'crouch' ? 1 : 0) - this.crouch) * k; this.prone += ((s.stance === 'prone' ? 1 : 0) - this.prone) * Math.min(1, k * .7); this.climb += ((s.stance === 'climb' ? 1 : 0) - this.climb) * k; this.aim += (s.aim - this.aim) * k; this.kick *= Math.exp(-dt * 9);
    const sp = Math.hypot(s.vx, s.vz); this.speed += (sp - this.speed) * k; const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw); let back = false, want = s.yaw;
    if (sp > .4) { const mv = Math.atan2(-s.vx, -s.vz); let d = ang(mv - s.yaw); if (Math.abs(d) > 1.85) { back = true; d = ang(d + Math.PI); } want = s.yaw + clamp(d, -1.25, 1.25); } else if (Math.abs(ang(this.legYaw - s.yaw)) < .7) want = this.legYaw;
    this.legYaw += ang(want - this.legYaw) * (this.first ? 1 : Math.min(1, dt * 8)); this.first = false; p.root.position.set(s.x, s.y, s.z); p.root.rotation.set(0, this.legYaw + Math.PI, 0);
    const clip = this.speed < .35 || s.stance === 'climb' || s.stance === 'prone' ? 'idle' : this.speed < 2.6 ? 'walk' : this.speed < 5.4 ? 'run' : 'sprint', nat = clip === 'walk' ? 1.45 : clip === 'run' ? 3.6 : clip === 'sprint' ? 5.6 : 1; p.play(clip, .18, clip === 'idle' ? 1 : (back ? -1 : 1) * clamp(this.speed / nat, .5, 1.9)); this.crawl += dt * (s.stance === 'prone' ? this.speed * 3.2 : 0);
    p.update(dt, () => this.pose(s, fx, fz));
  }
  private pose(s: Pose, fx: number, fz: number) {
    const p = this.p, F = V(fx, 0, fz), R = V(-fz, 0, fx), pr = this.prone, cr = this.crouch * (1 - pr); const pel = p.bone('Pelvis');
    // feet stay where the clip put them while the hips drop
    if (cr > .02) { const lf = p.pos('L_Foot'), rf = p.pos('R_Foot'); const still = clamp(1 - this.speed, 0, 1); lf.addScaledVector(F, .20 * still * cr); rf.addScaledVector(F, -.24 * still * cr); lf.addScaledVector(R, -.05 * cr); rf.addScaledVector(R, .05 * cr); this.shift(pel, V(0, -.40 * cr, 0)); p.reach('L_Thigh', 'L_Calf', 'L_Foot', lf, F.clone().addScaledVector(R, -.25)); p.reach('R_Thigh', 'R_Calf', 'R_Foot', rf, F.clone().addScaledVector(R, .35)); for (const f of ['L_Foot', 'R_Foot']) p.turn(p.bone(f), p.pos(f.replace('Foot', 'Toe0')).sub(p.pos(f)), F.clone().multiplyScalar(.14).add(V(0, f[0] === 'R' ? -.10 : -.06, 0))); }
    if (pr > .01) { const c = p.root.position; const h = p.pos('Pelvis').y - c.y; q1.setFromAxisAngle(R, -pr * 1.42); const w = pel.getWorldQuaternion(q2).premultiply(q1); p.setWorldQ(pel, w); this.shift(pel, V(0, (.17 - h) * pr, 0).addScaledVector(F, -.55 * pr)); if (pr > .5) { const B = p.pos('Pelvis'), st = Math.sin(this.crawl), mv = clamp(this.speed, 0, 1); for (const [sd, sg] of [['L', -1], ['R', 1]] as const) { const u = Math.max(0, st * sg) * mv; const f = B.clone().addScaledVector(F, -.88 + u * .34).addScaledVector(R, sg * (.2 + u * .1)); f.y = c.y + .09; p.reach(`${sd}_Thigh`, `${sd}_Calf`, `${sd}_Foot`, f, R.clone().multiplyScalar(sg).addScaledVector(F, .4).add(V(0, .15, 0))); p.turn(p.bone(`${sd}_Foot`), p.pos(`${sd}_Toe0`).sub(p.pos(`${sd}_Foot`)), F.clone().multiplyScalar(-1).add(V(0, -.25, 0)).addScaledVector(R, sg * .5)); } } }
    // face the chest where the rifle points, bladed a little to the right
    const cl = this.climb, dir = V(fx * Math.cos(s.pitch), Math.sin(s.pitch), fz * Math.cos(s.pitch)); const chestF = this.chestF(); const bl = (this.aim * .55 + .15) * (1 - pr) * (1 - cl); const wantF = V(fx, 0, fz).applyAxisAngle(UP, -bl); const cy = ang(Math.atan2(wantF.x, wantF.z) - Math.atan2(chestF.x, chestF.z)); const pit = pr > .5 ? .62 + s.pitch * .5 : s.pitch * .75 - .10 * this.aim - cr * .12 - (this.speed > 4 ? .16 : 0);
    if (cl < .5) { ['Spine', 'Spine1', 'Spine2'].forEach((b, i) => { const wgt = [.25, .35, .4][i]; q1.setFromAxisAngle(R, pit * wgt).multiply(q2.setFromAxisAngle(UP, pr > .5 ? 0 : cy * wgt)); p.spin(p.bone(b), q1); }); }
    // rifle: butt in the shoulder when aiming, across the chest when running
    const a = this.aim * (1 - cl), sh = p.pos('R_UpperArm'), ch = p.pos('Spine2'); const S = sh.clone().addScaledVector(R, -.045).addScaledVector(F, .06).add(V(0, .005, 0)).addScaledVector(dir, .30 - this.kick * .05); const D = ch.clone().addScaledVector(F, .22).addScaledVector(R, .09).add(V(0, -.20, 0)); const g = this.gunRoot; g.position.copy(D).lerp(S, a);
    e1.set(s.pitch + this.kick * .06, s.yaw, 0); q1.setFromEuler(e1); const run = clamp((this.speed - 2) / 2, 0, 1); e1.set(-.45 + run * .75, s.yaw + .55 + run * .35, -.15); q2.setFromEuler(e1); g.quaternion.copy(q2.slerp(q1, a)); if (cl > .5) { g.position.copy(ch).addScaledVector(F, -.2).add(V(0, -.1, 0)); e1.set(1.2, s.yaw, .5); g.quaternion.setFromEuler(e1); } g.updateMatrixWorld(true);
    if (cl > .5) { const t = (s.climb ?? 0) * 3.6; for (const [sd, sg] of [['L', -1], ['R', 1]] as const) { const u = Math.sin(t + (sg > 0 ? Math.PI : 0)) * .16; const base = p.root.position; p.reach(`${sd}_UpperArm`, `${sd}_Forearm`, `${sd}_Hand`, V(base.x, base.y + 1.72 + u, base.z).addScaledVector(F, .36).addScaledVector(R, sg * .2), V(0, -1, 0).addScaledVector(R, sg * .6)); p.hand(sd, UP.clone().addScaledVector(F, .5), F); p.curl(sd, 1, 1.2); p.reach(`${sd}_Thigh`, `${sd}_Calf`, `${sd}_Foot`, V(base.x, base.y + .32 - u, base.z).addScaledVector(F, .22).addScaledVector(R, sg * .13), F.clone().addScaledVector(R, sg * .4)); } }
    else { const rl = this.reload; holdGun(p, this.gun, 1, this.bolt > 0 ? g.localToWorld(V(.07, .02, .09 + Math.sin(this.bolt * Math.PI) * .08)) : undefined); if (rl > 0) { const u = Math.sin(rl * Math.PI); p.reach('L_UpperArm', 'L_Forearm', 'L_Hand', g.localToWorld(V(-.05, -.12 - u * .22, -.02 + u * .16)), V(0, -1, 0)); } }
    // eyes on target
    const hd = p.bone('Head'), hf = V(0, 0, 0), hq = hd.getWorldQuaternion(q2); hf.set(0, 1, 0).applyQuaternion(hq); const look = cl > .5 ? F : dir.clone().addScaledVector(R, .0); p.turn(hd, hf, look); if (a > .4) { q1.setFromAxisAngle(dir, .16 * a); p.spin(hd, q1); }
  }
  private chestF() { const p = this.p, l = p.pos('L_UpperArm').sub(p.pos('R_UpperArm')); l.y = 0; l.normalize(); return V(-l.z, 0, l.x); }
  private shift(b: T.Object3D, d: T.Vector3) { const w = V().setFromMatrixPosition(b.matrixWorld).add(d); b.position.copy(b.parent!.worldToLocal(w)); b.updateWorldMatrix(false, true); }
  light(...a: Parameters<Person['light']>) { this.p.light(...a); const u = this.p.mat.uniforms, g = this.gun.mat.uniforms; g.uUp.value.copy(u.uUp.value); g.uDn.value.copy(u.uDn.value); g.uSun.value = u.uSun.value; }
  dispose() { this.remove(); this.p.dispose(); this.gun.mat.dispose(); }
}
export const ang = (a: number) => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };
