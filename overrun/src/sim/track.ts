// A course made into a road: where its middle is, how wide, how high, how it leans, what lies beside it, and the quickest way round.
import type { Course } from './courses';
import { clamp, fbm, lerp, smooth, TAU, turn } from './num';
export const TARMAC = 0, KERB = 1, VERGE = 2, OFF = 3, GRAVEL = 4;
export interface Spot { /** nearest sample */ i: number; /** metres along the lap */ s: number; /** metres left of the middle */ lat: number; /** height of the ground there */ y: number; nx: number; ny: number; nz: number; kind: number }
export const spot = (): Spot => ({ i: 0, s: 0, lat: 0, y: 0, nx: 0, ny: 1, nz: 0, kind: 0 });
const STEP = 2;
export class Track {
  n: number; /** length of a lap */ len: number; ds: number; readonly rev: boolean; hw: number;
  x: Float32Array; y: Float32Array; z: Float32Array; /** forwards */ tx: Float32Array; tz: Float32Array; /** how fast it bends: + is left */ bend: Float32Array; /** climb for each metre left */ lean: Float32Array; /** climb for each metre along */ rise: Float32Array;
  /** 0 to 1: a kerb on the left or right */ kerbL: Float32Array; kerbR: Float32Array; /** how far left and right the barriers stand from the middle, 0 for none */ wallL: Float32Array; wallR: Float32Array; /** 1 where a real barrier stands there; elsewhere a bank of earth */ railL: Uint8Array; railR: Uint8Array;
  /** the racing line: how far left of the middle, its bend, and how fast it can be taken with a grip of 1 g and no wings */ line: Float32Array; lineBend: Float32Array;
  /** ground heights on a square grid */ gx = 0; gz = 0; gw = 0; gh = 0; readonly cell = 4; grid!: Float32Array; /** how far each grid point is from the road's edge */ far!: Float32Array; private cells = new Map<number, number[]>();
  constructor(readonly c: Course, rev = false) {
    this.rev = rev; this.hw = c.hw; const P = trace(c, rev), n = (this.n = P.length); this.x = new Float32Array(n); this.y = new Float32Array(n); this.z = new Float32Array(n); let L = 0; P.forEach((p, i) => { this.x[i] = p[0]; this.z[i] = p[1]; this.y[i] = p[2]; const q = P[(i + 1) % n]; L += Math.hypot(q[0] - p[0], q[1] - p[1]); }); this.len = L; this.ds = L / n;
    const f = () => new Float32Array(n); this.tx = f(); this.tz = f(); this.bend = f(); this.lean = f(); this.rise = f(); this.kerbL = f(); this.kerbR = f(); this.wallL = f(); this.wallR = f(); this.line = f(); this.lineBend = f(); this.railL = new Uint8Array(n).fill(1); this.railR = new Uint8Array(n).fill(1);
    const at = (i: number) => (i + n) % n; for (let i = 0; i < n; i++) { const a = at(i - 1), b = at(i + 1), dx = this.x[b] - this.x[a], dz = this.z[b] - this.z[a], l = Math.hypot(dx, dz); this.tx[i] = dx / l; this.tz[i] = dz / l; this.rise[i] = (this.y[b] - this.y[a]) / l; }
    for (let i = 0; i < n; i++) { const a = at(i - 2), b = at(i + 2); this.bend[i] = turn(Math.atan2(this.tx[b], this.tz[b]) - Math.atan2(this.tx[a], this.tz[a])) / (4 * this.ds); } blur(this.bend, 3);
    for (let i = 0; i < n; i++) this.lean[i] = clamp(-this.bend[i] * 30 * c.bank * 0.11 * 2.2, -0.085, 0.085); blur(this.lean, 10);
    // the outside is up: turning left (+bend) lifts the right side, so height falls to the left
    this.race(); this.edges(); this.index(); this.ground();
  }
  /** Shortest bend all the way round, by letting a stretched elastic settle between the edges. */
  private race() {
    const { n } = this, room = this.hw - (this.c.look === 'desert' ? 1.95 : this.c.look === 'forest' ? 1.6 : 1.25), o = this.line; /* the edges are dusty */ const nx = (i: number) => this.tz[i], nz = (i: number) => -this.tx[i]; // left of forwards
    const X = new Float64Array(n), Z = new Float64Array(n); for (let k = 0; k < n; k++) { X[k] = this.x[k]; Z[k] = this.z[k]; }
    for (const [gap, turns] of [[16, 260], [8, 260], [4, 260], [2, 200], [1, 60]] as const) for (let t = 0; t < turns; t++) for (let i = 0; i < n; i++) { const a = (i - gap + n) % n, b = (i + gap) % n, a2 = (i - 2 * gap + n) % n, b2 = (i + 2 * gap) % n; // fourth difference: bend changes slowly
      const wx = (4 * (X[a] + X[b]) - X[a2] - X[b2]) / 6, wz = (4 * (Z[a] + Z[b]) - Z[a2] - Z[b2]) / 6, gx = wx, gz = wz, d = (gx - this.x[i]) * nx(i) + (gz - this.z[i]) * nz(i); o[i] = clamp(lerp(o[i], d, 0.7), -room, room); X[i] = this.x[i] + nx(i) * o[i]; Z[i] = this.z[i] + nz(i) * o[i]; }
    blur(o, 4); for (let i = 0; i < n; i++) { X[i] = this.x[i] + nx(i) * o[i]; Z[i] = this.z[i] + nz(i) * o[i]; }
    for (let i = 0; i < n; i++) { const g = 4, a = (i - g + n) % n, b = (i + g) % n, h1 = Math.atan2(X[i] - X[a], Z[i] - Z[a]), h2 = Math.atan2(X[b] - X[i], Z[b] - Z[i]), l = (Math.hypot(X[i] - X[a], Z[i] - Z[a]) + Math.hypot(X[b] - X[i], Z[b] - Z[i])) / 2; this.lineBend[i] = turn(h2 - h1) / l; } blur(this.lineBend, 3);
  }
  private edges() {
    const { n, c } = this; for (let i = 0; i < n; i++) { const b = this.lineBend[i], L = this.line[i] / this.hw, k = c.look === 'ring' ? smooth(0.0035, 0.008, Math.abs(b)) : 0, wide = smooth(0.3, 0.55, Math.abs(L)); if (L > 0) this.kerbL[i] = k * wide; else this.kerbR[i] = k * wide; this.wallL[i] = this.wallR[i] = this.hw + c.gap; }
    blur(this.kerbL, 5); blur(this.kerbR, 5);
    if (c.look === 'ring') for (let i = 0; i < n; i++) { let m = 0; for (let k = -30; k <= 30; k++) { const b = this.bend[(i + k + n) % n]; if (Math.abs(b) > Math.abs(m)) m = b; } const w = smooth(0.006, 0.02, Math.abs(m)) * 13; if (m > 0) this.wallR[i] += w; else this.wallL[i] += w; } // room to run off on the outside
    if (c.look === 'forest' || c.look === 'desert') { const far = c.look === 'forest' ? 6.2 : 7.5; for (const [W, R, sg] of [[this.wallL, this.railL, -1], [this.wallR, this.railR, 1]] as const) { const need = new Float32Array(n); for (let i = 0; i < n; i++) { let m = 0; for (let k = -12; k <= 14; k++) m = Math.max(m, this.bend[(i + k + n) % n] * sg); need[i] = m > 0.0135 ? 1 : 0; } /* a rail on the outside of every real bend */ for (let i = 0; i < n; i++) { R[i] = need[i]; if (!need[i]) W[i] = this.hw + far; } } }
    // never reach across to another piece of road
    for (let i = 0; i < n; i += 2) for (let j = i + 40; j < n; j += 2) { if (n - j + i < 40) continue; const dx = this.x[j] - this.x[i], dz = this.z[j] - this.z[i], d = Math.hypot(dx, dz); if (d > 70) continue; for (const [a, sx] of [[i, 1], [j, -1]] as const) { const side = (dx * this.tz[a] - dz * this.tx[a]) * sx, W = side > 0 ? this.wallL : this.wallR, m = d / 2 - 1.2; for (let k = -8; k <= 8; k++) { const q = (a + k + n) % n; W[q] = Math.min(W[q], Math.max(this.hw + 0.8, m)); } } }
    const soft = c.look === 'ring' ? 90 : c.look === 'town' ? 8 : 26; blur(this.wallL, soft); blur(this.wallR, soft);
  }
  railed(i: number, left: boolean) { return (left ? this.railL : this.railR)[i] === 1; }
  private index() { for (let i = 0; i < this.n; i++) { const k = key(this.x[i], this.z[i]); (this.cells.get(k) ?? (this.cells.set(k, []), this.cells.get(k)!)).push(i); } }
  /** nearest sample to a point, looking at squares around it; -1 if nothing within `r` */
  nearest(x: number, z: number, r = 60): number { let best = -1, bd = r * r; const m = Math.ceil(r / 24); for (let a = -m; a <= m; a++) for (let b = -m; b <= m; b++) { const l = this.cells.get(key(x + a * 24, z + b * 24)); if (l) for (const i of l) { const d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (d < bd) { bd = d; best = i; } } } return best; }
  /** the ground if there were no road */
  wild(x: number, z: number) { const { c } = this, s = c.seed; if (!c.hills) return -0.2; let h = fbm(x / 260, z / 260, 4, s) * c.hills + fbm(x / 60, z / 60, 3, s + 9) * c.hills * 0.12; if (c.look === 'desert') { const m = fbm(x / 190 + 5, z / 190, 3, s + 4); h = h * 0.5 + smooth(0.02, 0.16, m) * 34 + smooth(0.2, 0.32, m) * 20; } return h; }
  private ground() {
    const { n, cell } = this; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < n; i++) { x0 = Math.min(x0, this.x[i]); x1 = Math.max(x1, this.x[i]); z0 = Math.min(z0, this.z[i]); z1 = Math.max(z1, this.z[i]); } const pad = 200; this.gx = Math.floor((x0 - pad) / 32) * 32; this.gz = Math.floor((z0 - pad) / 32) * 32; this.gw = Math.ceil((x1 + pad - this.gx) / 32) * 8 + 1; this.gh = Math.ceil((z1 + pad - this.gz) / 32) * 8 + 1;
    const G = (this.grid = new Float32Array(this.gw * this.gh)), F = (this.far = new Float32Array(this.gw * this.gh)); const town = this.c.look === 'town', wide = town ? 30 : this.c.look === 'ring' ? 60 : this.c.look === 'desert' ? 20 : 26;
    for (let j = 0; j < this.gh; j++) for (let i = 0; i < this.gw; i++) { const x = this.gx + i * cell, z = this.gz + j * cell; let w = 0, h = 0, near = 1e9, m = 0; const R = 4; for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { const l = this.cells.get(key(x + a * 24, z + b * 24)); if (!l) continue; for (let q = 0; q < l.length; q += 2) { const k = l[q], dx = x - this.x[k], dz = z - this.z[k], d2 = dx * dx + dz * dz; if (d2 > 9216) continue; const d = Math.sqrt(d2), v = 1 / (d2 * d2 * d2 + 1); near = Math.min(near, d); const lat = clamp(dx * this.tz[k] - dz * this.tx[k], -this.hw - 3, this.hw + 3), al = dx * this.tx[k] + dz * this.tz[k]; h += v * (this.y[k] + lat * this.lean[k] + clamp(al, -3, 3) * this.rise[k]); w += v; m++; } }
      const wild = this.wild(x, z), e = near - this.hw; if (!m) { G[j * this.gw + i] = wild; F[j * this.gw + i] = 99; continue; } const r = h / w, t = smooth(this.c.gap + 1.5, this.c.gap + wide, e); let g = lerp(r - 0.12, wild + (r - 0) * smooth(60, 0, e) * 0.35, t); if (this.c.look === 'forest') g += smooth(3, 9, e) * 0.5 * (1 + fbm(x / 14, z / 14, 2, 5)); G[j * this.gw + i] = g; F[j * this.gw + i] = Math.min(99, e); }
  }
  grade(x: number, z: number) { return this.cubic(this.grid, x, z); }
  /** distance beyond the edge of the road, smooth, from the grid */
  off(x: number, z: number) { return this.cubic(this.far, x, z); }
  private cubic(G: Float32Array, x: number, z: number) { const u = clamp((x - this.gx) / this.cell, 0, this.gw - 1.001), v = clamp((z - this.gz) / this.cell, 0, this.gh - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, w = this.gw, k = j * w + i; return a + b < 1 ? G[k] + (G[k + 1] - G[k]) * a + (G[k + w] - G[k]) * b : G[k + w + 1] + (G[k + w] - G[k + w + 1]) * (1 - a) + (G[k + 1] - G[k + w + 1]) * (1 - b); }
  /** height of the road's own surface: its lean, a slight hump in the middle so rain runs off, and the kerbs */
  private skin(i: number, f: number, lat: number) { const j = (i + 1) % this.n, y = lerp(this.y[i], this.y[j], f), l = lerp(this.lean[i], this.lean[j], f), a = Math.abs(lat), k = lerp(lat > 0 ? this.kerbL[i] : this.kerbR[i], lat > 0 ? this.kerbL[j] : this.kerbR[j], f), e = a - this.hw; let h = y + lat * l - (Math.min(a, this.hw) / this.hw) ** 2 * 0.05; if (e > 0) h -= Math.min(e, 3) * 0.035; if (k > 0.3 && e > -0.1 && e < 1.15) h += smooth(-0.1, 0.5, e) * smooth(1.15, 0.95, e) * 0.055 * k; return h; }
  /** What is under a point. Give back the last answer to look near it first. */
  under(x: number, z: number, o: Spot): Spot {
    const { n } = this; let i = o.i, d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (d > 3600) { const q = this.nearest(x, z, 200); if (q >= 0) i = q; } else for (let k = 0; k < 40; k++) { const a = (i + 1) % n, b = (i - 1 + n) % n, da = (this.x[a] - x) ** 2 + (this.z[a] - z) ** 2, db = (this.x[b] - x) ** 2 + (this.z[b] - z) ** 2; if (da < d) { i = a; d = da; } else if (db < d) { i = b; d = db; } else break; }
    let al = (x - this.x[i]) * this.tx[i] + (z - this.z[i]) * this.tz[i]; o.i = i; if (al < 0) { i = (i - 1 + n) % n; al = (x - this.x[i]) * this.tx[i] + (z - this.z[i]) * this.tz[i]; } const f = clamp(al / this.ds, 0, 1), j = (i + 1) % n, cx = lerp(this.x[i], this.x[j], f), cz = lerp(this.z[i], this.z[j], f), tx = lerp(this.tx[i], this.tx[j], f), tz = lerp(this.tz[i], this.tz[j], f), lat = (x - cx) * tz - (z - cz) * tx, e = Math.abs(lat) - this.hw;
    o.s = (i + f) * this.ds; o.lat = lat; const lean = lerp(this.lean[i], this.lean[j], f), rise = lerp(this.rise[i], this.rise[j], f); let y = 0, gl = lean, gr = rise; if (e < 5) y = this.skin(i, f, lat); if (e > 0) gl += lat > 0 ? -0.035 : 0.035;
    if (e > 2.6) { const g = this.grade(x, z), t = smooth(2.6, 5, e); if (e < 5) y = lerp(y, g, t); else y = g; const gx = (this.grade(x + 0.7, z) - this.grade(x - 0.7, z)) / 1.4, gz = (this.grade(x, z + 0.7) - this.grade(x, z - 0.7)) / 1.4, nx0 = lerp(gl * tz + gr * tx, gx, t), nz0 = lerp(-gl * tx + gr * tz, gz, t), l = Math.hypot(nx0, 1, nz0); o.nx = -nx0 / l; o.ny = 1 / l; o.nz = -nz0 / l; }
    else { const sx = gl * tz + gr * tx, sz = -gl * tx + gr * tz, l = Math.hypot(sx, 1, sz); o.nx = -sx / l; o.ny = 1 / l; o.nz = -sz / l; }
    o.y = y; const kerb = lat > 0 ? this.kerbL[i] : this.kerbR[i]; o.kind = e <= 0 ? TARMAC : kerb > 0.3 && e < 1.15 ? KERB : this.c.look === 'town' ? TARMAC : e < 1.2 ? VERGE : this.c.look === 'ring' && this.trap(i, lat) && e > 2.5 ? GRAVEL : OFF; return o;
  }
  /** gravel on the outside of the quick corners */
  trap(i: number, lat: number) { const w = (lat > 0 ? this.wallL : this.wallR)[i]; return w > this.hw + this.c.gap + 4.5; }
  /** where a point on the lap is: `s` metres along, `lat` metres left */
  place(s: number, lat = 0) { const u = ((s % this.len) + this.len) % this.len / this.ds, i = Math.floor(u) % this.n, f = u - Math.floor(u), j = (i + 1) % this.n, tx = lerp(this.tx[i], this.tx[j], f), tz = lerp(this.tz[i], this.tz[j], f); return { i, x: lerp(this.x[i], this.x[j], f) + tz * lat, z: lerp(this.z[i], this.z[j], f) - tx * lat, y: this.skin(i, f, lat), yaw: Math.atan2(tx, tz), tx, tz }; }
  /** how far from a to b going forwards, the short way: negative means behind */
  gap(a: number, b: number) { let d = (b - a) % this.len; if (d > this.len / 2) d -= this.len; if (d < -this.len / 2) d += this.len; return d; }
  at(A: Float32Array, s: number) { const u = ((s % this.len) + this.len) % this.len / this.ds, i = Math.floor(u) % this.n; return lerp(A[i], A[(i + 1) % this.n], u - Math.floor(u)); }
}
const key = (x: number, z: number) => (Math.floor(x / 24) + 5000) * 10000 + Math.floor(z / 24) + 5000;
/** soften a ring of numbers */
export function blur(a: Float32Array, times: number) { const n = a.length; let p = a.slice(), q = a; for (let t = 0; t < times; t++) { for (let i = 0; i < n; i++) q[i] = p[(i - 1 + n) % n] * 0.25 + p[i] * 0.5 + p[(i + 1) % n] * 0.25; p = q.slice(); } }
/** round the corners, walk along in even steps, then ease the bends in and out */
export function trace(c: Course, rev: boolean): [number, number, number][] {
  const pts = rev ? [...c.pts].reverse() : c.pts, m = pts.length, raw: [number, number, number][] = [], cut: { ax: number; az: number; bx: number; bz: number; r: number; sweep: number; cx: number; cz: number; a0: number; y: number }[] = [];
  for (let i = 0; i < m; i++) { const [x, z, r, y] = pts[i], p = pts[(i - 1 + m) % m], q = pts[(i + 1) % m], l1 = Math.hypot(p[0] - x, p[1] - z), l2 = Math.hypot(q[0] - x, q[1] - z), ux = (p[0] - x) / l1, uz = (p[1] - z) / l1, vx = (q[0] - x) / l2, vz = (q[1] - z) / l2, ang = Math.acos(clamp(ux * vx + uz * vz, -1, 1)), t = Math.min(r / Math.tan(ang / 2), l1 * 0.48, l2 * 0.48), R = t * Math.tan(ang / 2), ax = x + ux * t, az = z + uz * t, bx = x + vx * t, bz = z + vz * t, side = Math.sign(-ux * vz + uz * vx) || 1, cx = ax + uz * R * side, cz = az - ux * R * side; let ccx = cx, ccz = cz; if (Math.abs(Math.hypot(cx - bx, cz - bz) - R) > 0.5) { ccx = ax - uz * R * side; ccz = az + ux * R * side; } const a0 = Math.atan2(ax - ccx, az - ccz), a1 = Math.atan2(bx - ccx, bz - ccz); cut.push({ ax, az, bx, bz, r: R, cx: ccx, cz: ccz, a0, sweep: turn(a1 - a0), y }); }
  for (let i = 0; i < m; i++) { const a = cut[i], b = cut[(i + 1) % m], k = Math.max(2, Math.ceil(Math.abs(a.sweep) * a.r)); for (let j = 0; j < k; j++) { const t = a.a0 + a.sweep * j / k; raw.push([a.cx + Math.sin(t) * a.r, a.cz + Math.cos(t) * a.r, a.y]); } const l = Math.hypot(b.ax - a.bx, b.az - a.bz), h = Math.max(1, Math.ceil(l)); for (let j = 0; j < h; j++) { const t = j / h; raw.push([lerp(a.bx, b.ax, t), lerp(a.bz, b.az, t), lerp(a.y, b.y, smooth(0, 1, t))]); } }
  let L = 0; const cum = [0]; raw.forEach((p, i) => { const q = raw[(i + 1) % raw.length]; L += Math.hypot(q[0] - p[0], q[1] - p[1]); cum.push(L); }); const n = Math.round(L / STEP), X = new Float32Array(n), Z = new Float32Array(n), Y = new Float32Array(n); let k = 0; const first = (rev ? 1 - c.start : c.start) * L;
  for (let i = 0; i < n; i++) { const s = (first + i / n * L) % L; if (!i || s < cum[k]) k = 0; while (cum[k + 1] < s) k++; const p = raw[k], q = raw[(k + 1) % raw.length], t = (s - cum[k]) / (cum[k + 1] - cum[k] || 1); X[i] = lerp(p[0], q[0], t); Z[i] = lerp(p[1], q[1], t); Y[i] = lerp(p[2], q[2], t); }
  const ease = c.look === 'town' ? 12 : 34; blur(X, ease); blur(Z, ease); blur(Y, 220); if (c.look !== 'town') for (let i = 0; i < n; i++) Y[i] += Math.sin(i / n * TAU * 13) * 0.5 + Math.sin(i / n * TAU * 29 + 1) * 0.28; return Array.from(X, (x, i) => [x, Z[i], Y[i]]);
}
/** How fast a car can be at every point: no faster than the bend allows, able to stop for what comes next, and to pull away from what came before. `g` sideways grip in m/s2, `dn` extra for each (m/s)2 from the wings, `br` braking, `pull(v)` what the engine gives. Returns speeds; the time for a lap is in `out.t`. */
export function pace(T: Track, g: number, dn: number, br: number, pull: (v: number) => number, top: number, out?: { t: number }): Float32Array {
  const { n } = T, v = new Float32Array(n), ds = T.ds, crest = new Float32Array(n); for (let i = 0; i < n; i++) crest[i] = Math.min(0, (T.rise[(i + 4) % n] - T.rise[(i - 4 + n) % n]) / (8 * ds)); blur(crest, 4);
  for (let i = 0; i < n; i++) { const k = Math.abs(T.lineBend[i]), lean = Math.sign(T.lineBend[i]) * -T.lean[i] * 9.8, G = (g + lean) * (T.c.look === 'forest' || T.c.look === 'desert' ? 0.95 : 1), q = k - dn - crest[i] * g / 9.81; /* light over a crest */ v[i] = Math.min(top, q > 1e-5 ? Math.sqrt(G / q) : top); }
  for (let lap = 0; lap < 2; lap++) { for (let i = n - 1; i >= 0; i--) { const j = (i + 1) % n, side = v[j] * v[j] * Math.abs(T.lineBend[j]) / (g + dn * v[j] * v[j]), a = (br + dn * v[j] * v[j]) * Math.sqrt(Math.max(0.05, 1 - side * side)) + T.rise[j] * 9.8; v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * a * ds)); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, side = v[i] * v[i] * Math.abs(T.lineBend[i]) / (g + dn * v[i] * v[i]), a = Math.min(pull(v[i]), g * Math.sqrt(Math.max(0.05, 1 - side * side))) - T.rise[i] * 9.8; v[j] = Math.min(v[j], Math.sqrt(Math.max(1, v[i] * v[i] + 2 * a * ds))); } }
  if (out) { out.t = 0; for (let i = 0; i < n; i++) out.t += ds / v[i]; } return v;
}
