// The game itself: two or four people, one ball and the laws of table tennis. No graphics and no sound, so tests, the host phone and a
// single player all run exactly this. It steps 120 times a second and says what happened through `tell`.
//
// Over WiFi each phone runs its own player and judges the balls that come to that player, because only that phone knows what its owner
// saw. The host (`boss`) runs the computer players and keeps the score.
import type { Kit } from '../gfx/athlete';
import { clamp, len, lerp, sat, wrap } from '../move/dmath';
import { newBody, stride, type Body } from '../move/body';
import { D, HL, HW, TH } from '../venues';
import { Hit, STEP, aim, aimLob, aimServe, copyBall, launch, newBall, step, topOf, type Ball } from './ball';
import { Rnd, type Style } from './people';
import { tune, type Racket, type Skills, type Tune } from './skills';

export const TICK = 1 / 120, HAND = 0.5, TOSS_Y = 1.0; /** a swing takes this long to get to the ball */ const SWING = 0.034;
export interface Entry { name: string; look: string; skills: Skills; racket: Racket; kit: Omit<Kit, 'name' | 'num'>; style: Style; /** how well a computer plays, 0 to 1 */ wits: number; /** what the shoes add */ feet: number; /** which phone runs them; none for a computer */ phone?: number; /** 0 to 1: how much the hand is drawn to the ball */ assist?: number; /** scales how wild their shots are: under 1 is a helping hand */ ease?: number }
/** What a player wants: feet across and forward (-1 to 1), hand to the right and above the floor (metres), and a swing when one is made:
 *  right and up, 1 for a full-blooded one. */
export interface Cmd { x: number; z: number; hx: number; hy: number; swing: [number, number] | null; /** a real thumb: hx and hy are exactly where the racket is, and it has to be swept through the ball */ thumb?: { live: boolean; held: number; stroke: Stroke | null }; toss: boolean }
/** one sweep of the thumb: how hard and which way, and where the racket set off from */
export interface Stroke { id: number; sx: number; sy: number; x0: number; y0: number }
export const REST: [number, number] = [0.16, 0.98];
export const idle = (): Cmd => ({ x: 0, z: 0, hx: REST[0], hy: REST[1], swing: null, toss: false });
export type Phase = 'ready' | 'serve' | 'toss' | 'rally' | 'point' | 'game' | 'done';
export type Kind = 'drive' | 'loop' | 'smash' | 'block' | 'push' | 'chop' | 'drop' | 'lob' | 'hook' | 'serve' | 'feed';
export type Why = 'net' | 'long' | 'wide' | 'own' | 'twice' | 'past' | 'left';
export interface Shot { who: number; kind: Kind; /** m/s off the racket */ v: number; /** + dives, - floats, radians a second */ top: number; side: number; /** how clean, 0 to 1 */ q: number; /** seconds early (-) or late (+) */ when: number; back: boolean; /** the swing itself, for the pictures */ sx: number; sy: number; x: number; y: number; z: number }
export interface Tally { points: number; winners: number; aces: number; errors: number; shots: number; perfect: number; best: number; rally: number; smashes: number }
export const noTally = (): Tally => ({ points: 0, winners: 0, aces: 0, errors: 0, shots: 0, perfect: 0, best: 0, rally: 0, smashes: 0 });
export interface Man {
  id: number; team: number; /** +1 when they hit toward +z */ dir: number; e: Entry; tn: Tune; b: Body; bot: boolean; local: boolean;
  /** the racket hand: to the right of the body, above the floor */ hx: number; hy: number; back: boolean; /** a swing waiting for the ball */ arm: { t: number; sx: number; sy: number; /** how far off the ball was when it began */ d: number; /** a swept one: how far the racket passed from the ball, less what the hand help makes up */ off?: number; id?: number } | null; whiff: number;
  /** the sweep going on now: the nearest it has come to the ball so far, and whether that has been dealt with */ sweep: { id: number; best: number; x: number; y: number; lat: number; done: boolean; sx: number; sy: number } | null; /** a thumb is holding the racket still, and for how long */ still: number; thumb: boolean; slip: Slip | null;
  /** seconds since the last shot, and what it was */ since: number; shot: Shot | null; /** where and when the ball will be in reach */ meet: Meet | null; s: Tally;
}
export interface Meet { /** to the right of the body */ lat: number; y: number; z: number; /** seconds from now */ t: number; /** metres in front */ depth: number }
export interface Rules { mode: 'match' | 'rally' | 'drill'; pts: number; games: number }
export type EvKind = 'hit' | 'bounce' | 'net' | 'cord' | 'floor' | 'toss' | 'catch' | 'whiff' | 'point' | 'let' | 'phase' | 'step' | 'land' | 'miss';
export interface Ev { k: EvKind; who: number; x: number; y: number; z: number; v: number; why?: Why; win?: number; /** what was wrong with a miss */ how?: Slip }
/** what went wrong with a ball a thumb did not hit */
export type Slip = 'early' | 'late' | 'left' | 'right' | 'low' | 'high' | 'none' | 'far';
export interface Feed { x: number; y: number; z: number; tx: number; tz: number; v: number; top: number; side: number; clear: number }
/** What one phone tells the others. */
export type Say = { t: 'hit'; id: number; n: number; s: Shot; b: number[]; at: number } | { t: 'toss'; id: number; b: number[] } | { t: 'catch'; id: number } | { t: 'end'; id: number; win: number; why: Why } | { t: 'let'; id: number };
export interface State { t: 'st'; ph: Phase; id: number; pts: [number, number]; won: [number, number]; game: number; total: number; server: number; win: number; why?: Why; first: number; lives: number; run: number; best: number }

