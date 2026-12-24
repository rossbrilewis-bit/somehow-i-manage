// The other player when there isn't one. A bot sees what a person would see (a moment late), thinks a few times a second and
// then works the same stick and buttons, so it can only do what the player can do.
import { NO_INPUT, S, copyBody, newBody, speedOf, type Body, type Input } from '../move/body';
import { angleBetween, clamp, headingOf, lerp, sat, wrap } from '../move/dmath';
import type { Tuning } from '../move/tuning';
import type { World } from '../move/world';
import { Nav, type Link, type Sour } from './nav';
/** 0 club player, 1 world class */
export interface BotStyle { wits: number; /** likes the fancy way */ flair: number }
/** What a runner looks for, found by playing thousands of chases (tools/learn.ts). */
export const K = [1.6, 0.11, 0.8, 0.34, 0.1, 0.8, 1.4, 0.5, 0.06, 0.44, 0.36, 0.62, 0.6, 0.9];
export const LEAD = { v: 0.07 }, CALM = { t: 9 }, SEE = { v: 0.3 }, CAP = { v: 0.75 };
export class Bot {
  private seen: Body[] = []; private at = 0; private me = new Float32Array(1); private them: Float32Array; private viaMe: Int32Array; private viaThem: Int32Array; private link: (Link | null)[]; private wait = 0; private goal = -1; private path: Link[] = []; private pn: number[] = []; private step_ = 0;
  private press = { how: 0, t: 0, dir: 0 }; /** the move being tried, and the ones that have lately gone wrong */ private trying: { l: Link; from: number } | null = null; private sour: Sour[] = []; /** a run-up: where to start it from, and how long to bother */ private run = { x: 0, z: 0, t: 0, gap: 0 }; private stuck = 0; private lx = 0; private lz = 0; private aimX = 0; private aimZ = 0; private juke = 0; private ease = false; private jukeDir = 0; private dashGap = 1; private seed: number; private far: Float32Array; private age = 0; private wob = 0; private order: number[] = []; private room: Float32Array;
  constructor(public nav: Nav, public world: World, public tun: Tuning, public chasing: boolean, public style: BotStyle, seed = 1) { const n = nav.n; this.me = new Float32Array(n); this.them = new Float32Array(n); this.far = new Float32Array(n); this.viaMe = new Int32Array(n); this.viaThem = new Int32Array(n); this.room = new Float32Array(n); this.link = new Array(n).fill(null); this.seed = seed * 7919 + 13; }
  private rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  think(b: Body, foe: Body | null, dt: number): Input {
    const delay = Math.round(lerp(17, 7, this.style.wits)); this.age += dt; this.wait -= dt; this.dashGap -= dt; this.juke -= dt; let f = foe;
    if (foe) { if (this.seen.length <= delay) this.seen.push({ ...foe }); else { this.at = (this.at + 1) % this.seen.length; copyBody(this.seen[this.at], foe); } f = this.seen[(this.at + 1) % this.seen.length]; }
    const out: Input = { ...NO_INPUT }; if (this.age < lerp(0.35, 0.12, this.style.wits)) return out;
    // not getting anywhere? think again and try something else
    if (Math.hypot(b.x - this.lx, b.z - this.lz) < 0.02 && (b.s === S.Run || b.s === S.Hang || b.s === S.Pole || b.s === S.Bar)) this.stuck += dt; else this.stuck = Math.max(0, this.stuck - dt * 3); this.lx = b.x; this.lz = b.z;
    if (this.stuck > 0.45) { this.stuck = 0; this.wait = 0; this.juke = 0.35; this.jukeDir = this.rnd() * 6.28; this.press.how = 0; out.jump = b.s === S.Hang || b.s === S.Bar || b.s === S.Pole; }
    if (f) { if (this.chasing) this.chase(b, f, out); else this.flee(b, f, out); }
    this.drive(b, out, dt); if (this.juke > 0) { out.x = Math.sin(this.jukeDir); out.z = Math.cos(this.jukeDir); }
    return out;
  }
  /** is there a jump or a climb on the way there? */
  private path_(k: number) { let n = 0; while (this.viaMe[k] >= 0 && n++ < 60) { if (this.link[k]!.how) return true; k = this.viaMe[k]; } return false; }
  private sours() { while (this.sour.length && this.sour[0].until < this.age) this.sour.shift(); return this.sour; }
  private plan(to: number) { const L: Link[] = [], N: number[] = []; let k = to, n = 0; while (k >= 0 && this.viaMe[k] >= 0 && n++ < 200) { L.push(this.link[k]!); N.push(this.viaMe[k]); k = this.viaMe[k]; } this.path = L.reverse(); this.pn = N.reverse(); this.step_ = 0; this.goal = to; }

