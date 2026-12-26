// Writes shapes corner by corner into one list. Every corner carries its surface photo (layer), colour, darkness and how it is to be shaded.
export const LAYERS = ['road', 'tar', 'crack', 'walk', 'pave', 'cobble', 'grass', 'dry', 'sand', 'yard', 'stucco', 'concrete', 'brick', 'brick2', 'corr', 'siding', 'clay', 'shingle', 'flat', 'rust', 'planks', 'board', 'metal', 'fglass', 'fgreen', 'fwhite', 'fbrick', 'fstone', 'fbrown', 'ftan', 'fred', 'fdark', 'fgrey', 'fmix', 'tread'] as const;
export type Layer = (typeof LAYERS)[number];
export const LI = Object.fromEntries(LAYERS.map((l, i) => [l, i])) as Record<Layer, number>;
/** how wide one copy of the photo is, in metres */
export const TILE: Record<Layer, number> = { road: 6, tar: 5, crack: 5, walk: 6, pave: 3, cobble: 2.4, grass: 2.6, dry: 4, sand: 5, yard: 9, stucco: 3, concrete: 3.2, brick: 1.5, brick2: 1.5, corr: 2.2, siding: 1.9, clay: 3, shingle: 3.4, flat: 4, rust: 2, planks: 2.2, board: 3, metal: 2, fglass: 37, fgreen: 40, fwhite: 29.6, fbrick: 22.2, fstone: 22.2, fbrown: 22.2, ftan: 44.4, fred: 44.4, fdark: 29.6, fgrey: 44.4, fmix: 44.4, tread: 1 };
export const SOLID = 0, WINDOW = 1, SHOP = 2, FACADE = 3, SIGN = 4, GLOW = 5;
export type RGB = readonly [number, number, number];
export interface Mat { l: Layer; c?: RGB; m?: number; /** a number from 0 to 1 that tells one window or sign from the next */ s?: number; t?: number; /** spare: for signs, how strongly they shine at night */ x?: number }
export type P3 = readonly [number, number, number];
const WHITE: RGB = [1, 1, 1];
export class Geo {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = []; kind: number[] = []; idx: number[] = [];
  private ox = 0; private oy = 0; private oz = 0; private cs = 1; private sn = 0;
  /** where the next shapes go: a place in the world and a turn */
  frame(x = 0, y = 0, z = 0, yaw = 0) { this.ox = x; this.oy = y; this.oz = z; this.cs = Math.cos(yaw); this.sn = Math.sin(yaw); return this; }
  get n() { return this.pos.length / 3; }
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, M: Mat, ao = 1) {
    const c = M.c ?? WHITE, C = this.cs, S = this.sn; this.pos.push(this.ox + x * C + z * S, this.oy + y, this.oz - x * S + z * C); this.nor.push(Math.round((nx * C + nz * S) * 127), Math.round(ny * 127), Math.round((-nx * S + nz * C) * 127), 0); this.uv.push(u, v);
    this.col.push(Math.min(255, c[0] * 255), Math.min(255, c[1] * 255), Math.min(255, c[2] * 255), Math.max(0, Math.min(255, ao * 255))); this.kind.push(LI[M.l], M.m ?? 0, Math.round((M.x ?? 0) * 255), Math.round((M.s ?? 0) * 255)); return this.n - 1;
  }
  tri(a: number, b: number, c: number) { this.idx.push(a, b, c); }
  /** Four corners, anticlockwise seen from outside. Without `uv` the photo is laid on in metres. */
  quad(a: P3, b: P3, c: P3, d: P3, M: Mat, uv?: readonly number[] | null, ao: number | readonly number[] = 1) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return; nx /= l; ny /= l; nz /= l; const t = M.t ?? TILE[M.l], k = this.n;
    for (let i = 0; i < 4; i++) { const p = i === 0 ? a : i === 1 ? b : i === 2 ? c : d; let u: number, v: number; if (uv) { u = uv[i * 2]; v = uv[i * 2 + 1]; } else if (Math.abs(ny) > 0.75) { u = p[0] / t; v = -p[2] / t; } else { const h = Math.hypot(nx, nz); u = (p[0] * nz - p[2] * nx) / h / t; v = (Math.abs(ny) > 0.2 ? p[1] / h : p[1]) / t; } this.vert(p[0], p[1], p[2], nx, ny, nz, u, v, M, typeof ao === 'number' ? ao : ao[i]); }
    this.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /** A box. `skip` leaves faces out: any of x X y Y z Z (small letter: the lower side). */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, M: Mat, skip = 'y', ao: number | [number, number] = 1, top?: Mat) {
    const lo = typeof ao === 'number' ? ao : ao[0], hi = typeof ao === 'number' ? ao : ao[1], q = [lo, lo, hi, hi], has = (s: string) => !skip.includes(s);
    if (has('Z')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], M, null, q); if (has('z')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], M, null, q);
    if (has('X')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], M, null, q); if (has('x')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], M, null, q);
    if (has('Y')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top ?? M, null, hi); if (has('y')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], M, null, lo * 0.6);
  }
  /** a round bar from a to b, thinner at the end if r1 is given */
  bar(a: P3, b: P3, r0: number, M: Mat, sides = 6, r1 = r0, cap = false, ao = 1) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]) || 1; d[0] /= L; d[1] /= L; d[2] /= L; const h = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let e = [d[1] * h[2] - d[2] * h[1], d[2] * h[0] - d[0] * h[2], d[0] * h[1] - d[1] * h[0]]; const m = Math.hypot(e[0], e[1], e[2]); e = [e[0] / m, e[1] / m, e[2] / m]; const f = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]], k = this.n, t = M.t ?? TILE[M.l];
    for (let i = 0; i <= sides; i++) { const q = i / sides * Math.PI * 2, c = Math.cos(q), s = Math.sin(q), nx = e[0] * c + f[0] * s, ny = e[1] * c + f[1] * s, nz = e[2] * c + f[2] * s; this.vert(a[0] + nx * r0, a[1] + ny * r0, a[2] + nz * r0, nx, ny, nz, i / sides * Math.max(1, Math.round(r0 * 6.3 / t)), 0, M, ao); this.vert(b[0] + nx * r1, b[1] + ny * r1, b[2] + nz * r1, nx, ny, nz, i / sides * Math.max(1, Math.round(r0 * 6.3 / t)), L / t, M, ao); }
    for (let i = 0; i < sides; i++) { const q = k + i * 2; this.idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    if (cap) { const c = this.vert(b[0], b[1], b[2], d[0], d[1], d[2], 0, 0, M, ao), s = this.n; for (let i = 0; i <= sides; i++) { const q = i / sides * Math.PI * 2, x = Math.cos(q), y = Math.sin(q); this.vert(b[0] + (e[0] * x + f[0] * y) * r1, b[1] + (e[1] * x + f[1] * y) * r1, b[2] + (e[2] * x + f[2] * y) * r1, d[0], d[1], d[2], x * r1 / t, y * r1 / t, M, ao); } for (let i = 0; i < sides; i++) this.idx.push(c, s + i, s + i + 1); }
  }
  /** make every triangle face the way its corners say it does */
  settle() { const { pos: p, nor: q, idx: I } = this; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], k = I[i] * 4; if ((uy * vz - uz * vy) * q[k] + (uz * vx - ux * vz) * q[k + 1] + (ux * vy - uy * vx) * q[k + 2] < 0) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } } return this; }
  pack(): Packed { const N = this.n; return { pos: new Float32Array(this.pos), nor: new Int8Array(this.nor), uv: new Float32Array(this.uv), col: new Uint8Array(this.col), kind: new Uint8Array(this.kind), idx: N > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx) }; }
}
export interface Packed { pos: Float32Array; nor: Int8Array; uv: Float32Array; col: Uint8Array; kind: Uint8Array; idx: Uint16Array | Uint32Array }
/** the place of a picture on the sign sheet: [left, top, width, height] in pixels of 2048 */
export const sheet = (x: number, y: number, w: number, h: number): number[] => { const a = (x + 2) / 2048, b = (x + w - 2) / 2048, t = (y + 2) / 2048, u = (y + h - 2) / 2048; return [a, u, b, u, b, t, a, t]; };
export const shopSign = (i: number) => sheet((i % 4) * 512, Math.floor(i / 4) * 128, 512, 128);
export const roadSign = (i: number) => sheet((i % 8) * 256, 1792 + Math.floor(i / 8) * 64, 256, 64);
export const board = (i: number) => sheet(i * 512, 1280, 512, 256), square = (i: number) => sheet(i * 256, 1536, 256, 256);
