// Turns a moving body into a moving person. Motion capture gives the shapes; this picks and mixes them to fit what the body is doing,
// carries momentum across every change, leans into turns, pins feet while they carry weight and puts hands on what they hold.
import type { Body } from '../move/body';
import { J, NC, Pose, Rig, qaxis, qdiv, qmul, qnorm, rot, type Clips } from './pose';

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v), sat = (v: number) => clamp(v, 0, 1), lerp = (a: number, b: number, t: number) => a + (b - a) * t, smooth = (t: number) => { t = sat(t); return t * t * (3 - 2 * t); }, wrap = (a: number) => a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2));
export interface Scene { /** something to watch */ other?: { x: number; y: number; z: number } | null; mood?: 'ready' | 'stand' | 'win' | 'cheer' | 'pump' | 'taunt' | 'tired'; /** what the hands are doing */ act?: Act }
/** The racket, measured from the middle of the body: to the right, above the floor and in front, looking the way this player hits (dir). */
export interface Act { dir: number; lat: number; y: number; back: boolean; /** 0 to 1: drawn back, ready to hit */ wind: number; /** seconds since the last shot, and what it was */ since: number; shot: { sx: number; sy: number; soft: boolean; serve: boolean; lat: number; y: number; depth: number } | null; /** the ball is on the free hand */ hold: boolean; /** where the ball is while it is held or tossed */ ball: { x: number; y: number; z: number }; /** seen through these eyes: shoulders follow the camera */ first: boolean; /** a thumb is moving it: go exactly where it says, with the sweep it is making (0 when none) */ live?: { sx: number; sy: number } | null }
interface Foot { on: number; x: number; y: number; z: number; ox: number; oz: number; m: number; w: number }

export class Animator {
  out = new Pose(); private a = new Pose(); private b = new Pose(); private c = new Pose(); private prev = new Pose(); private prev2 = new Pose();
  /** what is left of the last pose when moves change: a turn and a turning speed for each joint, dying away */ private off = new Float64Array(NC * 3); private vel = new Float64Array(NC * 3); private ho = new Float64Array(3); private hv = new Float64Array(3);
  private key = ''; private half = 0.07; private born = true; private lastDt = 1 / 60;
  private ax = 0; private az = 0; private lvx = 0; private lvz = 0; private lx = 0; private lz = 0; private root = new Float64Array([0, 0, 0, 1]); private t4 = new Float64Array(4); private t3 = new Float64Array(3);
  private feet: Foot[] = [0, 1].map(() => ({ on: 0, x: 0, y: 0, z: 0, ox: 0, oz: 0, m: 0, w: 0 })); private lg = 0; private rg = 0; private look = 0; private nod = 0; private brake = 0; private brakeV = 1; private time = Math.random() * 9; private moodT = 0; private mood = '';
  /** how far the hips are turned from the eyes */ private tw = 0; private twist = 0; private sag = 0;
  /** the racket: middle of the blade, which way the tip points and which way the forehand side faces */ at = new Float64Array(3); tip = new Float64Array([0, 1, 0]); face = new Float64Array([0, 0, 1]); private c3 = new Float64Array([0.2, 1, 0.4]); private cv = new Float64Array(3); private shut = 0.1; private lean_ = 0; private flip = 0; private turnA = 0.6; private hit = 9; private lt = new Float64Array([-0.3, 1.05, 0.25]);
  constructor(public clips: Clips, public rig: Rig) {}

  reset() { this.born = true; this.tw = this.twist = this.sag = 0; this.hit = 9; this.lx = this.lz = this.ax = this.az = 0; for (const f of this.feet) f.on = f.w = 0; this.key = ''; }

