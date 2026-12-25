// The rules: races, dogfights and everything between, 60 steps a second, with no graphics and no browser. Every phone runs one of these. Each phone decides for its own plane (where it is, whether it was hit); the host decides for the computer pilots, the clock and the result.
import type { Course, Spot } from './course';
import { Flyer, SIZE, rest, type Cmd, type Entry } from './flyer';
import { Dice, PI, clamp, near, sat, wrap } from './num';
export const TICK = 1 / 60, GRID = 4.2, RING = 21, PICK = 19, /** a roll started when a rocket is this close, or closer, throws it off */ DODGE = 230, ARENA = 2100, CEIL = 950;
export type Mode = 'race' | 'armed' | 'knock' | 'dog' | 'team' | 'duel' | 'gates' | 'low' | 'strike' | 'chase';
export interface Rules { mode: Mode; laps: number; /** kills to win, or things to destroy */ goal: number; /** seconds: a limit, or what you start with */ clock: number; seed: number; assist?: number }
export type EvKind = 'count' | 'go' | 'lap' | 'pop' | 'thread' | 'ring' | 'miss' | 'launch' | 'locked' | 'hit' | 'boom' | 'down' | 'back' | 'flare' | 'pick' | 'out' | 'finish' | 'done' | 'scrape' | 'roll' | 'flip' | 'warn' | 'kill' | 'dodge' | 'mach' | 'near' | 'final' | 'empty';
export interface Ev { k: EvKind; who: number; by: number; x: number; y: number; z: number; v: number; a: number }
export interface Shot { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; by: number; dmg: number; real: boolean }
export interface Missile { id: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; by: number; /** a plane, or 100 + a ground target; -1 has lost it */ to: number; turn: number }
export interface Target { id: number; x: number; y: number; z: number; hp: number; max: number; gun: boolean; t: number }
export type Loot = 'missile' | 'charge' | 'repair';
export interface Pickup extends Spot { kind: Loot; gone: number }
export const FREE = (m: Mode) => m === 'dog' || m === 'team' || m === 'duel' || m === 'strike', ARMED = (m: Mode) => FREE(m) || LAPS(m) || m === 'chase', LAPS = (m: Mode) => m === 'race' || m === 'armed' || m === 'knock';
const KNOCK = 21, FIRST = 34;
/** guns bite harder in a dogfight than in a race, where getting shot is only part of the trouble */
/** a race starts with guns off, so nobody is shot on the grid */
export const SAFE = 6;
const BITE: Partial<Record<Mode, number>> = { dog: 1.7, team: 1.9, duel: 1.5, race: 0.2, knock: 0.2, armed: 0.32, chase: 0.9 };

