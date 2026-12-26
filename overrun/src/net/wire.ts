// What goes over the air in a race, and how the other phones' cars are kept in step.
//   P  one guest's own car, 30 times a second, to the host
//   S  every car as the host has it, 20 times a second, to every guest, four cars to a packet
// A P or S with only a seat and a time in it is a guest asking how long the way there and back takes, and the answer. Guests set their race clock from it, so "now" is the same moment on every phone.
// Every phone works out every car with the real rules, using the pedals and steering its driver last sent. The news only corrects the small difference, over about a fifth of a second, so nothing jumps, wheels and smoke look right, and cars can lean on each other.
import * as THREE from 'three';
import { hands } from '../sim/car';
import type { Race } from '../sim/race';
import { DT } from '../sim/world';
import { clamp } from '../sim/num';
const r = Math.round, NUM = 26;
const body = (R: Race, i: number) => { const c = R.cars[i]; return [r(c.x * 100), r(c.y * 100), r(c.z * 100), r(c.qx * 1e4), r(c.qy * 1e4), r(c.qz * 1e4), r(c.qw * 1e4), r(c.vx * 100), r(c.vy * 100), r(c.vz * 100), r(c.ax * 1000), r(c.ay * 1000), r(c.az * 1000), r((R.H[i]?.steer ?? 0) * 100), r((R.H[i]?.gas ?? 0) * 100), r((R.H[i]?.brake ?? 0) * 100), +!!R.H[i]?.hand + 2 * +R.gone[i], c.gear, r(R.far[i] * 10), R.laps[i], r(R.lapAt[i] * 1000), r(R.done[i] * 1000), r(R.best[i] * 1000), r(R.last[i] * 1000), r(c.harm[0] * 9) * 1000 + r(c.harm[1] * 9) * 100 + r(c.harm[2] * 9) * 10 + r(c.harm[3] * 9), r(c.rpm)]; };
interface Far { /** the last packet counted */ n: number; heard: number; /** what is still to be put right */ dx: number; dy: number; dz: number; dq: THREE.Quaternion; soft: number }
export interface Link { host: boolean; fast(s: string, to?: number): void; /** real time in seconds; tests bring their own */ now?(): number }
const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), ID = new THREE.Quaternion();
/** One phone's end of a race. Tests run this same code over a bad pretend network. */
export class Talk {
  private far: (Far | null)[] = []; private sent = 0; private tick = 0; /** the host's clock ahead of ours */ drift = 0; private stamp = [-1, -1]; private host: { off: number; offAt: number } = { off: -1e9, offAt: 0 }; lost = false; private clock = 0; /** biggest correction lately, for tests */ worst = 0; jumps = 0; lends = 0;
  constructor(private R: Race, private link: Link) { R.S.entries.forEach((e, i) => { this.far[i] = e.far ? { n: -1, heard: 0, dx: 0, dy: 0, dz: 0, dq: new THREE.Quaternion(), soft: 0 } : null; }); }
  /** before each step: ease the others' cars towards where they really are */
  before() {
    const { R } = this; this.clock += DT; for (let i = 0; i < R.n; i++) { const f = this.far[i]; if (!f || R.gone[i]) continue; const c = R.cars[i]; if (c.hits.some(h => h.what === 'car' && h.v > 0.6)) f.soft = 0.3; if (f.soft > 0) f.soft -= DT; const quiet = this.clock - f.heard > 1.4 && R.t > 1; if (quiet && !R.bots[i] && !R.done[i]) { R.lend(i, true); this.lends++; } if (R.bots[i]) continue;
      const k = 1 - Math.exp(-DT * (f.soft > 0 ? 3 : 11)); if (Math.abs(f.dx) + Math.abs(f.dy) + Math.abs(f.dz) > 1e-4) { const kk = Math.min(k, 0.1 / Math.hypot(f.dx, f.dy, f.dz)), x = f.dx * kk, y = f.dy * kk, z = f.dz * kk; f.dx -= x; f.dy -= y; f.dz -= z; c.body.setTranslation({ x: c.x + x, y: c.y + y, z: c.z + z }, true); } if (Math.abs(f.dq.w) < 0.9999999) { Q.copy(ID).slerp(f.dq, k); f.dq.multiply(Q2.copy(Q).invert()); Q.multiply(Q2.set(c.qx, c.qy, c.qz, c.qw)).normalize(); c.body.setRotation(Q, true); } c.pull(); }
  }
  /** after each step: send what the others need. The clocks are kept together by the guests, who follow the host's */
  after() { const { R, link: L } = this; this.tick++; if (this.lost) return; if (L.host) { if (this.tick % 6 === 0) { const k = Math.ceil(R.n / 4); for (let h = 0; h < k; h++) { const o = [++this.sent, r(R.t * 1000), h * 4]; for (let i = h * 4; i < Math.min(R.n, h * 4 + 4); i++) o.push(...body(R, i)); L.fast('S' + o.join()); } } } else { if (this.tick % 40 === 0) L.fast('P' + [R.me, r(this.now() * 1000)].join()); if (this.tick % 4 === 0) L.fast('P' + [++this.sent, r(R.t * 1000), R.me, ...body(R, R.me)].join()); } }
  private now() { return this.link.now ? this.link.now() : performance.now() / 1000; } private trips: [number, number][] = []; /** half the way there and back, seconds */ get trip() { return this.trips.length ? Math.min(0.2, Math.min(...this.trips.map(q => q[1])) / 2 - 0.004) : 0; }
  /** how old a packet is, once the clocks agree */
  private late(sent: number) { return clamp(this.R.t - sent, 0, 0.4); }
  receive(seat: number, s: string) {
    const { R, link: L } = this, a = s.slice(1).split(',').map(Number); if (a.length === 2 && a.every(isFinite)) { if (L.host) L.fast('S' + [seat, a[1]].join()); else if (a[0] === R.me) { const w = this.now() - a[1] / 1000; if (w >= 0 && w < 3) { this.trips.push([this.now(), w]); this.trips = this.trips.filter(q => this.now() - q[0] < 8); } } return; } if (a.length < 3 + NUM || (a.length - 3) % NUM || a.some(v => !isFinite(v))) return; const n = a[0], t = a[1] / 1000, from = a[2];
    if (L.host) { if (s[0] !== 'P' || a.length !== 3 + NUM) return; const f = this.far[seat]; if (!f || n <= f.n) return; f.n = n; if (R.bots[seat]) { R.lend(seat, false); } this.put(seat, a, 3, this.late(t), f); return; }
    if (s[0] !== 'S') return; const h = from / 4; if (n <= (this.stamp[h] ?? -1)) return; this.stamp[h] = n; /* follow the host's clock, gently: the packet that came quickest shows it best */ { const e = t - R.t; if (e > this.host.off || this.clock - this.host.offAt > 6) { this.host.off = e; this.host.offAt = this.clock; } const d = this.host.off + this.trip; if (Math.abs(d) > 0.01) { const k = Math.abs(d) > 1 ? d : d * 0.15; R.t += k; this.host.off -= k; } this.drift = d; } const late = this.late(t); for (let j = 0; 3 + j * NUM < a.length; j++) { const i = from + j, f = this.far[i]; if (f) this.put(i, a, 3 + j * NUM, late, f); else if (i !== R.me && i < R.n) { /* nothing */ } }
  }
  private put(i: number, a: number[], o: number, late: number, f: Far) {
    const { R } = this, c = R.cars[i], g = (k: number) => a[o + k]; f.heard = this.clock; if (R.bots[i]) R.lend(i, false); if (g(16) & 2) { if (!R.gone[i]) R.drop(i); return; } if (R.gone[i]) return; let x = g(0) / 100, y = g(1) / 100, z = g(2) / 100; const vx = g(7) / 100, vy = g(8) / 100, vz = g(9) / 100, ax = g(10) / 1000, ay = g(11) / 1000, az = g(12) / 1000; x += vx * late; y += vy * late; z += vz * late; const q = Q.set(g(3), g(4), g(5), g(6)).normalize(); if (!isFinite(q.x)) return; const w = Math.hypot(ax, ay, az); if (w > 0.01) q.premultiply(Q2.setFromAxisAngle(V.set(ax / w, ay / w, az / w), w * late));
    const h = (R.H[i] ??= hands()); h.steer = g(13) / 100; h.gas = g(14) / 100; h.brake = g(15) / 100; h.hand = !!(g(16) & 1); if (!c.help.auto || Math.abs(c.gear - g(17)) > 1 || (g(17) < 0) !== (c.gear < 0)) c.gear = clamp(g(17), -1, c.s.gears.length) || 1; const v = g(24); c.harm[0] = Math.floor(v / 1000) / 9; c.harm[1] = Math.floor(v / 100) % 10 / 9; c.harm[2] = Math.floor(v / 10) % 10 / 9; c.harm[3] = v % 10 / 9;
    R.far[i] = g(18) / 10 + c.v * late; R.laps[i] = g(19); R.lapAt[i] = g(20) / 1000; R.done[i] = g(21) / 1000; R.best[i] = g(22) / 1000; R.last[i] = g(23) / 1000; const d = Math.hypot(x - c.x, y - c.y, z - c.z); if (R.t > 1) this.worst = Math.max(this.worst, d); const s = f.soft > 0 ? 0.35 : 1;
    if (d > 9) { this.jumps++; c.body.setTranslation({ x, y, z }, true); c.body.setRotation(q, true); f.dx = f.dy = f.dz = 0; f.dq.identity(); c.spot.i = Math.max(0, R.T.nearest(x, z, 60)); } else { f.dx = x - c.x; f.dy = y - c.y; f.dz = z - c.z; f.dq.copy(q).multiply(Q2.set(c.qx, c.qy, c.qz, c.qw).invert()); if (f.dq.w < 0) f.dq.set(-f.dq.x, -f.dq.y, -f.dq.z, -f.dq.w); } c.body.setLinvel({ x: c.vx + (vx - c.vx) * s, y: c.vy + (vy - c.vy) * s * 0.6, z: c.vz + (vz - c.vz) * s }, true); c.body.setAngvel({ x: c.ax + (ax - c.ax) * s, y: c.ay + (ay - c.ay) * s, z: c.az + (az - c.az) * s }, true); c.pull();
  }
}
const V = new THREE.Vector3();