  /** b is the body, already smoothed between ticks by the caller. */
  update(b: Body, dt: number, sc: Scene = {}) {
    dt = Math.min(dt, 0.05); this.time += dt; const p = this.a, C = this.clips, sp = Math.hypot(b.vx, b.vz), act = sc.act; let to = 0; if (b.free && sp > 0.5) { to = wrap(Math.atan2(b.vx, b.vz) - b.yaw + (b.rev ? Math.PI : 0)); to = clamp(to, -1.2, 1.2) * smooth(sp / 1.6); } this.tw += (to - this.tw) * (1 - Math.exp(-dt * 13)); const hip = b.yaw + this.tw, fx = Math.sin(hip), fz = Math.cos(hip);
    // felt acceleration, for leaning
    const k = 1 - Math.exp(-dt * 16), rx = clamp((b.vx - this.lvx) / dt, -40, 40), rz = clamp((b.vz - this.lvz) / dt, -40, 40); this.lvx = b.vx; this.lvz = b.vz; if (this.born) this.ax = this.az = 0; else { this.ax += (rx - this.ax) * k; this.az += (rz - this.az) * k; }
    let lean = 1, feet = 1, lift = 0; const key = 'Run', half = 0.06;
    const along = sp > 0.5 ? (this.ax * b.vx + this.az * b.vz) / sp : 0, braking = along < -5.5 && sp > 0.4; if (braking && this.brake < 0.05) this.brakeV = Math.max(sp, 2.5); this.brake += ((braking ? 1 : 0) - this.brake) * (1 - Math.exp(-dt * (braking ? 18 : 10)));
    this.gait(p, sp, b.ph, sc); if (this.brake > 0.02) { C.sample(this.b, 'plant', lerp(0.12, 0.5, 1 - sp / this.brakeV)); if (b.foot < 0) this.b.mirror(); p.split(this.b, this.brake * 0.5, this.brake * 0.35); } if (sp < 0.5 && sc.mood) { if (this.mood !== sc.mood) { this.mood = sc.mood; this.moodT = 0; } this.moodT += dt; }
    if (act) lift -= 0.045;
    if (this.tw) { p.bend(J.Spine, 0, 1, 0, -this.tw * 0.36).bend(J.Chest, 0, 1, 0, -this.tw * 0.34).bend(J.Upper, 0, 1, 0, -this.tw * 0.3); } p.h[1] += lift / this.rig.leg; p.bend(J.Spine, 1, 0, 0, Math.sin(this.time * 2.4) * 0.012);
    this.carry(p, key, half, dt);

    // whole-body lean: into the push when running, out against the hands when holding on
    let lx = 0, lz = 0; if (lean) { const g = 0.052 * lean, ax = clamp(this.ax, -14, 14), az = clamp(this.az, -14, 14); lx = clamp((ax * fz - az * fx) * g, -0.55, 0.55); lz = clamp((ax * fx + az * fz) * g * (along < 0 ? 0.55 : 0.75), -0.3, 0.42); }
    const f = 1 - Math.exp(-dt * 15); this.lx += (lx - this.lx) * f; this.lz += (lz - this.lz) * f;
    const R = this.root, q = this.t4; qaxis(R, 0, 0, 1, 0, hip); qaxis(q, 0, 0, 0, 1, -this.lx); qmul(R, 0, R, 0, q, 0); qaxis(q, 0, 1, 0, 0, this.lz); qmul(R, 0, R, 0, q, 0); qnorm(R, 0);
    const G = this.rig; this.lookAt(b, sc, dt, 1); if (act) this.torso(b, act, dt); G.solve(this.out, b.x, b.y, b.z, R); this.plant(b, dt, feet, sp); if (act) this.arms(b, act, dt); else this.grip(0.25, 0.25, dt); this.born = false; this.lastDt = dt;
  }

  /** where the racket is when the hand is just hanging, for cheering and catching breath */
  held(): [ArrayLike<number>, ArrayLike<number>, ArrayLike<number>] { const G = this.rig, h = J.RHand * 4, p = G.p, t = this.tip, n = this.face, v = this.t3; rot(v, 0, G.g, h, -1, 0, 0); const fx = v[0], fy = v[1], fz = v[2]; rot(v, 0, G.g, h, 0, -1, 0); const px = v[0], py = v[1], pz = v[2]; rot(v, 0, G.g, h, 0, 0, 1); const c = Math.cos(0.85), s = Math.sin(0.85); t[0] = fx * c + v[0] * s; t[1] = fy * c + v[1] * s; t[2] = fz * c + v[2] * s; n[0] = px; n[1] = py; n[2] = pz; const H = J.RHand * 3; this.at[0] = p[H] + t[0] * 0.115 + fx * 0.08 + px * 0.025; this.at[1] = p[H + 1] + t[1] * 0.115 + fy * 0.08 + py * 0.025; this.at[2] = p[H + 2] + t[2] * 0.115 + fz * 0.08 + pz * 0.025; G.fingers(0.25, 0.72); return [this.at, t, n]; }

