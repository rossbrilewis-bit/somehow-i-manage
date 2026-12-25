// One plane and how it flies. Nose, bank and speed are yours; the air decides how quickly the plane follows.
import type { Course } from './course';
import { PI, clamp, ease, near, sat, wrap } from './num';
import { kit, type Fit, type Kit } from './planes';
/** x right, y nose up */
export interface Cmd { x: number; y: number; burn: boolean; brake: boolean; fire: boolean; missile: boolean; /** roll, or with the stick pulled, turn right round */ trick: boolean; flare: boolean }
export const rest = (): Cmd => ({ x: 0, y: 0, burn: false, brake: false, fire: false, missile: false, trick: false, flare: false });
export interface Entry { name: string; plane: string; paint: string; fit: Fit; /** computer pilots: 0 to 1 */ wits: number; team: number; /** which phone flies it; none for a computer pilot */ phone?: number; ace?: boolean; /** flies like this plane, whatever it looks like (fair WiFi games) */ as?: string }
export const SIZE = 5, LOW = 48;
/** seconds from one roll to the next */
export const ROLL = 1.4;
/** How long a roll takes, and the part of it that throws a rocket off: the rocket has to arrive in here. Sooner and you have not moved yet, later and you are nearly level again. The middle of it is a perfect one. */
export const SPIN = 0.62, FROM = 0.05, TO = 0.35, BEST: [number, number] = [0.12, 0.26];
export type Trick = '' | 'roll' | 'flip';
export class Flyer {
  x = 0; y = 0; z = 0; yaw = 0; pitch = 0; roll = 0; v = 0; vx = 0; vy = 0; vz = 0; turning = 0; lift = 0;
  kit: Kit; hp: number; juice: number; burning = false; braking = false; low = 0; alt = 100; draft = 0; surge = 0;
  trick: Trick = ''; tt = 0; dir = 1; private y0 = 0; private p0 = 0; coolTrick = 0;
  heat = 0; jam = false; gunT = 0; firing = false; ammo: number; flares = 2; flareT = 0; missT = 0; target = -1; lock = 0;
  /** seconds until back in the air; 0 is flying */ down = 0; ghost = 0; shake = 0; hurtBy = -1; hurtT = 9; /** when a rocket last hit it */ struck = -99; scrape = 0;
  i = 0; s = 0; lat = 0; lap = 0; /** metres flown along the course in all */ far = 0; done = 0; out = false; place = 1; kills = 0; deaths = 0; off = 0; best = 0; lapAt = 0; rings = 0;
  /** this phone works it out */ local = true; bot: boolean; was: { m: boolean; t: boolean; f: boolean } = { m: false, t: false, f: false };
  get team() { return this.e.team; }
  constructor(public id: number, public e: Entry) { this.kit = kit(e.as ?? e.plane, e.fit); this.hp = this.kit.hp; this.juice = this.kit.tank * 0.45; this.ammo = 0; this.bot = e.phone === undefined; }
  get flying() { return this.down <= 0 && !this.out; }
  /** 0 to 1 */ get health() { return sat(this.hp / this.kit.hp); }
  fx() { return Math.sin(this.yaw) * Math.cos(this.pitch); } fy() { return Math.sin(this.pitch); } fz() { return Math.cos(this.yaw) * Math.cos(this.pitch); }
  aim(yaw: number, pitch: number, v: number) { this.yaw = yaw; this.pitch = pitch; this.v = v; this.vx = this.fx() * v; this.vy = this.fy() * v; this.vz = this.fz() * v; }
  startTrick(c: Cmd, free: boolean) {
    if (this.trick || this.coolTrick > 0) return false; if (free && c.y > 0.5 && Math.abs(c.x) < 0.6) { this.trick = 'flip'; this.y0 = this.yaw; this.p0 = this.pitch; this.coolTrick = 3; } else { this.trick = 'roll'; this.dir = c.x < -0.1 ? -1 : c.x > 0.1 ? 1 : this.dir; this.coolTrick = ROLL; } this.tt = 0; return true;
  }
  /** One step of flight. `boost` nudges the top speed (a tow, or keeping a race close). `free` is a dogfight: no course to follow. */
  fly(c: Cmd, C: Course, dt: number, o: { free: boolean; boost: number; assist: number; drain: boolean }) {
    const K = this.kit, w = this.trick, speedy = clamp(this.v / K.top, 0.5, 1.5);
    this.braking = c.brake && !w; this.burning = c.burn && !this.braking && this.juice > 0; if (this.burning && o.drain) this.juice = Math.max(0, this.juice - 21 * dt); if (this.juice <= 0) this.burning = false;
    // speed
    this.surge = Math.max(0, this.surge - dt); const want = K.top * o.boost * (this.burning ? K.push : this.braking ? 0.56 : 1) * (1 + 0.07 * this.draft) * (this.surge > 0 ? 1.12 : 1) * (this.off > 0.2 ? 0.8 : 1), gap = want - this.v; this.v += gap > 0 ? Math.min(gap, K.acc * (this.burning ? 2.1 : K.glide && this.v > K.top * 0.7 ? 0.35 : 1) * dt) : Math.max(gap, -(this.braking ? 105 : K.glide ? 5 : 34) * dt); this.v -= Math.sin(this.pitch) * (K.glide ? 60 : 13) * dt; if (this.v < K.top * 0.35) this.v = K.top * 0.35;
    // turning
    const rate = K.turn * (this.braking ? 1.95 : this.burning ? 0.74 : 1) * (1.12 - 0.12 * speedy), goal = c.x * rate; this.turning += (goal - this.turning) * near(this.braking ? 8 : 6.2, dt);
    if (w === 'flip') { // half a loop with a roll off the top
      this.tt += dt; const T = 1.25, u = ease(0, T, this.tt), p = this.p0 + (PI - this.p0) * u; if (p < PI / 2) { this.pitch = p; this.yaw = this.y0; this.roll = 0; } else { this.pitch = PI - p; this.yaw = wrap(this.y0 + PI); this.roll = PI * (1 - ease(T * 0.62, T, this.tt)); } if (this.tt >= T) { this.trick = ''; this.pitch = 0; this.roll = 0; this.turning = this.lift = 0; }
    } else {
      this.yaw = wrap(this.yaw - this.turning * dt); const lim = o.free ? 1.15 : 0.8; this.lift += (c.y * rate * 0.92 - this.lift) * near(7, dt); this.pitch = clamp(this.pitch + this.lift * dt, -lim, lim); if (Math.abs(c.y) < 0.12) this.pitch -= this.pitch * near(o.free ? 0.5 : 1.3 * (0.3 + o.assist), dt);
      const bank = -clamp(this.turning / K.turn, -1.3, 1.3) * 1.12; if (w === 'roll') { this.tt += dt; const T = SPIN, u = ease(0, T, this.tt); this.roll = bank - this.dir * PI * 2 * u; if (this.tt >= T) { this.trick = ''; this.roll = bank; } } else this.roll += wrap(bank - this.roll) * near(9, dt);
    }
    this.coolTrick = Math.max(0, this.coolTrick - dt);
    // the ground ahead: help the nose up in time
    const g = C.top(this.x, this.z), ahead = Math.max(C.top(this.x + this.vx * 0.35, this.z + this.vz * 0.35), C.top(this.x + this.vx * 0.7, this.z + this.vz * 0.7) - 6), clear = this.y + this.vy * 0.45 - Math.max(g, ahead); if (o.assist > 0 && clear < 15 && w !== 'flip') { const need = sat((15 - clear) / 22) * o.assist; this.pitch = Math.max(this.pitch, Math.min(this.pitch + need * 2.1 * dt, 0.14 + 0.26 * o.assist)); } /* it saves you from a bump, but a cliff you climb yourself */
    // the plane goes where the nose points, a moment later
    const grip = near(w === 'flip' ? 12 : this.braking ? 2.7 : 4.6, dt); this.vx += (this.fx() * this.v - this.vx) * grip; this.vy += (this.fy() * this.v - this.vy) * near(6.5, dt); this.vz += (this.fz() * this.v - this.vz) * grip; let ox = 0, oz = 0; if (w === 'roll') { const q = 46 * Math.sin(sat(this.tt / SPIN) * PI) * this.dir; ox = -Math.cos(this.yaw) * q; oz = Math.sin(this.yaw) * q; }
    this.x += (this.vx + ox) * dt; this.y += this.vy * dt; this.z += (this.vz + oz) * dt;
    // low flying fills the burner
    this.alt = this.y - C.top(this.x, this.z); this.low = sat(1 - (this.alt - 7) / (LOW - 7)); if (!this.burning) this.juice = Math.min(K.tank, this.juice + (1.6 + this.low * 11 + this.draft * 4) * dt); this.shake = Math.max(0, this.shake - dt * 2.4); this.hurtT += dt; this.ghost = Math.max(0, this.ghost - dt); this.scrape = Math.max(0, this.scrape - dt);
  }
  /** Touching the world. Says how hard: 0 clear, 0 to 1 a scrape, 2 a crash. */
  touch(C: Course, dt: number, hard: number): number {
    let worst = 0; const bump = (nx: number, ny: number, nz: number, d: number) => { this.x += nx * d; this.y += ny * d; this.z += nz * d; const vn = this.vx * nx + this.vy * ny + this.vz * nz; if (vn >= 0) return; const q = -vn / hard; if (q > 1) { worst = 2; return; } worst = Math.max(worst, 0.1 + q * 0.9); const b = 1.25; this.vx -= vn * nx * b; this.vy -= vn * ny * b; this.vz -= vn * nz * b; this.v *= 1 - 0.16 * q - 0.5 * dt; const h = Math.hypot(this.vx, this.vz), yaw = Math.atan2(this.vx, this.vz); this.yaw += wrap(yaw - this.yaw) * 0.55; const p = Math.atan2(this.vy, h); if (p > this.pitch) this.pitch += (p - this.pitch) * 0.5; };
    const g = C.ground(this.x, this.z), wet = g < 0, f = Math.max(0, g) + 3.2; if (this.y < f) { const n = wet ? [0, 1, 0] : C.slope(this.x, this.z); bump(n[0], n[1], n[2], (f - this.y) * n[1] + 0.05); if (this.y < f) this.y = f; }
    if (this.ghost <= 0) { const h = C.hit(this.x, this.y, this.z, SIZE); if (h) bump(h.n[0], h.n[1], h.n[2], h.d); }
    const t = C.tunnel(this.i); if (t) { const p = C.pts[this.i], R = p.w + 12, dy = this.y - Math.max(0, p.y), a = this.lat / R, b = Math.max(0, dy) / t.h, r = Math.hypot(a, b); if (r > 0.94 && dy < t.h + 60) { const nx = -(a / r) * -p.tz, nz = -(a / r) * p.tx, ny = -b / r, l = Math.hypot(nx, ny, nz) || 1; bump(nx / l, ny / l, nz / l, (r - 0.94) * Math.min(R, t.h)); } }
    if (worst > 0 && worst < 2) this.scrape = 0.25; return worst;
  }
}