  private chase(b: Body, f: Body, out: Input) {
    const w = this.style.wits, dx = f.x - b.x, dz = f.z - b.z, d = Math.hypot(dx, dz), far = lerp(0.1, 0.32, w) + Math.min(d, 9) * LEAD.v * lerp(0.4, 1, w), px = f.x + f.vx * far, pz = f.z + f.vz * far, level = Math.abs(f.y - b.y) < 0.8;
    if (d < 2.6 && level && Nav.clear(this.world, b.x, b.y, b.z, f.x, f.z)) { // clear run at them
      this.path = []; const t = clamp(d / 7, 0.05, 0.4) + lerp(0, 0.1, w), ax = f.x + f.vx * t - b.x, az = f.z + f.vz * t - b.z; this.aimX = ax; this.aimZ = az; const a = headingOf(ax, az), sp = speedOf(b), square = Math.abs(angleBetween(sp > 1 ? headingOf(b.vx, b.vz) : b.yaw, a)), gain = sp - (f.vx * dx + f.vz * dz) / Math.max(d, 0.1);
      if (b.cool <= 0 && this.dashGap <= 0 && b.s === S.Run && square < 0.55 && d < this.tun.tagReach + lerp(0.5, 0.75, w) + sat(gain / 4) * 0.4 && d > this.tun.tagReach - 0.2) { out.dash = true; this.dashGap = lerp(1.3, 0.35, w) * (0.6 + this.rnd() * 0.8); }
      return;
    }
    if (d < 1 && f.y > b.y + 0.7 && f.y < b.y + 2.7 && b.s === S.Run && b.on && speedOf(f) < 2 && !this.press.how && this.dashGap <= 0) { this.dashGap = 0.8; this.path = []; this.press = { how: 1, t: 0, dir: headingOf(dx, dz) }; return; } // up on something narrow: jump and swat
    if (this.wait > 0) return; this.wait = lerp(0.24, 0.12, w); const a = this.nav.near(b.x, b.y, b.z), to = this.nav.near(px, f.y, pz); if (a < 0 || to < 0) return;
    this.nav.flood(a, this.me, this.viaMe, this.link, 6, undefined, lerp(1.35, 1, w), this.sours()); if (this.me[to] < 1e8) { this.plan(to); return; }
    // somewhere no known move ends: get as near as possible, then jump for it
    if (d < 1.9 && f.y > b.y + 0.5 && b.s === S.Run && b.on) { this.path = []; this.trying = null; this.press = { how: 1, t: 0, dir: headingOf(dx, dz) }; return; }
    const D = this.nav.d; let best = -1, bs = 1e9; for (let k = 0; k < this.nav.n; k++) if (this.me[k] < 1e8) { const q = Math.hypot(D.x[k] - f.x, D.z[k] - f.z) + this.me[k] * 0.15 - Math.min(D.y[k], f.y) * 0.8; if (q < bs) { bs = q; best = k; } } if (best >= 0 && best !== a) this.plan(best); else { this.path = []; this.aimX = dx; this.aimZ = dz; }
  }

