// A course worked out from its loop of points: the land as a grid of heights, the solid things on it, the line to fly, and where you are along the lap.
import { place, type Land, type Place } from './courses';
import { Dice, clamp, ease, fbm, lerp, noise, ridge, sat } from './num';
export const HALF = 3600, CELL = 8, N = (HALF * 2) / CELL, W1 = N + 1;
export interface Samp { x: number; z: number; /** ground */ y: number; /** half width */ w: number; tx: number; tz: number; /** bend, 1 / radius, + to the left */ k: number; /** best line, metres off the middle, + to the right */ line: number; s: number }
/** 0 ball, 1 upright post, 2 box turned by its yaw. y is the middle of a ball or box, the foot of a post. */
export interface Solid { k: 0 | 1 | 2; x: number; y: number; z: number; r: number; hx: number; hy: number; hz: number; c: number; s: number }
export interface Prop { k: 'arch' | 'bridge' | 'needle' | 'turbine' | 'crane' | 'rig' | 'ship' | 'balloon' | 'wall' | 'roof' | 'tower' | 'cone'; x: number; y: number; z: number; yaw: number; a: number; b: number; c: number; seed: number }
/** something to fly under or through, for a burst of charge */
export interface Thread { x: number; y: number; z: number; tx: number; tz: number; hw: number; top: number }
/** a wall to fly over (`lo`, the height of its top) or a slab to fly under (`hi`, its underside), all the way across the course */
export interface Hop { s: number; lo: number | null; hi: number | null }
export interface Tunnel { i0: number; i1: number; h: number }
export interface Spot { x: number; y: number; z: number; tx: number; tz: number; s: number }
export interface Where { i: number; s: number; lat: number }
/** how steeply the way over or under a hop is worked out: metres up for each metre along */ const GRADE = 0.3; /** how far above the floor you may fly */ export const ROOF = 185;
const run: Record<Land, number> = { fjord: 120, gulch: 62, port: 60, snow: 140, ember: 105, salt: 240 };

