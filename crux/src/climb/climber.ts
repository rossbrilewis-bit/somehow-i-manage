// A climber: two hands that let go, reach and hold on, and a body that hangs, swings and gets thrown between them.
// On the ground, on ledges and on bars the running engine from the tag game does the work. This takes over the moment a hand touches rock.
// Plain numbers in, plain numbers out: the same presses always give the same climb, which is what makes ghosts possible.
import { Mover, S, copyBody, newBody, type Ahead, type Body, type Move } from '../move/body';
import { clamp, cos, headingOf, lerp, sat, sin, toward } from '../move/dmath';
import type { Hit } from '../move/world';
import type { Safety } from './build';
import { KINDS, type Hold, type RockWorld, type Wall } from './wall';

/** Two sticks, right and up, one for each hand. A stick being pushed means that hand is off the rock and looking for a hold. A stick at rest means it grips.
 *  On foot the left stick walks. */
export interface Press { lx: number; ly: number; rx: number; ry: number; jump: boolean; slide: boolean }
export const NONE: Press = { lx: 0, ly: 0, rx: 0, ry: 0, jump: false, slide: false };
/** seconds you may have one hand off before pushing the other stick drops you: time for thumbs that overlap a little */
export const GRACE = 0.2;
/** how near a hold the hand has to be let go */
export const GRAB = 0.5;
/** The body, for scale: hips above the feet, shoulders above the hips and out from the middle, and shoulder to grip. */
/** seconds a cracked block will hold you */
export const LOOSE = 1.9;
export const HIP = 0.95, SH = 0.5, HALF = 0.19, ARM = 0.67, G = 10.4;
/** Moving is on its way to a hold it has been let go over. Reach is wherever the stick puts it. */
export enum H { Free, On, Moving, Reach }
export interface Hand { s: H; /** the hold it is on or going to, and the one it left */ h: number; from: number; x: number; y: number; z: number; t: number; /** 0 fresh, 1 finished */ pump: number; /** just let go of the stick: how much longer it will grab whatever comes past */ buf: number; /** its stick is being pushed, and where to, or where to when last it was */ was: boolean; ax: number; ay: number; /** how long this stick has been asking to let go of the only hold */ last: number; /** a hold it has just left, and for how long to leave it alone */ off: number; offT: number }
export interface Climb { b: Body; hands: [Hand, Hand]; /** how far a jump is wound up, and where it is pointing */ load: number; jx: number; jy: number; pj: boolean; ps: boolean; /** last bolt clipped */ clip: number; /** rope out, 0 when it is not in play */ rope: number; weight: Record<number, number>; broke: number[]; /** last ledge stood on */ safe: { x: number; y: number; z: number }; high: number; topped: boolean; n: number; falls: number; idle: number; /** the height of the holds a jump left from: on the way up, look above them */ base: number }
const hand = (): Hand => ({ s: H.Free, h: -1, from: -1, x: 0, y: 0, z: 0, t: 0, pump: 0, buf: 0, was: false, ax: 0, ay: 0, last: 0, off: -1, offT: 0 });
export const newClimb = (w: Wall): Climb => ({ b: newBody(0, w.start.x, 0, w.start.z, Math.PI), hands: [hand(), hand()], load: 0, jx: 0, jy: 0, pj: false, ps: false, clip: -1, rope: 0, weight: {}, broke: [], safe: { x: w.start.x, y: 0, z: w.start.z }, high: 0, topped: false, n: 0, falls: 0, idle: 0, base: -99 });
export function copyClimb(to: Climb, from: Climb) { const { b, hands } = to; copyBody(b, from.b); Object.assign(hands[0], from.hands[0]); Object.assign(hands[1], from.hands[1]); Object.assign(to, from, { b, hands }); }
export type Word = Move | 'reach';
export interface Said { k: Word; v: number; x: number; y: number; z: number; /** 0 left, 1 right, -1 neither */ hand: number; hold: number }
const SIDE = [-1, 1] as const, hit: Hit = { d: 0, nx: 0, ny: 0, nz: 0, box: -1, pipe: -1 };
export interface Peek { hands: [Hold | null, Hold | null]; /** a hold only a jump would reach */ far: Hold | null; jump: string; slide: string; grab: string }

export class Climber {
  constructor(public world: RockWorld, public wall: Wall, public mover: Mover, public safety: Safety, public water = -1e9, public tell: (e: Said) => void = () => {}) {}
  private say(c: Climb, k: Word, v = 0, hnd = -1, hold = -1) { this.tell({ k, v, x: c.b.x, y: c.b.y, z: c.b.z, hand: hnd, hold }); }
  onRock = (c: Climb) => c.b.s === S.Rock;
  count = (c: Climb) => +(c.hands[0].s === H.On) + +(c.hands[1].s === H.On);