export class Match {
  men: Man[] = []; ball = newBall(); phase: Phase = 'ready'; t = 0; pts: [number, number] = [0, 0]; won: [number, number] = [0, 0]; game = 1; server = 0; /** who has to hit it next, and who hit it last */ next = -1; last = -1; boss = true;
  /** counts points played, so late news is spotted */ id = 0; /** shots this point */ n = 0; first = 0; log: [number, number][] = []; winner = -1; result: { win: number; why?: Why } = { win: -1 }; tick = 0; r: Rnd;
  /** rally mode: misses left, shots in a row, and the best run */ lives = 3; run = 0; best = 0; feeder: (() => Feed) | null = null; gap = 0.9; /** practice: the player serves instead of being fed */ serving = false;
  tell: (e: Ev) => void = () => {}; say: ((m: Say) => void) | null = null; state: ((s: State) => void) | null = null; /** round trip to the other phone, in seconds */ rtt = 0;
  bounced = 0; private served = 0; private cord = false; private netted = false; private flew = 0; private clock = 0; private stuck = 0; private asked = false; held = true;
  /** the whole flight ahead, worked out the moment the ball is struck */ path = { x: new Float32Array(900), y: new Float32Array(900), z: new Float32Array(900), n: 0, i: 0, /** its good bounce, or -1 */ land: -1, end: 0 };

  constructor(sides: [Entry[], Entry[]], public rules: Rules, seed: number) {
    this.r = new Rnd(seed); sides.forEach((s, team) => s.forEach(e => { const dir = team ? -1 : 1, id = this.men.length; this.men.push({ id, team, dir, e, tn: tune(e.skills, e.racket, e.feet), b: newBody(id, 0, -dir * (HL + 0.8), team ? Math.PI : 0), bot: e.phone === undefined, local: true, hx: REST[0], hy: REST[1], back: false, arm: null, sweep: null, still: 0, thumb: false, slip: null, whiff: 9, since: 9, shot: null, meet: null, s: noTally() }); }));
    this.first = this.r.int(2); this.next = -1; this.line(); for (const m of this.men) { const [x, z] = this.spot(m); m.b.x = x; m.b.z = z; }
  }
  /** practice: start afresh, being fed or serving. The first ball comes after `gap` seconds */
  practise(serving: boolean, gap: number) { this.serving = serving; this.gap = gap; this.go('ready'); this.t = -0.6; this.hold(); }
  /** WiFi: which players this phone runs */
  own(phone: number, boss: boolean) { this.boss = boss; for (const m of this.men) m.local = m.bot ? boss : m.e.phone === phone; }
  get doubles() { return this.men.length > 2; }
  get live() { return this.phase === 'rally' || this.phase === 'toss'; }
  /** the order people hit in. In doubles, partners take turns, and the order changes each game */
  get order(): number[] { return !this.doubles ? [0, 1] : this.game % 2 ? [0, 2, 1, 3] : [0, 3, 1, 2]; }
  after(id: number) { const o = this.order; return o[(o.indexOf(id) + 1) % o.length]; }
  private line() { const o = this.order, sum = this.pts[0] + this.pts[1], d = this.rules.pts - 1, n = this.rules.mode === 'rally' ? this.id : this.pts[0] >= d && this.pts[1] >= d ? sum - d : Math.floor(sum / 2), s = (this.first + this.game + 1) % 2; this.server = this.rules.mode === 'drill' ? +!this.serving : o[(s + n) % o.length]; }
  /** x across the hall for something this far to a player's right */
  static x(m: Man, lat: number) { return m.b.x - m.dir * lat; }
  static lat(m: Man, x: number) { return (m.b.x - x) * m.dir; }
  static depth(m: Man, z: number) { return (z - m.b.z) * m.dir; }
  /** where a player waits when nothing is coming */
  spot(m: Man): [number, number] {
    const at = (lat: number, back: number): [number, number] => [-m.dir * lat, -m.dir * (HL + back)], pre = this.phase === 'ready' || this.phase === 'serve' || this.phase === 'toss' || this.phase === 'point' || this.phase === 'game';
    if (!this.doubles) return pre && this.server === m.id ? at(-0.38, 0.42) : at(-0.14, m.e.style === 'defend' ? 1.0 : 0.72);
    if (pre) return this.server === m.id ? at(0.12, 0.42) : this.after(this.server) === m.id ? at(0.3, 0.72) : at(-0.95, 1.25);
    const mate = this.men.find(q => q.team === m.team && q !== m)!, soon = this.next === m.id || this.after(this.next) === m.id; return soon ? at(0, 0.85) : at(Match.lat(m, mate.b.x) > 0 ? -1.05 : 1.05, 1.45);
  }

