// A plane as you see it: drawn between two ticks, sliding rather than jumping when news arrives from another phone.
import * as THREE from 'three';
import type { Fx, Trail } from '../gfx/fx';
import { Jet, pipes, tips } from '../gfx/jet';
import type { Flyer } from '../sim/flyer';
const E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3();
export const turnOf = (q: THREE.Quaternion, yaw: number, pitch: number, roll: number) => q.setFromEuler(E.set(-pitch, yaw, -roll));
export class Actor {
  x = 0; y = 0; z = 0; q = new THREE.Quaternion(); private a = [0, 0, 0]; private b = [0, 0, 0]; private qa = new THREE.Quaternion(); private qb = new THREE.Quaternion(); private e = [0, 0, 0]; private l: Trail | null = null; private r: Trail | null = null; private puff = 0; /** for the whoosh of a plane going by */ near = 1e9; gone = false; constructor(public f: Flyer, public jet: Jet, public col: string) { this.jump(); }
  before() { const f = this.f; this.a = [f.x, f.y, f.z]; turnOf(this.qa, f.yaw, f.pitch, f.roll); }
  after() { const f = this.f; this.b = [f.x, f.y, f.z]; turnOf(this.qb, f.yaw, f.pitch, f.roll); if (Math.hypot(this.b[0] - this.a[0], this.b[1] - this.a[1], this.b[2] - this.a[2]) > 90) { this.a = [...this.b]; this.qa.copy(this.qb); this.cut(); } }
  jump() { this.before(); this.after(); this.e = [0, 0, 0]; this.x = this.b[0]; this.y = this.b[1]; this.z = this.b[2]; this.q.copy(this.qb); }
  /** the plane was moved by news from elsewhere: keep the picture where it was and let it catch up */
  moved(dx: number, dy: number, dz: number) { const far = Math.hypot(dx, dy, dz) > 160; if (far) { this.e = [0, 0, 0]; this.cut(); } else { this.e[0] += dx; this.e[1] += dy; this.e[2] += dz; } const f = this.f, s = [f.x, f.y, f.z]; this.a = this.a.map((v, i) => v + s[i] - this.b[i]); this.b = s; }
  cut() { for (const t of [this.l, this.r]) if (t) { t.free = true; } this.l = this.r = null; }
  blend(k: number, dt: number) { const d = Math.exp(-dt * 5), { a, b, e } = this; for (let i = 0; i < 3; i++) e[i] *= d; this.x = a[0] + (b[0] - a[0]) * k + e[0]; this.y = a[1] + (b[1] - a[1]) * k + e[1]; this.z = a[2] + (b[2] - a[2]) * k + e[2]; if (this.f.local) this.q.slerpQuaternions(this.qa, this.qb, k); else this.q.slerp(this.qb, 1 - Math.exp(-dt * 16)); this.jet.group.position.set(this.x, this.y, this.z); this.jet.group.quaternion.copy(this.q); }
  at(x: number, y: number, z: number) { return V.set(x, y, z).applyQuaternion(this.q).add(this.jet.group.position); }
  /** fire, smoke and vapour. `ground` is the height under it, `wet` if that is water */
  effects(fx: Fx, t: number, dt: number, ground: number, wet: boolean, dust: [number, number, number], fine: boolean) {
    const f = this.f, on = f.flying; this.jet.group.visible = on; this.gone = !on; if (!on) { this.cut(); return; } this.jet.burn(f.burning ? 1 : f.braking ? 0 : 0.28, t, dt); this.jet.ghost(f.ghost > 0 && Math.sin(t * 22) > 0);
    const [tx, ty, tz] = tips(f.e.plane), g = Math.min(1, Math.max(0, Math.abs(f.turning) - 0.42) * 2.2 + Math.max(0, Math.abs(f.lift) - 0.5) * 1.4 + (f.trick ? 0.9 : 0)) * 0.55 + (f.burning ? 0.16 : 0.03); this.l ??= fx.trails.make(0.12, 0.7, 0.85, [1, 1, 1, 0.8], 9); this.r ??= fx.trails.make(0.12, 0.7, 0.85, [1, 1, 1, 0.8], 9); if (this.l) { const p = this.at(-tx, ty, tz); fx.trails.feed(this.l, p.x, p.y, p.z, g); } if (this.r) { const p = this.at(tx, ty, tz); fx.trails.feed(this.r, p.x, p.y, p.z, g); }
    this.puff -= dt; if (this.puff > 0) return; this.puff = fine ? 0.03 : 0.06; const h = this.y - ground, hurt = f.health; if (hurt < 0.45) { const p = this.at(0, 0.3, -4); fx.smoke.add(p.x, p.y, p.z, f.vx * 0.3, f.vy * 0.3 + 4, f.vz * 0.3, 0.9, 1.4, 6, [0.1, 0.1, 0.11, 0.75 * (1 - hurt)]); if (hurt < 0.2) fx.fire.add(p.x, p.y, p.z, f.vx * 0.5, f.vy * 0.5, f.vz * 0.5, 0.25, 2, 3.5, [1, 0.5, 0.15, 0.9]); }
    if (h < 20 && f.v > 90) { const k = 1 - h / 20, R = () => Math.random() - 0.5, p = this.at(R() * 9, 0, -11); for (let i = 0; i < (fine ? 2 : 1); i++) fx.smoke.add(p.x + R() * 8, ground + 1, p.z + R() * 8, f.vx * 0.12 + R() * 26, 9 + 15 * k * Math.random(), f.vz * 0.12 + R() * 26, wet ? 0.75 : 1.1, 2.2, wet ? 8 : 12, wet ? [0.93, 0.97, 1, 0.5 * k] : [...dust, 0.36 * k]); }
    if (f.flareT > 0) for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, p = this.at(s * 1.5, -0.6, -5); fx.fire.add(p.x, p.y, p.z, f.vx * 0.55 + (Math.random() - 0.5) * 70, f.vy * 0.5 - 22 - Math.random() * 20, f.vz * 0.55 + (Math.random() - 0.5) * 70, 1.1, 4.5, 1.5, [1, 0.86, 0.6, 1], 3); }
  }
  muzzle(fx: Fx) { const p = this.at(Math.random() < 0.5 ? 1.6 : -1.6, -0.4, 4.5); fx.fire.add(p.x, p.y, p.z, this.f.vx, this.f.vy, this.f.vz, 0.06, 2.4, 1.2, [1, 0.8, 0.45, 0.9], 3); }
  dispose() { this.cut(); this.jet.dispose(); } static pipes = pipes;
}