  step(c: Climb, i: Press, dt: number) {
    const b = c.b; c.n++;
    for (const k of [0, 1] as const) { const q = c.hands[k]; let x = k ? i.rx : i.lx, y = k ? i.ry : i.ly; const m = Math.sqrt(x * x + y * y), now = m > (q.was ? 0.2 : 0.3); if (m > 1) { x /= m; y /= m; } if (now) { q.ax = x; q.ay = y; q.buf = 0; } else { q.buf = q.was ? 0.42 : Math.max(0, q.buf - dt); q.last = 0; } q.was = now; q.t += dt; if (q.offT > 0 && (q.offT -= dt) <= 0) q.off = -1; if (q.s !== H.On) q.pump = Math.max(0, q.pump - dt * (b.on ? 1.3 : b.s === S.Rope ? 0.5 : 0.32)); }
    if (b.s === S.Rock) { b.n++; b.t += dt; this.rock(c, i, dt); } else if (b.s === S.Leap) { b.n++; b.t += dt; this.leap(c, i, dt); } else if (b.s === S.Rope) { b.n++; b.t += dt; this.dangle(c, i, dt); } else this.afoot(c, i, dt);
    c.pj = i.jump; c.ps = i.slide; this.clip(c); c.high = Math.max(c.high, b.y);
    if (b.y < this.water - 0.6 && b.s !== S.Out) { this.say(c, 'splash', -b.vy); c.falls++; this.free(c); b.s = S.Out; b.t = 0; b.vx = b.vz = 0; b.vy = -1; }
    if (b.on && b.s === S.Run) { if (this.wall.ledges.some(l => Math.abs(l.y - b.y) < 0.05) && b.y >= c.safe.y) c.safe = { x: b.x, y: b.y, z: b.z }; if (!c.topped && b.y > 1 && b.y >= this.wall.top - 0.05) { c.topped = true; this.say(c, 'top'); } }
  }
  /** stand on a ledge somewhere, rope clipped just below */
  put(c: Climb, x: number, y: number) { const l = this.wall.ledges.find(q => Math.abs(q.y - y) < 0.3); c.safe = l && y > 0.3 ? { x, y: l.y, z: l.back + 1 } : { ...this.wall.start, y: 0 }; c.clip = -1; this.wall.bolts.forEach((b, j) => { if (y > 0.3 && b.y < y + 0.5) c.clip = j; }); c.topped = false; this.again(c); }
  /** back to the last ledge, after a swim */
  again(c: Climb) { const s = c.safe, pump = c.hands.map(h => h.pump); Object.assign(c.b, newBody(0, s.x, s.y, s.z, Math.PI)); c.hands.forEach((h, k) => Object.assign(h, hand(), { was: h.was, ax: h.ax, ay: h.ay, pump: pump[k] * 0.3 })); c.rope = 0; c.load = 0; c.broke = []; c.weight = {}; }