  private flee(b: Body, f: Body, out: Input) {
    const w = Math.min(this.style.wits, CAP.v), dx = b.x - f.x, dz = b.z - f.z, d = Math.hypot(dx, dz), sp = speedOf(b), closing = -((b.vx - f.vx) * dx + (b.vz - f.vz) * dz) / Math.max(d, 0.1);
    if (d < 2.1 && Math.abs(b.y - f.y) < 1 && b.s === S.Run && this.juke <= -0.25) { // side-step just as they reach
      const time = closing > 0.4 ? (d - 1) / closing : 9; if (time < lerp(0.12, 0.3, w) && this.rnd() < lerp(0.05, 0.3, w)) { const way = headingOf(b.vx, b.vz), cross = b.vx * dz - b.vz * dx > 0 ? 1 : -1; let best = 0, bs = -9; for (const o of [1.25 * cross, -1.25 * cross, 0.7 * cross, 2.3 * cross]) { const a = way + o, x = b.x + Math.sin(a) * 1.7, z = b.z + Math.cos(a) * 1.7, s = (Nav.clear(this.world, b.x, b.y, b.z, x, z) ? 1 : -2) + Math.hypot(x - f.x - f.vx * 0.25, z - f.z - f.vz * 0.25) * 0.8 + this.rnd() * 0.3; if (s > bs) { bs = s; best = a; } } this.juke = 0.22; this.jukeDir = best; this.wait = 0.1; if (b.cool <= 0) out.dash = true; } }
    if (this.wait > 0) return; this.wait = lerp(0.3, 0.13, w); const nav = this.nav, a = nav.near(b.x + b.vx * 0.08, b.y, b.z + b.vz * 0.08), ahead = lerp(0.1, SEE.v, w), c = nav.near(f.x + f.vx * ahead, f.y, f.z + f.vz * ahead); if (a < 0 || c < 0) return;
    nav.flood(c, this.them, this.viaThem, null, 7); const T = this.them, slow = Math.max(0, 5 - sp) * 0.09, slack = lerp(0.0, 0.16, w) + slow; nav.flood(a, this.me, this.viaMe, this.link, 3.2, (k, t) => T[k] - t > slack, T[a] > 1.7 ? 2.4 : lerp(1.7, 1.2, this.style.flair), this.sours()); const D = this.me, d_ = nav.d; let best = -1, bs = -1e9; const old = this.goal, vx = sp > 1 ? b.vx / sp : 0, vz = sp > 1 ? b.vz / sp : 0;
    const R = this.order, A = this.room; R.length = 0; for (let k = 0; k < nav.n; k++) if (D[k] < 1e8) { R.push(k); A[k] = 1; } R.sort((p, q) => D[q] - D[p]); for (const k of R) if (this.viaMe[k] >= 0) A[this.viaMe[k]] += A[k]; // how much open ground each way leads to
    const calm = T[a] > CALM.t; for (const k of R) if (D[k] > 0.35 || calm) { // somewhere they cannot get to first, with ways out of it
      const ex = d_.x[k] - b.x, ez = d_.z[k] - b.z, e = Math.hypot(ex, ez) || 1, wide = nav.wide[k], s = Math.min(T[k], 2) * K[0] + Math.min(T[k], 4) * K[1] + Math.min(T[k] - D[k], 1.5) * K[2] + Math.log(A[k] + 6) * K[3] + Math.min(wide, 6) * K[4] - (wide < 2 ? 1.5 : 0) - Math.max(0, 1 - D[k]) * K[5] - Math.max(0, D[k] - K[6]) * K[7] - (Math.abs(d_.x[k]) + Math.abs(d_.z[k])) * K[8] + ((ex * vx + ez * vz) / e) * lerp(K[9] + 0.25, K[9], w) + (k === old ? K[10] : 0) - (d_.y[k] > 0.7 ? K[11] : 0) - (this.path_(k) ? K[12] : 0) + (D[k] <= 0.35 ? K[13] - 1 : 0) + this.rnd() * lerp(0.9, 0.2, w); if (s > bs) { bs = s; best = k; }
    }
    if (best >= 0) { this.plan(best); this.ease = calm && D[best] <= 0.35; } else { this.ease = false; this.path = []; this.aimX = dx + b.vx * 0.2; this.aimZ = dz + b.vz * 0.2; if (d < 1.9 && b.cool <= 0 && this.rnd() < 0.5) out.dash = true; }
    if (d > 2 && d < 3.4 && closing > 0.5 && b.cool <= 0 && this.path.length > 3 && this.path.slice(0, 4).every(l => l.how === 0) && this.rnd() < lerp(0.05, 0.3, w)) out.dash = true;
  }