  // ------------------------------------------------------------------ time
  step(cmd: (m: Man) => Cmd, dt = TICK) {
    this.tick++; this.t += dt; for (const m of this.men) { m.since += dt; m.whiff += dt; m.meet = null; } const N = this.men[this.next];
    if (this.phase === 'rally' && N) N.meet = this.meeting(N, HAND);
    for (const m of this.men) if (m.local) this.drive(m, cmd(m), dt); else this.coast(m, dt);
    switch (this.phase) {
      case 'ready': if (this.rules.mode !== 'drill' || this.serving) this.hold(); if (this.boss && this.t > (this.rules.mode === 'drill' ? this.gap : this.id ? 0.9 : 1.6)) { if (this.rules.mode === 'drill' && !this.serving) this.feed(); else this.go('serve'); } break;
      case 'serve': { this.hold(); break; }
      case 'toss': this.tossed(dt); break;
      case 'rally': this.fly(dt); break;
      case 'point': case 'game': if (this.boss && this.t > (this.phase === 'game' ? 3.6 : this.rules.mode === 'drill' ? 0.6 : 1.7)) this.on(); else this.drift(dt); break;
      case 'done': this.drift(dt); break;
    }
  }
  private go(ph: Phase) { this.phase = ph; this.t = 0; if (ph === 'ready') { this.id++; this.n = 0; this.asked = false; this.last = -1; this.line(); this.next = -1; for (const m of this.men) m.arm = null; } if (ph === 'serve') { this.held = true; this.next = this.after(this.server); this.hold(); } this.tell({ k: 'phase', who: this.server, x: 0, y: 0, z: 0, v: 0 }); this.share(); }
  /** on from the end of a point or a game */
  private on() { if (this.phase === 'game') { this.game++; this.pts = [0, 0]; } this.go('ready'); }
  /** a ball nobody cares about any more */
  private drift(dt: number) { if (this.held) return; this.clock += dt; while (this.clock >= STEP) { this.clock -= STEP; this.hits(step(this.ball)); if (Math.abs(this.ball.x) > 3.95 || Math.abs(this.ball.z) > D / 2 - 0.05) { this.ball.vx *= -0.4; this.ball.vz *= -0.4; this.ball.x = clamp(this.ball.x, -3.94, 3.94); this.ball.z = clamp(this.ball.z, -D / 2 + 0.06, D / 2 - 0.06); } } }
  private hits(h: Hit) { const b = this.ball, v = len(b.vx, b.vz); if (h === Hit.Table) this.tell({ k: 'bounce', who: -1, x: b.x, y: b.y, z: b.z, v: Math.abs(b.vy) }); else if (h === Hit.Net || h === Hit.Cord) this.tell({ k: h === Hit.Net ? 'net' : 'cord', who: -1, x: b.x, y: b.y, z: b.z, v: Math.max(1, v) }); else if (h === Hit.Floor && Math.abs(b.vy) > 0.6) this.tell({ k: 'floor', who: -1, x: b.x, y: b.y, z: b.z, v: Math.abs(b.vy) }); }

