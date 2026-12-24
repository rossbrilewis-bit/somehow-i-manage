// Turns a moving body into a moving person. Motion capture gives the shapes; this picks and mixes them to fit what the body is doing,
// carries momentum across every change, leans into turns, pins feet while they carry weight and puts hands on what they hold.
import { BAR_L, S, type Body } from '../move/body';
import type { World } from '../move/world';
import { J, NC, Pose, Rig, qaxis, qdiv, qmul, qnorm, rot, type Clips } from './pose';

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v), sat = (v: number) => clamp(v, 0, 1), lerp = (a: number, b: number, t: number) => a + (b - a) * t, smooth = (t: number) => { t = sat(t); return t * t * (3 - 2 * t); }, wrap = (a: number) => a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2));
export interface Scene { /** the other player, to look at or reach for */ other?: { x: number; y: number; z: number } | null; reaching?: number; /** what to do when the chase is over */ mood?: 'ready' | 'stand' | 'win' | 'cheer' | 'pump' | 'taunt' | 'tired'; alert?: number; /** what the hands are doing */ act?: Act }
/** Times are in seconds since it happened, big when it has not. */
export interface Act { ball: boolean; charge: number; power: number; shake: number; thrown: number; grab: number; open: number; caught: number; block: number; picked: number; hurt: number; hx: number; hz: number; pitch: number; /** seen through these eyes: where the camera is */ eye?: { x: number; y: number; z: number; yaw: number; pitch: number } | null }
interface Foot { on: number; x: number; y: number; z: number; ox: number; oz: number; m: number; w: number }

export class Animator {
  out = new Pose(); private a = new Pose(); private b = new Pose(); private c = new Pose(); private prev = new Pose(); private prev2 = new Pose();
  /** what is left of the last pose when moves change: a turn and a turning speed for each joint, dying away */ private off = new Float64Array(NC * 3); private vel = new Float64Array(NC * 3); private ho = new Float64Array(3); private hv = new Float64Array(3);
  private key = ''; private half = 0.07; private born = true; private lastDt = 1 / 60;
  private ax = 0; private az = 0; private lvx = 0; private lvz = 0; private lx = 0; private lz = 0; private root = new Float64Array([0, 0, 0, 1]); private t4 = new Float64Array(4); private t3 = new Float64Array(3);
  private feet: Foot[] = [0, 1].map(() => ({ on: 0, x: 0, y: 0, z: 0, ox: 0, oz: 0, m: 0, w: 0 })); private lh = 0; private rh = 0; private lg = 0; private rg = 0; private look = 0; private nod = 0; private arm = 0; private armSide = 1; private brake = 0; private brakeV = 1; private time = Math.random() * 9; private moodT = 0; private mood = ''; private dip = 0; private dipV = 0; private lastS = S.Run; private stand = 0;
  /** how far the hips are turned from the eyes */ private tw = 0; private twist = 0; private sag = 0; private R = [0.3, -0.3, 0.3, 0]; private L = [-0.3, -0.3, 0.3, 0]; /** middle of the ball when it is in the hand */ ballAt = new Float64Array(3);
  constructor(public clips: Clips, public rig: Rig) {}

  reset() { this.born = true; this.tw = this.twist = this.sag = 0; this.R[3] = this.L[3] = 0; this.lx = this.lz = this.ax = this.az = 0; for (const f of this.feet) f.on = f.w = 0; this.key = ''; }

