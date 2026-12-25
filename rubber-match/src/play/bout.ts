// The game itself: sixteen people, eight balls and the rules. No graphics and no sound, so tests, the host phone and a single player
// all run exactly this. It steps 60 times a second and says what happened through `tell`.
//
// Over WiFi each phone runs its own player: it moves them, throws for them and decides whether they were hit or caught it, because only
// that phone knows what its owner saw. The host runs everybody else, the balls and the score. `boss` is true on the host.
import { S, TALL, DUCK, Mover, newBody, strideLen, type Body } from '../move/body';
import { PI, angleBetween, clamp, cos, headingOf, len, lerp, sat, sin, toward, wrap } from '../move/dmath';
import { evenSkills, tune as moveTune } from '../move/tuning';
import { World } from '../move/world';
import { ATTACK, D, W, ballSpot, benchSpot, boxes } from '../venues';
import { type Skills, type Tune, tune } from './skills';
import type { TraitId, Traits } from './traits';

export const TICK = 1 / 60, BALL = 0.105, SIDE = 8, HOLD = 10, WARN = 7;
/** What one player wants this tick. x,z: which way to go, in the world, length 0 to 1. Buttons are true while held. */
export interface Cmd { x: number; z: number; yaw: number; pitch: number; throw: boolean; catch: boolean; dodge: boolean; jump: boolean }
export const idle = (yaw = 0): Cmd => ({ x: 0, z: 0, yaw, pitch: 0, throw: false, catch: false, dodge: false, jump: false });
/** In: playing. Going: just hit, on the way off. Bench: waiting. Back: caught in, on the way on. */
export type Where = 'in' | 'going' | 'bench' | 'back';
export interface Tally { throws: number; hits: number; catches: number; dodges: number; blocks: number; outs: number; saves: number; best: number; /** thrown with a perfect release */ perfect: number; /** hits from a run-up */ runs: number }
export const noTally = (): Tally => ({ throws: 0, hits: 0, catches: 0, dodges: 0, blocks: 0, outs: 0, saves: 0, best: 0, perfect: 0, runs: 0 });
export interface Entry { name: string; num: number; skills: Skills; /** which body and face */ look: string; wits: number; /** played by a person: which phone */ phone?: number; assist?: number; traits?: Traits; /** came on from the bench */ sub?: boolean }
export interface Man {
  id: number; team: number; e: Entry; tn: Tune; b: Body; pitch: number; where: Where;
  /** simulated here (true) or told about by another phone */ local: boolean; bot: boolean;
  ball: number; held: number; /** seconds the throw button has been down, -1 when not charging */ charge: number; /** since the last throw */ thrown: number; follow: number;
  /** since Catch was pressed, big when not catching */ grab: number; tired: number; caught: number; block: number; duck: boolean; hurt: number; hx: number; hz: number; picked: number; cool: number; safe: number;
  /** the order they went out in */ order: number; wait: number; stuck: number; pt: boolean; pc: boolean; pd: boolean; pj: boolean; lock: boolean; buffer: number;
  /** computer players say exactly where they mean to throw */ aimAt: [number, number, number] | null;
  /** seconds left of a hot hand */ hot: number; /** one of the last few standing, or just on from the bench: levels of the traits that wake up then */ few: number; keen: number;
  s: Tally; seen: Set<number>;
}
export type BallState = 'held' | 'live' | 'pop' | 'loose';
/** live: thrown and can put someone out. pop: came off a player and can still be caught. loose: anybody's. */
export interface Ball { id: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; st: BallState; by: number; /** who it came off */ off: number; /** counts throws, so late news about an old throw is ignored */ n: number; cold: boolean; t: number; spin: number; perfect: boolean; /** thrown on the run */ run?: boolean; from: [number, number]; still: number }
export type EvKind = 'throw' | 'hit' | 'catch' | 'block' | 'bounce' | 'pick' | 'dash' | 'step' | 'jump' | 'land' | 'fake' | 'grab' | 'clear' | 'back' | 'in' | 'warn' | 'late' | 'count' | 'whistle' | 'sudden' | 'set' | 'done' | 'near' | 'drop' | 'vault' | 'duck';
export interface Ev { k: EvKind; who: number; by: number; ball: number; x: number; y: number; z: number; v: number; /** extra: 1 for a perfect throw, a save off a pop, and so on */ a: number }
export type Claim = { k: 'hit' | 'catch' | 'block' | 'near'; who: number; ball: number; n: number };
export interface Rules { sets: number; clock: number; balls: number }
export type Phase = 'line' | 'play' | 'sudden' | 'set' | 'done';
const NEVER = 9;
/** The way the eyes point, and what is to the right of them. */
export const ahead = (yaw: number, pitch: number) => { const c = cos(pitch); return [sin(yaw) * c, sin(pitch), cos(yaw) * c] as const; };
export const EYE = 1.62;
/** the level of a trait somebody has switched on, 0 for none */
const lv = (m: Man, t: TraitId) => m.e.traits?.[t] ?? 0;

