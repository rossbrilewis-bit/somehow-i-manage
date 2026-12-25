// The ride itself: rolling, turning, taking off, tricks, landing, grinding, balancing and crashing. No graphics, no browser.
import { G, VREF, type Course, type Feat, type Jump, type Pipe, type Rail, type Sport } from './course';
import { BOOK, PAIRS, RATE, STEP, airName, grindName, parts, type Axis, type Pose } from './tricks';
/** One finger: whether it is down, and how far it has moved from where it landed (right and up are +, 1 is a long drag). */
export interface Hold { on: boolean; x: number; y: number }
export interface Flick { who: 'f' | 'b'; dir: 'l' | 'r' | 'u' | 'd'; p: number }
export interface Input { f: Hold; b: Hold; flicks: Flick[] }
export const idle = (): Input => ({ f: { on: false, x: 0, y: 0 }, b: { on: false, x: 0, y: 0 }, flicks: [] });
/** 0 is a beginner, 10 the best there is */
export interface Skills { speed: number; pop: number; spin: number; catch: number; balance: number; nerve: number }
export const flatSkills = (v: number): Skills => ({ speed: v, pop: v, spin: v, catch: v, balance: v, nerve: v });
export type Mode = 'ground' | 'air' | 'grind' | 'bail' | 'done' | 'hang';
export type Said =
  | { k: 'pop'; v: number; perfect: boolean } | { k: 'launch'; v: number } | { k: 'land'; v: number; q: Quality; air: number; big: boolean } | { k: 'spin'; name: string } | { k: 'catch'; ok: number } | { k: 'fumble' } | { k: 'grab'; name: string } | { k: 'letgo' }
  | { k: 'grind'; name: string; rail: Rail } | { k: 'offrail'; slip: boolean } | { k: 'manual'; nose: boolean } | { k: 'offman'; slip: boolean } | { k: 'trick'; name: string; pts: number; mult: number; q: Quality; stale: number } | { k: 'bank'; pts: number; mult: number; names: string[] } | { k: 'lost'; pts: number } | { k: 'gap'; name: string; pts: number }
  | { k: 'bail'; v: number; why: string } | { k: 'again' } | { k: 'finish' } | { k: 'bump'; v: number } | { k: 'revert' };
export type Quality = 'perfect' | 'clean' | 'sketchy' | 'bail';
export const DT = 1 / 120;
const PI = Math.PI, clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v), to = (a: number, b: number, k: number) => a + (b - a) * k, wrap = (a: number) => { a = (a + PI) % (2 * PI); return a < 0 ? a + PI : a - PI; }, ease = (dt: number, k: number) => 1 - Math.exp(-dt * k);
const HOP: Record<Sport, number> = { bmx: 4.1, skate: 3.9, snow: 3.7, ski: 3.5 }, TOP: Record<Sport, number> = { bmx: 17, skate: 14, snow: 21, ski: 23 }, STEER: Record<Sport, number> = { bmx: 1.9, skate: 2, snow: 1.75, ski: 1.65 };
/** the best speed off a half-pipe wall */ const LIFT: Record<Sport, number> = { bmx: 7.6, skate: 6.9, snow: 8.8, ski: 9.2 };
interface Turning { ax: Axis; dir: number; want: number }

export class Ride {
  mode: Mode = 'ground'; sport: Sport; t = 0; s: number; u = 0; y: number; /** along, across and up */ vs = 0; vu = 0; vy = 0; v = 0; /** which way it is going, from the direction of the path */ psi = 0;
  /** pose of the whole thing on top of the way it is going */ pitch = 0; roll = 0; spin = 0; flip = 0; lean = 0; wSpin = 0; wFlip = 0; /** riding backwards */ rev = false; revA = 0; steer = 0; crouch = 0; preT = 0; squash = 0; wheel = 0;
  /** turns so far on each part, and what is still going */ ax: Record<Axis, number> = { bars: 0, whip: 0, roll: 0, yaw: 0, pitch: 0 }; done: Record<Axis, number> = { bars: 0, whip: 0, roll: 0, yaw: 0, pitch: 0 }; turning: Turning[] = []; settle: Partial<Record<Axis, number>> = {}; pose: Pose | null = null; poseT = 0; poseW = 0; lastPose: Pose | null = null; held: { name: string; pts: number }[] = []; fumbled = 0;
  air = 0; airMax = 0; y0 = 0; popAt = -9; popP = 0; private leaned = false; private jump: Jump | null = null; inPipe: Pipe | null = null; private pipeSide = 0; private catches = 0; private from = 0;
  rail: Rail | null = null; bal = 0; balV = 0; balT = 0; private balRef = 0; private railLen = 0; private railName = ''; private across = false; private offRail = 0; private yaw0 = 0;
  man: 0 | 1 | -1 = 0; private manLen = 0; private manWait = 0; manRef = 0;
  score = 0; combo: { name: string; pts: number }[] = []; comboT = 0; private seen: Record<string, number> = {}; bails = 0; bestCombo = 0; tally: Record<string, number> = {}; grindM = 0; airT = 0; longestAir = 0; gapsHit: string[] = []; perfects = 0; flips = 0; spun = 0; manualM = 0; tricks = 0; top = 0;
  bail = { t: 0, x: 0, y: 0, z: 0, wx: 0, wy: 0, wz: 0 }; private lastSafe = 0; private rnd: number; private gone = new Set<string>(); hangT = 0;
  constructor(public c: Course, public k: Skills, public say: (e: Said) => void = () => {}, seed = 1) { this.sport = c.sport; this.s = c.start; this.y = c.y(this.s, 0); this.rnd = seed; }
  private rand() { this.rnd = (this.rnd * 16807 + 11) % 2147483647; return this.rnd / 2147483647; }
  private get snow() { return this.sport === 'snow' || this.sport === 'ski'; }
  get mult() { return Math.min(5, 1 + 0.25 * Math.max(0, this.combo.length - 1)); } get pending() { return this.combo.reduce((a, b) => a + b.pts, 0); } get total() { return Math.round(this.score); }
  /** anything not back in place yet */
  get loose() { return this.turning.length > 0 || !!this.pose || this.fumbled > 0; }