export class Course {
  pl: Place; pts: Samp[] = []; len = 0; H = new Float32Array(W1 * W1); /** metres from the course, for painting */ D = new Float32Array(W1 * W1).fill(9999); solids: Solid[] = []; props: Prop[] = []; threads: Thread[] = []; tunnels: Tunnel[] = []; cones: { x: number; y: number; z: number }[] = []; private map = new Map<number, Solid[]>(); lanes: Uint16Array; hops: Hop[] = [];
  /** for each bit of the lap: how high you have to be, and how high you may be, to clear the walls and slabs ahead and behind */ lo!: Float32Array; hi!: Float32Array; /** 1 / the radius of the best line there: how hard the corner is */ bend!: Float32Array; /** the floor with every cliff and wall made into a slope you can fly: below this nobody can see you */ shade!: Float32Array;
  constructor(id: string, public rev = false) {
    const pl = (this.pl = place(id)); this.loop(); this.land(); this.put(); this.city(); this.bestLine(); this.cone(); for (const s of this.solids) this.file(s); this.lanes = this.block(); this.ways(); void pl;
  }
  // ---------------------------------------------------------------- the loop
  private loop() {
    let P = this.pl.pts; if (this.rev) P = [P[0], ...P.slice(1).reverse()]; const n = P.length, raw: number[][] = [], leg = P.map((a, i) => { const b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { x: (b[0] - a[0]) / l, z: (b[1] - a[1]) / l, l }; });
    // straights joined by round corners. A corner with no size given is as wide as the straights beside it allow.
    const cut = P.map((p, i) => { const u = leg[(i + n - 1) % n], v = leg[i], half = Math.acos(clamp(u.x * v.x + u.z * v.z, -1, 1)) / 2, t = Math.max(1e-6, Math.tan(half)); return { half, t: p[3] ? p[3] * t : -1, k: t }; }); cut.forEach((c, i) => { if (c.t >= 0) return; const a = cut[(i + n - 1) % n], b = cut[(i + 1) % n], la = leg[(i + n - 1) % n].l, lb = leg[i].l; c.t = Math.min(900 * c.k, P[(i + n - 1) % n][3] ? la - a.t - 5 : la * 0.49, P[(i + 1) % n][3] ? lb - b.t - 5 : lb * 0.49); });
    cut.forEach((c, i) => { const over = c.t + cut[(i + 1) % n].t - leg[i].l; if (over > 0) throw new Error(`${this.pl.id}: corners ${i} and ${(i + 1) % n} overlap by ${over.toFixed(0)} m`); });
    const corner = (i: number, from: number, to: number) => { const u = leg[(i + n - 1) % n], v = leg[i], c = cut[i], R = c.t / c.k, q = Math.sign(u.z * v.x - u.x * v.z) || 1, x0 = P[i][0] - u.x * c.t, z0 = P[i][1] - u.z * c.t, m = Math.max(2, Math.ceil((R * c.half * 2) / 6)); for (let j = 0; j <= m; j++) { const f = j / m; if (f < from || f > to) continue; const a = c.half * 2 * f, S = Math.sin(a) * R, C = (1 - Math.cos(a)) * R * q; raw.push([x0 + u.x * S + u.z * C, z0 + u.z * S - u.x * C, i + (f - 0.5) * 0.02]); } };
    corner(0, 0.5, 1); for (let i = 1; i < n; i++) corner(i, 0, 1); corner(0, 0, 0.499); raw.forEach((p, i) => { if (i > n && p[2] < 0.5) p[2] += n; });
    { /* fill in the straights */ const all: number[][] = []; for (let i = 0; i < raw.length; i++) { const a = raw[i], b = raw[(i + 1) % raw.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(l / 6)), e = i + 1 === raw.length ? n : b[2]; for (let j = 0; j < m; j++) all.push([lerp(a[0], b[0], j / m), lerp(a[1], b[1], j / m), lerp(a[2], e, j / m)]); } raw.length = 0; raw.push(...all); }
    let L = 0; const at = [0]; for (let i = 0; i < raw.length; i++) { const a = raw[i], b = raw[(i + 1) % raw.length]; L += Math.hypot(a[0] - b[0], a[1] - b[1]); at.push(L); } this.len = L; const M = Math.round(L / 20), alt = this.rev ? this.pl.alt.map(([s, y]) => [1 - s, y]).reverse() : this.pl.alt; let j = 0, g = 0;
    for (let i = 0; i < M; i++) { const s = (i / M) * L; while (at[j + 1] <= s) j++; while (g < alt.length - 2 && alt[g + 1][0] <= i / M) g++; const t = (s - at[j]) / (at[j + 1] - at[j]), a = raw[j], b = raw[(j + 1) % raw.length], k = clamp(lerp(a[2], j + 1 === raw.length ? n : b[2], t), 0, n - 1e-6), q = Math.floor(k), y = lerp(alt[g][1], alt[g + 1][1], ease(alt[g][0], alt[g + 1][0], i / M)); this.pts.push({ x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t), y, w: lerp(P[q][2], P[(q + 1) % n][2], k - q), tx: 0, tz: 0, k: 0, line: 0, s }); }
    const p = this.pts; for (let i = 0; i < M; i++) { const a = p[(i + M - 1) % M], b = p[(i + 1) % M], l = Math.hypot(b.x - a.x, b.z - a.z); p[i].tx = (b.x - a.x) / l; p[i].tz = (b.z - a.z) / l; } for (let i = 0; i < M; i++) { const a = p[(i + M - 2) % M], b = p[(i + 2) % M]; p[i].k = (a.tz * b.tx - a.tx * b.tz) / 80; }
    for (const [a, b, h] of this.pl.tunnels) { const [q, r] = this.rev ? [1 - b, 1 - a] : [a, b]; this.tunnels.push({ i0: Math.round(q * M), i1: Math.round(r * M), h }); } for (const t of this.tunnels) for (let i = t.i0 - 6; i <= t.i1 + 6; i++) p[i].w = lerp(p[i].w, 62, ease(-6, 0, Math.min(i - t.i0, t.i1 - i)));
  }
  // ---------------------------------------------------------------- the land
  private wild(x: number, z: number): number {
    const s = this.pl.seed;
    switch (this.pl.id) {
      case 'fjord': return 20 + ridge(x / 1500, z / 1500, s, 5) * 520 - 60 + fbm(x / 160, z / 160, s + 9, 3) * 40;
      case 'gulch': { const v = fbm(x / 900, z / 900, s, 5) * 420 - 10, st = 46, k = Math.floor(v / st), f = v / st - k; return (k + ease(0.55, 1, f) * 0.86 + f * 0.14) * st + fbm(x / 70, z / 70, s + 7, 2) * 9; }
      case 'port': { const sea = Math.max(ease(-1500, -900, x + (noise(x / 500, z / 500, s) - 0.5) * 500) * ease(1750, 1350, z + (noise(x / 400, z / 400, s + 1) - 0.5) * 300), ease(-1000, -1400, z)); const hill = ease(2500, 3500, Math.max(Math.abs(x), -z)) * (60 + ridge(x / 900, z / 900, s + 3, 4) * 260); return lerp(-14, 8, sea) + sea * hill; }
      case 'snow': return 30 + ridge(x / 1700, z / 1700, s, 6) * 720 - 60 + fbm(x / 140, z / 140, s + 9, 3) * 34;
      case 'ember': { const r = Math.hypot(x + 250, z - 250), isle = ease(3300, 1500, r + (fbm(x / 700, z / 700, s, 3) - 0.5) * 900), cone = Math.max(0, 1 - r / 1150), c = cone > 0.82 ? 1.64 - cone : cone; return -22 + isle * (34 + ridge(x / 800, z / 800, s, 5) * 230) + c * c * 640 + c * 60; }
      case 'salt': { const m = ease(0.6, 0.66, fbm(x / 800, z / 800, s, 4)); return 5 + fbm(x / 400, z / 400, s + 4, 2) * 5 + m * (90 + fbm(x / 120, z / 120, s + 2, 3) * 60) + ease(2700, 3500, Math.max(Math.abs(x), Math.abs(z))) * ridge(x / 1100, z / 1100, s + 5, 4) * 360; }
    }
  }
  private land() {
    const { H, D, pts: p } = this, M = p.length, F = new Float32Array(W1 * W1), WD = new Float32Array(W1 * W1), id = this.pl.id, R = 560, wr = run[id], seed = this.pl.seed;
    // how far each bit of land is from the course, and what height the course has there
    for (let i = 0; i < M; i++) { const a = p[i], b = p[(i + 1) % M], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz, x0 = Math.max(0, Math.floor((a.x - R + HALF) / CELL)), x1 = Math.min(N, Math.ceil((a.x + R + HALF) / CELL)), z0 = Math.max(0, Math.floor((a.z - R + HALF) / CELL)), z1 = Math.min(N, Math.ceil((a.z + R + HALF) / CELL));
      for (let zi = z0; zi <= z1; zi++) { const Z = zi * CELL - HALF - a.z; for (let xi = x0; xi <= x1; xi++) { const X = xi * CELL - HALF - a.x, d0 = X * X + Z * Z, o = zi * W1 + xi, c = D[o]; if (d0 > (c + 30) * (c + 30)) continue; let t = (X * dx + Z * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = X - dx * t, ez = Z - dz * t, d = Math.sqrt(ex * ex + ez * ez); if (d < c) { D[o] = d; F[o] = a.y + (b.y - a.y) * t; WD[o] = a.w + (b.w - a.w) * t; } } } }
    for (let zi = 0; zi <= N; zi++) { const z = zi * CELL - HALF; for (let xi = 0; xi <= N; xi++) {
      const x = xi * CELL - HALF, o = zi * W1 + xi, d = D[o]; let h = this.wild(x, z); if (d < R) {
        const f = F[o], w = WD[o], n = fbm(x / 210, z / 210, seed + 21, 3), rough = (n - 0.5) * 60, wall = this.pl.walls * (id === 'ember' && f < 6 ? 0.12 + 0.88 * ease(-6, 6, f) : 1) * (0.45 + n * 1.1) * ease(R, R * 0.55, d), high = id === 'port' ? lerp(Math.max(h, f), h, ease(200, R - 20, d)) : Math.max(h, f + wall), fl = f + (f > 0 ? noise(x / 60, z / 60, seed + 31) * 5 + ease(w * 0.35, w, d) * 7 : 0), t = ease(w * 0.98, w + wr, d + rough * sat((d - w) / 40)); let u = t; if (id === 'gulch') { const k = Math.floor(t * 3), g = t * 3 - k; u = Math.min(1, (k + ease(0.2, 0.75, g)) / 3); } h = lerp(fl, high, u); }
      H[o] = h; } }
  }
  ground(x: number, z: number) { const u = clamp((x + HALF) / CELL, 0, N - 0.001), v = clamp((z + HALF) / CELL, 0, N - 0.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = j * W1 + i, H = this.H, p = H[o], q = H[o + 1], r = H[o + W1], t = H[o + W1 + 1]; return a + b < 1 ? p + (q - p) * a + (r - p) * b : t + (r - t) * (1 - a) + (q - t) * (1 - b); }
  /** land or sea, whichever is higher */
  top(x: number, z: number) { return Math.max(0, this.ground(x, z)); }
  slope(x: number, z: number): [number, number, number] { const e = 6, dx = this.top(x - e, z) - this.top(x + e, z), dz = this.top(x, z - e) - this.top(x, z + e), l = Math.hypot(dx, 2 * e, dz); return [dx / l, (2 * e) / l, dz / l]; }
  // ---------------------------------------------------------------- along the lap
  /** nearest place on the lap, looking only near where you last were, so a short cut does not count */
  locate(x: number, z: number, hint: number, reach = 14): Where { const p = this.pts, M = p.length; let bi = hint, bd = 1e12; if (hint < 0) { for (let i = 0; i < M; i++) { const d = (p[i].x - x) ** 2 + (p[i].z - z) ** 2; if (d < bd) { bd = d; bi = i; } } } else for (let q = -reach; q <= reach; q++) { const i = (hint + q + M) % M, d = (p[i].x - x) ** 2 + (p[i].z - z) ** 2; if (d < bd) { bd = d; bi = i; } } const a = p[bi], dx = x - a.x, dz = z - a.z; return { i: bi, s: (a.s + clamp(dx * a.tx + dz * a.tz, -14, 14) + this.len) % this.len, lat: -dx * a.tz + dz * a.tx }; }
  at(s: number, lat = 0): Spot & { w: number } { const M = this.pts.length, f = ((((s / this.len) % 1) + 1) % 1) * M, i = Math.floor(f) % M, t = f - Math.floor(f), a = this.pts[i], b = this.pts[(i + 1) % M], tx = lerp(a.tx, b.tx, t), tz = lerp(a.tz, b.tz, t), l = Math.hypot(tx, tz); return { x: lerp(a.x, b.x, t) - (tz / l) * lat, z: lerp(a.z, b.z, t) + (tx / l) * lat, y: Math.max(0, lerp(a.y, b.y, t)), w: lerp(a.w, b.w, t), tx: tx / l, tz: tz / l, s: (f / M) * this.len }; }
  tunnel(i: number) { for (const t of this.tunnels) if (i >= t.i0 && i <= t.i1) return t; return null; }
  // ---------------------------------------------------------------- things to fly round and under
  private solid(k: 0 | 1 | 2, x: number, y: number, z: number, r: number, hx = 0, hy = 0, hz = 0, yaw = 0) { this.solids.push({ k, x, y, z, r, hx, hy, hz, c: Math.cos(yaw), s: Math.sin(yaw) }); }
  private put() { const M = this.pts.length;
    let n = 0; for (const u of this.pl.put) {
      const s = (this.rev ? 1 - u.s : u.s) * this.len, a = this.at(s), off = (u.off ?? 0) * a.w * (this.rev ? -1 : 1), p = this.at(s, off), g = Math.max(this.ground(p.x, p.z), 0), yaw = Math.atan2(p.tx, p.tz), nx = -p.tz, nz = p.tx, seed = ++n * 7 + this.pl.seed, add = (k: Prop['k'], y: number, A = 0, B = 0, C = 0) => this.props.push({ k, x: p.x, y, z: p.z, yaw, a: A, b: B, c: C, seed });
      const thread = (hw: number, top: number) => this.threads.push({ x: p.x, y: g, z: p.z, tx: p.tx, tz: p.tz, hw, top });
      switch (u.k) {
        case 'arch': { const r = u.r!, t = r * 0.24; add('arch', g, r, t); for (let i = 0; i <= 12; i++) { const q = (i / 12) * Math.PI, X = Math.cos(q) * r; this.solid(0, p.x + nx * X, g + Math.sin(q) * r * 1.15, p.z + nz * X, t * (1.15 - 0.3 * Math.sin(q))); } thread(r - t, g + r * 1.15 - t); break; }
        case 'bridge': { const top = a.y + 66, hw = a.w + 150; add('bridge', top, hw, a.w * 0.5); this.solid(2, p.x, top, p.z, 0, hw, 4, 9, yaw); for (const q of [-1, 1]) this.solid(1, p.x + nx * a.w * 0.5 * q, -20, p.z + nz * a.w * 0.5 * q, 6, 0, top + 20); thread(a.w * 0.5 - 6, top - 5); break; }
        case 'needle': { const h = u.h ?? 125 + (seed % 5) * 14; add('needle', g - 6, 17, h); this.solid(1, p.x, g - 6, p.z, 17, 0, h * 0.45); this.solid(1, p.x, g, p.z, 12, 0, h); break; }
        case 'turbine': add('turbine', g, 104, 46); this.solid(1, p.x, g, p.z, 4, 0, 106); break;
        case 'crane': { const q = off > 0 ? -1 : 1, h = 82, L = 70; add('crane', g, h, L * q); this.solid(1, p.x, g, p.z, 9, 0, h); this.solid(2, p.x + nx * q * L * 0.5, g + h, p.z + nz * q * L * 0.5, 0, L * 0.5 + 14, 4, 5, yaw); break; }
        case 'rig': { add('rig', g, 34, 46); for (const [X, Z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.solid(1, p.x + nx * X * 30 + p.tx * Z * 24, g, p.z + nz * X * 30 + p.tz * Z * 24, 4.5, 0, 50); this.solid(2, p.x, g + 58, p.z, 0, 40, 9, 32, yaw); this.solid(1, p.x + nx * 18, g + 60, p.z + nz * 18, 6, 0, 62); thread(25, g + 48); break; }
        case 'ship': add('ship', 0, 78, 13); this.solid(2, p.x, 8, p.z, 0, 13, 9, 78, yaw); this.solid(2, p.x - p.tx * 52, 24, p.z - p.tz * 52, 0, 11, 12, 10, yaw); break;
        /* across the whole course and into the sides, so the only way on is over it, or under it */
        case 'wall': { const hw = a.w * 1.15 + 75, top = a.y + u.lo!; add('wall', a.y, hw, u.lo!); this.solid(2, p.x, top - 170, p.z, 0, hw, 170, 9, yaw); this.hops.push({ s: a.s, lo: top, hi: null }); break; }
        case 'roof': { const hw = a.w * 1.15 + 75, low = a.y + u.hi!; add('roof', a.y, hw, u.hi!, a.w * 1.06); this.solid(2, p.x, low + 130, p.z, 0, hw, 130, 9, yaw); for (const q of [-1, 1]) this.solid(2, p.x + nx * (a.w * 1.06 + 40) * q, a.y, p.z + nz * (a.w * 1.06 + 40) * q, 0, 40, u.hi! + 4, 9, yaw); this.hops.push({ s: a.s, lo: null, hi: low }); thread(a.w * 1.06, low); break; }
        case 'balloon': add('balloon', g, 96, 12); this.solid(0, p.x, g + 96, p.z, 13); break;
      }
    } void M;
  }
  private city() {
    if (this.pl.id !== 'port') return; const R = new Dice(this.pl.seed), p = this.pts, M = p.length, tall = (d: number) => 45 + d * d * 210;
    const free = (x: number, z: number, r: number) => { const o = Math.round((z + HALF) / CELL) * W1 + Math.round((x + HALF) / CELL), h = this.ground(x, z); return h > 5 && h < 40 && this.D[o] > 0 && Math.abs(x) < HALF - 60 && Math.abs(z) < HALF - 60 && !this.props.some(q => q.k === 'tower' && Math.hypot(q.x - x, q.z - z) < r + Math.max(q.a, q.b) * 1.25) && !this.props.some(q => q.k === 'bridge' && Math.hypot(q.x - x, q.z - z) < q.a + 20); };
    const wide = (x: number, z: number) => { let b = 1e9, w = 0; for (let i = 0; i < M; i += 2) { const d = (p[i].x - x) ** 2 + (p[i].z - z) ** 2; if (d < b) { b = d; w = p[i].w; } } return Math.sqrt(b) - w; };
    const tower = (x: number, z: number, yaw: number, a: number, b: number, h: number) => { const g = this.ground(x, z) - 4; this.props.push({ k: 'tower', x, y: g, z, yaw, a, b, c: h, seed: Math.floor(R.next() * 999) }); this.solid(2, x, g + h / 2, z, 0, a, h / 2, b, yaw); };
    for (let i = 0; i < M; i += 3) for (const q of [-1, 1]) for (const row of [0, 1]) { if (p[i].y < 4 || this.tunnels.some(t => i > t.i0 - 6 && i < t.i1 + 6)) continue; const a = R.in(17, 28), b = R.in(17, 26), off = p[i].w + 26 + a + row * R.in(66, 90), x = p[i].x - p[i].tz * off * q, z = p[i].z + p[i].tx * off * q; if (wide(x, z) > a + 14 && free(x, z, Math.max(a, b) * 1.2)) tower(x, z, Math.atan2(p[i].tx, p[i].tz), a, b, tall(R.next()) + row * 24); }
    for (let i = 0; i < 900; i++) { const x = R.in(-3300, 3300), z = R.in(-3300, 1900), a = R.in(16, 34), b = R.in(16, 34); if (wide(x, z) > 60 && free(x, z, Math.max(a, b) * 1.15)) tower(x, z, Math.round(R.in(0, 3)) * 0.5, a, b, tall(R.next()) * 0.8); }
  }
  private cone() { const step = 420, n = Math.floor(this.len / step); for (let i = 1; i < n; i++) { const s = (i / n) * this.len, a = this.at(s); for (const q of [-1, 1]) { const c = this.at(s, q * a.w * 0.8), g = this.top(c.x, c.z); if (this.tunnel(Math.round((s / this.len) * this.pts.length)) || g > a.y + 26 || this.solids.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 40 + Math.max(o.r, o.k === 2 ? 20 : 0))) continue; this.cones.push({ x: c.x, y: g, z: c.z }); } } }
  private cells(s: Solid) { const r = s.k === 2 ? Math.hypot(s.hx, s.hz) : s.r, o: number[] = []; for (let i = Math.floor((s.x - r - 8) / 160); i <= Math.floor((s.x + r + 8) / 160); i++) for (let j = Math.floor((s.z - r - 8) / 160); j <= Math.floor((s.z + r + 8) / 160); j++) o.push(i * 1000 + j); return o; }
  private file(s: Solid) { for (const c of this.cells(s)) { const l = this.map.get(c); if (l) l.push(s); else this.map.set(c, [s]); } }
  /** How deep a ball of radius r at this point is inside something solid, and which way is out. Null when clear. */
  hit(x: number, y: number, z: number, r: number): { n: [number, number, number]; d: number } | null {
    const l = this.map.get(Math.floor(x / 160) * 1000 + Math.floor(z / 160)); if (!l) return null; let bd = 0, nx = 0, ny = 0, nz = 0;
    for (const s of l) { const X = x - s.x, Z = z - s.z;
      if (s.k === 0) { const Y = y - s.y, m = Math.hypot(X, Y, Z) || 1, d = s.r + r - m; if (d > bd) { bd = d; nx = X / m; ny = Y / m; nz = Z / m; } }
      else if (s.k === 1) { if (y > s.y + s.hy + r) continue; const m = Math.hypot(X, Z) || 1, side = s.r + r - m, up = s.y + s.hy + r - y, d = Math.min(side, up); if (side > 0 && d > bd) { bd = d; if (up < side) { nx = nz = 0; ny = 1; } else { nx = X / m; ny = 0; nz = Z / m; } } }
      else { const u = X * s.c - Z * s.s, v = X * s.s + Z * s.c, Y = y - s.y, dx = s.hx + r - Math.abs(u), dy = s.hy + r - Math.abs(Y), dz = s.hz + r - Math.abs(v), d = Math.min(dx, dy, dz); if (d <= bd) continue; bd = d; if (dy < dx && dy < dz) { nx = nz = 0; ny = Math.sign(Y) || 1; } else if (dx < dz) { const q = Math.sign(u) || 1; nx = s.c * q; ny = 0; nz = -s.s * q; } else { const q = Math.sign(v) || 1; nx = s.s * q; ny = 0; nz = s.c * q; } } }
    if (!bd) return null; const o = this.found; o.n[0] = nx; o.n[1] = ny; o.n[2] = nz; o.d = bd; return o;
  }
  /** the answer hit() gives, used again each time: it is asked thousands of times a second */ private found: { n: [number, number, number]; d: number } = { n: [0, 0, 0], d: 0 };
  // ---------------------------------------------------------------- the line
  /** in wide, across the inside, out wide: the line that bends least. Coarse steps first, then finer ones. */
  private bestLine() {
    const p = this.pts, M = p.length, o = new Float32Array(M), X = new Float32Array(M), Z = new Float32Array(M), K = new Float32Array(M), put = (i: number) => { X[i] = p[i].x - p[i].tz * o[i]; Z[i] = p[i].z + p[i].tx * o[i]; }; for (let i = 0; i < M; i++) put(i);
    const bend = (i: number, g: number) => { const a = (i + M - g) % M, b = (i + g) % M, ux = X[i] - X[a], uz = Z[i] - Z[a], vx = X[b] - X[i], vz = Z[b] - Z[i], wx = X[b] - X[a], wz = Z[b] - Z[a]; return (2 * (ux * vz - uz * vx)) / Math.max(1, Math.sqrt((ux * ux + uz * uz) * (vx * vx + vz * vz) * (wx * wx + wz * wz))); };
    for (const [g, times] of [[8, 260], [5, 220], [3, 200], [2, 120]]) { const h2 = (g * 20) ** 2; for (let it = 0; it < times; it++) { for (let i = 0; i < M; i++) K[i] = bend(i, g); for (let i = 0; i < M; i++) { const k = K[i], m = p[i].w * 0.56, d = -(h2 / 9) * (K[(i + M - g) % M] + K[(i + g) % M] - 2 * k + 0.5 * h2 * k * k * k); o[i] = clamp(o[i] + clamp(d, -3, 3), -m, m); } for (let i = 0; i < M; i++) put(i); } }
    for (let i = 0; i < M; i++) p[i].line = o[i];
  }
  /** which of nine lanes across the course are blocked near the ground, a bit for each */
  private block() { const M = this.pts.length, raw = new Uint16Array(M), out = new Uint16Array(M); this.pts.forEach((p, i) => { for (let j = 0; j < 9; j++) { const l = (j - 4) * 0.2 * p.w, x = p.x - p.tz * l, z = p.z + p.tx * l, g = this.top(x, z); if (g > p.y + 60 || (!this.hops.some(h => Math.abs(h.s - p.s) < 45) && [16, 30, 45].some(h => this.hit(x, g + h, z, 13)))) raw[i] |= 1 << j; } }); for (let i = 0; i < M; i++) out[i] = raw[(i + M - 1) % M] | raw[i] | raw[(i + 1) % M]; return out; }
  /** the heights that clear every wall and slab, and how hard each corner is */
  private ways() {
    const p = this.pts, M = p.length, lo = (this.lo = new Float32Array(M).fill(-99)), hi = (this.hi = new Float32Array(M).fill(9999)), near = (a: number, b: number) => { const d = Math.abs(a - b); return Math.min(d, this.len - d); };
    for (const h of this.hops) for (let i = 0; i < M; i++) { const d = Math.max(0, near(p[i].s, h.s) - 24); if (d > 700) continue; if (h.lo !== null) lo[i] = Math.max(lo[i], h.lo + 16 - d * GRADE); if (h.hi !== null) hi[i] = Math.min(hi[i], h.hi - 12 + d * GRADE); }
    const sh = (this.shade = new Float32Array(M)); for (let i = 0; i < M; i++) { let v = Math.max(0, p[i].y, lo[i]); for (let k = 1; k < 36; k++) v = Math.max(v, p[(i + k) % M].y - k * 20 * GRADE, p[(i + M - k) % M].y - k * 20 * GRADE); sh[i] = v; }
    const X = p.map(q => q.x - q.tz * q.line), Z = p.map(q => q.z + q.tx * q.line), g = 3, raw = new Float32Array(M); for (let i = 0; i < M; i++) { const a = (i + M - g) % M, b = (i + g) % M, A = Math.hypot(X[a] - X[i], Z[a] - Z[i]), B = Math.hypot(X[b] - X[i], Z[b] - Z[i]), D = Math.hypot(X[a] - X[b], Z[a] - Z[b]); raw[i] = (2 * Math.abs((X[i] - X[a]) * (Z[b] - Z[a]) - (Z[i] - Z[a]) * (X[b] - X[a]))) / (A * B * D); } this.bend = raw.map((v, i) => (raw[(i + M - 1) % M] + v * 2 + raw[(i + 1) % M]) / 4);
  }
  /** a height that is right for this bit of the lap: `up` metres over the land, higher over a wall and lower under a slab */
  way(i: number, y: number) { return Math.min(Math.max(y, this.lo[i]), this.hi[i]); }
  /** rings for the time attack, or a line of supplies: spread along the lap, in clear air */
  trail(n: number, seed: number, wide = 0.45, hi = 60, part = 1): Spot[] { const R = new Dice(seed), o: Spot[] = []; for (let i = 0; i < n; i++) for (let k = 0; k < 20; k++) { const a = this.at(((i + 0.7) / n) * this.len * part + k * 11), l = R.in(-wide, wide) * a.w, p = this.at(a.s, l), i0 = Math.round((a.s / this.len) * this.pts.length) % this.pts.length, y = this.way(i0, this.top(p.x, p.z) + R.in(24, hi)); if (this.top(p.x, p.z) > y - 18) continue; if (this.hit(p.x, y, p.z, 24)) continue; o.push({ ...p, y, s: a.s }); break; } return o; }
}
