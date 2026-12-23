import type { Car } from '../sim/car';
/** One car's state on the wire. Whoever owns the car sends it about 30 times a second; positions may be lost, so every packet stands alone. */
export interface Snap { i: number; age: number; out: boolean; boost: boolean; hand: boolean; gas: number; brake: number; dir: number; x: number; z: number; vx: number; vz: number; yaw: number; w: number; steer: number; skid: number; hp: number; by: number; zones: number[]; prog: number; lap: number; wrecks: number; slip: number; score: number; fin: number; best: number }
const SIZE = 48, buf = new Uint8Array(3 + 32 * SIZE), dv = new DataView(buf.buffer), cl = (v: number, m: number) => Math.max(-m, Math.min(m, Math.round(v) || 0)), wr = (a: number) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
export const snapOf = (c: Car, i: number): Snap => ({ i, age: 0, out: c.out, boost: c.boosting, hand: c.hand, gas: c.gas > 0.3 ? 1 : 0, brake: c.brake > 0.3 ? 1 : 0, dir: c.driftDir, x: c.x, z: c.z, vx: c.vx, vz: c.vz, yaw: c.yaw, w: c.yawRate, steer: c.steer, skid: c.skid, hp: c.hp, by: c.by, zones: c.zones, prog: c.prog, lap: c.lap, wrecks: c.wrecks, slip: c.slip, score: c.score, fin: c.finished, best: c.best });
export function encode(seq: number, cars: Snap[]) {
  dv.setUint16(0, seq & 65535); buf[2] = cars.length; let p = 3;
  for (const s of cars) {
    buf[p] = s.i; buf[p + 1] = Math.min(255, Math.round(s.age * 250)); dv.setUint16(p + 2, (s.out ? 1 : 0) | (s.boost ? 2 : 0) | (s.hand ? 4 : 0) | (s.gas ? 8 : 0) | (s.brake ? 16 : 0) | (s.dir > 0 ? 32 : s.dir < 0 ? 64 : 0)); dv.setFloat32(p + 4, s.x); dv.setFloat32(p + 8, s.z);
    dv.setInt16(p + 12, cl(s.vx * 100, 32000)); dv.setInt16(p + 14, cl(s.vz * 100, 32000)); dv.setInt16(p + 16, cl(wr(s.yaw) * 10000, 32000)); dv.setInt16(p + 18, cl(s.w * 1000, 32000)); dv.setInt8(p + 20, cl(s.steer * 100, 100)); buf[p + 21] = Math.max(0, cl(s.skid * 100, 255)); buf[p + 22] = Math.max(0, cl(s.hp * 200, 200)); dv.setInt8(p + 23, s.by);
    for (let k = 0; k < 4; k++) buf[p + 24 + k] = Math.max(0, cl(s.zones[k] * 200, 200)); dv.setFloat32(p + 28, s.prog); buf[p + 32] = s.lap; buf[p + 33] = s.wrecks; dv.setInt16(p + 34, cl(s.slip * 1000, 32000)); dv.setUint32(p + 36, Math.max(0, Math.round(s.score) || 0)); dv.setFloat32(p + 40, s.fin); dv.setFloat32(p + 44, isFinite(s.best) ? s.best : 0); p += SIZE;
  }
  let o = ''; for (let i = 0; i < p; i++) o += String.fromCharCode(buf[i]); return btoa(o);
}
export function decode(t: string): { seq: number; cars: Snap[] } | null {
  let b: string; try { b = atob(t); } catch { return null; } const n = b.charCodeAt(2); if (b.length < 3 || b.length !== 3 + n * SIZE) return null;
  const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); const d = new DataView(u.buffer), cars: Snap[] = [];
  for (let k = 0, p = 3; k < n; k++, p += SIZE) {
    const f = d.getUint16(p + 2), s: Snap = { i: u[p], age: u[p + 1] / 250, out: !!(f & 1), boost: !!(f & 2), hand: !!(f & 4), gas: f & 8 ? 1 : 0, brake: f & 16 ? 1 : 0, dir: f & 32 ? 1 : f & 64 ? -1 : 0, x: d.getFloat32(p + 4), z: d.getFloat32(p + 8), vx: d.getInt16(p + 12) / 100, vz: d.getInt16(p + 14) / 100, yaw: d.getInt16(p + 16) / 10000, w: d.getInt16(p + 18) / 1000, steer: d.getInt8(p + 20) / 100, skid: u[p + 21] / 100, hp: u[p + 22] / 200, by: d.getInt8(p + 23), zones: [u[p + 24] / 200, u[p + 25] / 200, u[p + 26] / 200, u[p + 27] / 200], prog: d.getFloat32(p + 28), lap: u[p + 32], wrecks: u[p + 33], slip: d.getInt16(p + 34) / 1000, score: d.getUint32(p + 36), fin: d.getFloat32(p + 40), best: d.getFloat32(p + 44) || Infinity };
    if ([s.x, s.z, s.prog, s.fin, s.best].some(v => Number.isNaN(v)) || Math.abs(s.x) > 1e5 || Math.abs(s.z) > 1e5 || Math.abs(s.prog) > 1e6) return null; cars.push(s);
  }
  return { seq: d.getUint16(0), cars };
}