  step(i: Input, dt = DT) {
    this.t += dt; for (const f of i.flicks) this.flick(f, i); i.flicks.length = 0; this.catching(i); this.tickParts(dt); this.squash = to(this.squash, 0, ease(dt, 9)); this.revA = to(this.revA, this.rev ? PI : 0, ease(dt, 10));
    if (this.mode === 'ground') this.ground(i, dt); else if (this.mode === 'air') this.fly(i, dt); else if (this.mode === 'grind') this.grind(i, dt); else if (this.mode === 'bail') this.tumble(dt); else if (this.mode === 'done') this.ground({ ...idle() }, dt); else this.hang(i, dt);
    if (this.mode === 'ground' && this.combo.length && !this.man) { if ((this.comboT -= dt) <= 0) this.bank(); } this.top = Math.max(this.top, this.v); this.wheel += this.v * dt;
    if (this.mode !== 'done' && this.mode !== 'hang' && this.s >= this.c.finish && this.mode !== 'bail' && this.mode !== 'air') { if (this.mode === 'grind') this.leaveRail(false); this.endMan(false); this.bank(); this.mode = 'done'; this.say({ k: 'finish' }); }
  }

  // ------------------------------------------------------------------ on the ground
  private slopeAt(s: number, u: number, e = 0.12): [number, number] { const c = this.c, h = c.y(s, u); let r = c.y(s, u + e) - h, l = h - c.y(s, u - e); /* the edge of a ramp is not a slope */ if (Math.abs(r) > 0.24 && Math.abs(l) < 0.24) r = l; else if (Math.abs(l) > 0.24 && Math.abs(r) < 0.24) l = r; return [(c.y(s + e, u) - h) / e, (r + l) / (2 * e)]; }
  private ground(i: Input, dt: number) {
    const c = this.c, held = +i.f.on + +i.b.on, done = this.mode === 'done', k = this.k; let [hs, hu] = this.slopeAt(this.s, this.u); if (hs > 3 || hs < -3) hs = clamp(this.pitchSlope, -1, 1); this.pitchSlope = hs; hu = clamp(hu, -4, 4);
    const cp = Math.cos(this.psi), sp = Math.sin(this.psi), hv = cp / Math.sqrt(1 + hs * hs), hw = sp / Math.sqrt(1 + hu * hu), rise = hs * hv + hu * hw; // how fast the ground climbs along the way we are going
    // speed: gravity, feet, drag
    const pipe = c.pipeAt(this.s), cruise = VREF[this.sport] * (1 + 0.018 * (k.speed - 3)), top = TOP[this.sport] * (1 + 0.02 * k.speed); let a = -G * rise * (pipe ? 1 : 0.75); if (!done) { if (held && !this.man && this.v < cruise) a += (held === 2 ? 6.5 : 3.5) * clamp(1.25 - this.v / cruise, 0.12, 1); if (held && this.v < 3) a += 5; if (!held) a -= 0.7; } else a -= 2.5 + this.v * 0.9; if (pipe && held) a += this.v < cruise * 0.95 ? 1.7 : 0.35; a -= Math.max(0, this.v - cruise) * 0.28; /* both hands down on a jump pump you up it, however slowly you came in */ const ramp = c.featAt(this.s, this.u); if (ramp?.jump && held === 2 && !done) this.v = Math.max(this.v, Math.min(this.v + 14 * dt, Math.sqrt(1.6 * G * Math.max(0, ramp.top - ramp.h(this.s - ramp.s0))) + VREF[this.sport] * 0.5)); const wide = this.snow ? Math.abs(this.steer) * 1.2 : Math.abs(this.steer) * 0.5; a -= wide; if (this.v < 2.2 && rise > 0.1 && !done) a = Math.max(a, 3); this.v = clamp(this.v + a * dt, done ? 0 : 0.5, top); if (done && this.v < 0.25) { this.v = 0; return; }
    // turning: the front finger points it, and it settles back along the path by itself
    const want = !done ? clamp((i.f.on ? i.f.x : 0) * 1 + (i.b.on ? i.b.x : 0) * (i.f.on ? 0.25 : 0.8), -1, 1) : 0; this.steer = to(this.steer, want, ease(dt, 11)); const rate = STEER[this.sport] * Math.min(1, this.v / 3) * (1 - 0.35 * clamp(this.v / top, 0, 1));
    const f = c.featAt(this.s, this.u), climb = f && f.k === 'kick' ? 1 : 0; let dpsi = this.steer * rate * (climb ? 0.35 : 1); if (!pipe) dpsi += -Math.sin(this.psi) * (Math.abs(want) < 0.1 ? 2.6 : 0.5) + (climb ? -this.psi * 5 : 0); else { dpsi += Math.abs(hu) > 0.35 ? 0 : -Math.sin(this.psi) * 0.12; } this.psi += dpsi * dt - (pipe ? 0 : c.bend(this.s) * this.v * hv * dt * 0.18); this.psi = clamp(this.psi, pipe ? -1.45 : -0.95, pipe ? 1.45 : 0.95);
    // hands off the steering: drift into line with the next thing to ride
    if (!pipe && !done && !climb && Math.abs(want) < 0.1) { const a = this.ahead(); if (a !== null) this.psi += (clamp(a, -0.22, 0.22) - this.psi) * ease(dt, 2.4); }
    // edges of the course
    const lim = c.half - 0.35, turn = 1 / (1 - c.bend(this.s) * this.u); let s = this.s + this.v * hv * turn * dt, u = this.u + this.v * hw * dt; if (Math.abs(u) > lim && !pipe) { u = clamp(u, -lim, lim); if (Math.sign(this.psi) === Math.sign(u)) { if (Math.abs(this.psi) > 0.3) this.say({ k: 'bump', v: Math.abs(this.psi) * this.v }); this.psi *= -0.25; this.v *= 1 - 0.2 * Math.abs(this.psi); } }
    // side of a ramp: slide along it, not into it
    if (c.y(s, u) - c.y(s, this.u) > 0.3 + Math.abs(u - this.u) * 4 && !pipe) { u = this.u; this.psi *= 0.4; }
    const vy = rise * this.v, ny = c.y(s, u), up = ny - this.y, step = Math.max(0.02, s - this.s);
    this.crouch = to(this.crouch, i.f.on && i.b.on && i.f.y < -0.25 && i.b.y < -0.25 ? 1 : 0, ease(dt, 10));
    // a wall in the way
    if (up > 0.26 + step * 2.6 && !pipe) { const w = c.featAt(s, u), over = w ? w.w / 2 - Math.abs(u - w.u) : 9; if (w && over < 0.85 && Math.abs(w.u) + w.w / 2 < lim) { /* only clipped the corner: pushed out past the side */ this.u = w.u + Math.sign(u - w.u || 1) * (w.w / 2 + 0.06); this.psi *= 0.5; this.v *= 0.96; this.say({ k: 'bump', v: 2 }); return; } if (this.v > 4) { this.crash('Hit it head on'); return; } this.psi = 0; this.y = ny; this.s = s; return; }
    // did we go off the top of something?
    const f2 = c.featAt(s, u), off = f && f.k === 'kick' && this.s > f.s1 - 0.4 && (f2 !== f), lip = pipe && Math.abs(hu) > 1.2 && sp * Math.sign(this.u) > 0 && Math.abs(u) - pipe.flat >= c.lipX(pipe) - 0.02;
    if (off) { this.s = s; this.u = u; this.takeoff(f!, vy); return; } if (lip) { this.vert(pipe!, vy); return; } if (pipe && Math.abs(u) > pipe.flat + c.lipX(pipe) + 0.05) { /* over the edge without the speed to fly: turned back in */ this.u = Math.sign(u) * (pipe.flat + c.lipX(pipe) - 0.1); this.s = s; this.y = c.y(this.s, this.u); if (Math.sign(this.psi) === Math.sign(u)) this.psi *= -0.6; return; }
    const by = this.y + vy * dt - 0.5 * G * dt * dt; if (ny < by - 0.012) { const q = 0.16, ahead = c.y(s + this.v * hv * q, u + this.v * hw * q), fall = by + (vy - G * dt) * q - 0.5 * G * q * q; if (fall - ahead > 0.1) { this.s = s; this.u = u; this.y = by; this.leave(vy); return; } }
    this.s = s; this.u = u; this.y = ny; this.vy = vy; this.vs = this.v * hv; this.vu = this.v * hw;
    this.pitch = to(this.pitch, Math.atan(rise), ease(dt, 22)); this.roll = to(this.roll, Math.atan(hu * cp - hs * sp), ease(dt, 16)); this.lean = to(this.lean, this.steer * 0.42 * Math.min(1, this.v / 7), ease(dt, 9)); this.spin = to(this.spin, 0, ease(dt, 12)); this.flip = to(this.flip, 0, ease(dt, 12));
    // a stored hop goes off if the lip never came
    if (this.popP && this.t - this.popAt > 0.02 && !this.lipNear()) this.hop(this.popP); if (!done) this.manual(i, dt); if (this.offRail > 0) this.offRail -= dt;
    for (const st of c.stairs) if (this.s > st.s0 && this.s < st.s1 && Math.abs(this.u - st.u) < st.w / 2) { this.v = Math.max(4, this.v - 5 * dt); if (this.rand() < dt * 18) this.say({ k: 'bump', v: 1.2 }); }
  }
  private pitchSlope = 0;
  /** the way to the nearest ramp or rail just ahead, if there is one close to our line */
  private ahead(): number | null { const c = this.c; let best = 99, o: number | null = null; const see = (s: number, u: number, slack: number) => { const d = s - this.s, e = Math.abs(u - this.u); if (d > 1 && d < 5 + this.v * 1.3 && e < 5 && e > slack && d + e * 6 < best) { best = d + e * 6; o = Math.atan2(u - this.u, d); } else if (d > 1 && d < 5 + this.v * 1.3 && e <= slack && d + e * 6 < best) { best = d + e * 6; o = null; } }; for (const f of c.feats) if (f.k === 'kick' && f.s0 > this.s) see(f.s0, f.u, Math.max(0.3, f.w / 2 - 0.9)); for (const r of c.rails) if (r.s0 > this.s) see(r.s0, r.pts[0][1], 0.12); return o; }
  /** is there a take-off lip just ahead? then hold the hop until we reach it */
  private lipNear() { const s = this.s; let f = this.c.featAt(s + 0.1, this.u); if (f?.k !== 'kick') f = this.c.featAt(s - 0.05, this.u); if (!f || f.k !== 'kick') { const p = this.c.pipeAt(s); return !!p && Math.abs(this.u) > p.flat + 0.5 && Math.sign(this.psi) === Math.sign(this.u) && this.t - this.popAt < 0.5; } return (f.s1 - s) / Math.max(3, this.vs) < 0.42; }
  private hop(p: number) { this.popP = 0; const v = HOP[this.sport] * (0.78 + 0.032 * this.k.pop + p * 0.16 + this.crouch * 0.18); this.say({ k: 'pop', v, perfect: false }); this.leave(Math.max(0, this.vy) * 0.6 + v); this.squash = -0.5; }
  private popped() { const d = this.t - this.popAt; if (!this.popP || d > 0.5) { this.popP = 0; return this.crouch * 0.35; } this.popP = 0; const perfect = d < 0.17; if (perfect) this.perfects++; this.say({ k: 'pop', v: 5, perfect }); return perfect ? 1 : 0.55; }
  private takeoff(f: Feat, vy: number) {
    const J = f.jump, p = this.popped(), pow = p * (0.2 + 0.013 * this.k.pop) + 0.012 * this.k.pop; if (!J || this.v < VREF[this.sport] * 0.42) { this.leave(vy * (1 + pow)); return; }
    // flown so that it comes down on the landing: the faster and the better the pop, the higher and the further along it
    const r = clamp(this.v / Math.hypot(J.vx, J.vy), 0.75, 1.3), up = J.vy * (0.94 + 0.06 * r) * (1 + pow), far = J.d * clamp(0.95 + 0.07 * r, 0.97, 1.05) + p * 0.5, sl = f.s1 + far, drop = this.y - this.c.y(sl, J.u), T = (up + Math.sqrt(Math.max(0.1, up * up + 2 * G * drop))) / G;
    this.leave(up); this.vs = far / T; this.jump = J; const side = clamp(this.u, J.u - J.room, J.u + J.room); this.vu = clamp(this.vs * Math.tan(clamp(this.psi, -0.2, 0.2)), -1.4, 1.4); const end = this.u + this.vu * T; if (Math.abs(end - J.u) > J.room) this.vu = (side - this.u + (clamp(end, J.u - J.room, J.u + J.room) - side) * 0.7) / T;
  }
  /** off the top of a half-pipe wall: straight up it, and back down inside */
  private vert(p: Pipe, vy: number) {
    const pow = this.popped(), side = Math.sign(this.u), top = LIFT[this.sport] + 0.13 * this.k.pop, raw = Math.max(vy, 2), up = Math.min(raw, top * 0.86 + Math.max(0, raw - top * 0.86) * 0.12) * (1 + pow * (0.12 + 0.008 * this.k.pop)); if (up < 2.6) { /* not enough to clear it: roll back down */ this.psi = -this.psi * 0.8; this.v = Math.max(this.v, 3); this.u -= side * 0.15; this.y = this.c.y(this.s, this.u); return; }
    const vs = this.vs; this.leave(up); this.inPipe = p; this.pipeSide = side; const T = (2 * up) / G; this.vs = clamp(Math.max(vs, 1.5), 0.5, Math.max(0.5, (p.s1 - p.ease * 0.6 - this.s) / T)); this.vu = -(0.34 * side) / T; this.y += 0.02;
  }
  private leave(vy: number) { if (this.man) this.endMan(false); this.vy = vy; this.vs = this.v * Math.cos(this.psi) * Math.cos(this.pitch); this.vu = this.v * Math.sin(this.psi) * Math.cos(this.pitch); this.mode = 'air'; this.air = 0; this.y0 = this.airMax = this.y; this.jump = null; this.inPipe = null; this.leaned = false; this.held.length = 0; this.catches = 0; this.from = this.s; this.spin = this.flip = 0; this.wSpin = this.wFlip = 0; this.yaw0 = this.spin; for (const a of Object.keys(this.done) as Axis[]) this.done[a] = 0; this.say({ k: 'launch', v: vy }); }

