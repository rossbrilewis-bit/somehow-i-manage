import * as T from 'three'; import type { Ladder, Phys } from './phys';
export type Stance = 'stand' | 'crouch' | 'prone';
export const HEIGHT: Record<Stance, number> = { stand: 1.8, crouch: 1.28, prone: .62 }, EYE: Record<Stance, number> = { stand: 1.64, crouch: 1.12, prone: .34 };
export const SPEED = { walk: 3.5, sprint: 6.2, crouch: 1.9, prone: .95, ladder: 2.5 };
export const SLIDE = .85;
export interface MoveIn { x: number; y: number; sprint: boolean; jump: boolean; slow?: number }
const d = new T.Vector3(), R = .30, STEP = .46;
/** First-person body: walking, crouching, crawling, jumping and ladders. yaw 0 faces -Z. */
export class Mover {
  p = new T.Vector3(); v = new T.Vector3(); yaw = 0; pitch = 0; stance: Stance = 'stand'; eye = EYE.stand; ground = true; ladder: Ladder | null = null; climb = 0; fell = 0; steps = 0; mantle: { a: T.Vector3; b: T.Vector3; t: number; d: number } | null = null; sprinting = false; private acc = 0; private air = 0; private ny = 1; private lcool = 0; private leapt = false; /** seconds of slide left */ sl = 0; private sx = 0; private sz = 0;
  constructor(public phys: Phys) {}
  place(x: number, y: number, z: number, yaw = 0) { const f = this.phys.floor(x, y + 1, z, 6); this.p.set(x, f > -1e8 ? f : y, z); this.v.set(0, 0, 0); this.yaw = yaw; this.pitch = 0; this.stance = 'stand'; this.eye = EYE.stand; this.ladder = null; this.mantle = null; this.ground = true; this.fell = 0; this.sl = 0; this.sprinting = false; }
  /** Room to rise? */
  fits(s: Stance) { if (HEIGHT[s] <= HEIGHT[this.stance]) return true; for (const [x, z] of [[0, 0], [.2, 0], [-.2, 0], [0, .2], [0, -.2]]) if (this.phys.cast(this.p.x + x, this.p.y + .3, this.p.z + z, 0, 1, 0, HEIGHT[s] - .28)) return false; return true; }
  setStance(s: Stance) { if (this.ladder) return false; if (s === 'crouch' && this.sprinting && this.ground && this.sl <= 0) { const q = Math.hypot(this.v.x, this.v.z); if (q > 4.4) { this.sl = SLIDE; this.sx = this.v.x / q; this.sz = this.v.z / q; } } if (s !== 'crouch') this.sl = 0; if (this.fits(s)) { this.stance = s; return true; } if (s === 'stand' && this.fits('crouch')) { this.stance = 'crouch'; return true; } return false; }
  /** A ledge in front that hands could reach: returns where the climb ends. */
  ledge(): T.Vector3 | null {
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), P = this.phys, p = this.p; let wall: number | null = null; for (const e of [.6, 1.0, 1.45, 1.9]) { const h = P.cast(p.x, p.y + e, p.z, fx, 0, fz, .95); if (h && (wall === null || h.t < wall)) wall = h.t; } if (wall === null) return null;
    for (const o of [.14, .32]) { const x = p.x + fx * (wall + o), z = p.z + fz * (wall + o), h = P.cast(x, p.y + 2.45, z, 0, -1, 0, 1.95); if (!h || h.ny < .7) continue; const up = h.y - p.y; if (up < .5 || up > 2.35) continue; if (P.cast(p.x, p.y + 1, p.z, 0, 1, 0, Math.max(.8, up + .5))) continue; for (const q of [.34, .5, .2]) { const X = p.x + fx * (wall + q), Z = p.z + fz * (wall + q), f = P.floor(X, h.y + .5, Z, 3.2); if (f < p.y - .6) continue; if (f > -1e8 && !P.cast(X, f + .1, Z, 0, 1, 0, 1.1)) return new T.Vector3(X, f, Z); } if (!P.cast(x, h.y + .05, z, 0, 1, 0, 1.1)) return new T.Vector3(x, h.y, z); } return null;
  }
  step(dt: number, i: MoveIn) { this.acc = Math.min(.1, this.acc + dt); this.fell = 0; while (this.acc >= 1 / 90) { this.acc -= 1 / 90; this.tick(1 / 90, i); i.jump = false; } this.eye += ((this.ladder ? EYE.stand : EYE[this.stance]) - this.eye) * Math.min(1, dt * 11); }
  private tick(dt: number, i: MoveIn) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), P = this.phys; let mx = i.x, my = i.y; const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; } this.lcool -= dt; this.air += dt;
    if (this.mantle) { // hands on the edge, pull up, then forward over it
      const m = this.mantle; m.t = Math.min(1, m.t + dt / m.d); const u = Math.min(1, m.t / .68), f = Math.max(0, (m.t - .42) / .58), e = u * u * (3 - 2 * u), g = f * f * (3 - 2 * f), top = Math.max(m.a.y, m.b.y); this.p.set(m.a.x + (m.b.x - m.a.x) * g, m.t < .7 ? m.a.y + (top + .06 - m.a.y) * e : top + .06 + (m.b.y - top - .06) * (m.t - .7) / .3, m.a.z + (m.b.z - m.a.z) * g); this.v.set(0, 0, 0); this.ground = false; if (m.t >= 1) { this.mantle = null; this.ground = true; if (!this.fits('stand')) this.stance = 'crouch'; const s0 = SPEED.walk * .7; this.v.set(-s * s0 * Math.max(0, my), 0, -c * s0 * Math.max(0, my)); } return;
    }
    if (this.ladder) { // climbing: looking down reverses it, as the player expects
      const l = this.ladder, up = my * (this.pitch < -.75 && my > 0 ? -1 : 1); this.p.y += up * SPEED.ladder * dt; this.climb += Math.abs(up) * SPEED.ladder * dt; this.p.x += (l.x - l.fx * .28 - this.p.x) * Math.min(1, dt * 12); this.p.z += (l.z - l.fz * .28 - this.p.z) * Math.min(1, dt * 12); this.v.set(0, 0, 0); this.ground = false;
      if (i.jump) { this.ladder = null; this.v.set(-l.fx * 2.4, 1.6, -l.fz * 2.4); this.lcool = .5; return; }
      if (this.p.y > l.y1 - .05 && up > 0) { const t = P.ends(l).top; if (!t) { this.p.y = l.y1 - .05; return; } this.p.set(t[0], t[1], t[2]); this.ladder = null; this.ground = true; this.lcool = .7; } else if (this.p.y < l.y0 + .02 && up < 0) { this.p.y = l.y0 + .02; this.ladder = null; this.ground = true; this.lcool = .7; } return;
    }
    const sp = (this.sprinting = i.sprint && my > .35 && this.stance === 'stand') ? SPEED.sprint : this.stance === 'stand' ? SPEED.walk : this.stance === 'crouch' ? SPEED.crouch : SPEED.prone; const k = sp * (i.slow ?? 1); let wx = (mx * c - my * s) * k, wz = (-mx * s - my * c) * k; if (this.sl > 0) { const q = 2.2 + 5.6 * Math.min(1, this.sl / SLIDE * 1.15); wx = this.sx * q + wx * .25; wz = this.sz * q + wz * .25; }
    if (this.sl > 0) { this.sl -= dt; if (!this.ground || Math.hypot(this.v.x, this.v.z) < 1.4) this.sl = Math.min(this.sl, .05); }
    const a = this.ground ? 14 : 2.2, f = 1 - Math.exp(-a * dt); this.v.x += (wx - this.v.x) * f; this.v.z += (wz - this.v.z) * f; if ((i.jump && (this.ground || this.air < .7) || this.leapt && !this.ground && my > .3 && this.air > .08 && this.air < 1.1) && this.stance !== 'prone') { const l = this.ledge(); if (l) { const up = l.y - this.p.y; this.mantle = { a: this.p.clone(), b: l, t: 0, d: up < 1.05 ? .42 : .34 + up * .24 }; this.sprinting = false; this.leapt = false; return; } } if (this.ground) this.leapt = false; if (i.jump && this.ground && this.stance === 'stand') { this.v.y = 4.5; this.ground = false; this.air = 0; this.leapt = true; } if (!this.ground) this.v.y -= 11.5 * dt; const ox = this.p.x, oz = this.p.z, vy = this.v.y;
    this.p.x += this.v.x * dt; this.p.z += this.v.z * dt; if (!this.ground) this.p.y += this.v.y * dt; const H = HEIGHT[this.stance];
    for (let n = 0; n < 3; n++) { if (!P.push(this.p, this.stance === 'prone' ? .06 : STEP - .04, H, this.stance === 'prone' ? .26 : R, d)) break; this.p.x += d.x; this.p.z += d.z; if (!this.ground && d.y < 0 && this.v.y > 0) this.v.y = 0; }
    this.v.x = this.v.x * .5 + (this.p.x - ox) / dt * .5; this.v.z = this.v.z * .5 + (this.p.z - oz) / dt * .5;
    let g = -Infinity; for (const [x, z] of [[0, 0], [.17, 0], [-.17, 0], [0, .17], [0, -.17]]) { const h = P.cast(this.p.x + x, this.p.y + STEP + .02, this.p.z + z, 0, -1, 0, 1.4); if (h && h.ny > .6 && h.y > g) { g = h.y; this.ny = h.ny; } }
    if (this.ground) { if (g > this.p.y - .5) this.p.y += (g - this.p.y) * Math.min(1, dt * 26); else { this.ground = false; this.v.y = 0; this.air = 0; } } else if (this.v.y <= 0 && g >= this.p.y - .02 && g < this.p.y + STEP) { this.p.y = g; this.ground = true; this.fell = Math.max(this.fell, -vy); this.v.y = 0; }
    if (this.ground && this.sl <= 0) this.steps += Math.hypot(this.p.x - ox, this.p.z - oz);
    if (this.lcool <= 0 && ml > .2 && this.stance !== 'prone') { const l = P.ladderAt(this.p.x, this.p.y, this.p.z, .7); if (l) { const dx = wx * l.fx + wz * l.fz, top = this.p.y > l.y1 - .4; if ((!top && dx > .5) || (top && dx < -.5)) { this.ladder = l; this.stance = 'stand'; if (top) { this.p.y = l.y1 - .25; this.yaw = Math.atan2(-l.fx, -l.fz); } this.climb = 0; } } }
  }
}