  /** b is the body, already smoothed between ticks by the caller. */
  update(b: Body, dt: number, world: World, sc: Scene = {}) {
    dt = Math.min(dt, 0.05); this.time += dt; const p = this.a, C = this.clips, sp = Math.hypot(b.vx, b.vz), act = sc.act; let to = 0; if (b.free && sp > 0.5 && b.s !== S.Air && !(b.s === S.Dash && b.kind === 1)) { to = wrap(Math.atan2(b.vx, b.vz) - b.yaw + (b.rev ? Math.PI : 0)); to = clamp(to, -1.2, 1.2) * smooth(sp / 1.6); } this.tw += (to - this.tw) * (1 - Math.exp(-dt * 13)); const hip = b.yaw + this.tw, fx = Math.sin(hip), fz = Math.cos(hip);
    // felt acceleration, for leaning
    const k = 1 - Math.exp(-dt * 16), rx = clamp((b.vx - this.lvx) / dt, -40, 40), rz = clamp((b.vz - this.lvz) / dt, -40, 40); this.lvx = b.vx; this.lvz = b.vz; if (this.born) this.ax = this.az = 0; else { this.ax += (rx - this.ax) * k; this.az += (rz - this.az) * k; }
    let key = S[b.s], half = 0.06, tiltX = 0, tiltZ = 0, lean = 0, feet = 0, lh: number[] | null = null, rh: number[] | null = null, lift = 0, legL: number[] | null = null, legR: number[] | null = null, headOK = 1; // tiltX: roll to the left, tiltZ: pitch forward, both in the body's own frame
    const along = sp > 0.5 ? (this.ax * b.vx + this.az * b.vz) / sp : 0;
    switch (b.s) {
      case S.Run: case S.Dash: {
        const braking = b.s === S.Run && along < -5.5 && sp > 0.4; if (braking && this.brake < 0.05) this.brakeV = Math.max(sp, 2.5); this.brake += ((braking ? 1 : 0) - this.brake) * (1 - Math.exp(-dt * (braking ? 18 : 10)));
        this.gait(p, sp, b.ph, b.h < 1.4 ? 1 : 0, sc); lean = 1; feet = 1;
        if (this.brake > 0.02) { C.sample(this.b, 'plant', lerp(0.12, 0.5, 1 - sp / this.brakeV)); if (b.foot < 0) this.b.mirror(); p.split(this.b, this.brake * 0.8, this.brake * 0.6); }
        if (b.rise > 0 && b.s === S.Run) { key = 'Rise'; half = 0.05; C.sample(this.b, 'slideOut', 0.16 + 0.29 * (1 - b.rise / 0.25)); if (b.side < 0) this.b.mirror(); p.blend(this.b, sat(b.rise / 0.12)); }
        if (b.s === S.Dash) {
          if (b.kind === 1) { key = 'Dodge'; half = 0.035; C.sample(this.b, 'dodge', lerp(0.08, 0.5, sat(b.t / b.T))); if (b.side < 0) this.b.mirror(); p.split(this.b, 0.9, 0.38); lean = 0.2; feet = 0.6; }
          else { half = 0.045; tiltZ += 0.2 * Math.sin(Math.PI * sat(b.t / b.T)); if (b.kind === 2) { C.sample(this.b, 'plant', lerp(0.3, 0.55, b.t / 0.12)); if (b.side < 0) this.b.mirror(); p.blend(this.b, sat(1 - b.t / 0.13)); } }
        }
        if (sp < 0.5 && sc.mood) { if (this.mood !== sc.mood) { this.mood = sc.mood; this.moodT = 0; } this.moodT += dt; }
        break;
      }
      case S.Cut: { // drop onto the outside foot, hips turning ahead of the shoulders
        const u = sat(b.t / b.T); half = 0.04; C.sample(p, 'plant', lerp(0.2, 0.56, u)); if (b.side < 0) p.mirror(); this.gait(this.b, sp, b.ph, 0, sc); p.blend(this.b, 0.35 * (1 - sat(b.p / 2))); lean = 0.42; feet = 1; lift = -0.05 * Math.sin(Math.PI * u) * sat(b.p / 2);
        if (b.kind === 1) { const s = b.side, h = [b.x + fz * s * 0.55 + fx * 0.15, b.y + 1.25, b.z - fx * s * 0.55 + fz * 0.15]; if (s > 0) lh = h; else rh = h; } break;
      }
      case S.Slide: { const t = b.t * 1.7; half = 0.05; if (t < 0.45) C.sample(p, 'slideIn', 0.1 + t * 0.8); else { key = 'Slide2'; half = 0.09; C.sample(p, 'slide', b.t); } if (b.side < 0) p.mirror(); p.h[1] = Math.max(p.h[1], 0.16); break; }
      case S.Air: {
        const v0 = Math.max(b.v0, 2.4), u = sat((v0 - b.vy) / (2 * v0)), far = sat((-b.vy - 4.5) / 3); half = 0.06;
        if (b.kind === 1) C.sample(p, 'leap', lerp(0.19, 0.64, u)); else C.sample(p, 'hop', lerp(0.26, 0.98, u)); if (b.side < 0) p.mirror(); if (far > 0) { C.sample(this.b, 'fly', this.time); p.blend(this.b, far * 0.7); }
        const gap = b.y - b.floor; if (b.vy < -0.5 && gap < 0.7) { this.gait(this.b, Math.max(sp, 2), b.foot > 0 ? 0.47 : 0.97, 0, sc); p.blend(this.b, smooth(1 - gap / 0.7) * 0.75); } // legs come forward to meet the floor
        tiltZ = clamp(sp * 0.018, 0, 0.12); break;
      }
      case S.Vault: {
        const u = sat(b.t / b.T); half = 0.05;
        if (b.kind === 1) { key = 'VaultOn'; C.sample(p, 'step', lerp(0.02, 0.62, u)); const w = Math.sin(Math.PI * sat(u / 0.62)); if (w > 0) { const sx = fz * 0.2, sz = -fx * 0.2; lh = [b.ax + sx, b.ay + 0.03, b.az + sz, sat(w * 2.5)]; rh = [b.ax - sx, b.ay + 0.03, b.az - sz, sat(w * 2.5)]; } }
        else { // one hand down, hips rolling over it, legs whipping past the other side
          const s = b.side; C.sample(p, 'over', lerp(0.12, 0.74, u)); if (s < 0) p.mirror(); const over = Math.sin(Math.PI * sat((u - 0.06) / 0.8)); tiltX = -s * 0.62 * over; tiltZ = 0.24 * Math.sin(Math.PI * sat(u * 1.3)) - 0.1 * over; p.bend(J.Spine, 0, 0, 1, s * 0.22 * over); const w = sat(Math.sin(Math.PI * sat((u - 0.05) / 0.66)) * 2.6), hx = b.ax - fz * s * 0.26, hz = b.az + fx * s * 0.26, h = [hx, b.ay + 0.03, hz, w]; if (s > 0) rh = h; else lh = h; }
        headOK = 0.5; break;
      }
      case S.Climb: {
        const u = sat(b.t / b.T); if (b.kind === 0) { key = 'Step'; C.sample(p, 'step', lerp(0.06, 0.64, u)); } else { key = 'Pull'; half = 0.08; C.sample(p, 'pull', lerp(b.kind === 2 ? 0.1 : 0.35, 2.45, u < 0.8 ? u * u * 0.55 + u * 0.56 : lerp(0.8, 1, (u - 0.8) / 0.2))); }
        const w = 1 - smooth((u - (b.kind ? 0.52 : 0.4)) / 0.2), sx = b.dz * 0.22, sz = -b.dx * 0.22, x = b.ax + b.dx * 0.07, z = b.az + b.dz * 0.07; lh = [x + sx, b.ay + 0.02, z + sz, w * sat(b.t / 0.08)]; rh = [x - sx, b.ay + 0.02, z - sz, w * sat(b.t / 0.08)]; headOK = 0.6; break;
      }
      case S.Hang: { half = 0.07; C.sample(p, 'hang', this.time); const u = b.t / b.T; if (u < 1) { C.sample(this.b, 'step', 0.12); p.split(this.b, 1 - u, 0); } const sh = Math.sin(b.p * 9) * 0.08, sx = b.dz, sz = -b.dx, x = b.ax + b.dx * 0.05, z = b.az + b.dz * 0.05, w = sat(b.t / 0.1); lh = [x + sx * (0.24 + sh), b.ay + 0.01, z + sz * (0.24 + sh), w]; rh = [x - sx * (0.24 - sh), b.ay + 0.01, z - sz * (0.24 - sh), w]; p.bend(J.Spine, 1, 0, 0, Math.sin(this.time * 2.1) * 0.03); break; }
      case S.Bar: {
        half = 0.07; const u = clamp(b.p / 0.95, -1, 1), whip = clamp(b.q * 0.05, -0.18, 0.18); C.sample(p, 'swing', u < 0 ? lerp(0.88, 0.55, -u) : lerp(0.88, 1.28, u * (b.q > 0 ? 1 : 0.75))); tiltZ = -b.p * 0.86 - whip; lift = 0; const w = sat(b.t / Math.max(0.06, b.T)), ux = b.dz * 0.21, uz = -b.dx * 0.21; lh = [b.ax + ux, b.ay, b.az + uz, w]; rh = [b.ax - ux, b.ay, b.az - uz, w];
        p.h[0] = p.h[2] = 0; key = 'Bar'; break;
      }
      case S.Under: { half = 0.05; const u = b.t / b.T, w = Math.sin(Math.PI * sat(u)); C.sample(p, 'swing', lerp(1.0, 1.32, sat(u * 2))); tiltZ = -0.95 * smooth(u * 3) * (1 - smooth((u - 0.72) / 0.28)); p.h[1] = lerp(p.h[1], 0.78, w); const g = sat(w * 3) * (u < 0.86 ? 1 : 0), ux = b.dz * 0.2, uz = -b.dx * 0.2; lh = [b.ax + ux, b.ay, b.az + uz, g]; rh = [b.ax - ux, b.ay, b.az - uz, g]; break; }
      case S.Spin: { // running round the pole, hung out against the grip
        half = 0.05; this.gait(p, clamp(sp, 3, 5.5), b.ph, 0, sc); const s = b.side, w = sat(b.t / 0.07), out = 0.5 * smooth(b.t / 0.14) * sat(sp / 4.5); tiltX = -s * -out * -1; feet = 0.8; const h1 = [b.ax, b.ay + 0.12, b.az, w], h2 = [b.ax, b.ay - 0.16, b.az, w * 0.85 * sat((b.t - 0.05) / 0.1)]; if (s > 0) { lh = h1; rh = h2; } else { rh = h1; lh = h2; } p.bend(J.Spine, 0, 1, 0, s * 0.25).bend(J.Chest, 0, 1, 0, s * 0.2); break;
      }
      case S.Pole: { half = 0.08; C.sample(p, 'pole', b.q / 0.62 + 0.1, true); p.h[0] = p.h[2] = 0; key = 'Pole'; lh = []; break; }
      case S.Wall: { half = 0.035; C.sample(p, 'leap', 0.24); const s = b.side; if (s > 0) p.mirror(); tiltX = s * 0.3; const t = [b.ax, b.ay - 0.1, b.az]; if (s > 0) legL = t; else legR = t; break; }
      case S.Roll: { half = 0.05; C.sample(p, 'roll', lerp(0, 0.93, sat(b.t / b.T)), true); headOK = 0; break; }
      case S.Land: { half = 0.05; C.sample(p, 'plant', lerp(0.3, 0.56, sat(b.t / b.T))); feet = 1; lift = -0.1 * Math.sin(Math.PI * sat(b.t / b.T)); break; }
      case S.Out: { this.gait(p, sp, b.ph, 0, { ...sc, mood: sc.mood || 'tired' }); if (this.mood !== sc.mood) { this.mood = sc.mood || ''; this.moodT = 0; } this.moodT += dt; lean = 0.6; feet = 1; break; }
    }
    if (b.s !== this.lastS) { if ((this.lastS === S.Air || this.lastS === S.Vault) && b.on) { this.dipV = -clamp(b.q || 2, 1.5, 6) * 0.34; } this.lastS = b.s; } // legs soak up the landing
    this.dipV += (-this.dip * 260 - this.dipV * 24) * dt; this.dip += this.dipV * dt; if (feet) lift += clamp(this.dip, -0.22, 0.05);
    if (this.tw) { p.bend(J.Spine, 0, 1, 0, -this.tw * 0.36).bend(J.Chest, 0, 1, 0, -this.tw * 0.34).bend(J.Upper, 0, 1, 0, -this.tw * 0.3); } p.h[1] += lift / this.rig.leg; p.bend(J.Spine, 1, 0, 0, Math.sin(this.time * 2.4) * 0.012);
    this.carry(p, key + (b.s === S.Run ? '' : b.side > 0 ? '+' : '-'), half, dt);

    // whole-body lean: into the push when running, out against the hands when holding on
    let lx = 0, lz = 0; if (lean) { const g = 0.052 * lean, ax = clamp(this.ax, -14, 14), az = clamp(this.az, -14, 14); lx = clamp((ax * fz - az * fx) * g, -0.55, 0.55); lz = clamp((ax * fx + az * fz) * g * (along < 0 ? 0.55 : 0.75), -0.3, 0.42); }
    lx += tiltX; lz += tiltZ; const f = 1 - Math.exp(-dt * (tiltX || tiltZ ? 26 : 15)); this.lx += (lx - this.lx) * f; this.lz += (lz - this.lz) * f;
    const R = this.root, q = this.t4; qaxis(R, 0, 0, 1, 0, hip); qaxis(q, 0, 0, 0, 1, -this.lx); qmul(R, 0, R, 0, q, 0); qaxis(q, 0, 1, 0, 0, this.lz); qmul(R, 0, R, 0, q, 0); qnorm(R, 0);
    const G = this.rig; let bx = b.x, by = b.y, bz = b.z;
    if (b.s === S.Bar || b.s === S.Under || b.s === S.Vault || b.s === S.Climb || b.s === S.Hang || b.s === S.Air || b.s === S.Pole || b.s === S.Wall || b.s === S.Roll || b.s === S.Slide) { // turn about the hips, not the feet
      const h = this.out.h[1] * G.leg, t = this.t3; rot(t, 0, R, 0, 0, h, 0); bx -= t[0]; bz -= t[2]; by += h - t[1]; }
    this.lookAt(b, sc, dt, headOK); if (act) this.torso(b, act, dt);
    G.solve(this.out, bx, by, bz, R);
    if (feet > 0) this.plant(b, dt, feet, world, sp); else for (const f of this.feet) { f.on = 0; f.w = Math.max(0, f.w - dt * 9); }
    if (b.s === S.Slide || b.s === S.Roll) this.above(b.y + 0.05);
    if (legL) G.reach(J.LThigh, legL[0], legL[1], legL[2], 1, true); if (legR) G.reach(J.RThigh, legR[0], legR[1], legR[2], 1, true);
    if (b.s === S.Pole) { // whatever the climbing cycle is doing, hands and feet stay on the pole
      for (const [u, h] of [[J.LArm, J.LHand], [J.RArm, J.RHand]]) this.hug(u, h, b.ax, b.az, 0.03, sat(b.t / 0.15)); for (const [u, h] of [[J.LThigh, J.LFoot], [J.RThigh, J.RFoot]]) this.hug(u, h, b.ax, b.az, 0.09, 0.85 * sat(b.t / 0.15)); this.grip(1, 1, dt);
    } else if (act && b.s !== S.Vault && b.s !== S.Climb) this.arms(b, act, dt, sp); else {
      const reach = this.stretch(b, sc, dt, !!(lh || rh)); this.lh = this.hand(J.LArm, lh, this.lh, dt); this.rh = this.hand(J.RArm, rh, this.rh, dt); this.grip(lh && lh[3] !== 0 && b.s !== S.Vault && b.s !== S.Climb ? 1 : reach > 0 && this.armSide > 0 ? -0.2 : 0.25, rh && rh[3] !== 0 && b.s !== S.Vault && b.s !== S.Climb ? 1 : reach > 0 && this.armSide < 0 ? -0.2 : 0.25, dt);
    }
    this.born = false; this.lastDt = dt;
  }