  // ------------------------------------------------------------------ in the air
  /** seconds until we touch down, and where */
  touch(max = 3.2): { t: number; s: number; u: number } { let s = this.s, u = this.u, y = this.y, vy = this.vy; const d = 0.04; for (let t = 0; t < max; t += d) { s += this.vs * d; u += this.vu * d; vy -= G * d; y += vy * d; if (vy < 0 && y <= this.c.y(s, u)) return { t, s, u }; } return { t: max, s, u }; }
  private left = 9;
  private turnIt(i: Input, dt: number, auto: number) {
    const F = i.f, B = i.b, dz = (v: number) => (Math.abs(v) < 0.12 ? 0 : (v - Math.sign(v) * 0.12) / 0.88), n = +F.on + +B.on, tw = n === 2 ? dz((F.x - B.x) / (F.x * B.x < 0 ? 1.4 : 1)) : F.on ? dz(F.x) * 0.8 : B.on ? -dz(B.x) * 0.8 : 0, ty = n === 2 ? -dz((F.y + B.y) / 2) : F.on ? -dz(F.y) * 0.7 : B.on ? -dz(B.y) * 0.7 : 0, side = n === 2 && F.x * B.x > 0 ? dz(Math.sign(F.x) * Math.min(Math.abs(F.x), Math.abs(B.x))) : 0;
    const mS = (6.4 + 0.42 * this.k.spin) * (this.snow ? 1.05 : 1), mF = 5.2 + 0.3 * this.k.spin, ws = clamp(tw, -1, 1) * mS, wf = clamp(ty, -1, 1) * mF; this.wSpin = to(this.wSpin, ws, ease(dt, ws ? 9 : 3 + auto * 9)); this.wFlip = to(this.wFlip, wf, ease(dt, wf ? 9 : 3 + auto * 9));
    this.spin += this.wSpin * dt; this.flip += this.wFlip * dt; this.lean = to(this.lean, clamp(side, -1, 1) * 1.05, ease(dt, side ? 7 : 6)); if (Math.abs(this.lean) > 0.55) this.leaned = true;
    if (auto > 0) { const k = auto * (2.2 + this.k.nerve * 0.32); if (!ws) { const q = this.rails && this.sport !== 'bmx' ? PI / 2 : PI, e = this.spin - Math.round(this.spin / q) * q; /* a board can come down across a rail */ if (Math.abs(e) < 1 + 0.03 * this.k.nerve) this.spin -= e * ease(dt, k); } if (!wf) { const e = this.flip - Math.round(this.flip / (2 * PI)) * 2 * PI; if (Math.abs(e) < 1.25 + 0.04 * this.k.nerve) this.flip -= e * ease(dt, k); } }
  }
  private fly(i: Input, dt: number) {
    const c = this.c; this.air += dt; this.airT += dt; const s0 = this.s, u0 = this.u; this.vy -= G * dt; this.s += this.vs * dt; this.u += this.vu * dt; this.y += this.vy * dt; this.airMax = Math.max(this.airMax, this.y); if (!this.inPipe) { const lim = c.half - 0.35; if (Math.abs(this.u) > lim) { this.u = clamp(this.u, -lim, lim); this.vu = 0; } }
    if (this.popP && this.air < 0.1) { const p = this.popped(); this.vy += p * 0.9; } else if (this.air > 0.1) this.popP = 0; // a touch late still counts
    this.left = this.touch(1.2).t; const near = clamp(1 - this.left / 0.55, 0, 1); this.turnIt(i, dt, 0.35 + near);
    // the nose follows the flight, then the ground it is about to meet
    if (this.inPipe) { this.psi = Math.atan2(0, 1); } else { const land = this.touch(1), [hs] = this.slopeAt(land.s, land.u), fly = Math.atan2(this.vy, Math.hypot(this.vs, this.vu)); const want = to(fly * 0.55, Math.atan(clamp(hs, -1.2, 1.2)), near); this.pitch = to(this.pitch, want, ease(dt, 3 + near * 8)); this.roll = to(this.roll, 0, ease(dt, 5)); if (i.f.on && !this.jump) this.vu = clamp(this.vu + i.f.x * 2 * dt, -4, 4); }
    if (!this.jump && !this.inPipe) for (const f of c.feats) { /* hopped a little early, or dropped in from above: a jump still carries you to its landing */ if (!f.jump || s0 >= f.s1 || this.s < f.s1 || Math.abs(this.u - f.u) > f.w / 2 + 0.3) continue; const J = f.jump, lip = c.base(f.s1) + f.top, over = this.y - lip; if (over < -0.2 || over > 3.5 || this.vs < 3) continue; this.vy = Math.max(this.vy, J.vy * (over < 0.6 ? 0.9 : 0.45)); const sl = f.s1 + J.d * 1.02, T = (this.vy + Math.sqrt(Math.max(0.1, this.vy * this.vy + 2 * G * (this.y - c.y(sl, J.u))))) / G; this.vs = clamp((sl - this.s) / T, this.vs * 0.6, Math.max(this.vs * 1.4, VREF[this.sport])); this.vu = clamp(this.vu, -0.6, 0.6); this.jump = J; }
    this.homing(dt); if (this.vy < 3.4 && this.catchRail()) return; if (!this.inPipe && c.y(this.s, this.u) - Math.max(this.y, c.y(this.s, u0)) > 0.25) { /* brushing past the side of something */ this.u = u0; this.vu *= -0.2; } const g = c.y(this.s, this.u), was = c.y(s0, u0); if (this.y > g) return;
    if (this.inPipe) { this.y = g; this.land(); return; } const wall = g - was > 0.35 + (this.s - s0) * 2.6; if (wall && g - this.y > 0.35) { const w = c.featAt(this.s, this.u), over = w ? w.w / 2 - Math.abs(this.u - w.u) : 9; if (w && over < 0.7 && Math.abs(w.u) + w.w / 2 < c.half - 0.35) { this.u = w.u + Math.sign(this.u - w.u || 1) * (w.w / 2 + 0.06); this.vu = 0; this.say({ k: 'bump', v: 2 }); return; } this.s = s0; this.u = u0; if (Math.hypot(this.vs, this.vu) > 3.5) this.crash('Came up short'); else { this.y = was; this.land(); } return; } this.y = g; this.land();
  }
  /** drift gently on to a rail that is just ahead */
  private rails = false;
  private homing(dt: number) { this.rails = false; if (this.inPipe || this.offRail > 0) return; for (const r of this.c.rails) { if (r.s1 < this.s + 0.5 || r.s0 > this.s + this.vs * 1.1) continue; const [ru, ry] = this.c.railAt(r, Math.max(this.s, r.s0)), du = ru - this.u; if (Math.abs(du) > 1.15 || this.y < ry - 0.5) continue; this.rails = true; const T = Math.max(0.12, Math.min(0.5, (r.s0 - this.s) / Math.max(2, this.vs) + 0.1)); this.vu = to(this.vu, clamp(du / T, -4, 4), ease(dt, 7 + this.k.balance * 0.5)); return; } }
  private catchRail(): boolean {
    if (this.offRail > 0) { this.offRail -= DT; return false; } if (this.inPipe) return false;
    for (const r of this.c.rails) { if (this.s < r.s0 - 0.15 || this.s > r.s1 - 0.4) continue; const [ru, ry] = this.c.railAt(r, this.s), dy = this.y - ry; if (Math.abs(ru - this.u) > 0.42 + this.k.balance * 0.02 || dy > (this.vy > 1 ? 0.3 : 0.14) || dy < (this.vy > 1 ? -0.02 : -0.3)) continue; if (this.vy > 1 && (this.turning.length || this.s < r.s0)) continue; if (this.loose && !this.tidy()) return false; const e = this.flip - Math.round(this.flip / (2 * PI)) * 2 * PI; if (Math.abs(e) > 0.9) return false; this.onRail(r); return true; } return false;
  }
  private tidy() { for (const t of this.turning) { const f = this.ax[t.ax] / STEP[t.ax], e = Math.abs(f - Math.round(f)); if (e > 0.14) return false; } return !this.pose; }
  /** what was done in the air, as named parts */
  private airParts(): { name: string; pts: number }[] { const half = Math.round(this.spin / PI) + (this.inPipe ? (Math.sign(this.spin) || 1) : 0), flip = Math.round(this.flip / (2 * PI)), o: { name: string; pts: number }[] = [], a = airName(this.sport, this.inPipe && Math.abs(half) === 1 ? 0 : half, flip, this.leaned); if (a) o.push(a); o.push(...parts(this.sport, this.done), ...this.held); const P = PAIRS[this.sport]; if (P) for (const [need, name, pts] of P) if (need.every(n => o.some(q => q.name === n)) && o.length === need.length) { const sum = o.reduce((x, q) => x + q.pts, 0); return [{ name, pts: sum + pts }]; } return o; }
  private scoreAir(q: Quality) {
    const ps = this.airParts(); if (this.air > 0.35) for (const g of this.c.gaps) if (this.from <= g.s0 + 0.6 && this.s >= g.s1 - 0.4) { this.gapsHit.push(g.name); this.say({ k: 'gap', name: g.name, pts: g.pts }); this.add(g.name, g.pts, q, true); } const half = Math.abs(Math.round(this.spin / PI)); this.spun += half * 180; this.flips += Math.abs(Math.round(this.flip / (2 * PI))); if (!ps.length) return; if (this.leaned && !half && !this.flip) ps.push({ name: this.sport === 'bmx' ? 'Tabletop' : 'Tweak', pts: 150 });
    const sum = ps.reduce((a, b) => a + b.pts, 0) * (1 + 0.18 * (ps.length - 1)) * (q === 'perfect' ? 1.25 : q === 'sketchy' ? 0.55 : 1) * (1 + 0.08 * this.catches); this.add((this.rev && this.snow ? 'Switch ' : '') + ps.map((p, i) => (i ? p.name.toLowerCase() : p.name)).join(' '), sum, q); for (const p of ps) this.tally[p.name] = (this.tally[p.name] ?? 0) + 1;
  }
  private land() {
    if (this.pose) this.letGo(true); const eS = Math.abs(this.spin - Math.round(this.spin / PI) * PI), eF = Math.abs(this.flip - Math.round(this.flip / (2 * PI)) * 2 * PI), n = this.k.nerve, e = Math.max(eS / (0.72 + 0.03 * n), eF / (0.85 + 0.035 * n), Math.abs(this.lean) / 1.3), v = -this.vy, small = this.air < 0.22; let q: Quality = e < 0.11 ? 'perfect' : e < 0.62 ? 'clean' : e < 1 ? 'sketchy' : 'bail', why = eF > eS ? 'Not all the way round' : 'Landed sideways';
    if (this.turning.length) { if (this.tidy()) { this.catching(null); q = q === 'bail' ? q : 'sketchy'; } else { q = 'bail'; why = 'Nobody caught it'; } } else if (this.fumbled > 0.12 || this.dropped) { q = 'bail'; why = this.dropped ? 'Still holding the grab' : 'Fumbled the catch'; } if (small && q !== 'bail') q = 'clean'; if (this.air < 0.5 && !this.turning.length && Math.abs(this.flip) < 0.5 && Math.abs(this.spin) < 0.6 && q === 'bail') q = 'sketchy'; if (small && this.combo.length === 0 && q === 'perfect') q = 'clean'; this.dropped = false;
    if (q === 'bail') { this.crash(why); return; }
    this.longestAir = Math.max(this.longestAir, this.air); this.say({ k: 'land', v, q, air: this.air, big: this.air > 1.1 }); if (q === 'perfect' && this.air > 0.6) this.perfects++; this.scoreAir(q); const odd = Math.abs(Math.round(this.spin / PI)) % 2 === 1; /* half way round: a bike swings back by itself, everything else rides on backwards */ if (odd) { if (this.sport === 'bmx') this.revA = PI; else { this.rev = !this.rev; this.revA = this.rev ? PI : 0; } } this.spin -= Math.round(this.spin / PI) * PI; this.flip -= Math.round(this.flip / (2 * PI)) * 2 * PI; this.mode = 'ground'; this.squash = clamp(v * 0.13, 0, 1); this.comboT = 2.1; this.clean();
    if (this.inPipe) { const side = this.pipeSide, dn = -this.vy; this.v = Math.max(5, Math.hypot(this.vs, dn) * (q === 'sketchy' ? 0.8 : 0.97)); this.psi = -side * Math.atan2(dn, Math.max(0.5, this.vs)); this.psi = clamp(this.psi, -1.4, 1.4); this.u = side * Math.min(Math.abs(this.u), this.inPipe.flat + this.c.lipX(this.inPipe) - 0.12); this.y = this.c.y(this.s, this.u); this.inPipe = null; return; }
    const [hs] = this.slopeAt(this.s, this.u), h = Math.hypot(this.vs, this.vu), m = clamp(hs, -1, 1), keep = (h + Math.max(0, -m) * v * 0.6) / Math.sqrt(1 + m * m * 0.4); this.v = Math.max(3, keep * (q === 'sketchy' ? 0.72 : q === 'perfect' ? 1.03 : 0.97)); this.psi = clamp(Math.atan2(this.vu, Math.max(1, this.vs)), -0.8, 0.8); this.jump = null;
  }
  private dropped = false;
  private clean() { for (const a of Object.keys(this.ax) as Axis[]) { this.ax[a] = 0; this.done[a] = 0; } this.turning.length = 0; this.settle = {}; this.fumbled = 0; this.held.length = 0; }

