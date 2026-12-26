// A race from the grid to the flag: who is where, laps, times, ghosts, and helping cars that are stuck.
import { Bot, LEVELS, type Level } from './bot';
import { Car, hands, type Hands, type Help, type Hurt } from './car';
import { course } from './courses';
import { clamp, dice } from './num';
import { shove, spec, STOCK, tuned, type Spec, type Tune } from './specs';
import { pace, Track } from './track';
import { DT, World, type Post } from './world';
export type Mode = 'race' | 'trial' | 'free';
export interface Entry { id: string; name: string; car: string; tune?: Tune; paint: number; stripe?: number; /** a computer driver of this level, 0 to 3 */ level?: number; form?: number; /** driven on another phone */ far?: boolean; mine?: boolean }
export interface Setup { course: string; rev: boolean; laps: number; mode: Mode; sky: string; entries: Entry[]; hurt: Hurt; help: Help; seed: number; /** 0 dry to 1 soaked */ wet: number; /** hold the field together: how much the computer waits for you or catches up */ close?: number }
export interface Row { i: number; name: string; car: string; time: number; best: number; laps: number; mine: boolean; out?: boolean }
export const GRID = (k: number, hw: number) => ({ s: -(3 + k * 7) - 2.75, lat: (k % 2 ? -1 : 1) * hw * 0.45 });
/** ten places a second: x, y, z and the turn */
export interface Ghost { car: string; paint: number; time: number; p: Float32Array }
export const lapTime = (T: Track, s: Spec, grip: number, wet: number) => { const o = { t: 0 }, w = 1 - wet * 0.25; pace(T, s.grip * 9.81 * grip * w, s.down / s.mass * s.grip * grip * w, s.grip * 9.4 * grip * w * 0.93, v => Math.max(0.3, shove(s, v, w) * 0.96), 110, o); return o.t; };
export class Race {
  readonly T: Track; readonly W: World; cars: Car[] = []; bots: (Bot | null)[] = []; H: (Hands | null)[] = []; t = -3.4; n = 0; me = 0; /** metres since the start line, whole race */ far: number[] = []; private was: number[] = []; lapAt: number[] = []; laps: number[] = []; last: number[] = []; best: number[] = []; /** when each crossed the line at the end, or 0 */ done: number[] = []; gone: boolean[] = []; /** driven on another phone, which has the last word on it */ theirs: boolean[] = []; order: number[] = []; over = false; /** all the times of my laps */ mine: number[] = []; wrong = 0; private low: number[] = []; tape: number[] = []; private tapeN = 0; ghost: Ghost | null = null; /** the best lap just driven, to keep */ fresh: Ghost | null = null; held = false; auto = false; private cool = false; private tick = 0; private autoBot: Bot | null = null; news: { what: 'lap' | 'end' | 'go' | 'count' | 'place' | 'reset'; i: number; v: number }[] = []; private place = 0; readonly started: number;
  constructor(readonly S: Setup, posts: Post[] = [], T?: Track) {
    this.T = T ?? new Track(course(S.course), S.rev); this.W = new World(this.T); this.W.stand(posts); this.n = S.entries.length; this.me = Math.max(0, S.entries.findIndex(e => e.mine)); const BOT: Help = { abs: true, traction: 2, steady: true, counter: 1, auto: true };
    S.entries.forEach((e, i) => { const c = new Car(tuned(spec(e.car), e.tune ?? STOCK), this.T, e.mine ? S.help : { ...BOT }); c.hurt = S.hurt; c.wet = S.wet; this.W.add(c); this.cars.push(c); const g = S.mode === 'race' ? GRID(i, this.T.hw) : { s: -30, lat: 0 }; c.put(g.s, g.lat); this.far[i] = g.s; this.was[i] = c.spot.s; this.lapAt[i] = 0; this.laps[i] = 0; this.last[i] = 0; this.best[i] = 0; this.done[i] = 0; this.gone[i] = false; this.low[i] = 0; this.order.push(i); this.H.push(hands()); this.theirs.push(!!e.far); this.bots.push(e.level !== undefined && !e.far ? new Bot(c, this.T, LEVELS[e.level], S.seed + i * 17, S.wet, e.form ?? 1) : null); }); this.started = this.t;
  }
  get racing() { return this.t >= 0; }
  /** one step of 1/120 s */
  step() {
    const { cars: C, S, T } = this, go = this.t >= 0, was = this.t; this.t += DT; this.tick++; if (this.t >= 0 && was < 0) { this.news.push({ what: 'go', i: this.me, v: 0 }); } else if (this.t < 0 && Math.ceil(-this.t) !== Math.ceil(-was) && -was <= 3.001) this.news.push({ what: 'count', i: 0, v: Math.ceil(-this.t) });
    if (this.tick % 2 === 0) for (let i = 0; i < this.n; i++) { const b = this.bots[i]; if (b && this.H[i]) { if (S.close && go) { const d = this.far[i] - this.far[this.me]; b.ease = 1 - clamp(d / 260, -0.35, 1) * 0.07 * S.close; } this.copy(b.think(DT * 2, C, go), i); } }
    if ((this.done[this.me] || this.auto) && this.H[this.me] && !this.bots[this.me]) { if (this.done[this.me] && !this.cool) { this.cool = true; this.autoBot = null; } this.autoBot ??= new Bot(C[this.me], T, this.cool ? { ...LEVELS[1], grip: 0.7 } : LEVELS[2], 5, S.wet); if (this.tick % 2 === 0) this.copy(this.autoBot.think(DT * 2, C, true), this.me); }
    this.W.step(this.H, !go); if (this.tick % 6 === 0) this.W.tows(); for (const h of this.H) if (h) h.up = h.down = false;
    for (let i = 0; i < this.n; i++) { if (this.gone[i]) continue; const c = C[i], d = T.gap(this.was[i], c.spot.s); this.was[i] = c.spot.s; if (Math.abs(d) < 40) this.far[i] += d; if (!go) continue; const L = Math.floor(this.far[i] / T.len + 1e-6); if (!this.theirs[i] && L > this.laps[i] && this.far[i] > 0) { const over = (this.far[i] - L * T.len) / Math.max(5, c.v), at = this.t - over; if (L > 0) { const lap = at - this.lapAt[i]; this.last[i] = lap; if (!this.best[i] || lap < this.best[i]) this.best[i] = lap; if (i === this.me) { this.mine.push(lap); this.news.push({ what: 'lap', i, v: lap }); this.keep(lap); } } this.lapAt[i] = at; this.laps[i] = L; if (S.mode === 'race' && L >= S.laps && !this.done[i] && this.H[i]) { this.done[i] = at; this.news.push({ what: 'end', i, v: at }); } } if (this.laps[i] === 0 && this.far[i] >= 0 && this.lapAt[i] === 0 && S.mode !== 'race') { this.lapAt[i] = this.t; if (i === this.me) this.tape.length = this.tapeN = 0; }
      // on its roof, or stuck for good
      if (this.H[i] && !this.theirs[i]) { const stuck = c.uy < 0.35 || c.y < c.spot.y - 3 || (c.speed < 0.7 && !this.done[i] && this.t > 1 && (!!this.bots[i] || this.H[i]!.gas > 0.5 || this.H[i]!.brake > 0.5)); this.low[i] = stuck ? this.low[i] + DT : 0; if (this.low[i] > (c.uy < 0.35 ? 2.2 : this.bots[i] ? 6 : 3.5)) this.reset(i); } }
    if (this.tick % 12 === 0) { this.order.sort((a, b) => (this.gone[a] ? 1 : 0) - (this.gone[b] ? 1 : 0) || (this.done[a] || 1e9) - (this.done[b] || 1e9) || this.far[b] - this.far[a]); const p = this.order.indexOf(this.me); if (p !== this.place) { if (go && this.t > 3) this.news.push({ what: 'place', i: this.me, v: this.place - p }); this.place = p; } const c = C[this.me], along = c.vx * T.tx[c.spot.i] + c.vz * T.tz[c.spot.i]; this.wrong = along < -4 && c.v > 3 ? this.wrong + 0.1 : 0; if (go && S.mode !== 'race') { const q = c; this.tape.push(q.x, q.y, q.z, q.qx, q.qy, q.qz, q.qw); this.tapeN++; } }
    if (S.mode === 'race' && !this.over && go) { const humans = S.entries.every((e, i) => e.level !== undefined || this.done[i] || this.gone[i] || (!!this.bots[i] && i !== this.me)); if (humans) this.over = true; }
  }
  private copy(h: Hands, i: number) { const o = this.H[i]!; o.steer = h.steer; o.gas = h.gas; o.brake = h.brake; o.hand = h.hand; }
  private keep(lap: number) { if (this.S.mode === 'trial' && (!this.ghost || lap < this.ghost.time)) { const e = this.S.entries[this.me]; this.fresh = { car: e.car, paint: e.paint, time: lap, p: new Float32Array(this.tape) }; this.ghost = this.fresh; } this.tape.length = this.tapeN = 0; }
  /** put a car back on the road, pointing the right way */
  reset(i: number) { const c = this.cars[i], T = this.T; let s = c.spot.s; for (let k = 0; k < 6; k++) { if (this.cars.every((q, j) => j === i || Math.abs(T.gap(s, q.spot.s)) > 7)) break; s -= 8; } this.far[i] += T.gap(c.spot.s, s); c.put(s, T.at(T.line, s) * 0.6, 0, 8); this.was[i] = c.spot.s; this.low[i] = 0; this.news.push({ what: 'reset', i, v: 0 }); }
  /** somebody left */
  drop(i: number) { this.gone[i] = true; this.H[i] = null; const c = this.cars[i]; c.body.setEnabled(false); }
  /** the computer takes the wheel, or gives it back */
  lend(i: number, on: boolean) { if (on) { this.bots[i] = new Bot(this.cars[i], this.T, LEVELS[1], this.S.seed + i, this.S.wet); this.H[i] = hands(); this.theirs[i] = false; } else { this.bots[i] = null; this.theirs[i] = true; } }
  /** final places. Those still driving are given the time they were heading for */
  rows(): Row[] { const T = this.T, D = this.S.laps * T.len, o = this.order.map(i => { const e = this.S.entries[i], left = D - this.far[i], v = Math.max(18, this.far[i] / Math.max(1, this.t)); return { i, name: e.name, car: e.car, time: this.gone[i] ? 0 : this.done[i] || this.t + left / v, best: this.best[i], laps: this.laps[i], mine: !!e.mine, out: this.gone[i] }; }); return o.sort((a, b) => (a.out ? 1 : 0) - (b.out ? 1 : 0) || a.time - b.time); }
  /** where a ghost was, `t` seconds into its lap */
  static at(g: Ghost, t: number, o: { x: number; y: number; z: number; q: [number, number, number, number] }) { const n = g.p.length / 7, u = clamp(t * 10, 0, n - 1.001), i = Math.floor(u), f = u - i, a = i * 7, b = Math.min(n - 1, i + 1) * 7, P = g.p; o.x = P[a] + (P[b] - P[a]) * f; o.y = P[a + 1] + (P[b + 1] - P[a + 1]) * f; o.z = P[a + 2] + (P[b + 2] - P[a + 2]) * f; const dot = P[a + 3] * P[b + 3] + P[a + 4] * P[b + 4] + P[a + 5] * P[b + 5] + P[a + 6] * P[b + 6], s = dot < 0 ? -1 : 1; let l = 0; for (let k = 0; k < 4; k++) { o.q[k] = P[a + 3 + k] + (P[b + 3 + k] * s - P[a + 3 + k]) * f; l += o.q[k] ** 2; } l = Math.sqrt(l) || 1; for (let k = 0; k < 4; k++) o.q[k] /= l; return u < n - 1.01; }
  free() { this.W.free(); }
}
const NAMES = ['Mara Vint', 'Tomas Keel', 'Iker Sund', 'Noor Halil', 'Bea Lorne', 'Dax Orrin', 'Yuki Tamm', 'Piet Arco', 'Lena Frost', 'Omar Quill', 'Ravi Stent', 'Cleo Marsh'];
const PAINTS = [0xb8bcc0, 0x8a1410, 0x1c5a2e, 0xd6a016, 0x202428, 0x2e6fa8, 0xe0e2e0, 0x5a2a6e, 0xc24a12, 0x0c6a78, 0x7a8086, 0x3a1a14];
/** Rivals for a car: the same kind of machine or a neighbour, made as quick as the level says against what yours can do. */
export function rivals(T: Track, mine: Spec, level: number, n: number, seed: number, wet: number, cars?: string[], names = NAMES, /** how much slower than their level they are, as a share of the lap */ slack = 0): Entry[] {
  const rnd = dice(seed * 131 + 7), L: Level = LEVELS[level], pool = (cars ?? near(mine.id)).slice(), who = names.map(x => [rnd(), x] as const).sort((a, b) => a[0] - b[0]).map(x => x[1]), cols = PAINTS.map(x => [rnd(), x] as const).sort((a, b) => a[0] - b[0]).map(x => x[1]), base = lapTime(T, mine, L.grip, wet) * (1 + slack);
  return Array.from({ length: n }, (_, k) => { const id = pool[k % pool.length], want = base * (1 + (k - (n - 1) * 0.35) * 0.0055), s = spec(id); let tune: Tune = { ...STOCK }; /* tune it up until it can match, then hold it back by the driver */ for (let q = 0; q < 4; q++) { tune = { engine: Math.min(3, q), tyres: Math.min(3, q), brakes: Math.min(3, q), weight: Math.min(3, q) }; if (lapTime(T, tuned(s, tune), Math.min(0.985, L.grip * 1.03), wet) <= want) break; } const z = tuned(s, tune); let lo = 0.6 / L.grip, hi = 0.99 / L.grip; for (let q = 0; q < 6; q++) { const m = (lo + hi) / 2; if (lapTime(T, z, L.grip * m, wet) > want) lo = m; else hi = m; } return { id: 'b' + k, name: who[k % who.length], car: id, tune, paint: cols[k % cols.length], stripe: rnd() < 0.35 ? (rnd() < 0.5 ? 0xf0f0ee : 0x111214) : undefined, level, form: (lo + hi) / 2 }; });
}
const RANK = ['brannock', 'falke', 'goblin', 'cumbre', 'sorano', 'vela'];
const near = (id: string) => { const i = RANK.indexOf(id); return [RANK[i], RANK[i + 1] ?? RANK[i - 1], RANK[i], RANK[i - 1] ?? RANK[i + 1]]; };
export { RANK };
