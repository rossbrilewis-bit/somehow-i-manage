import { clamp, lerp, rng, wrap } from './util';
import { STEP, Track } from './track';
import { Car, stepCar, type Input, type Surface } from './car';
import type { Entrant } from './race';
import type { Spec } from './car';
import type { Ev, Sim } from './sim'; import { glide } from './remote';

export interface Clip { i: number; side: number; r: number; hit: number }
export interface DriftOpts { track: Track; spec: Spec; player: Entrant; rival?: Entrant; /** score the rival will reach */ rivalScore?: number; seed: number; /** WiFi: everyone on track at once, in grid order, player included */ field?: Entrant[] }

/** One lap for points: angle, speed and a multiplier for keeping the slide alive, with clipping points in every corner. */
export class DriftSim implements Sim {
  kind = 'drift' as const;
  cars: Car[] = []; player: Car; rival?: Car; time = 0; ev: Ev[] = []; over = false; countdown = 3; track: Track;
  /** showmanship bonus */ scoreK = 1; score = 0; chain = 0; mult = 1; chainT = 0; graceT = 0; best = 0; clips: Clip[] = []; clipsHit = 0; angleT = 0; angleSum = 0; driftT = 0; walls = 0;
  par: number; rivalScore = 0; private lastCount = 9; private endT = 0; private surf: Surface = { grip: 1, drag: 0, top: 1 }; private rs = 0; private rb = 0;
  constructor(public o: DriftOpts) {
    this.track = o.track; const t = o.track, r = rng(o.seed);
    const mk = (e: Entrant, s: number, d: number) => { const c = new Car(o.spec, e.livery, e.name); c.mods = { ...e.mods }; const q = t.at(s, d); c.place3(q.x, q.y, q.z, q.yaw); t.locate(c.x, c.z, -1, c.loc); this.cars.push(c); return c; };
    if (o.field) { o.field.forEach((e, i) => { const c = mk(e, -8 - i * 9, i % 2 ? 2.6 : -2.6); c.prog = -8 - i * 9; c.remote = !!e.remote; c.human = !!e.human; }); this.player = this.cars[o.field.findIndex(e => e.player)]; } else { this.player = mk(o.player, -18, o.rival ? 2.6 : 0); this.player.prog = -18; }
    this.player.isPlayer = true; this.player.nerve = 0.4;
    if (o.rival) { this.rival = mk(o.rival, -8, -2.6); this.rs = -8; }
    // Clipping points at each corner's tightest spot.
    const w = 6; for (let i = 10; i < t.n - 10; i++) {
      const k = Math.abs(t.k[i]); if (k < 0.009) continue; let top = true;
      for (let j = -w; j <= w; j++) if (Math.abs(t.k[(i + j + t.n) % t.n]) > k) top = false;
      if (top && (!this.clips.length || i - this.clips[this.clips.length - 1].i > 22)) this.clips.push({ i, side: Math.sign(t.k[i]), r: 4.2, hit: 0 });
    }
    this.refV = o.spec.vmax < 30 ? 17 : 24.2 * Math.sqrt(o.spec.grip / 15);
    this.par = parOf(t, o.spec); void r;
  }
  step(inp: Input, dt: number) {
    if (this.countdown > 0) { this.countdown -= dt; const n = Math.ceil(this.countdown); if (n !== this.lastCount) { this.lastCount = n; this.ev.push({ t: 'count', n }); } this.player.gas = inp.gas; if (this.countdown > 0) return; }
    this.time += dt;
    const c = this.player, t = this.track;
    if (c.finished) { this.endT += dt; if (this.endT > 2.6 && !this.o.field) this.over = true; inp = { steer: 0, gas: 0, brake: 0.4, hand: false, boost: false }; }
    const off = Math.abs(c.loc.d) > t.hw + 0.5;
    this.surf.grip = off ? 0.7 : 1; this.surf.drag = off ? 3 : 0; this.surf.top = off ? 0.6 : 1;
    stepCar(c, inp, dt, this.surf); if (this.assist && !c.finished) this.guide(c, inp, dt);
    const prev = c.loc.s, L = t.locate(c.x, c.z, c.loc.i, c.loc), w = t.wall - c.spec.halfW; let wallHit = 0;
    if (Math.abs(L.d) > w) {
      const sg = Math.sign(L.d), nx = -L.tz * sg, nz = L.tx * sg, ov = Math.abs(L.d) - w; c.x -= nx * ov; c.z -= nz * ov;
      const vn = c.vx * nx + c.vz * nz;
      if (vn > 0) { const sharp = clamp(vn / (c.speed + 1), 0, 1); c.vx -= nx * vn * 1.25; c.vz -= nz * vn * 1.25; const kp = 1 - 0.5 * sharp * clamp((vn - 1) / 6, 0, 1); c.vx *= kp; c.vz *= kp; const dy = wrap(Math.atan2(L.tx, L.tz) - c.yaw); if (Math.abs(dy) < 1.9) c.yaw += dy * Math.min(1, dt * 3); wallHit = vn; if (vn > 2) this.ev.push({ t: 'hit', x: c.x + nx, y: c.y + 0.5, z: c.z + nz, f: vn, a: c }); }
    }
    c.y = L.y; c.pitch = -Math.atan(L.slope);
    let ds = L.s - prev; if (ds > t.len / 2) ds -= t.len; if (ds < -t.len / 2) ds += t.len; c.prog += ds;
    if (!c.finished) this.judge(c, dt, wallHit, off, ds);
    c.nerve = Math.min(1, c.nerve + dt * (c.driftDir ? 0.055 : 0.005) * c.mods.nerve);
    if (!c.finished && c.prog >= t.len) { this.bank(); c.finished = this.time; this.ev.push({ t: 'done' }); }
    c.stuckT = c.speed < 3 ? c.stuckT + dt : 0; if (c.stuckT > 2.2 && c.gas > 0 && !c.finished) this.reset(c);
    c.score = this.score; if (this.rival) this.puppet(this.rival, dt);
    if (this.o.field) { this.rivalScore = 0; for (const q of this.cars) if (q.remote) { glide(q, dt); const l = t.locate(q.x, q.z, q.loc.i, q.loc); q.y = l.y; q.pitch = -Math.atan(l.slope); this.rivalScore = Math.max(this.rivalScore, q.score); } }
  }
  /** Steering help: bends the slide towards the road ahead, harder near the walls and at speed, so big power stays drivable with a thumb. */
  assist = true;
  private guide(c: Car, inp: Input, dt: number) {
    if (c.speed < 9) return; const t = this.track, j = (c.loc.i + 1 + Math.round(c.speed * 0.5 / STEP)) % t.n, line = t.line[j] * 0.45, edge = clamp((Math.abs(c.loc.d) - t.hw * 0.55) / (t.hw * 0.45), 0, 1), tx = t.x[j] - t.tz[j] * line, tz = t.z[j] + t.tx[j] * line;
    const err = wrap(Math.atan2(tx - c.x, tz - c.z) - Math.atan2(c.vx, c.vz)); if (Math.abs(err) > 1.4) return;
    const agree = Math.sign(-inp.steer) === Math.sign(err) || Math.abs(inp.steer) < 0.2 ? 1 : 0.55, r = clamp(err * (c.driftDir ? 3.4 : 1.4), -1, 1) * (c.driftDir ? 0.34 + 0.4 * edge + 0.012 * c.speed : 0.15 + 0.4 * edge) * agree * dt;
    const s = Math.sin(r), k = Math.cos(r), vx = c.vx; c.vx = vx * k + c.vz * s; c.vz = c.vz * k - vx * s; c.yaw += r;
    // Running wide: bleed some speed, as a lift of the throttle would.
    if (c.driftDir && Math.abs(err) > 0.22) { const f = 1 - clamp(Math.abs(err) - 0.22, 0, 0.5) * 1.1 * dt; c.vx *= f; c.vz *= f; }
  }
  reset(c: Car) { const q = this.track.at(c.loc.s, 0); c.place3(q.x, q.y, q.z, q.yaw); c.vx = Math.sin(q.yaw) * 10; c.vz = Math.cos(q.yaw) * 10; c.stuckT = 0; this.drop(); }
  private refV = 24;
  private drop() { if (this.chain > 200) this.ev.push({ t: 'msg', text: 'Combo lost', tone: 'bad' }); this.chain = 0; this.mult = 1; this.chainT = 0; }
  private bank() { if (this.chain > 0) { const p = Math.round(this.chain * this.mult * this.scoreK); this.score += p; this.best = Math.max(this.best, p); if (p > 300) this.ev.push({ t: 'score', pts: p, text: p > 4000 ? 'Unreal' : p > 2200 ? 'Killer drift' : p > 1000 ? 'Great drift' : 'Drift' }); } this.chain = 0; this.mult = 1; this.chainT = 0; }
  private judge(c: Car, dt: number, wall: number, off: boolean, ds: number) {
    const ang = Math.abs(c.slip), sliding = c.driftDir !== 0 && ang > 0.22 && c.speed > 7;
    if (wall > 3) { this.walls++; this.drop(); return; }
    if (sliding && !off && ds > 0) {
      this.graceT = 1.1; this.chainT += dt; this.driftT += dt; this.angleSum += ang * dt;
      const v = clamp(c.speed / this.refV, 0.2, 1.4);
      this.chain += dt * 145 * clamp(ang / 0.6, 0.3, 1.55) * v * (wall > 0 ? 1.4 : 1);
      this.mult = Math.min(4, 1 + this.chainT * 0.16);
    } else { this.graceT -= dt * (off ? 2.5 : 1); if (this.graceT <= 0) this.bank(); }
    for (const p of this.clips) if (!p.hit && Math.abs(c.loc.i - p.i) <= 1) {
      const gap = this.track.hw - p.side * c.loc.d; // distance from the inside edge
      if (gap < p.r + 1 && sliding) { p.hit = 1; this.clipsHit++; const close = clamp(1 - (gap - 1) / p.r, 0.2, 1), pts = Math.round((180 + 320 * close) * this.scoreK / 10) * 10; this.score += pts; this.chainT += 1.2; this.ev.push({ t: 'score', pts, text: close > 0.8 ? 'Perfect clip' : 'Clip' }); } else p.hit = -1;
    }
  }
  /** The rival slides along the ideal line; their judged score is decided by skill, not physics. */
  private puppet(c: Car, dt: number) {
    const t = this.track, i = Math.floor(((this.rs / STEP) % t.n + t.n) % t.n); let k = 0; for (let j = -3; j <= 7; j++) k += t.k[(i + j + t.n) % t.n] / 11;
    const done = this.rs > t.len; const vt = done ? 6 : Math.min(c.spec.vmax * 0.62, Math.sqrt(c.spec.grip * 0.8 / (Math.abs(k) + 0.012)));
    const v0 = c.speed, v = v0 + clamp(vt - v0, -10 * dt, 9 * dt); this.rs += v * dt; c.prog = this.rs;
    this.rb += (-clamp(k * 44, -0.95, 0.95) - this.rb) * Math.min(1, dt * 2.6);
    const q = t.at(this.rs, lerp(0, t.line[i], 0.6)); c.px = c.x; c.py = c.y; c.pz = c.z; c.pyaw = c.yaw;
    c.x = q.x; c.y = q.y; c.z = q.z; c.yaw = q.yaw + this.rb; if (Math.abs(c.yaw - c.pyaw) > 3) c.pyaw = c.yaw - wrap(c.yaw - c.pyaw);
    c.vx = Math.sin(q.yaw) * v; c.vz = Math.cos(q.yaw) * v; c.skid = clamp(Math.abs(this.rb) * 1.6 - 0.2, 0, 1); c.steer = clamp(this.rb * 0.9, -1, 1); c.gas = 1; c.driftDir = Math.sign(this.rb); c.loc.i = i; c.loc.s = this.rs;
    this.rivalScore = Math.round((this.o.rivalScore ?? 0) * clamp(this.rs / t.len, 0, 1) ** 1.1);
    // Light contact with the player
    const p = this.player, dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), R = p.spec.halfW + p.spec.halfL * 0.75;
    if (d < R && d > 0.01) { p.x += (dx / d) * (R - d); p.z += (dz / d) * (R - d); const rel = (c.vx - p.vx) * dx / d + (c.vz - p.vz) * dz / d; if (rel > 0) { p.vx += dx / d * rel; p.vz += dz / d * rel; if (rel > 2) this.ev.push({ t: 'hit', x: (p.x + c.x) / 2, y: p.y + 0.5, z: (p.z + c.z) / 2, f: rel * 0.6, a: p, b: c }); } }
  }
}
/** WiFi drift classification: most points wins. */
export const driftResults = (s: DriftSim) => s.cars.map((car, i) => ({ car, e: s.o.field![i], time: car.finished, best: 0, out: car.out })).sort((a, b) => b.car.score - a.car.score);
/** A solid score for this course. Rivals are pitched around it. */
export const parOf = (t: Track, sp: Spec) => Math.round(t.len * (sp.vmax < 30 ? 2 : 1.4)) * 10;
/** A simple driver used to test courses and to run the attract mode. */
export function driftBot(s: DriftSim, q: number): Input {
  const c = s.player, t = s.track, L = c.loc, look = Math.round((8 + c.speed * 0.55) / STEP), j = (L.i + look) % t.n;
  const tx = t.x[j] - t.tz[j] * t.line[j] * 0.7, tz = t.z[j] + t.tx[j] * t.line[j] * 0.7;
  const phi = c.speed > 3 ? Math.atan2(c.vx, c.vz) : c.yaw, err = wrap(Math.atan2(tx - c.x, tz - c.z) - phi);
  let k = 0; for (let m = 0; m < 7; m++) k += t.k[(L.i + m) % t.n] / 7;
  const steer = clamp(-err * (c.driftDir ? 3.4 : 3), -1, 1), sharp = Math.abs(k) > 0.008;
  return { steer, gas: c.speed > lerp(17, 27, q) ? 0.5 : 1, brake: 0, hand: !c.driftDir && sharp && Math.sign(steer) === Math.sign(k) && Math.abs(steer) > 0.3, boost: false };
}
