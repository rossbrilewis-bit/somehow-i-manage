// Turns a moving body into a moving ballplayer. Motion capture gives the shapes; this mixes them to fit what the body is doing, keeps momentum across every change,
// pins feet while they carry weight and puts hands where they hold something. Running comes from Backspin; pitching and batting are new.
import { J, NC, Pose, Rig, qaxis, qdiv, qmul, qnorm, rot, type Clips } from './pose';
import type { Body } from './body';
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v), sat = (v: number) => clamp(v, 0, 1), lerp = (a: number, b: number, t: number) => a + (b - a) * t, smooth = (t: number) => { t = sat(t); return t * t * (3 - 2 * t); }, wrap = (a: number) => a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2));
export type Mood = 'ready' | 'stand' | 'win' | 'cheer' | 'pump' | 'taunt' | 'tired';
/** What somebody is doing besides standing and running. */
export interface Scene {
  other?: { x: number; y: number; z: number } | null; mood?: Mood; /** a recorded move at a moment, in seconds. mirror: the left-handed version */ clip?: { n: string; t: number; mirror?: boolean } | null;
  /** holding a bat: the swing's own time, and where the ball is met, if it is */ bat?: { t: number; ball: { x: number; y: number; z: number } | null; mirror: boolean } | null;
  /** how far down in a crouch, 0 to 1 */ squat?: number; /** where a hand should be: the glove, or the throwing hand */ glove?: { x: number; y: number; z: number; w: number } | null; /** which hand wears it: 1 is the left */ gloveOn?: 1 | -1;
}
interface Foot { on: number; x: number; y: number; z: number; ox: number; oz: number; m: number; w: number }
/** moments in the recorded swing and pitch, in seconds */
export const SWING = { load: 0.3, go: 0.64, hit: 0.88, end: 1.6 }, PITCH = { start: 0.28, let: 1.62, end: 2.7 };
/** which way the bat points through the swing: moment, way round (0 is at the pitcher, -90 over the plate), and up */
const BAT: [number, number, number][] = [[0, -205, 58], [0.4, -205, 58], [0.62, -192, 44], [0.74, -165, 12], [0.81, -132, -4], [0.88, -84, -9], [0.93, -18, 2], [0.99, 62, 16], [1.08, 124, 32], [1.35, 168, 24], [1.6, 172, 8]];
const D = Math.PI / 180;
export function batWay(t: number, o: Float64Array, mirror: boolean) { let i = 0; while (i < BAT.length - 2 && t > BAT[i + 1][0]) i++; const a = BAT[i], b = BAT[i + 1], k = sat((t - a[0]) / (b[0] - a[0])), az = lerp(a[1], b[1], k) * D, el = lerp(a[2], b[2], k) * D, c = Math.cos(el); o[0] = Math.sin(az) * c * (mirror ? -1 : 1); o[1] = Math.sin(el); o[2] = Math.cos(az) * c; }