const gone = (m: Missile) => m.t <= 0;
export class Sim {
  men: Flyer[] = []; shots: Shot[] = []; missiles: Missile[] = []; targets: Target[] = []; picks: Pickup[] = []; rings: Spot[] = []; popped = new Map<number, number>(); tick = 0; phase: 'grid' | 'fly' | 'done' = 'grid'; t = 0; clock = 0; /** seconds since "go" */ time = 0; next = 0; seen = 0; winner = -1; won = false; score: [number, number] = [0, 0]; free: boolean; arms: boolean; /** a race of laps: rockets come from boxes, one at a time */ lapped: boolean; boss = true; phone = 0; dice: Dice; /** where bullets stray. Seeded, so a test comes out the same twice */ private spread: Dice; private seq = 0; private said = 0; private endAt = 0;
  tell: (e: Ev) => void = () => {}; /** harm done to a plane some other phone looks after */ claim: (c: { who: number; by: number; dmg: number; m: number }) => void = () => {};
  constructor(public C: Course, entries: Entry[], public rules: Rules) {
    this.free = FREE(rules.mode); this.lapped = LAPS(rules.mode); this.arms = ARMED(rules.mode); this.dice = new Dice(rules.seed); this.spread = new Dice(rules.seed + 57); this.men = entries.map((e, i) => new Flyer(i, e)); this.clock = rules.clock;
    if (LAPS(rules.mode)) this.boxes(rules.mode === 'armed' ? 1150 : 1500); if (rules.mode === 'gates') this.rings = C.trail(rules.goal, rules.seed, 0.42, 62); if (rules.mode === 'strike') this.sites(rules.goal);
    for (const f of this.men) { f.ammo = rules.mode === 'armed' ? 1 : this.arms && !LAPS(rules.mode) ? f.kit.load : 0; f.flares = this.arms && rules.mode !== 'race' && rules.mode !== 'knock' ? 2 : 0; if (rules.mode === 'chase' && f.bot) { f.hp = f.kit.hp *= 1.8 + f.e.wits * 1.8; f.flares = 3; } } this.line(0); if (rules.mode === 'knock') this.clock = FIRST;
  }
  /** rows of three supply boxes across the course, every so many metres. Fly through one to take what is in it; most hold a rocket. */
  private boxes(every: number) { const C = this.C, R = new Dice(this.rules.seed + 31), n = Math.max(5, Math.round(C.len / every)); for (let i = 0; i < n; i++) { const row = R.mix<Loot>(['missile', 'missile', R.next() < 0.6 ? 'charge' : 'repair']), step = (C.len / n) * 0.8 / 40; let best: Spot[] | null = null, least = 1e9;
      /* where its stretch of the course is straightest, with nothing to run into on the way there or just after */
      for (let k = 0; k < 40; k++) { const s = ((i + 0.2) / n) * C.len + k * step, a = C.at(s), gap = Math.min(48, a.w * 0.44), u = C.at(s - 180), v = C.at(s + 170), w = C.at(s + 400), bend = Math.acos(clamp(u.tx * v.tx + u.tz * v.tz, -1, 1)) + Math.acos(clamp(v.tx * w.tx + v.tz * w.tz, -1, 1)); if (bend >= least) continue;
        const l = [-gap, 0, gap].map(q => { const p = C.at(s, q); return { ...p, y: Math.max(C.top(p.x, p.z), a.y) + 30 }; }); if (l.some((p, j) => { if (p.y > Math.max(0, a.y) + 62) return true; for (let d = -180; d <= 330; d += 15) { const q = C.at(s + d, (j - 1) * gap); if (C.hit(q.x, p.y, q.z, d ? 14 : 19) || C.top(q.x, q.z) > p.y - (d ? 6 : 20)) return true; } return false; })) continue; best = l; least = bend; }
      best?.forEach((p, j) => this.picks.push({ ...p, kind: row[j], gone: 0 })); } }
  own(phone: number, boss: boolean) { this.phone = phone; this.boss = boss; for (const f of this.men) f.local = f.e.phone === phone || (boss && f.e.phone === undefined); }
  say(k: EvKind, f: { x: number; y: number; z: number; id?: number } | null, by = -1, v = 0, a = 0) { this.tell({ k, who: f?.id ?? -1, by, x: f?.x ?? 0, y: f?.y ?? 0, z: f?.z ?? 0, v, a }); }
  get laps() { return LAPS(this.rules.mode) || this.rules.mode === 'chase' ? this.rules.laps : 1; }
  // ---------------------------------------------------------------- lining up
  /** where everyone is t seconds after the lights come on: already flying, in formation */
  private line(t: number) {
    const C = this.C, n = this.men.length, V = 165, left = GRID - t; this.men.forEach((f, i) => {
      if (this.free) { const [cx, cz, cy] = this.C.pl.ring, solo = n === 1, a = this.rules.mode === 'team' ? (f.e.team ? 0 : PI) + (this.men.filter(m => m.e.team === f.e.team).indexOf(f) - 1.5) * 0.09 : (i / n) * PI * 2 + 0.4, r = (solo ? 1500 : 1150) + left * V; f.x = cx + Math.sin(a) * r; f.z = cz + Math.cos(a) * r; f.y = cy + 60 + (i % 3) * 25; f.aim(wrap(a + PI), 0, V); return; }
      const chase = this.rules.mode === 'chase', back = chase ? (f.bot ? -620 : 60) : 60 + Math.floor(i / 2) * 46 + (i % 2) * 20, s = -back - left * V, p = C.at(s, (i % 2 ? 0.26 : -0.26) * (n > 1 && !chase ? C.at(s).w : 0)); f.x = p.x; f.z = p.z; f.y = Math.max(p.y, C.top(p.x, p.z)) + 42 + (i % 2) * 5; f.aim(Math.atan2(p.tx, p.tz), 0, V); f.far = -back - left * V; const w = C.locate(f.x, f.z, -1); f.i = w.i; f.s = w.s; f.lat = w.lat; }); this.rank();
  }
  private sites(n: number) { const [cx, cz] = this.C.pl.ring, R = new Dice(this.rules.seed); for (let i = 0; i < n; i++) for (let k = 0; k < 60; k++) { const a = R.in(0, PI * 2), r = R.in(300, 1650), x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r, y = this.C.ground(x, z); if (y < 2 || this.C.slope(x, z)[1] < 0.8 || this.C.hit(x, y + 8, z, 16) || this.targets.some(t => Math.hypot(t.x - x, t.z - z) < 330)) { if (k < 59) continue; } this.targets.push({ id: 100 + i, x, y: Math.max(0, y) + 6, z, hp: 46, max: 46, gun: i % 3 === 1, t: R.in(2, 6) }); break; } }
  // ---------------------------------------------------------------- a step
  step(cmd: (f: Flyer) => Cmd) {
    this.tick++; this.t += TICK; const M = this.men;
    if (this.phase === 'grid') { const left = GRID - this.t, n = Math.ceil(left); if (n <= 3 && n !== this.said && n > 0) { this.said = n; this.say('count', null, -1, n); } if (left > 0) { this.line(this.t); return; } this.phase = 'fly'; this.t = 0; this.say('go', null); }
    if (this.phase === 'fly') { this.time += TICK; if (['dog', 'team', 'duel', 'gates', 'strike', 'knock'].includes(this.rules.mode)) this.clock -= TICK; }
    for (const f of M) if (f.local) this.fly(f, cmd(f)); else this.drift(f);
    for (let i = 0; i < M.length; i++) for (let j = i + 1; j < M.length; j++) this.brush(M[i], M[j]);
    this.bullets(); this.rockets(); this.sitesFire(); this.collect(); if (this.tick % 3 === 0) this.free ? this.rankKills() : this.rank(); if (this.phase === 'fly' && this.boss) this.judge();
  }
  /** somebody else's plane between two pieces of news about it */
  private drift(f: Flyer) { f.x += f.vx * TICK; f.y += f.vy * TICK; f.z += f.vz * TICK; f.yaw = wrap(f.yaw - f.turning * TICK); if (f.trick) { f.tt += TICK; if (f.tt > (f.trick === 'flip' ? 1.25 : 0.62)) f.trick = ''; else if (f.trick === 'roll') f.roll = -f.dir * PI * 2 * sat(f.tt / 0.62); } f.alt = f.y - this.C.top(f.x, f.z); f.low = sat(1 - (f.alt - 7) / 41); f.hurtT += TICK; f.flareT = Math.max(0, f.flareT - TICK); f.ghost = Math.max(0, f.ghost - TICK); if (f.firing && f.flying) this.gun(f, false); if (!this.free) this.track(f, false); }
  private fly(f: Flyer, c: Cmd) {
    if (f.out) return; if (f.down > 0) { f.down -= TICK; if (f.down <= 0) this.revive(f); return; } const over = this.phase === 'done' || f.done > 0;
    const boost = f.bot ? this.pace(f) : 1; f.draft += ((this.tow(f) ? 1 : 0) - f.draft) * near(3, TICK); const wasLow = f.v;
    if (c.trick && !f.was.t && f.startTrick(c, this.free)) this.say(f.trick === 'flip' ? 'flip' : 'roll', f, -1, 0, f.dir); f.was.t = c.trick;
    f.fly(c, this.C, TICK, { free: this.free, boost, assist: f.bot ? 1 : this.rules.assist ?? 0.7, drain: !over }); if (f.v * 2 * 3.6 >= 1980 && wasLow * 7.2 < 1980) this.say('mach', f);
    const hit = f.touch(this.C, TICK, f.bot ? 95 : 62 + 30 * (this.rules.assist ?? 0.7)); if (hit === 2) { if (f.ghost > 0) { f.y += 30; f.vy = 40; } else { this.fall(f, f.hurtT < 5 ? f.hurtBy : -1, 1); return; } } else if (hit > 0 && f.ghost <= 0) { f.hp -= hit * 26 * TICK * (f.bot ? 0.3 : 1) + (hit > 0.3 ? hit * 5 : 0); if (this.tick % 8 === 0 || hit > 0.3) this.say('scrape', f, -1, hit); f.shake = Math.max(f.shake, 0.2 + hit * 0.6); if (f.hp <= 0) { this.fall(f, f.hurtT < 5 ? f.hurtBy : -1, 1); return; } }
    if (this.free) this.bounds(f); else this.track(f, true); if (!f.flying) return; if (f.hurtT > 5 && f.hp < f.kit.hp) f.hp = Math.min(f.kit.hp, f.hp + (this.free ? 5 : 3) * TICK);
    if (!over && this.phase === 'fly' && !(LAPS(this.rules.mode) && this.time < SAFE)) this.fight(f, c); else f.firing = false;
  }
  /** computer pilots: how good they are, and a gentle pull that keeps a race together */
  private pace(f: Flyer) { if (this.free) return 0.95 + f.e.wits * 0.08; let lead = -1e9; for (const m of this.men) if (!m.bot && !m.out) lead = Math.max(lead, m.far); if (this.rules.mode === 'chase') return (this.men[0].kit.top / f.kit.top) * (0.87 + f.e.wits * 0.06 + clamp((420 - f.far + lead) / 2600, -0.12, 0.32)); const gap = lead < -1e8 ? 0 : lead - f.far; return 0.9 + f.e.wits * 0.115 + clamp(gap / 9000, -0.075, 0.06) * (f.e.ace ? 0.5 : 1); }
  private tow(f: Flyer) { if (this.free) return false; const fx = f.fx(), fz = f.fz(); for (const o of this.men) { if (o === f || !o.flying) continue; const dx = o.x - f.x, dz = o.z - f.z, a = dx * fx + dz * fz; if (a > 18 && a < 190 && Math.abs(-dx * fz + dz * fx) < 9 + a * 0.06 && Math.abs(o.y - f.y) < 16 + a * 0.05) return true; } return false; }
  /** where on the lap, lap counting, and being pushed back onto the course */
  private track(f: Flyer, mine: boolean) {
    const C = this.C, w = C.locate(f.x, f.z, f.i), d = wrap(((w.s - f.s) / C.len) * PI * 2) / (PI * 2) * C.len; f.i = w.i; f.s = w.s; f.lat = w.lat; if (!mine) return; f.far += d; const p = C.pts[w.i], lap = Math.floor(f.far / C.len) + 1;
    if (this.phase !== 'grid' && lap > f.lap && f.far >= 0) { const T = this.time; if (f.lap > 0) { const l = T - f.lapAt; if (!f.best || l < f.best) f.best = l; if (lap <= this.laps) this.say('lap', f, -1, l, lap); } f.lap = lap; f.lapAt = T; if (lap > this.laps && !f.done && this.rules.mode !== 'gates') { f.done = T; this.say('finish', f, -1, T); } }
    const wide = p.w * 1.25 + 40, over = Math.abs(f.lat) - wide, high = f.y - Math.max(0, p.y) - 215, back = f.vx * p.tx + f.vz * p.tz < -20; f.off += ((over > 0 || high > 0 || back ? 1 : 0) - f.off) * near(over > 0 || high > 0 ? 3 : 1, TICK);
    if (over > 0) { const q = Math.min(90, over * 0.8) * Math.sign(f.lat) * TICK * 1.6; f.x += p.tz * q; f.z -= p.tx * q; f.yaw += wrap(Math.atan2(p.tx, p.tz) - f.yaw) * near(1.4, TICK); } if (high > 0) { f.y -= Math.min(60, high) * TICK * 1.3; f.pitch -= (f.pitch + 0.2) * near(2.5, TICK); }
    if (over > 260 || (back && f.off > 0.97 && f.trick === '')) { f.down = 0.01; }
    // soft pylons, and the bonus for going under things
    for (let i = 0; i < C.cones.length; i++) { const c = C.cones[i]; if (Math.abs(c.x - f.x) < 9 && Math.abs(c.z - f.z) < 9 && f.y - c.y < 26 && this.time > (this.popped.get(i) ?? 0)) { this.popped.set(i, this.time + 6); f.v *= 0.92; f.shake = Math.max(f.shake, 0.4); this.say('pop', { id: f.id, ...c }, -1, 0, i); } }
    for (const t of C.threads) { const X = f.x - t.x, Z = f.z - t.z, now = X * t.tx + Z * t.tz, was = (f.x - f.vx * TICK - t.x) * t.tx + (f.z - f.vz * TICK - t.z) * t.tz; if (now * was <= 0 && Math.abs(-X * t.tz + Z * t.tx) < t.hw && f.y < t.top) { f.juice = Math.min(f.kit.tank, f.juice + f.kit.tank * 0.22); this.say('thread', f); } }
    if (this.rules.mode === 'gates' && this.phase === 'fly' && !f.bot) { const r = this.rings[f.rings]; if (r) { const D = (f.x - r.x) * r.tx + (f.z - r.z) * r.tz; if (D > 0 && D < 400) { const ok = Math.hypot(-(f.x - r.x) * r.tz + (f.z - r.z) * r.tx, f.y - r.y) < RING; f.rings++; if (ok) { f.kills++; this.clock += 2; f.surge = 1.1; f.juice = Math.min(f.kit.tank, f.juice + 9); } this.say(ok ? 'ring' : 'miss', { id: f.id, x: r.x, y: r.y, z: r.z }); } } }
    if (this.rules.mode === 'low' && this.phase === 'fly' && !f.bot) { this.seen = clamp(this.seen + (f.alt > 48 ? 0.16 + (f.alt - 48) * 0.008 : -0.11) * TICK, 0, 1); }
  }
  private bounds(f: Flyer) { const [cx, cz, cy] = this.C.pl.ring, dx = f.x - cx, dz = f.z - cz, r = Math.hypot(dx, dz), over = r - ARENA, high = f.y - cy - CEIL; f.off += ((over > 0 || high > 0 ? 1 : 0) - f.off) * near(3, TICK); if (over > 0 && f.trick !== 'flip') { const q = wrap(Math.atan2(-dx, -dz) - f.yaw); f.yaw += clamp(q, -1, 1) * Math.min(2.2, 0.6 + over / 250) * TICK; } if (high > 0) { f.pitch -= (f.pitch + 0.3) * near(2.5, TICK); f.y -= Math.min(60, high) * TICK; } }
  revive(f: Flyer) {
    f.down = 0; f.hp = f.kit.hp; f.ghost = 2.6; f.trick = ''; f.turning = f.lift = f.roll = 0; f.off = 0; f.heat = 0; f.jam = false; f.missT = 0; f.hurtBy = -1; f.hurtT = 9; if (this.free) { const [cx, cz, cy] = this.C.pl.ring, a = (f.id * 2.4 + f.deaths * 1.7) % (PI * 2), x = cx + Math.sin(a) * 1500, z = cz + Math.cos(a) * 1500; f.x = x; f.z = z; f.y = Math.max(cy + 80, this.C.top(x, z) + 160); f.aim(wrap(a + PI), 0, f.kit.top * 0.9); if (f.ammo < 1) f.ammo = 1; }
    else { const p0 = this.C.at(f.far), p = this.C.at(f.far, clamp(this.C.pts[this.C.locate(p0.x, p0.z, -1).i].line, -p0.w * 0.5, p0.w * 0.5)); let y = Math.max(p.y, this.C.top(p.x, p.z)) + 45; const w = this.C.locate(p.x, p.z, -1); if (this.C.tunnel(w.i)) y = p.y + 30; f.x = p.x; f.z = p.z; f.y = y; f.i = w.i; f.s = w.s; f.lat = w.lat; f.aim(Math.atan2(p.tx, p.tz), 0, f.kit.top * 0.92); } this.say('back', f);
  }
  /** shot down, or into the ground */
  fall(f: Flyer, by: number, crash = 0) { if (!f.flying) return; f.down = this.free ? 2.6 : 2; f.deaths++; f.hp = 0; f.firing = false; f.shake = 1; this.say('down', f, by, 0, crash); this.credit(f.id, by); if (this.rules.mode === 'chase' && f.bot) f.out = true; }
  /** Counting kills. Each phone does it when it hears; the host's count is the one that matters. */
  credit(who: number, by: number) { const b = this.men[by], w = this.men[who]; if (b && b !== w && !(this.rules.mode === 'team' && b.e.team === w.e.team)) { b.kills++; this.score[b.e.team ? 1 : 0]++; } else if (this.free && !b && w) { if (this.rules.mode === 'team') this.score[w.e.team ? 0 : 1]++; else w.kills = Math.max(0, w.kills - 1); } }
  private brush(a: Flyer, b: Flyer) { if (!a.flying || !b.flying || a.ghost > 0 || b.ghost > 0 || this.phase === 'grid') return; const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d2 = dx * dx + dy * dy + dz * dz, R = 13; if (d2 > R * R || d2 < 0.01) return; const d = Math.sqrt(d2), q = (R - d) / 2 / d; for (const [f, s] of [[a, -1], [b, 1]] as const) if (f.local) { f.x += dx * q * s * 2 * (a.local && b.local ? 0.5 : 1); f.y += dy * q * s; f.z += dz * q * s; f.vx += dx * s * 0.8; f.vz += dz * s * 0.8; f.shake = Math.max(f.shake, 0.35); } if (this.tick % 10 === 0) this.say('scrape', a.local ? a : b, -1, 0.1); }
  // ---------------------------------------------------------------- fighting
  foes(f: Flyer) { return this.men.filter(o => o !== f && o.flying && o.ghost <= 0 && !(this.rules.mode === 'team' && o.e.team === f.e.team)); }
  /** things you can aim at: planes, and ground targets */
  private marks(f: Flyer): { id: number; x: number; y: number; z: number; vx: number; vy: number; vz: number }[] { const l: any[] = this.foes(f); for (const t of this.targets) if (t.hp > 0) l.push({ id: t.id, x: t.x, y: t.y, z: t.z, vx: 0, vy: 0, vz: 0 }); return l; }
  mark(id: number): { x: number; y: number; z: number; vx: number; vy: number; vz: number } | null { if (id < 0) return null; if (id >= 100) { const t = this.targets[id - 100]; return t && t.hp > 0 ? { x: t.x, y: t.y, z: t.z, vx: 0, vy: 0, vz: 0 } : null; } const f = this.men[id]; return f?.flying ? f : null; }
  clear(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) { for (let i = 1; i < 8; i++) { const t = i / 8; if (this.C.ground(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t) > a.y + (b.y - a.y) * t) return false; } return true; }
  private fight(f: Flyer, c: Cmd) {
    f.flareT = Math.max(0, f.flareT - TICK); if (!this.arms) { f.firing = false; return; } const fx = f.fx(), fy = f.fy(), fz = f.fz();
    if ((this.tick + f.id) % 6 === 0) { // who you are after: whoever is nearest the nose, with a liking for the one you already had
      let best = -1, bv = 0; for (const o of this.marks(f)) { const dx = o.x - f.x, dy = o.y - f.y, dz = o.z - f.z, d = Math.hypot(dx, dy, dz) || 1, a = (dx * fx + dy * fy + dz * fz) / d; if (d > 1700 || a < 0.8) continue; const v = (a - 0.8) * 5 + (1 - d / 1700) * 0.55 + (o.id === f.target ? 0.22 : 0); if (v > bv && this.clear(f, o)) { bv = v; best = o.id; } } if (best !== f.target) { f.target = best; f.lock = 0; } }
    const o = this.mark(f.target); if (o && f.ammo > 0) { const dx = o.x - f.x, dy = o.y - f.y, dz = o.z - f.z, d = Math.hypot(dx, dy, dz) || 1, a = (dx * fx + dy * fy + dz * fz) / d, was = f.lock, hard = this.men[f.target]?.e.plane === 'manta' ? 1.35 : 1; f.lock = clamp(f.lock + (a > 0.955 && d < 1450 ? TICK / (f.kit.lock * hard) : -TICK * 1.6), 0, 1); if (f.lock >= 1 && was < 1) this.say('locked', f, f.target); } else f.lock = 0;
    f.heat = Math.max(0, f.heat - (f.jam ? 0.42 : c.fire ? 0 : 0.5) * TICK); if (f.jam && f.heat <= 0) f.jam = false; f.firing = c.fire && !f.jam; if (f.firing) { f.heat += f.kit.heat * TICK; if (f.heat >= 1) f.jam = true; this.gun(f, true); }
    /* in a race you just tap: it goes after whoever is ahead. Computer pilots still have to line up, which gives you time to see it coming */ const snap = LAPS(this.rules.mode) && !f.bot; if (c.missile && !f.was.m && f.ammo > 0 && snap && !this.mark(f.target)) f.target = this.ahead(f); if (c.missile && !f.was.m && snap && (f.ammo < 1 || !this.mark(f.target))) this.say('empty', f, -1, f.ammo);
    if (c.missile && !f.was.m && f.ammo > 0 && (f.lock >= 1 || snap) && this.mark(f.target)) { f.ammo--; const m = this.launch(f.id * 1000 + (this.seq++ % 1000), f, f.target); this.say('launch', f, f.target, m.id, m.turn); f.lock = 0; } f.was.m = c.missile;
    if (c.flare && !f.was.f && f.flares > 0 && f.flareT <= 0) { f.flares--; f.flareT = 1.3; this.say('flare', f); this.dazzle(f, 700); } f.was.f = c.flare;
    if (this.free || this.rules.mode === 'chase') { f.missT += TICK; if (f.missT > 9) { f.missT = 0; f.ammo = Math.min(f.kit.load, f.ammo + 1); f.flares = Math.min(3, f.flares + 1); } }
  }
  /** the nearest plane roughly in front, or -1 */
  ahead(f: Flyer) { let b = -1, bd = 1700; for (const o of this.men) { if (o === f || !o.flying || o.ghost > 0) continue; const dx = o.x - f.x, dy = o.y - f.y, dz = o.z - f.z, d = Math.hypot(dx, dy, dz); if (d < bd && dx * f.fx() + dy * f.fy() + dz * f.fz() > d * 0.6 && this.clear(f, o)) { bd = d; b = o.id; } } return b; }
  /** missiles near this plane lose it */
  dazzle(f: Flyer, r: number) { let n = 0; for (const m of this.missiles) if (m.to === f.id && Math.hypot(m.x - f.x, m.y - f.y, m.z - f.z) < r) { m.to = -1; m.t = Math.min(m.t, 1.6); n++; } if (n && f.local) this.say('dodge', f); }
  private gun(f: Flyer, real: boolean) {
    f.gunT -= TICK; if (f.gunT > 0) return; f.gunT += 0.066; if (f.gunT < -0.1) f.gunT = 0; const V = 760 + f.v; let dx = f.fx(), dy = f.fy(), dz = f.fz(); const o = real ? this.mark(f.target) : null;
    if (o) { const d = Math.hypot(o.x - f.x, o.y - f.y, o.z - f.z), t = d / V, ax = o.x + o.vx * t - f.x, ay = o.y + o.vy * t - f.y, az = o.z + o.vz * t - f.z, l = Math.hypot(ax, ay, az), a = (ax * dx + ay * dy + az * dz) / l; if (a > (this.free ? 0.988 : 0.993) && d < 950) { dx = ax / l; dy = ay / l; dz = az / l; } } // guns pull in to a target you are nearly on
    const j = f.bot ? 0.011 + (1 - f.e.wits) * 0.026 : 0.0055, q = () => (this.spread.next() - 0.5) * 2 * j, side = this.tick & 4 ? 1 : -1, r = side * 2.2; this.shots.push({ x: f.x - Math.cos(f.yaw) * r, y: f.y - 0.6, z: f.z + Math.sin(f.yaw) * r, vx: (dx + q()) * V, vy: (dy + q()) * V, vz: (dz + q()) * V, t: 1.05, by: f.id, dmg: f.kit.dmg * (f.bot ? 0.55 + f.e.wits * 0.35 : 1), real }); if (this.shots.length > 260) this.shots.shift();
  }
  private pass(s: Shot, ox: number, oy: number, oz: number, x: number, y: number, z: number, r: number) { const ax = x - ox, ay = y - oy, az = z - oz, bx = s.x - ox, by = s.y - oy, bz = s.z - oz, l = bx * bx + by * by + bz * bz, t = clamp((ax * bx + ay * by + az * bz) / l, 0, 1), dx = ax - bx * t, dy = ay - by * t, dz = az - bz * t; return dx * dx + dy * dy + dz * dz < r * r; }
  /** nothing hits a plane in the middle of a roll */
  private bullets() { let n = 0; const team = this.rules.mode === 'team', reach = this.free ? 9 : 7.5;
    for (const s of this.shots) { const ox = s.x, oy = s.y, oz = s.z; s.x += s.vx * TICK; s.y += s.vy * TICK; s.z += s.vz * TICK; s.t -= TICK; const by = this.men[s.by];
      for (const f of this.men) if (f !== by && f.flying && f.ghost <= 0 && f.trick !== 'roll' && !(team && f.e.team === by.e.team) && this.pass(s, ox, oy, oz, f.x, f.y, f.z, reach)) { s.t = 0; if (s.real) this.harm(f, s.dmg, s.by, 0); break; } if (s.t > 0) for (const t of this.targets) if (t.hp > 0 && this.pass(s, ox, oy, oz, t.x, t.y, t.z, 13)) { s.t = 0; if (s.real) this.wreck(t, s.dmg, s.by); break; }
      if (s.t > 0 && this.C.top(s.x, s.z) > s.y) { s.t = 0; this.say('near', { x: s.x, y: this.C.top(s.x, s.z), z: s.z }, s.by); } if (s.t > 0) this.shots[n++] = s; } this.shots.length = n;
  }
  private wreck(t: Target, dmg: number, by: number) { t.hp -= dmg; this.say('hit', { id: -1, x: t.x, y: t.y, z: t.z }, by, dmg); if (t.hp <= 0) { t.hp = 0; const b = this.men[by]; if (b) b.kills++; this.say('kill', { id: t.id, x: t.x, y: t.y, z: t.z }, by); } }
  /** hurt a plane. If another phone looks after it, tell that phone instead. */
  harm(f: Flyer, dmg: number, by: number, missile: number) { this.say('hit', f, by, dmg, missile ? 1 : 0); if (!f.local) { this.claim({ who: f.id, by, dmg: +dmg.toFixed(1), m: missile }); return; } this.take(f, dmg, by, missile); }
  take(f: Flyer, dmg: number, by: number, missile: number) { if (!f.flying || f.ghost > 0 || this.phase !== 'fly') return; if (!missile) dmg *= BITE[this.rules.mode] ?? 1; f.hp -= dmg; f.hurtBy = by; f.hurtT = 0; f.shake = Math.min(1, f.shake + (missile ? 0.9 : 0.12)); if (missile) f.struck = this.time; if (missile) f.v *= LAPS(this.rules.mode) ? 0.55 : 0.72; if (f.hp <= 0) this.fall(f, by); }
  launch(id: number, f: Flyer, to: number): Missile { const V = Math.max(f.v, 200) + 40, m: Missile = { id, x: f.x, y: f.y - 1.5, z: f.z, vx: f.fx() * V, vy: f.fy() * V - 6, vz: f.fz() * V, t: 6.5, by: f.id, to, turn: f.kit.track }; this.missiles.push(m); const o = this.men[to]; if (o) this.say('warn', o, f.id); return m; }
  private rockets() {
    for (const m of this.missiles) {
      m.t -= TICK; const o = this.mark(m.to); let V = Math.hypot(m.vx, m.vy, m.vz); V += (440 - V) * near(2.4, TICK); let dx = m.vx, dy = m.vy, dz = m.vz, l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
      if (o) { const d = Math.hypot(o.x - m.x, o.y - m.y, o.z - m.z), t = Math.min(1.2, d / V) * 0.85; let ax = o.x + o.vx * t - m.x, ay = o.y + o.vy * t - m.y, az = o.z + o.vz * t - m.z; const q = Math.hypot(ax, ay, az) || 1; ax /= q; ay /= q; az /= q; const dot = clamp(ax * dx + ay * dy + az * dz, -1, 1), ang = Math.acos(dot), k = ang < 1e-3 ? 1 : Math.min(1, ((m.t > 6.1 ? 0.6 : m.turn) * TICK) / ang); dx += (ax - dx) * k; dy += (ay - dy) * k; dz += (az - dz) * k; l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l; if (d < 420 && dot < 0.1) m.to = -1;
        const f = this.men[m.to]; if (f && f.local && d < DODGE && f.trick === 'roll' && f.tt < 0.5) { m.to = -1; m.t = Math.min(m.t, 1.4); this.say('dodge', f); }
        if (d < 13) { if (m.to >= 100) { m.t = -1; this.say('boom', { x: m.x, y: m.y, z: m.z }, m.by, m.id, 1); if (this.men[m.by]?.local) this.wreck(this.targets[m.to - 100], 60, m.by); } else if (f?.local) { m.t = -1; this.say('boom', { x: m.x, y: m.y, z: m.z }, m.by, m.id, 1); this.harm(f, this.free ? 72 : this.rules.mode === 'armed' || this.rules.mode === 'chase' ? 42 : 32, m.by, 1); } } }
      m.vx = dx * V; m.vy = dy * V; m.vz = dz * V; m.x += m.vx * TICK; m.y += m.vy * TICK; m.z += m.vz * TICK; if (m.t > 0 && this.C.top(m.x, m.z) > m.y) { m.t = -1; this.say('boom', { x: m.x, y: m.y, z: m.z }, m.by, m.id); } } if (this.missiles.some(gone)) this.missiles = this.missiles.filter(m => m.t > 0);
  }
  /** ground sites. Fly low and they cannot see you. */
  private sitesFire() { if (this.phase !== 'fly') return; for (const t of this.targets) { if (!t.gun || t.hp <= 0) continue; const f = this.men[0]; if (!f.flying || f.alt < 60 || f.ghost > 0 || Math.hypot(f.x - t.x, f.z - t.z) > 1150 || !this.clear({ x: t.x, y: t.y + 10, z: t.z }, f)) { t.t = Math.max(t.t, 1.6); continue; } t.t -= TICK; if (t.t > 0) continue; t.t = 8; const d = Math.hypot(f.x - t.x, f.y - t.y, f.z - t.z); this.missiles.push({ id: 9000 + (this.seq++ % 1000), x: t.x, y: t.y + 8, z: t.z, vx: ((f.x - t.x) / d) * 180, vy: ((f.y - t.y) / d) * 180 + 60, vz: ((f.z - t.z) / d) * 180, t: 6.4, by: -1, to: 0, turn: 1.15 }); this.say('warn', f, -1); } }
  incoming(f: Flyer) { let d = 1e9; for (const m of this.missiles) if (m.to === f.id) d = Math.min(d, Math.hypot(m.x - f.x, m.y - f.y, m.z - f.z)); return d; }
  private collect() { for (let i = 0; i < this.picks.length; i++) { const p = this.picks[i]; if (p.gone > 0) { p.gone -= TICK; continue; } for (const f of this.men) { const x = f.x - p.x; if (x < -PICK || x > PICK || !f.local || !f.flying || f.done || Math.hypot(x, f.y - p.y, f.z - p.z) >= PICK) continue; this.loot(f, i); this.say('pick', f, -1, i); break; } } }
  loot(f: Flyer, i: number) { const p = this.picks[i]; if (!p) return; p.gone = 3; if (!f.local) return; if (p.kind === 'missile') { f.ammo = Math.min(3, f.ammo + 1); if (this.rules.mode === 'armed') f.flares = Math.max(1, f.flares); } else if (p.kind === 'charge') f.juice = f.kit.tank; else f.hp = Math.min(f.kit.hp, f.hp + f.kit.hp * 0.5); }
  // ---------------------------------------------------------------- who is winning
  order() { return [...this.men].sort((a, b) => (this.free ? b.kills - a.kills || a.deaths - b.deaths : +a.out - +b.out || (a.out && b.out ? a.place - b.place : a.done && b.done ? a.done - b.done : +!!b.done - +!!a.done || b.far - a.far)) || a.id - b.id); }
  private rank() { this.order().forEach((f, i) => { if (!f.out) f.place = i + 1; }); }
  private rankKills() { this.order().forEach((f, i) => (f.place = i + 1)); }
  private judge() {
    const { mode, goal } = this.rules, M = this.men, me = M.filter(m => !m.bot), end = (who: number, won: boolean) => { this.winner = who; this.won = won; this.phase = 'done'; this.t = 0; this.say('done', M[who] ?? null, -1, this.time, +won); };
    switch (mode) {
      case 'race': case 'armed': { const first = M.find(m => m.done && !m.bot); if (first && !this.endAt) this.endAt = this.time + (me.length > 1 ? 40 : 1.6); if (me.every(m => m.done) && me.length > 1) this.endAt = Math.min(this.endAt || 1e9, this.time + 1.6); if (this.endAt && this.time > this.endAt) { const o = this.order(); end(o[0].id, o[0].id === 0); } break; }
      case 'knock': { if (this.clock <= 0) { const last = [...M].filter(m => !m.out).sort((a, b) => a.far - b.far)[0]; last.place = M.filter(m => !m.out).length; last.out = true; last.firing = false; this.say('out', last, -1, last.place); this.clock = KNOCK; const left = M.filter(m => !m.out); if (left.length === 1 || !left.some(m => !m.bot)) end(this.order()[0].id, false); } break; }
      case 'dog': case 'duel': { const o = this.order(); if (o[0].kills >= goal || this.clock <= 0) end(o[0].id, true); break; } case 'team': if (Math.max(...this.score) >= goal || this.clock <= 0) end(this.order()[0].id, this.score[0] > this.score[1]); break;
      case 'gates': { const f = M[0]; if (f.rings >= this.rings.length && !f.done) { f.done = this.time; this.say('finish', f, -1, this.time); end(0, true); } else if (this.clock <= 0) end(0, false); break; } case 'low': if (M[0].done) end(0, true); else if (this.seen >= 1) end(0, false); break;
      case 'strike': if (this.targets.every(t => t.hp <= 0)) { M[0].done = this.time; end(0, true); } else if (this.clock <= 0 || M[0].deaths > 3) end(0, false); break; case 'chase': if (M.every(m => !m.bot || m.out)) { M[0].done = this.time; end(0, true); } else if (M.some(m => m.bot && m.done)) end(0, false); break;
    }
  }
  /** the rest of the field, for a result sheet: a finishing time for those still flying */
  times() { const L = this.laps * this.C.len; return this.order().map(f => ({ f, t: f.done || (LAPS(this.rules.mode) && !f.out ? this.time + Math.max(0.3, (L - f.far) / (f.kit.top * 1.05)) : 0) })); }
}
export { SIZE, rest };