  // ------------------------------------------------------------------ feet and hands
  private drive(m: Man, c: Cmd, dt: number) {
    const b = m.b, k = Math.min(1, len(c.x, c.z)), wx = -m.dir * c.x * m.tn.run, wz = m.dir * c.z * m.tn.run, dx = wx - b.vx, dz = wz - b.vz, d = len(dx, dz), by = (k > 0.05 ? m.tn.push : m.tn.push * 1.25) * dt; if (d <= by) { b.vx = wx; b.vz = wz; } else { b.vx += (dx / d) * by; b.vz += (dz / d) * by; }
    b.x += b.vx * dt; b.z += b.vz * dt; this.keep(m); if (stride(b, dt)) this.tell({ k: 'step', who: m.id, x: b.x, y: 0, z: b.z, v: len(b.vx, b.vz) });
    const face = m.dir > 0 ? 0 : Math.PI, look = clamp(Math.atan2(this.ball.x - b.x, Math.abs(this.ball.z - b.z) + 1.4) * m.dir, -0.6, 0.6) * (this.live ? 0.55 : 0.2); b.yaw += wrap(face + look - b.yaw) * (1 - Math.exp(-dt * 8));
    m.thumb = !!c.thumb; if (c.thumb) { this.sweep(m, c, c.thumb, dt); if (c.swing) m.arm = { t: 0, sx: c.swing[0], sy: c.swing[1], d: 9 }; if (this.phase === 'serve' && this.server === m.id && c.toss && this.t > 0.15) this.toss(m); return; }
    // the hand goes where it is told, and a helping hand draws it to the ball. Computers, keys and pads
    let hx = clamp(c.hx, -0.75, 0.95), hy = clamp(c.hy, 0.35, 1.75); const q = m.meet, a = m.e.assist ?? 1; if (q && q.t < 0.75) { const far = Math.max(0, q.lat - 0.92, -0.72 - q.lat), w = a * sat(1 - far / 0.25) * sat((0.75 - q.t) / 0.25); hx = lerp(hx, clamp(q.lat, -0.75, 0.95), w); hy = lerp(hy, clamp(q.y, 0.4, 1.7), Math.max(w, a > 0 ? 0.5 * sat((0.75 - q.t) / 0.25) : 0)); }
    const e = 1 - Math.exp(-dt * m.tn.hand); if (!m.arm) { m.hx += (hx - m.hx) * e; m.hy += (hy - m.hy) * e; } const lat = q ? q.lat : m.hx; if (!m.arm) m.back = m.back ? lat < 0.1 : lat < 0.0;
    if (m.arm) { m.arm.t += dt; if (m.arm.t > m.tn.early) { m.arm = null; if (this.phase === 'rally' && this.next === m.id && q && q.t < 0.4) { m.whiff = 0; this.tell({ k: 'whiff', who: m.id, x: Match.x(m, m.hx), y: m.hy, z: b.z + m.dir * HAND, v: 1 }); } } }
    if (c.swing) { const sx = clamp(c.swing[0], -1.2, 1.2), sy = clamp(c.swing[1], -1.2, 1.2); m.arm = { t: 0, sx, sy, d: this.live ? Match.depth(m, this.ball.z) : 9 }; }
    if (this.phase === 'serve' && this.server === m.id && c.toss && this.t > 0.15) this.toss(m);
  }
  /** how long a swept racket that got there first can wait for the ball */
  private static wait(m: Man) { return m.tn.early * (0.5 + 0.35 * (m.e.assist ?? 0)); }
  /** A real thumb. The racket goes exactly where it is held. Only a sweep that carries it past the ball, close enough and at the right moment, hits anything. */
  private sweep(m: Man, c: Cmd, h: NonNullable<Cmd['thumb']>, dt: number) {
    const e = 1 - Math.exp(-dt * m.tn.hand * 6), q = m.meet, a = m.e.assist ?? 0, S = h.stroke, tossing = this.phase === 'toss' && this.server === m.id; m.hx += (c.hx - m.hx) * e; m.hy += (c.hy - m.hy) * e; if (!m.arm) { const lat = q ? q.lat : m.hx; m.back = m.back ? lat < 0.1 : lat < 0; } m.still = h.live && !S ? h.held : 0;
    const miss = (how: Slip) => { m.slip = how; }, mine = this.phase === 'rally' && this.next === m.id;
    if (m.arm) { const A = m.arm; A.t += dt; if (A.id !== undefined && S && S.id !== A.id && !tossing) m.arm = null; /* changed your mind */ else if (A.t > Match.wait(m)) { m.arm = null; if (mine && q && q.t < 0.3) miss(A.d < 0.2 ? 'late' : 'early'); } }
    const beside = (w: NonNullable<Man['sweep']>, y: number) => { if (!mine || !q || q.t > 0.14 || m.arm || w.best > 8) return; const dx = q.lat - w.lat; miss(Math.abs(dx) > 0.12 ? (dx > 0 ? 'left' : 'right') : q.y < y ? 'high' : 'low'); };
    { const w = m.sweep; if (w && !w.done && w.id !== S?.id) beside(w, w.y); } if (!S) { m.sweep = null; return; } const at = tossing ? { lat: 0.1, y: 0.95, t: 0 } : mine && q && q.t < 0.45 ? q : null; let w = m.sweep; if (w?.id !== S.id) w = m.sweep = { id: S.id, best: 9, x: S.x0, y: S.y0, lat: 0, done: false, sx: 0, sy: 0 }; w.sx = S.sx; w.sy = S.sy; const A = m.arm;
    if (A && A.id === S.id && A.t < 0.05 && Math.hypot(S.sx, S.sy) > Math.hypot(A.sx, A.sy)) { A.sx = S.sx; A.sy = S.sy; } if (!at || w.done) { w.x = c.hx; w.y = c.hy; return; }
    // the nearest the racket has come to where the ball will be, along the way it has gone since it set off
    const ux = c.hx - w.x, uy = c.hy - w.y, l2 = ux * ux + uy * uy, along = l2 > 1e-9 ? ((at.lat - w.x) * ux + (at.y - w.y) * uy) / l2 : 1, k = clamp(along, 0, 1), near = len(at.lat - w.x - ux * k, at.y - w.y - uy * k); if (w.best === 9 && along * Math.sqrt(l2) < -0.08 - 0.08 * a) { w.done = true; return; } /* it set off beyond the ball */
    if (near < w.best) { w.best = near; w.lat = w.x + ux * k; } const past = along < 0.999 || w.best < 0.045; w.x = c.hx; w.y = c.hy; if (!past) return; w.done = true; const help = 0.12 * a;
    if (w.best > m.tn.reach + 0.02 + help) { beside(w, c.hy); return; }
    m.arm = { t: 0, sx: S.sx, sy: S.sy, d: tossing ? 9 : Match.depth(m, this.ball.z), off: Math.max(0, w.best - help), id: S.id };
  }
  /** round the table, inside the boards */
  private keep(m: Man) {
    const b = m.b, z = b.z * m.dir, X = 2.7, far = -(D / 2 - 0.5); let q = clamp(z, far, -0.35); b.x = clamp(b.x, -X, X); const inX = HW + 0.32 - Math.abs(b.x), inZ = q + HL + 0.24; if (inX > 0 && inZ > 0) { if (inX < inZ) { b.x = (Math.sign(b.x) || 1) * (HW + 0.32); b.vx = 0; } else { q = -(HL + 0.24); if (b.vz * m.dir > 0) b.vz = 0; } } if (q !== z && (q === far || q === -0.35)) b.vz = 0; b.z = q * m.dir;
    for (const o of this.men) if (o !== m && o.team === m.team) { const dx = b.x - o.b.x, dz = b.z - o.b.z, d = len(dx, dz); if (d < 0.5 && m.bot) { const p = (0.5 - d) * 0.1, ux = d > 0.01 ? dx / d : m.id % 2 ? 1 : -1; b.x += ux * p; b.z += (d > 0.01 ? dz / d : 0) * p; } }
  }
  /** someone on another phone: carry on as they were until word comes */
  private coast(m: Man, dt: number) { const b = m.b; b.x += b.vx * dt; b.z += b.vz * dt; this.keep(m); if (stride(b, dt)) this.tell({ k: 'step', who: m.id, x: b.x, y: 0, z: b.z, v: len(b.vx, b.vz) }); }

