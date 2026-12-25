// Rotations and positions for one skeleton, kept in flat arrays. Joints are the 22 standard ones plus three finger joints a hand.
export const J = { Hips: 0, Spine: 1, Chest: 2, Upper: 3, Neck: 4, Head: 5, LClav: 6, LArm: 7, LFore: 8, LHand: 9, RClav: 10, RArm: 11, RFore: 12, RHand: 13, LThigh: 14, LCalf: 15, LFoot: 16, LToe: 17, RThigh: 18, RCalf: 19, RFoot: 20, RToe: 21, LGrip: 22, LTips: 23, LThumb: 24, RGrip: 25, RTips: 26, RThumb: 27 } as const;
export const NJ = 28, NC = 22, PARENT = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20, 9, 22, 9, 13, 25, 13];
const MIRROR = [0, 1, 2, 3, 4, 5, 10, 11, 12, 13, 6, 7, 8, 9, 18, 19, 20, 21, 14, 15, 16, 17];
type A = Float64Array | Float32Array | Int16Array | number[];
export function qmul(o: A, i: number, a: A, j: number, b: A, k: number) {
  const ax = a[j], ay = a[j + 1], az = a[j + 2], aw = a[j + 3], bx = b[k], by = b[k + 1], bz = b[k + 2], bw = b[k + 3];
  o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx; o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
/** o = inverse(a) * b */
export function qdiv(o: A, i: number, a: A, j: number, b: A, k: number) {
  const ax = -a[j], ay = -a[j + 1], az = -a[j + 2], aw = a[j + 3], bx = b[k], by = b[k + 1], bz = b[k + 2], bw = b[k + 3];
  o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx; o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
export function qnorm(o: A, i: number) { const l = 1 / Math.hypot(o[i], o[i + 1], o[i + 2], o[i + 3]); o[i] *= l; o[i + 1] *= l; o[i + 2] *= l; o[i + 3] *= l; }
export function qaxis(o: A, i: number, x: number, y: number, z: number, a: number) { const s = Math.sin(a / 2); o[i] = x * s; o[i + 1] = y * s; o[i + 2] = z * s; o[i + 3] = Math.cos(a / 2); }
export function rot(o: A, i: number, q: A, k: number, x: number, y: number, z: number) {
  const a = q[k], b = q[k + 1], c = q[k + 2], w = q[k + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); o[i] = x + w * tx + b * tz - c * ty; o[i + 1] = y + w * ty + c * tx - a * tz; o[i + 2] = z + w * tz + a * ty - b * tx;
}
/** nlerp toward b by t */
export function qblend(o: A, i: number, a: A, j: number, b: A, k: number, t: number) {
  const s = a[j] * b[k] + a[j + 1] * b[k + 1] + a[j + 2] * b[k + 2] + a[j + 3] * b[k + 3] < 0 ? -t : t, u = 1 - t; o[i] = a[j] * u + b[k] * s; o[i + 1] = a[j + 1] * u + b[k + 1] * s; o[i + 2] = a[j + 2] * u + b[k + 2] * s; o[i + 3] = a[j + 3] * u + b[k + 3] * s; qnorm(o, i);
}

/** Local rotations for the 22 joints, and the hips: x and z off the middle, y as a height, all in leg lengths. */
export class Pose {
  q = new Float64Array(NC * 4); h = new Float64Array(3);
  copy(p: Pose) { this.q.set(p.q); this.h.set(p.h); return this; }
  blend(p: Pose, t: number) { if (t <= 0) return this; if (t >= 1) return this.copy(p); for (let j = 0; j < NC; j++) qblend(this.q, j * 4, this.q, j * 4, p.q, j * 4, t); for (let k = 0; k < 3; k++) this.h[k] += (p.h[k] - this.h[k]) * t; return this; }
  /** blend with a weight for the legs and hips and another for everything above */
  split(p: Pose, legs: number, top: number) { for (let j = 0; j < NC; j++) { const t = j === 0 || j >= J.LThigh ? legs : top; if (t > 0) qblend(this.q, j * 4, this.q, j * 4, p.q, j * 4, t); } for (let k = 0; k < 3; k++) this.h[k] += (p.h[k] - this.h[k]) * legs; return this; }
  mirror() { const q = this.q, t = q.slice(); for (let j = 0; j < NC; j++) { const m = MIRROR[j] * 4, k = j * 4; q[k] = t[m]; q[k + 1] = -t[m + 1]; q[k + 2] = -t[m + 2]; q[k + 3] = t[m + 3]; } this.h[0] *= -1; return this; }
  /** turn one joint by an extra angle about an axis of its parent */
  bend(j: number, x: number, y: number, z: number, a: number) { qaxis(TMP, 0, x, y, z, a); qmul(this.q, j * 4, TMP, 0, this.q, j * 4); return this; }
}
const TMP = new Float64Array(4);

export interface ClipInfo { o: number; n: number; dur: number; loop: number; v: number }
export class Clips {
  info: Record<string, ClipInfo>; private d: Int16Array;
  constructor(meta: { clips: Record<string, ClipInfo> }, buf: ArrayBuffer) { this.info = meta.clips; this.d = new Int16Array(buf); }
  /** Reads a clip at a time in seconds (or, for loops, at a phase from 0 to 1). */
  sample(p: Pose, name: string, t: number, phase = false) {
    const c = this.info[name]; if (!c) throw new Error('no clip ' + name); let f: number, a: number, b: number;
    if (c.loop) { const u = phase ? t : t / c.dur; f = (u - Math.floor(u)) * c.n; a = Math.floor(f) % c.n; b = (a + 1) % c.n; } else { f = Math.min(1, Math.max(0, phase ? t : t / c.dur)) * (c.n - 1); a = Math.floor(f); b = Math.min(a + 1, c.n - 1); }
    f -= Math.floor(f); const d = this.d, q0 = c.o / 2, A = q0 + a * 88, B = q0 + b * 88, h0 = q0 + c.n * 88; for (let j = 0; j < NC; j++) qblend(p.q, j * 4, d, A + j * 4, d, B + j * 4, f);
    for (let k = 0; k < 3; k++) p.h[k] = (d[h0 + a * 3 + k] * (1 - f) + d[h0 + b * 3 + k] * f) / 8192; return p;
  }
}

/** A particular body: joint positions at rest in the T-pose. Works out world transforms and does two-bone reaching. */
export class Rig {
  off = new Float64Array(NJ * 3); g = new Float64Array(NJ * 4); p = new Float64Array(NJ * 3); leg: number; ankle: number; arm: number;
  constructor(rest: number[][], public parent = PARENT) { for (let j = 0; j < NJ; j++) for (let k = 0; k < 3; k++) this.off[j * 3 + k] = rest[j][k] - (parent[j] < 0 ? 0 : rest[parent[j]][k]); this.leg = this.bone(J.LCalf) + this.bone(J.LFoot); this.arm = this.bone(J.LFore) + this.bone(J.LHand); this.ankle = rest[J.LFoot][1]; }
  /** how much longer the arms are drawn. Seen from your own eyes they need to be, or the shoulder end comes into view */ long = 1;
  private far(j: number) { return this.long !== 1 && (j === J.LFore || j === J.LHand || j === J.RFore || j === J.RHand) ? this.long : 1; }
  bone(j: number) { return Math.hypot(this.off[j * 3], this.off[j * 3 + 1], this.off[j * 3 + 2]) * this.far(j); }
  /** local rotations + root placement -> world rotations and positions. tilt (a rotation) is applied about the root point. */
  solve(pose: Pose, x: number, y: number, z: number, root: A) {
    const { g, p } = this; qmul(g, 0, root, 0, pose.q, 0); rot(p, 0, root, 0, pose.h[0] * this.leg, pose.h[1] * this.leg, pose.h[2] * this.leg); p[0] += x; p[1] += y; p[2] += z; for (let j = 1; j < NC; j++) this.child(j, pose);
  }
  private loc = new Float64Array(NC * 4);
  private child(j: number, pose: Pose) { const a = this.parent[j]; qmul(this.g, j * 4, this.g, a * 4, pose.q, j * 4); this.place(j); }
  place(j: number) { const a = this.parent[j], { g, p, off } = this, n = this.far(j); rot(p, j * 3, g, a * 4, off[j * 3] * n, off[j * 3 + 1] * n, off[j * 3 + 2] * n); p[j * 3] += p[a * 3]; p[j * 3 + 1] += p[a * 3 + 1]; p[j * 3 + 2] += p[a * 3 + 2]; }
  /** Moves a limb so its end reaches a point. The joint keeps bending the way it already does. keep = leave hand or foot facing as it was */
  reach(up: number, tx: number, ty: number, tz: number, w = 1, keep = true) {
    if (w <= 0) return; const { g, p } = this, mid = up + 1, end = up + 2, U = up * 3, M = mid * 3, E = end * 3; tx = p[E] + (tx - p[E]) * w; ty = p[E + 1] + (ty - p[E + 1]) * w; tz = p[E + 2] + (tz - p[E + 2]) * w;
    const l1 = this.bone(mid), l2 = this.bone(end), endQ = [g[end * 4], g[end * 4 + 1], g[end * 4 + 2], g[end * 4 + 3]]; let dx = tx - p[U], dy = ty - p[U + 1], dz = tz - p[U + 2], d = Math.hypot(dx, dy, dz) || 1e-6; const full = Math.min(Math.max(d, Math.abs(l1 - l2) + 0.02), (l1 + l2) * 0.998); dx /= d; dy /= d; dz /= d;
    // plane of the bend: where the elbow or knee is now, seen from the new line
    let bx = p[M] - p[U], by = p[M + 1] - p[U + 1], bz = p[M + 2] - p[U + 2], k = bx * dx + by * dy + bz * dz; bx -= dx * k; by -= dy * k; bz -= dz * k; let bl = Math.hypot(bx, by, bz); if (bl < 0.004) { bx = -dy * dx; by = 1 - dy * dy; bz = -dy * dz; bl = Math.hypot(bx, by, bz) || 1; } bx /= bl; by /= bl; bz /= bl;
    const c = Math.min(1, Math.max(-1, (l1 * l1 + full * full - l2 * l2) / (2 * l1 * full))), s = Math.sqrt(1 - c * c), mx = p[U] + (dx * c + bx * s) * l1, my = p[U + 1] + (dy * c + by * s) * l1, mz = p[U + 2] + (dz * c + bz * s) * l1, ex = p[U] + dx * full, ey = p[U + 1] + dy * full, ez = p[U + 2] + dz * full;
    this.swing(up, p[M] - p[U], p[M + 1] - p[U + 1], p[M + 2] - p[U + 2], mx - p[U], my - p[U + 1], mz - p[U + 2]); const ox = this.v; rot(ox, 0, g, mid * 4, 0, 0, 0); // the shin or forearm turns with the thigh or arm, then on to the target
    const q = this.turn; qmul(g, mid * 4, q, 0, g, mid * 4); this.place(mid); rot(ox, 0, g, mid * 4, this.off[E], this.off[E + 1], this.off[E + 2]); this.swing(mid, ox[0], ox[1], ox[2], ex - p[M], ey - p[M + 1], ez - p[M + 2]); this.place(end);
    if (keep) { for (let i = 0; i < 4; i++) g[end * 4 + i] = endQ[i]; } else { qmul(g, end * 4, this.turn, 0, g, end * 4); }
  }
  private v = new Float64Array(3); private turn = new Float64Array(4);
  /** rotate joint j so direction a points along b */
  private swing(j: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
    const q = this.turn, la = Math.hypot(ax, ay, az), lb = Math.hypot(bx, by, bz), k = la * lb; q[0] = (ay * bz - az * by) / k; q[1] = (az * bx - ax * bz) / k; q[2] = (ax * by - ay * bx) / k; q[3] = 1 + (ax * bx + ay * by + az * bz) / k; if (q[3] < 1e-5) { q[0] = 1; q[3] = 0; } qnorm(q, 0); qmul(this.g, j * 4, q, 0, this.g, j * 4);
  }
  /** fingers: 0 relaxed open, 1 closed round a bar */
  fingers(l: number, r: number) {
    for (const [h, a, s] of [[J.LHand, l, 1], [J.RHand, r, -1]] as const) { const o = s > 0 ? 22 : 25; qaxis(TMP, 0, 0, 0, 1, -s * (0.25 + a * 1.25)); qmul(this.g, o * 4, this.g, h * 4, TMP, 0); this.place(o); qaxis(TMP, 0, 0, 0, 1, -s * (0.3 + a * 1.2)); qmul(this.g, (o + 1) * 4, this.g, o * 4, TMP, 0); this.place(o + 1); qaxis(TMP, 0, 0, 1, 0, s * (0.1 + a * 0.5)); qmul(this.g, (o + 2) * 4, this.g, h * 4, TMP, 0); this.place(o + 2); }
  }
}
