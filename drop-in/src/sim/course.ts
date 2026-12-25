// A course: a path through the world, the shape of the ground along it, and everything on it you can jump, ride or grind.
// Everything is measured along the path: s metres from the start, u metres to the right of the middle. No graphics in here.
export type Sport = 'bmx' | 'skate' | 'snow' | 'ski';
export type Skin = 'ply' | 'concrete' | 'dirt' | 'snow' | 'steel' | 'brick' | 'none';
export type RailKind = 'pipe' | 'ledge' | 'box' | 'log' | 'bench' | 'barrier' | 'coping' | 'kerb';
/** a raised piece: h(x) is its height x metres from s0 */
export interface Feat { k: 'kick' | 'land' | 'deck' | 'roll' | 'block'; s0: number; s1: number; u: number; w: number; h: (x: number) => number; top: number; skin: Skin; jump?: Jump }
export interface Jump { /** lip to landing, designed */ d: number; /** upward and forward speed off the lip */ vy: number; vx: number; /** how far below the lip you come down */ drop: number; u: number; /** half the room on the landing */ room: number; lip: number }
export interface Rail { kind: RailKind; /** s, u, height (true height, not above the ground) */ pts: [number, number, number][]; s0: number; s1: number; name: string }
export interface Pipe { s0: number; s1: number; flat: number; r: number; h: number; ease: number; skin: Skin }
export interface Gap { s0: number; s1: number; name: string; pts: number }
export interface Stairs { s0: number; s1: number; h: number; w: number; u: number; n: number }
export interface Prop { k: string; s: number; u: number; r?: number; z?: number }
export const DS = 0.25, G = 9.2;
/** how fast each sport is meant to be going when it meets a jump */
export const VREF: Record<Sport, number> = { bmx: 11.5, skate: 9.2, snow: 14, ski: 15 };
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v), rad = Math.PI / 180;
const smooth = (a: Float32Array, win: number) => { const n = a.length, r = Math.max(1, Math.round(win / DS / 2)), o = new Float32Array(n); let sum = 0; const at = (i: number) => a[clamp(i, 0, n - 1)]; for (let i = -r; i <= r; i++) sum += at(i); for (let i = 0; i < n; i++) { o[i] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); } return o; };
/** the curve of a take-off: flat at the bottom, a degrees at the top, h high */
export const kickLen = (h: number, a: number) => (h / (1 - Math.cos(a * rad))) * Math.sin(a * rad);
const kick = (h: number, a: number) => { const R = h / (1 - Math.cos(a * rad)); return (x: number) => (x <= 0 ? 0 : R - Math.sqrt(Math.max(0, R * R - x * x))); };
/** a landing: a short round top, a straight slope, and a curve out at the bottom */
const landing = (h: number, b: number) => { const m = Math.tan(b * rad), run = h / m, L = run * 1.35 + 0.8; const f = (x: number) => { const t = clamp(x / L, 0, 1), e = 0.16; const g = t < e ? (t * t) / (2 * e) : t < 1 - 0.34 ? t - e / 2 : (() => { const q = (t - 0.66) / 0.34; return 0.66 - e / 2 + 0.34 * (q - (q * q) / 2); })(); return h * (1 - g / (0.66 - e / 2 + 0.17)); }; return { L, f }; };