  // ------------------------------------------------------------------ the ball in the air
  /** where this player can take the ball: `depth` metres in front of them, or as near as it gets */
  meeting(m: Man, depth: number): Meet | null {
    const p = this.path; if (p.land < 0) return null; const from = Math.max(p.i, p.land + 1); if (from >= p.end) return null; let i = from, d = Match.depth(m, p.z[i]); if (d < depth) { if (this.bounced && d < 0.05) return null; } else for (; i < p.end - 1; i += 2) { d = Match.depth(m, p.z[i]); if (d <= depth || p.y[i] < 0.42) break; }
    i = Math.min(i, p.end - 1); return { lat: Match.lat(m, p.x[i]), y: p.y[i], z: p.z[i], t: (i - p.i) * STEP, depth: Match.depth(m, p.z[i]) };
  }
  private trace() {
    const p = this.path, q = copyBall(newBall(), this.ball); let own = this.served, n = 0, good = -1, end = 0; p.i = 0; const L = this.men[this.last];
    for (; n < p.x.length; n++) { p.x[n] = q.x; p.y[n] = q.y; p.z[n] = q.z; const h = step(q); if (h === Hit.Table) { const mine = q.z * L.dir < 0; if (mine) { if (own) own = 0; else { if (!end) end = n + 1; if (good < 0) good = -2; break; } } else if (good === -1) good = own ? -2 : n + 1; else { end = n + 1; break; } } else if (h === Hit.Floor) { end = n + 1; break; } }
    p.n = n; p.end = end || n; p.land = good; if (good < 0) p.land = -1;
  }
  private fly(dt: number) {
    const N = this.men[this.next], away = N && !N.local; this.flew += dt; this.clock += dt * (away ? 0.6 / (0.6 + clamp(this.rtt, 0, 0.3)) : 1); // a ball going to another phone takes the trip there and back into account, so nobody sees it stop
    while (this.clock >= STEP && this.phase === 'rally') { this.clock -= STEP; const h = step(this.ball); this.path.i++; this.hits(h); this.judge(h); }
    if (this.phase === 'rally' && N && N.local && !(this.rules.mode === 'drill' && N.id)) this.contact(N); // a coach lets your practice shots go by
    if (this.phase === 'rally' && this.boss) { this.stuck = this.ball.y < 0.3 ? this.stuck + dt : 0; if (this.stuck > 2.5 || this.flew > 7) this.end(this.bounced ? this.men[this.last].team : 1 - this.men[this.last].team, this.bounced ? 'past' : 'left'); }
  }
  /** it has gone past: say why, once, now that nothing can still save it */
  private lost = -1; private gone(m: Man | undefined) { const ball = this.id * 1000 + this.n; if (!m?.local || !m.thumb || !this.bounced || this.lost === ball) return; this.lost = ball; const lat = Match.lat(m, this.ball.x), how = m.slip ?? (lat > 1.25 || lat < -1 ? 'far' : 'none'); m.slip = null; m.whiff = 0; this.tell({ k: 'whiff', who: m.id, x: Match.x(m, m.hx), y: m.hy, z: m.b.z + m.dir * HAND, v: 1, how }); }
  /** only the phone of whoever has to hit it next decides what became of the ball */
  private judge(h: Hit) {
    const b = this.ball, L = this.men[this.last], N = this.men[this.next]; if (!L) return; const calls = N?.local || this.rules.mode === 'drill'; if (h === Hit.Net) this.netted = true; if (h === Hit.Cord) this.cord = true;
    const over = (win: number, why: Why) => { if (N && win === L.team) this.gone(N); if (calls) this.end(win, why); }, missed: Why = this.netted ? 'net' : Math.abs(b.x) > HW && Math.abs(b.z) < HL ? 'wide' : 'long';
    if (h === Hit.Table) {
      const mine = b.z * L.dir < 0; if (this.served) { if (mine) this.served = 0; else over(N.team, 'own'); return; } if (mine) { over(this.bounced ? L.team : N.team, this.bounced ? 'past' : this.netted ? 'net' : 'own'); return; }
      this.bounced++; if (this.bounced === 1) { if (this.cord && this.shot?.kind === 'serve') { if (calls) this.let_(); return; } if (this.rules.mode === 'drill' && L.id === 0) this.tell({ k: 'land', who: 0, x: b.x, y: b.y, z: b.z, v: 0 }); } else over(L.team, 'twice');
    } else if (h === Hit.Floor) over(this.bounced ? L.team : N.team, this.bounced ? 'past' : missed); else if (!this.bounced && !this.served && b.y < TH - 0.08 && !this.netted) over(N.team, missed); else if (!this.bounced && this.netted && b.y < TH - 0.05) over(N.team, 'net');
  }
  get shot() { return this.last >= 0 ? this.men[this.last].shot : null; }