  /** Follow the plan with a thumb. */
  private drive(b: Body, out: Input, dt: number) {
    const p = this.press; if (p.how) { // in the middle of a move
      p.t += dt; out.x = Math.sin(p.dir); out.z = Math.cos(p.dir); if (p.how === 1) out.jump = p.t < 0.23; else if (p.how === 2) out.slide = p.t < 0.42; else if (p.how === 3) out.grab = p.t < 0.18; const flat = b.s === S.Run && p.t > 0.35; if (flat || p.t > 2.6) { p.how = 0; this.wait = 0; const q = this.trying, N = this.nav.d; this.trying = null; if (q && (Math.hypot(N.x[q.l.to] - b.x, N.z[q.l.to] - b.z) > 1.3 || Math.abs(N.y[q.l.to] - b.y) > 0.4)) { if (this.sour.length > 7) this.sour.shift(); this.sour.push({ x: N.x[q.from], z: N.z[q.from], how: q.l.how, dir: q.l.dir, until: this.age + 7 }); } } else return;
    }
    if (b.s === S.Hang) { out.x = b.dx; out.z = b.dz; return; } if (b.s === S.Bar && b.t > 0.5) out.jump = true;
    this.run.t -= dt; this.run.gap -= dt; if (this.run.t > 0) { const x = this.run.x - b.x, z = this.run.z - b.z; if (Math.hypot(x, z) < 0.45) this.run.t = 0; else { const a = headingOf(x, z); out.x = Math.sin(a); out.z = Math.cos(a); this.wait = Math.max(this.wait, 0.05); return; } }
    const d = this.nav.d; while (this.step_ < this.path.length) { // drop links already passed
      const l = this.path[this.step_], from = this.pn[this.step_]; if (l.how) { const r = Math.hypot(d.x[from] - b.x, d.z[from] - b.z); if (r < 0.42 + speedOf(b) * 0.03 && Math.abs(d.y[from] - b.y) < 0.5) { const sx = Math.sin(l.dir), sz = Math.cos(l.dir); if (l.how !== 4 && this.chasing && this.run.gap <= 0 && speedOf(b) > 1.5 && Math.abs(angleBetween(headingOf(b.vx, b.vz), l.dir)) > 0.8 && Nav.clear(this.world, d.x[from], d.y[from], d.z[from], d.x[from] - sx * 1.1, d.z[from] - sz * 1.1)) { this.run = { x: d.x[from] - sx * 1.1, z: d.z[from] - sz * 1.1, t: 0.6, gap: 1.3 }; out.x = -sx; out.z = -sz; return; } const go = l.how === 4 ? 0 : l.how; if (go) { this.press = { how: go, t: 0, dir: l.dir }; } else this.press = { how: 4, t: 0, dir: l.dir }; this.trying = { l, from }; this.step_++; out.x = Math.sin(l.dir); out.z = Math.cos(l.dir); return; } break; }
      if (Math.hypot(d.x[l.to] - b.x, d.z[l.to] - b.z) < 0.5) this.step_++; else break;
    }
    if (this.step_ < this.path.length) { // look as far along the way as is clear, like a runner does
      let k = this.step_, far = -1; for (let n = 0; k < this.path.length && n < 9; n++, k++) { const l = this.path[k]; if (l.how) { far = this.pn[k]; if (n === 0 || Nav.clear(this.world, b.x, b.y, b.z, d.x[far], d.z[far])) break; far = -1; break; } if (n < 1 || Nav.clear(this.world, b.x, b.y, b.z, d.x[l.to], d.z[l.to])) far = l.to; else break; }
      if (far < 0) far = this.path[this.step_].how ? this.pn[this.step_] : this.path[this.step_].to; this.aimX = d.x[far] - b.x; this.aimZ = d.z[far] - b.z; if (Math.hypot(this.aimX, this.aimZ) < 0.12 && this.path[this.step_].how) { this.aimX = Math.sin(this.path[this.step_].dir); this.aimZ = Math.cos(this.path[this.step_].dir); }
    }
    this.wob += (this.rnd() - 0.5) * dt * 6; this.wob *= 1 - dt * 2; const a = wrap(headingOf(this.aimX, this.aimZ) + this.wob * lerp(0.5, 0.1, this.style.wits)); const m = this.ease && !this.chasing ? 0.42 : 1; out.x = Math.sin(a) * m; out.z = Math.cos(a) * m;
  }
  reset() { this.seen = []; this.sour = []; this.trying = null; this.at = 0; this.path = []; this.press.how = 0; this.wait = 0; this.age = 0; this.goal = -1; }
}
