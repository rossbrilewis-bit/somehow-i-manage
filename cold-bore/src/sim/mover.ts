import * as T from 'three'; import type { Ladder, Phys } from './phys';
export type Stance = 'stand' | 'crouch' | 'prone';
export const HEIGHT: Record<Stance, number> = { stand: 1.8, crouch: 1.28, prone: .62 }, EYE: Record<Stance, number> = { stand: 1.64, crouch: 1.12, prone: .34 };
export const SPEED = { walk: 3.5, sprint: 6.2, crouch: 1.9, prone: .95, ladder: 2.5 };
export interface MoveIn { x: number; y: number; sprint: boolean; jump: boolean; slow?: number }
const d = new T.Vector3(), R = .30, STEP = .46;
/** First-person body: walking, crouching, crawling, jumping and ladders. yaw 0 faces -Z. */
export class Mover {
  p = new T.Vector3(); v = new T.Vector3(); yaw = 0; pitch = 0; stance: Stance = 'stand'; eye = EYE.stand; ground = true; ladder: Ladder | null = null; climb = 0; fell = 0; steps = 0; sprinting = false; private acc = 0; private air = 0; private ny = 1; private lcool = 0;
  constructor(public phys: Phys) {}
  place(x: number, y: number, z: number, yaw = 0) { const f = this.phys.floor(x, y + 1, z, 6); this.p.set(x, f > -1e8 ? f : y, z); this.v.set(0, 0, 0); this.yaw = yaw; this.pitch = 0; this.stance = 'stand'; this.eye = EYE.stand; this.ladder = null; this.ground = true; this.fell = 0; }
  /** Room to rise? */
  fits(s: Stance) { if (HEIGHT[s] <= HEIGHT[this.stance]) return true; for (const [x, z] of [[0, 0], [.2, 0], [-.2, 0], [0, .2], [0, -.2]]) if (this.phys.cast(this.p.x + x, this.p.y + .3, this.p.z + z, 0, 1, 0, HEIGHT[s] - .28)) return false; return true; }
  setStance(s: Stance) { if (this.ladder) return false; if (this.fits(s)) { this.stance = s; return true; } if (s === 'stand' && this.fits('crouch')) { this.stance = 'crouch'; return true; } return false; }
  step(dt: number, i: MoveIn) { this.acc = Math.min(.1, this.acc + dt); this.fell = 0; while (this.acc >= 1 / 90) { this.acc -= 1 / 90; this.tick(1 / 90, i); i.jump = false; } this.eye += ((this.ladder ? EYE.stand : EYE[this.stance]) - this.eye) * Math.min(1, dt * 11); }
  private tick(dt: number, i: MoveIn) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), P = this.phys; let mx = i.x, my = i.y; const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; } this.lcool -= dt; this.air += dt;
    if (this.ladder) { // climbing: looking down reverses it, as the player expects
      const l = this.ladder, up = my * (this.pitch < -.75 && my > 0 ? -1 : 1); this.p.y += up * SPEED.ladder * dt; this.climb += Math.abs(up) * SPEED.ladder * dt; this.p.x += (l.x - l.fx * .28 - this.p.x) * Math.min(1, dt * 12); this.p.z += (l.z - l.fz * .28 - this.p.z) * Math.min(1, dt * 12); this.v.set(0, 0, 0); this.ground = false;
      if (i.jump) { this.ladder = null; this.v.set(-l.fx * 2.4, 1.6, -l.fz * 2.4); this.lcool = .5; return; }
      if (this.p.y > l.y1 - .05 && up > 0) { const t = P.ends(l).top; if (!t) { this.p.y = l.y1 - .05; return; } this.p.set(t[0], t[1], t[2]); this.ladder = null; this.ground = true; this.lcool = .7; } else if (this.p.y < l.y0 + .02 && up < 0) { this.p.y = l.y0 + .02; this.ladder = null; this.ground = true; this.lcool = .7; } return;
    }
    const sp = (this.sprinting = i.sprint && my > .35 && this.stance === 'stand') ? SPEED.sprint : this.stance === 'stand' ? SPEED.walk : this.stance === 'crouch' ? SPEED.crouch : SPEED.prone; const k = sp * (i.slow ?? 1); const wx = (mx * c - my * s) * k, wz = (-mx * s - my * c) * k;
    const a = this.ground ? 14 : 2.2, f = 1 - Math.exp(-a * dt); this.v.x += (wx - this.v.x) * f; this.v.z += (wz - this.v.z) * f; if (i.jump && this.ground && this.stance === 'stand') { this.v.y = 4.5; this.ground = false; this.air = 0; } if (!this.ground) this.v.y -= 11.5 * dt; const ox = this.p.x, oz = this.p.z, vy = this.v.y;
    this.p.x += this.v.x * dt; this.p.z += this.v.z * dt; if (!this.ground) this.p.y += this.v.y * dt; const H = HEIGHT[this.stance];
    for (let n = 0; n < 3; n++) { if (!P.push(this.p, this.stance === 'prone' ? .06 : STEP - .04, H, this.stance === 'prone' ? .26 : R, d)) break; this.p.x += d.x; this.p.z += d.z; if (!this.ground && d.y < 0 && this.v.y > 0) this.v.y = 0; }
    this.v.x = this.v.x * .5 + (this.p.x - ox) / dt * .5; this.v.z = this.v.z * .5 + (this.p.z - oz) / dt * .5;
    let g = -Infinity; for (const [x, z] of [[0, 0], [.17, 0], [-.17, 0], [0, .17], [0, -.17]]) { const h = P.cast(this.p.x + x, this.p.y + STEP + .02, this.p.z + z, 0, -1, 0, 1.4); if (h && h.ny > .6 && h.y > g) { g = h.y; this.ny = h.ny; } }
    if (this.ground) { if (g > this.p.y - .5) this.p.y += (g - this.p.y) * Math.min(1, dt * 26); else { this.ground = false; this.v.y = 0; this.air = 0; } } else if (this.v.y <= 0 && g >= this.p.y - .02) { this.p.y = g; this.ground = true; this.fell = Math.max(this.fell, -vy); this.v.y = 0; }
    if (this.ground) this.steps += Math.hypot(this.p.x - ox, this.p.z - oz);
    if (this.lcool <= 0 && ml > .2 && this.stance !== 'prone') { const l = P.ladderAt(this.p.x, this.p.y, this.p.z, .7); if (l) { const dx = wx * l.fx + wz * l.fz, top = this.p.y > l.y1 - .4; if ((!top && dx > .5) || (top && dx < -.5)) { this.ladder = l; this.stance = 'stand'; if (top) { this.p.y = l.y1 - .25; this.yaw = Math.atan2(-l.fx, -l.fz); } this.climb = 0; } } }
  }
}