  /** Standing, walking, jogging, running and sprinting on one shared stride, so changing speed never breaks step. */
  private gait(p: Pose, sp: number, ph: number, duck: number, sc: Scene) {
    const C = this.clips, m = sc.mood || 'ready', still = 1 - smooth((sp - 0.15) / 0.75);
    if (still < 1) {
      const v = [1.35, 3.6, 4.6, 7.2], n = ['walk', 'jog', 'run', 'sprint']; let i = 0; while (i < 2 && sp > v[i + 1]) i++; const t = sat((sp - v[i]) / (v[i + 1] - v[i])); C.sample(p, n[i], ph, true); if (t > 0) { C.sample(this.c, n[i + 1], ph, true); p.blend(this.c, t); }
      if (sp < 1.35) { const s = lerp(0.55, 1, sat(sp / 1.35)); for (const j of [J.LThigh, J.LCalf, J.RThigh, J.RCalf]) { const k = j * 4; p.q[k] *= s; p.q[k + 1] *= s; p.q[k + 2] *= s; qnorm(p.q, k); } } // shorter steps when barely moving
      if (sp > 3.5) this.knees(p, sat((sp - 3.5) / 3));
      if (m === 'ready' && sp < 3) p.h[1] -= 0.05 * (1 - sp / 3); // stay springy
    }
    if (still > 0) {
      const s = this.c; if (m === 'ready') C.sample(s, 'ready', this.time); else if (m === 'stand' || m === 'tired') C.sample(s, 'stand', this.time); else { const c = C.info[m]; C.sample(s, m, c.loop ? this.moodT : Math.min(this.moodT, c.dur)); }
      if (m === 'tired') s.bend(J.Spine, 1, 0, 0, 0.35 + Math.sin(this.time * 4.5) * 0.04).bend(J.Chest, 1, 0, 0, 0.2).bend(J.Head, 1, 0, 0, 0.15);
      if (still >= 1) p.copy(s); else p.blend(s, still);
    }
    if (duck) { p.h[1] -= 0.36; p.bend(J.Spine, 1, 0, 0, 0.45).bend(J.Chest, 1, 0, 0, 0.35).bend(J.Neck, 1, 0, 0, -0.35).bend(J.Head, 1, 0, 0, -0.3); }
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
  private plant(b: Body, dt: number, w: number, world: World, sp: number) {
    const G = this.rig, P = G.p;
    for (let i = 0; i < 2; i++) {
      const f = this.feet[i], up = i ? J.RThigh : J.LThigh, a = (up + 2) * 3, t = (up + 3) * 3, m = P[t + 1] - 0.015 < P[a + 1] - G.ankle + 0.02 ? t : a, h = this.under(world, P[a], P[a + 2], b), low = Math.min(P[a + 1] - G.ankle, P[t + 1] - 0.015) - h;
      const down = low < (f.on ? 0.075 : 0.035), x = P[m], z = P[m + 2]; if (f.on && f.m !== m) { f.x = x + f.ox; f.z = z + f.oz; } f.m = m; if (down && !f.on) { f.on = 1; f.x = x + f.ox * f.w; f.z = z + f.oz * f.w; f.w = 1; f.ox = f.x - x; f.oz = f.z - z; } else if (!down && f.on) f.on = 0;
      if (f.on) { f.ox = f.x - x; f.oz = f.z - z; const d = Math.hypot(f.ox, f.oz), max = sp > 3 ? 0.2 : 0.16; if (d > max) { f.on = 0; const k = max / d; f.ox *= k; f.oz *= k; } f.w = 1; } else f.w *= Math.exp(-dt * 16);
      const lift = Math.max(0, -low), tx = P[a] + f.ox * f.w * w, tz = P[a + 2] + f.oz * f.w * w; if (f.w > 0.01 || lift > 0.001) G.reach(up, tx, P[a + 1] + lift, tz); G.place(up + 3);
    }
  }
  private hit = { d: 0, nx: 0, ny: 0, nz: 0, box: -1, pipe: -1 };
  private under(w: World, x: number, z: number, b: Body) { const y = w.ray(x, b.y + 0.4, z, 0, -1, 0, 0.8, this.hit) && this.hit.ny > 0.5 ? b.y + 0.4 - this.hit.d : b.y; return clamp(y, b.y - 0.35, b.y + 0.35); }
  /** nothing goes through the floor while sliding or rolling */
  private above(y: number) { const P = this.rig.p; let low = 9; for (const j of [0, 3, 5, 8, 9, 12, 13, 15, 16, 17, 19, 20, 21]) low = Math.min(low, P[j * 3 + 1] - (j < 6 ? 0.1 : 0.03)); if (low < y - 0.05) { const d = y - 0.05 - low; for (let j = 0; j < NC; j++) P[j * 3 + 1] += d; } }
  private hug(up: number, end: number, x: number, z: number, r: number, w: number) { const P = this.rig.p, e = end * 3, dx = P[e] - x, dz = P[e + 2] - z, d = Math.hypot(dx, dz) || 1; this.rig.reach(up, x + (dx / d) * r, P[e + 1], z + (dz / d) * r, w); this.rig.place(end); }
  private hand(up: number, h: number[] | null, w: number, dt: number) { const to = h && h.length ? h[3] ?? 1 : 0; w = to > w ? Math.min(to, w + dt * 16) : Math.max(to, w - dt * 9); if (h && h.length && w > 0) { const s = up === J.LArm ? 1 : -1; this.rig.reach(up, h[0], h[1] + 0.03, h[2], smooth(w), false); void s; } return w; }
  private grip(l: number, r: number, dt: number) { const k = 1 - Math.exp(-dt * 18); this.lg += (l - this.lg) * k; this.rg += (r - this.rg) * k; this.rig.fingers(this.lg, this.rg); }

  /** Winding up turns the chest away, letting go whips it round. A hit folds them over it. */
  private torso(b: Body, a: Act, dt: number) {
    const to = a.charge >= 0 ? -0.62 * smooth(a.charge / 0.22) : a.thrown < 0.26 ? 0.55 : 0; this.twist += (to - this.twist) * (1 - Math.exp(-dt * (a.thrown < 0.26 ? 34 : 13))); const down = (a.picked >= 0 && a.picked < 0.32 ? 0.75 * Math.sin(Math.PI * (a.picked / 0.32)) : 0) + (a.thrown < 0.4 ? 0.34 * Math.sin(Math.PI * (a.thrown / 0.4)) : 0) + (a.charge >= 0 ? -0.1 : 0); this.sag += (down - this.sag) * (1 - Math.exp(-dt * 22));
    const p = this.out, t = this.twist, s = this.sag, u = a.pitch; p.bend(J.Chest, 0, 1, 0, t * 0.5).bend(J.Upper, 0, 1, 0, t * 0.5).bend(J.Neck, 0, 1, 0, -t * 0.45).bend(J.Head, 0, 1, 0, -t * 0.45); p.bend(J.Spine, 1, 0, 0, s * 0.6).bend(J.Chest, 1, 0, 0, s * 0.4 - u * 0.22).bend(J.Neck, 1, 0, 0, -s * 0.4 - u * 0.25).bend(J.Head, 1, 0, 0, -s * 0.3 - u * 0.3);
    if (a.hurt < 0.5) { const k = Math.sin(Math.PI * Math.min(1, a.hurt / 0.12) * 0.5) * (1 - smooth((a.hurt - 0.1) / 0.4)) * 0.7, y = b.yaw + this.tw, f = a.hx * Math.sin(y) + a.hz * Math.cos(y), l = a.hx * Math.cos(y) - a.hz * Math.sin(y); p.bend(J.Spine, f, 0, -l, k * 0.6).bend(J.Chest, f, 0, -l, k * 0.5).bend(J.Head, f, 0, -l, -k * 0.7); }
  }
  /** Both hands, worked out from the shoulders (or from the camera, in first person). Each target is right, up, forward and how much it counts. */
  private arms(b: Body, a: Act, dt: number, sp: number) {
    const G = this.rig, P = G.p, e = a.eye, R = this.R, L = this.L, T = this.tr, U = this.tl; let quick = 18; const set = (t: number[], x: number, y: number, z: number, w: number) => { t[0] = x; t[1] = y; t[2] = z; t[3] = w; };
    if (e) { const sway = Math.sin(this.time * 1.9) * 0.006, st = Math.sin(b.ph * Math.PI * 2) * 0.022 * Math.min(1, sp / 4); set(T, 0.27, -0.3 + sway + st, 0.4, 1); set(U, -0.27, -0.31 + sway - st, 0.4, 1); if (a.ball) { set(T, 0.28, -0.31 + sway + st, 0.56, 1); set(U, -0.27, -0.33 - st, 0.42, 1); } } else { set(T, 0.3, -0.3, 0.32, 0); set(U, -0.3, -0.3, 0.32, 0); if (a.ball) { set(T, 0.24, -0.3, 0.34, 1); set(U, 0.05, -0.33, 0.36, 1 - smooth((sp - 0.8) / 2)); } }
    if (a.picked >= 0 && a.picked < 0.2) { quick = 26; if (e) set(T, 0.12, -0.55, 0.5, 1); else set(T, 0.2, -0.85, 0.42, 1); }
    if (a.caught < 0.32) { quick = 26; const k = e ? 0.42 : 0.28; set(T, 0.1, -0.16, k, 1); set(U, -0.1, -0.16, k, 1); }
    if (a.block > 0.05) { quick = 24; const f = e ? 0.52 : 0.46; set(T, 0.1, e ? -0.09 : 0.06, f, 1); set(U, -0.09, e ? -0.09 : 0.06, f, 1); }
    if (a.grab < a.open) { quick = 40; const f = e ? 0.5 : 0.5, y = e ? -0.1 : -0.02; set(T, 0.13, y, f, 1); set(U, -0.13, y, f, 1); }
    if (a.charge >= 0) { const k = smooth(a.charge / 0.2), j = a.shake * 0.018, x = Math.sin(this.time * 47) * j, y = Math.sin(this.time * 61) * j; quick = 22; if (e) { set(T, 0.31 + a.power * 0.06 + x, -0.26 + k * 0.2 + y, 0.54 - a.power * 0.1, 1); set(U, -0.24, -0.24, 0.5, 1); } else { set(T, 0.3 + k * 0.12 + x, -0.05 + k * 0.3 + y, 0.05 - k * 0.2 - a.power * 0.16, 1); set(U, -0.2, 0.02, 0.52, k); } }
    else if (a.thrown < 0.36) { const t = a.thrown; if (t < 0.085) { quick = 60; set(T, e ? 0.06 : 0.12, e ? 0.02 : 0.26, 0.62, 1); } else { quick = 24; set(T, -0.16, e ? -0.34 : -0.42, 0.5, e ? 1 : 1 - smooth((t - 0.24) / 0.12)); } set(U, -0.34, -0.36, e ? 0.3 : 0.1, e ? 1 : 0.5); }
    const k = 1 - Math.exp(-dt * quick), born = this.born; for (const [q, t] of [[R, T], [L, U]] as const) for (let i = 0; i < 4; i++) q[i] = born ? t[i] : q[i] + (t[i] - q[i]) * (i === 3 && t[3] < q[3] ? 1 - Math.exp(-dt * 10) : k);
    const yaw = e ? e.yaw : b.yaw, pit = e ? e.pitch : a.pitch * 0.7, sy = Math.sin(yaw), cy = Math.cos(yaw), sp2 = Math.sin(pit), cp = Math.cos(pit), A = J.LArm * 3, B = J.RArm * 3, ox = e ? e.x : (P[A] + P[B]) / 2, oy = e ? e.y : (P[A + 1] + P[B + 1]) / 2, oz = e ? e.z : (P[A + 2] + P[B + 2]) / 2;
    if (e) for (const [c, s] of [[J.LArm, 1], [J.RArm, -1]] as const) { P[c * 3] = ox + cy * 0.17 * s - sy * 0.04; P[c * 3 + 1] = oy - 0.24; P[c * 3 + 2] = oz - sy * 0.17 * s - cy * 0.04; } // shoulders ride with the eyes, so the arms never swim about the screen
    for (const [up, q, s] of [[J.RArm, R, -1], [J.LArm, L, 1]] as const) { if (q[3] < 0.01) continue; const f = q[2] * cp - q[1] * sp2, h = q[1] * cp + q[2] * sp2, x = ox - cy * q[0] + sy * f, y = oy + h, z = oz + sy * q[0] + cy * f; if (e) { const m = (up + 1) * 3; P[m] = P[up * 3] + cy * 0.1 * s; P[m + 1] = P[up * 3 + 1] - 0.26; P[m + 2] = P[up * 3 + 2] - sy * 0.1 * s; } G.reach(up, x, y, z, smooth(q[3]), false); }
    this.grip(a.ball && a.charge < 0 && a.block > 0.05 ? 0.1 : 0.2, a.ball ? 0.12 : a.grab < a.open ? -0.15 : 0.25, dt);
    // the ball sits in the palm, just past the wrist
    const H = J.RHand * 3, F = J.RFore * 3, v = this.t3, two = a.block > 0.3 || a.caught < 0.3; rot(v, 0, G.g, J.RHand * 4, 0, -1, 0); let dx = P[H] - P[F], dy = P[H + 1] - P[F + 1], dz = P[H + 2] - P[F + 2]; const d = Math.hypot(dx, dy, dz) || 1; dx /= d; dy /= d; dz /= d; const o = this.ballAt; if (two) { const Q = J.LHand * 3; o[0] = (P[H] + P[Q]) / 2 + sy * 0.06; o[1] = (P[H + 1] + P[Q + 1]) / 2 + 0.05; o[2] = (P[H + 2] + P[Q + 2]) / 2 + cy * 0.06; } else { const u = e ? 0.1 : 0.07; o[0] = P[H] + dx * 0.1 + (e ? 0 : v[0] * 0.07); o[1] = P[H + 1] + dy * 0.1 + (e ? u * 0.9 : v[1] * 0.07 + 0.03); o[2] = P[H + 2] + dz * 0.1 + (e ? 0 : v[2] * 0.07); }
  }
  private tr = [0, 0, 0, 0]; private tl = [0, 0, 0, 0];

  /** Eyes on the other player. When they are right behind, quick looks over the shoulder. */
  private lookAt(b: Body, sc: Scene, dt: number, ok: number) {
    let yaw = 0, pitch = 0; const o = sc.other; if (o && ok > 0) { const dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz), a = wrap(Math.atan2(dx, dz) - b.yaw), back = Math.abs(a) > 1.9, peek = Math.sin(this.time * 2.7) > 0.55; if (d < 14 && (!back || peek)) { yaw = clamp(a, -1.35, 1.35) * ok * sat(1.6 - Math.hypot(b.vx, b.vz) * 0.06); pitch = clamp(Math.atan2(b.y - o.y, Math.max(d, 0.6)), -0.5, 0.5) * ok; } }
    const k = 1 - Math.exp(-dt * 9); this.look += (yaw - this.look) * k; this.nod += (pitch - this.nod) * k; const p = this.out, y = this.look;
    p.bend(J.Chest, 0, 1, 0, y * 0.16).bend(J.Upper, 0, 1, 0, y * 0.18).bend(J.Neck, 0, 1, 0, y * 0.26).bend(J.Head, 0, 1, 0, y * 0.36).bend(J.Head, 1, 0, 0, this.nod * 0.6);
  }
  /** The chaser's arm goes out as they close in. */
  private stretch(b: Body, sc: Scene, dt: number, busy: boolean) {
    let to = 0; const o = sc.other; if (o && sc.reaching && !busy) { const dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz), a = wrap(Math.atan2(dx, dz) - b.yaw); if (Math.abs(a) < 1.7) to = sc.reaching * smooth((2.1 - d) / 0.9); if (this.arm < 0.05) this.armSide = a >= 0 ? 1 : -1; }
    this.arm += (to - this.arm) * (1 - Math.exp(-dt * (to > this.arm ? 16 : 8))); if (this.arm > 0.02 && o) this.rig.reach(this.armSide > 0 ? J.LArm : J.RArm, o.x, o.y + 1.15, o.z, smooth(this.arm) * 0.95, false); return this.arm;
  }
}
export { BAR_L };