  // ------------------------------------------------------------------ hitting it
  private contact(m: Man) {
    if (this.bounced !== 1) return; const b = this.ball, d = Match.depth(m, b.z), lat = Match.lat(m, b.x), swept = m.arm?.off !== undefined, off = swept ? m.arm!.off! : len(lat - m.hx, (b.y - m.hy) * 0.8); if (d > 0.98 || d < 0.1) return; const dying = this.path.i >= this.path.end - 4;
    if (m.arm) { const A = m.arm; const E = swept ? Match.wait(m) : m.tn.early, free = swept ? 0.018 : 0.075, bad = swept ? 0.72 : 0.55, ripe = swept ? 0.44 : 0.36; if ((d > 0.62 && !dying && A.t < E - 0.02) || (!swept && A.t < SWING && d > 0.22)) return; if ((!swept && off > m.tn.reach + 0.02) || (swept && d > 0.8) || b.y < 0.3 || b.y > 1.95) return; const at = Math.min(A.d, 0.62), late = at < ripe ? sat((ripe - at) / 0.26) : 0, wait = Math.max(0, A.t - free), early = wait / Math.max(0.03, E - free); m.arm = null; this.strike(m, A.sx, A.sy, (1 - bad * sat(early)) * (1 - bad * late), late > 0.05 ? (ripe - at) / 4.5 : -wait, off, lat); }
    else if (m.thumb) { if (d < 0.3 && off < 0.13 && m.still > 0.22 && b.y > 0.5) this.strike(m, 0, 0, 0.3 + 0.45 * sat((len(b.vx, b.vz) - 3.2) / 2), 0, off, lat); } // held there on purpose: it takes the pace off a fast ball, and does little with a slow one
    else if (d < 0.26 && off < 0.16 && m.whiff > 0.35 && b.y > 0.5) this.strike(m, 0, 0, 0.75, 0, off, lat); // the racket was simply in the way
  }
  /** Turns a swing into a shot. Up is drive and topspin, down is backspin, sideways aims, and no swing at all is a block. */
  private strike(m: Man, sx: number, sy: number, time: number, when: number, off: number, lat: number) {
    const b = this.ball, back = lat < (m.back ? 0.1 : 0.0), w = m.tn.wing[+back], p = Math.min(1, Math.hypot(sx, sy)), still = p < 0.12, h = b.y - TH, inc = Math.hypot(b.vx, b.vy, b.vz), tin = -topOf(b, m.dir), deep = -m.b.z * m.dir - HL, r = this.r;
    // how comfortable it was to reach
    const ease = back ? (lat > -0.26 ? 1 : 1 - sat((-0.26 - lat) / 0.42) * 0.6) : lat < 0.24 ? 1 - sat((0.24 - lat) / 0.24) * 0.25 : lat > 0.6 ? 1 - sat((lat - 0.6) / 0.32) * 0.6 : 1, high = h > 0.75 || h < -0.2 ? 0.8 : 1, spot = 1 - (m.thumb ? 0.55 : 0.4) * sat((off - w.sweet * (m.thumb ? 0.35 : 0.7)) / 0.14), run = 1 - 0.28 * sat(len(m.b.vx, m.b.vz) / m.tn.run), jam = 1 - 0.6 * sat((inc - 6.5) / 9) * m.tn.jam, q = clamp(time * ease * high * spot * run * jam, 0.12, 1);
    let kind: Kind, v: number, top: number, sd = 0, tz: number, clear: number, bias = 0; const ang = Math.atan2(sx, Math.abs(sy) + 1e-3), turn = clamp(ang / 0.8, -1, 1), wide = Math.abs(sx) > Math.abs(sy) * 1.5 && p > 0.3; let ax = still ? clamp(((lat - m.hx) / 0.15) * 0.35, -0.4, 0.4) : turn * 0.86;
    if (still) { kind = 'block'; v = 4.4 + inc * 0.26; top = 15 - tin * 0.1; tz = 0.8; clear = 0.04; bias = (tin > 0 ? tin * 0.00016 : tin * 0.0009) * w.bite; }
    else if (sy >= 0 || wide) {
      const smash = h > 0.3 && p > 0.5, lob = !smash && deep > 1.5 && p < 0.45; kind = smash ? 'smash' : lob ? 'lob' : wide ? 'hook' : h < 0.14 || w.spin > 300 ? 'loop' : 'drive'; v = smash ? lerp(8, w.smash, p) : lob ? 7 : lerp(5, w.drive, p); top = smash ? 45 : lerp(30, w.spin, p) * (h < 0.14 ? 1 : 0.72) * (wide ? 0.6 : 1); tz = smash ? 0.98 : lerp(0.78, 1.0, p); clear = smash ? 0.025 : lob ? 1.0 : lerp(0.07, 0.035, p); if (wide) sd = -Math.sign(sx) * w.spin * 0.75 * p;
      const lift = sat(p * 0.8 + (w.spin / 430) * 0.35); bias = tin < 0 ? tin * 0.0019 * (1.05 - lift) * w.bite : tin * 0.00005 * w.bite;
    } else if (p < 0.4) { kind = 'drop'; v = 3.6; top = -70; tz = 0.4; clear = 0.03; bias = (tin > 0 ? tin * 0.00022 : 0) * w.bite; }
    else { kind = deep > 1.1 ? 'chop' : 'push'; v = lerp(4.2, 6.2, p) + (kind === 'chop' ? 1.2 : 0); top = -lerp(50, w.spin * 0.8, p) - Math.max(0, tin) * 0.25; tz = lerp(0.76, 1.0, p); clear = 0.03; bias = (tin > 0 ? tin * (kind === 'chop' ? 0.00006 : 0.00012) : 0) * w.bite; }
    if (kind !== 'hook' && !still) sd = -sx * w.spin * 0.22; const poor = 1 - q; v *= 1 - 0.22 * poor; top *= 1 - 0.4 * poor; if (kind !== 'lob') clear += poor * (kind === 'smash' ? 0.05 : 0.2); tz -= poor * 0.12; /* a poor contact floats back short and slow, and gets punished */ const calm = this.rules.mode === 'rally' && m.bot; if (calm) { v = Math.min(v, 6.4); top = clamp(top, -60, 120); sd = 0; ax *= 0.5; tz = 0.95; clear = 0.12; }
    b.wx = top * m.dir; b.wy = sd; b.wz = 0; const err = w.err * (m.e.ease ?? 1) * (0.7 + 0.5 * p * p) * (0.8 + (m.thumb ? 7.5 : 2.6) * poor) * (1 + inc * 0.03) * (kind === 'drop' ? 0.7 : 1) * (calm ? 0.5 : 1), a = kind === 'lob' ? aimLob(b, -m.dir * ax * HW, m.dir * 1.0, lerp(0.95, 1.08, p)) : aim(b, -m.dir * ax * HW, m.dir * tz, v, clear); launch(b, a.el + bias + r.bell() * err, a.hd + r.bell() * err * 1.05, a.v * (1 + r.bell() * 0.02) * (still && m.thumb ? 0.74 + 0.26 * sat((inc - 3.2) / 1.1) : 1)); // a slow ball needs a swing: off a still racket it drops short
    this.sent(m, { who: m.id, kind, v: a.v, top, side: sd, q, when, back, sx, sy, x: b.x, y: b.y, z: b.z });
  }
  /** the ball has just left m's racket */
  private sent(m: Man, s: Shot) {
    m.shot = s; m.since = 0; m.back = s.back; if (!m.thumb) { m.hx = Match.lat(m, s.x); m.hy = s.y; } const at = this.flew; this.n++; this.last = m.id; this.next = this.rules.mode === 'drill' ? 1 : this.after(m.id); this.begun(s.kind === 'serve'); m.s.shots++; if (s.q > 0.86) m.s.perfect++; if (s.kind === 'smash') m.s.smashes++; m.s.best = Math.max(m.s.best, s.v); if (this.rules.mode === 'rally') { this.run = this.n; this.best = Math.max(this.best, this.run); }
    const b = this.ball; if (m.local) this.say?.({ t: 'hit', id: this.id, n: this.n, s, b: [b.x, b.y, b.z, b.vx, b.vy, b.vz, b.wx, b.wy, b.wz].map(v => +v.toFixed(4)), at: +at.toFixed(4) }); this.tell({ k: 'hit', who: m.id, x: s.x, y: s.y, z: s.z, v: s.v });
  }
  private begun(serve: boolean) { for (const m of this.men) m.slip = null; this.phase = 'rally'; this.held = false; this.bounced = 0; this.served = +serve; this.cord = this.netted = false; this.flew = this.clock = this.stuck = 0; this.trace(); }