  // ------------------------------------------------------------------ looking for holds
  private gone(c: Climb, h: Hold) { return h.kind === 'loose' && c.broke.includes(h.i); }
  /** Can hand k reach (ex, ey, ez) away from the hold the other hand is on? No further apart than two arms and a pair of shoulders, crossed or not. */
  private within(k: 0 | 1, ex: number, ey: number, ez: number) { const hor = Math.sqrt(ex * ex + ez * ez * 0.7), wx = ex - SIDE[k] * 2 * HALF; return (hor / 1.35) ** 2 + (ey > 0 ? ey / 1.16 : ey / 1.3) ** 2 <= 1 && wx * wx + ey * ey + ez * ez * 0.25 <= 1.33 * 1.33; }
  /** what the other hand is holding on to, or about to */
  private anchorOf(c: Climb, k: 0 | 1) { const o = c.hands[1 - k]; return o.s === H.On || o.s === H.Moving ? this.wall.holds[o.h] : null; }
  /** where a reach starts from: the hold it left, or beside the other hand */
  private origin(c: Climb, k: 0 | 1) { const q = c.hands[k], n = q.s === H.On ? q.h : q.from, o = this.anchorOf(c, k); if (n >= 0) return this.wall.holds[n]; return o ? { x: o.x + SIDE[k] * 0.36, y: o.y - 0.1 } : { x: c.b.x + SIDE[k] * 0.2, y: c.b.y + HIP + SH }; }
  /** How far that hand can go that way. Pushing the stick all the way is always as far as the arms allow, so half way is always half of it. */
  private range(c: Climb, k: 0 | 1, dx: number, dy: number) { const o = this.anchorOf(c, k), p = this.origin(c, k); if (!o) return 0.7; for (let d = 2.6; d > 0.3; d -= 0.08) if (this.within(k, p.x + dx * d - o.x, p.y + dy * d - o.y, 0)) return d; return 0.3; }
  /** the spot the stick is pointing a hand at */
  spot(c: Climb, k: 0 | 1, ix: number, iy: number) { const m = Math.sqrt(ix * ix + iy * iy) || 1, p = this.origin(c, k), d = this.range(c, k, ix / m, iy / m) * sat((Math.min(m, 1) - 0.2) / 0.78); return { x: p.x + (ix / m) * d, y: p.y + (iy / m) * d }; }
  /** the stick that would put a hand on a spot */
  stickTo(c: Climb, k: 0 | 1, x: number, y: number) { const p = this.origin(c, k), dx = x - p.x, dy = y - p.y, d = Math.sqrt(dx * dx + dy * dy); if (d < 1e-3) return { x: 0, y: 0 }; const m = Math.max(0.32, Math.min(1, 0.2 + (d / this.range(c, k, dx / d, dy / d)) * 0.78)); return { x: (dx / d) * m, y: (dy / d) * m }; }
  /** What a hand grips if the stick is let go right here: the nearest hold to where it points, or failing that the last one it passed on the way there. */
  under(c: Climb, k: 0 | 1, ix: number, iy: number): Hold | null {
    const me = c.hands[k], held = this.anchorOf(c, k), own = me.s === H.On ? me.h : me.from, P = this.origin(c, k), A = this.spot(c, k, ix, iy), m = Math.sqrt(ix * ix + iy * iy) || 1, dx = ix / m, dy = iy / m; let best: Hold | null = null, bs = GRAB; if (!held) return null;
    const lo = Math.min(A.y, P.y) - GRAB * 1.3; this.wall.near(lo, 0, Math.max(A.y, P.y) + GRAB * 1.3 - lo, h => {
      if (this.gone(c, h) || (h.i === me.off && me.offT > 0)) return; const x = h.x - A.x, y = h.y - A.y, past = x * dx + y * dy, along = past < 0 && h.i !== own ? past * 0.28 : past * 0.85, cross = Math.abs(x * dy - y * dx) * 1.1, ex = h.x - held.x, ey = h.y - held.y; let s = Math.sqrt(along * along + cross * cross); if (s > GRAB || (h.i !== own && (h.x - P.x) * dx + (h.y - P.y) * dy < 0.08)) return;
      if (h.i !== own && !this.within(k, ex, ey, h.z - held.z)) return; if (h.i === held.i) { if (!KINDS[h.kind].big) return; s += 0.1; } if (h.i === own) s += 0.12; if (s < bs) { bs = s; best = h; }
    }); return best;
  }
  /** The furthest useful hold for a hand on the wall in one direction, within what the other arm allows. far looks at what a jump could reach. */
  pick(c: Climb, k: 0 | 1, ix: number, iy: number, far = false): Hold | null {
    const b = c.b, me = c.hands[k], ot = c.hands[1 - k], side = SIDE[k], m = Math.sqrt(ix * ix + iy * iy), dx = m > 0.25 ? ix / m : 0, dy = m > 0.25 ? iy / m : 1, rx = b.x + side * 0.1, ry = b.y + HIP + SH + 0.05, held = ot.h >= 0 ? this.wall.holds[ot.h] : null, now = me.h;
    const from = now >= 0 ? this.wall.holds[now] : null, was = from ? (from.x - rx) * dx + (from.y - ry) * dy : -0.25; let best: Hold | null = null, bs = -1e9;
    this.wall.near(ry, 1.9, far ? 2.9 : 1.75, h => {
      if (h.i === now || this.gone(c, h)) return; const vx = h.x - rx, vy = h.y - ry, along = vx * dx + vy * dy, cross = Math.abs(vx * dy - vy * dx); if (along < was + 0.07 || cross > 0.35 + Math.abs(along) * 1.1) return; let s = along - cross * 0.85;
      if (held) {
        const ex = h.x - held.x, ey = h.y - held.y, ez = h.z - held.z; if (far) { const hor = Math.sqrt(ex * ex + ez * ez * 0.7), q = (hor / 1.35) ** 2 + (ey > 0 ? ey / 1.16 : ey / 1.3) ** 2; if (q <= 1 || ey > 2.05 || Math.abs(ex) > 1.7) return; } else if (!this.within(k, ex, ey, ez)) return;
        if (h.i === held.i) { if (!KINDS[h.kind].big) return; s -= 0.3; } const over = -ex * side - 0.12; if (over > 0) s -= over * 0.9; // crossing over is allowed, but not by accident
      } else if (Math.sqrt(vx * vx + vy * vy) > 1) return;
      if (h.i === me.off) s -= 0.4; s -= (KINDS[h.kind].tire - 1) * 0.05; if (s > bs) { bs = s; best = h; }
    }); return best;
  }
  /** The best hold for a hand that is not on the wall yet. */
  snatch(c: Climb, k: 0 | 1, ix: number, iy: number, r: number, low: number): Hold | null {
    const b = c.b, sx = b.x + SIDE[k] * HALF * 0.6, sy = b.y + HIP + SH, m = Math.sqrt(ix * ix + iy * iy), me = c.hands[k], o = c.hands[1 - k]; let best: Hold | null = null, bs = 1e9;
    this.wall.near(sy, r + 0.1, r + 0.1, h => { if (h.y < b.y + low || this.gone(c, h) || ((h.i === me.off || h.i === o.off) && (me.offT > 0 || o.offT > 0))) return; if (b.s === S.Leap && b.vy > 0.6 && h.y < c.base + 0.12 && iy > -0.3) return; if (o.s === H.On && o.h === h.i && !KINDS[h.kind].big) return; const x = h.x - sx, y = h.y - sy, z = (h.z - b.z) * 0.6, d = Math.sqrt(x * x + y * y + z * z); if (d > r || Math.abs(h.z - b.z) > 1.25) return; const s = d - (m > 0.25 ? ((x * ix + y * iy) / m) * 0.6 : y * 0.3) + (KINDS[h.kind].tire - 1) * 0.04; if (s < bs) { bs = s; best = h; } }); return best;
  }
  /** What every thumb would do right now. Changes nothing. */
  peek(c: Climb, i: Press): Peek {
    const o: Peek = { hands: [null, null], far: null, jump: '', slide: '', grab: '' }, b = c.b, q = c.hands; if (b.s === S.Out || b.s === S.Climb || b.s === S.Vault) return o; const at = (k: 0 | 1) => (q[k].was || q[k].buf > 0 ? [q[k].ax, q[k].ay] : [0, 0]) as [number, number];
    if (b.s === S.Rock) { const lip = q.some(h => h.s === H.On && this.wall.holds[h.h].kind === 'lip'); for (const k of [0, 1] as const) o.hands[k] = q[k].s === H.Moving ? this.wall.holds[q[k].h] : q[k].s === H.Reach ? this.under(c, k, q[k].ax, q[k].ay) : q[1 - k].s === H.On && !c.load ? this.pick(c, k, 0, 1) : null; if (c.load || (!o.hands[0] && !o.hands[1])) o.far = this.goal(c, i); o.jump = lip ? 'climb up' : c.load > 0 ? 'let go' : 'wind up'; return o; }
    if (b.s === S.Leap || b.s === S.Air) { for (const k of [0, 1] as const) o.hands[k] = this.snatch(c, k, ...at(k), 0.8, 0.5); return o; }
    if (b.s === S.Rope) { for (const k of [0, 1] as const) o.hands[k] = this.snatch(c, k, ...at(k), 0.88, 0.5); o.jump = 'kick off'; o.slide = 'lower'; return o; }
    if (b.s !== S.Bar) for (const k of [0, 1] as const) if (k || this.facing(c)) o.hands[k] = this.snatch(c, k, ...at(k), 0.98, 0.6); const p = this.mover.peek(b, { x: i.lx, z: -i.ly, jump: false, slide: false, grab: false, dash: false }); o.jump = p.jump; o.slide = p.slide; if (!o.hands[0] && !o.hands[1]) o.grab = p.grab; return o;
  }
  /** walked up to the rock and still pushing: now the left stick is a hand as well */
  private facing(c: Climb) { const b = c.b, q = c.hands[0]; return !b.on || (b.vx * b.vx + b.vz * b.vz < 0.8 && q.ay > 0.35 && b.z - this.wall.z(b.x, b.y + 1.2) < 0.75); }
  /** which way a jump goes: where a stick points, or where the thumb on Jump has been dragged */
  private point(c: Climb, i: Press) { const x = i.lx + i.rx, y = i.ly + i.ry, m = Math.sqrt(x * x + y * y); return m > 0.3 ? { x: x / Math.max(1, m), y: y / Math.max(1, m) } : null; }
  /** the hold a jump would be for */
  private goal(c: Climb, i: Press): Hold | null { const p = this.point(c, i) ?? { x: 0, y: 1 }; let o: Hold | null = null; for (const k of [0, 1] as const) { const f = this.pick(c, k, p.x, p.y, true); if (f && (!o || f.y > o.y)) o = f; } return o; }

