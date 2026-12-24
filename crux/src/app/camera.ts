// The person hanging on a rope beside you with a camera. Always sees the wall, and more of what is above than below.
import * as THREE from 'three';
interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; on: number }
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v), lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export class Cam {
  yaw = 0; pitch = 0; sens = 1; private dy = 0; private dp = 0; private hold = 0; private f = new THREE.Vector3(); private look = 0.7; private dist = 5.4; private shake = 0; private fov = 50; private t = 0; private vx = 0; private at = new THREE.Vector3();
  constructor(public c: THREE.PerspectiveCamera) {}
  /** how far back to stand for this shape of screen */
  private back() { const a = this.c.aspect; return a >= 1 ? 5.3 : lerp(7.6, 5.6, clamp((a - 0.46) / 0.54, 0, 1)); }
  snap(p: P) { this.f.set(p.x, p.y + 1.2, p.z); this.dist = this.back(); this.dy = this.dp = 0; this.hold = 0; this.look = 0.7; this.yaw = this.lean(p.x); this.vx = 0; }
  bump(k: number) { this.shake = Math.min(1, this.shake + k); }
  /** a little to one side, so there is always some sky and some depth */
  private lean(x: number) { return clamp(-x * 0.045, -0.4, 0.4) + (x > 0 ? -0.2 : 0.2); }
  update(p: P, dt: number, o: { ox: number; oy: number; up: number; surface: (x: number, y: number) => number; floor: number; wide?: number; load?: number; shift?: number }) {
    this.t += dt; const E = (k: number) => 1 - Math.exp(-dt * k), sp = Math.hypot(p.vx, p.vy); this.shake *= Math.exp(-dt * 7); if (o.ox || o.oy) { this.dy = clamp(this.dy - o.ox * 0.005 * this.sens, -1.05, 1.05); this.dp = clamp(this.dp + o.oy * 0.004 * this.sens, -0.75, 0.75); this.hold = 2; } this.hold -= dt; if (this.hold < 0) { this.dy *= 1 - E(1.1); this.dp *= 1 - E(1.1); }
    this.vx += (p.vx - this.vx) * E(3); const fall = clamp(-p.vy / 9, 0, 1), rise = clamp(p.vy / 8, 0, 1); this.f.x += (p.x + this.vx * 0.22 - this.f.x) * E(7); this.f.y += (p.y + 1.2 + p.vy * 0.03 - this.f.y) * E(p.vy < -3 ? 13 : p.on ? 6 : 8); this.f.z += (p.z - this.f.z) * E(5);
    this.look += ((p.on ? 0.45 : 0.62 + o.up * 0.5) - fall * 1.5 + rise * 0.25 - this.look) * E(2.4); this.yaw += (this.lean(p.x) - this.yaw) * E(0.7); const d0 = this.back() * (1 + 0.05 * sp * +(p.on > 0) * 0.6 + fall * 0.16 - (o.load ?? 0) * 0.07) * (o.wide ?? 1); this.dist += (d0 - this.dist) * E(2.6);
    const a = this.yaw + this.dy, e = 0.02 + this.dp - this.look * 0.07, sx = this.f.x + Math.sin(a) * this.dist * Math.cos(e) + (o.shift ?? 0), sy = Math.max(o.floor + 0.45, this.f.y + 0.1 + Math.sin(e) * this.dist), sz = this.f.z + Math.cos(a) * this.dist * Math.cos(e); const near = o.surface(sx, sy) + 1.1, z = Math.max(sz, near), j = this.shake * 0.06;
    this.c.position.set(sx + Math.sin(this.t * 61) * j, sy + Math.sin(this.t * 73) * j, z); this.at.set(this.f.x + (o.shift ?? 0), this.f.y + this.look * (this.c.aspect < 1 ? 1.15 : 0.78), this.f.z - 0.35); this.c.up.set(0, 1, 0); this.c.lookAt(this.at); const f = (this.c.aspect < 1 ? 56 : 50) + fall * 9 - (o.load ?? 0) * 3; this.fov += (f - this.fov) * E(5); if (Math.abs(this.c.fov - this.fov) > 0.02) { this.c.fov = this.fov; this.c.updateProjectionMatrix(); }
  }
  /** a slow circle round somebody who has just got to the top */
  circle(p: { x: number; y: number; z: number }, t: number, dt: number, surface: (x: number, y: number) => number) { const E = 1 - Math.exp(-dt * 2.2), k = this.c.aspect < 1 ? 1.35 : 1, a = 0.55 - t * 0.11, r = (4.4 + t * 0.35) * k; this.f.lerp(new THREE.Vector3(p.x, p.y + 1, p.z), E * 1.6); const to = new THREE.Vector3(p.x + Math.sin(a) * r, p.y + 0.75 + t * 0.06, p.z + Math.cos(a) * r); to.z = Math.max(to.z, surface(to.x, to.y) + 0.8); this.c.position.lerp(to, E); this.at.lerp(new THREE.Vector3(this.f.x, this.f.y + 0.1, this.f.z), E * 1.6); this.c.lookAt(this.at); }
}
