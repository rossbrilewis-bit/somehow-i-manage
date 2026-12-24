// A rock face. It is a height field standing on end: z(x, y) says how far the rock sticks out toward the climber, so a slab, a bulge and
// an overhang are all just slopes. Ledges are steps in it, backed by boxes so the running engine can run, vault and slide on them.
import { World, type BoxDef, type Hit, type PipeDef } from '../move/world';
import { clamp, lerp, sat, smooth } from '../move/dmath';

export type Kind = 'jug' | 'edge' | 'crimp' | 'sloper' | 'loose' | 'lip' | 'bell';
/** tire: how fast it empties an arm. big: room for both hands. */
export const KINDS: Record<Kind, { name: string; tire: number; big: boolean }> = {
  jug: { name: 'Jug', tire: 0.55, big: true }, edge: { name: 'Edge', tire: 1, big: false }, crimp: { name: 'Crimp', tire: 1.75, big: false }, sloper: { name: 'Sloper', tire: 2.2, big: true }, loose: { name: 'Loose', tire: 0.8, big: false }, lip: { name: 'Ledge', tire: 0.45, big: true }, bell: { name: 'Bell', tire: 0.3, big: true },
};
export interface Hold { i: number; x: number; y: number; z: number; nx: number; ny: number; nz: number; kind: Kind; /** half width in metres */ r: number; /** place in the line up the route, -1 for the spares */ o: number; /** out of reach without a jump */ far?: boolean; /** for picking a shape */ seed: number }
export interface Bolt { x: number; y: number; z: number }
export interface Gap { a: number; b: number }
export interface Ledge { y: number; /** the wall behind, and the edge */ back: number; lip: number; gaps: Gap[]; }
/** a stretch of the profile: from y0 to y1 the face runs from z0 to z1 */
export interface Span { y0: number; y1: number; z0: number; z1: number }
export interface Thing { k: 'block' | 'log' | 'bar' | 'rope'; x: number; y: number; z: number; w: number; h: number; d: number }

const h2 = (x: number, y: number, s: number) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** smooth noise from -1 to 1 */
export function noise(x: number, y: number, s: number) { const ix = Math.floor(x), iy = Math.floor(y), u = smooth(x - ix), v = smooth(y - iy); return lerp(lerp(h2(ix, iy, s), h2(ix + 1, iy, s), u), lerp(h2(ix, iy + 1, s), h2(ix + 1, iy + 1, s), u), v) * 2 - 1; }
export class Rnd { constructor(public s: number) { this.s = s >>> 0 || 1; } next() { this.s = (Math.imul(this.s, 1664525) + 1013904223) >>> 0; let t = this.s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; } range(a: number, b: number) { return a + (b - a) * this.next(); } pick<T>(a: readonly T[]) { return a[Math.floor(this.next() * a.length)]; } }

