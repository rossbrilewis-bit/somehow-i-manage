// Drawing board for courses. Metres; x is right, z is up the page, y is height. The same plan feeds the movement engine, the bots and the 3D build.
import type { BoxDef, PipeDef } from '../move/world';
export interface Gate { x: number; y: number; z: number; r: number }
export interface Trial { id: string; name: string; start: [number, number, number]; /** heading in degrees */ yaw: number; gates: Gate[]; /** seconds for gold, silver, bronze */ medals: [number, number, number]; tip: string }
export interface Course {
  id: string; name: string; blurb: string; hall: 'arena' | 'warehouse' | 'gym' | 'neon' | 'training'; w: number; d: number; boxes: BoxDef[]; pipes: PipeDef[]; /** chaser, runner: x, z, heading in degrees */ spawn: [[number, number, number], [number, number, number]]; trials: Trial[]; signs: { x: number; y: number; z: number; yaw: number; w: number; text: string }[]; accent: string; match: boolean;
}
export const RED = 0xc8322b, BLUE = 0x1f5fb8, YEL = 0xe6a91a, GRN = 0x2c9a5f, WHT = 0xe9e7e2, BLK = 0x23262b, ORG = 0xe0692a, TEAL = 0x1b9aa0;
type Pt = [number, number];
/** Phones may disagree about the last digit of a sine, and two players must share exactly the same course. */
const R = (v: number) => Math.round(v * 1e5) / 1e5;
export class Plan {
  boxes: BoxDef[] = []; pipes: PipeDef[] = []; trials: Trial[] = []; signs: Course['signs'] = [];
  constructor(public w: number, public d: number) {}
  box(x: number, z: number, w: number, h: number, d: number, look = 'ply', tint?: number, o: Partial<BoxDef> = {}) { this.boxes.push({ x, y: 0, z, w, h, d, look, ...(tint === undefined ? {} : { tint }), ...o }); return this; }
  pipe(a: [number, number, number], b: [number, number, number], tint?: number, r?: number) { this.pipes.push({ a, b, look: 'steel', ...(tint === undefined ? {} : { tint }), ...(r ? { r } : {}) }); return this; }
  pole(x: number, z: number, h = 3.2, tint?: number, y = 0) { return this.pipe([x, y, z], [x, y + h, z], tint, 0.026); }
  /** rail on two posts: vault it or slide under it */
  rail(a: Pt, b: Pt, h = 1, tint?: number) { this.pipe([a[0], h, a[1]], [b[0], h, b[1]], tint); for (const p of [a, b]) this.pipe([p[0], 0, p[1]], [p[0], h, p[1]], tint); return this; }
  /** swing bar on two poles */
  goal(a: Pt, b: Pt, h = 2.5, tint?: number) { this.pipe([a[0], h, a[1]], [b[0], h, b[1]], tint, 0.022); for (const p of [a, b]) this.pole(p[0], p[1], h + 0.02, tint); return this; }
  /** board on legs. legs above 1.2 m can be spun round */
  deck(x: number, z: number, w: number, d: number, h: number, look = 'ply', tint?: number, up = 0, legs?: number) {
    this.boxes.push({ x, y: h - 0.09, z, w, h: 0.09, d, look, ...(tint === undefined ? {} : { tint }) }); const i = 0.07; for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.pole(x + sx * (w / 2 - i), z + sz * (d / 2 - i), h - 0.09 + (up ? up + 0.09 : 0), legs); return this;
  }
  /** slope climbing toward heading yaw (degrees). x,z is the middle of its foot edge */
  ramp(x: number, z: number, w: number, run: number, h: number, yaw: number, look = 'ply', tint?: number) {
    const a = (yaw * Math.PI) / 180, L = Math.hypot(run, h), p = Math.atan2(h, run), t = 0.09, m = run / 2 + (Math.sin(p) * t) / 2; this.boxes.push({ x: R(x + Math.sin(a) * m), z: R(z + Math.cos(a) * m), y: R(h / 2 - (Math.cos(p) * t) / 2 - t / 2), w, h: t, d: R(L), yaw: a, pitch: R(-p), look, ...(tint === undefined ? {} : { tint }) }); return this;
  }
  /** wall with a gap to vault through */
  window(x: number, z: number, w: number, h: number, yaw: number, gap: number, sill = 0.95, head = 2.05, look = 'ply', tint?: number) {
    const a = (yaw * Math.PI) / 180, c = R(Math.cos(a)), s = R(Math.sin(a)), t = 0.14, side = (w - gap) / 2, o = { yaw: a }; for (const k of [-1, 1]) this.box(x + c * k * (gap + side) / 2, z - s * k * (gap + side) / 2, side, h, t, look, tint, o); this.box(x, z, gap, sill, t, look, tint, o); this.box(x, z, gap, h - head, t, look, tint, { ...o, y: head }); return this;
  }
  /** draw something, then again turned half way round the middle, so both ends are fair */
  twice(f: (p: Plan) => void) {
    const b = this.boxes.length, p = this.pipes.length; f(this); for (const q of this.boxes.slice(b)) this.boxes.push({ ...q, x: -q.x, z: -q.z, yaw: (q.yaw || 0) + Math.PI }); for (const q of this.pipes.slice(p)) this.pipes.push({ ...q, a: [-q.a[0], q.a[1], -q.a[2]], b: [-q.b[0], q.b[1], -q.b[2]] }); return this;
  }
  /** what keeps them in: smooth, too tall to climb */
  edge(h = 5) { const { w, d } = this, t = 0.4, o = { noGrip: true }; this.box(0, -d / 2 - t / 2, w + 2 * t, h, t, 'edge', undefined, o).box(0, d / 2 + t / 2, w + 2 * t, h, t, 'edge', undefined, o).box(-w / 2 - t / 2, 0, t, h, d, 'edge', undefined, o).box(w / 2 + t / 2, 0, t, h, d, 'edge', undefined, o); return this; }
  floor(look: string) { const { w, d } = this; this.boxes.unshift({ x: 0, y: -1, z: 0, w: w + 1.6, h: 1, d: d + 1.6, look }); return this; }
  trial(id: string, name: string, start: [number, number, number], yaw: number, pts: [number, number, number][], medals: [number, number, number], tip: string, r = 1.1) { this.trials.push({ id, name, start, yaw, gates: pts.map(([x, y, z]) => ({ x, y, z, r })), medals, tip }); return this; }
}
