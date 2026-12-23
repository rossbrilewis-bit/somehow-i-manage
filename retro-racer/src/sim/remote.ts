import type { Car } from './car'; import type { Snap } from '../net/wire'; import { clamp, wrap } from './util';
/** Where another player's phone last said its car was, carried forward so it moves smoothly between messages. */
export interface Ghost { x: number; z: number; yaw: number; vx: number; vz: number; w: number; prog: number; age: number; hold: number; last: Snap; at: number; seen: number }
/** Take in a state message. lag = how old it is, in seconds. */
export function receive(c: Car, s: Snap, lag: number, at: number) {
  lag = clamp(lag, 0, 0.3); const g = (c.ghost ??= { x: 0, z: 0, yaw: 0, vx: 0, vz: 0, w: 0, prog: 0, age: 0, hold: 0, last: s, at, seen: 0 });
  g.x = s.x + s.vx * lag; g.z = s.z + s.vz * lag; g.yaw = s.yaw + s.w * lag; g.vx = s.vx; g.vz = s.vz; g.w = s.w; g.prog = s.prog + Math.hypot(s.vx, s.vz) * Math.cos(wrap(s.yaw - Math.atan2(s.vx, s.vz))) * lag; g.age = lag; g.last = s; g.at = at; g.seen++;
  c.boosting = s.boost; c.hand = s.hand; c.gas = s.gas; c.brake = s.brake; c.driftDir = s.dir; c.slip = s.slip; c.skid = s.skid; c.lap = s.lap; c.finished = s.fin; c.best = s.best; c.score = s.score; c.wrecks = s.wrecks; c.zones = s.zones.slice();
  if (g.seen === 1 || Math.hypot(g.x - c.x, g.z - c.z) > 9) { c.x = c.px = g.x; c.z = c.pz = g.z; c.yaw = c.pyaw = g.yaw; c.vx = g.vx; c.vz = g.vz; g.hold = 0; }
}
/** Move a remote car one step. Bumps are predicted here at once, then its owner's word wins. */
export function glide(c: Car, dt: number) {
  c.px = c.x; c.py = c.y; c.pz = c.z; c.pyaw = c.yaw; const g = c.ghost; if (!g) { c.vx = c.vz = 0; return; }
  g.age += dt; g.hold = Math.max(0, g.hold - dt); if (g.age > 0.45) { const f = 1 - Math.min(1, dt * 4); g.vx *= f; g.vz *= f; g.w *= f; }
  g.x += g.vx * dt; g.z += g.vz * dt; g.yaw += g.w * dt; g.prog += (g.vx * Math.sin(g.yaw) + g.vz * Math.cos(g.yaw)) * dt; c.prog = g.prog;
  const free = g.hold > 0, k = 1 - Math.exp(-dt * (free ? 2.5 : 11)), kv = free ? 0 : 1 - Math.exp(-dt * 16);
  c.vx += (g.vx - c.vx) * kv; c.vz += (g.vz - c.vz) * kv; c.yawRate += (g.w - c.yawRate) * (free ? 0 : kv);
  c.x += c.vx * dt + (g.x - c.x) * k; c.z += c.vz * dt + (g.z - c.z) * k; c.yaw += c.yawRate * dt + wrap(g.yaw - c.yaw) * k; c.steer += (g.last.steer - c.steer) * Math.min(1, dt * 12);
  c.lean = clamp(c.yawRate * c.vf * 0.0022, -0.09, 0.09) * (c.spec.model === 'formula' ? 0.35 : 1);
}
