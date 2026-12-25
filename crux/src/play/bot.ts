// A computer climber. It reads the route like a person with a guidebook would: the next hold in the line, the hand that should take it, a jump when it has to.
// It has the same two sticks as everybody else: push one to take that hand off and move it, let go over a hold to grip.
import { G, H, HIP, NONE, SH, type Climb, type Climber, type Press } from '../climb/climber';
import type { Hold } from '../climb/wall';
import { S } from '../move/body';
export interface Nerve { /** seconds between moves */ pause: number; /** how often it hesitates, 0 to 1 */ doubt: number }
export class Bot {
  done = -1; private wait = 0; private line: Hold[]; private seed = 1; private hold = 0; private jumpT = 0; private stuck = 0; private lastY = -99; private tapped = 0; private ang = 0; private side: 0 | 1 = 0; /** the hand being moved, the hold it is for, and for how long */ private act: { k: 0 | 1; h: Hold; t: number } | null = null;
  constructor(public me: Climber, public nerve: Nerve = { pause: 0, doubt: 0 }, seed = 1) { this.line = me.wall.holds.filter(h => h.o >= 0).sort((a, b) => a.o - b.o); this.seed = seed; }
  private rnd() { this.seed = (Math.imul(this.seed, 1103515245) + 12345) >>> 0; return this.seed / 4294967296; }
  private next(n: number) { return this.line.find(h => h.o > n) ?? null; }
  think(c: Climb, dt: number): Press {
    const o: Press = { ...NONE }, b = c.b; this.wait -= dt; this.stuck += dt; if (Math.abs(b.y - this.lastY) > 0.5) { this.lastY = b.y; this.stuck = 0; } if (b.s !== S.Rock) this.act = null;
    if (b.s === S.Rock) this.rock(c, o, dt); else if (b.s === S.Leap || b.s === S.Rope) {
      if (b.y < this.lastY - 3 || b.s === S.Rope) this.done = this.below(b.y + 0.6); const t = this.next(this.done), x = t ? t.x - b.x : 0, y = t ? t.y - b.y - HIP - SH : 1, l = Math.hypot(x, y) || 1;
      if (b.s === S.Rope) { const up = b.y + HIP < (this.me.rope(c)?.y ?? 0) - 0.7, go = c.n % 34 < 24; if (go) { this.push(o, 0, Math.max(-1, Math.min(1, x)) * 0.7, up ? 1 : 0.4); this.push(o, 1, 0, 0.5); } }
      else for (const k of [0, 1] as const) { const q = c.hands[k], h = this.me.snatch(c, k, x / l, y / l, 0.78, 0.45); if (q.buf > 0 || (q.was && b.t > 0.06 && h && (h === t || h.o > this.done || b.vy < -0.5))) continue; this.push(o, k, x / l, y / l); }
    } else this.afoot(c, o, dt); return o;
  }
  private push(o: Press, k: 0 | 1, x: number, y: number) { if (k) { o.rx = x; o.ry = y; } else { o.lx = x; o.ly = y; } }
  private below(y: number) { let n = -1; for (const h of this.line) if (h.y < y) n = Math.max(n, h.o); return n; }
  private rock(c: Climb, o: Press, dt: number) {
    const b = c.b, W = this.me.wall, q = c.hands; if (this.act) { const a = this.act, me = q[a.k], ot = q[1 - a.k]; a.t += dt; if (ot.s !== H.On && ot.s !== H.Moving) { this.act = null; return; } const s = this.me.stickTo(c, a.k, a.h.x, a.h.y); if ((me.s === H.Reach && a.t > 0.09 && this.me.under(c, a.k, me.ax, me.ay) === a.h) || a.t > 0.6) { this.act = null; this.wait = Math.max(this.wait, 0) + this.nerve.pause * (0.7 + this.rnd() * 0.6) + (this.rnd() < this.nerve.doubt ? 0.25 + this.rnd() * 0.5 : 0); } else this.push(o, a.k, s.x, s.y); return; }
    const on = q.filter(h => h.s === H.On), held = on.map(h => W.holds[h.h]); for (const h of held) if (h.o > this.done) this.done = h.o; else if (held.length === 2 && Math.max(held[0].o, held[1].o) < this.done && Math.max(held[0].o, held[1].o) >= 0) this.done = Math.max(held[0].o, held[1].o);
    if (this.stuck > 2.5 && this.jumpT <= 0 && this.stuck % 2.4 < 1.3 && !held.some(h => h.kind === 'lip')) { // getting nowhere: try other holds
      if (c.n % 12 === 0 && on.length) { const k = (q[0].s === H.On && q[1].s === H.On ? (this.rnd() < 0.5 ? 0 : 1) : q[0].s === H.On ? 1 : 0) as 0 | 1, a = (this.rnd() - 0.5) * 3.4, h = this.me.pick(c, k, Math.sin(a), Math.cos(a)); if (h) this.act = { k, h, t: 0 }; } return;
    }
    if (this.jumpT > 0) { this.jumpT -= dt; const t = this.next(this.done)!, [x, y] = this.aim(c, t, 0); this.push(o, 0, x, y); o.jump = this.jumpT > 0; if (!o.jump) this.wait = 0.05; return; }
    if (held.some(h => h.kind === 'lip')) { if (c.n % 40 < 30) this.push(o, q[0].s === H.On && W.holds[q[0].h].kind === 'lip' ? 0 : 1, 0, 1); return; }
    const t = this.next(this.done), l = W.ledges.find(e => e.y > b.y + 0.9 && e.y < (t ? t.y : 1e9)); if (q.some(h => h.s === H.Moving) || this.wait > 0) return;
    const free = q.findIndex(h => h.s !== H.On), k = (free >= 0 ? free : q[0].h >= 0 && q[1].h >= 0 ? this.lower(W.holds[q[0].h], W.holds[q[1].h]) : 0) as 0 | 1, move = (kk: 0 | 1, h: Hold) => { this.act = { k: kk, h, t: 0 }; };
    if (l && (!t || t.y > l.y)) { for (const kk of (free >= 0 ? [k] : [k, 1 - k]) as (0 | 1)[]) { const p = this.me.pick(c, kk, 0, 1); if (p) { move(kk, p); return; } } return; }
    if (!t) return;
    let best: Hold | null = null, bk: 0 | 1 = 0; for (const kk of (free >= 0 ? [k] : [k, 1 - k]) as (0 | 1)[]) { for (const a of [0, 0.2, -0.2, 0.45, -0.45, 0.8, -0.8]) { const p = this.me.pick(c, kk, ...this.aim(c, t, a, kk)); if (p && p.o > this.done && p.o > (best?.o ?? -1)) { best = p; bk = kk; } } if (best) break; }
    if (best) { move(bk, best); return; }
    // not in reach: get the other hand up first, or jump
    if (on.length === 2) for (const a of [0, 0.4, -0.4]) { const p = this.me.pick(c, k, ...this.aim(c, t, a, k)), mine = W.holds[q[k].h]; if (p && p.y > mine.y + 0.12 && p.kind !== 'crimp' && Math.hypot(p.x - t.x, p.y - t.y) < Math.hypot(mine.x - t.x, mine.y - t.y) - 0.1 && !t.far) { move(k, p); return; } }
    if (on.length === 1 && free >= 0) for (const [x, y] of [[0, 1], this.aim(c, held[0], 0, free as 0 | 1), [0.7, 0.7], [-0.7, 0.7], [1, 0], [-1, 0], [0.7, -0.7], [-0.7, -0.7]]) { const p = this.me.pick(c, free as 0 | 1, x, y); if (p) { move(free as 0 | 1, p); return; } }
    const rise = Math.max(0.1, t.y - (b.y + HIP + SH) - 0.12 + 0.18 * +(on.length === 2)), v = Math.sqrt(2 * G * rise) / Math.max(0.6, this.aim(c, t, 0)[1]); const n2 = on.length === 2 ? 1 : 0.84, tired = 1 - Math.max(q[0].pump, q[1].pump) * 0.18; this.jumpT = 0.4 * Math.max(0.25, Math.min(1, (v / n2 / tired - 3.3) / 3.3 + this.stuck * 0.02)); o.jump = true;
  }
  private lower(a: Hold, b: Hold): 0 | 1 { return (a.o >= 0 && b.o >= 0 ? a.o < b.o : a.y < b.y) ? 0 : 1; }
  private aim(c: Climb, t: Hold, turn: number, k: 0 | 1 = 0): [number, number] { const b = c.b, x = t.x - (b.x + (k ? 1 : -1) * 0.1), y = t.y - (b.y + HIP + SH + 0.05), a = Math.atan2(x, y) + turn; return [Math.sin(a), Math.cos(a)]; }
  private afoot(c: Climb, o: Press, dt: number) {
    const b = c.b, W = this.me.wall; this.jumpT = 0; if (b.on) this.done = this.below(b.y + 0.5); const t = this.next(this.done), led = W.ledges.find(l => Math.abs(l.y - b.y) < 1.2 && l.y <= b.y + 0.1), pole = W.pipes.map(p => p).find(p => p.a[0] === p.b[0] && Math.abs(p.a[1] - b.y) < 1.4 && p.b[1] > b.y + 3 && (!t || p.b[1] < t.y + 2.5));
    const tap = () => { if (c.n % 26 < 12) this.push(o, 1, t ? Math.max(-0.7, Math.min(0.7, t.x - b.x)) : 0, 0.7); };
    if (b.s === S.Pole) { o.ly = 1; if (t && t.y < b.y + 2.1) tap(); return; } const goal = pole ? pole.a[0] : t ? t.x : null; if (goal === null) return; const dx = goal - b.x, dir = Math.sign(dx) || 1;
    if (b.s === S.Bar) { o.lx = dir; o.jump = b.t > 0.3 && b.p > 0.45 && b.q > 0; return; } if (!b.on && b.s !== S.Run) { o.lx = Math.abs(dx) > 0.3 ? dir : 0; this.tapped++; const bar = W.pipes.find(p => p.a[1] === p.b[1] && p.r! < 0.05 && Math.abs(p.a[1] - b.y - 2) < 1.2 && (p.a[0] - b.x) * dir > -0.3 && (p.a[0] - b.x) * dir < 1.1); if (bar) tap(); else if (b.vy < 0 && !this.me.world.ray(b.x + dir * 0.3, b.y + 0.4, b.z, 0, -1, 0, 1.5, { d: 0, nx: 0, ny: 0, nz: 0, box: -1, pipe: -1 })) { o.ly = 0.3; tap(); } if (b.s === S.Air && t && Math.abs(dx) < 0.6 && t.y > b.y + 1.4) tap(); return; }
    const far = Math.abs(dx) > 0.35, mid = led ? led.back + Math.min(0.9, (led.lip - led.back) * 0.5) : 0.9, wantZ = far && led && led.lip - led.back > 1.2 ? mid : Math.max(W.z(b.x, b.y + 1), W.z(b.x, b.y + 1.6)) + 0.42; const ez = wantZ - b.z; if (far) { o.lx = dir; o.ly = Math.max(-0.7, Math.min(0.7, -ez * 1.2)); } else { o.lx = Math.max(-0.45, Math.min(0.45, dx * 2.5)); o.ly = Math.max(-0.45, Math.min(0.45, -ez * 2)); }
    if (far && led) { const g = led.gaps.find(q => (dir > 0 ? q.a - b.x : b.x - q.b) > -0.1 && (dir > 0 ? q.a - b.x : b.x - q.b) < 0.55); if (g) o.jump = true; } if (far) for (const q of W.things) if ((q.k === 'block' || q.k === 'log') && Math.abs(q.y - b.y) < 1.3 && (q.x - b.x) * dir > 0.2 && (q.x - b.x) * dir < 1.5) o.jump = c.n % 14 < 7;
    if (!far && Math.abs(ez) < (pole ? 0.7 : 0.35)) { if (pole) { o.ly = 0.4; tap(); return; } const high = t!.y - b.y; if (high > 2.25) { o.ly = 0.4; o.jump = c.n % 60 < 20; } else { o.lx = Math.max(-0.5, Math.min(0.5, dx)); o.ly = 0.8; tap(); } }
    void dt;
  }
}
