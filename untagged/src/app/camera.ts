// The person holding the camera. It never spins the player round: it only drifts to where they are already going.
import * as THREE from 'three';
import type { World } from '../move/world';
import type { Course } from '../courses';
export type CamMode = 'follow' | 'tv';
interface P { x: number; y: number; z: number; vx: number; vz: number; h: number }
const wrap = (a: number) => a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2)), clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v), hit = { d: 0, nx: 0, ny: 0, nz: 0, box: -1, pipe: -1 };
export class Cam {
  yaw = 0; pitch = 0.3; private hold = 0; private fx = 0; private fy = 1; private fz = 0; private vx = 0; private vz = 0; private dist = 5.4; private lift = 0; private shake = 0; private fov = 52; private t = 0; sens = 1; private rate = 0; /** 0 to 1: something solid is in front of the player */ hidden = 0;
  constructor(public c: THREE.PerspectiveCamera) {}
  snap(p: P, yaw: number) { this.yaw = yaw; this.pitch = 0.3; this.fx = p.x; this.fy = p.y; this.fz = p.z; this.vx = this.vz = 0; this.dist = 5.4; this.lift = 0; this.hold = 0; this.rate = 0; }
  bump(k: number) { this.shake = Math.min(1, this.shake + k); }
  /** look-to: the other player if there is one. chase: you are after them */
  update(me: P, foe: P | null, chase: boolean, dt: number, mode: CamMode, ox: number, oy: number, w: World, co: Course) {
    this.t += dt; const E = (k: number) => 1 - Math.exp(-dt * k), sp = Math.hypot(me.vx, me.vz); this.shake *= Math.exp(-dt * 7);
    if (mode === 'tv') { // from the long side, both players always in shot
      const long = co.d > co.w * 1.8, mx = foe ? (me.x + foe.x) / 2 : me.x, mz = foe ? (me.z + foe.z) / 2 : me.z, gap = foe ? Math.hypot(me.x - foe.x, me.z - foe.z) : 0; this.fx += (mx - this.fx) * E(4); this.fz += (mz - this.fz) * E(4); this.fy += (me.y * 0.5 - this.fy) * E(4); this.yaw = long ? Math.PI / 2 : 0;
      const back = 6.4 + gap * 0.42, up = 5 + gap * 0.28, s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.c.position.set(this.fx * (long ? 1 : 0.86) - s * back, up + this.fy, this.fz * (long ? 0.95 : 1) - c * back); this.c.up.set(0, 1, 0); this.c.lookAt(this.fx, this.fy + 0.7, this.fz); this.veil(me, w, dt); this.lens(50, dt); return;
    }
    if (ox || oy) { this.yaw -= ox * 0.0062 * this.sens; this.pitch = clamp(this.pitch + oy * 0.004 * this.sens, 0.06, 0.95); this.hold = 1.1; } this.hold -= dt;
    // which way would you like to be facing?
    let want = 0, pull = 0; if (sp > 1) { const a = Math.atan2(me.vx, me.vz), off = wrap(a - this.yaw); want = off; pull = Math.min(1, sp / 6) * (Math.abs(off) > 2.3 ? 0.12 : 1) * 0.95; }
    if (foe) { const dx = foe.x - me.x, dz = foe.z - me.z, d = Math.hypot(dx, dz), off = wrap(Math.atan2(dx, dz) - this.yaw); if (chase) { const k = clamp((d - 0.8) / 2.4, 0, 1) * 0.78; want = want * (1 - k) + off * k; pull = Math.max(pull, k * 1.5); } else if (d < 7 && Math.abs(off) < 1.2) { want += off * 0.25; } } // a chaser keeps the runner in view; a runner sees where they are going, with the chaser between them and the lens
    const goal = this.hold > 0 ? 0 : clamp(want * 2.1 * pull, -2.5, 2.5); this.rate += (goal - this.rate) * E(7); this.yaw = wrap(this.yaw + this.rate * dt); if (this.hold < 0) this.pitch += ((foe && !chase ? 0.37 : 0.31) - this.pitch) * E(0.8);
    // follow the body with a little give, and hardly at all up and down
    this.vx += (me.vx - this.vx) * E(5); this.vz += (me.vz - this.vz) * E(5); const px = me.x + this.vx * 0.1, pz = me.z + this.vz * 0.1; this.fx += (px - this.fx) * E(16); this.fz += (pz - this.fz) * E(16); this.fy += (me.y - this.fy) * E(me.y < this.fy ? 7 : 4.5);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), tx = this.fx, ty = this.fy + 1.25, tz = this.fz; let far = 5 + sp * 0.09; const cp = Math.cos(this.pitch), sn = Math.sin(this.pitch);
    // walls in the way: first look over them, then come in closer. The clear barrier round the court is not in the way.
    let block = 0; const bx = -s * cp, bz = -c * cp; if (w.ray(tx, ty, tz, bx, sn, bz, far, hit) && hit.box >= 0 && !(w.boxes[hit.box].y1 > 4.5) && hit.d < far - 0.2) block = 1 - hit.d / far; this.lift += ((block > 0 ? Math.min(0.9, 0.25 + block) : 0) - this.lift) * E(block > 0 ? 6 : 2.2);
    if (block > 0.55) far = Math.max(3.4, far * (1.35 - block)); this.dist += (far - this.dist) * E(far < this.dist ? 9 : 2.5);
    let x = tx + bx * this.dist, y = ty + sn * this.dist + this.lift, z = tz + bz * this.dist; const mx = co.w / 2 + 1.1, mz = co.d / 2 + 1.1, cx = clamp(x, -mx, mx), cz = clamp(z, -mz, mz), lost = Math.hypot(x - cx, z - cz); x = cx; z = cz; y += lost * 0.42; const j = this.shake * 0.05;
    this.c.position.set(x + Math.sin(this.t * 61) * j, y + Math.sin(this.t * 73) * j, z + Math.sin(this.t * 53) * j); this.veil(me, w, dt); this.c.up.set(0, 1, 0); this.c.lookAt(tx + s * 0.9, ty + 0.05, tz + c * 0.9); this.lens(55 + clamp(sp - 4, 0, 5) * 1.3, dt);
  }
  private veil(me: P, w: World, dt: number) { const p = this.c.position; let n = 0; for (const h of [0.35, 0.95, 1.55]) { const dx = p.x - me.x, dy = p.y - me.y - h, dz = p.z - me.z, l = Math.hypot(dx, dy, dz); if (w.ray(me.x, me.y + h, me.z, dx / l, dy / l, dz / l, l - 0.1, hit) && hit.box >= 0 && w.boxes[hit.box].y1 < 4.5 && hit.d > 0.02) n++; } this.hidden += ((n > 0 ? 1 : 0) - this.hidden) * (1 - Math.exp(-dt * 12)); }
  lens(f: number, dt: number) { this.fov += (f - this.fov) * (1 - Math.exp(-dt * 4)); if (Math.abs(this.c.fov - this.fov) > 0.02) { this.c.fov = this.fov; this.c.updateProjectionMatrix(); } }
  /** side-on, low and slow, for watching a tag again */
  replay(a: P, b: P, t: number, dt: number, co: Course, w: World) {
    const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, z = (a.z + b.z) / 2, base = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2; if (t <= dt) { let best = 0, bs = -1; for (let k = 0; k < 10; k++) { const q = base + k * 0.63, free = w.ray(x, y + 1.3, z, Math.sin(q), 0.18, Math.cos(q), 4.2, hit) ? hit.d : 4.2, s = free - (k > 1 && k !== 5 ? 0.5 : 0) - (Math.abs(x + Math.sin(q) * 3.4) > co.w / 2 + 1 || Math.abs(z + Math.cos(q) * 3.4) > co.d / 2 + 1 ? 2 : 0); if (s > bs) { bs = s; best = q; } } this.yaw = best; this.fx = x; this.fy = y; this.fz = z; this.fov = 40; }
    const k = 1 - Math.exp(-dt * 6); this.fx += (x - this.fx) * k; this.fy += (y - this.fy) * k; this.fz += (z - this.fz) * k; const q = this.yaw + t * 0.16, r = 3.7 - t * 0.12; this.c.position.set(this.fx + Math.sin(q) * r, this.fy + 1.55, this.fz + Math.cos(q) * r); this.c.lookAt(this.fx, this.fy + 1.02, this.fz); this.lens(40, dt);
  }
}