  // ------------------------------------------------------------------ serving
  /** the ball rests on the server's free hand */
  private hold() { const m = this.men[this.server], b = this.ball; this.held = true; b.x = Match.x(m, 0.1); b.z = m.b.z + m.dir * 0.36; b.y = TOSS_Y; b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; }
  private toss(m: Man) { this.hold(); const b = this.ball; b.vy = 2.95; b.vx = -m.dir * 0.17; this.up(m); if (m.local) this.say?.({ t: 'toss', id: this.id, b: [b.x, b.y, b.z, b.vx, b.vy, b.vz] }); }
  private up(m: Man) { m.arm = null; this.phase = 'toss'; this.t = 0; this.held = false; this.clock = this.flew = 0; this.tell({ k: 'toss', who: m.id, x: this.ball.x, y: this.ball.y, z: this.ball.z, v: 0 }); }
  private tossed(dt: number) {
    const b = this.ball, m = this.men[this.server]; this.clock += dt; while (this.clock >= STEP) { this.clock -= STEP; b.vy -= 9.81 * STEP; b.y += b.vy * STEP; b.x += b.vx * STEP; } b.y = Math.max(b.y, TH); b.z = m.b.z + m.dir * 0.42; if (!m.local) return;
    if (m.arm && b.vy < 0 && b.y < 1.06 && (m.arm.t >= SWING || m.arm.off !== undefined || b.y < 0.88)) { const a = m.arm, early = Math.max(0, a.t - 0.09) / m.tn.early, late = sat((0.9 - b.y) / 0.13); m.arm = null; this.serve(m, a.sx, a.sy, (1 - 0.5 * sat(early)) * (1 - 0.5 * late), late > 0.05 ? late * 0.05 : -Math.max(0, a.t - 0.09)); return; }
    if (b.y < TH + 0.01) { if (m.local) this.say?.({ t: 'catch', id: this.id }); this.caught(m); }
  }
  private caught(m: Man) { this.phase = 'serve'; this.t = 0; this.hold(); this.tell({ k: 'catch', who: m.id, x: 0, y: 0, z: 0, v: 0 }); }
  private serve(m: Man, sx: number, sy: number, q: number, when: number) {
    const b = this.ball, w = m.tn.wing[0], p = clamp(Math.hypot(sx, sy), 0.15, 1), W = Math.min(430, w.spin * m.tn.serveSpin), wide = Math.abs(sx) > Math.abs(sy) * 1.5, turn = clamp(Math.atan2(sx, Math.abs(sy) + 1e-3) / 0.8, -1, 1), up = sy >= 0 || wide, x0 = b.x, y0 = b.y, z0 = b.z, r = this.r;
    const top = wide ? 20 : up ? lerp(20, W * 0.8, p) : -lerp(50, W * 0.85, p), sd = -turn * W * (wide ? 0.85 * p : 0.3 * p), ax = this.doubles ? lerp(-0.72, -0.2, (turn + 1) / 2) : turn * 0.84, tz = up ? lerp(0.72, 1.14, p) : lerp(0.4, 0.98, p); b.wx = top * m.dir; b.wy = sd; b.wz = 0;
    const a = aimServe(b, -m.dir * ax * HW, m.dir * tz, 0.025), err = m.tn.serveErr * (0.5 + 0.5 * p) * (1 + 1.2 * (1 - q)); launch(b, a.el + r.bell() * err * 0.8, a.hd + r.bell() * err * 1.6, a.v * (1 + r.bell() * err * 0.8)); this.sent(m, { who: m.id, kind: 'serve', v: a.v, top, side: sd, q, when, back: false, sx, sy, x: x0, y: y0, z: z0 });
  }
  /** the practice machine sends one over */
  private feed() { const f = this.feeder?.(); if (!f) return; const b = this.ball, m = this.men[1]; this.n = 0; Object.assign(b, { x: f.x, y: f.y, z: f.z, wx: f.top * m.dir, wy: f.side, wz: 0 }); const a = aim(b, f.tx, f.tz, f.v, f.clear); m.shot = { who: 1, kind: 'feed', v: a.v, top: f.top, side: f.side, q: 1, when: 0, back: false, sx: 0, sy: 1, x: b.x, y: b.y, z: b.z }; m.since = 0; this.last = 1; this.next = 0; this.begun(false); this.tell({ k: 'hit', who: 1, x: b.x, y: b.y, z: b.z, v: a.v }); }

