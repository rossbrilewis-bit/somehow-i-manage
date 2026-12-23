import * as T from 'three'; import { Arms } from './arms'; import type { World } from './world';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), S = (k: number) => k * k * (3 - 2 * k), clamp = T.MathUtils.clamp;
export interface VmState { dt: number; speed: number; steps: number; aim: number; sprint: boolean; crouch: boolean; prone: boolean; air: boolean; climb: number; climbing: boolean; mantle: number; reload: number; reloadDur: number; bolt: number; boltDur: number; dyaw: number; dpitch: number; bolted: boolean; vy: number; hide: boolean }
/** Spring that carries the weight of the rifle. */
class Spring { p = V(); v = V(); constructor(private k: number, private d: number) {} step(dt: number, t: T.Vector3) { const n = Math.max(1, Math.ceil(dt / .008)); for (let i = 0; i < n; i++) { const h = dt / n; this.v.x += ((t.x - this.p.x) * this.k - this.v.x * this.d) * h; this.v.y += ((t.y - this.p.y) * this.k - this.v.y * this.d) * h; this.v.z += ((t.z - this.p.z) * this.k - this.v.z * this.d) * h; this.p.addScaledVector(this.v, h); } return this.p; } }
/** Everything the hands do in first person: bob, sway, sprint, aim, bolt, reload, climb and recoil. */
export class ViewModel {
  private pos = new Spring(190, 21); private rot = new Spring(170, 19); private kp = new Spring(260, 20); private kr = new Spring(230, 18); private lag = V(); private sp = 0; private ph = 0; private low = 0; private up = 1; private land = 0; private wasAir = false; private cl = 0; private sun = 1;
  constructor(public arms: Arms) {}
  /** pose for drawing the weapon up */
  draw() { this.up = 0; }
  kick(k: number, aim: number) { this.kp.v.add(V((Math.random() - .5) * .25, .35, 2.7).multiplyScalar(k * (1 - aim * .35))); this.kr.v.add(V(4.6, (Math.random() - .5) * 1.6, (Math.random() - .5) * 2.2).multiplyScalar(k * (1 - aim * .3))); }
  update(s: VmState) {
    const A = this.arms, g = A.gun.shape, dt = Math.min(.05, s.dt), k = (r: number) => 1 - Math.exp(-dt * r); this.sp += (s.speed - this.sp) * k(9); this.up += (1 - this.up) * k(5.5); this.lag.x += (clamp(s.dyaw / Math.max(dt, .004) * .010, -.055, .055) - this.lag.x) * k(13); this.lag.y += (clamp(s.dpitch / Math.max(dt, .004) * .010, -.05, .05) - this.lag.y) * k(13); if (this.wasAir && !s.air) this.land = 1; this.wasAir = s.air; this.land *= Math.exp(-dt * 7);
    this.low += ((s.sprint ? 1 : 0) - this.low) * k(8); this.cl += ((s.climbing ? 1 : 0) - this.cl) * k(10); const a = S(clamp(s.aim, 0, 1)), na = 1 - a, run = S(this.low), t = performance.now() / 1000; this.ph = s.steps * (s.sprint ? 2.05 : 2.35); const mv = clamp(this.sp / 3.5, 0, 1.3) * (s.air ? .15 : 1), b = mv * (.35 + .65 * na);
    // walk cycle: a figure of eight with a heel strike; breathing when still
    const p = V(Math.sin(this.ph) * .011 * b, (-Math.abs(Math.cos(this.ph)) * .011 + .005) * b, Math.sin(this.ph * 2) * .004 * b), r = V(Math.sin(this.ph * 2) * .008 * b, Math.sin(this.ph) * .012 * b, Math.sin(this.ph) * -.018 * b); const br = Math.sin(t * 1.55) * (1 - Math.min(1, mv)) * na; p.y += br * .0026; r.x += br * .003;
    p.x += this.lag.x * .28 * na; p.y += this.lag.y * .22 * na - this.land * .035; r.y += this.lag.x * (.9 * na + .1); r.x += this.lag.y * -(.8 * na + .1) + this.land * .07; r.z += this.lag.x * .8 * na;
    // sprint: muzzle swings up and across, driven by the stride
    p.add(V(-.030 + Math.sin(this.ph) * .026, -.035 - Math.abs(Math.cos(this.ph)) * .028, .055).multiplyScalar(run)); r.add(V(.16 + Math.sin(this.ph * 2) * .04, .62 + Math.sin(this.ph) * .07, .20 + Math.sin(this.ph) * .05).multiplyScalar(run)); if (s.air) { p.y += clamp(-s.vy * .004, -.02, .02) * na; r.x += clamp(-s.vy * .012, -.06, .05) * na; } if (s.crouch) { p.add(V(-.012, .006, .014).multiplyScalar(na)); r.z += .05 * na; } if (s.prone) { p.add(V(-.02, .035, .03).multiplyScalar(na)); r.z += .03 * na; if (mv > .1) { p.y -= .07 * na; r.z += .35 * na * Math.min(1, mv); } }
    p.add(V(.022, -.012, -.055).multiplyScalar(na));
    // aim: bring the scope to the eye
    const aim = V(-g.fp[0], -g.fp[1] - g.scopeY, -g.fp[2] - g.eye[0] - .085); p.add(aim.multiplyScalar(a)); r.multiplyScalar(1 - a * .55);
    const d = 1 - S(clamp(this.up, 0, 1)); p.add(V(.02, -.24, .05).multiplyScalar(d)); r.add(V(-.9, .35, .3).multiplyScalar(d)); let left = 1, right: T.Vector3 | undefined;
    if (s.reload > 0) { // tilt, strip the magazine, seat a fresh one, work the action
      const u = 1 - s.reload / s.reloadDur, w = S(clamp(u / .13, 0, 1)) * S(clamp((1 - u) / .14, 0, 1)); p.add(V(-.035, -.045, .035).multiplyScalar(w)); r.add(V(.34, .20, .46).multiplyScalar(w)); const out = S(clamp((u - .14) / .14, 0, 1)) * (1 - S(clamp((u - .42) / .14, 0, 1))); if (u > .10 && u < .64) { this.magTo = { u: out, w }; } else this.magTo = null; if (u > .53 && u < .6) { p.y += .014; r.x += .04; } if (g.bolt && u > .68 && u < .93) this.act(A, (u - .68) / .25, (q) => { right = q; }); else A.gun.cycle(0);
      if (A.gun.parts.mag) { const m = A.gun.parts.mag; m.position.y = -out * .30; m.visible = out < .97; } }
    else { this.magTo = null; if (A.gun.parts.mag) { A.gun.parts.mag.position.y = 0; A.gun.parts.mag.visible = true; } if (s.bolt > 0 && s.bolted) { const u = 1 - s.bolt / s.boltDur; if (u > .16 && u < .86) { const w = Math.sin((u - .16) / .7 * Math.PI); r.add(V(.045, -.03, -.20 * na - .05).multiplyScalar(w)); p.add(V(.0, -.012, .012).multiplyScalar(w)); this.act(A, (u - .16) / .7, q => { right = q; }); } else A.gun.cycle(0); } else A.gun.cycle(0); }
    const c = S(clamp(this.cl, 0, 1)); if (c > .01) { p.add(V(.10, -.42, .10).multiplyScalar(c)); r.add(V(-.9, .5, .7).multiplyScalar(c)); }
    const P = this.pos.step(dt, p), R = this.rot.step(dt, r); this.kp.step(dt, V()); this.kr.step(dt, V()); if (a > .95 && s.speed < .5) { P.lerp(p, .35); R.lerp(r, .35); } A.off.copy(P).add(this.kp.p); A.rot.copy(R).add(this.kr.p); A.root.visible = !s.hide; if (s.hide) return; A.pose(left, right);
    if (this.magTo) { const q = A.gun.root, off = this.magTo.u; const m = q.localToWorld(V(-.012, -.075 - off * .30, -.055 + off * .10)); A.who.reach('L_UpperArm', 'L_Forearm', 'L_Hand', m, V(-.7, -.8, .2).applyQuaternion(A.root.getWorldQuaternion(new T.Quaternion()))); }
  }
  private magTo: { u: number; w: number } | null = null;
  private act(A: Arms, u: number, set: (q: T.Vector3) => void) { const o = Math.sin(Math.min(1, Math.max(0, u)) * Math.PI), k = Math.min(1, o * 1.25); A.gun.cycle(k); const s = A.gun.shape; A.gun.root.updateMatrixWorld(true); set(A.gun.root.localToWorld(V(.075 - k * .02, .045 + k * .035, s.grip[0] + .02 + Math.max(0, k - .45) * .15))); }
  light(w: World, p: T.Vector3, sun: number, dt: number) { const u = V(), d = V(); w.ambient(p, u, d); this.sun += (sun - this.sun) * Math.min(1, dt * 8); for (const m of [this.arms.who.mat, this.arms.gun.mat]) { m.uniforms.uUp.value.lerp(u, Math.min(1, dt * 7)); m.uniforms.uDn.value.lerp(d, Math.min(1, dt * 7)); m.uniforms.uSun.value = this.sun; } }
}
