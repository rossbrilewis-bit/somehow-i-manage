// Training. Five short drills on the real court with the real throws and catches, scored out of three stars. No drawing here, so tests can run them.
import { PI, atan2, clamp, len } from '../move/dmath';
import { ATTACK, COURT_W } from '../venues';
import { BALL, Bout, TICK, idle, type Ball, type Cmd, type Entry, type Ev, type Man } from './bout';
import { even, rating, type Skill, type Skills, type Tune } from './skills';

export type DrillId = 'target' | 'rapid' | 'catch' | 'dodge' | 'run';
export interface Drill { id: DrillId; name: string; what: string; tip: string; skills: readonly [Skill, Skill]; /** seconds, or 0 for a set number of throws */ secs: number; feeds: number; foes: number; balls: number; /** what one point is */ unit: [string, string] }
export const DRILLS: Drill[] = [
  { id: 'target', name: 'Target practice', what: 'Hit the players running side to side.', tip: 'Run in as you let go. The ring shrinks.', skills: ['aim', 'arm'], secs: 40, feeds: 0, foes: 4, balls: 5, unit: ['hit', 'hits'] },
  { id: 'rapid', name: 'Quick hands', what: 'Let go in the green, again and again. Two points if it hits somebody too.', tip: 'Let go the moment the bar turns green.', skills: ['release', 'arm'], secs: 30, feeds: 0, foes: 3, balls: 5, unit: ['point', 'points'] },
  { id: 'catch', name: 'Catching', what: 'Fourteen throws, each a little harder. Catch what you can.', tip: 'Press Catch as the ring closes on the ball.', skills: ['hands', 'reach'], secs: 0, feeds: 14, foes: 3, balls: 5, unit: ['catch', 'catches'] },
  { id: 'dodge', name: 'Dodging', what: 'Eighteen throws, faster and faster. Do not get hit.', tip: 'Keep moving, and save Dodge for the ones that are on you.', skills: ['dodge', 'agility'], secs: 0, feeds: 18, foes: 3, balls: 6, unit: ['dodged', 'dodged'] },
  { id: 'run', name: 'Ball run', what: 'Fetch the ball from the middle and carry it back past the dashed line.', tip: 'You can run backward, but forward is faster.', skills: ['speed', 'agility'], secs: 30, feeds: 0, foes: 0, balls: 1, unit: ['ball', 'balls'] },
];
export const drill = (id: string) => DRILLS.find(d => d.id === id)!;
/** Points for one, two and three stars. The better you are, the more is asked. */
export function marks(d: Drill, T: Tune, s: Skills): [number, number, number] {
  const k = (rating(s) - 3) / 7, r = (a: number, b: number) => Math.round(a + (b - a) * k); if (d.id === 'rapid') { const n = d.secs / (T.fill + 0.62); return [Math.round(n * 0.55), Math.round(n * 1.05), Math.round(n * 1.6)]; }
  return d.id === 'target' ? [r(5, 8), r(9, 14), r(13, 20)] : d.id === 'catch' ? [r(4, 6), r(7, 9), r(9, 12)] : d.id === 'dodge' ? [r(12, 10), r(15, 14), r(17, 16)] : [Math.round(T.fwd * 1.4), Math.round(T.fwd * 2.1), Math.round(T.fwd * 2.75)];
}
export const starsFor = (n: number, m: readonly number[]) => (n >= m[2] ? 3 : n >= m[1] ? 2 : n >= m[0] ? 1 : 0);
/** the people across the line */
export const partners = (d: Drill): Entry[] => ['axel', 'juno', 'dre', 'theo'].slice(0, d.foes).map((look, i) => ({ name: 'Coach', num: 91 + i, look, skills: even(7), wits: 0 }));

