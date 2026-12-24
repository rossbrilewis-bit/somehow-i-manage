// Where a body can go, and how long it takes. Walking links come from the floor plan; every jump, slide and swing in here was
// tried out in the real movement engine beforehand (tools/nav.ts), so bots only attempt what works.
import type { World, Hit } from '../move/world';
export interface NavData { x: number[]; y: number[]; z: number[]; /** walking links: from, to pairs */ w: number[]; /** moves: from, to, heading in hundredths, button, milliseconds */ m: number[] }
export interface Link { to: number; t: number; /** 0 walk, 1 jump, 2 slide, 3 grab, 4 just keep running (drops) */ how: number; dir: number }
export interface Sour { x: number; z: number; how: number; dir: number; until: number }
const hit: Hit = { d: 0, nx: 0, ny: 0, nz: 0, box: -1, pipe: -1 };
export class Nav {
  n: number; out: Link[][]; /** walking ways off each place, 0 to 8 */ wide: number[]; private grid = new Map<number, number[]>();
  constructor(public d: NavData) {
    this.n = d.x.length; this.out = d.x.map(() => []); for (let i = 0; i < d.w.length; i += 2) { const a = d.w[i], b = d.w[i + 1], t = Math.hypot(d.x[a] - d.x[b], d.z[a] - d.z[b], (d.y[a] - d.y[b]) * 1.4) / 6; this.out[a].push({ to: b, t, how: 0, dir: 0 }); this.out[b].push({ to: a, t, how: 0, dir: 0 }); }
    this.wide = this.out.map(l => l.length); for (let i = 0; i < d.m.length; i += 5) this.out[d.m[i]].push({ to: d.m[i + 1], dir: d.m[i + 2] / 100, how: d.m[i + 3], t: d.m[i + 4] / 1000 }); for (let i = 0; i < this.n; i++) { const k = this.key(d.x[i], d.z[i]), q = this.grid.get(k); q ? q.push(i) : this.grid.set(k, [i]); }
  }
  private key(x: number, z: number) { return Math.floor(x + 64) * 256 + Math.floor(z + 64); }
  near(x: number, y: number, z: number): number { let best = -1, bd = 1e9; for (let r = 1; r < 4 && best < 0; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (const k of this.grid.get(this.key(x + i, z + j)) || []) { const dy = this.d.y[k] - y, q = (this.d.x[k] - x) ** 2 + (this.d.z[k] - z) ** 2 + (dy > 0.35 ? dy * dy * 9 : dy * dy * 2); if (q < bd) { bd = q; best = k; } } return best; }
  /** Time from one place to everywhere. ok() can close places off. */
  flood(from: number, to: Float32Array, via: Int32Array, link: (Link | null)[] | null, limit = 9, ok?: (k: number, t: number) => boolean, cost = 1, sour?: Sour[]) {
    to.fill(1e9); via.fill(-1); if (from < 0) return; to[from] = 0; const B = 64, step = 0.05, bins: number[][] = []; bins[0] = [from]; void B;
    for (let b = 0; b < bins.length && b * step < limit; b++) { const q = bins[b]; if (!q) continue; for (let i = 0; i < q.length; i++) { const k = q[i], t = to[k]; if (Math.floor(t / step) !== b) continue; for (const l of this.out[k]) { const nt = t + l.t * (l.how ? (this.wide[l.to] < 2 ? cost + 0.6 : cost) : 1) + (l.how && sour?.length ? this.tried(sour, k, l) : 0); if (nt >= to[l.to] - 1e-4 || (ok && !ok(l.to, nt))) continue; to[l.to] = nt; via[l.to] = k; if (link) link[l.to] = l; const c = Math.floor(nt / step); (bins[c] ||= []).push(l.to); } } }
  }
  /** Extra time for a move that has just gone wrong round here, so somebody who failed at it goes another way. */
  private tried(s: Sour[], k: number, l: Link) { let p = 0; for (const q of s) if (q.how === l.how && Math.abs(q.x - this.d.x[k]) < 0.75 && Math.abs(q.z - this.d.z[k]) < 0.75 && Math.cos(q.dir - l.dir) > 0.8) p += 1.6; return p; }
  /** Can they run straight from here to there? */
  static clear(w: World, x: number, y: number, z: number, X: number, Z: number) { const l = Math.hypot(X - x, Z - z), n = Math.ceil(l / 0.3); for (let i = 1; i <= n; i++) { const px = x + ((X - x) * i) / n, pz = z + ((Z - z) * i) / n, f = w.floor(px, pz, y + 0.45, 0.9, hit); if (f < -1e8) return false; if (!w.room(px, f, pz, 1.7, 0.25)) return false; y = f; } return true; }
}