export class Animator {
  out = new Pose(); private a = new Pose(); private b = new Pose(); private c = new Pose(); private prev = new Pose(); private prev2 = new Pose();
  private off = new Float64Array(NC * 3); private vel = new Float64Array(NC * 3); private ho = new Float64Array(3); private hv = new Float64Array(3);
  private key = ''; private half = 0.07; private born = true; private lastDt = 1 / 60; private ax = 0; private az = 0; private lvx = 0; private lvz = 0; private lx = 0; private lz = 0; private root = new Float64Array([0, 0, 0, 1]); private t4 = new Float64Array(4); private t3 = new Float64Array(3);
  private feet: Foot[] = [0, 1].map(() => ({ on: 0, x: 0, y: 0, z: 0, ox: 0, oz: 0, m: 0, w: 0 })); private lg = 0; private rg = 0; private look = 0; private nod = 0; private brake = 0; private brakeV = 1; private time = Math.random() * 9; private moodT = 0; private mood = ''; private tw = 0; private sq = 0; private gl = new Float64Array(4);
  /** the bat: the middle of the grip, and which way the barrel points */ at = new Float64Array(3); tip = new Float64Array([0, 1, 0]);
  constructor(public clips: Clips, public rig: Rig) {}
  reset() { this.born = true; this.tw = 0; this.sq = 0; this.lx = this.lz = this.ax = this.az = 0; this.gl.fill(0); for (const f of this.feet) f.on = f.w = 0; this.key = ''; }
  update(b: Body, dt: number, sc: Scene = {}) {
    dt = Math.min(dt, 0.05); this.time += dt; const p = this.a, C = this.clips, sp = Math.hypot(b.vx, b.vz), clip = sc.clip; let to = 0; if (b.free && sp > 0.5 && !clip) { to = wrap(Math.atan2(b.vx, b.vz) - b.yaw + (b.rev ? Math.PI : 0)); to = clamp(to, -1.2, 1.2) * smooth(sp / 1.6); } this.tw += (to - this.tw) * (1 - Math.exp(-dt * 13)); const hip = b.yaw + this.tw, fx = Math.sin(hip), fz = Math.cos(hip);
    const k = 1 - Math.exp(-dt * 16), /* a pause, or the stop as the bat connects, is a picture with no time in it: never divide by that */ rx = dt > 0 ? clamp((b.vx - this.lvx) / dt, -40, 40) : this.ax, rz = dt > 0 ? clamp((b.vz - this.lvz) / dt, -40, 40) : this.az; this.lvx = b.vx; this.lvz = b.vz; if (this.born) this.ax = this.az = 0; else { this.ax += (rx - this.ax) * k; this.az += (rz - this.az) * k; }
    if (clip) { C.sample(p, clip.n, clip.t); if (clip.mirror) p.mirror(); this.brake = 0; } else {
      const along = sp > 0.5 ? (this.ax * b.vx + this.az * b.vz) / sp : 0, braking = along < -5.5 && sp > 0.4; if (braking && this.brake < 0.05) this.brakeV = Math.max(sp, 2.5); this.brake += ((braking ? 1 : 0) - this.brake) * (1 - Math.exp(-dt * (braking ? 18 : 10)));
      this.gait(p, sp, b.ph, sc); if (sp < 0.5 && sc.mood) { if (this.mood !== sc.mood) { this.mood = sc.mood; this.moodT = 0; } this.moodT += dt; }
      if (this.tw) p.bend(J.Spine, 0, 1, 0, -this.tw * 0.36).bend(J.Chest, 0, 1, 0, -this.tw * 0.34).bend(J.Upper, 0, 1, 0, -this.tw * 0.3); p.bend(J.Spine, 1, 0, 0, Math.sin(this.time * 2.4) * 0.012);
    }
    this.sq += ((sc.squat ?? 0) - this.sq) * (1 - Math.exp(-dt * 9)); if (this.born) this.sq = sc.squat ?? 0; const s = this.sq; if (s > 0.01) { p.h[1] -= 0.5 * s; for (const [j, q] of [[J.LThigh, 1], [J.RThigh, -1]] as const) { p.bend(j, 0, 0, 1, 0.42 * s * q); p.bend(j, 1, 0, 0, -1.25 * s); p.bend(j + 1, 1, 0, 0, 1.5 * s); } p.bend(J.Spine, 1, 0, 0, 0.32 * s).bend(J.Chest, 1, 0, 0, 0.14 * s).bend(J.Head, 1, 0, 0, -0.34 * s); }
    this.carry(p, clip ? clip.n + (clip.mirror ? 'm' : '') : 'run', clip ? 0.09 : 0.08, dt);
    let lx = 0, lz = 0; if (!clip && sp > 0.3) { const g = 0.052, ax = clamp(this.ax, -14, 14), az = clamp(this.az, -14, 14); lx = clamp((ax * fz - az * fx) * g, -0.55, 0.55); lz = clamp((ax * fx + az * fz) * g * 0.7, -0.3, 0.42); } const f = 1 - Math.exp(-dt * 15); this.lx += (lx - this.lx) * f; this.lz += (lz - this.lz) * f;
    const R = this.root, q = this.t4; qaxis(R, 0, 0, 1, 0, hip); qaxis(q, 0, 0, 0, 1, -this.lx); qmul(R, 0, R, 0, q, 0); qaxis(q, 0, 1, 0, 0, this.lz); qmul(R, 0, R, 0, q, 0); qnorm(R, 0);
    if (!clip || clip.n === 'stance' || clip.n === 'set') this.lookAt(b, sc, dt, clip ? 0.25 : 1); this.rig.solve(this.out, b.x, b.y, b.z, R); if (!clip) this.plant(b, dt, 1, sp); else this.above(b);
    /* reach first: the fingers are put on the hand afterwards, or they stay behind and the hand stretches out to them */ this.reachOut(sc, dt); if (sc.bat) this.hold(b, sc.bat); else this.grip(0.3, 0.45, dt); this.born = false; if (dt > 0) this.lastDt = dt;
  }
  /** recorded moves keep their own feet; this only stops them going through the floor */
  private above(b: Body) { const G = this.rig, P = G.p; for (const up of [J.LThigh, J.RThigh]) { const a = (up + 2) * 3, t = (up + 3) * 3, low = Math.min(P[a + 1] - G.ankle, P[t + 1] - 0.015) - b.y; if (low < 0) { G.reach(up, P[a], P[a + 1] - low, P[a + 2]); G.place(up + 3); } } }
  /** the glove goes out to the ball */
  private reachOut(sc: Scene, dt: number) { const g = sc.glove, S = this.gl, k = 1 - Math.exp(-dt * 16); if (g) { if (S[3] < 0.02) { S[0] = g.x; S[1] = g.y; S[2] = g.z; } for (const [i, v] of [g.x, g.y, g.z].entries()) S[i] += (v - S[i]) * k; } S[3] += ((g?.w ?? 0) - S[3]) * k; if (S[3] > 0.01) { const arm = (sc.gloveOn ?? 1) > 0 ? J.LArm : J.RArm, P = this.rig.p, u = arm * 3, x = S[0] - P[u], y = S[1] - P[u + 1], z = S[2] - P[u + 2], d = Math.hypot(x, y, z), k2 = Math.min(1, (this.rig.arm * 0.985) / d); this.rig.reach(arm, P[u] + x * k2, P[u + 1] + y * k2, P[u + 2] + z * k2, S[3], false); } }
  /** Both hands on the bat. The hands go where the recording has them; the barrel goes round on its own path, and through the ball when there is one. */
  private hold(b: Body, o: NonNullable<Scene['bat']>) {
    const G = this.rig, P = G.p, L = J.LHand * 3, R = J.RHand * 3, u = this.t3, m = this.at, s = Math.sin(b.yaw), c = Math.cos(b.yaw), T = this.tip; batWay(o.t, u as Float64Array, o.mirror); T[0] = u[0] * c + u[2] * s; T[1] = u[1]; T[2] = -u[0] * s + u[2] * c; for (let i = 0; i < 3; i++) m[i] = (P[L + i] + P[R + i]) / 2;
    if (o.ball) { const w = smooth((o.t - 0.7) / 0.15) * (1 - smooth((o.t - 0.9) / 0.09)); if (w > 0) { const B = o.ball, lift = clamp(B.y - 0.86, -0.42, 0.42); m[1] += lift * 0.62 * w; let x = B.x - m[0], y = B.y - m[1], z = B.z - m[2]; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; const near = w * smooth(1 - Math.abs(o.t - 0.88) / 0.07); T[0] = lerp(T[0], x, near); T[1] = lerp(T[1], y, w); T[2] = lerp(T[2], z, near); const n = Math.hypot(T[0], T[1], T[2]) || 1; T[0] /= n; T[1] /= n; T[2] /= n; } }
    const low = o.mirror ? J.RArm : J.LArm, top = o.mirror ? J.LArm : J.RArm; this.clasp(low, -0.052); this.clasp(top, 0.052); G.fingers(1, 1);
  }
  private clasp(arm: number, along: number) {
    const G = this.rig, P = G.p, T = this.tip, m = this.at, e = (arm + 1) * 3, h = (arm + 2) * 3, left = arm === J.LArm, gx = m[0] + T[0] * along, gy = m[1] + T[1] * along, gz = m[2] + T[2] * along;
    for (let i = 0; i < 2; i++) { let fx = gx - P[e], fy = gy - P[e + 1], fz = gz - P[e + 2]; const k = fx * T[0] + fy * T[1] + fz * T[2]; fx -= T[0] * k; fy -= T[1] * k; fz -= T[2] * k; const l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l; const q = left ? 1 : -1, x0 = fx * q, x1 = fy * q, x2 = fz * q, y0 = T[1] * x2 - T[2] * x1, y1 = T[2] * x0 - T[0] * x2, y2 = T[0] * x1 - T[1] * x0; G.reach(arm, gx - fx * 0.075 + y0 * 0.028, gy - fy * 0.075 + y1 * 0.028, gz - fz * 0.075 + y2 * 0.028, 1, false); basis(G.g, (arm + 2) * 4, x0, x1, x2, y0, y1, y2); void h; }
  }

