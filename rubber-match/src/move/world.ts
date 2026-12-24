// The solid world: boxes (which may be turned or tilted) and round pipes. Everything the body can stand on, hit, vault or hold.
import { clamp, cos, sin } from './dmath';

export interface BoxDef { x: number; y: number; z: number; w: number; h: number; d: number; yaw?: number; pitch?: number; look?: string; tint?: number; /** scenery only, e.g. netting above a wall */ ghost?: boolean; /** too smooth or too high to hold */ noGrip?: boolean }
export interface PipeDef { a: [number, number, number]; b: [number, number, number]; r?: number; look?: string; tint?: number }
export interface Box { i: number; x: number; y: number; z: number; hx: number; hy: number; hz: number; /** columns: the box's own right, up and forward */ m: number[]; x0: number; x1: number; y0: number; y1: number; z0: number; z1: number; top: number; flat: boolean; grip: boolean }
export interface Pipe { i: number; ax: number; ay: number; az: number; ux: number; uy: number; uz: number; len: number; r: number; x0: number; x1: number; y0: number; y1: number; z0: number; z1: number; pole: boolean; bar: boolean }
export interface Hit { d: number; nx: number; ny: number; nz: number; box: number; pipe: number }

/** y of a box is its underside, which is how courses are drawn up. */
export class World {
  boxes: Box[] = []; pipes: Pipe[] = []; poles: Pipe[] = []; bars: Pipe[] = [];
  constructor(boxes: BoxDef[], pipes: PipeDef[] = []) {
    for (const b of boxes) if (!b.ghost) this.addBox(b); for (const p of pipes) this.addPipe(p);
    this.poles = this.pipes.filter(p => p.pole); this.bars = this.pipes.filter(p => p.bar);
  }
  private addBox(b: BoxDef) {
    const cy = cos(b.yaw || 0), sy = sin(b.yaw || 0), cp = cos(b.pitch || 0), sp = sin(b.pitch || 0), hx = b.w / 2, hy = b.h / 2, hz = b.d / 2;
    // yaw about Y after pitch about X
    const m = [cy, 0, -sy, sy * sp, cp, cy * sp, sy * cp, -sp, cy * cp], ex = Math.abs(m[0]) * hx + Math.abs(m[3]) * hy + Math.abs(m[6]) * hz, ey = Math.abs(m[1]) * hx + Math.abs(m[4]) * hy + Math.abs(m[7]) * hz, ez = Math.abs(m[2]) * hx + Math.abs(m[5]) * hy + Math.abs(m[8]) * hz, y = b.y + hy;
    this.boxes.push({ i: this.boxes.length, x: b.x, y, z: b.z, hx, hy, hz, m, x0: b.x - ex, x1: b.x + ex, y0: y - ey, y1: y + ey, z0: b.z - ez, z1: b.z + ez, top: y + hy, flat: !b.pitch, grip: !b.noGrip && !b.pitch });
  }
  private addPipe(p: PipeDef) {
    const [ax, ay, az] = p.a, dx = p.b[0] - ax, dy = p.b[1] - ay, dz = p.b[2] - az, len = Math.sqrt(dx * dx + dy * dy + dz * dz), r = p.r ?? 0.024, ux = dx / len, uy = dy / len, uz = dz / len;
    this.pipes.push({ i: this.pipes.length, ax, ay, az, ux, uy, uz, len, r, x0: Math.min(ax, p.b[0]) - r, x1: Math.max(ax, p.b[0]) + r, y0: Math.min(ay, p.b[1]) - r, y1: Math.max(ay, p.b[1]) + r, z0: Math.min(az, p.b[2]) - r, z1: Math.max(az, p.b[2]) + r, pole: Math.abs(uy) > 0.97 && len > 1.2, bar: Math.abs(uy) < 0.1 && len > 0.5 });
  }

