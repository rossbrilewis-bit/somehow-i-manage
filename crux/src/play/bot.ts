// A computer climber. It reads the route like a person with a guidebook would: the next hold in the line, the hand that should take it, a jump when it has to.
import { G, H, HALF, HIP, SH, type Climb, type Climber, type Press } from '../climb/climber';
import type { Hold } from '../climb/wall';
import { S } from '../move/body';
export interface Nerve { /** seconds between moves */ pause: number; /** how often it hesitates, 0 to 1 */ doubt: number }
export class Bot {
  done = -1; private wait = 0; private line: Hold[]; private seed = 1; private hold = 0; private jumpT = 0; private stuck = 0; private lastY = -99; private tapped = 0; private ang = 0; private side: 0 | 1 = 0;
  constructor(public me: Climber, public nerve: Nerve = { pause: 0, doubt: 0 }, seed = 1) { this.line = me.wall.holds.filter(h => h.o >= 0).sort((a, b) => a.o - b.o); this.seed = seed; }
  private rnd() { this.seed = (Math.imul(this.seed, 1103515245) + 12345) >>> 0; return this.seed / 4294967296; }
  private next(n: number) { return this.line.find(h => h.o > n) ?? null; }
  think(c: Climb, dt: number): Press {
    const o: Press = { x: 0, y: 0, l: false, r: false, jump: false, slide: false }, b = c.b, W = this.me.wall; this.wait -= dt; this.stuck += dt; if (Math.abs(b.y - this.lastY) > 0.5) { this.lastY = b.y; this.stuck = 0; }
    if (b.s === S.Rock) this.rock(c, o, dt); else if (b.s === S.Leap || b.s === S.Rope) {
      if (b.y < this.lastY - 3 || b.s === S.Rope) this.done = this.below(b.y + 0.6); const t = this.next(this.done); if (t) { const x = t.x - b.x, y = t.y - b.y - HIP - SH, l = Math.hypot(x, y) || 1; o.x = x / l; o.y = y / l; if (b.s === S.Rope) { o.y = b.y + HIP < (this.me.rope(c)?.y ?? 0) - 0.7 ? 1 : 0; o.x = Math.max(-1, Math.min(1, x)); const tap = c.n % 12 < 3; o.l = tap; o.r = tap && c.n % 24 < 12; } else { o.l = o.r = true; } } else { o.y = 1; o.l = o.r = true; }
    } else this.afoot(c, o, dt); void W; return o;
  }
  private below(y: number) { let n = -1; for (const h of this.line) if (h.y < y) n = Math.max(n, h.o); return n; }
  private rock(c: Climb, o: Press, dt: number) {
    const b = c.b, W = this.me.wall, q = c.hands, on = q.filter(h => h.s === H.On), held = on.map(h => W.holds[h.h]); for (const h of held) if (h.o > this.done) this.done = h.o; else if (held.length === 2 && Math.max(held[0].o, held[1].o) < this.done && Math.max(held[0].o, held[1].o) >= 0) this.done = Math.max(held[0].o, held[1].o);
    if (this.stuck > 2.5 && this.jumpT <= 0 && this.stuck % 2.4 < 1.3 && !held.some(h => h.kind === 'lip')) { // getting nowhere: try other holds
      const f = c.n % 12; if (f === 0) { this.ang = (this.rnd() - 0.5) * 3.4; this.side = q[0].s === H.On && q[1].s === H.On ? (this.rnd() < 0.5 ? 0 : 1) : q[0].s === H.On ? 1 : 0; } o.x = Math.sin(this.ang); o.y = Math.cos(this.ang); if (f > 1 && f < 5 && on.length && this.me.pick(c, this.side, o.x, o.y)) { if (this.side) o.r = true; else o.l = true; } return;
    }
    if (this.jumpT > 0) { this.jumpT -= dt; const t = this.next(this.done)!; this.aim(c, o, t, 0); o.jump = this.jumpT > 0; if (!o.jump) this.wait = 0.05; return; }
    if (held.some(h => h.kind === 'lip')) { o.y = 1; if (on.length < 2 && c.n % 8 < 3) { if (q[0].s === H.Free) o.l = true; else o.r = true; } else if (q.every(h => h.s !== H.Moving) && c.n % 10 < 4) { if (q[0].h >= 0 && W.holds[q[0].h].kind !== 'lip') o.l = true; else if (q[1].h >= 0 && W.holds[q[1].h].kind !== 'lip') o.r = true; else o.jump = c.n % 20 < 10; } return; }
    const t = this.next(this.done), l = W.ledges.find(e => e.y > b.y + 0.9 && e.y < (t ? t.y : 1e9)); if (q.some(h => h.s === H.Moving)) { o.y = 1; if (t) this.aim(c, o, t, 0); return; }
    if (this.wait > 0) { o.y = 0.2; return; } const free = q.findIndex(h => h.s !== H.On), k = (free >= 0 ? free : q[0].h >= 0 && q[1].h >= 0 ? this.lower(W.holds[q[0].h], W.holds[q[1].h]) : 0) as 0 | 1; const press = (kk: 0 | 1) => { if (kk) o.r = true; else o.l = true; this.wait = this.nerve.pause * (0.7 + this.rnd() * 0.6) + (this.rnd() < this.nerve.doubt ? 0.25 + this.rnd() * 0.5 : 0); };
    if (l && (!t || t.y > l.y)) { o.y = 1; o.x = 0; for (const kk of [k, 1 - k] as (0 | 1)[]) { const p = this.me.pick(c, kk, 0, 1); if (p && c.n % 6 < 3) { press(kk); return; } } return; }
    if (!t) { o.y = 1; return; }
    if (c.n % 5 >= 3) { this.aim(c, o, t, 0); return; } // let go of the button between presses
    let best = -1, bk: 0 | 1 = 0, bx = 0, by = 0; for (const kk of (free >= 0 ? [k] : [k, 1 - k]) as (0 | 1)[]) { for (const a of [0, 0.2, -0.2, 0.45, -0.45, 0.8, -0.8]) { this.aim(c, o, t, a, kk); const p = this.me.pick(c, kk, o.x, o.y); if (p && p.o > this.done && p.o > best) { best = p.o; bk = kk; bx = o.x; by = o.y; } } if (best >= 0) break; }
    if (best >= 0) { o.x = bx; o.y = by; press(bk); return; }
    // not in reach: get the other hand up first, or jump
    if (on.length === 2) for (const a of [0, 0.4, -0.4]) { this.aim(c, o, t, a, k); const p = this.me.pick(c, k, o.x, o.y), mine = W.holds[q[k].h]; if (p && p.y > mine.y + 0.12 && p.kind !== 'crimp' && Math.hypot(p.x - t.x, p.y - t.y) < Math.hypot(mine.x - t.x, mine.y - t.y) - 0.1 && !t.far) { press(k); return; } }
    if (on.length === 1 && free >= 0) { this.aim(c, o, held[0], 0, free as 0 | 1); for (const [x, y] of [[0, 1], [o.x, o.y], [0.7, 0.7], [-0.7, 0.7], [1, 0], [-1, 0], [0.7, -0.7], [-0.7, -0.7]]) if (this.me.pick(c, free as 0 | 1, x, y)) { if (free) o.r = true; else o.l = true; o.x = x; o.y = y; return; } }
    this.aim(c, o, t, 0); const rise = Math.max(0.1, t.y - (b.y + HIP + SH) - 0.12 + 0.18 * +(on.length === 2)), v = Math.sqrt(2 * G * rise) / Math.max(0.6, o.y); const n2 = on.length === 2 ? 1 : 0.84, tired = 1 - Math.max(q[0].pump, q[1].pump) * 0.18; this.jumpT = 0.4 * Math.max(0.25, Math.min(1, (v / n2 / tired - 3.3) / 3.3 + this.stuck * 0.02)); o.jump = true;
  }
  private lower(a: Hold, b: Hold): 0 | 1 { return (a.o >= 0 && b.o >= 0 ? a.o < b.o : a.y < b.y) ? 0 : 1; }
  private aim(c: Climb, o: Press, t: Hold, turn: number, k: 0 | 1 = 0) { const b = c.b, x = t.x - (b.x + (k ? 1 : -1) * 0.1), y = t.y - (b.y + HIP + SH + 0.05), a = Math.atan2(x, y) + turn; o.x = Math.sin(a); o.y = Math.cos(a); void HALF; }
  private afoot(c: Climb, o: Press, dt: number) {
    const b = c.b, W = this.me.wall; this.jumpT = 0; if (b.on) this.done = this.below(b.y + 0.5); const t = this.next(this.done), led = W.ledges.find(l => Math.abs(l.y - b.y) < 1.2 && l.y <= b.y + 0.1), pole = W.pipes.map(p => p).find(p => p.a[0] === p.b[0] && Math.abs(p.a[1] - b.y) < 1.4 && p.b[1] > b.y + 3 && (!t || p.b[1] < t.y + 2.5));
    if (b.s === S.Pole) { o.y = 1; if (t && t.y < b.y + 2.1) { o.l = c.n % 10 < 4; } return; } const goal = pole ? pole.a[0] : t ? t.x : null; if (goal === null) return; const dx = goal - b.x, dir = Math.sign(dx) || 1;
    if (b.s === S.Bar) { o.x = dir; o.l = c.n % 60 < 30 && b.t < 0.1; return; } if (!b.on && b.s !== S.Run) { o.x = Math.abs(dx) > 0.3 ? dir : 0; this.tapped++; const bar = W.pipes.find(p => p.a[1] === p.b[1] && p.r! < 0.05 && Math.abs(p.a[1] - b.y - 2) < 1.2 && (p.a[0] - b.x) * dir > -0.3 && (p.a[0] - b.x) * dir < 1.1); if (bar) o.l = c.n % 8 < 4; else if (b.vy < 0 && !this.me.world.ray(b.x + dir * 0.3, b.y + 0.4, b.z, 0, -1, 0, 1.5, { d: 0, nx: 0, ny: 0, nz: 0, box: -1, pipe: -1 })) { o.y = 0.3; o.l = o.r = c.n % 8 < 4; } if (b.s === S.Air && t && Math.abs(dx) < 0.6 && t.y > b.y + 1.4) { o.l = o.r = true; o.y = 0.6; } return; }
    const far = Math.abs(dx) > 0.35, mid = led ? led.back + Math.min(0.9, (led.lip - led.back) * 0.5) : 0.9, wantZ = far && led && led.lip - led.back > 1.2 ? mid : Math.max(W.z(b.x, b.y + 1), W.z(b.x, b.y + 1.6)) + 0.42; const ez = wantZ - b.z; if (far) { o.x = dir; o.y = Math.max(-0.7, Math.min(0.7, -ez * 1.2)); } else { o.x = Math.max(-0.45, Math.min(0.45, dx * 2.5)); o.y = Math.max(-0.45, Math.min(0.45, -ez * 2)); }
    if (far && led) { const g = led.gaps.find(q => (dir > 0 ? q.a - b.x : b.x - q.b) > -0.1 && (dir > 0 ? q.a - b.x : b.x - q.b) < 0.55); if (g) o.jump = true; } if (far) for (const q of W.things) if ((q.k === 'block' || q.k === 'log') && Math.abs(q.y - b.y) < 1.3 && (q.x - b.x) * dir > 0.2 && (q.x - b.x) * dir < 1.5) o.jump = c.n % 14 < 7;
    if (!far && Math.abs(ez) < (pole ? 0.7 : 0.35)) { if (pole) { o.y = 0.4; o.l = c.n % 20 < 6; return; } const high = t!.y - b.y; if (high > 2.25) { o.y = 0.4; o.jump = c.n % 60 < 20; } else { o.x = Math.max(-0.5, Math.min(0.5, dx)); o.y = 0.8; if (c.n % 16 < 5) { if (t!.x < b.x) o.l = true; else o.r = true; } } }
    void dt;
  }
}