  /** Standing, walking, jogging, running and sprinting on one shared stride, so changing speed never breaks step. */
  private gait(p: Pose, sp: number, ph: number, sc: { mood?: string }) {
    const C = this.clips, m = sc.mood || 'ready', still = 1 - smooth((sp - 0.15) / 0.75);
    if (still < 1) {
      const v = [1.35, 3.6, 4.6, 7.2], n = ['walk', 'jog', 'run', 'sprint']; let i = 0; while (i < 2 && sp > v[i + 1]) i++; const t = sat((sp - v[i]) / (v[i + 1] - v[i])); C.sample(p, n[i], ph, true); if (t > 0) { C.sample(this.c, n[i + 1], ph, true); p.blend(this.c, t); }
      if (sp < 1.35) { const s = lerp(0.55, 1, sat(sp / 1.35)); for (const j of [J.LThigh, J.LCalf, J.RThigh, J.RCalf]) { const k = j * 4; p.q[k] *= s; p.q[k + 1] *= s; p.q[k + 2] *= s; qnorm(p.q, k); } } // shorter steps when barely moving
      if (sp > 3.5) this.knees(p, sat((sp - 3.5) / 3));
      if (m === 'ready' && sp < 3) p.h[1] -= 0.05 * (1 - sp / 3); // stay springy
    }
    if (still > 0) {
      const s = this.c; if (m === 'ready') { C.sample(s, 'stand', this.time * 0.7); C.sample(this.b, 'ready', this.time); s.blend(this.b, 0.6); } else if (m === 'stand' || m === 'tired') C.sample(s, 'stand', this.time); else { const c = C.info[m]; C.sample(s, m, c.loop ? this.moodT : Math.min(this.moodT, c.dur)); }
      if (m === 'tired') s.bend(J.Spine, 1, 0, 0, 0.35 + Math.sin(this.time * 4.5) * 0.04).bend(J.Chest, 1, 0, 0, 0.2).bend(J.Head, 1, 0, 0, 0.15);
      if (still >= 1) p.copy(s); else p.blend(s, still);
    }
  }