  // ------------------------------------------------------------------ taking hold and letting go
  private free(c: Climb) { for (const h of c.hands) { if (h.s === H.On) { h.off = h.h; h.offT = 0.55; } h.s = H.Free; h.h = h.from = -1; h.t = 0; } }
  private take(c: Climb, k: 0 | 1, h: Hold, v: number) {
    const q = c.hands[k]; q.s = H.On; q.h = h.i; q.from = -1; q.t = 0; q.buf = 0; q.x = h.x; q.y = h.y; q.z = h.z; if (v > 2) q.pump = Math.min(0.92, q.pump + (v - 2) * 0.04 * KINDS[h.kind].tire); this.say(c, h.kind === 'bell' ? 'bell' : v > 1.2 ? 'catch' : 'hold', v, k, h.i); if (h.kind === 'bell' && !c.topped) { c.topped = true; this.say(c, 'top'); }
  }
  private board(c: Climb, k: 0 | 1, h: Hold) { const b = c.b, v = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz); b.s = S.Rock; b.t = 0; b.on = 0; b.h = 1.5; c.load = 0; c.rope = 0; c.idle = 0; this.take(c, k, h, Math.max(v, 0)); }
  private fly(c: Climb, kind = 1) { const b = c.b; this.free(c); c.base = -99; b.s = S.Leap; b.t = 0; b.on = 0; b.kind = kind; b.v0 = Math.max(0, b.vy); b.ay = b.y; b.side = 1; c.load = 0; c.rope = this.rig(c) ? Math.max(1.1, this.stretch(c) + 0.35) : 0; }

  // ------------------------------------------------------------------ on the rock
  private rock(c: Climb, i: Press, dt: number) {
    const b = c.b, W = this.wall, L = c.hands[0], R = c.hands[1], T = this.mover.tun;
    // thumbs
    for (const k of [0, 1] as const) {
      const q = c.hands[k], o = c.hands[1 - k]; if (q.s === H.Moving) continue; const wind = i.jump || c.load > 0;
      if (q.was) {
        if (wind) continue; // while winding up, a stick aims the jump
        if (q.s === H.Free) { q.s = H.Reach; q.t = 0; if (q.from < 0) { q.x = b.x + SIDE[k] * 0.3; q.y = b.y + HIP + 0.2; q.z = b.z; } } else if (q.s === H.On) {
          if (W.holds[q.h].kind === 'lip' && q.t > 0.05 && q.ay > 0.4) continue; if (o.s === H.Moving) continue; // the other hand is nearly there
          if (o.s !== H.On) { if ((q.last += dt) < GRACE) continue; this.say(c, 'slip', 2, k, q.h); this.fly(c, 0); b.let = 0.45; b.vz = 0.7; return; } // that was the only hand
          q.from = q.h; q.h = -1; q.s = H.Reach; q.t = 0; this.say(c, 'reach', 0, k, q.from); }
      } else if (q.s === H.Reach || (q.s === H.Free && q.buf > 0)) { const h = this.under(c, k, q.ax, q.ay) ?? (q.s === H.Free ? this.snatch(c, k, q.ax, q.ay, 0.95, 0.3) : null); if (h && o.s !== H.Reach) { q.s = H.Moving; q.h = h.i; q.t = 0; q.buf = 0; } else if (q.s === H.Reach && o.s !== H.Reach) { q.s = H.Free; q.h = q.from = -1; q.buf = 0; this.say(c, 'none', 0, k); } }
    }
    if (i.slide && !c.ps) { b.vx *= 0.5; b.vy = Math.min(b.vy, 0); b.vz = 0.8; this.fly(c, 0); b.let = 0.45; this.say(c, 'drop'); return; }
    const n0 = this.count(c), lips = c.hands.filter(h => h.s === H.On && W.holds[h.h].kind === 'lip'), up = [L, R].some(q => q.was && q.ay > 0.4); if (lips.length && ((i.jump && !c.pj) || (up && lips.some(h => h.t > 0.05) && (lips.length === 2 || (L.s !== H.Moving && R.s !== H.Moving)))) && this.mantle(c, W.holds[lips[0].h])) return;
    if (i.jump && n0 && !lips.length) { const p = this.point(c, i); c.load = Math.min(1, Math.max(0.22, c.load + dt / 0.4)); c.jx = p ? p.x : 0; c.jy = p ? p.y : 0; if (!p) { const g = this.goal(c, i); if (g) { const x = g.x - b.x, y = g.y - b.y - HIP - SH, l = Math.sqrt(x * x + y * y); c.jx = x / l; c.jy = y / l; } } } else if (c.load > 0) { if (!i.jump && n0) { this.launch(c, n0); return; } c.load = 0; }

    // where the body would like to be: under the hands, leaning with the stick, close enough for the reaching arm
    const to = c.hands.map((q, k) => { if (q.s === H.Free) return null; if (q.s !== H.Reach) return W.holds[q.h]; const h = this.under(c, k as 0 | 1, q.ax, q.ay); if (h) return h; const p = this.spot(c, k as 0 | 1, q.ax, q.ay); return { ...p, z: W.z(p.x, p.y) + 0.1 }; }), live = c.load > 0 ? { x: c.jx, y: c.jy } : L.s === H.Reach ? { x: L.ax, y: L.ay } : R.s === H.Reach ? { x: R.ax, y: R.ay } : { x: 0, y: 0 };
    let ax = 0, ay = 0, aw = 0, n = 0; for (const k of [0, 1]) { const q = c.hands[k], h = to[k], w = q.s === H.On ? 1 : h ? 0.45 * sat(q.t / 0.1) : 0; if (!w || !h) continue; ax += h.x * w; ay += h.y * w; aw += w; if (q.s === H.On) n++; } if (!n) { this.fly(c, 0); this.say(c, 'slip'); return; } ax /= aw; ay /= aw;
    const lean = W.lean(b.x, b.y + HIP), grip = clamp(1.05 - lean * 1.1, 0.12, 1), foot = n === 2 ? Math.max(grip, 0.75) : grip; let d = 0.84 - 0.2 * Math.max(0, live.y) + 0.24 * Math.max(0, -live.y); if (n === 1 && L.s < H.Moving && R.s < H.Moving) d = Math.max(d, 0.94); d = lerp(d, 1.12, c.load);
    let tx = ax + live.x * (n === 2 ? 0.24 : 0.14), ty = ay - d; for (const k of [0, 1] as const) { const q = c.hands[k], h = to[k]; if (q.s < H.Moving || !h) continue; const ex = h.x - (tx + SIDE[k] * HALF), ey = h.y - (ty + SH), ez = h.z - W.z(b.x, ty + SH) - 0.3, e = Math.sqrt(ex * ex + ey * ey + ez * ez), far = e - ARM * 0.93; if (far > 0) { tx += (ex / e) * far; ty += (ey / e) * far; } }
    const px = b.x, py = b.y + HIP, tz = Math.max(W.z(px, py), W.z(px, py + 0.45) - 0.12) + 0.3 + 0.1 * (1 - grip); const kx = lerp(13, 105, foot), cx = 2 * lerp(0.1, 0.92, foot) * Math.sqrt(kx), ky = n === 2 ? 120 : 100, cy = 1.8 * Math.sqrt(ky);
    b.vx += clamp((tx - px) * kx - b.vx * cx + (n === 1 ? live.x * 5 * (1 - foot) : 0), -34, 34) * dt; b.vy += clamp((ty - py) * ky - b.vy * cy, -30, n === 2 ? 32 : 25) * dt; b.vz += clamp((tz - b.z) * 70 - b.vz * 15, -30, 30) * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    const tip = this.tilt(b); for (let it = 0; it < 2; it++) { for (const k of [0, 1] as const) { const q = c.hands[k]; if (q.s !== H.On) continue; const ex = q.x - (b.x + SIDE[k] * HALF), ey = q.y - (b.y + HIP + SH), ez = q.z - b.z - tip, e = Math.sqrt(ex * ex + ey * ey + ez * ez); if (e > ARM) { const f = (e - ARM) / e, out = -(b.vx * ex + b.vy * ey + b.vz * ez) / e; b.x += ex * f; b.y += ey * f; b.z += ez * f; if (out > 0) { b.vx += (ex / e) * out; b.vy += (ey / e) * out; b.vz += (ez / e) * out; } } } this.push(b, 0.2); }
    const floor = this.world.floor(b.x, b.z, b.y + 0.5, 0.9, hit); let stood = false; if (floor > -1e8 && b.y <= floor + 0.02) { b.y = floor; b.vy = Math.max(0, b.vy); stood = true; if (L.s !== H.Moving && R.s !== H.Moving && ((L.was && L.ay < -0.5) || (R.was && R.ay < -0.5))) { this.free(c); b.s = S.Run; b.t = 0; b.on = 1; b.vx *= 0.3; b.vz = 0; return; } }
    b.yaw = Math.PI; b.floor = floor > -1e8 ? floor : b.y - 9;

    // a hand on its way
    for (const k of [0, 1] as const) { const q = c.hands[k], h = to[k]; if (q.s < H.Moving || !h) continue; const ex = h.x - q.x, ey = h.y - q.y, ez = h.z - q.z, e = Math.sqrt(ex * ex + ey * ey + ez * ez), go = Math.min(e, (5.5 + q.t * 9) * dt); if (e > 1e-6) { q.x += (ex / e) * go; q.y += (ey / e) * go; q.z += (ez / e) * go; }
      const sx = b.x + SIDE[k] * HALF, sy = b.y + HIP + SH, rx = q.x - sx, ry = q.y - sy, rz = q.z - b.z - tip, r = Math.sqrt(rx * rx + ry * ry + rz * rz), arm = ARM + 0.05; if (r > arm) { q.x = sx + (rx / r) * arm; q.y = sy + (ry / r) * arm; q.z = b.z + tip + (rz / r) * arm; }
      if (q.s === H.Reach) continue; const goal = W.holds[q.h];
      if (Math.sqrt((h.x - q.x) ** 2 + (h.y - q.y) ** 2 + (h.z - q.z) ** 2) < 0.07 && !this.gone(c, goal)) { this.take(c, k, goal, 0); c.idle = 0; } else if (q.t > 0.8 || this.gone(c, goal)) { const f = q.from; if (f >= 0 && !this.gone(c, W.holds[f])) { q.h = f; q.from = -1; q.t = 0.3; } else { q.s = H.Free; q.h = -1; } this.say(c, 'none', 0, k); } }

    // arms tire: one hand more than two, small holds more than big, steep rock more than slabs
    c.idle += dt; const steep = clamp(1 + lean * 1.1, 0.35, 2.4), rest = n === 2 && c.idle > 0.35 && steep < 1.25 && c.load === 0;
    for (const k of [0, 1] as const) { const q = c.hands[k]; if (q.s !== H.On) continue; const h = W.holds[q.h], kd = KINDS[h.kind]; q.pump = clamp(q.pump + dt * (stood ? -0.6 : rest && kd.tire < 0.8 ? -0.14 : 0.072 * kd.tire * steep * (n === 1 ? 1 : 0.42) * (c.load > 0 ? 1.6 : 1)), 0, 1);
      if (h.kind === 'loose') { const was = c.weight[h.i] ?? 0, t = (c.weight[h.i] = was + dt); if (was === 0 || (was < 1 && t >= 1)) this.say(c, 'crack', t, k, h.i); if (t > LOOSE) { c.broke = [...c.broke, h.i]; this.say(c, 'break', 0, k, h.i); q.s = H.Free; q.h = -1; q.t = 0; continue; } }
      if (q.pump >= 1) { q.s = H.Free; q.off = h.i; q.offT = 0.8; q.h = -1; q.t = 0; q.pump = 0.86; this.say(c, 'slip', 1, k, h.i); } }
    if (!this.count(c) && L.s !== H.Moving && R.s !== H.Moving) this.fly(c, 0); if (b.s === S.Rock && c.hands.some(h => h.s === H.Reach)) c.idle = 0;
  }
  /** up and over the edge of a ledge, with the running engine's own climb */
  private mantle(c: Climb, h: Hold): boolean {
    const b = c.b, w = this.world, top = w.floor(h.x, h.z - 0.35, h.y + 0.4, 0.8, hit); if (top < -1e8) return false; const o: Ahead = { d: 0, h: top - b.y, depth: 1, far: 0, box: hit.box, pipe: -1, nx: 0, nz: 1, grip: true, x: b.x, z: h.z - 0.02 }, was = { ...b }; b.x = clamp(b.x, h.x - 0.25, h.x + 0.25); o.x = b.x; if (!this.mover.startClimb(b, o, this.mover.tun, 2)) { Object.assign(b, was); return false; }
    b.kind = o.h > 1.25 ? 2 : 0; b.T = lerp(0.3, 0.62, sat(o.h / 1.9)); this.free(c); c.load = 0; c.rope = 0; this.say(c, 'climb', o.h); return true;
  }
  /** how far the shoulders lean in over the hips, to lie along the rock */
  tilt(b: Body) { const y = b.y + HIP; return clamp(this.wall.z(b.x, y + SH) + 0.27 - b.z, -0.36, 0.3); }
  private launch(c: Climb, n: number) {
    const b = c.b, m = Math.sqrt(c.jx * c.jx + c.jy * c.jy), tired = Math.max(c.hands[0].pump, c.hands[1].pump); let dx = m > 0.25 ? c.jx : 0, dy = m > 0.25 ? Math.max(c.jy, 0.42) : 1; const l = Math.sqrt(dx * dx + dy * dy); dx /= l; dy /= l; const v = lerp(3.3, 6.6, c.load) * (n === 2 ? 1 : 0.84) * (1 - tired * 0.18);
    b.vx = dx * v * 0.82 + b.vx * 0.5; b.vy = dy * v; b.vz = 0.2 + b.vy * Math.max(0, this.wall.lean(b.x, b.y + HIP + 0.3)); // off along the rock, not into it
    const load = c.load, base = Math.max(...c.hands.map(h => (h.s === H.On ? h.y : -99))); this.fly(c); c.base = base; for (const h of c.hands) h.buf = 0; /* the push that aimed the jump was not a reach */ this.say(c, 'leap', load);
  }
  /** keep the hips and chest out of the rock */
  private push(b: Body, r: number) { for (const h of [0.35, HIP, HIP + SH]) if (this.world.ball(b.x, b.y + h, b.z, r, hit, -1, -1) && hit.pipe < 0) { const g = Math.min(hit.d, 0.12); b.x += hit.nx * g; b.y += hit.ny * g; b.z += hit.nz * g; const v = b.vx * hit.nx + b.vy * hit.ny + b.vz * hit.nz; if (v < 0) { b.vx -= hit.nx * v; b.vy -= hit.ny * v; b.vz -= hit.nz * v; } } }

  // ------------------------------------------------------------------ in the air
  /** a hand whose stick has just been let go takes whatever is in front of it */
  private catch(c: Climb, r: number, left = true): boolean {
    let got = false; const b = c.b; if (b.s === S.Leap && b.kind === 0 && b.let > 0) return false; for (const k of [0, 1] as const) { const q = c.hands[k]; if (q.s === H.On || q.buf <= 0 || (!k && !left)) continue; const h = this.snatch(c, k, q.ax, q.ay, r, 0.45); if (!h) continue; if (got) this.take(c, k, h, 0); else this.board(c, k, h); got = true; } return got;
  }
  private leap(c: Climb, i: Press, dt: number) {
    const b = c.b, W = this.wall; b.vy = Math.max(-16, b.vy - G * dt); const [L, R] = c.hands, sx = clamp(i.lx + i.rx, -1, 1), hot = L.buf > 0 || R.buf > 0; b.vx += sx * 2.4 * dt; const face = Math.max(W.z(b.x, b.y + HIP + SH), W.z(b.x, b.y + HIP)) + 0.36, gap = b.z - face; const cling = gap <= 0 || b.vy > -1 || ((L.was || R.was || hot) && b.vy > -6); // falling with nothing pressed is a clean fall, not a slide back in under an overhang
    if (cling && Math.abs(gap) < 1.1) b.vz += (-gap * 38 - (b.vz - W.lean(b.x, b.y + HIP + 0.3) * b.vy) * 10) * dt; else b.vz *= 1 - dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; this.push(b, 0.2); b.x = clamp(b.x, W.x0 + 0.6, W.x1 - 0.6); b.yaw = Math.PI; if (this.catch(c, 0.8)) return;
    if (hot && b.let <= 0 && this.mover.airGrab(b, this.mover.tun, false)) { c.rope = 0; this.free(c); return; } b.let = Math.max(0, b.let - dt);
    const f = this.world.floor(b.x, b.z, b.y + 0.35, 0.4, hit); b.floor = Math.max(-20, this.world.floor(b.x, b.z, b.y + 0.4, 12, hit)); if (b.vy <= 0 && f > -1e8 && b.y <= f + 0.03) { b.y = f + 0.02; b.s = S.Air; b.kind = 1; b.v0 = 0; c.rope = 0; return; } this.tether(c);
  }
  private afoot(c: Climb, i: Press, dt: number) {
    const b = c.b, up = !b.on && b.s !== S.Climb && b.s !== S.Vault, [L, R] = c.hands, was = b.on; if (b.s === S.Out) { b.vy = toward(b.vy, 0.2, dt * 4); b.y += b.vy * dt; return; }
    if (b.s === S.Air || b.s === S.Wall) { if (this.catch(c, 0.82)) return; } else if ((b.s === S.Pole || b.s === S.Run || b.s === S.Cut || b.s === S.Land || b.s === S.Hang) && this.catch(c, up ? 0.9 : 0.98, b.s === S.Hang || (!!b.on && this.facing(c)))) return;
    const pole = b.s === S.Pole && !i.jump; if (b.s === S.Pole) b.p = toward(headingOf(sin(b.p), cos(b.p)), 0, dt * 7); this.mover.step(b, { x: pole ? -sin(b.p) * i.ly : i.lx, z: pole ? -cos(b.p) * i.ly : -i.ly, jump: i.jump, slide: i.slide, grab: b.s === S.Bar || R.was || R.buf > 0 || (!b.on && b.s === S.Air && L.buf > 0), dash: false }, dt);
    this.fence(b);
    if (b.s === S.Air) { if (was || !c.rope) c.rope = this.rig(c) ? Math.max(1.1, this.stretch(c) + 0.5) : 0; this.tether(c); } else c.rope = 0; // off a ledge: the rope is there as well
  }

  /** the rock ends at its sides, and there is nothing to see far out in front */
  private fence(b: Body) { const W = this.wall, x = clamp(b.x, W.x0 + 0.6, W.x1 - 0.6), z = Math.min(b.z, W.start.z + 9); if (x !== b.x) { b.x = x; b.vx = 0; } if (z !== b.z) { b.z = z; b.vz = 0; } }

  // ------------------------------------------------------------------ the rope
  private anchor(c: Climb) { const W = this.wall; if (this.safety === 'top') { const l = W.holds[W.holds.length - 1]; return { x: l.x, y: W.top + 1.4, z: l.z + 0.4 }; } return this.safety === 'lead' && c.clip >= 0 ? W.bolts[c.clip] : null; }
  private rig(c: Climb) { return !!this.anchor(c); }
  rope(c: Climb) { return this.anchor(c); }
  private stretch(c: Climb) { const a = this.anchor(c)!, b = c.b; return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y - HIP) ** 2 + (a.z - b.z) ** 2); }
  private clip(c: Climb) { if (this.safety !== 'lead') return; const B = this.wall.bolts, b = c.b, s = c.clip; for (let j = c.clip + 1; j < Math.min(B.length, c.clip + 6); j++) if (b.y + HIP + 0.75 >= B[j].y && Math.abs(b.x - B[j].x) < 1.9 && b.y < B[j].y + 2) c.clip = j; if (c.clip !== s) this.say(c, 'clip', c.clip); }
  private tether(c: Climb) { const a = this.anchor(c), b = c.b; if (!a) return; const d = this.stretch(c); if (b.vy > -1.5) { c.rope = Math.max(c.rope, d + 0.35); return; } if (d <= c.rope || b.y + HIP > a.y) return; b.s = S.Rope; b.t = 0; c.falls++; this.say(c, 'rope', -b.vy); }
  private dangle(c: Climb, i: Press, dt: number) {
    const b = c.b, a = this.anchor(c); if (!a) { this.fly(c, 0); return; } const ex = a.x - b.x, ey = a.y - b.y - HIP, ez = a.z - b.z, d = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1, over = d - c.rope, ix = clamp(i.lx + i.rx, -1, 1), iy = clamp(i.ly + i.ry, -1, 1); b.vy -= G * dt; b.vx += ix * 4.2 * dt;
    if (over > 0) { const v = -(b.vx * ex + b.vy * ey + b.vz * ez) / d, f = Math.max(0, over * 95 + v * 11) * dt; b.vx += (ex / d) * f; b.vy += (ey / d) * f; b.vz += (ez / d) * f; } const k = 1 - 0.7 * dt; b.vx *= k; b.vz *= k; if (iy > 0.3) c.rope = Math.max(0.55, c.rope - 2.3 * iy * dt); else if (iy < -0.4 || i.slide) c.rope += 2.6 * dt;
    if (i.jump && !c.pj) { b.vz += 2.6; b.vy += 0.8; this.say(c, 'kick', 2); } const oz = b.z; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; this.push(b, 0.24); if (b.z !== oz + b.vz * dt) b.vx *= 1 - 2.5 * dt; b.yaw = Math.PI; b.x = clamp(b.x, this.wall.x0 + 0.6, this.wall.x1 - 0.6);
    if (b.t > 0.12 && this.catch(c, 0.9)) return; const f = this.world.floor(b.x, b.z, b.y + 0.4, 0.6, hit); b.floor = b.y - 9; if (f > -1e8 && b.y <= f + 0.02) { b.y = f; b.on = 1; b.vy = 0; b.vx *= 0.5; b.vz = 0; b.s = S.Run; b.t = 0; c.rope = 0; }
  }
}
/** four stick numbers in steps of a thirtieth, and two buttons */
export const packPress = (i: Press) => { const q = (v: number) => Math.round(clamp(v, -1, 1) * 30) + 32; return (q(i.lx) << 20) | (q(i.ly) << 14) | (q(i.rx) << 8) | (q(i.ry) << 2) | +i.jump | (+i.slide << 1); };
export const unpackPress = (n: number): Press => { const q = (at: number) => (((n >> at) & 63) - 32) / 30; return { lx: q(20), ly: q(14), rx: q(8), ry: q(2), jump: !!(n & 1), slide: !!(n & 2) }; };