/** One go at a drill, laid over a match in which nobody goes out. */
export class Session {
  /** seconds left, or throws left */ left: number; score = 0; done = false; marks: [number, number, number]; /** counts in before it starts */ wait = 3; private shots = 0; private next = 1; private spot = 0; private from = 0; private n = 0; private hitBy = new Set<number>(); private fed = 0;
  constructor(public b: Bout, public d: Drill, public me: Man) {
    b.drill = true; b.phase = 'play'; this.left = d.secs || d.feeds; this.marks = marks(d, me.tn, me.e.skills); me.b.x = 0; me.b.z = d.id === 'run' ? -ATTACK - 1 : d.id === 'target' || d.id === 'rapid' ? -5.5 : -6.5; me.b.yaw = 0;
    b.men.filter(m => m !== me).forEach((m, i, a) => { m.b.x = (i - (a.length - 1) / 2) * 2.7; m.b.z = d.id === 'target' ? 4 + (i % 2) * 2.2 : d.id === 'rapid' ? 4.2 : 4.4 + (i % 2); m.b.yaw = PI; }); b.balls.forEach((q, i) => { q.cold = d.id === 'run'; if (d.id !== 'run') { q.x = -3 + i * 1.5; q.z = -8.6; } });
  }
  get stars() { return starsFor(this.score, this.marks); }
  /** your buttons, minus the ones this drill is not about */
  mine(c: Cmd): Cmd { return this.wait > 0 ? { ...idle(c.yaw), pitch: c.pitch } : this.d.id === 'dodge' ? { ...c, catch: false } : c; }
  /** what everybody else does */
  cmd(m: Man): Cmd {
    const c = idle(PI), me = this.me.b; c.yaw = atan2(me.x - m.b.x, me.z - m.b.z); if (this.wait > 0 || this.d.id !== 'target') return c;
    const t = this.b.tick / 60, i = m.id, w = 0.75 + (i % 3) * 0.17, side = Math.sin(t * w + i * 2.1) + 0.35 * Math.sin(t * 2.3 * w + i), home = i % 2 ? 4 : 6.2; c.x = clamp(side * 1.1, -1, 1) * 0.72; if (Math.abs(m.b.x) > 4 && m.b.x * c.x > 0) c.x = 0; c.z = clamp(home - m.b.z, -0.4, 0.4); return c;
  }
  hear(e: Ev) {
    if (this.done || this.wait > 0) return; const id = this.d.id, mine = e.who === this.me.id, by = e.by === this.me.id;
    if (id === 'target' && e.k === 'hit' && by && !e.a) this.score++; else if (id === 'rapid') { if (e.k === 'throw' && mine && e.a) this.score++; else if (e.k === 'hit' && by && !e.a && this.b.balls[e.ball]?.perfect) this.score++; } else if (id === 'catch' && e.k === 'catch' && mine) this.score++;
    else if (id === 'dodge' && e.k === 'hit' && mine) this.hitBy.add(this.shots); else if (id === 'run' && e.k === 'clear' && mine && !e.a) { this.score++; this.place(); }
  }
  /** put the one ball back on the middle line, somewhere else */
  private place() { const m = this.me, q = this.b.balls[0], w = COURT_W / 2 - 0.8; let x = this.spot; while (Math.abs(x - this.spot) < 2.6) x = (this.b.rnd() * 2 - 1) * w; this.spot = x; m.ball = -1; m.picked = 0; Object.assign(q, { x, y: BALL, z: 0, vx: 0, vy: 0, vz: 0, st: 'loose', cold: true, by: -1, n: q.n + 1 }); }
  /** after each tick of the match */
  tick() {
    const { b, d, me } = this; if (this.done) return; me.held = 0; if (this.wait > 0) { const n = Math.ceil(this.wait); this.wait -= TICK; if (n !== this.n && n > 0) { this.n = n; b.say('count', -1, -1, -1, 0, 0, 0, n); } if (this.wait <= 0) b.say('whistle'); return; }
    if (d.secs) { this.left = Math.max(0, this.left - TICK); if (this.left <= 0) { this.finish(); return; } }
    if (d.id === 'target' || d.id === 'rapid') { for (const q of b.balls) if (q.st === 'loose' && q.z > 0 && len(q.vx, q.vz) < 3) this.home(q); if (me.ball < 0 && me.thrown > (d.id === 'rapid' ? 0.36 : 0.6)) { const q = b.balls.find(q => q.st === 'loose'); if (q) { q.cold = false; q.z = -5; b.give(me, q); q.cold = false; } } }
    if (d.id === 'run') { const q = b.balls[0]; if (q.st === 'loose') { q.z = 0; q.cold = true; q.still = 0; } }
    if (d.feeds) this.feed();
  }
  private home(q: Ball) { q.x = -3 + q.id * 1.5; q.z = -8.6; q.y = BALL; q.vx = q.vy = q.vz = 0; }
  private feed() {
    const { b, d, me } = this, T = b.men.filter(m => m !== me), k = this.fed / (d.feeds - 1), hard = (rating(me.e.skills) - 3) / 7, flying = b.balls.some(q => q.st === 'live' && b.men[q.by] !== me);
    if (me.ball >= 0 && me.caught > 0.4) { const q = b.balls[me.ball]; me.ball = -1; q.st = 'loose'; q.n++; this.home(q); } for (const q of b.balls) if (q.st === 'loose' && len(q.vx, q.vz) < 1.2 && q.z > -8) this.home(q);
    if (this.fed >= d.feeds) { if (!flying && (this.next -= TICK) < -0.7) this.finish(); return; }
    this.next -= TICK; const t = T[this.from]; if (this.next < 0.85 && t.ball < 0) { const q = b.balls.find(q => q.st === 'loose' && len(q.vx, q.vz) < 4); if (q) { b.give(t, q); q.cold = false; } } if (t.ball >= 0 && this.next < 0.62 && t.charge < 0) t.charge = 0; if (this.next > 0 || t.ball < 0) return;
    const q = b.balls[t.ball], a = b.hand(t), fast = d.id === 'dodge', v = fast ? 12.5 + k * 4 + hard * 6 : 9.5 + k * 3 + hard * 5, fly = Bout.arc(a, [me.b.x, 1.1, me.b.z], v)[3], lead = fast ? 0.55 + 0.6 * b.rnd() : 0.2, off = fast ? b.bell() * 0.3 : b.bell() * (0.3 + 0.35 * k), to = [clamp(me.b.x + me.b.vx * fly * lead + off, -4.9, 4.9), fast ? 0.7 + b.rnd() * 0.7 : 0.75 + b.rnd() * 0.75, me.b.z + me.b.vz * fly * lead * 0.6];
    b.launch(t, q, a, Bout.arc(a, to, v), false); this.fed++; this.shots = q.n * 16 + q.id; this.left = d.feeds - this.fed; this.from = (this.from + 1 + Math.floor(b.rnd() * (T.length - 1))) % T.length; this.next = fast ? (this.fed > 7 && this.fed % 3 === 0 ? 0.64 : 1.6 - k * 0.55) : 1.95 - k * 0.45; // now and then two almost together
  }
  /** in Dodging the score is what has missed you so far */
  get shown() { return this.d.id === 'dodge' ? Math.max(0, this.fed - this.hitBy.size) : this.score; }
  private finish() { if (this.d.id === 'dodge') this.score = Math.max(0, this.fed - this.hitBy.size); this.left = 0; this.done = true; }
}