  /** Standing, walking, jogging, running and sprinting on one shared stride, so changing speed never breaks step. */
  private gait(p: Pose, sp: number, ph: number, sc: Scene) {
    const C = this.clips, m = sc.mood || 'ready', still = 1 - smooth((sp - 0.15) / 0.75);
    if (still < 1) {
      const v = [1.35, 3.6, 4.6, 7.2], n = ['walk', 'jog', 'run', 'sprint']; let i = 0; while (i < 2 && sp > v[i + 1]) i++; const t = sat((sp - v[i]) / (v[i + 1] - v[i])); C.sample(p, n[i], ph, true); if (t > 0) { C.sample(this.c, n[i + 1], ph, true); p.blend(this.c, t); }
      if (sp < 1.35) { const s = lerp(0.55, 1, sat(sp / 1.35)); for (const j of [J.LThigh, J.LCalf, J.RThigh, J.RCalf]) { const k = j * 4; p.q[k] *= s; p.q[k + 1] *= s; p.q[k + 2] *= s; qnorm(p.q, k); } } // shorter steps when barely moving
      if (sp > 3.5) this.knees(p, sat((sp - 3.5) / 3));
      if (m === 'ready' && sp < 3) p.h[1] -= 0.05 * (1 - sp / 3); // stay springy
    }
    if (still > 0) {
      const s = this.c; if (m === 'ready') { C.sample(s, 'stand', this.time * 0.7); C.sample(this.b, 'ready', this.time); s.blend(this.b, sc.act ? 0.45 : 0.6); } else if (m === 'stand' || m === 'tired') C.sample(s, 'stand', this.time); else { const c = C.info[m]; C.sample(s, m, c.loop ? this.moodT : Math.min(this.moodT, c.dur)); }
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

  /** The chest turns with the stroke and tips toward a wide ball. */
  private torso(b: Body, a: Act, dt: number) {
    const s = a.back ? -1 : 1, hot = a.since < 0.3 && a.shot && !a.shot.soft, to = hot ? 0.42 * s : -0.5 * a.wind * s - (a.back ? 0 : 0.12); this.twist += (to - this.twist) * (1 - Math.exp(-dt * (hot ? 24 : 11))); const far = a.lat > 0.5 ? a.lat - 0.5 : a.lat < -0.3 ? a.lat + 0.3 : 0; this.lean_ += (clamp(far * 0.9, -0.4, 0.4) - this.lean_) * (1 - Math.exp(-dt * 12)); this.sag += ((a.y < 0.85 ? (0.85 - a.y) * 0.9 : 0) + 0.1 - this.sag) * (1 - Math.exp(-dt * 10));
    const p = this.out, t = this.twist, l = this.lean_, g = this.sag, off = wrap(b.yaw - (a.dir > 0 ? 0 : Math.PI)); void off; p.bend(J.Spine, 0, 0, 1, -l * 0.5).bend(J.Chest, 0, 0, 1, -l * 0.35).bend(J.Chest, 0, 1, 0, t * 0.45).bend(J.Upper, 0, 1, 0, t * 0.4).bend(J.Neck, 0, 1, 0, -t * 0.4).bend(J.Head, 0, 1, 0, -t * 0.4).bend(J.Neck, 0, 0, 1, l * 0.4); p.bend(J.Spine, 1, 0, 0, g * 0.6).bend(J.Chest, 1, 0, 0, g * 0.4).bend(J.Neck, 1, 0, 0, -g * 0.45).bend(J.Head, 1, 0, 0, -g * 0.4);
  }
  /** Both arms. The racket goes where the rules say the hand is, swings through the ball, and the arm follows it. */
  private arms(b: Body, a: Act, dt: number) {
    const G = this.rig, P = G.p, C = this.c3, V = this.cv, S = a.shot, s = a.back ? -1 : 1, d = a.dir; let x = a.lat, y = a.y, z = 0.42, shut = 0.12, quick = 24, tipA = clamp((a.lat - 0.06) / 0.3, -1, 1) * 1.3;
    if (a.hold) { x = 0.42; y = 0.98; z = a.first ? 0.42 : 0.2; shut = -0.1; tipA = 0.9; } else if (a.wind > 0) { const w = smooth(a.wind); x += s * 0.1 * w; if (a.first) { y -= 0.02 * w; z -= 0.05 * w; } else { y -= 0.13 * w; z -= 0.26 * w; } quick = 18; }
    if (a.live && !a.hold) { // pulled back it comes toward you, and it goes forward through the ball
      const p = Math.min(1, Math.hypot(a.live.sx, a.live.sy)); x = a.lat; y = a.y; z = 0.52 - 0.05 * clamp((0.9 - a.y) / 0.36, 0, 1) - 0.06 * clamp((Math.abs(a.lat - 0.16) - 0.4) / 0.35, 0, 1) + 0.1 * p; shut = a.live.sy > 0.05 ? 0.16 + 0.4 * p : a.live.sy < -0.05 ? -0.65 * Math.min(1, p * 1.6) : 0.12; quick = 80; tipA += clamp(a.live.sx, -1, 1) * -0.25;
      if (S && a.since < 0.12) { if (a.since < this.hit) { C[0] = S.lat; C[1] = S.y; C[2] = S.depth; V.fill(0); } quick = 14 + 66 * smooth(a.since / 0.12); shut = S.sy >= 0 ? 0.25 + 0.4 * Math.hypot(S.sx, S.sy) : -0.7; } // it meets the ball where the ball is, then goes on with the thumb
    } else if (S && a.since < 0.55) {
      if (a.since < this.hit) { C[0] = S.lat; C[1] = S.y; C[2] = S.depth; V.fill(0); } // the blade meets the ball exactly where the ball is
      const t = a.since, k = 1 - Math.exp(-t * 17), out = smooth((t - 0.24) / 0.3), up = S.sy >= 0, pw = Math.min(1, Math.hypot(S.sx, S.sy)), g = S.soft ? 0.3 : 1; shut = S.soft ? (up ? 0.12 : -0.45) : up ? 0.25 + 0.4 * pw : -0.75; const ex = S.lat + (S.sx * 0.16 - s * 0.2 * pw) * g, ey = S.y + (up ? 0.06 + 0.34 * pw : -0.12) * g, ez = S.depth + (0.1 + 0.2 * pw) * g; x = lerp(lerp(S.lat, ex, k), x, out); y = lerp(lerp(S.y, ey, k), y, out); z = lerp(lerp(S.depth, ez, k), z, out); quick = lerp(60, 16, out); shut = lerp(shut, 0.12, out); tipA += s * -0.45 * (1 - out) * k * pw;
    } this.hit = a.since; const e = 1 - Math.exp(-dt * quick), e2 = 1 - Math.exp(-dt * 20); if (this.born) { C[0] = x; C[1] = y; C[2] = z; } else { C[0] += (x - C[0]) * e; C[1] += (y - C[1]) * e; C[2] += (z - C[2]) * e; } this.shut += (shut - this.shut) * e2; this.flip += (+a.back - this.flip) * e2; this.turnA += (tipA - this.turnA) * e2;
    // blade: q is the way the striking side looks, u the tip, n the forehand side
    const cs = Math.cos(this.shut), sn = Math.sin(this.shut), q = [0, -sn, d * cs], A = this.turnA; let ux = -d * Math.sin(A), uy = Math.cos(A), uz = d * 0.3, k = uy * q[1] + uz * q[2]; uy -= k * q[1]; uz -= k * q[2]; k = Math.hypot(ux, uy, uz); ux /= k; uy /= k; uz /= k; const rx = uy * q[2] - uz * q[1], ry = uz * q[0] - ux * q[2], rz = ux * q[1] - uy * q[0], f = Math.PI * this.flip, cf = Math.cos(f), sf = Math.sin(f), nx = q[0] * cf + rx * sf, ny = q[1] * cf + ry * sf, nz = q[2] * cf + rz * sf;
    // the hand that holds it
    const al = 0.85, wx = ny * uz - nz * uy, wy = nz * ux - nx * uz, wz = nx * uy - ny * ux, fx = ux * Math.cos(al) + wx * Math.sin(al), fy = uy * Math.cos(al) + wy * Math.sin(al), fz = uz * Math.cos(al) + wz * Math.sin(al); let cx = b.x - d * C[0], cy = C[1], cz = b.z + d * C[2], hx = cx - ux * 0.115 - fx * 0.08 - nx * 0.025, hy = cy - uy * 0.115 - fy * 0.08 - ny * 0.025, hz = cz - uz * 0.115 - fz * 0.08 - nz * 0.025;
    const U = J.RArm * 3, L = J.LArm * 3; G.long = a.first ? 1.55 : 1; const arm = G.arm * G.long * 0.97; if (a.first) { P[U] = b.x - d * 0.27; P[U + 1] = 1.02; P[U + 2] = b.z - d * 0.17; P[L] = b.x + d * 0.27; P[L + 1] = 1.0; P[L + 2] = b.z - d * 0.14; } if (a.first) { const lx = hx - P[U], ly = hy - P[U + 1], lz = hz - P[U + 2], far = Math.hypot(lx, ly, lz), k = (Math.max(0, far - arm - 0.03) / far) * sat(a.since / 0.09); hx -= lx * k; hy -= ly * k; hz -= lz * k; cx -= lx * k; cy -= ly * k; cz -= lz * k; } // once the ball has gone, no further than the arm goes: the end of it must not come into view
    { const lx = hx - P[U], ly = hy - P[U + 1], lz = hz - P[U + 2], far = Math.hypot(lx, ly, lz), over = Math.min(a.first ? 0.5 : 0.13, Math.max(0, far - arm)); P[U] += (lx / far) * over; P[U + 1] += (ly / far) * over; P[U + 2] += (lz / far) * over; } // a long reach brings the shoulder with it
    { const M = (J.RArm + 1) * 3; P[M] = P[U] - d * (0.1 + Math.max(0, -C[0]) * 0.3); P[M + 1] = P[U + 1] - (a.first ? 0.12 : 0.26); P[M + 2] = P[U + 2] - d * 0.05; } G.reach(J.RArm, hx, hy, hz, 1, false); basis(G.g, J.RHand * 4, -fx, -fy, -fz, -nx, -ny, -nz); // elbow stays low and close
    const H = J.RHand * 3; hx = P[H]; hy = P[H + 1]; hz = P[H + 2]; this.at[0] = hx + ux * 0.115 + fx * 0.08 + nx * 0.025; this.at[1] = hy + uy * 0.115 + fy * 0.08 + ny * 0.025; this.at[2] = hz + uz * 0.115 + fz * 0.08 + nz * 0.025; this.tip[0] = ux; this.tip[1] = uy; this.tip[2] = uz; this.face[0] = nx; this.face[1] = ny; this.face[2] = nz;
    // the free hand balances, or carries the ball
    const T = this.lt, lift = a.hold || (a.ball.y > 0.95 && a.ball.y < 9); let tx = -0.3 - 0.08 * a.wind, ty = 1.04 + 0.05 * Math.sin(this.time * 1.7) * 0.2, tz = 0.27; if (lift) { tx = (b.x - a.ball.x) * d - 0.05; ty = Math.min(a.ball.y, 1.2) - 0.055; tz = (a.ball.z - b.z) * d - 0.06; } const ek = this.born ? 1 : 1 - Math.exp(-dt * (a.hold ? 30 : 14)); T[0] += (tx - T[0]) * ek; T[1] += (ty - T[1]) * ek; T[2] += (tz - T[2]) * ek;
    { const M = (J.LArm + 1) * 3; P[M] = P[L] + d * 0.13; P[M + 1] = P[L + 1] - 0.26; P[M + 2] = P[L + 2] - d * 0.03; } G.reach(J.LArm, b.x - d * T[0], b.y + T[1], b.z + d * T[2], 1, false); if (lift) { const vx = -d * 0.5, vz = d * 0.85; basis(G.g, J.LHand * 4, vx, 0.05, vz, 0, -1, 0); }
    this.grip(lift ? 0.05 : 0.3, 0.72, dt);
  }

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
