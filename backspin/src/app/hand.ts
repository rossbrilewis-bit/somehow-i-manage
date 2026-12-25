// The racket hand. The racket is wherever the thumb is, and a swing is the thumb really sweeping: how far it has come since it last turned
// or stopped, and how fast it is going now. A tap or a twitch is not a swing. No browser in here, so tests can move the thumb themselves.
export const WIDE = 0.6, TALL = 0.38; /** metres the racket moves for one pad radius, across and up */
export interface Stroke { /** a new number each time the thumb turns or stops */ id: number; /** right and up, 1 for a full-blooded one */ sx: number; sy: number; /** where it set off from, in metres from rest */ x0: number; y0: number }
export interface Held { live: boolean; /** seconds the thumb has been down */ held: number; dx: number; dy: number; stroke: Stroke | null }
interface Touch { k: 0 | 1 | 2; x: number; y: number; /** middle of the pad at the time */ gx: number; gy: number; t: number }
const sat = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v), lim = (v: number) => (v < -1.25 ? -1.25 : v > 1.25 ? 1.25 : v);
/** thumb speeds in screen points a millisecond: the slowest that counts, and flat out. Then the shortest sweep that counts and the one that gives full power, in pad radii */
export const SLOW = 0.3, FAST = 2.3, SHORT = 0.32, LONG = 1.15;
export class Hand {
  /** pad radius in screen points */ S = 80; /** how big and quick a swing has to be, 1 as designed */ ease = 1; strokes = 0;
  private q: Touch[] = []; private live = false; private t0 = 0; private x = 0; private y = 0; private gx = 0; private gy = 0; private trail: [number, number, number][] = [];
  /** where this sweep set off, and the furthest it has got */ private ax = 0; private ay = 0; private far = 0; private fx = 0; private fy = 0; private id = 0; private s: Stroke | null = null; private vx = 0; private vy = 0; private off = -1e9; private seen: Stroke | null = null;
  touch(k: 0 | 1 | 2, x: number, y: number, gx: number, gy: number, t: number) { this.q.push({ k, x, y, gx, gy, t }); if (this.q.length > 600) this.at(t); }
  drop() { this.q = []; this.live = false; this.s = this.seen = null; this.off = -1e9; }
  /** the hand at this moment */
  at(t: number): Held {
    this.seen = null; let n = 0; while (n < this.q.length && this.q[n].t <= t) this.take(this.q[n++]); this.q.splice(0, n);
    if (!this.live) { const ms = t - this.off; if (ms < 110 && this.s) { const k = 55 * (1 - Math.exp(-Math.max(0, ms) / 55)); return this.say(this.x + this.vx * k, this.y + this.vy * k, this.s, 0); } this.s = null; return this.seen ? this.say(this.x, this.y, this.seen, 0) : { live: false, held: 0, dx: 0, dy: 0, stroke: null }; } // a thumb that leaves the glass mid-swing carries on through
    return this.say(this.x, this.y, this.s ?? this.seen, (t - this.t0) / 1000);
  }
  private say(x: number, y: number, s: Stroke | null, held: number): Held { return { live: this.live, held, dx: lim((x - this.gx) / this.S) * WIDE, dy: lim((this.gy - y) / this.S) * TALL, stroke: s }; }
  private from(x: number, y: number) { this.ax = this.fx = x; this.ay = this.fy = y; this.far = 0; this.id++; if (this.s) this.seen = this.s; this.s = null; }
  private take(e: Touch) {
    this.gx = e.gx; this.gy = e.gy; if (e.k === 0) { this.live = true; this.t0 = e.t; this.x = e.x; this.y = e.y; this.trail = [[e.x, e.y, e.t]]; this.s = null; this.from(e.x, e.y); return; } if (!this.live) return;
    const T = this.trail, last = T[T.length - 1], x = e.x, y = e.y, t = e.t, k = this.ease; if (e.k === 2 && Math.hypot(x - last[0], y - last[1]) < 0.5) { this.live = false; this.off = t; if (t - last[2] > 60) this.s = null; return; }
    if (t - last[2] > 70 && Math.hypot(x - last[0], y - last[1]) < 12) this.from(last[0], last[1]); /* it had been resting */ T.push([x, y, t]); while (T.length > 2 && t - T[0][2] > 40) T.shift(); this.x = x; this.y = y;
    let d = Math.hypot(x - this.ax, y - this.ay); if (d >= this.far) { this.far = d; this.fx = x; this.fy = y; } else if (Math.hypot(x - this.fx, y - this.fy) > 5) { this.from(this.fx, this.fy); d = this.far = Math.hypot(x - this.ax, y - this.ay); this.fx = x; this.fy = y; } // it has turned round
    const a = T[0], dt = Math.max(8, t - a[2]); this.vx = (x - a[0]) / dt; this.vy = (y - a[1]) / dt; const v = Math.hypot(this.vx, this.vy); if (v < SLOW * k * 0.5 && T.length > 2) { this.from(x, y); d = 0; }
    if (v > SLOW * k && d > SHORT * this.S * k) { const p = Math.min(0.14 + 0.86 * sat((v / k - SLOW) / (FAST - SLOW)), 0.35 + 0.65 * sat((d / this.S / k - SHORT) / (LONG - SHORT))); if (!this.s) this.strokes++; this.s = { id: this.id, sx: (this.vx / v) * p, sy: (-this.vy / v) * p, x0: lim((this.ax - e.gx) / this.S) * WIDE, y0: lim((e.gy - this.ay) / this.S) * TALL }; }
    if (e.k === 2) { this.live = false; this.off = t; }
  }
}
