// Records a run a few times a second, squeezes it small enough to keep, and plays it back beside you.
import type { Course, Pipe } from '../sim/course';
import type { Mode, Ride } from '../sim/ride';
import { BOOK, type Pose } from '../sim/tricks';
export const HZ = 15; const PI2 = Math.PI * 2, MODES: Mode[] = ['ground', 'air', 'grind', 'bail', 'done', 'hang'];
/** what is kept, and how finely. Angles that jump back by whole turns when you land must not be blended across the jump */
const F: [string, number, boolean?][] = [['s', 40], ['u', 1000], ['y', 100], ['psi', 5000], ['pitch', 5000], ['roll', 5000], ['lean', 2000, true], ['spin', 800, true], ['flip', 800, true], ['revA', 5000, true], ['steer', 9000], ['bars', 1500, true], ['whip', 1500, true], ['kroll', 1500, true], ['yaw', 1500, true], ['kpitch', 1500, true], ['poseW', 9000], ['vy', 500], ['y0', 100], ['v', 500], ['squash', 9000]], N = F.length + 3;
const poses = (r: { sport: Ride['sport'] }) => Object.values(BOOK[r.sport]).filter(t => t.k === 'pose') as Pose[];
export class Tape {
  a: number[] = []; private n = 0;
  constructor(public r: Ride) {}
  tick() { const r = this.r; while (this.n <= r.t * HZ && this.a.length < N * HZ * 150) { this.n++; const g: Record<string, number> = { s: r.s, u: r.u, y: r.y, psi: r.psi, pitch: r.pitch, roll: r.roll, lean: r.lean, spin: r.spin, flip: r.flip, revA: r.revA, steer: r.steer, bars: r.ax.bars, whip: r.ax.whip, kroll: r.ax.roll, yaw: r.ax.yaw, kpitch: r.ax.pitch, poseW: r.poseW, vy: r.vy, y0: r.y0, v: r.v, squash: r.squash }; for (const [k, m] of F) this.a.push(Math.max(-32767, Math.min(32767, Math.round(g[k] * m)))); this.a.push(MODES.indexOf(r.mode) + (r.inPipe ? 10 : 0), r.shown ? poses(r).indexOf(r.shown) : -1, Math.min(32767, Math.round(r.score / 10))); } }
  pack() { const b = new Uint8Array(Int16Array.from(this.a).buffer); let s = ''; for (let i = 0; i < b.length; i += 4096) s += String.fromCharCode(...b.subarray(i, i + 4096)); return btoa(s); }
}
/** looks enough like a Ride for the drawing code */
export class Spirit {
  private d: Int16Array; n: number; r: Ride; score = 0; private P: Pose[]; s = 0; private was = -1;
  constructor(c: Course, code: string | number[]) { if (typeof code === 'string') { const t = atob(code), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); this.d = new Int16Array(b.buffer, 0, b.length >> 1); } else this.d = Int16Array.from(code); this.n = Math.floor(this.d.length / N); if (this.n < 2) throw new Error('empty ghost'); this.r = { c, sport: c.sport, ax: { bars: 0, whip: 0, roll: 0, yaw: 0, pitch: 0 }, fumbled: 0, man: 0, wheel: 0, crouch: 0, shown: null, airW: 0, inPipe: null, rev: false } as unknown as Ride; this.P = poses(c); }
  get len() { return (this.n - 1) / HZ; }
  at(t: number) {
    const x = Math.max(0, Math.min(this.n - 1.001, t * HZ)), i = x | 0, k = x - i, A = i * N, B = A + N, d = this.d, r = this.r as any, jump = Math.abs(d[B] - d[A]) / 40 > 3 || (d[A + F.length] % 10 === 3) !== (d[B + F.length] % 10 === 3); /* put back on after a fall */ F.forEach(([n, m, turns], j) => { const a = d[A + j] / m; let b = d[B + j] / m; if (jump) { const v = k < 0.5 ? a : b; if (n in r.ax) r.ax[n] = v; else if (n === 'kroll') r.ax.roll = v; else if (n === 'kpitch') r.ax.pitch = v; else r[n] = v; return; } if (turns && Math.abs(b - a) > (n === 'lean' ? 1 : n === 'spin' || n === 'flip' || n === 'revA' ? 2 : 0.4)) b = k < 0.5 ? a : b; const v = turns && b !== d[B + j] / m ? a : a + (b - a) * k; if (n in r.ax) r.ax[n] = v; else if (n === 'kroll') r.ax.roll = v; else if (n === 'kpitch') r.ax.pitch = v; else r[n] = v; });
    const m = d[A + F.length]; r.mode = MODES[m % 10]; r.inPipe = m >= 10 ? ({} as Pipe) : null; const p = d[A + F.length + 1]; r.shown = p >= 0 ? this.P[p] : null; { const up = r.mode === 'air' || r.mode === 'bail' ? 1 : 0, dt = Math.max(0, Math.min(0.1, t - this.was)); this.was = t; r.airW = dt ? r.airW + (up - r.airW) * (1 - Math.exp(-dt * 13)) : up; } r.wheel = r.s; this.score = d[A + F.length + 2] * 10; this.s = r.s; void PI2; return this.r;
  }
}
