// The physics world: Rapier holds the cars, the trees and the loose things by the road, and works out what hits what.
import RAPIER from '@dimforge/rapier3d-compat';
import { Car, hands, type Hands } from './car';
import type { Track } from './track';
let ready: Promise<void> | null = null;
export const wake = () => (ready ??= (RAPIER as any).init({}).catch(() => (RAPIER as any).init()));
export const DT = 1 / 120;
/** something that can be knocked about: a cone, a board, a tyre */
export interface Loose { body: RAPIER.RigidBody; kind: number; x: number; y: number; z: number; q: { x: number; y: number; z: number; w: number }; asleep: boolean; hit: number }
export interface Post { x: number; y: number; z: number; r: number }
export class World {
  readonly R = RAPIER; readonly w: RAPIER.World; cars: Car[] = []; loose: Loose[] = []; private posts = new Map<number, number>(); acc = 0; private vx: number[] = []; private vz: number[] = []; private wy: number[] = [];
  constructor(readonly T: Track) { this.w = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); this.w.timestep = DT; }
  add(c: Car) { c.join(RAPIER, this.w); this.cars.push(c); return c; }
  /** trees and lamp posts: stiff things standing in the ground */
  stand(list: Post[]) { for (const p of list) { const c = this.w.createCollider(RAPIER.ColliderDesc.cylinder(2, p.r).setTranslation(p.x, p.y + 1.8, p.z).setFriction(0.3).setRestitution(0.1).setCollisionGroups(0x00080002)); this.posts.set(c.handle, 1); } }
  drop(kind: number, x: number, y: number, z: number, yaw: number) { const D = RAPIER.ColliderDesc, b = this.w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }).setLinearDamping(0.6).setAngularDamping(1.2)); b.sleep(); this.w.createCollider((kind === 0 ? D.cone(0.33, 0.17).setTranslation(0, 0.35, 0) : kind === 1 ? D.cuboid(0.6, 0.42, 0.05).setTranslation(0, 0.5, 0) : D.cylinder(0.12, 0.32).setTranslation(0, 0.13, 0)).setMass(kind === 0 ? 3 : kind === 1 ? 7 : 9).setFriction(0.8).setRestitution(0.25).setCollisionGroups(0x00040006), b); this.loose.push({ body: b, kind, x, y, z, q: { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, asleep: true, hit: 0 }); }
  /** one step for everybody. `H[i]` is what driver i does; a car with none is being carried by someone else */
  step(H: (Hands | null)[], stop = false) {
    const C = this.cars, n = C.length; for (let i = 0; i < n; i++) { const c = C[i]; if (H[i]) c.step(DT, H[i]!, stop); else c.hits.length = 0; const v = c.body.linvel(); this.vx[i] = v.x; this.vz[i] = v.z; this.wy[i] = c.body.angvel().y; }
    this.floor(); this.w.step(); for (let i = 0; i < n; i++) { const c = C[i]; c.pull(); const dv = Math.hypot(c.vx - this.vx[i], c.vz - this.vz[i]) + Math.abs(c.ay - this.wy[i]) * 0.6; if (dv > 0.35) this.touch(i, dv); }
  }
  private touch(i: number, dv: number) { const c = this.cars[i]; this.w.contactPairsWith(c.shell, o => { const other = this.cars.findIndex(q => q.shell.handle === o.handle), tree = this.posts.has(o.handle); if (other < 0 && !tree) { const l = this.loose.find(q => q.body.handle === o.parent()?.handle); if (l && l.hit <= 0) { l.hit = 0.5; c.hits.push({ v: Math.min(2.2, dv + 1), x: 0, y: 0.5, z: c.v > 0 ? c.s.box[4] : c.s.box[3], nx: 0, nz: 0, what: 'ground' }); } return; }
      this.w.contactPair(c.shell, o, (m, flip) => { if (!m.numSolverContacts()) return; const p = m.solverContactPoint(0); if (!p) return; const N = m.normal(), s = flip ? 1 : -1, dx = p.x - c.x, dy = p.y - c.y, dz = p.z - c.z, x = dx * c.lx + dy * c.ly + dz * c.lz, y = dx * c.ux + dy * c.uy + dz * c.uz, z = dx * c.fx + dy * c.fy + dz * c.fz; c.hit(dv, x, y, z, (N.x * c.lx + N.z * c.lz) * s, (N.x * c.fx + N.z * c.fz) * s, tree ? 'tree' : 'car'); }); }); }
  private floor() { for (const l of this.loose) { if (l.hit > 0) l.hit -= DT; if (l.body.isSleeping()) { l.asleep = true; continue; } const p = l.body.translation(), v = l.body.linvel(), g = l.asleep || Math.abs(v.x) + Math.abs(v.z) > 0.05 ? this.T.under(p.x, p.z, this.sp).y : l.y; l.asleep = false; const r = 0.02, deep = g + r - p.y; if (deep > 0) { const q = l.body.rotation(), uy = 1 - 2 * (q.x * q.x + q.z * q.z); l.body.setTranslation({ x: p.x, y: g + r, z: p.z }, false); l.body.setLinvel({ x: v.x * 0.97, y: Math.max(0, -v.y * 0.3), z: v.z * 0.97 }, false); const a = l.body.angvel(); l.body.setAngvel({ x: a.x * 0.96, y: a.y * 0.96, z: a.z * 0.96 }, false); void uy; if (Math.hypot(v.x, v.y, v.z) < 0.3 && Math.hypot(a.x, a.y, a.z) < 0.4) l.body.sleep(); } l.x = p.x; l.y = p.y; l.z = p.z; l.q = l.body.rotation(); } }
  private sp = { i: 0, s: 0, lat: 0, y: 0, nx: 0, ny: 1, nz: 0, kind: 0 };
  /** how much each car is sheltered by the one ahead */
  tows() { for (const a of this.cars) { let best = 0; if (a.v > 25) for (const b of this.cars) { if (b === a) continue; const dx = b.x - a.x, dz = b.z - a.z, al = dx * a.fx + dz * a.fz, ac = Math.abs(dx * a.lx + dz * a.lz); if (al > 3 && al < 34 && ac < 2 && b.v > 15) best = Math.max(best, (1 - (al - 3) / 31) * (1 - ac / 2)); } a.tow += (best - a.tow) * 0.08; } }
  free() { this.w.free(); }
}
export { hands };