  // ------------------------------------------------------------------ the score
  private end(win: number, why: Why) { if (this.phase !== 'rally' && this.phase !== 'toss') return; if (!this.boss) { if (!this.asked) { this.asked = true; this.say?.({ t: 'end', id: this.id, win, why }); } return; } this.point(win, why); }
  private let_() { if (!this.boss) { if (!this.asked) { this.asked = true; this.say?.({ t: 'let', id: this.id }); } return; } this.tell({ k: 'let', who: this.server, x: 0, y: 0, z: 0, v: 0 }); this.phase = 'ready'; this.t = 0.2; this.id++; this.n = 0; this.asked = false; this.next = -1; this.last = -1; for (const m of this.men) m.arm = null; this.share('let'); }
  private point(win: number, why: Why) {
    const L = this.men[this.last], N = this.men[this.next], M = this.rules; this.result = { win, why };
    if (M.mode === 'drill') { if (L.id !== 0 || win !== 0) this.tell({ k: 'miss', who: 0, x: this.ball.x, y: this.ball.y, z: this.ball.z, v: 0, why }); this.phase = 'point'; this.t = 0; return; }
    if (L && N) { if (win === L.team) { if (this.n === 1) L.s.aces++; else L.s.winners++; } else L.s.errors++; } for (const m of this.men) { if (m.team === win) m.s.points++; m.s.rally = Math.max(m.s.rally, this.n); }
    if (M.mode === 'rally') { this.lives--; this.phase = this.lives <= 0 ? 'done' : 'point'; } else {
      this.pts[win]++; const a = this.pts[win], o = this.pts[1 - win]; this.phase = 'point'; if (a >= M.pts && a - o >= 2) { this.won[win]++; this.log.push([...this.pts]); if (this.won[win] > M.games / 2) { this.phase = 'done'; this.winner = win; } else this.phase = 'game'; }
    } this.t = 0; this.tell({ k: 'point', who: L?.id ?? -1, x: this.ball.x, y: this.ball.y, z: this.ball.z, v: this.n, why, win }); this.share(); if (this.phase !== 'point') this.tell({ k: 'phase', who: win, x: 0, y: 0, z: 0, v: 0 });
  }
  /** one point from the game, or the match */
  edge(): { team: number; what: 'game' | 'match' } | null { const M = this.rules; if (M.mode !== 'match') return null; for (const t of [0, 1]) if (this.pts[t] >= M.pts - 1 && this.pts[t] > this.pts[1 - t]) return { team: t, what: this.won[t] + 1 > M.games / 2 ? 'match' : 'game' }; return null; }

  // ------------------------------------------------------------------ over the air
  private share(k: '' | 'let' = '') { if (this.boss && this.state) this.state({ t: 'st', ph: this.phase, id: this.id, pts: [...this.pts], won: [...this.won], game: this.game, total: this.n, server: this.server, win: this.result.win, why: k ? undefined : this.result.why, first: this.first, lives: this.lives, run: this.run, best: this.best }); }
  /** guest: the host has moved the match on */
  take(s: State) {
    const was = this.phase, again = s.ph === 'ready' && was === 'rally'; this.pts = s.pts; this.won = s.won; this.game = s.game; this.first = s.first; this.lives = s.lives; this.best = Math.max(this.best, s.best); this.run = s.run; this.server = s.server; this.result = { win: s.win, why: s.why }; if (s.id !== this.id) { this.id = s.id; this.n = 0; this.asked = false; for (const m of this.men) m.arm = null; } if (s.ph === 'serve' && (was === 'toss' || was === 'rally')) return; this.phase = s.ph; this.t = 0;
    if (s.ph === 'ready') { this.next = this.last = -1; if (again) this.tell({ k: 'let', who: this.server, x: 0, y: 0, z: 0, v: 0 }); } if (s.ph === 'serve') { this.next = this.after(this.server); this.hold(); } if (s.ph === 'done') this.winner = this.rules.mode === 'rally' ? -1 : s.win;
    if (s.ph === 'point' || s.ph === 'game' || s.ph === 'done') this.tell({ k: 'point', who: this.last, x: this.ball.x, y: this.ball.y, z: this.ball.z, v: s.total, why: s.why, win: s.win }); if (s.ph !== 'point') this.tell({ k: 'phase', who: this.server, x: 0, y: 0, z: 0, v: 0 });
  }
  /** word from another phone about a player it runs. False if it cannot be right */
  hear(from: number, m: Say): boolean {
    if (!m || m.id !== this.id) return false; const fits = (who: number) => { const q = this.men[who]; return !!q && !q.local && (!this.boss || q.e.phone === from); };
    if (m.t === 'end' || m.t === 'let') { if (!this.boss || this.phase !== 'rally' || !fits(this.next)) return false; if (m.t === 'let') this.let_(); else this.point(m.win ? 1 : 0, m.why); return true; }
    if (m.t === 'toss') { if (!fits(this.server) || this.phase === 'rally' || m.b.length !== 6 || !m.b.every(Number.isFinite)) return false; [this.ball.x, this.ball.y, this.ball.z, this.ball.vx, this.ball.vy, this.ball.vz] = m.b; this.next = this.after(this.server); this.up(this.men[this.server]); return true; } if (m.t === 'catch') { if (!fits(this.server) || this.phase !== 'toss') return false; this.caught(this.men[this.server]); return true; }
    if (m.t !== 'hit' || !fits(m.s?.who) || m.n !== this.n + 1 || m.b?.length !== 9 || !m.b.every(Number.isFinite) || Math.hypot(m.b[3], m.b[4], m.b[5]) > 32) return false; if (m.s.kind === 'serve' ? m.s.who !== this.server || (this.phase !== 'toss' && this.phase !== 'serve') : m.s.who !== this.next || this.phase !== 'rally') return false;
    if (this.phase === 'rally') this.rtt += (clamp(this.flew - m.at, 0, 0.5) - this.rtt) * 0.35; const b = this.ball; [b.x, b.y, b.z, b.vx, b.vy, b.vz, b.wx, b.wy, b.wz] = m.b; this.sent(this.men[m.s.who], m.s); return true;
  }
  /** a phone has gone: the computer takes that player over */
  takeOver(phone: number, wits = 0.5) { const m = this.men.find(q => q.e.phone === phone); if (!m) return null; m.bot = true; m.local = this.boss; m.e.phone = undefined; m.e.wits = wits; m.e.assist = 1; return m; }
}