export class Bout {
  /** the set the match is joined at: later than 1 for somebody who starts on the bench */ first = 1; men: Man[] = []; balls: Ball[] = []; phase: Phase = 'line'; t = 0; clock: number; tick = 0; set = 1; won: [number, number] = [0, 0]; last = -1; outs = 0; winner = -1; world = new World(boxes()); hold = 3.2;
  boss = true; /** practice: nobody goes out and no clock runs */ drill = false; tell: (e: Ev) => void = () => {}; claim: (c: Claim) => void = () => {}; /** a throw made on this phone, for the host */ threw: (b: Ball, m: Man) => void = () => {}; /** the last few things to happen, for the computer players */ alarm = -9; volley: [number, number] = [-9, -9];
  private mover: Mover; private seed: number; private counted = 9; log: { set: number; win: number; left: [number, number]; time: number }[] = [];
  constructor(teams: [Entry[], Entry[]], public rules: Rules, seed = 1) {
    this.seed = seed >>> 0 || 1; this.clock = rules.clock; this.mover = new Mover(this.world, moveTune(evenSkills(6)), e => { if (e.k === 'step' || e.k === 'vault' || e.k === 'land') this.say(e.k, e.who, -1, -1, e.x, e.y, e.z, e.v); });
    teams.forEach((T, team) => T.forEach(e => this.men.push({ id: this.men.length, team, e, tn: Bout.tuned(e), b: newBody(this.men.length, 0, 0, 0, 0), pitch: 0, where: 'in', local: true, bot: e.phone === undefined, ball: -1, held: 0, charge: -1, thrown: NEVER, follow: NEVER, grab: NEVER, tired: 0, caught: NEVER, block: 0, duck: false, hurt: NEVER, hx: 0, hz: 0, picked: NEVER, cool: 0, safe: 0, order: 0, wait: 0, stuck: 0, pt: false, pc: false, pd: false, pj: false, lock: false, buffer: 0, aimAt: null, hot: 0, few: 0, keen: 0, s: noTally(), seen: new Set() })));
    this.lineUp();
  }
  /** skills, and the traits that are always at work */
  static tuned(e: Entry): Tune { const T = tune(e.skills), t = e.traits; if (t?.sticky) T.window *= t.sticky > 1 ? 1.2 : 1.12; if (t?.magnet) T.pick *= t.magnet > 1 ? 1.45 : 1.25; return T; }
  /** Which players this phone runs. The host is phone 0 and runs the computer players too. */
  own(phone: number, boss: boolean) { this.boss = boss; for (const m of this.men) m.local = boss ? m.bot || m.e.phone === phone : m.e.phone === phone; }
  rnd() { let t = (this.seed = (this.seed + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  /** roughly bell shaped, about -1 to 1 */
  bell() { return (this.rnd() + this.rnd() + this.rnd()) / 1.5 - 1; }
  say(k: EvKind, who = -1, by = -1, ball = -1, x = 0, y = 0, z = 0, v = 0, a = 0) { this.tell({ k, who, by, ball, x, y, z, v, a }); }
  left(team: number) { let n = 0; for (const m of this.men) if (m.team === team && m.where === 'in') n++; return n; }
  /** those in, and those on their way back in */
  alive(team: number) { let n = 0; for (const m of this.men) if (m.team === team && (m.where === 'in' || m.where === 'back')) n++; return n; }
  /** the queue to come back in, first out first */
  queue(team: number) { return this.men.filter(m => m.team === team && (m.where === 'bench' || m.where === 'going')).sort((a, b) => a.order - b.order); }
  get live() { return this.phase === 'play' || this.phase === 'sudden'; }

  /** Start part way through a match: this set, with this many won. */
  join(set: number, won: readonly [number, number]) { this.set = this.first = set; this.won = [won[0], won[1]]; this.lineUp(); }
  /** Everybody to their back line, balls to the middle. */
  lineUp() {
    const n = [0, 0], N = [0, 1].map(t => this.men.filter(m => m.team === t).length); this.phase = 'line'; this.t = 0; this.clock = this.rules.clock; this.outs = 0; this.counted = 9; this.volley = [-9, -9]; this.alarm = -9;
    for (const m of this.men) {
      const c = N[m.team], j = n[m.team]++, i = j < 1 ? c >> 1 : j <= c >> 1 ? j - 1 : j, w = 8.4 / Math.max(1, N[m.team]), z = (m.team ? 1 : -1) * (D / 2 - 0.55), b = newBody(m.id, (-4.2 + w * (i + 0.5)) * (m.team ? 1 : -1), 0, z, m.team ? PI : 0); b.free = 1; b.ph = (i * 0.37) % 1;
      Object.assign(m, { b, pitch: 0, where: 'in', ball: -1, held: 0, charge: -1, thrown: NEVER, follow: NEVER, grab: NEVER, tired: 0, caught: NEVER, block: 0, duck: false, hurt: NEVER, picked: NEVER, cool: 0, safe: 0, order: 0, wait: 0, stuck: 0, lock: false, buffer: 0, hot: 0, few: 0, keen: m.e.sub && this.set === this.first ? lv(m, 'supersub') : 0 }); m.seen.clear();
    }
    const nb = this.rules.balls; this.balls = Array.from({ length: nb }, (_, i) => ({ id: i, x: ballSpot(i, nb), y: BALL, z: 0, vx: 0, vy: 0, vz: 0, st: 'loose' as BallState, by: -1, off: -1, n: (this.balls[i]?.n ?? 0) + 1, cold: true, t: 0, spin: 0, perfect: false, from: [0, 0] as [number, number], still: 0 }));
  }

  /** One tick. `cmd` says what each player simulated here wants. */
  step(cmd: (m: Man) => Cmd, dt = TICK) {
    this.tick++; this.t += dt; if (this.boss) this.referee(dt);
    for (const m of this.men) if (m.local && m.where === 'in') this.drive(m, this.phase === 'line' ? { ...idle(cmd(m).yaw), pitch: m.bot ? 0 : cmd(m).pitch } : cmd(m), dt); else if (m.where !== 'in' && this.boss) this.walk(m, dt); else this.coast(m, dt);
    this.shove(); for (const m of this.men) if (m.where === 'in') this.carry(m); for (const q of this.balls) this.fly(q, dt); if (this.boss) for (const m of this.men) if (m.where === 'in') this.gather(m);
  }

  // ------------------------------------------------------------------ the referee
  private referee(dt: number) {
    if (this.drill) return;
    if (this.phase === 'line') { const n = Math.ceil(this.hold - this.t); if (n !== this.counted && n <= 3 && n > 0) { this.counted = n; this.say('count', -1, -1, -1, 0, 0, 0, n); } if (this.t >= this.hold) { this.phase = 'play'; this.t = 0; this.say('whistle'); } return; }
    if (this.phase === 'set') { if (this.t > 4.2) { if (this.winner >= 0) { this.phase = 'done'; this.t = 0; this.say('done', -1, this.winner); } else { this.set++; this.lineUp(); } } return; }
    if (this.phase === 'done') return;
    if (this.phase === 'play') this.clock = Math.max(0, this.clock - dt); const a = this.alive(0), b = this.alive(1);
    if (!a || !b) { this.endSet(a ? 0 : b ? 1 : this.last); return; }
    if (this.phase === 'play' && this.clock <= 0) { if (a !== b) { this.endSet(a > b ? 0 : 1); return; } this.phase = 'sudden'; this.say('sudden'); }
    else if (this.phase === 'sudden' && a !== b) { this.endSet(a > b ? 0 : 1); return; }
    for (const m of this.men) if (m.ball >= 0 && m.where === 'in') { const was = m.held; m.held += dt; if (was < WARN && m.held >= WARN) this.say('warn', m.id); if (m.held >= HOLD) { const q = this.balls[m.ball]; this.say('late', m.id, -1, q.id, q.x, q.y, q.z); this.drop(m, 0, 2, m.team ? -5 : 5); } }
  }
  private endSet(w: number) {
    this.won[w]++; this.log.push({ set: this.set, win: w, left: [this.alive(0), this.alive(1)], time: this.rules.clock - this.clock }); this.phase = 'set'; this.t = 0; this.last = w; const need = Math.floor(this.rules.sets / 2) + 1; if (this.won[w] >= need) this.winner = w; for (const q of this.balls) if (q.st === 'live' || q.st === 'pop') q.st = 'loose'; for (const m of this.men) m.charge = -1; this.say('set', -1, w, -1, 0, 0, 0, this.set, +(this.winner >= 0));
  }

  // ------------------------------------------------------------------ a player on the court
  private age(m: Man, dt: number) { m.thrown += dt; m.follow += dt; m.grab += dt; m.caught += dt; m.hurt += dt; m.picked += dt; m.cool = Math.max(0, m.cool - dt); m.tired = Math.max(0, m.tired - dt); m.safe = Math.max(0, m.safe - dt); m.buffer = Math.max(0, m.buffer - dt); m.hot = Math.max(0, m.hot - dt); if (m.charge >= 0 && !m.local) m.charge += dt; }
  /** a player some other phone is moving: carry on the way they were going until it says more */
  private coast(m: Man, dt: number) {
    const b = m.b; this.age(m, dt); b.t += dt; b.x += b.vx * dt; b.z += b.vz * dt; if (b.s === S.Air || b.y > 0) { b.vy -= 10.4 * dt; b.y = Math.max(0, b.y + b.vy * dt); } if (m.where !== 'in') { if (b.s === S.Run) this.legs(b, dt); return; } b.free = 1; if (b.s === S.Air && b.y <= 0) b.s = S.Run; if (b.s === S.Dash && b.t > 0.3) b.s = S.Run; this.keep(m); this.legs(b, dt);
    m.block = toward(m.block, m.pc && m.ball >= 0 ? 1 : 0, dt * 9);
  }
  private drive(m: Man, c: Cmd, dt: number) {
    const b = m.b, T = m.tn, ready = this.live; this.age(m, dt); const cl = lv(m, 'clutch'); m.few = cl && this.alive(m.team) <= cl + 1 ? cl : 0; b.t += dt; b.n++; b.free = 1; b.yaw = wrap(c.yaw); m.pitch = clamp(c.pitch, -1.2, 1.1); let ix = c.x, iz = c.z, im = len(ix, iz); if (im > 1) { ix /= im; iz /= im; im = 1; } if (im < 0.08) ix = iz = im = 0;
    const hit = (now: boolean, was: boolean) => now && !was, dodge = hit(c.dodge, m.pd), jump = hit(c.jump, m.pj), grab = hit(c.catch, m.pc), th = hit(c.throw, m.pt); m.pd = c.dodge; m.pj = c.jump; m.pc = c.catch; m.pt = c.throw; if (!c.throw) { if (m.charge < 0) m.lock = false; }
    // ---- legs
    const fx = sin(b.yaw), fz = cos(b.yaw), f = ix * fx + iz * fz, r = -ix * fz + iz * fx; // forward and right of the eyes
    if (b.s === S.Run || b.s === S.Dash) {
      if (dodge) { if (im > 0.25 && m.cool <= 0) { const a = headingOf(ix, iz), off = Math.abs(angleBetween(b.yaw, a)); b.s = S.Dash; b.t = 0; b.T = 0.27; b.dx = sin(a); b.dz = cos(a); b.bx = b.vx; b.bz = b.vz; b.v1 = T.dashV * (off < 0.8 ? 1 : off < 2.2 ? 0.98 : 0.88); b.kind = off < 0.8 ? 0 : off < 2.2 ? 1 : 2; b.side = angleBetween(b.yaw, a) >= 0 ? 1 : -1; m.cool = T.dashCool; m.duck = false; this.say('dash', m.id, -1, -1, b.x, 0, b.z, b.v1); } else { m.duck = true; this.say('duck', m.id); } }
      if (jump && !m.duck) { b.s = S.Air; b.t = 0; b.on = 0; b.vy = T.jumpV; b.v0 = b.vy; b.kind = len(b.vx, b.vz) > 3 ? 1 : 0; b.side = b.foot; this.say('jump', m.id, -1, -1, b.x, 0, b.z); }
    } if (!c.dodge) m.duck = false;
    if (b.s === S.Dash) {
      const u = sat(b.t / 0.07), k = u * (2 - u), fade = b.t > 0.14 ? 1 - (b.t - 0.14) * 2.4 : 1; b.vx = lerp(b.bx, b.dx * b.v1, k) * fade; b.vz = lerp(b.bz, b.dz * b.v1, k) * fade; b.h = toward(b.h, 1.5, dt * 6); if (b.t >= b.T) { b.s = S.Run; b.t = 0; }
    } else if (b.s === S.Air) {
      b.vy -= 10.4 * dt; b.y += b.vy * dt; b.vx += ix * 5 * dt; b.vz += iz * 5 * dt; b.h = toward(b.h, c.dodge ? 1.35 : TALL, dt * 6); if (b.y <= 0) { b.y = 0; b.q = -b.vy; b.vy = 0; b.on = 1; b.s = S.Run; b.t = 0; this.say('land', m.id, -1, -1, b.x, 0, b.z, b.q); }
    } else {
      const slow = (m.duck ? 0.36 : 1) * (m.charge >= 0 ? 0.9 : 1) * (m.block > 0.3 && lv(m, 'wall') < 2 ? 0.7 : 1) * (m.hurt < 0.3 ? 0.4 : 1) * (this.phase === 'play' && this.t < 5 ? 1 + [0, 0.1, 0.16][lv(m, 'burst')] : 1) * (1 + [0, 0.05, 0.09][m.keen]), top = f >= 0 ? T.fwd : T.back, n = Math.abs(f) + Math.abs(r) || 1, vmax = ((Math.abs(f) * top + Math.abs(r) * T.side) / n) * slow, tx = ix * vmax, tz = iz * vmax, dx = tx - b.vx, dz = tz - b.vz, d = len(dx, dz), a = (im ? T.push : T.stop) * dt * (d > 3 ? 1.15 : 1), k = d > a ? a / d : 1; b.vx += dx * k; b.vz += dz * k; b.h = toward(b.h, m.duck ? DUCK : TALL, dt * 9);
    }
    b.x += b.vx * dt; b.z += b.vz * dt; this.keep(m); this.legs(b, dt);
    // ---- hands
    const has = m.ball >= 0; m.block = toward(m.block, has && c.catch && m.charge < 0 && m.thrown > 0.2 ? 1 : 0, dt * 9);
    if (!has) { m.charge = -1; if (grab && m.tired <= 0 && ready) { m.grab = 0; m.tired = T.window + T.recover; this.say('grab', m.id); } if (c.throw) m.buffer = 0.25; }
    else if (m.charge >= 0) {
      if (grab) { m.charge = -1; m.lock = true; this.say('fake', m.id, -1, -1, b.x, 1.5, b.z); } else if (!c.throw) { const h = m.charge; m.charge = -1; if (h > 0.05 && ready) this.release(m, h); } else m.charge += dt;
    } else if ((th || (c.throw && m.buffer > 0)) && !m.lock && ready && !c.catch) { if (this.balls[m.ball].cold) { if (th) this.say('clear', m.id, -1, -1, 0, 0, 0, 0, 1); } else m.charge = 0; }
  }
  /** inside your own half, always */
  private keep(m: Man) { const b = m.b, R = 0.3, x = W / 2 - R, z0 = m.team ? 0.14 : -D / 2 + R, z1 = m.team ? D / 2 - R : -0.14; if (Math.abs(b.x) > x) { b.x = clamp(b.x, -x, x); b.vx = 0; } if (b.z < z0 || b.z > z1) { b.z = clamp(b.z, z0, z1); b.vz = 0; } }
  private legs(b: Body, dt: number) {
    const sp = len(b.vx, b.vz); if (sp < 0.15 || b.s === S.Air) return; const off = Math.abs(angleBetween(b.yaw, headingOf(b.vx, b.vz))); b.rev = b.rev ? +(off > 1.6) : +(off > 1.95); const was = b.ph, k = (sp / strideLen(sp)) * dt; b.ph = (b.ph + (b.rev ? -k : k) + 1) % 1;
    if (Math.abs(b.ph - was) > 0.5) { b.foot = 1; this.say('step', b.who, -1, -1, b.x, 0, b.z, sp); } else if (was < 0.5 !== b.ph < 0.5) { b.foot = -1; this.say('step', b.who, -1, -1, b.x, 0, b.z, sp); }
  }
  private shove() { const M = this.men; for (let i = 0; i < M.length; i++) { const a = M[i]; if (a.where !== 'in') continue; for (let j = i + 1; j < M.length; j++) { const c = M[j]; if (c.where !== 'in' || c.team !== a.team) continue; const dx = c.b.x - a.b.x, dz = c.b.z - a.b.z, d = len(dx, dz), over = 0.56 - d; if (over > 0 && d > 1e-4) { const k = (over * 0.5) / d, la = a.local ? (c.local ? 1 : 2) : 0, lc = c.local ? (a.local ? 1 : 2) : 0; a.b.x -= dx * k * la; a.b.z -= dz * k * la; c.b.x += dx * k * lc; c.b.z += dz * k * lc; if (la) this.keep(a); if (lc) this.keep(c); } } } }

  // ------------------------------------------------------------------ throwing
  /** 0 to 1: how full the bar is. It fills, holds steady for a moment, then the arm starts to shake. */
  static power(m: Man, h = m.charge) { return h < 0 ? 0 : sat(h / m.tn.fill); }
  /** How much a run-up is helping: 1 flat out at the target, below 0 going backward. */
  static runup(m: Man) { const b = m.b, f = b.vx * sin(b.yaw) + b.vz * cos(b.yaw); return f >= 0 ? sat(f / (m.tn.fwd * 0.88)) : -sat(-f / m.tn.back); }
  static perfect(m: Man, h = m.charge) { const T = m.tn.fill; return h >= T * 0.86 && h <= T + 0.2; }
  static shaky(m: Man, h = m.charge) { return sat((h - m.tn.fill - 0.45) / 1.1) * [1, 0.5, 0][lv(m, 'steady')]; }
  /** Half the width of the cone the ball leaves in, in radians. This is what the ring on screen shows. */
  static spread(m: Man, h = m.charge) {
    const b = m.b, run = Bout.runup(m), side = sat(Math.abs(-b.vx * cos(b.yaw) + b.vz * sin(b.yaw)) / m.tn.side), p = Bout.power(m, h);
    return m.tn.spread * (run >= 0 ? 1 - 0.58 * run : 1 - 0.75 * run) * (1 + 0.45 * side * (1 - Math.max(0, run))) * (Bout.perfect(m, h) ? 0.6 : lerp(1.25, 0.95, p)) * (1 + 1.6 * Bout.shaky(m, h)) * (b.s === S.Air ? 1.35 : 1) * (m.duck ? 1.15 : 1) * (m.hot > 0 ? [1, 0.7, 0.6][lv(m, 'hothand')] : 1) * [1, 0.86, 0.78][m.few] * (len(b.vx, b.vz) < 0.7 ? [1, 0.8, 0.68][lv(m, 'sniper')] : 1);
  }
  static speed(m: Man, h = m.charge) { const run = Bout.runup(m), p = Bout.power(m, h); return lerp(8, m.tn.throwV, Math.pow(p, 0.85)) * (run >= 0 ? 1 + [0.22, 0.27, 0.31][lv(m, 'freight')] * run : 1 + 0.2 * run) * (Bout.perfect(m, h) ? [1.04, 1.09, 1.12][lv(m, 'heater')] : 1) * [1, 1.04, 1.06][Math.max(m.few, m.keen)] * (m.b.s === S.Air ? 1.04 : 1); }
  hand(m: Man): [number, number, number] { const b = m.b, fx = sin(b.yaw), fz = cos(b.yaw), k = b.h / TALL; return [b.x + fx * 0.42 - fz * 0.2, b.y + 1.66 * k, b.z + fz * 0.42 + fx * 0.2]; }
  /** Where the eyes land: an opponent in the way, else a point across the court. */
  look(m: Man, yaw = m.b.yaw, pitch = m.pitch): [number, number, number] {
    const [dx, dy, dz] = ahead(yaw, pitch), b = m.b, ox = b.x, oy = b.y + EYE * (b.h / TALL), oz = b.z; let far = 26;
    if (dy < -0.01) far = Math.min(far, (oy - BALL) / -dy); if (dz * (m.team ? -1 : 1) > 0.01) far = Math.min(far, Math.abs((m.team ? -D / 2 : D / 2) - oz) / Math.abs(dz)); if (Math.abs(dx) > 0.01) far = Math.min(far, (dx > 0 ? W / 2 - ox : W / 2 + ox) / Math.abs(dx));
    for (const o of this.men) if (o.team !== m.team && o.where === 'in') { const rx = o.b.x - ox, rz = o.b.z - oz, al = (rx * dx + rz * dz) / (dx * dx + dz * dz), px = rx - dx * al, pz = rz - dz * al, y = oy + dy * al; if (al > 0.5 && al < far && len(px, pz) < 0.38 && y > o.b.y - 0.1 && y < o.b.y + o.b.h + 0.15) far = al; }
    return [ox + dx * far, oy + dy * far, oz + dz * far];
  }
  /** The flight that takes a ball from a to b at this speed, allowing for gravity and drag. */
  static arc(a: readonly number[], b: readonly number[], v: number): [number, number, number, number] {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], d = len(dx, dz) || 1e-3, mean = v * (1 - 0.006 * d), rise = (w: number, t: number) => Math.min(dy / t + 4.9 * t, w * 0.5); let t = Math.sqrt(d * d + dy * dy) / mean, up = 0; for (let i = 0; i < 3; i++) { up = rise(mean, t); t = d / Math.sqrt(Math.max(1, mean * mean - up * up)); } up = clamp(up, -v * 0.98, v * 0.5); const h = Math.sqrt(Math.max(0.01, v * v - up * up)); return [(dx / d) * h, up, (dz / d) * h, t]; // too far for a soft throw: it falls short instead of being lobbed
  }
  /** the opponent nearest to where they are looking */
  target(m: Man, cone = 0.22): Man | null { let best: Man | null = null, s = cone; for (const o of this.men) if (o.team !== m.team && o.where === 'in') { const dx = o.b.x - m.b.x, dz = o.b.z - m.b.z, a = Math.abs(angleBetween(m.b.yaw, headingOf(dx, dz))); if (a < s) { s = a; best = o; } } return best; }
  private release(m: Man, h: number) {
    const q = this.balls[m.ball], v = Bout.speed(m, h), sp = Bout.spread(m, h), from = this.hand(m), perfect = Bout.perfect(m, h); let to: readonly number[] = m.aimAt ?? this.look(m); const help = m.bot ? 0 : m.e.assist ?? 0;
    if (help > 0) { // bend the throw toward where the nearest target will be
      const o = this.target(m, 0.07 + 0.1 * help); if (o) { const t = Bout.arc(from, [o.b.x, 1.1, o.b.z], v)[3], k = 0.35 + 0.5 * help, lx = o.b.x + o.b.vx * t * 0.8, lz = o.b.z + o.b.vz * t * 0.8, far = len(lx - from[0], lz - from[2]) / Math.max(0.5, len(to[0] - from[0], to[2] - from[2])), ax = from[0] + (to[0] - from[0]) * far, az = from[2] + (to[2] - from[2]) * far, ay = from[1] + (to[1] - from[1]) * far; to = [lerp(ax, lx, k), lerp(ay, clamp(ay, 0.4, Math.max(0.6, o.b.h * 0.8)), k), lerp(az, lz, k)]; }
    }
    let [vx, vy, vz] = Bout.arc(from, to, v); const a = headingOf(vx, vz) + this.bell() * sp, g = len(vx, vz); vx = sin(a) * g; vz = cos(a) * g; vy += this.bell() * sp * 0.75 * v;
    this.launch(m, q, from, [vx, vy, vz], perfect); this.threw(q, m);
  }
  launch(m: Man, q: Ball, p: readonly number[], v: readonly number[], perfect: boolean) {
    q.st = 'live'; q.by = m.id; q.off = -1; q.n++; q.x = p[0]; q.y = p[1]; q.z = p[2]; q.vx = v[0]; q.vy = v[1]; q.vz = v[2]; q.t = 0; q.cold = false; q.perfect = perfect; q.run = Bout.runup(m) > 0.55; if (perfect) m.s.perfect++; q.from = [m.b.x, m.b.z]; m.ball = -1; m.held = 0; m.charge = -1; m.thrown = 0; m.follow = 0; m.s.throws++; const sp = Math.hypot(v[0], v[1], v[2]); m.s.best = Math.max(m.s.best, sp); this.volley[m.team] = this.tick; this.say('throw', m.id, -1, q.id, q.x, q.y, q.z, sp, +perfect);
  }
  private drop(m: Man, vx: number, vy: number, vz: number) { const q = this.balls[m.ball]; if (!q) return; m.ball = -1; m.held = 0; m.charge = -1; q.st = 'loose'; q.vx = vx; q.vy = vy; q.vz = vz; q.by = -1; q.t = 0; m.picked = -0.35; this.say('drop', m.id, -1, q.id, q.x, q.y, q.z); }
  private carry(m: Man) { if (m.ball < 0) return; const q = this.balls[m.ball], h = this.hand(m); q.st = 'held'; q.x = h[0]; q.y = h[1] - (m.charge >= 0 ? 0 : 0.5); q.z = h[2]; q.vx = m.b.vx; q.vy = 0; q.vz = m.b.vz; q.by = m.id; if (this.boss && q.cold && Math.abs(m.b.z) >= ATTACK) { q.cold = false; this.say('clear', m.id); } }

  // ------------------------------------------------------------------ balls
  private fly(q: Ball, dt: number) {
    if (q.st === 'held') return; q.t += dt; const sp = Math.hypot(q.vx, q.vy, q.vz), n = sp > 12 ? 2 : 1, h = dt / n;
    for (let k = 0; k < n; k++) {
      const x = q.x, y = q.y, z = q.z; if (q.y > BALL + 0.002 || Math.abs(q.vy) > 0.05) { q.vy -= 9.8 * h; const dr = 1 - 0.012 * sp * h; q.vx *= dr; q.vy *= dr; q.vz *= dr; } else { const v = len(q.vx, q.vz), to = Math.max(0, v - (0.55 + v * 0.35) * h); if (v > 0) { q.vx *= to / v; q.vz *= to / v; } }
      q.x += q.vx * h; q.y += q.vy * h; q.z += q.vz * h; if (q.st === 'live' || q.st === 'pop') { if (this.meet(q, x, y, z)) return; }
      let hard = 0; if (q.y < BALL) { q.y = BALL; const v = -q.vy; if (v > 0) { q.vy = v > 0.7 ? v * 0.66 : 0; q.vx *= 0.9; q.vz *= 0.9; if (v > 0.9) hard = v; } this.dead(q); }
      const ex = W / 2 - BALL, ez = D / 2 - BALL; if (Math.abs(q.x) > ex) { const s = Math.sign(q.x), over = q.y > 1; hard = Math.max(hard, Math.abs(q.vx)); q.x = s * ex; q.vx = -s * Math.abs(q.vx) * (over ? 0.28 : 0.5); this.dead(q); } if (Math.abs(q.z) > ez) { const s = Math.sign(q.z); hard = Math.max(hard, Math.abs(q.vz)); q.z = s * ez; q.vz = -s * Math.abs(q.vz) * 0.55; this.dead(q); }
      if (hard > 0.9) this.say('bounce', -1, -1, q.id, q.x, q.y, q.z, hard);
    }
    q.spin += sp * dt * 6; if (q.st === 'loose' && Math.abs(q.z) < 0.35 && len(q.vx, q.vz) < 0.2 && this.live) { q.still += dt; if (q.still > 4 && this.t > 8) { q.vz = (q.id + this.tick) % 2 ? 1.6 : -1.6; q.still = 0; } } else q.still = 0; // nobody wants one sitting on the line
  }
  private dead(q: Ball) { if (q.st === 'live') { if (q.off < 0 && q.t < 3) { for (const m of this.men) if (m.seen.has(q.n * 16 + q.id)) { m.seen.delete(q.n * 16 + q.id); if (m.where === 'in' && m.local) { m.s.dodges++; m.cool *= [1, 0.5, 0][lv(m, 'ghost')]; if (!this.boss) this.claim({ k: 'near', who: m.id, ball: q.id, n: q.n }); this.say('near', m.id, q.by, q.id, q.x, q.y, q.z, 0); } } } q.st = 'loose'; } else if (q.st === 'pop') q.st = 'loose'; }
  /** Does this ball, moving from (x,y,z) to where it is now, meet anybody whose fate is decided on this phone? */
  private meet(q: Ball, x: number, y: number, z: number): boolean {
    const th = this.men[q.by]; if (!th || !this.live) return false; const sx = q.x - x, sy = q.y - y, sz = q.z - z, ss = sx * sx + sz * sz, v = Math.hypot(q.vx, q.vy, q.vz);
    for (const m of this.men) {
      if (!m.local || m.where !== 'in' || m.safe > 0) continue; if (q.st === 'live' ? m.team === th.team : m.team === th.team || (m.id === q.off && q.t < 0.12)) continue;
      const b = m.b, rx = b.x - x, rz = b.z - z, u = ss > 1e-9 ? sat((rx * sx + rz * sz) / ss) : 0, px = x + sx * u, py = y + sy * u, pz = z + sz * u, d = len(b.x - px, b.z - pz), fx = sin(b.yaw), fz = cos(b.yaw), face = d > 0.05 ? ((px - b.x) * fx + (pz - b.z) * fz) / d : 1, top = b.y + b.h;
      // hands first: they reach further than the body
      if (m.grab < m.tn.window * clamp(1.3 - v * 0.024, 0.66, 1.12) && m.ball < 0 && d < m.tn.catchR && face > 0.12 && py > b.y + 0.12 && py < top + 0.5) { this.decide({ k: 'catch', who: m.id, ball: q.id, n: q.n }); return true; }
      if (q.st === 'pop') continue; if (d < 0.95 || (d < 2.8 && m.cool > m.tn.dashCool - 0.7)) m.seen.add(q.n * 16 + q.id);
      const wall = lv(m, 'wall'); if (m.block > 0.45 && m.ball >= 0 && d < 0.5 + wall * 0.05 && face > 0.3 - wall * 0.15 && py > b.y + 0.55 && py < top + 0.25) { this.decide({ k: 'block', who: m.id, ball: q.id, n: q.n }); return true; }
      if (d < 0.2 + BALL && py > b.y - BALL && py < top + BALL * 0.4) { this.decide({ k: 'hit', who: m.id, ball: q.id, n: q.n }); return true; }
    }
    return false;
  }
  private decide(c: Claim) { if (!this.boss) { this.claim(c); } this.settle(c); }
  /** What happens after a hit, a catch or a block. On a guest phone it is only a preview: the host's word follows. */
  settle(c: Claim) {
    const q = this.balls[c.ball], m = this.men[c.who]; if (c.k === 'near') { if (m && !m.local) m.s.dodges++; return; } if (!q || !m || q.n !== c.n || (q.st !== 'live' && q.st !== 'pop' && q.t > 1.7) || m.where !== 'in') return; const th = this.men[q.by]; if (!th) return; const fx = sin(m.b.yaw), fz = cos(m.b.yaw); if (this.boss && !m.local) { q.x = m.b.x + fx * 0.3; q.y = m.b.y + m.b.h * 0.65; q.z = m.b.z + fz * 0.3; } const v = Math.hypot(q.vx, q.vy, q.vz);
    if (c.k === 'catch') {
      const pop = q.off; m.seen.delete(q.n * 16 + q.id); q.st = 'held'; q.off = -1; q.n++; q.cold = false; m.ball = q.id; m.held = 0; m.grab = NEVER; m.tired = 0; m.caught = 0; m.lock = m.pt; m.s.catches++; this.say('catch', m.id, th.id, q.id, q.x, q.y, q.z, v, +(pop >= 0)); if (!this.boss) return;
      if (th.where === 'in') this.out(th, m, q, true); const back = pop >= 0 && this.men[pop].where !== 'in' ? this.men[pop] : this.queue(m.team)[0], many = lv(m, 'rally') > 0 && this.queue(m.team).length >= (lv(m, 'rally') > 1 ? 3 : 5); if (back && back.where !== 'back') { m.s.saves++; this.recall(back, m); } const two = many ? this.queue(m.team)[0] : null; if (two) { m.s.saves++; this.recall(two, m); }
    } else if (c.k === 'block') { q.st = 'loose'; q.n++; const k = 0.32; q.vx = fx * v * k + this.bell() * 2.5; q.vz = fz * v * k + this.bell() * 1.5; q.vy = 1.5 + this.rnd() * 2.5; q.t = 0; m.s.blocks++; this.say('block', m.id, th.id, q.id, q.x, q.y, q.z, v); if (this.boss && v > 20 && !lv(m, 'wall') && this.rnd() < (v - 20) * 0.07) this.drop(m, fx * 1.5 + this.bell() * 2, 1.5, fz * 1.5); }
    else { q.st = 'pop'; q.off = m.id; q.t = 0; const nx = q.x - m.b.x, nz = q.z - m.b.z, d = len(nx, nz) || 1, dot = (q.vx * nx + q.vz * nz) / d; q.vx = (q.vx - (1.5 * dot * nx) / d) * 0.42 + this.bell(); q.vz = (q.vz - (1.5 * dot * nz) / d) * 0.42 + this.bell(); q.vy = Math.max(1.2, 1.8 + this.rnd() * 3.2 + q.vy * 0.2); if (!this.boss) return; this.out(m, th, q, false); }
  }
  private scored(by: Man, q: Ball) { by.s.hits++; if (q.run) by.s.runs++; const h = lv(by, 'hothand'); if (h) by.hot = h > 1 ? 12 : 8; }
  private out(m: Man, by: Man, q: Ball, caught: boolean) {
    if (m.where !== 'in') return; const v = Math.hypot(q.vx, q.vz) || 1; if (this.drill) { if (!caught) { this.scored(by, q); m.hurt = 0; m.hx = q.vx / v; m.hz = q.vz / v; } this.say('hit', m.id, by.id, q.id, m.b.x, m.b.y + 1.1, m.b.z, v, +caught); return; } if (m.ball >= 0) this.drop(m, m.b.vx * 0.4 + this.bell(), 1, m.b.vz * 0.4 + this.bell()); m.where = 'going'; m.wait = caught ? 0.7 : 0.55; m.stuck = 0; m.order = ++this.outs + this.set * 1000; m.hurt = caught ? NEVER : 0; m.hx = q.vx / v; m.hz = q.vz / v; m.charge = -1; m.block = 0; m.duck = false; m.grab = NEVER; m.s.outs++; if (!caught) this.scored(by, q); this.last = by.team; this.alarm = this.tick;
    this.say('hit', m.id, by.id, q.id, m.b.x, m.b.y + 1.1, m.b.z, v, +caught);
  }
  /** Somebody caught one: back in you come. */
  private recall(m: Man, by: Man) { m.where = 'back'; m.wait = m.b.x > W / 2 ? 0.15 : 0; m.stuck = 0; this.say('back', m.id, by.id); }

  /** Picking up: run over a slow ball with empty hands. */
  private gather(m: Man) {
    if (m.ball >= 0 || m.picked < 0 || m.thrown < 0.35 || !this.live || m.b.s === S.Air || m.hurt < 0.4) return; let best: Ball | null = null, bd = m.tn.pick;
    for (const q of this.balls) if (q.st === 'loose' && q.y < 1.5 && Math.hypot(q.vx, q.vy, q.vz) < 7.5) { if ((m.team ? q.z < -0.12 : q.z > 0.12) && !(q.cold && Math.abs(q.z) < 0.2)) continue; const d = len(q.x - m.b.x, q.z - m.b.z); if (d < bd) { bd = d; best = q; } }
    if (best) this.give(m, best);
  }
  give(m: Man, q: Ball) { m.ball = q.id; q.st = 'held'; q.by = m.id; q.n++; q.off = -1; m.held = 0; m.picked = 0; m.grab = NEVER; m.lock = false; if (Math.abs(q.z) > 0.5) q.cold = false; this.say('pick', m.id, -1, q.id, q.x, q.y, q.z); }

  // ------------------------------------------------------------------ off the court and back
  private walk(m: Man, dt: number) {
    const b = m.b; this.age(m, dt); m.stuck += dt; b.free = 0; if (b.s === S.Dash) b.s = S.Run; m.wait -= dt; const inp = { x: 0, z: 0, jump: false, slide: false, grab: false, dash: false };
    if (m.where === 'going' && m.wait > 0) { const k = Math.max(0, 1 - 6 * dt); b.vx *= k; b.vz *= k; if (b.y > 0) { b.vy -= 10.4 * dt; b.y = Math.max(0, b.y + b.vy * dt); } if (b.s !== S.Air || b.y <= 0) { b.s = S.Run; b.on = 1; b.vy = 0; b.y = 0; } b.free = 1; b.h = toward(b.h, TALL, dt * 5); b.x += b.vx * dt; b.z += b.vz * dt; this.keep(m); return; }
    if (b.y <= 0.001 && b.s === S.Air) { b.s = S.Run; b.y = 0; b.vy = 0; b.on = 1; }
    const sideZ = m.team ? 1 : -1, over = b.x > W / 2 + 0.1; let gx: number, gz: number, sp = 1;
    if (m.where === 'back') { gz = sideZ * clamp(Math.abs(b.z), 1.4, 8); gx = W / 2 - 1.5; if (m.wait > 0) return; if (b.x < W / 2 - 0.55 && b.s === S.Run) { m.where = 'in'; b.free = 1; b.s = S.Run; b.t = 0; b.h = TALL; m.safe = 0.6; m.cool = 0; m.held = 0; m.pt = m.pc = m.pd = m.pj = false; this.keep(m); this.say('in', m.id, -1, -1, b.x, 0, b.z); return; } if (m.stuck > 3.5) { b.x = W / 2 - 0.6; b.z = gz; b.y = 0; b.s = S.Run; b.on = 1; b.vx = b.vy = b.vz = 0; return; } }
    else { const n = Math.max(0, this.queue(m.team).indexOf(m)); [gx, gz] = benchSpot(m.team, n); if (!over) { gz = sideZ * clamp(Math.abs(b.z), 1.3, 8.6); gx = W / 2 + 1; } if (m.stuck > 6 && !over) { b.x = gx = benchSpot(m.team, n)[0]; b.z = benchSpot(m.team, n)[1]; b.y = 0; b.s = S.Run; b.on = 1; b.vx = b.vy = b.vz = 0; } }
    const dx = gx - b.x, dz = gz - b.z, d = len(dx, dz); if (over && m.where !== 'back') { sp = d > 1.2 ? 0.62 : d > 0.12 ? 0.42 : 0; m.where = 'bench'; } else if (m.where === 'going' && m.stuck < 1.4) sp = 0.62;
    if (sp > 0 && d > 0.02) { inp.x = (dx / d) * sp; inp.z = (dz / d) * sp; } const near = over ? b.x - (W / 2 + 0.14) : W / 2 - b.x; if (near < 1.35 && near > 0 && (m.where === 'back' || !over)) { inp.jump = this.tick % 8 < 4; if (len(b.vx, b.vz) > 0) { inp.x = m.where === 'back' ? -1 : 1; inp.z = 0; } }
    this.mover.step(b, inp, dt); if (sp === 0) b.yaw += clamp(angleBetween(b.yaw, -PI / 2), -5 * dt, 5 * dt);
  }
}
/** When and how close a ball in the air will pass someone: [seconds, metres off, height, which side]. */
export function passes(q: Ball, m: Man, going = 0.5): [number, number, number, number] {
  const b = m.b, vx = q.vx - b.vx * going, vz = q.vz - b.vz * going, v2 = vx * vx + vz * vz; if (v2 < 1) return [9, 9, 0, 0]; const rx = b.x - q.x, rz = b.z - q.z, t = (rx * vx + rz * vz) / v2; if (t < 0) return [9, 9, 0, 0]; const px = q.x + vx * t - b.x, pz = q.z + vz * t - b.z; return [t, len(px, pz), q.y + q.vy * t - 4.9 * t * t - b.y, Math.sign(px * vz - pz * vx) || 1];
}