  /** Sprinters lift their knees: more thigh on the way through, only while the leg is folded. */
  private knees(p: Pose, w: number) {
    const v = this.t3; for (const j of [J.LThigh, J.RThigh]) { const fold = 2 * Math.acos(Math.min(1, Math.abs(p.q[(j + 1) * 4 + 3]))); rot(v, 0, p.q, j * 4, 0, -1, 0); const fwd = Math.atan2(v[2], -v[1]), k = w * smooth((fold - 0.75) / 0.7) * smooth((fwd + 0.35) / 0.7); if (k > 0) { p.bend(j, 1, 0, 0, -0.62 * k); p.bend(j + 1, 1, 0, 0, 0.22 * k); } }
    for (const j of [J.LArm, J.RArm]) { rot(v, 0, p.q, j * 4, j === J.LArm ? 1 : -1, 0, 0); p.bend(j, 1, 0, 0, -clamp(Math.atan2(v[2], -v[1]), -1, 1) * 0.35 * w); }
  }

  /** Changing move: keep the pose and the speed it was turning at, then let the difference die away. No cross-fade, so nothing freezes or floats. */
  private carry(p: Pose, key: string, half: number, dt: number) {
    const o = this.out, off = this.off, vel = this.vel, q = this.t4;
    if (this.born) { off.fill(0); vel.fill(0); this.ho.fill(0); this.hv.fill(0); this.key = key; }
    else if (key !== this.key) {
      this.key = key; this.half = half; const d = Math.max(this.lastDt, 1e-3);
      for (let j = 0; j < NC; j++) { const k = j * 4, i = j * 3; qdiv(q, 0, p.q, k, this.prev.q, k); this.log(q, off, i); qdiv(q, 0, this.prev2.q, k, this.prev.q, k); this.log(q, this.t3, 0); for (let c = 0; c < 3; c++) vel[i + c] = clamp(this.t3[c] / d, -14, 14) * 0.6; }
      for (let c = 0; c < 3; c++) { this.ho[c] = this.prev.h[c] - p.h[c]; this.hv[c] = clamp((this.prev.h[c] - this.prev2.h[c]) / d, -3, 3) * 0.6; }
    }
    const y = 1.678 / this.half, e = Math.exp(-y * dt); const step = (x: Float64Array, v: Float64Array, i: number) => { const j1 = v[i] + x[i] * y; x[i] = e * (x[i] + j1 * dt); v[i] = e * (v[i] - j1 * y * dt); }; for (let i = 0; i < off.length; i++) step(off, vel, i); for (let i = 0; i < 3; i++) step(this.ho, this.hv, i);
    for (let j = 0; j < NC; j++) { const i = j * 3, x = off[i], yy = off[i + 1], z = off[i + 2], a = Math.hypot(x, yy, z); if (a < 1e-6) { for (let c = 0; c < 4; c++) o.q[j * 4 + c] = p.q[j * 4 + c]; } else { qaxis(q, 0, x / a, yy / a, z / a, a); qmul(o.q, j * 4, p.q, j * 4, q, 0); qnorm(o.q, j * 4); } }
    for (let c = 0; c < 3; c++) o.h[c] = p.h[c] + this.ho[c]; this.prev2.copy(this.prev); this.prev.copy(o); if (this.born) this.prev2.copy(o);
  }
  private log(q: Float64Array, o: Float64Array, i: number) { const s = q[3] < 0 ? -1 : 1, x = q[0] * s, y = q[1] * s, z = q[2] * s, n = Math.hypot(x, y, z), a = 2 * Math.atan2(n, q[3] * s), k = n > 1e-7 ? a / n : 2; o[i] = x * k; o[i + 1] = y * k; o[i + 2] = z * k; }