  /** Deepest overlap of a ball with the world. Returns the way out in `o`, or false. skip = box to ignore (being vaulted). */
  ball(x: number, y: number, z: number, r: number, o: Hit, skipBox = -1, skipPipe = -1): boolean {
    let best = 0; o.box = o.pipe = -1;
    for (const b of this.boxes) {
      if (b.i === skipBox || x + r < b.x0 || x - r > b.x1 || y + r < b.y0 || y - r > b.y1 || z + r < b.z0 || z - r > b.z1) continue;
      const px = x - b.x, py = y - b.y, pz = z - b.z, m = b.m, lx = px * m[0] + py * m[1] + pz * m[2], ly = px * m[3] + py * m[4] + pz * m[5], lz = px * m[6] + py * m[7] + pz * m[8];
      let nx = lx - clamp(lx, -b.hx, b.hx), ny = ly - clamp(ly, -b.hy, b.hy), nz = lz - clamp(lz, -b.hz, b.hz), d2 = nx * nx + ny * ny + nz * nz, pen: number;
      if (d2 > r * r) continue;
      if (d2 > 1e-12) { const d = Math.sqrt(d2); pen = r - d; nx /= d; ny /= d; nz /= d; } else {
        const ox = b.hx - Math.abs(lx), oy = b.hy - Math.abs(ly), oz = b.hz - Math.abs(lz); nx = ny = nz = 0;
        if (ox <= oy && ox <= oz) { nx = lx < 0 ? -1 : 1; pen = ox + r; } else if (oy <= oz) { ny = ly < 0 ? -1 : 1; pen = oy + r; } else { nz = lz < 0 ? -1 : 1; pen = oz + r; }
      }
      if (pen > best) { best = pen; o.d = pen; o.box = b.i; o.pipe = -1; o.nx = m[0] * nx + m[3] * ny + m[6] * nz; o.ny = m[1] * nx + m[4] * ny + m[7] * nz; o.nz = m[2] * nx + m[5] * ny + m[8] * nz; }
    }
    for (const p of this.pipes) {
      if (p.i === skipPipe || x + r < p.x0 || x - r > p.x1 || y + r < p.y0 || y - r > p.y1 || z + r < p.z0 || z - r > p.z1) continue;
      const t = clamp((x - p.ax) * p.ux + (y - p.ay) * p.uy + (z - p.az) * p.uz, 0, p.len), nx = x - p.ax - p.ux * t, ny = y - p.ay - p.uy * t, nz = z - p.az - p.uz * t, d = Math.sqrt(nx * nx + ny * ny + nz * nz), pen = r + p.r - d;
      if (pen > best && d > 1e-6) { best = pen; o.d = pen; o.pipe = p.i; o.box = -1; o.nx = nx / d; o.ny = ny / d; o.nz = nz / d; }
    }
    return best > 0;
  }

  /** Straight line against boxes only (pipes are too thin to block sight or a floor). dir must be unit length. */
  ray(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number, o: Hit, skipBox = -1): boolean {
    let best = far; o.box = o.pipe = -1; const ex = x + dx * far, ey = y + dy * far, ez = z + dz * far, qx0 = Math.min(x, ex), qx1 = Math.max(x, ex), qy0 = Math.min(y, ey), qy1 = Math.max(y, ey), qz0 = Math.min(z, ez), qz1 = Math.max(z, ez);
    for (const b of this.boxes) {
      if (b.i === skipBox || qx1 < b.x0 || qx0 > b.x1 || qy1 < b.y0 || qy0 > b.y1 || qz1 < b.z0 || qz0 > b.z1) continue;
      const m = b.m, px = x - b.x, py = y - b.y, pz = z - b.z; let t0 = 0, t1 = best, ax = -1, s = 0;
      for (let k = 0; k < 3; k++) {
        const o0 = px * m[k * 3] + py * m[k * 3 + 1] + pz * m[k * 3 + 2], dd = dx * m[k * 3] + dy * m[k * 3 + 1] + dz * m[k * 3 + 2], h = k === 0 ? b.hx : k === 1 ? b.hy : b.hz;
        if (Math.abs(dd) < 1e-9) { if (Math.abs(o0) > h) { t0 = 2; t1 = 1; break; } continue; }
        let a = (-h - o0) / dd, c = (h - o0) / dd, sg = -1; if (a > c) { const q = a; a = c; c = q; sg = 1; }
        if (a > t0) { t0 = a; ax = k; s = sg; } if (c < t1) t1 = c; if (t0 > t1) break;
      }
      if (t0 > t1 || ax < 0 || t0 >= best) continue;
      best = t0; o.d = t0; o.box = b.i; o.nx = m[ax * 3] * s; o.ny = m[ax * 3 + 1] * s; o.nz = m[ax * 3 + 2] * s;
    }
    return o.box >= 0;
  }

  private tmp: Hit = { d: 0, nx: 0, ny: 0, nz: 0, box: -1, pipe: -1 };
  /** Height of the floor under a point, looking down from `from`. A small ring of rays keeps feet on edges. */
  floor(x: number, z: number, from: number, down: number, o: Hit, spread = 0.12, skipBox = -1): number {
    let y = -1e9; o.ny = 1; o.nx = o.nz = 0; o.box = -1; const h = this.tmp;
    for (let k = 0; k < 5; k++) {
      const ox = k === 1 ? spread : k === 2 ? -spread : 0, oz = k === 3 ? spread : k === 4 ? -spread : 0;
      if (this.ray(x + ox, from, z + oz, 0, -1, 0, down, h, skipBox) && h.ny > 0.55) { const t = from - h.d; if (t > y + (k ? 0.02 : 0)) { y = t; o.box = h.box; o.nx = h.nx; o.ny = h.ny; o.nz = h.nz; } }
    }
    return y;
  }
  /** Is there room for a body of this height standing at y? */
  room(x: number, y: number, z: number, height: number, r = 0.24, skipBox = -1, skipPipe = -1): boolean {
    const h = this.tmp; for (let k = y + r + 0.06; ; k += r * 1.6) { const last = k >= y + height - r; if (this.ball(x, last ? y + height - r : k, z, r, h, skipBox, skipPipe)) return false; if (last) return true; }
  }
}
