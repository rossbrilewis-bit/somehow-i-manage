import { clamp, lerp } from './util';
import type { TrackDef } from './trackdefs';

export const STEP = 4; // metres between samples

/** A closed circuit sampled at even spacing. Lateral offsets ("d") are positive to the right of travel. */
export class Track {
  n = 0; len = 0;
  x!: Float32Array; y!: Float32Array; z!: Float32Array;
  tx!: Float32Array; tz!: Float32Array;
  k!: Float32Array;      // signed centre-line curvature, positive = right-hander
  line!: Float32Array;   // racing line lateral offset
  lk!: Float32Array;     // |curvature| of the racing line
  hw: number; wall: number;
  constructor(public def: TrackDef, public reverse = false) {
    this.hw = def.hw; this.wall = def.wall;
    this.build();
  }
  private build() {
    const { def } = this;
    let P = def.pts.map(p => [p[0] * def.scale, p[2] ?? 0, p[1] * def.scale]);
    if (this.reverse) P = [P[0], ...P.slice(1).reverse()];
    const m = P.length, dense: number[][] = [];
    for (let i = 0; i < m; i++) {
      const a = P[(i + m - 1) % m], b = P[i], c = P[(i + 1) % m], d = P[(i + 2) % m];
      for (let j = 0; j < 24; j++) {
        const t = j / 24, t2 = t * t, t3 = t2 * t;
        dense.push([0, 1, 2].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)));
      }
    }
    // Resample by arc length, then relax a little to take out spline wobble.
    let pts = resample(dense, STEP);
    for (let it = 0; it < 6; it++) {
      const N = pts.length;
      pts = pts.map((p, i) => { const a = pts[(i + N - 1) % N], b = pts[(i + 1) % N]; return p.map((v, q) => v * 0.5 + (a[q] + b[q]) * 0.25); });
    }
    pts = resample(pts, STEP);
    const N = (this.n = pts.length);
    const f = () => new Float32Array(N);
    this.x = f(); this.y = f(); this.z = f(); this.tx = f(); this.tz = f(); this.k = f(); this.line = f(); this.lk = f();
    pts.forEach((p, i) => { this.x[i] = p[0]; this.y[i] = p[1]; this.z[i] = p[2]; });
    for (let i = 0; i < N; i++) {
      const a = (i + N - 1) % N, b = (i + 1) % N;
      const dx = this.x[b] - this.x[a], dz = this.z[b] - this.z[a], l = Math.hypot(dx, dz);
      this.tx[i] = dx / l; this.tz[i] = dz / l;
    }
    this.len = N * STEP;
    for (let i = 0; i < N; i++) this.k[i] = curv(this.x, this.z, (i + N - 2) % N, i, (i + 2) % N);
    this.raceLine();
  }
  /** Racing line: every point takes the average curvature of its neighbours, coarse to fine. */
  private raceLine() {
    const { n, line } = this, m = this.hw - 1.7;
    const px = Float32Array.from(this.x), pz = Float32Array.from(this.z);
    const put = (i: number, d: number) => { line[i] = clamp(d, -m, m); px[i] = this.x[i] - this.tz[i] * line[i]; pz[i] = this.z[i] + this.tx[i] * line[i]; };
    const kk = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number) => {
      const abx = bx - ax, abz = bz - az, bcx = cx - bx, bcz = cz - bz, cax = ax - cx, caz = az - cz;
      return 2 * (abz * bcx - abx * bcz) / (Math.sqrt((abx * abx + abz * abz) * (bcx * bcx + bcz * bcz) * (cax * cax + caz * caz)) + 1e-9) * -1;
    };
    for (let step = 32; step >= 1; step = step >> 1) {
      const idx: number[] = []; for (let i = 0; i + step <= n; i += step) idx.push(i);
      const M = idx.length;
      if (M < 8) continue;
      for (let it = 0; it < 60 * Math.sqrt(step); it++) for (let q = 0; q < M; q++) {
        const pp = idx[(q + M - 2) % M], p = idx[(q + M - 1) % M], i = idx[q], nx = idx[(q + 1) % M], nn = idx[(q + 2) % M];
        const r0 = kk(px[pp], pz[pp], px[p], pz[p], px[i], pz[i]), r1 = kk(px[i], pz[i], px[nx], pz[nx], px[nn], pz[nn]);
        const lp = Math.hypot(px[i] - px[p], pz[i] - pz[p]), ln = Math.hypot(px[i] - px[nx], pz[i] - pz[nx]);
        const want = (ln * r0 + lp * r1) / (ln + lp + 1e-6);
        // Offset that puts this point on the chord p..nx, then the sensitivity of curvature to offset.
        const cx = px[nx] - px[p], cz = pz[nx] - pz[p], nX = -this.tz[i], nZ = this.tx[i];
        const den = cx * nZ - cz * nX; if (Math.abs(den) < 1e-6) continue;
        const d0 = clamp(-(cx * (this.z[i] - pz[p]) - cz * (this.x[i] - px[p])) / den, -m * 3, m * 3);
        const e = 0.05, dk = kk(px[p], pz[p], this.x[i] + nX * (d0 + e), this.z[i] + nZ * (d0 + e), px[nx], pz[nx]);
        if (Math.abs(dk) > 1e-9) put(i, d0 + (e / dk) * want);
      }
      if (step > 1) for (let q = 0; q < M; q++) { // fill in between
        const a = idx[q], b = q + 1 < M ? idx[q + 1] : n;
        for (let i = a + 1; i < b; i++) put(i, lerp(line[a], line[b % n], (i - a) / (b - a)));
      }
    }
    for (let i = 0; i < n; i++) this.lk[i] = Math.abs(curv(px, pz, (i + n - 3) % n, i, (i + 3) % n));
    const s = this.lk.slice();
    for (let i = 0; i < n; i++) this.lk[i] = (s[(i + n - 1) % n] + s[i] * 2 + s[(i + 1) % n]) / 4;
  }
  /** Find the nearest segment, starting from a hint. Returns distance along the lap, lateral offset and height. */
  locate(x: number, z: number, hint: number, out: Loc) {
    const { n } = this; let bi = ((Math.round(hint) % n) + n) % n, bd = 1e18;
    if (hint < 0) { for (let i = 0; i < n; i++) { const d = (x - this.x[i]) ** 2 + (z - this.z[i]) ** 2; if (d < bd) { bd = d; bi = i; } } }
    else { const h = bi; for (let j = -6; j <= 6; j++) { const i = (h + j + n) % n, d = (x - this.x[i]) ** 2 + (z - this.z[i]) ** 2; if (d < bd) { bd = d; bi = i; } } }
    const dx = x - this.x[bi], dz = z - this.z[bi];
    const along = dx * this.tx[bi] + dz * this.tz[bi];
    const nb = (bi + (along >= 0 ? 1 : n - 1)) % n, t = clamp(Math.abs(along) / STEP, 0, 1);
    let tx = lerp(this.tx[bi], this.tx[nb], t), tz = lerp(this.tz[bi], this.tz[nb], t); const l = Math.hypot(tx, tz); tx /= l; tz /= l;
    const cx = lerp(this.x[bi], this.x[nb], t), cz = lerp(this.z[bi], this.z[nb], t);
    out.i = bi; out.s = (bi * STEP + along + this.len) % this.len; out.tx = tx; out.tz = tz;
    out.d = (x - cx) * -tz + (z - cz) * tx;
    out.y = lerp(this.y[bi], this.y[nb], t);
    out.slope = (this.y[(bi + 1) % n] - this.y[(bi + n - 1) % n]) / (2 * STEP);
    return out;
  }
  at(s: number, d: number) {
    const { n } = this, q = (((s / STEP) % n) + n) % n, i = Math.floor(q) % n, j = (i + 1) % n, t = q - Math.floor(q);
    const tx = lerp(this.tx[i], this.tx[j], t), tz = lerp(this.tz[i], this.tz[j], t);
    return { x: lerp(this.x[i], this.x[j], t) - tz * d, y: lerp(this.y[i], this.y[j], t), z: lerp(this.z[i], this.z[j], t) + tx * d, yaw: Math.atan2(tx, tz), i };
  }
  /** Fastest speed at each sample for a car, plus the ideal lap time (flying). */
  profile(o: { vmax: number; acc: number; brake: number; grip: number; aero: number }) {
    const { n } = this, v = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const den = this.lk[i] - (o.aero * 0.9) / (o.vmax * o.vmax);
      v[i] = den <= 1e-5 ? o.vmax : Math.min(o.vmax, Math.sqrt((o.grip * 0.9) / den));
    }
    for (let p = 0; p < 2; p++) for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[(i + 1) % n] ** 2 + 2 * o.brake * 0.72 * STEP));
    const f = v.slice(); let t = 0;
    for (let p = 0; p < 2; p++) { t = 0; for (let i = 0; i < n; i++) { const a = f[(i + n - 1) % n]; f[i] = Math.min(f[i], Math.sqrt(a * a + 2 * o.acc * Math.max(0.02, 1 - (a / o.vmax) ** 2) * STEP)); t += STEP / Math.max(3, (f[i] + a) / 2); } }
    return { v, lap: t };
  }
}
export interface Loc { i: number; s: number; d: number; tx: number; tz: number; y: number; slope: number }
export const newLoc = (): Loc => ({ i: -1, s: 0, d: 0, tx: 0, tz: 1, y: 0, slope: 0 });

function curv(x: Float32Array, z: Float32Array, a: number, b: number, c: number) {
  const abx = x[b] - x[a], abz = z[b] - z[a], bcx = x[c] - x[b], bcz = z[c] - z[b], cax = x[a] - x[c], caz = z[a] - z[c];
  const cr = abz * bcx - abx * bcz; // >0 when yaw increases (left turn)
  return -2 * cr / (Math.hypot(abx, abz) * Math.hypot(bcx, bcz) * Math.hypot(cax, caz) + 1e-9);
}
function resample(p: number[][], step: number) {
  const N = p.length, cum = [0];
  for (let i = 0; i < N; i++) { const a = p[i], b = p[(i + 1) % N]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[2] - a[2])); }
  const L = cum[N], n = Math.round(L / step), out: number[][] = [];
  for (let i = 0, j = 0; i < n; i++) {
    const s = (i / n) * L; while (cum[j + 1] < s) j++;
    const t = (s - cum[j]) / (cum[j + 1] - cum[j] || 1), a = p[j % N], b = p[(j + 1) % N];
    out.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]);
  }
  return out;
}