  /** Feet: when one touches down it stays exactly there until the stride lifts it. */
  private plant(b: Body, dt: number, w: number, sp: number) {
    const G = this.rig, P = G.p;
    for (let i = 0; i < 2; i++) {
      const f = this.feet[i], up = i ? J.RThigh : J.LThigh, a = (up + 2) * 3, t = (up + 3) * 3, m = P[t + 1] - 0.015 < P[a + 1] - G.ankle + 0.02 ? t : a, h = b.y, low = Math.min(P[a + 1] - G.ankle, P[t + 1] - 0.015) - h;
      const down = low < (f.on ? 0.075 : 0.035), x = P[m], z = P[m + 2]; if (f.on && f.m !== m) { f.x = x + f.ox; f.z = z + f.oz; } f.m = m; if (down && !f.on) { f.on = 1; f.x = x + f.ox * f.w; f.z = z + f.oz * f.w; f.w = 1; f.ox = f.x - x; f.oz = f.z - z; } else if (!down && f.on) f.on = 0;
      if (f.on) { f.ox = f.x - x; f.oz = f.z - z; const d = Math.hypot(f.ox, f.oz), max = sp > 3 ? 0.2 : 0.16; if (d > max) { f.on = 0; const k = max / d; f.ox *= k; f.oz *= k; } f.w = 1; } else f.w *= Math.exp(-dt * 16);
      const lift = Math.max(0, -low), tx = P[a] + f.ox * f.w * w, tz = P[a + 2] + f.oz * f.w * w; if (f.w > 0.01 || lift > 0.001) G.reach(up, tx, P[a + 1] + lift, tz); G.place(up + 3);
    }
  }
  private grip(l: number, r: number, dt: number) { const k = 1 - Math.exp(-dt * 18); this.lg += (l - this.lg) * k; this.rg += (r - this.rg) * k; this.rig.fingers(this.lg, this.rg); }