  // ------------------------------------------------------------------ flick and catch
  private flick(f: Flick, i: Input) {
    if (this.mode === 'bail' || this.mode === 'done') return; const up = f.dir === 'u' || f.dir === 'd';
    if (this.mode === 'ground') { if (up) { this.popAt = this.t; this.popP = clamp(f.p, 0.3, 1); this.crouch = Math.max(this.crouch, this.preT); if (!this.lipNear()) this.hop(this.popP); } else if (f.who === 'b' && this.sport !== 'bmx' && this.v > 3 && !this.man && !this.c.pipeAt(this.s)) { this.rev = !this.rev; this.v *= 0.96; this.say({ k: 'revert' }); this.add('Revert', 60, 'clean'); this.comboT = 1.6; } return; }
    if (this.mode === 'grind') { if (f.dir === 'u') { this.leaveRail(false); this.vy = HOP[this.sport] * 0.72 + 0.03 * this.k.pop; } return; }
    if (this.air < 0.12 && up && this.t - this.popAt < 0.3 && this.mode === 'air') return; /* the other finger of a two-finger hop */ const T = BOOK[this.sport][f.who + f.dir]; if (this.fumbled > 0) return;
    if (T.k === 'pose') { if (this.pose) this.letGo(false); this.pose = this.lastPose = T; this.poseT = 0; this.say({ k: 'grab', name: T.name }); this.by = f.who; return; } if (this.pose && this.sport !== 'bmx') return;
    for (const [ax, n] of T.ax) { const now = this.turning.find(q => q.ax === ax); if (now) { now.dir = Math.sign(n); now.want += Math.abs(n); } else { this.turning.push({ ax, dir: Math.sign(n), want: Math.abs(n) }); delete this.settle[ax]; } } this.by = f.who; this.armed = i[f.who].on ? 1 : 0; this.say({ k: 'spin', name: T.name });
  }
  private by: 'f' | 'b' = 'f'; private armed = 0; private was = { f: false, b: false };
  /** a finger going down catches what is spinning */
  private catching(i: Input | null) {
    if (!i) { for (const t of this.turning) { const n = Math.round(this.ax[t.ax] / STEP[t.ax]); this.done[t.ax] += n; this.ax[t.ax] = 0; } this.turning.length = 0; return; } const fd = i.f.on && !this.was.f, bd = i.b.on && !this.was.b; this.was.f = i.f.on; this.was.b = i.b.on; if (!fd && !bd) return; if (this.mode !== 'air' && this.mode !== 'hang') return;
    if (this.pose && ((this.by === 'f' ? fd : bd) || (fd && bd))) { this.letGo(false); return; } if (!this.turning.length) return; const bike = this.sport === 'bmx', mine = this.turning.filter(t => !bike || (t.ax === 'bars' ? fd : bd)); if (!mine.length) return; let worst = 0, fum = false, any = false;
    for (const t of mine) { const f = Math.abs(this.ax[t.ax] / STEP[t.ax]), n = Math.floor(f), r = f - n, slack = 0.3 + 0.016 * this.k.catch; let to_ = -1; if (r > 1 - slack) to_ = n + 1; else if (n >= 1 && r < slack * 0.8) to_ = n; else if (n === 0 && r < 0.22) to_ = 0; if (to_ < 0) { fum = true; this.settle[t.ax] = Math.round(this.ax[t.ax] / STEP[t.ax]) * STEP[t.ax]; continue; } worst = Math.max(worst, to_ ? Math.abs(f - to_) : 0); if (to_) any = true; const sg = Math.sign(this.ax[t.ax]) || 1; this.done[t.ax] += to_ * sg; this.settle[t.ax] = to_ * STEP[t.ax] * sg; }
    this.turning = this.turning.filter(t => !mine.includes(t)); if (fum) { this.fumbled = 0.34; this.say({ k: 'fumble' }); } else if (any) { const ok = worst < 0.13 ? 1 : 0; this.catches += ok; this.say({ k: 'catch', ok }); }
  }
  private letGo(bad: boolean) { const p = this.pose; if (!p) return; this.pose = null; if (bad) { this.dropped = this.poseT > 0.12; return; } if (this.poseT > 0.16) this.held.push({ name: p.name, pts: p.pts * (0.7 + Math.min(1.5, this.poseT) * 0.9) }); this.say({ k: 'letgo' }); }
  private tickParts(dt: number) {
    if (this.fumbled > 0) this.fumbled -= dt; const sp = 0.9 + 0.022 * this.k.spin; for (const t of this.turning) this.ax[t.ax] += t.dir * RATE[t.ax] * STEP[t.ax] * sp * (1 + 0.12 * (t.want - 1)) * dt * (this.mode === 'hang' ? 0.72 : 1);
    for (const a of Object.keys(this.settle) as Axis[]) { const w = this.settle[a]!; this.ax[a] = to(this.ax[a], w, ease(dt, 26)); if (Math.abs(this.ax[a] - w) < 0.004) { this.ax[a] = 0; delete this.settle[a]; } } if (this.pose) this.poseT += dt; this.poseW = to(this.poseW, this.pose ? 1 : 0, ease(dt, this.pose ? 11 : 15));
  }