const CELL = 0.25;
export class Wall {
  holds: Hold[] = []; bolts: Bolt[] = []; ledges: Ledge[] = []; spans: Span[] = []; things: Thing[] = []; boxes: BoxDef[] = []; pipes: PipeDef[] = []; /** where the route ends */ top = 0; low = 0; start = { x: 0, z: 1 };
  /** where the route runs, as height and x, so nothing is cut out of the rock underneath it */ line: [number, number][] = [];
  private relief!: Float32Array; private nx = 0; private ny = 0; private rows: Hold[][] = [];
  constructor(public x0: number, public x1: number, public seed: number, public rough: number) {}
  /** Call once spans and ledges are in: works out the lumps and hollows. */
  shape(y1: number) {
    this.nx = Math.ceil((this.x1 - this.x0) / CELL) + 1; this.ny = Math.ceil((y1 - this.low) / CELL) + 2; const a = (this.relief = new Float32Array(this.nx * this.ny)), s = this.seed;
    for (let j = 0; j < this.ny; j++) { const y = this.low + j * CELL; let calm = 1; for (const l of this.ledges) calm = Math.min(calm, y > l.y ? sat((y - l.y - 1.6) / 1.6) : sat((l.y - y - 0.35) / 1.4)); if (this.low >= 0) calm = Math.min(calm, 0.25 + y / 3);
      for (let i = 0; i < this.nx; i++) { const x = this.x0 + i * CELL, side = Math.min(x - this.x0, this.x1 - x); a[j * this.nx + i] = calm * this.rough * (noise(x * 0.23, y * 0.17, s) * 0.62 + noise(x * 0.61, y * 0.44, s + 7) * 0.27 + noise(x * 1.3, y * 1.05, s + 13) * 0.1) - 0.018 * Math.max(0, 7 - side) ** 2; } }
  }
  private path(y: number) { const L = this.line; let i = L.length - 1; while (i > 0 && L[i][0] > y) i--; const a = L[i], b = L[i + 1]; return !b || b[0] <= a[0] ? a[1] : lerp(a[1], b[1], sat((y - a[0]) / (b[0] - a[0]))); }
  /** the plain profile, without lumps */
  profile(y: number) { const S = this.spans; let a = 0, b = S.length - 1; if (y <= S[0].y0) return S[0].z0; while (a < b) { const m = (a + b + 1) >> 1; if (S[m].y0 <= y) a = m; else b = m - 1; } const s = S[a]; return lerp(s.z0, s.z1, sat((y - s.y0) / (s.y1 - s.y0))); }
  /** how far out the rock is */
  z(x: number, y: number): number {
    const fx = clamp((x - this.x0) / CELL, 0, this.nx - 1.001), fy = clamp((y - this.low) / CELL, 0, this.ny - 1.001), i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, a = this.relief, k = j * this.nx + i;
    let z = this.profile(y) + lerp(lerp(a[k], a[k + 1], u), lerp(a[k + this.nx], a[k + this.nx + 1], u), v);
    for (const l of this.ledges) if (l.gaps.length && y < l.y && y > l.y - 7) for (const g of l.gaps) if (x > g.a - 0.3 && x < g.b + 0.3) z -= (l.lip - l.back) * sat((Math.abs(x - this.path(y)) - 1.25) / 0.6) * smooth((y - l.y + 7) / 4) * sat((x - g.a + 0.3) / 0.3) * sat((g.b + 0.3 - x) / 0.3);
    return z;
  }
  /** which way the rock faces, into o */
  normal(x: number, y: number, o: { nx: number; ny: number; nz: number }) { const e = 0.14, dx = (this.z(x + e, y) - this.z(x - e, y)) / (2 * e); let dy = (this.z(x, y + e) - this.z(x, y - e)) / (2 * e); for (const l of this.ledges) if (Math.abs(y - l.y) < e) { const q = y < l.y ? y - e : y + e; dy = (this.z(x, q) - this.z(x, y)) / (q - y); } const l = Math.sqrt(dx * dx + dy * dy + 1); o.nx = -dx / l; o.ny = -dy / l; o.nz = 1 / l; }
  /** steepness: 0 upright, above 0 hanging over, below 0 lying back */
  lean(x: number, y: number) { return clamp((this.z(x, y + 0.45) - this.z(x, y - 0.45)) / 0.9, -2, 3); }
  hold(x: number, y: number, kind: Kind, r: number, o: number, rnd: Rnd, far = false): Hold { const n = { nx: 0, ny: 0, nz: 1 }; this.normal(x, y, n); const h: Hold = { i: this.holds.length, x, y, z: this.z(x, y) + 0.045, ...n, kind, r, o, far, seed: rnd.next() }; this.holds.push(h); return h; }
  /** index the holds by height */
  index() { this.rows = []; for (const h of this.holds) { const k = Math.floor(h.y) + 20; (this.rows[k] ??= []).push(h); } }
  near(y: number, below: number, above: number, f: (h: Hold) => void) { for (let k = Math.floor(y - below) + 20; k <= Math.floor(y + above) + 20; k++) { const r = this.rows[k]; if (r) for (const h of r) f(h); } }
}

/** What the running engine sees: the ledges' boxes and pipes, with the rock itself as one more thing to bump into. */
export class RockWorld extends World {
  constructor(public wall: Wall) { super([{ x: 9999, y: -600, z: 9999, w: 1, h: 1, d: 1, noGrip: true }, ...wall.boxes], wall.pipes); this.boxes[0].y1 = 1e6; this.boxes[0].top = 1e6; }
  ball(x: number, y: number, z: number, r: number, o: Hit, skipBox = -1, skipPipe = -1): boolean {
    const got = super.ball(x, y, z, r, o, skipBox, skipPipe), w = this.wall; if (skipBox === 0 || x < w.x0 || x > w.x1) return got; const gap = z - w.z(x, y); if (gap > r * 2.5) return got;
    const n = o0; w.normal(x, y, n); const pen = r - gap * n.nz; if (pen <= 0 || (got && o.d >= pen)) return got; o.d = pen; o.box = 0; o.pipe = -1; o.nx = n.nx; o.ny = n.ny; o.nz = n.nz; return true;
  }
  ray(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number, o: Hit, skipBox = -1): boolean {
    const got = super.ray(x, y, z, dx, dy, dz, far, o, skipBox); if (Math.abs(dy) > 0.9 || skipBox === 0 || (dz >= 0 && z > this.wall.z(x, y) + 3)) return got; const end = got ? o.d : far, w = this.wall; let was = 0;
    for (let t = 0; ; ) { const a = z + dz * t - w.z(x + dx * t, y + dy * t); if (a <= 0) { let lo = was, hi = t; if (t === 0) return got; for (let k = 0; k < 5; k++) { const m = (lo + hi) / 2; if (z + dz * m - w.z(x + dx * m, y + dy * m) <= 0) hi = m; else lo = m; } const n = o0; w.normal(x + dx * hi, y + dy * hi, n); o.d = hi; o.box = 0; o.pipe = -1; o.nx = n.nx; o.ny = n.ny; o.nz = n.nz; return true; } if (t >= end) return got; was = t; t = Math.min(end, t + Math.max(0.12, a * 0.4)); }
  }
}
const o0 = { nx: 0, ny: 0, nz: 1 };