  /** Eyes on the other player. When they are right behind, quick looks over the shoulder. */
  private lookAt(b: Body, sc: Scene, dt: number, ok: number) {
    let yaw = 0, pitch = 0; const o = sc.other; if (o && ok > 0) { const dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz), a = wrap(Math.atan2(dx, dz) - b.yaw), back = Math.abs(a) > 1.9, peek = Math.sin(this.time * 2.7) > 0.55; if (d < 14 && (!back || peek)) { yaw = clamp(a, -1.35, 1.35) * ok * sat(1.6 - Math.hypot(b.vx, b.vz) * 0.06); pitch = clamp(Math.atan2(b.y - o.y, Math.max(d, 0.6)), -0.5, 0.5) * ok; } }
    const k = 1 - Math.exp(-dt * 9); this.look += (yaw - this.look) * k; this.nod += (pitch - this.nod) * k; const p = this.out, y = this.look;
    p.bend(J.Chest, 0, 1, 0, y * 0.16).bend(J.Upper, 0, 1, 0, y * 0.18).bend(J.Neck, 0, 1, 0, y * 0.26).bend(J.Head, 0, 1, 0, y * 0.36).bend(J.Head, 1, 0, 0, this.nod * 0.6);
  }
}
/** a rotation from its x and y columns */
function basis(g: Float64Array, o: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
  let l = Math.hypot(ax, ay, az); ax /= l; ay /= l; az /= l; let k = ax * bx + ay * by + az * bz; bx -= ax * k; by -= ay * k; bz -= az * k; l = Math.hypot(bx, by, bz); bx /= l; by /= l; bz /= l; const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx, t = ax + by + cz;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; g[o + 3] = s / 4; g[o] = (bz - cy) / s; g[o + 1] = (cx - az) / s; g[o + 2] = (ay - bx) / s; } else if (ax > by && ax > cz) { const s = Math.sqrt(1 + ax - by - cz) * 2; g[o + 3] = (bz - cy) / s; g[o] = s / 4; g[o + 1] = (bx + ay) / s; g[o + 2] = (cx + az) / s; } else if (by > cz) { const s = Math.sqrt(1 + by - ax - cz) * 2; g[o + 3] = (cx - az) / s; g[o] = (bx + ay) / s; g[o + 1] = s / 4; g[o + 2] = (cy + bz) / s; } else { const s = Math.sqrt(1 + cz - ax - by) * 2; g[o + 3] = (ay - bx) / s; g[o] = (cx + az) / s; g[o + 1] = (cy + bz) / s; g[o + 2] = s / 4; }
}