  // ------------------------------------------------------------------ rails and balance
  private onRail(r: Rail) {
    this.catching(null); const q = Math.round(this.spin / PI); this.scoreAir('clean'); const quarter = Math.round(this.spin / (PI / 2)); this.across = this.sport !== 'bmx' && Math.abs(quarter) % 2 === 1; if (!this.across && Math.abs(q) % 2) { if (this.sport !== 'bmx') { this.rev = !this.rev; this.revA = this.rev ? PI : 0; } } this.spin = this.across ? Math.sign(this.spin) * (PI / 2) : 0; const v = Math.hypot(this.vs, this.vu); this.v = Math.max(4.5, v * 0.98); this.rail = r; this.mode = 'grind'; this.clean(); this.flip = 0; this.wSpin = this.wFlip = 0; this.bal = (this.rand() - 0.5) * 0.16; this.balV = (this.bal > 0 ? 1 : -1) * 0.12; this.balT = 0; this.balRef = NaN; this.railLen = 0; this.railName = ''; this.squash = 0.4; this.psi = 0; this.pose = null;
  }
  private grind(i: Input, dt: number) {
    const r = this.rail!, c = this.c; let [ru, ry, m] = c.railAt(r, this.s); this.v = clamp(this.v - G * m * 0.6 * dt - 0.35 * dt, 3.5, 24); const ds = (this.v / Math.sqrt(1 + m * m)) * dt; this.s += ds; this.railLen += ds; this.grindM += ds; [ru, ry, m] = c.railAt(r, this.s); this.u = to(this.u, ru, ease(dt, 25)); this.y = ry; this.vs = this.v / Math.sqrt(1 + m * m); this.vy = this.vs * m; this.vu = 0; this.balT += dt;
    const name = grindName(this.sport, this.across, i.f.on, i.b.on); if (this.railName === '' && this.balT > 0.14) { this.railName = name; this.say({ k: 'grind', name, rail: r }); }
    // balance: it tips more the longer you stay, and sliding a finger pushes it back
    const x = i.f.on && i.b.on ? (i.f.x + i.b.x) / 2 : i.f.on ? i.f.x : i.b.on ? i.b.x : NaN; if (Number.isNaN(x)) this.balRef = NaN; else if (Number.isNaN(this.balRef)) this.balRef = x; const push = Number.isNaN(x) ? 0 : clamp(x - this.balRef, -1, 1), hard = (r.kind === 'box' || r.kind === 'bench' ? 0.6 : 1) * (1.15 - 0.055 * this.k.balance) * (i.f.on !== i.b.on ? 1.2 : 1); this.balV += (this.bal * 3.4 * hard * (1 + this.balT * 0.22) + (this.rand() - 0.5) * 3.2 * hard + push * 9) * dt; this.balV *= 1 - 1.6 * dt; this.bal += this.balV * dt;
    this.pitch = to(this.pitch, Math.atan(m) + (i.b.on && !i.f.on ? 0.3 : i.f.on && !i.b.on ? -0.28 : 0), ease(dt, 14)); this.roll = to(this.roll, 0, ease(dt, 12)); this.lean = this.bal * 0.55; this.spin = to(this.spin, this.across ? Math.sign(this.spin || 1) * (PI / 2) : 0, ease(dt, 12));
    if (Math.abs(this.bal) > 1) { this.leaveRail(true); return; } if (this.s >= r.s1 - 0.02) this.leaveRail(false);
  }
  private leaveRail(slip: boolean) {
    const r = this.rail; if (!r) return; const n = this.railName || grindName(this.sport, this.across, true, true), len = this.railLen, side = Math.sign(this.bal) || 1, sp = this.spin; this.rail = null; this.say({ k: 'offrail', slip }); if (len > 0.5 && !slip) this.add(n, 110 + len * 42 * (n === '50-50' || n === 'Double peg' ? 1 : 1.35), 'clean'); this.tally[n] = (this.tally[n] ?? 0) + 1; const vy = this.vy; this.leave(slip ? 0.6 : Math.max(0.9, vy + 1)); this.spin = this.across && !slip ? sp : 0; this.vs = this.v; this.vu = slip ? side * 1.6 : 0; this.offRail = 0.35; this.bal = 0; if (slip) this.lose();
  }
  private manual(i: Input, dt: number) {
    const one = i.f.on !== i.b.on, y = i.b.on ? i.b.y : i.f.y; this.preT = to(this.preT, this.crouch, 0.2); if (!this.man) { const go = one && !this.c.pipeAt(this.s) && this.v > 3 && ((i.b.on && y < -0.28) || (i.f.on && y > 0.28)); this.manWait = go ? this.manWait + dt : 0; if (this.manWait > 0.12) { this.man = i.b.on ? 1 : -1; this.manRef = y; this.manLen = 0; this.bal = 0; this.balV = (this.rand() - 0.5) * 0.4; this.balT = 0; this.say({ k: 'manual', nose: this.man < 0 }); } return; }
    if (!one || (this.man > 0 ? !i.b.on : !i.f.on)) { this.endMan(false); return; } this.balT += dt; this.manLen += this.v * dt; this.manualM += this.v * dt; const push = clamp((y - this.manRef) * 1.2, -1, 1), hard = 1.2 - 0.055 * this.k.balance; /* + is tipping back */ this.balV += (this.bal * 3 * hard * (1 + this.balT * 0.25) + (this.rand() - 0.5) * 3.4 * hard - push * 8) * dt; this.balV *= 1 - 1.6 * dt; this.bal += this.balV * dt; this.pitch += this.man * (0.32 + this.man * this.bal * 0.22) * ease(dt, 22); if (Math.abs(this.bal) > 1) this.endMan(true);
  }
  private endMan(slip: boolean) { if (!this.man) return; const n = this.man > 0 ? (this.sport === 'ski' || this.sport === 'snow' ? 'Tail butter' : 'Manual') : this.snow ? 'Nose butter' : 'Nose manual', len = this.manLen; this.man = 0; this.manWait = -0.3; this.bal = 0; this.say({ k: 'offman', slip }); if (slip) this.lose(); else if (len > 1.5) { this.add(n, 60 + len * 16, 'clean'); this.tally[n] = (this.tally[n] ?? 0) + 1; this.comboT = 1.9; } }

