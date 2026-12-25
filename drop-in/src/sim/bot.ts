// A rider that plays with the same two fingers you do. Used for rivals, the menu, medal scores and testing.
import { VREF, type Feat, type Rail } from './course';
import { idle, type Input, type Ride } from './ride';
import { BOOK, RATE, type Axis, type Dir } from './tricks';
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
type Aim = { u: number; s: number; rail?: Rail; kick?: Feat };
export class Bot {
  private i: Input = idle(); private rnd: number; private aim: Aim | null = null; private plan: { spin: number; flip: number; flicks: { who: 'f' | 'b'; dir: Dir }[]; at: number; popped: boolean; lean: number } | null = null; private wait = 0; private offF = 0; private offB = 0; private pose = 0; private rev = 0; private seenAir = false; private manT = 0; private manOn = 0; private hopped = false; private cd = 0;
  /** skill 0 to 1 */
  constructor(public r: Ride, public skill: number, seed = 1) { this.rnd = (seed * 7919 + 13) % 2147483647; }
  private rand() { this.rnd = (this.rnd * 48271) % 2147483647; return this.rnd / 2147483647; }
  think(dt: number): Input {
    const r = this.r, i = this.i, c = r.c, k = this.skill; i.flicks.length = 0; i.f.on = i.b.on = true; i.f.x = i.b.x = i.f.y = i.b.y = 0; this.cd -= dt;
    if (r.mode === 'bail' || r.mode === 'done') { this.aim = null; this.plan = null; return i; }
    if (r.mode === 'grind') { this.plan = null; const e = (r.bal + r.balV * 0.28) * (0.7 + k * 0.7) * -1.3 + (this.rand() - 0.5) * (1 - k) * 1.2; i.f.x = i.b.x = clamp(e, -1, 1); if (r.rail && r.rail.s1 - r.s < r.v * 0.09 && this.rand() < 0.5 + k * 0.5 && !this.hopped) { this.hopped = true; i.flicks.push({ who: 'f', dir: 'u', p: 0.8 }); } return i; } this.hopped = false;
    if (r.mode === 'ground') {
      this.plan = null; this.seenAir = false; const pipe = c.pipeAt(r.s);
      if (pipe) { this.aim = null; const side = Math.sign(r.psi) || 1; if (Math.abs(r.u) < pipe.flat) i.f.x = clamp((side * (1.12 + 0.1 * k) - r.psi) * 2.4, -1, 1); if (Math.abs(r.u) > pipe.flat + c.lipX(pipe) * 0.55 && Math.sign(r.u) === Math.sign(r.psi) && this.cd < 0 && this.rand() < 0.3 + k * 0.5) { i.flicks.push({ who: 'b', dir: 'u', p: 0.9 }); this.cd = 1.2; } return i; }
      if (!this.aim || r.s > this.aim.s) this.aim = this.choose(); const a = this.aim; if (a) { const du = a.u - r.u, d = Math.max(2, Math.min(a.s - r.s, 14)); i.f.x = clamp((clamp(du / d, -0.6, 0.6) * 1.5 - r.psi) * 2.6, -1, 1); const t = (a.s - r.s) / Math.max(3, r.v); if (a.kick && t < 0.13 && t > 0 && this.cd < 0) { this.cd = 1; if (this.rand() < 0.25 + k * 0.75) i.flicks.push({ who: 'b', dir: 'u', p: 0.9 }); } if (a.rail && t < 0.3 && t > 0 && this.cd < 0) { this.cd = 1; i.flicks.push({ who: 'b', dir: 'u', p: 0.8 }); } }
      // keep a combo going with a manual, if good enough
      const far = !a || a.s - r.s > r.v * 1.3; if (r.man) { this.manOn += dt; i.f.on = r.man < 0; i.b.on = r.man > 0; const e = (r.bal + r.balV * 0.3) * 1.3, h = r.man > 0 ? i.b : i.f; h.x = i.f.x; h.y = r.manRef + clamp(e + (this.rand() - 0.5) * (1 - k), -1, 1) * 0.9; if (!far || this.manOn > 1.1 + k) { i.f.on = i.b.on = true; i.f.y = i.b.y = 0; } return i; } this.manOn = 0;
      if (r.combo.length && far && k > 0.45 && this.manT > 0.3) { i.f.on = false; i.b.on = true; i.b.x = i.f.x; i.b.y = -0.6; } this.manT = r.combo.length ? this.manT + dt : 0; return i;
    }
    // in the air
    const left = r.touch().t; if (!this.plan) { this.plan = this.make(left); this.offF = this.offB = 0; this.wait = 0.1 + (1 - k) * 0.12; this.pose = 0; } const p = this.plan; this.wait -= dt;
    if (p.flicks.length && this.wait <= 0 && !r.loose && left > 0.5) { const f = p.flicks.shift()!; i[f.who].on = true; i.flicks.push({ ...f, p: 0.8 }); const T = BOOK[r.sport][f.who + f.dir], err = (this.rand() - 0.5) * (1 - k) * 0.34; let hold = 0.45 + this.rand() * 0.3; if (T.k === 'spin') hold = Math.max(...T.ax.map(([ax, n]) => Math.abs(n) / (RATE[ax as Axis] * (0.9 + 0.022 * r.k.spin) * (1 + 0.12 * (Math.abs(n) - 1)) * 1.07))) + 0.035 + err; if (f.who === 'f') this.offF = hold; else this.offB = hold; this.wait = hold + 0.16; this.pose = +(T.k === 'pose'); return i; }
    this.offF -= dt; this.offB -= dt; if (this.pose && left < 0.26) this.offF = this.offB = 0; if (this.offF > 0) i.f.on = false; if (this.offB > 0) i.b.on = false;
    const eS = p.spin * Math.PI - r.spin, eF = p.flip * Math.PI * 2 - r.flip, go = (e: number, w: number) => (Math.abs(e) < 0.22 ? 0 : clamp(e * 1.1 - w * 0.13, -1, 1)); const sx = go(eS, r.wSpin), fy = go(eF, r.wFlip); if (left > 0.12) { i.f.x = sx + p.lean * 0; i.b.x = -sx * (i.f.on ? 1 : 1); i.f.y = i.b.y = -fy; if (p.lean && left > 0.5) { i.f.x = 0.9; i.b.x = 0.35; } }
    return i;
  }
  private choose(): Aim | null {
    const r = this.r, c = r.c, o: Aim[] = [], min = r.s + 5; for (const f of c.feats) if (f.k === 'kick' && f.s1 > min && f.s0 < r.s + 45) o.push({ u: f.u, s: f.s1, kick: f }); for (const q of c.rails) if (q.s0 > min && q.s0 < r.s + 45) o.push({ u: q.pts[0][1], s: q.s0, rail: q });
    if (!o.length) return null; const first = Math.min(...o.map(a => a.s)), near = o.filter(a => a.s < first + 6); return near[Math.floor(this.rand() * near.length)];
  }
  private make(left: number) {
    const k = this.skill, r = this.r, T = left - 0.18, p = { spin: 0, flip: 0, flicks: [] as { who: 'f' | 'b'; dir: Dir }[], at: 0, popped: false, lean: 0 }; if (T < 0.42) return p; const snow = r.sport === 'snow' || r.sport === 'ski', goes = this.rand(), room = T * (0.35 + 0.65 * k), sg = this.rand() < 0.5 ? -1 : 1, mS = (6.4 + 0.42 * r.k.spin) * 0.85, mF = (5.2 + 0.3 * r.k.spin) * 0.85; let used = 0;
    const railSoon = r.c.rails.some(q => q.s0 > r.s && q.s0 < r.s + r.vs * left + 1.5 && Math.abs(q.pts[0][1] - r.u) < 1.4), dirs: Dir[] = ['l', 'r', 'u', 'd']; if (railSoon) { if (k > 0.5 && T > 0.5) p.flicks.push({ who: this.rand() < 0.5 ? 'f' : 'b', dir: this.rand() < 0.5 ? 'l' : 'r' }); return p; }
    if (goes < (snow ? 0.75 : 0.45)) { const n = Math.min(snow ? 7 : 4, Math.floor((room * mS) / Math.PI)); if (n) { p.spin = sg * (n > 1 && r.sport === 'bmx' ? n - (n % 2) : n); used = (Math.abs(p.spin) * Math.PI) / mS; } } if (this.rand() < 0.2 + k * 0.4 && room - used > (Math.PI * 2) / mF + 0.15) { p.flip = this.rand() < 0.7 ? 1 : -1; used += (Math.PI * 2) / mF; if (k > 0.75 && room - used > (Math.PI * 2) / mF) p.flip *= 2; }
    let t = 0; while (t < T - 0.55 && p.flicks.length < 1 + k * 3) { p.flicks.push({ who: this.rand() < 0.5 ? 'f' : 'b', dir: dirs[Math.floor(this.rand() * 4)] }); t += snow ? 0.8 : 0.85; } if (this.rand() > 0.35 + k) p.flicks.length = 0; return p;
  }
}
/** plays a whole run and says how it went */
export function playThrough(r: Ride, skill: number, seed: number, max = 200) { const b = new Bot(r, skill, seed); const dt = 1 / 120; let n = 0; while (r.mode !== 'done' && n++ < max / dt) r.step(b.think(dt), dt); return r; }
void VREF;
