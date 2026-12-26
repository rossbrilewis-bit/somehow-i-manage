// Where the player looks from: behind, on the bonnet, or in the seat.
import * as THREE from 'three';
import { clamp, lerp, smooth, turn } from '../sim/num';
import type { Track } from '../sim/track';
import type { Spec } from '../sim/specs';
export type Sight = 'chase' | 'far' | 'hood' | 'seat'; export const SIGHTS: Sight[] = ['chase', 'far', 'hood', 'seat']; export const SIGHT_NAMES: Record<Sight, string> = { chase: 'Behind', far: 'Far behind', hood: 'Bonnet', seat: 'Cockpit' };
/** a car as it is to be drawn */
export interface Pose { x: number; y: number; z: number; q: THREE.Quaternion; vx: number; vy: number; vz: number; v: number; gLong: number; gLat: number; air: boolean }
const F = new THREE.Vector3(), U = new THREE.Vector3(), L = new THREE.Vector3(), T1 = new THREE.Vector3(), T2 = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), M = new THREE.Matrix4();
export class Eye {
  sight: Sight = 'chase'; shake = 1; private yaw = 0; private pitch = 0; private dist = 5.6; private gx = 0; private gz = 0; private fov = 60; private knock = 0; private t = 0; private fresh = true; back = false; readonly vel = new THREE.Vector3(); private was = new THREE.Vector3(); private orbit = 0;
  reset() { this.fresh = true; }
  bump(v: number) { this.knock = Math.min(1, this.knock + v * 0.05); }
  /** put the camera where it belongs. `turnBy` swings it round the car for the grid and the finish */
  aim(cam: THREE.PerspectiveCamera, p: Pose, s: Spec, T: Track, dt: number, tour = 0) {
    this.t += dt; F.set(0, 0, 1).applyQuaternion(p.q); U.set(0, 1, 0).applyQuaternion(p.q); L.set(1, 0, 0).applyQuaternion(p.q); const e = (k: number) => 1 - Math.exp(-dt * k), sp = Math.hypot(p.vx, p.vz), car = Math.atan2(F.x, F.z), going = sp > 3 ? car + clamp(turn(Math.atan2(p.vx, p.vz) - car), -1.1, 1.1) * (p.v > 0 ? smooth(3, 12, sp) : 0) * 0.62 : car; if (this.fresh) { this.yaw = car; this.pitch = Math.asin(clamp(F.y, -1, 1)); this.gx = this.gz = 0; this.dist = 5.6; }
    this.knock *= Math.exp(-dt * 5); this.gx += (clamp(p.gLat, -2.5, 2.5) - this.gx) * e(5); this.gz += (clamp(p.gLong, -2.5, 2) - this.gz) * e(4); const rough = this.shake * (smooth(20, 85, sp) * 0.0042 + this.knock * 0.06), n = (k: number) => (Math.sin(this.t * 31 + k * 9) + Math.sin(this.t * 47.3 + k * 5) * 0.6 + Math.sin(this.t * 73.1 + k) * 0.4) * rough;
    const fast = smooth(12, 80, sp); if (this.sight === 'chase' || this.sight === 'far' || tour > 0) {
      this.yaw += turn(going - this.yaw) * e(lerp(7, 9.5, fast)); this.pitch += (Math.asin(clamp(F.y, -1, 1)) - this.pitch) * e(5); const far = this.sight === 'far' && !tour, want = (far ? 7.4 : 5.35) + (s.box[4] - s.box[3] - 4.6) * 0.5 + fast * 0.55 + this.gz * 0.42; this.dist += (want - this.dist) * e(6); const y = this.yaw + (this.back && !tour ? Math.PI : 0) + (tour > 0 ? this.tour(tour) : 0), h = (far ? 2.35 : 1.62) + (s.box[2] - 1.15) * 0.8 - fast * 0.12; const low = tour > 0 ? lerp(1, 0.62, tour) : 1;
      cam.position.set(p.x - Math.sin(y) * this.dist * Math.cos(this.pitch), p.y + h * low - Math.sin(this.pitch) * this.dist * 0.85 * (this.back ? -1 : 1), p.z - Math.cos(y) * this.dist * Math.cos(this.pitch)); const i = T.nearest(cam.position.x, cam.position.z, 40); if (i >= 0) { SP.i = i; T.under(cam.position.x, cam.position.z, SP); const lim = (SP.lat > 0 ? T.wallL : T.wallR)[SP.i] - 0.25; if (Math.abs(SP.lat) > lim && T.railed(SP.i, SP.lat > 0)) { const k = lim * Math.sign(SP.lat) - SP.lat; cam.position.x += T.tz[SP.i] * k; cam.position.z -= T.tx[SP.i] * k; } cam.position.y = Math.max(cam.position.y, SP.y + 0.7); }
      const ahead = tour > 0 ? lerp(2.6, 0, tour) : 2.6; T1.set(p.x + Math.sin(y) * ahead, p.y + 0.92 + (s.box[2] - 1.2) * 0.5 + Math.sin(this.pitch) * ahead * (this.back ? -1 : 1), p.z + Math.cos(y) * ahead); M.lookAt(cam.position, T1, T2.set(this.gx * 0.012 * Math.cos(y), 1, -this.gx * 0.012 * Math.sin(y)).normalize()); cam.quaternion.setFromRotationMatrix(M); Q.setFromEuler(E.set(n(1), n(2), n(3) * 0.8)); cam.quaternion.multiply(Q); cam.position.y += n(4) * 1.4; cam.position.x += n(5); this.fov += ((tour ? 46 : 56 + fast * 15) - this.fov) * e(4); this.near(cam, 0.12);
    } else {
      const seat = this.sight === 'seat', at = seat ? s.eye : s.hood; this.yaw = car; T1.set(at[0] + (seat ? this.gx * 0.022 : 0), at[1] + (seat ? n(4) * 1.2 : n(4) * 0.6), at[2] + (seat ? -this.gz * 0.03 : 0)).applyQuaternion(p.q); cam.position.set(p.x + T1.x, p.y + T1.y, p.z + T1.z); if (this.back) T2.copy(F).negate(); else T2.copy(F); /* a head stays more level than the car does */ T2.y *= seat ? 0.86 : 0.95; T2.y -= seat ? 0.055 : 0.03; T1.copy(U).lerp(YUP, seat ? 0.35 : 0.1); T2.add(cam.position); M.lookAt(cam.position, T2, T1); cam.quaternion.setFromRotationMatrix(M); const look = seat ? clamp(turn(Math.atan2(p.vx, p.vz) - car), -0.3, 0.3) * smooth(6, 14, sp) * 0.5 + this.gx * 0.035 : 0; Q.setFromEuler(E.set(n(1) * 0.8 - (seat ? this.gz * 0.008 : 0), look + n(2) * 0.6, n(3) * 0.6 + this.gx * (seat ? 0.012 : 0))); cam.quaternion.multiply(Q); this.fov += ((seat ? 64 : 62) + fast * 10 - this.fov) * e(4); this.near(cam, seat ? 0.06 : 0.1); }
    if (cam.fov !== this.fov) { cam.fov = this.fov; cam.updateProjectionMatrix(); } if (this.fresh || dt <= 0) this.vel.set(0, 0, 0); else this.vel.subVectors(cam.position, this.was).divideScalar(dt); if (this.vel.lengthSq() > 40000) this.vel.set(0, 0, 0); this.was.copy(cam.position); this.fresh = false;
  }
  private tour(k: number) { this.orbit = lerp(0, 2.5, k); return this.orbit; }
  private near(cam: THREE.PerspectiveCamera, n: number) { if (cam.near !== n) { cam.near = n; cam.updateProjectionMatrix(); } }
}
const YUP = new THREE.Vector3(0, 1, 0), SP = { i: 0, s: 0, lat: 0, y: 0, nx: 0, ny: 1, nz: 0, kind: 0 };