  // ------------------------------------------------------------------ points
  private add(name: string, pts: number, q: Quality, gap = false) { const n = this.seen[name] ?? 0, stale = gap ? (this.gone.has(name) ? 0.3 : 1) : Math.max(0.25, [1, 0.8, 0.62, 0.48, 0.36][Math.min(4, n)]); this.seen[name] = n + 1; if (gap) this.gone.add(name); const p = Math.round((pts * stale) / 10) * 10; this.combo.push({ name, pts: p }); this.comboT = 2.1; if (!gap) this.tricks++; this.say({ k: 'trick', name, pts: p, mult: this.mult, q, stale }); }
  bank() { if (!this.combo.length) return; const m = this.mult, pts = Math.round((this.pending * m) / 10) * 10; this.score += pts; this.bestCombo = Math.max(this.bestCombo, pts); this.say({ k: 'bank', pts, mult: m, names: this.combo.map(c => c.name) }); this.combo.length = 0; this.comboT = 0; }
  private lose() { if (this.combo.length) this.say({ k: 'lost', pts: Math.round(this.pending * this.mult) }); this.combo.length = 0; }

  // ------------------------------------------------------------------ crashing
  crash(why: string) { if (this.mode === 'bail') return; const v = Math.hypot(this.vs, this.vu, this.vy) || this.v; this.lose(); this.bails++; this.mode = 'bail'; this.rail = null; this.man = 0; this.pose = null; this.turning.length = 0; this.jump = this.inPipe = null; const b = this.bail; b.t = 0; b.x = this.vs * 0.55 || this.v * 0.5; b.y = 2.2 + Math.min(2.5, v * 0.12); b.z = this.vu * 0.5 + (this.rand() - 0.5) * 2; b.wx = 5 + this.rand() * 5; b.wy = (this.rand() - 0.5) * 7; b.wz = (this.rand() - 0.5) * 9; this.lastSafe = this.s; this.say({ k: 'bail', v, why }); }
  private tumble(dt: number) {
    const b = this.bail, c = this.c; b.t += dt; b.y -= G * dt; this.s = Math.min(c.len - 2, this.s + b.x * dt); this.u = clamp(this.u + b.z * dt, -c.half + 0.4, c.half - 0.4); this.y += b.y * dt; this.flip += b.wx * dt * -1; this.spin += b.wy * dt; this.lean += b.wz * dt; const g = c.y(this.s, this.u) + 0.12; if (this.y < g) { if (b.y < -1.2) this.say({ k: 'bump', v: -b.y }); this.y = g; b.y = b.y < -1.2 ? -b.y * 0.34 : 0; b.x *= 0.7; b.z *= 0.6; b.wx *= 0.45; b.wy *= 0.55; b.wz *= 0.45; } this.v = Math.abs(b.x); if (b.t > 1.55) this.again();
  }
  /** back on, just before the next thing to ride */
  again() { const c = this.c; let s = this.lastSafe; for (const q of c.safe) if (q > this.lastSafe - 1) { s = q; break; } s = Math.min(s, c.finish - 3); this.put(s); this.say({ k: 'again' }); }
  put(s: number, v = VREF[this.sport] * 0.94) { this.mode = 'ground'; this.s = s; this.u = 0; this.psi = 0; this.y = this.c.y(s, 0); this.v = v; this.vs = v; this.vu = this.vy = 0; this.spin = this.flip = this.lean = this.roll = this.pitch = 0; this.wSpin = this.wFlip = 0; this.rev = false; this.revA = 0; this.steer = 0; this.popP = 0; this.man = 0; this.rail = null; this.pose = null; this.poseW = 0; this.dropped = false; this.inPipe = null; this.clean(); if (this.c.pipeAt(s)) this.psi = 0.9; }
  // ------------------------------------------------------------------ up on the stand in the garage: tricks without the falling
  hangAt(s: number, y: number) { this.mode = 'hang'; this.s = s; this.u = 0; this.y = y; this.v = this.vs = this.vu = this.vy = 0; this.pitch = this.roll = 0; }
  private hang(i: Input, dt: number) { this.hangT += dt; this.air = 1; this.turnIt(i, dt, i.f.on || i.b.on ? 0.3 : 0.7); this.pitch = to(this.pitch, 0, ease(dt, 4)); }
}