export class Course {
  len: number; n: number; y0: Float32Array; k: Float32Array; px: Float32Array; pz: Float32Array; th: Float32Array; feats: Feat[]; rails: Rail[]; pipes: Pipe[]; gaps: Gap[]; stairs: Stairs[]; safe: number[]; props: Prop[]; private bins: Feat[][]; signs: { s: number; t: string }[]; start = 6; finish: number;
  constructor(public sport: Sport, public half: number, public skin: Skin, b: Draft) {
    const n = (this.n = b.grade.length); this.len = (n - 1) * DS; this.finish = this.len - 14; const g = smooth(smooth(Float32Array.from(b.grade), 5), 4); this.k = smooth(smooth(Float32Array.from(b.bend), 7), 7);
    this.y0 = new Float32Array(n); this.px = new Float32Array(n); this.pz = new Float32Array(n); this.th = new Float32Array(n);
    for (let i = 1; i < n; i++) { this.y0[i] = this.y0[i - 1] + g[i] * DS + b.hard[i]; const t = (this.th[i] = this.th[i - 1] + this.k[i] * DS); this.px[i] = this.px[i - 1] + Math.sin(t) * DS; this.pz[i] = this.pz[i - 1] - Math.cos(t) * DS; }
    this.feats = b.feats; this.pipes = b.pipes; this.gaps = b.gaps; this.stairs = b.stairs; this.safe = b.safe; this.props = b.props; this.signs = b.signs;
    this.bins = Array.from({ length: Math.ceil(this.len / 4) + 1 }, () => []); for (const f of this.feats) for (let i = Math.max(0, Math.floor(f.s0 / 4)); i <= Math.min(this.bins.length - 1, Math.floor(f.s1 / 4)); i++) this.bins[i].push(f);
    this.rails = b.rails.map(r => ({ kind: r.kind, name: r.name, s0: r.pts[0][0], s1: r.pts[r.pts.length - 1][0], pts: r.pts.map(([s, u, h, abs]) => [s, u, abs === undefined ? this.base(s) + this.cross(s, u) + h : this.base(abs) + this.cross(abs, u) + h] as [number, number, number]) })).sort((a, c) => a.s0 - c.s0);
    for (const f of this.feats) if (f.jump) { /* the ground may fall away under a jump: aim for where the landing really is */ const J = f.jump, sl = f.s1 + J.d; const drop = this.base(f.s1) + f.top - (this.base(sl) + this.feat(sl, J.u)); J.drop = drop; }
  }
  private lerp(a: Float32Array, s: number) { const x = clamp(s / DS, 0, this.n - 1.001), i = x | 0, t = x - i; return a[i] + (a[i + 1] - a[i]) * t; }
  base(s: number) { return this.lerp(this.y0, s); } bend(s: number) { return this.lerp(this.k, s); } head(s: number) { return this.lerp(this.th, s); }
  /** the tilt of the ground through bends, and the walls of a half-pipe */
  cross(s: number, u: number) {
    let y = -clamp(this.bend(s) * 8, -0.3, 0.3) * u;
    for (const p of this.pipes) if (s > p.s0 && s < p.s1) { const e = clamp(Math.min(s - p.s0, p.s1 - s) / p.ease, 0, 1), k = e * e * (3 - 2 * e); y = y * (1 - k) + this.wall(p, u) * k; }
    return y;
  }
  /** height of a half-pipe wall u metres from its middle */
  wall(p: Pipe, u: number) { const x = Math.abs(u) - p.flat; if (x <= 0) return 0; const m = this.lipX(p); return x >= m ? p.h : p.r - Math.sqrt(Math.max(0, p.r * p.r - x * x)); }
  lipX(p: Pipe) { const c = 1 - p.h / p.r; return p.r * Math.sqrt(Math.max(0, 1 - c * c)); }
  pipeAt(s: number) { for (const p of this.pipes) if (s > p.s0 + p.ease * 0.7 && s < p.s1 - p.ease * 0.7) return p; return null; }
  feat(s: number, u: number) { let h = 0; const l = this.bins[clamp(Math.floor(s / 4), 0, this.bins.length - 1)]; for (const f of l) if (s >= f.s0 && s <= f.s1 && Math.abs(u - f.u) <= f.w / 2) { const v = f.h(s - f.s0); if (v > h) h = v; } return h; }
  featAt(s: number, u: number): Feat | null { let h = 0.02, o: Feat | null = null; const l = this.bins[clamp(Math.floor(s / 4), 0, this.bins.length - 1)]; for (const f of l) if (s >= f.s0 && s <= f.s1 && Math.abs(u - f.u) <= f.w / 2) { const v = f.h(s - f.s0); if (v > h) { h = v; o = f; } } return o; }
  y(s: number, u: number) { return this.base(s) + this.cross(s, u) + this.feat(s, u); }
  skinAt(s: number, u: number): Skin { const f = this.featAt(s, u); if (f && f.skin !== 'none') return f.skin; for (const p of this.pipes) if (s > p.s0 && s < p.s1) return p.skin; return this.skin; }
  /** height and side position of a rail at s */
  railAt(r: Rail, s: number): [number, number, number] { const p = r.pts; let i = 0; while (i < p.length - 2 && s > p[i + 1][0]) i++; const a = p[i], b = p[i + 1], t = clamp((s - a[0]) / Math.max(1e-6, b[0] - a[0]), 0, 1); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, (b[2] - a[2]) / Math.max(1e-6, b[0] - a[0])]; }
  /** where that is in the world */
  world(s: number, u: number, o: { x: number; z: number; t: number } = { x: 0, z: 0, t: 0 }) { const t = this.head(s); o.t = t; o.x = this.lerp(this.px, s) + Math.cos(t) * u; o.z = this.lerp(this.pz, s) + Math.sin(t) * u; if (s < 0) { o.x += Math.sin(t) * s; o.z -= Math.cos(t) * s; } else if (s > this.len) { o.x += Math.sin(t) * (s - this.len); o.z -= Math.cos(t) * (s - this.len); } return o; }
}
type Pt = [s: number, u: number, h: number, abs?: number];
export interface JumpOpts { u?: number; w?: number; /** width of the landing */ lw?: number; skin?: Skin; type?: 'table' | 'gap' | 'step'; /** landing this much higher (+) or lower (-) than the lip */ up?: number; name?: string; /** do not move on: another piece sits beside it */ beside?: boolean }
export interface RailOpts { u?: number; h?: number; to?: number; kind?: RailKind; shape?: 'flat' | 'down' | 'rainbow' | 'kink' | 'up'; beside?: boolean; kicker?: boolean; name?: string; u1?: number }
/** Writes a course piece by piece. Every call moves on along the path unless told `beside`. */
export class Draft {
  grade: number[] = [0]; bend: number[] = [0]; hard: number[] = [0]; feats: Feat[] = []; rails: { kind: RailKind; pts: Pt[]; name: string }[] = []; pipes: Pipe[] = []; gaps: Gap[] = []; stairs: Stairs[] = []; safe: number[] = []; props: Prop[] = []; signs: { s: number; t: string }[] = []; private g = 0;
  constructor(public sport: Sport, public half: number, public skin: Skin, public ramp: Skin, slope = 0) { this.g = -slope; this.go(10); this.mark(); }
  get s() { return (this.grade.length - 1) * DS; }
  private go(len: number, g = this.g, k = 0) { for (let i = 0, n = Math.round(len / DS); i < n; i++) { this.grade.push(g); this.bend.push(k); this.hard.push(0); } return this; }
  private mark() { this.safe.push(this.s); }
  /** the everyday slope from here on, metres down per metre */
  slope(v: number) { this.g = -v; return this; }
  flat(len: number) { this.mark(); return this.go(len); }
  /** go down h metres over len */
  down(len: number, h: number) { this.mark(); return this.go(len, -h / len); }
  /** deg to the right (minus is left) over len */
  turn(len: number, deg: number) { this.mark(); return this.go(len, this.g, (deg * rad) / len); }
  sign(t: string) { this.signs.push({ s: this.s, t }); return this; }
  prop(k: string, at: number, u: number, r = 0) { this.props.push({ k, s: this.s + at, u, r }); return this; }
  private kicker(s0: number, h: number, a: number, o: JumpOpts, J?: Jump) { const L = kickLen(h, a); this.feats.push({ k: 'kick', s0, s1: s0 + L, u: o.u ?? 0, w: o.w ?? 4, h: kick(h, a), top: h, skin: o.skin ?? this.ramp, jump: J }); return L; }
  /** A jump that fits the speed of the sport: h is the height of the lip, a how steep it is there. */
  jump(h: number, a: number, o: JumpOpts = {}) {
    const type = o.type ?? 'table', v0 = VREF[this.sport], vl = Math.sqrt(Math.max(9, v0 * v0 - 2 * G * h * 0.9)), vy = vl * Math.sin(a * rad), vx = vl * Math.cos(a * rad), up = o.up ?? 0, hl = Math.max(0.5, h + up); if (!o.beside) this.mark();
    const L = kickLen(h, a), s0 = this.s, lip = s0 + L, b = clamp(a * 0.72, 20, 36), land = landing(hl, b), sweet = land.L * 0.3, fall = h - land.f(sweet); // how far below the lip the sweet spot is
    const T = (vy + Math.sqrt(Math.max(0.2, vy * vy + 2 * G * fall))) / G, d = vx * T, sl = lip + d - sweet, u = o.u ?? 0, lw = o.lw ?? (o.w ?? 4) + 1.4, skin = o.skin ?? this.ramp;
    this.kicker(s0, h, a, o, { d, vy, vx, drop: fall, u, room: lw / 2 - 0.4, lip }); this.feats.push({ k: 'land', s0: sl, s1: sl + land.L, u, w: lw, h: land.f, top: hl, skin });
    if (type === 'table' && sl - lip > 0.6) this.feats.push({ k: 'deck', s0: lip, s1: sl, u, w: Math.min(lw, (o.w ?? 4) + 0.7), h: x => h - 0.05 + (hl - h) * clamp(x / (sl - lip), 0, 1), top: Math.max(h, hl), skin });
    if (o.name || type === 'gap') this.gaps.push({ s0: lip + 0.4, s1: sl, name: o.name ?? 'Gap', pts: Math.round((150 + d * 22) / 10) * 10 });
    return o.beside ? this : this.go(sl + land.L - s0);
  }
  /** a hop-up box you can ride over or grind along either edge */
  ledge(len: number, o: RailOpts = {}) { if (!o.beside) this.mark(); const s = this.s + 2, h = o.h ?? 0.45, u = o.u ?? 0, w = 1.3, n = o.name ?? 'Ledge'; this.feats.push({ k: 'block', s0: s, s1: s + len, u, w, h: () => h, top: h, skin: o.kind === 'box' ? 'steel' : 'concrete' }); for (const e of [-1, 1]) this.rails.push({ kind: o.kind ?? 'ledge', name: n, pts: [[s, u + e * (w / 2 - 0.06), h], [s + len, u + e * (w / 2 - 0.06), h]] }); return o.beside ? this : this.go(len + 4); }
  rail(len: number, o: RailOpts = {}) {
    if (!o.beside) this.mark(); const u = o.u ?? 0, u1 = o.u1 ?? u, h = o.h ?? 0.55, kind = o.kind ?? 'pipe', kl = o.kicker ? kickLen(h + 0.15, 24) : 0, s = this.s + 2 + kl + (o.kicker ? 1.5 : 0), pts: Pt[] = [], sh = o.shape ?? 'flat';
    if (o.kicker) this.feats.push({ k: 'kick', s0: this.s + 2, s1: this.s + 2 + kl, u, w: 1.8, h: kick(h + 0.15, 24), top: h + 0.15, skin: this.ramp });
    if (sh === 'rainbow') for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([s + len * t, u + (u1 - u) * t, h + Math.sin(t * Math.PI) * (o.to ?? 0.9)]); } else if (sh === 'kink') { const q = o.to ?? 0.5; pts.push([s, u, h + q], [s + len * 0.35, u, h + q], [s + len * 0.65, u1, h], [s + len, u1, h]); } else pts.push([s, u, h], [s + len, u1, sh === 'flat' ? h : (o.to ?? h)]);
    this.rails.push({ kind, name: o.name ?? (kind === 'log' ? 'Log' : kind === 'bench' ? 'Bench' : kind === 'barrier' ? 'Barrier' : 'Rail'), pts }); return o.beside ? this : this.go(len + 5 + kl);
  }
  /** a set of steps down, with a rail or a wide stone edge if asked */
  steps(n: number, o: { w?: number; u?: number; rails?: number[]; hubba?: number[]; name?: string } = {}) {
    this.mark(); this.go(1.5, 0); const h = n * 0.17, run = n * 0.34, s = this.s, m = Math.round(run / DS); for (let i = 0; i < m; i++) { this.grade.push(0); this.bend.push(0); this.hard.push(-h / m); } const e = this.s; this.stairs.push({ s0: s, s1: e, h, w: o.w ?? this.half * 2, u: o.u ?? 0, n }); this.gaps.push({ s0: s, s1: e, name: o.name ?? `${n} stairs`, pts: 60 + n * 28 });
    for (const u of o.rails ?? []) this.rails.push({ kind: 'pipe', name: 'Handrail', pts: [[s - 0.7, u, 0.72, s - 0.7], [s, u, 0.72, s - 0.7], [e, u, 0.72, e], [e + 0.9, u, 0.72, e]] });
    for (const u of o.hubba ?? []) this.rails.push({ kind: 'ledge', name: 'Hubba', pts: [[s - 0.9, u, 0.6, s - 0.7], [s, u, 0.6, s - 0.7], [e, u, 0.6, e], [e + 1.1, u, 0.6, e]] });
    return this.go(1.5, 0);
  }
  /** a straight drop off an edge, h metres down */
  drop(h: number, name = 'Drop') { this.mark(); this.go(3, 0); const s = this.s; for (let i = 0; i < 2; i++) { this.grade.push(0); this.bend.push(0); this.hard.push(-h / 2); } this.gaps.push({ s0: s + 0.5, s1: s + 3, name, pts: 100 + Math.round(h * 80) }); return this.go(4, -0.12); }
  /** rounded bumps right across */
  rollers(n: number, h = 0.6, len = 7) { this.mark(); for (let i = 0; i < n; i++) { const s = this.s; this.feats.push({ k: 'roll', s0: s, s1: s + len, u: 0, w: this.half * 2 + 2, h: x => (h * (1 - Math.cos((x / len) * Math.PI * 2))) / 2, top: h, skin: 'none' }); this.go(len); } return this; }
  /** walls either side: ride up one, fly, come back down and cross to the other */
  pipe(len: number, o: { flat?: number; r?: number; h?: number; skin?: Skin; slope?: number } = {}) { this.mark(); const g = this.g; if (o.slope !== undefined) this.g = -o.slope; const s0 = this.s; this.go(len); for (let q = s0 + 12; q < s0 + len - 6; q += 14) this.safe.push(q); const r = o.r ?? 3.2, h = Math.min(o.h ?? 2.6, r * 0.98), q = 1 - h / r, lip = r * Math.sqrt(1 - q * q); /* the walls have to fit inside the edges */ this.pipes.push({ s0, s1: this.s, flat: Math.max(0.8, Math.min(o.flat ?? 2.2, this.half - lip - 0.35)), r, h, ease: 9, skin: o.skin ?? this.ramp }); this.g = g; return this; }
  /** moves on without marking a restart point, for pieces placed `beside` */
  pass(len: number) { return this.go(len); }
  done() { this.mark(); this.go(26, Math.max(this.g, -0.02)); return new Course(this.sport, this.half, this.skin, this); }
}
export const draft = (sport: Sport, half: number, skin: Skin, ramp: Skin, slope = 0) => new Draft(sport, half, skin, ramp, slope);
