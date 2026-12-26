// The computer's drivers. They steer and use the pedals like anybody else, on the same cars.
import { hands, SIDE, type Car, type Hands } from './car';
import { clamp, dice, smooth, turn } from './num';
import { shove } from './specs';
import { pace, type Track } from './track';
export interface Level { id: string; name: string; about: string; /** share of the tyres they dare to use */ grip: number; /** share of what the tyres hold in a corner */ turn: number; /** share of the engine */ gas: number; /** how often they get a corner wrong */ slips: number; /** how boldly they pass */ bold: number }
export const LEVELS: Level[] = [
  { id: 'easy', name: 'Rookie', about: 'Brakes early, leaves the door open.', grip: 0.74, turn: 0.55, gas: 0.9, slips: 0.1, bold: 0.4 },
  { id: 'mid', name: 'Club', about: 'Quick in the easy parts. Can be hurried into mistakes.', grip: 0.84, turn: 0.63, gas: 0.96, slips: 0.05, bold: 0.65 },
  { id: 'hard', name: 'Pro', about: 'Tidy, fast, and takes the inside if you give it away.', grip: 0.92, turn: 0.71, gas: 1, slips: 0.02, bold: 0.85 },
  { id: 'max', name: 'Legend', about: 'On the limit everywhere. You will need a perfect lap.', grip: 0.97, turn: 0.79, gas: 1, slips: 0.005, bold: 1 },
];
const inv = (a: number) => { a = clamp(a, 0, 0.995); return 1 - Math.sqrt(1 - a) * 0.98 - (1 - a) * 0.02 + a * 0.02; };
export class Bot {
  readonly h: Hands = hands(); /** held back or let go a little, to keep a race together */ ease = 1; plan: Float32Array; shift = 0; private want = 0; private rnd; private late = 1; private corner = -1; stuck = 0; private back = 0; readonly g: number;
  constructor(readonly car: Car, readonly T: Track, readonly L: Level, seed: number, wet: number, /** 1 is this level's own speed; a little either side makes a field */ form = 1) {
    this.rnd = dice(seed * 977 + 13); const s = car.s, w = 1 - wet * 0.25, gr = L.grip * form * w, side = s.grip * SIDE * L.turn * form * w; this.g = s.grip * SIDE * 9.81 * 0.985 * w; this.plan = pace(T, 9.81 * side, s.down / s.mass * side, s.grip * 9.4 * gr * 0.93, v => Math.max(0.3, shove(s, v, w) * L.gas * 0.96), 110); this.shift = 0;
  }
  /** think: called sixty times a second */
  think(dt: number, others: Car[], racing: boolean) {
    const { car: c, T, h, L } = this, o = c.spot, v = Math.max(0, c.v); h.up = h.down = false; h.hand = false; if (!racing) { h.gas = 0; h.brake = 1; h.steer = 0; return h; }
    // who is about
    let lim = 200, wantShift = this.want, danger = false; const myLat = o.lat, ahead = Math.max(10, v * 1.5); let lo = -9, hi = 9; for (const q of others) { if (q === c) continue; const d = T.gap(o.s, q.spot.s), /* how much room the two of them take, side by side and nose to tail */ B = c.s.box, Q = q.s.box, wide = B[0] + Q[0] + 0.4, long = (B[4] - B[3] + Q[4] - Q[3]) / 2 + 0.6; if (d > -long - 0.3 && d < long) { const side = q.spot.lat - myLat; if (Math.abs(side) < wide * 2) { if (side > 0) hi = Math.min(hi, q.spot.lat - wide - 0.05); else lo = Math.max(lo, q.spot.lat + wide + 0.05); } } else if (d > 0 && d < ahead) { const dv = v - q.v, line = T.at(T.line, o.s + d), hisSide = q.spot.lat, clash = Math.abs(hisSide - (line + this.shift)) < wide - 0.1; if (clash && dv > -1) { const room = T.hw - B[0] - 0.1, leftGap = room - hisSide, rightGap = room + hisSide, bend = T.at(T.lineBend, o.s + d + 20), pref = (leftGap - rightGap) * 0.6 + Math.sign(bend) * 1.2 * smooth(0.004, 0.012, Math.abs(bend)) + (this.want > 0 ? 0.8 : this.want < 0 ? -0.8 : 0), can = Math.max(leftGap, rightGap) > wide - 0.1 + (1 - L.bold) * 1.2; if (can) wantShift = pref > 0 && leftGap > wide - 0.1 || rightGap <= wide - 0.1 ? hisSide + wide - line : hisSide - wide - line; danger = true; const close = d - long - 0.2 - Math.max(0, dv) * 0.45; if (Math.abs(q.spot.lat - myLat) < wide - 0.35) lim = Math.min(lim, Math.max(4, q.v + close * 1.1)); } } }
    if (!danger) wantShift *= Math.exp(-dt * 0.5); this.want = wantShift; this.shift += clamp(this.want - this.shift, -dt * (2 + v * 0.05), dt * (2 + v * 0.05));
    // where to look
    const soon = o.lat + (c.vx * T.tz[o.i] - c.vz * T.tx[o.i]) * 0.35, Lh = 5 + v * 0.34, room = T.hw - 1.0, mid = o.s + v * 0.1; let lat = clamp(T.at(T.line, mid) + this.shift, -room, room); if (lo > hi) lat = (lo + hi) / 2; else lat = clamp(lat, lo, hi); lat = clamp(lat, -room, room); const lineTurn = (T.at(T.line, mid + 4) - T.at(T.line, mid - 4)) / 8, p = T.place(mid, 0), dir = turn(p.yaw + Math.atan(lineTurn) - Math.atan2(c.vx + c.fx, c.vz + c.fz)), err = clamp(lat - o.lat, -4, 4), k = T.at(T.lineBend, o.s + v * 0.14) + 1.9 * clamp(dir, -0.6, 0.6) / Lh + err / (Lh * Lh) - /* about to swing past the edge: straighten sooner */ Math.sign(soon) * Math.max(0, Math.abs(soon) - (T.hw - 1.5)) * 4.5 / (Lh * Lh), off = k, need = k * v * v, hold = this.g + c.s.down / c.s.mass * v * v * c.s.grip * SIDE, base = c.base, low = c.s.lock * smooth(24, 3, v), reach = Math.max(low, Math.atan(c.s.peak * (1 - c.wet * 0.12) * 1.14)), f = smooth(2.5, 7, v), slip = Math.sign(need) * inv(Math.abs(need) / hold) * c.s.peak, yawErr = k * v - c.ay; h.steer = clamp((f * (slip + yawErr * 0.07) + (1 - f) * k * base * 1.1) / reach, -1, 1);
    // how fast
    const here = Math.floor(o.s / T.ds) % T.n, ci = Math.floor((o.s + v * 1.2) / 120); if (ci !== this.corner) { this.corner = ci; this.late = this.rnd() < L.slips ? 1.05 : 1 - this.rnd() * 0.02; } let tv = this.plan[(here + Math.round(v * 0.12 / T.ds)) % T.n] * this.late * this.ease; const off2 = Math.abs(this.shift) * Math.abs(T.lineBend[here]) * 8; tv = Math.min(tv * (1 - Math.min(0.14, off2 * 0.3)), lim); const wide = Math.abs(h.steer) > 0.9 ? err * Math.sign(k) : 0; if (wide > 0.3) tv *= 1 - Math.min(0.3, (wide - 0.3) * 0.09); if (o.kind >= 2) tv = Math.min(tv, Math.max(14, tv * 0.75)); const e = tv - v; h.gas = clamp(0.35 + e * 0.7, 0, L.gas) * (1 - 0.55 * smooth(0.12, 0.3, Math.abs(c.slide))); h.brake = clamp(-e * 0.42 - 0.12, 0, 1); if (h.brake > 0) h.gas = 0;
    // stuck: back out
    if (v < 2 && this.back <= 0) { this.stuck += dt; if (this.stuck > 2.2) { this.back = 1.5; this.stuck = 0; } } else if (v > 4) this.stuck = 0; if (this.back > 0) { this.back -= dt; h.gas = 0; h.brake = 1; h.steer = -Math.sign(off) * 0.8; } return h;
  }
}
