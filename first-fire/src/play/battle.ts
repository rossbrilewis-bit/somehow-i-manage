// The defence battle: hero, wall, raiders, shots and coins. Pure rules at 60 steps a second; the picture is drawn elsewhere.
import type { Force } from './econ';
import { PERKS, type Perk } from './perks';
export const TICK = 1 / 60, W = 5.3, TOP = -11.5, GATE = 8.3;
export type Kind = 'grunt' | 'runner' | 'shooter' | 'brute' | 'bomber' | 'shaman' | 'boss';
export const KINDS: Kind[] = ['grunt', 'runner', 'shooter', 'brute', 'bomber', 'shaman', 'boss'];
const FOE: Record<Kind, { hp: number; dmg: number; sp: number; r: number; w: number; from: number }> = {
  grunt: { hp: 32, dmg: 9, sp: 1.35, r: 0.42, w: 1, from: 0 }, runner: { hp: 18, dmg: 6, sp: 2.5, r: 0.36, w: 0.8, from: 1 }, shooter: { hp: 25, dmg: 8, sp: 1.25, r: 0.4, w: 1.2, from: 1 },
  brute: { hp: 140, dmg: 24, sp: 0.85, r: 0.72, w: 3.6, from: 2 }, bomber: { hp: 17, dmg: 26, sp: 1.9, r: 0.42, w: 1.1, from: 3 }, shaman: { hp: 36, dmg: 5, sp: 1.1, r: 0.42, w: 1.7, from: 5 }, boss: { hp: 1250, dmg: 20, sp: 0.9, r: 1.35, w: 14, from: 99 },
};
type Move = 'charge' | 'ring' | 'fan' | 'spiral' | 'slam' | 'rain' | 'summon' | 'beam';
const BOSS: Move[][] = [['charge', 'slam', 'summon'], ['fan', 'rain', 'charge'], ['rain', 'slam', 'charge'], ['fan', 'beam', 'ring'], ['rain', 'ring', 'summon'], ['charge', 'fan', 'rain'], ['beam', 'fan', 'rain'], ['spiral', 'beam', 'slam'], ['spiral', 'ring', 'beam', 'summon']];
export interface Foe { id: number; k: Kind; x: number; z: number; px: number; pz: number; yaw: number; hp: number; max: number; dmg: number; sp: number; r: number; w: number; elite: boolean; /** how far through a swing, 0 when idle */ act: number; cool: number; walk: number; flash: number; burn: number; burnBy: number; slow: number; stun: number; in: number; /** boss only */ mv: Move | null; mt: number; mi: number; hx: number; hz: number; n: number; rage: boolean; vx: number; vz: number }
export interface Shot { x: number; z: number; px: number; pz: number; vx: number; vz: number; dmg: number; foe: boolean; r: number; life: number; pierce: number; chain: number; bounce: number; hit: number[]; big: number; from: 'hero' | 'troop' | 'tower' | 'spirit' | 'foe'; crit: boolean }
export interface Ally { x: number; z: number; px: number; pz: number; yaw: number; hp: number; max: number; cool: number; act: number; walk: number; down: number; hx: number }
export interface Coin { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; val: number; heart: boolean; pull: boolean }
/** a warning on the ground: something lands here when t reaches T */
export interface Mark { line: boolean; x: number; z: number; r: number; x2: number; z2: number; t: number; T: number; dmg: number; good: boolean; look: 'slam' | 'rain' | 'beam' | 'ult' | 'star'; by: number }
export interface Block { x: number; z: number; w: number; d: number; pool: boolean }
export type Ev = { k: 'shoot' | 'hit' | 'kill' | 'hurt' | 'gate' | 'boom' | 'coin' | 'heart' | 'level' | 'wave' | 'clear' | 'win' | 'lose' | 'down' | 'up' | 'warn' | 'bshoot' | 'zap' | 'block' | 'ult' | 'boss' | 'heal' | 'land' | 'swing'; x: number; z: number; v: number; crit?: boolean; from?: string; x2?: number; z2?: number };
export interface Input { x: number; z: number; ult: boolean }
export interface Setup { stage: number; age: number; scale: number; quick: number; force: Force; purse: number; seed: number; endless?: boolean }

/** ground plans: solid blocks and pools. Everything stays clear of the gate and of the middle of the raiders' door. */
const PLANS: Block[][] = [
  [], [{ x: -2.9, z: -2.4, w: 1.9, d: 1, pool: false }, { x: 2.9, z: -2.4, w: 1.9, d: 1, pool: false }],
  [{ x: 0, z: -3.6, w: 2, d: 1, pool: false }, { x: -3.6, z: 1, w: 1, d: 2.6, pool: true }, { x: 3.6, z: 1, w: 1, d: 2.6, pool: true }],
  [{ x: -3.9, z: -5, w: 2.4, d: 1, pool: false }, { x: 3.9, z: -1.2, w: 2.4, d: 1, pool: false }],
  [{ x: 0, z: -1.6, w: 3, d: 1.7, pool: true }], [{ x: -2.2, z: -5, w: 1, d: 1, pool: false }, { x: 2.2, z: -5, w: 1, d: 1, pool: false }, { x: -2.2, z: 0, w: 1, d: 1, pool: false }, { x: 2.2, z: 0, w: 1, d: 1, pool: false }],
  [{ x: -4.2, z: -3.4, w: 1, d: 3.6, pool: true }, { x: 4.2, z: -3.4, w: 1, d: 3.6, pool: true }, { x: 0, z: 0.4, w: 1.9, d: 1, pool: false }],
];
const CELL = 0.5, NX = Math.ceil((W * 2) / CELL), NZ = Math.ceil((GATE - TOP + 2) / CELL), Z0 = TOP - 2;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const waveCount = (endless?: boolean) => (endless ? 9999 : 5);

export class Battle {
  t = 0; tick = 0; seed: number; state: 'pick' | 'fight' | 'rest' | 'won' | 'lost' = 'rest'; wave = 0; rest = 1.6; queue: { k: Kind; at: number; elite: boolean }[] = []; waveT = 0; ends = 0;
  hero = { x: 0, z: 4.6, px: 0, pz: 4.6, yaw: Math.PI, hp: 1, max: 1, act: 0, cool: 0.4, walk: 0, still: 0, down: 0, downs: 0, flash: 0, safe: 0, bubble: 0, moving: false, tgt: -1 };
  wall: { hp: number; max: number; flash: number }; foes: Foe[] = []; shots: Shot[] = []; allies: Ally[] = []; coins: Coin[] = []; marks: Mark[] = []; ev: Ev[] = []; towers: { x: number; cool: number; yaw: number }[] = [];
  xp = 0; lvl = 1; picks = 1; perks: Record<string, number> = {}; offer: Perk[] = []; ult = 0; got = 0; owed: number; kills = 0; orbit = 0; blocks: Block[]; again: { at: number; yaw: number }[] = []; star = 3; rerolls = 1; bossUp = false; hits = 0;
  private flow = new Int16Array(NX * NZ); private nid = 1; private perUnit = 0;
  constructor(public s: Setup) {
    this.seed = s.seed | 0 || 1; const f = s.force; this.hero.max = this.hero.hp = f.hp; this.wall = { hp: f.wall, max: f.wall, flash: 0 }; this.blocks = s.stage % 5 === 4 && !s.endless ? PLANS[0] : PLANS[s.stage === 0 ? 0 : 1 + ((s.stage * 5 + Math.floor(s.stage / 5)) % (PLANS.length - 1))];
    for (let i = 0; i < f.troops; i++) { const hx = [-1.7, 1.7, -3.6, 3.6][i]; this.allies.push({ x: hx, z: 6.6, px: hx, pz: 6.6, yaw: Math.PI, hp: f.troopHp, max: f.troopHp, cool: 1 + i * 0.2, act: 0, walk: 0, down: 0, hx }); }
    for (let i = 0; i < f.towers; i++) this.towers.push({ x: f.towers === 1 ? 3.4 : i ? 3.4 : -3.4, cool: 1, yaw: Math.PI }); this.owed = s.purse; this.lay(); let u = 0; for (let w = 1; w <= 5; w++) u += this.budget(w); if (s.stage % 5 === 4) u += FOE.boss.w; this.perUnit = (s.purse * 0.7) / u; this.deal(); this.state = 'pick';
  }
  rnd() { let t = (this.seed = (this.seed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  has(id: string) { return this.perks[id] ?? 0; }
  private say(k: Ev['k'], x = 0, z = 0, v = 0, more?: Partial<Ev>) { this.ev.push({ k, x, z, v, ...more }); }
  private budget(w: number) { return 4 + w * 2.8 + (this.s.stage % 5) * (0.4 + w * 0.2) + Math.min(8, this.s.stage * 0.5) * (w - 1) * 0.3; }

  // ------------------------------------------------------------------ ground
  solid(x: number, z: number, r: number, shot = false) { for (const b of this.blocks) if (!(shot && b.pool) && Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r) return b; return null; }
  sees(x: number, z: number, x2: number, z2: number) { const d = Math.hypot(x2 - x, z2 - z), n = Math.ceil(d / 0.3); for (let i = 1; i < n; i++) if (this.solid(x + ((x2 - x) * i) / n, z + ((z2 - z) * i) / n, 0.1, true)) return false; return true; }
  /** can something walk straight there? */
  walks(x: number, z: number, x2: number, z2: number) { if (!this.blocks.length) return true; const d = Math.hypot(x2 - x, z2 - z), n = Math.ceil(d / 0.35); for (let i = 1; i < n; i++) if (this.solid(x + ((x2 - x) * i) / n, z + ((z2 - z) * i) / n, 0.3)) return false; return true; }
  /** steps to the wall from every square, going round the blocks */
  private lay() {
    const F = this.flow.fill(9999), q: number[] = [], shut = (i: number, j: number) => !!this.solid(-W + (i + 0.5) * CELL, Z0 + (j + 0.5) * CELL, 0.42); for (let i = 0; i < NX; i++) { F[(NZ - 1) * NX + i] = 0; q.push((NZ - 1) * NX + i); }
    for (let h = 0; h < q.length; h++) { const c = q[h], i = c % NX, j = (c / NX) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, z = j + b, n = z * NX + x; if (x < 0 || z < 0 || x >= NX || z >= NZ || F[n] < 9999 || shut(x, z)) continue; F[n] = F[c] + 1; q.push(n); } }
  }
  private way(x: number, z: number): [number, number] {
    const i = clamp(Math.floor((x + W) / CELL), 0, NX - 1), j = clamp(Math.floor((z - Z0) / CELL), 0, NZ - 1), F = this.flow, at = F[j * NX + i]; let bx = 0, bz = 1; const far = at >= 9000 ? 2 : 1; let lo = 9e4;
    // the neighbour nearest the wall; when left and right are equally good, the side already leaned to
    for (let a = -far; a <= far; a++) for (let b = -far; b <= far; b++) { const u = i + a, v = j + b; if ((!a && !b) || u < 0 || v < 0 || u >= NX || v >= NZ) continue; if (a && b && far === 1 && (F[j * NX + u] >= 9000 || F[v * NX + i] >= 9000)) continue; const g = F[v * NX + u] + Math.hypot(a, b) * (far === 1 ? 0.4 : 1.4) - a * (x >= 0 ? 0.02 : -0.02); if (g < lo) { lo = g; bx = a; bz = b; } }
    const l = Math.hypot(bx, bz) || 1; return [bx / l, bz / l];
  }
  private push(o: { x: number; z: number }, r: number) { for (const b of this.blocks) { const dx = o.x - b.x, dz = o.z - b.z, ox = b.w / 2 + r - Math.abs(dx), oz = b.d / 2 + r - Math.abs(dz); if (ox > 0 && oz > 0) { if (ox < oz) o.x += dx < 0 ? -ox : ox; else o.z += dz < 0 ? -oz : oz; } } o.x = clamp(o.x, -W + r, W - r); }

  // ------------------------------------------------------------------ levels
  need() { return 4.5 + (this.lvl - 1) * 2; }
  private deal() { const f = this.s.force, hurt = this.hero.hp < this.hero.max * 0.6, hole = this.wall.hp < this.wall.max * 0.65, pool = PERKS.filter(p => this.has(p.id) < p.max && !(p.need === 'troops' && !f.troops) && !(p.need === 'towers' && !f.towers) && !(p.id === 'heal' && !hurt) && !(p.id === 'mend' && !hole)), out: Perk[] = []; while (out.length < 3 && pool.length) { const wt = pool.map(p => [1, 0.75, 0.42][p.rare]), all = wt.reduce((a, b) => a + b, 0); let r = this.rnd() * all, i = 0; while (i < pool.length - 1 && (r -= wt[i]) > 0) i++; out.push(pool.splice(i, 1)[0]); } this.offer = out; }
  reroll() { if (this.state !== 'pick' || this.rerolls < 1) return; this.rerolls--; this.deal(); }
  take(id: string) {
    if (this.state !== 'pick' || !this.offer.some(o => o.id === id)) return false; this.perks[id] = this.has(id) + 1; const h = this.hero;
    if (id === 'hp') { h.max += this.s.force.hp * 0.25; h.hp = Math.min(h.max, h.hp + this.s.force.hp * 0.25); } if (id === 'heal') { h.hp = Math.min(h.max, h.hp + h.max * 0.5); if (h.down > 0) h.down = 0.01; } if (id === 'mend') this.wall.hp = Math.min(this.wall.max, this.wall.hp + this.wall.max * 0.35); if (id === 'shield') h.bubble = 0; if (id === 'troop') for (const a of this.allies) { a.down = 0; a.hp = a.max; }
    this.picks--; if (this.picks > 0) this.deal(); else { this.offer = []; this.state = this.foes.length || this.queue.length ? 'fight' : 'rest'; } return true;
  }
  private earn(x: number) { this.xp += x * this.s.force.xp; while (this.xp >= this.need()) { this.xp -= this.need(); this.lvl++; this.picks++; this.say('level', this.hero.x, this.hero.z, this.lvl); } }

  // ------------------------------------------------------------------ waves
  private startWave() {
    this.wave++; this.waveT = 0; this.state = 'fight'; const boss = this.s.endless ? this.wave % 10 === 0 : this.s.stage % 5 === 4 && this.wave === 5, st = this.s.endless ? 9 : this.s.stage; let left = this.budget(Math.min(this.wave, 9)) * (boss ? 0.45 : 1) + (this.s.endless ? Math.min(10, this.wave * 0.4) : 0), at = 0;
    if (boss) { this.queue.push({ k: 'boss', at: 0.4, elite: false }); this.say('boss'); at = 5; } const can = (['grunt', 'runner', 'shooter', 'brute', 'bomber', 'shaman'] as Kind[]).filter(k => FOE[k].from <= st && !(k === 'brute' && this.wave < 2)); const main = can[Math.floor(this.rnd() * can.length)]; let brutes = 0;
    while (left > 0.5) { let k = this.rnd() < 0.35 ? main : can[Math.floor(this.rnd() * can.length)]; if (k === 'brute' && (left < 3 || ++brutes > 2)) k = 'grunt'; if (k === 'shaman' && this.queue.some(q => q.k === 'shaman')) k = 'grunt'; const elite = this.wave >= 3 && k !== 'shaman' && this.rnd() < 0.07; this.queue.push({ k, at, elite }); left -= FOE[k].w * (elite ? 2 : 1); at += 0.35 + this.rnd() * 0.75; }
    this.say('wave', 0, 0, this.wave);
  }
  private spawn(k: Kind, x: number, z: number, elite = false) {
    const F = FOE[k], meat = this.s.endless ? 1.5 : [0.7, 0.85, 1][this.s.stage] ?? 1 + Math.min(0.9, (this.s.stage - 2) * 0.07), hard = this.s.scale * (this.s.endless ? Math.pow(1.14, this.wave - 1) : 0.68 + 0.52 * (this.wave - 1)), e = elite ? 2.4 : 1, bite = this.s.scale * (this.s.endless ? Math.pow(1.11, this.wave - 1) : 0.85 + 0.14 * (this.wave - 1)), f: Foe = { id: this.nid++, k, x, z, px: x, pz: z, yaw: 0, hp: F.hp * hard * e * meat, max: F.hp * hard * e * meat, dmg: F.dmg * bite * (elite ? 1.4 : 1), sp: F.sp * this.s.quick * (0.92 + this.rnd() * 0.16), r: F.r * (elite ? 1.25 : 1), w: F.w * (elite ? 2 : 1), elite, act: 0, cool: 0.6 + this.rnd() * 0.8, walk: this.rnd() * 6, flash: 0, burn: 0, burnBy: 0, slow: 0, stun: 0, in: 0.5, mv: null, mt: 0, mi: 0, hx: 0, hz: 0, n: 0, rage: false, vx: 0, vz: 0 };
    if (k === 'boss') { f.cool = 2.4; f.hp = f.max = FOE.boss.hp * this.s.scale * (this.s.endless ? Math.pow(1.14, this.wave - 1) : this.s.stage > 9 ? 2.2 : 1.6) * meat; this.bossUp = true; } this.foes.push(f); return f;
  }

  // ------------------------------------------------------------------ hurting
  heroAtk() { const h = this.hero, low = 1 - h.hp / h.max; return this.s.force.atk * (1 + 0.3 * this.has('atk')) * (1 + 0.4 * this.has('rage') * low) * Math.pow(0.88, this.has('front')) * Math.pow(0.9, this.has('multi')); }
  hurtFoe(f: Foe, d: number, crit = false, from = 'hero') {
    if (f.hp <= 0) return; if (f.k === 'boss' || f.k === 'brute' || f.elite) d *= (1 + 0.4 * this.has('giant')) * (f.k === 'boss' ? this.s.force.boss : 1); f.hp -= d; if (f.k !== 'boss') f.flash = 1; else if (f.flash <= 0) f.flash = 0.5; this.hits++; this.say('hit', f.x, f.z, d, { crit, from }); if (f.hp > 0) return;
    this.kills++; this.say('kill', f.x, f.z, f.k === 'boss' ? 9 : f.k === 'brute' || f.elite ? 2 : 1, { from: f.k }); this.earn(f.w); const boost = (1 + 0.25 * this.has('coin')), n = f.k === 'boss' ? 40 : Math.min(9, Math.max(2, Math.round(f.w * 2.4))), val = (this.perUnit * f.w * boost) / n; for (let i = 0; i < n; i++) this.toss(f.x, f.z, val, f.k === 'boss' ? 5 : 2.6);
    if ((f.elite || f.k === 'brute' || f.k === 'boss') && this.rnd() < 0.7) this.toss(f.x, f.z, 0, 1.5, true); const h = this.hero; if (this.has('steal') && h.down <= 0) this.heal(h.max * 0.018 * this.has('steal') * Math.min(3, f.w)); this.ult = Math.min(1, this.ult + (0.035 * Math.min(3, f.w)) * (1 + 0.4 * this.has('ultra')));
    if (f.k === 'bomber') this.blast(f.x, f.z, 1.7, f.dmg, f.max * 1.6); if (f.k === 'boss') { this.bossUp = false; for (const o of this.foes) if (o !== f && o.hp > 0) this.hurtFoe(o, o.hp + 1, false, 'fall'); this.queue.length = 0; this.marks = this.marks.filter(m => m.good); this.shots = this.shots.filter(s => !s.foe); }
  }
  private heal(v: number) { const h = this.hero; if (h.hp >= h.max) return; h.hp = Math.min(h.max, h.hp + v); this.say('heal', h.x, h.z, v); }
  hurtHero(d: number) {
    const h = this.hero; if (h.down > 0 || h.safe > 0 || this.state !== 'fight') return false; if (this.has('shield') && h.bubble <= 0) { h.bubble = 9 / this.has('shield'); h.safe = 0.5; this.say('block', h.x, h.z); return true; } h.hp -= d; h.flash = 1; h.safe = 0.25; this.say('hurt', h.x, h.z, d);
    if (h.hp <= 0) { h.hp = 0; h.downs++; h.down = 4 + Math.min(4, h.downs); this.say('down', h.x, h.z); } return true;
  }
  hurtWall(d: number, x: number) { if (this.state !== 'fight') return; const w = this.wall; w.hp -= d; w.flash = 1; this.say('gate', x, GATE, d); if (w.hp <= 0) { w.hp = 0; this.state = 'lost'; this.ends = 0; this.say('lose'); } }
  private hurtAlly(a: Ally, d: number) { if (a.down > 0) return; a.hp -= d; this.say('hurt', a.x, a.z, d, { from: 'troop' }); if (a.hp <= 0) { a.hp = 0; a.down = 14; } }
  private blast(x: number, z: number, r: number, foeDmg: number, ourDmg: number) { this.say('boom', x, z, r); const h = this.hero; if (Math.hypot(h.x - x, h.z - z) < r + 0.3) this.hurtHero(foeDmg); for (const a of this.allies) if (Math.hypot(a.x - x, a.z - z) < r + 0.3) this.hurtAlly(a, foeDmg); if (z + r > GATE - 0.3) this.hurtWall(foeDmg, x); for (const f of this.foes) if (f.hp > 0 && Math.hypot(f.x - x, f.z - z) < r + f.r) this.hurtFoe(f, ourDmg, false, 'boom'); }
  private toss(x: number, z: number, val: number, sp: number, heart = false) { if (!heart && this.coins.length > 220) { this.bank(val); return; } const a = this.rnd() * 6.283, v = sp * (0.4 + this.rnd() * 0.8); this.coins.push({ x, y: 0.5, z, vx: Math.cos(a) * v, vy: 4 + this.rnd() * 3, vz: Math.sin(a) * v, t: 0, val, heart, pull: false }); }
  private bank(v: number) { this.got += v; }

  // ------------------------------------------------------------------ shooting
  private shoot(x: number, z: number, yaw: number, dmg: number, sp: number, from: Shot['from'], extra: Partial<Shot> = {}) { const s = Math.sin(yaw), c = Math.cos(yaw); this.shots.push({ x: x + s * 0.4, z: z + c * 0.4, px: x + s * 0.4, pz: z + c * 0.4, vx: s * sp, vz: c * sp, dmg, foe: from === 'foe', r: 0.2, life: 2.2, pierce: 0, chain: 0, bounce: 0, hit: [], big: 1, from, crit: false, ...extra }); }
  private volley(yaw: number, echo: boolean) {
    const h = this.hero, d = this.heroAtk(), crit = this.s.force.crit + 0.12 * this.has('crit'), one = (y: number, off = 0) => { const k = this.rnd() < crit; this.shoot(h.x + Math.cos(y) * off, h.z - Math.sin(y) * off, y, d * (k ? 2 : 1), 13, 'hero', { crit: k, pierce: this.has('pierce'), chain: this.has('chain'), bounce: this.has('wallb') }); };
    const n = 1 + this.has('front'); for (let i = 0; i < n; i++) one(yaw, (i - (n - 1) / 2) * 0.34); for (let i = 1; i <= this.has('fan'); i++) { one(yaw + i * 0.3); one(yaw - i * 0.3); } if (!echo) { if (this.has('side')) { one(yaw + Math.PI / 2); one(yaw - Math.PI / 2); } if (this.has('rear')) one(yaw + Math.PI); } this.say('shoot', h.x, h.z, echo ? 0.5 : 1, { x2: Math.sin(yaw), z2: Math.cos(yaw) });
  }
  nearest(x: number, z: number, far: number, sight = false, not?: number[]): Foe | null { let b: Foe | null = null, bd = far * far; for (const f of this.foes) { if (f.hp <= 0 || f.in > 0.25 || not?.includes(f.id)) continue; const d = (f.x - x) ** 2 + (f.z - z) ** 2; if (d < bd && (!sight || this.sees(x, z, f.x, f.z))) { b = f; bd = d; } } return b; }

  // ------------------------------------------------------------------ one step
  step(i: Input) {
    this.tick++; const dt = TICK, h = this.hero; h.px = h.x; h.pz = h.z; for (const f of this.foes) { f.px = f.x; f.pz = f.z; } for (const a of this.allies) { a.px = a.x; a.pz = a.z; } for (const s of this.shots) { s.px = s.x; s.pz = s.z; } if (this.state === 'pick') return; this.t += dt;
    if (this.state === 'won' || this.state === 'lost') this.ends += dt; if (this.state === 'rest') { this.rest -= dt; if (this.rest <= 0) this.startWave(); }
    if (this.state === 'fight') { this.waveT += dt; for (let n = this.queue.length - 1; n >= 0; n--) { const q = this.queue[n]; if (q.at <= this.waveT) { this.queue.splice(n, 1); this.spawn(q.k, q.k === 'boss' ? 0 : (this.rnd() - 0.5) * 3.4, TOP + (q.k === 'boss' ? 0.6 : 0.2), q.elite); } } }
    this.moveHero(i, dt); for (const f of this.foes) if (f.hp > 0) this.think(f, dt); this.crowd(); this.help(dt); this.fly(dt); this.land(dt); this.gather(dt); this.foes = this.foes.filter(f => f.hp > 0);
    if (this.state === 'fight') { if (!this.queue.length && !this.foes.length && !this.marks.some(m => !m.good)) { for (const c of this.coins) c.pull = true; if (this.wave >= waveCount(this.s.endless)) { this.state = 'won'; this.ends = 0; const all = this.owed * (1 + 0.25 * this.has('coin')), left = Math.max(this.owed * 0.3, all - this.settle()) / 30; for (let n = 0; n < 30; n++) this.toss((this.rnd() - 0.5) * 6, TOP + 5 + this.rnd() * 4, left, 3); this.shots = this.shots.filter(s => !s.foe); this.say('win'); } else { this.state = 'rest'; this.rest = 3; h.hp = Math.min(h.max, h.hp + h.max * 0.06); this.say('clear', 0, 0, this.wave); } } if ((this.state as string) !== 'won' && (this.state as string) !== 'lost' && this.picks > 0) { this.deal(); this.state = 'pick'; } }
  }
  private moveHero(i: Input, dt: number) {
    const h = this.hero; h.flash = Math.max(0, h.flash - dt * 5); h.safe = Math.max(0, h.safe - dt); h.bubble = Math.max(0, h.bubble - dt); h.act = Math.max(0, h.act - dt * 4); this.wall.flash = Math.max(0, this.wall.flash - dt * 4);
    if (h.down > 0) { h.down -= dt; h.moving = false; if (h.down <= 0) { h.down = 0; h.hp = Math.max(h.hp, h.max * 0.6); h.x = 0; h.z = 6.8; h.px = h.x; h.pz = h.z; h.safe = 1.5; this.say('up', h.x, h.z); } return; }
    if (this.state === 'lost') { h.moving = false; return; } let l = Math.hypot(i.x, i.z); h.moving = l > 0.12; if (h.moving) { const k = (4.1 * (1 + 0.15 * this.has('move')) * Math.min(1, Math.max(0.45, l))) / l; h.x += i.x * k * dt; h.z += i.z * k * dt; this.push(h, 0.34); h.z = clamp(h.z, TOP + 1.6, GATE - 0.9); h.walk += dt * 11 * Math.min(1, l); h.yaw = Math.atan2(i.x, i.z); h.still = 0; } else h.still += dt;
    if (this.state !== 'fight') return; const run = this.has('run'); h.cool -= dt * (h.moving ? 0.6 : 1); for (let n = this.again.length - 1; n >= 0; n--) if (this.t >= this.again[n].at) { this.volley(this.again[n].yaw, true); this.again.splice(n, 1); }
    if (!h.moving || run) { const f = this.nearest(h.x, h.z, 30, true) ?? this.nearest(h.x, h.z, 30); h.tgt = f?.id ?? -1; if (f) { const y = Math.atan2(f.x - h.x, f.z - h.z); if (!h.moving) h.yaw = y; if (h.cool <= 0 && (h.moving || h.still > 0.09)) { this.volley(y, false); for (let n = 1; n <= this.has('multi'); n++) this.again.push({ at: this.t + n * 0.11, yaw: y }); h.cool = 0.62 / (this.s.force.speed * (1 + 0.2 * this.has('spd'))); h.act = 1; } } }
    if (i.ult && this.ult >= 1 && this.foes.length) this.big(); // the big attack
    const o = this.has('orb'); if (o) { this.orbit += dt * 2.9; if (this.tick % 9 === 0) for (let n = 0; n < o * 2; n++) { const a = this.orbit + (n * Math.PI) / o, x = h.x + Math.sin(a) * 1.5, z = h.z + Math.cos(a) * 1.5; for (const f of this.foes) if (f.hp > 0 && Math.hypot(f.x - x, f.z - z) < f.r + 0.42) this.hurtFoe(f, this.s.force.atk * 0.55, false, 'orb'); } }
    const m = this.has('meteor'); if (m && (this.star -= dt) <= 0) { const f = this.foes.filter(f => f.hp > 0 && f.in <= 0); if (f.length) { const g = f[Math.floor(this.rnd() * f.length)]; this.marks.push({ line: false, x: g.x + g.vx * 0.5, z: g.z + g.vz * 0.5, r: 1.35, x2: 0, z2: 0, t: 0, T: 0.6, dmg: this.s.force.atk * 3.2, good: true, look: 'star', by: 0 }); this.star = 4.2 / (0.6 + 0.4 * m); } }
    const sp = this.has('spirit'); if (sp && this.tick % Math.round(46 / sp) === 0) { const f = this.nearest(h.x, h.z, 9, true); if (f) this.shoot(h.x + 0.7, h.z + 0.3, Math.atan2(f.x - h.x - 0.7, f.z - h.z - 0.3), this.s.force.atk * 0.55 * (1 + 0.15 * this.has('atk')), 11, 'spirit', { big: 0.7 }); }
  }
  private big() { this.ult = 0; this.say('ult'); const live = this.foes.filter(f => f.hp > 0); for (let n = 0; n < 12; n++) { const f = live[n % live.length], j = n < live.length ? 0.25 : 1.3, x = clamp(f.x + f.vx * (0.5 + n * 0.1) + (this.rnd() - 0.5) * j, -W, W), z = Math.min(GATE - 1, f.z + f.vz * (0.5 + n * 0.1) + (this.rnd() - 0.5) * j); this.marks.push({ line: false, x, z, r: 1.6, x2: 0, z2: 0, t: -n * 0.1, T: 0.55, dmg: this.s.force.atk * 4.2 * this.s.force.ult, good: true, look: 'ult', by: 0 }); } }

  private aim(f: Foe): { x: number; z: number; d: number; a: Ally | null } | null { const h = this.hero; let b: { x: number; z: number; d: number; a: Ally | null } | null = null; if (h.down <= 0) b = { x: h.x, z: h.z, d: Math.hypot(h.x - f.x, h.z - f.z), a: null }; for (const a of this.allies) if (a.down <= 0) { const d = Math.hypot(a.x - f.x, a.z - f.z); if (!b || d < b.d) b = { x: a.x, z: a.z, d, a }; } return b; }
  private think(f: Foe, dt: number) {
    f.flash = Math.max(0, f.flash - dt * 6); f.in = Math.max(0, f.in - dt); if (f.burn > 0) { f.burn -= dt; if (this.tick % 24 === f.id % 24) this.hurtFoe(f, f.burnBy * 0.4, false, 'fire'); if (f.hp <= 0) return; } f.slow = Math.max(0, f.slow - dt); if (this.state === 'lost') { f.vx = f.vz = 0; f.act = 0; f.walk += dt * 6; return; }
    if (f.k === 'boss') return this.boss(f, dt); const slow = f.slow > 0 ? 0.55 : 1, h = this.hero, t = this.aim(f), F = FOE[f.k]; f.cool -= dt * slow; let mx = 0, mz = 0, busy = false;
    if (f.act > 0) { // half way through a swing
      const was = f.act; f.act += (dt * slow) / (f.k === 'brute' ? 1.15 : f.k === 'shooter' ? 0.75 : 0.55); busy = true; if (was < 0.55 && f.act >= 0.55) this.strike(f); if (f.act >= 1) { f.act = 0; f.cool = f.k === 'brute' ? 1.5 : f.k === 'shooter' ? 1.9 : 0.75; }
    } else if (f.k === 'bomber') { if ((t && t.d < 1.05) || f.z > GATE - 0.9) { f.hp = 0; this.kills++; this.earn(f.w); this.blast(f.x, f.z, 1.7, f.dmg, f.max * 1.2); this.toss(f.x, f.z, this.perUnit * f.w * 0.6, 2); this.say('kill', f.x, f.z, 1, { from: 'bomber' }); return; } }
    if (!busy) {
      const atWall = f.z > GATE - 0.62 - f.r; let chase = false;
      if (f.k === 'shaman') { if (f.cool <= 0) { const near = this.foes.filter(o => o !== f && o.hp > 0 && o.hp < o.max && o.k !== 'boss' && Math.hypot(o.x - f.x, o.z - f.z) < 5); if (near.length) { for (const o of near) { o.hp = Math.min(o.max, o.hp + o.max * 0.22); this.say('heal', o.x, o.z, 0, { from: 'foe' }); } f.act = 0.01; } f.cool = 2.6; } if (f.z > -4 && t && t.d < 6) { mx = f.x - t.x; mz = (f.z - t.z) * 0.6; const l = Math.hypot(mx, mz) || 1; mx = (mx / l) * 0.6; mz = (mz / l) * 0.6; chase = true; } }
      else if (f.k === 'shooter') { if (t && t.d < 6.6 && f.z > TOP + 2 && this.sees(f.x, f.z, t.x, t.z)) { chase = true; f.yaw = Math.atan2(t.x - f.x, t.z - f.z); if (f.cool <= 0) f.act = 0.01; } else if (atWall && f.cool <= 0) f.act = 0.01; }
      else { const see = f.k === 'runner' ? 1.5 : f.k === 'bomber' ? 4 : 2.7; if (t && t.d < see && !atWall && this.walks(f.x, f.z, t.x, t.z)) { chase = true; const reach = f.r + 0.75; if (t.d > reach) { mx = (t.x - f.x) / t.d; mz = (t.z - f.z) / t.d; } else if (f.k !== 'bomber') { f.yaw = Math.atan2(t.x - f.x, t.z - f.z); if (f.cool <= 0) { f.act = 0.01; if (f.k === 'brute') this.marks.push({ line: false, x: t.x, z: t.z, r: 1.5, x2: 0, z2: 0, t: 0, T: 0.62, dmg: f.dmg, good: false, look: 'slam', by: f.id }); } } } }
      if (!chase) { if (atWall) { f.yaw = 0; if (f.cool <= 0 && f.k !== 'bomber') f.act = 0.01; } else [mx, mz] = this.way(f.x, f.z); }
    }
    const v = f.sp * slow * (f.in > 0 ? 0.7 : 1); f.vx += (mx * v - f.vx) * 0.16; f.vz += (mz * v - f.vz) * 0.16; f.x += f.vx * dt; f.z += f.vz * dt; if (Math.hypot(f.vx, f.vz) > 0.15) { const y = Math.atan2(f.vx, f.vz); let d = y - f.yaw; d -= Math.round(d / 6.2832) * 6.2832; f.yaw += d * 0.14; f.walk += Math.hypot(f.vx, f.vz) * dt * (F.r > 0.6 ? 3.4 : 5.2); } void h;
  }
  private strike(f: Foe) {
    if (f.k === 'shaman') return; if (f.k === 'shooter') { const t = this.aim(f), wallUp = f.z > GATE - 1.4; const y = wallUp || !t ? 0 : Math.atan2(t.x - f.x, t.z - f.z); if (wallUp) this.hurtWall(f.dmg, f.x); else { this.shoot(f.x, f.z, y, f.dmg, 5.2, 'foe', { life: 4 }); this.say('bshoot', f.x, f.z); } return; } this.say('swing', f.x, f.z, f.k === 'brute' ? 2 : 1); if (f.z > GATE - 0.7 - f.r) { this.hurtWall(f.dmg, f.x); if (this.has('thorn')) this.hurtFoe(f, this.s.force.atk * 1.2 * this.has('thorn'), false, 'thorn'); return; } if (f.k === 'brute') return; // its warning ring does the hurting
    const h = this.hero, r = f.r + 1.05; if (h.down <= 0 && Math.hypot(h.x - f.x, h.z - f.z) < r) { this.hurtHero(f.dmg); return; } for (const a of this.allies) if (a.down <= 0 && Math.hypot(a.x - f.x, a.z - f.z) < r) { this.hurtAlly(a, f.dmg); return; }
  }
  private boss(f: Foe, dt: number) {
    const h = this.hero, tx = h.down > 0 ? 0 : h.x, tz = h.down > 0 ? GATE : h.z, set = BOSS[this.s.endless ? (Math.floor(this.wave / 10) - 1 + this.s.age) % BOSS.length : this.s.age], face = Math.atan2(tx - f.x, tz - f.z), turn = (to: number, k: number) => { let d = to - f.yaw; d -= Math.round(d / 6.2832) * 6.2832; f.yaw += d * k; }; if (!f.rage && f.hp < f.max * 0.5) { f.rage = true; this.say('boss', f.x, f.z, 1); } const q = f.rage ? 1.3 : 1; let mx = 0, mz = 0;
    const N = Math.min(16, 10 + this.s.age), bullet = (y: number, sp = 4.2) => this.shoot(f.x + Math.sin(y) * 0.7, f.z + Math.cos(y) * 0.7, y, f.dmg * 0.62, sp, 'foe', { life: 6, r: 0.24, big: 1.35 });
    if (!f.mv) { f.cool -= dt * q; turn(face, 0.06); f.act = 0; // wander in front of the door
      const gx = Math.sin(this.t * 0.55) * 2.8, gz = -5.4 + Math.sin(this.t * 0.37) * 1.8; mx = gx - f.x; mz = gz - f.z; const l = Math.hypot(mx, mz) || 1, v = f.sp * Math.min(1, l); mx = (mx / l) * v; mz = (mz / l) * v; if (f.cool <= 0 && f.in <= 0) { f.mv = set[f.mi++ % set.length]; f.mt = 0; f.n = 0; f.hx = tx; f.hz = tz; const a = Math.atan2(tx - f.x, tz - f.z); if (f.mv === 'charge' || f.mv === 'beam') { const L = f.mv === 'beam' ? 22 : Math.min(11, Math.hypot(tx - f.x, tz - f.z) + 3); f.hx = f.x + Math.sin(a) * L; f.hz = f.z + Math.cos(a) * L; if (f.mv === 'charge') { f.hz = Math.min(f.hz, GATE - 1.2); f.hx = clamp(f.hx, -W + 1, W - 1); } this.marks.push({ line: true, x: f.x, z: f.z, r: f.mv === 'beam' ? 0.75 : 1.25, x2: f.hx, z2: f.hz, t: 0, T: 1.05 / q, dmg: f.mv === 'beam' ? f.dmg * 1.4 : 0, good: false, look: 'beam', by: f.id }); } if (f.mv === 'slam') this.marks.push({ line: false, x: tx, z: Math.min(tz, GATE - 1.5), r: 2.3, x2: 0, z2: 0, t: 0, T: 1.05 / q, dmg: f.dmg * 1.4, good: false, look: 'slam', by: f.id }); this.say('warn', f.x, f.z); } }
    else { f.mt += dt * q; const t = f.mt, end = () => { f.mv = null; f.cool = f.rage ? 1.1 : 1.7; f.act = 0; }; const beat = (at: number, gap: number, n: number, go: (i: number) => void) => { while (f.n < n && t >= at + f.n * gap) go(f.n++); };
      if (f.mv === 'charge') { f.act = Math.min(1, t / 1.05) * 0.5; if (t > 1.05) { const dx = f.hx - f.x, dz = f.hz - f.z, l = Math.hypot(dx, dz), v = 13; f.act = 1; turn(Math.atan2(dx, dz), 0.4); f.x += (dx / (l || 1)) * Math.min(l, v * dt); f.z += (dz / (l || 1)) * Math.min(l, v * dt); f.walk += dt * 22; if (Math.hypot(h.x - f.x, h.z - f.z) < f.r + 0.45) this.hurtHero(f.dmg * 1.3); for (const a of this.allies) if (a.down <= 0 && Math.hypot(a.x - f.x, a.z - f.z) < f.r + 0.45) this.hurtAlly(a, f.dmg * 2); if (l < 0.3 || t > 2.6) { if (f.z > GATE - 3) this.hurtWall(f.dmg, f.x); this.say('boom', f.x, f.z, 1.6); end(); f.cool += 0.8; } } else turn(Math.atan2(f.hx - f.x, f.hz - f.z), 0.1); }
      else if (f.mv === 'beam') { turn(Math.atan2(f.hx - f.x, f.hz - f.z), 0.12); f.act = Math.min(1, t / 1.05); if (t > 1.5) end(); }
      else if (f.mv === 'slam') { turn(face, 0.05); f.act = Math.min(1, t / 1.05); if (t > 1.35) end(); }
      else if (f.mv === 'ring') { f.act = (t % 0.85) / 0.85; beat(0.6, 0.85, f.rage ? 3 : 2, i => { for (let n = 0; n < N; n++) bullet((n / N) * 6.2832 + i * 0.3, 3.6); this.say('bshoot', f.x, f.z, 2); }); if (t > (f.rage ? 3 : 2.1)) end(); }
      else if (f.mv === 'fan') { turn(face, 0.12); f.act = (t % 0.6) / 0.6; beat(0.55, 0.6, 3, i => { const n = i % 2 ? 4 : 5; for (let k = 0; k < n; k++) bullet(face + (k - (n - 1) / 2) * 0.24, 5); this.say('bshoot', f.x, f.z, 2); }); if (t > 2.2) end(); }
      else if (f.mv === 'spiral') { f.act = 0.5; f.yaw += dt * 5; beat(0.5, 0.085, f.rage ? 34 : 24, i => { bullet(i * 0.46, 3.7); if (f.rage) bullet(i * 0.46 + Math.PI, 3.7); if (i % 3 === 0) this.say('bshoot', f.x, f.z, 1); }); if (t > (f.rage ? 3.6 : 2.8)) end(); }
      else if (f.mv === 'rain') { turn(face, 0.06); f.act = (t % 0.5) / 0.5; beat(0.3, 0.24, f.rage ? 9 : 6, i => this.marks.push({ line: false, x: clamp(h.x + (i % 3 ? (this.rnd() - 0.5) * 5 : 0), -W + 0.6, W - 0.6), z: clamp(h.z + (i % 3 ? (this.rnd() - 0.5) * 5 : 0), TOP + 2, GATE - 0.6), r: 1.15, x2: 0, z2: 0, t: 0, T: 1.0, dmg: f.dmg * 0.95, good: false, look: 'rain', by: f.id })); if (t > (f.rage ? 3.4 : 2.7)) end(); }
      else if (f.mv === 'summon') { f.act = Math.min(1, t); beat(0.7, 0.3, 3 + (f.rage ? 1 : 0), i => { const o = this.spawn(i % 2 ? 'runner' : 'grunt', clamp(f.x + (i - 1.5) * 1.3, -W + 1, W - 1), f.z + 1.4); o.w *= 0.4; o.hp = o.max *= 0.7; }); if (t > 2) end(); } }
    f.vx += (mx - f.vx) * 0.08; f.vz += (mz - f.vz) * 0.08; f.x += f.vx * dt; f.z += f.vz * dt; f.walk += Math.hypot(f.vx, f.vz) * dt * 2.4;
  }
  private crowd() { const F = this.foes; for (let i = 0; i < F.length; i++) { const a = F[i]; if (a.hp <= 0) continue; for (let j = i + 1; j < F.length; j++) { const b = F[j]; if (b.hp <= 0) continue; const dx = b.x - a.x, dz = b.z - a.z, r = (a.r + b.r) * 0.92, d2 = dx * dx + dz * dz; if (d2 >= r * r || d2 < 1e-6) continue; const d = Math.sqrt(d2), p = ((r - d) / d) * 0.25, wa = b.r / (a.r + b.r); if (a.k !== 'boss') { a.x -= dx * p * wa * 2; a.z -= dz * p * wa * 2; } if (b.k !== 'boss') { b.x += dx * p * (1 - wa) * 2; b.z += dz * p * (1 - wa) * 2; } } if (a.k !== 'boss') this.push(a, a.r * 0.8); else a.x = clamp(a.x, -W + 1, W - 1); a.z = Math.min(a.z, GATE - 0.5 - a.r); } }
  private help(dt: number) {
    const f = this.s.force, k = 1 + 0.6 * this.has('troop'); for (const a of this.allies) { a.act = Math.max(0, a.act - dt * 3.4); if (a.down > 0) { a.down -= dt; if (a.down <= 0) { a.down = 0; a.hp = a.max; a.x = a.px = a.hx; a.z = a.pz = 7.2; } continue; } if (this.state === 'lost') continue; a.cool -= dt; const t = this.state === 'fight' ? this.nearest(a.x, a.z, 7.5) : null; if (t) { a.yaw = Math.atan2(t.x - a.x, t.z - a.z); if (a.cool <= 0) { this.shoot(a.x, a.z, a.yaw, f.troopAtk * k, 11, 'troop', { big: 0.8 }); a.cool = 1.15; a.act = 1; } } const dx = a.hx - a.x, dz = 6.6 - a.z, l = Math.hypot(dx, dz); if (l > 0.15) { a.x += (dx / l) * dt * 1.6; a.z += (dz / l) * dt * 1.6; a.walk += dt * 9; } }
    if (this.state === 'fight') for (const t of this.towers) { t.cool -= dt * (1 + 0.5 * this.has('tower')); const g = this.nearest(t.x, GATE + 0.2, 11); if (g) { t.yaw = Math.atan2(g.x - t.x, g.z - GATE); if (t.cool <= 0) { this.shoot(t.x, GATE - 0.1, t.yaw, f.towerAtk, 14, 'tower', { big: 1.1 }); t.cool = 1; } } }
  }
  private onHit(s: Shot, f: Foe) {
    this.hurtFoe(f, s.dmg, s.crit, s.from); if (s.from !== 'hero') return; const a = this.s.force.atk; if (this.has('fire')) { f.burn = 2.4; f.burnBy = a * (0.32 + 0.22 * this.has('fire')); } if (this.has('ice')) f.slow = 0.8 + 0.7 * this.has('ice'); if (f.k !== 'boss' && f.k !== 'brute') { f.vx += Math.sign(s.vx) * Math.min(1, Math.abs(s.vx) / 9); f.vz += (s.vz / 13) * 1.3; }
    const z = this.has('zap'); if (z) { let n = 1 + z; for (const o of this.foes) if (n > 0 && o !== f && o.hp > 0 && Math.hypot(o.x - f.x, o.z - f.z) < 2.6) { n--; this.say('zap', f.x, f.z, 0, { x2: o.x, z2: o.z }); this.hurtFoe(o, a * 0.35, false, 'zap'); } }
  }
  private fly(dt: number) {
    const h = this.hero; for (const s of this.shots) { s.x += s.vx * dt; s.z += s.vz * dt; s.life -= dt; const b = this.solid(s.x, s.z, 0.02, true), out = Math.abs(s.x) > W + 0.1; if (b || out) { if (s.bounce > 0) { s.bounce--; if (out) s.vx = -s.vx; else if (Math.abs(s.px - b!.x) > b!.w / 2) s.vx = -s.vx; else s.vz = -s.vz; s.x = s.px; s.z = s.pz; s.hit = []; } else { s.life = 0; this.say('land', s.x, s.z, s.foe ? 1 : 0); continue; } } if (s.z < TOP - 1.5) s.life = 0;
      if (s.foe) { if (s.z > GATE - 0.2) { this.hurtWall(s.dmg * (s.big > 1 ? 0.2 : 0.5), s.x); s.life = 0; continue; } if (h.down <= 0 && Math.hypot(h.x - s.x, h.z - s.z) < 0.34 + s.r) { if (this.hurtHero(s.dmg)) s.life = 0; continue; } for (const a of this.allies) if (a.down <= 0 && Math.hypot(a.x - s.x, a.z - s.z) < 0.4 + s.r) { this.hurtAlly(a, s.dmg); s.life = 0; break; } continue; }
      for (const f of this.foes) { if (f.hp <= 0 || f.in > 0.3 || s.hit.includes(f.id) || (f.x - s.x) ** 2 + (f.z - s.z) ** 2 > (f.r + s.r) ** 2) continue; s.hit.push(f.id); this.onHit(s, f); if (s.chain > 0) { const n = this.nearest(s.x, s.z, 5, true, s.hit); if (n) { s.chain--; const v = Math.hypot(s.vx, s.vz), d = Math.hypot(n.x - s.x, n.z - s.z) || 1; s.vx = ((n.x - s.x) / d) * v; s.vz = ((n.z - s.z) / d) * v; s.dmg *= 0.75; s.life = Math.max(s.life, 0.8); break; } } if (s.pierce > 0) { s.pierce--; s.dmg *= 0.8; } else { s.life = 0; } break; } }
    this.shots = this.shots.filter(s => s.life > 0);
  }
  private land(dt: number) {
    const h = this.hero; for (const m of this.marks) { m.t += dt; if (m.t < m.T) continue; if (m.good) { this.say('boom', m.x, m.z, m.r, { from: m.look }); for (const f of this.foes) if (f.hp > 0 && Math.hypot(f.x - m.x, f.z - m.z) < m.r + f.r) this.hurtFoe(f, m.dmg, false, m.look); continue; } if (!m.dmg) continue;
      const by = m.by && this.foes.find(f => f.id === m.by && f.hp > 0); if (!by) continue; if (m.line) { const dx = m.x2 - m.x, dz = m.z2 - m.z, l = Math.hypot(dx, dz), hit = (x: number, z: number) => { const k = ((x - m.x) * dx + (z - m.z) * dz) / l; return k > 0 && k < l && Math.abs((x - m.x) * dz - (z - m.z) * dx) / l < m.r + 0.3; }; this.say('zap', m.x, m.z, 9, { x2: m.x2, z2: m.z2 }); if (hit(h.x, h.z)) this.hurtHero(m.dmg); for (const a of this.allies) if (hit(a.x, a.z)) this.hurtAlly(a, m.dmg); if (m.z2 > GATE - 1) this.hurtWall(m.dmg * 0.8, m.x + dx * clamp((GATE - m.z) / (dz || 1), 0, 1)); } else { this.say('boom', m.x, m.z, m.r, { from: m.look }); if (Math.hypot(h.x - m.x, h.z - m.z) < m.r + 0.2) this.hurtHero(m.dmg); for (const a of this.allies) if (Math.hypot(a.x - m.x, a.z - m.z) < m.r + 0.2) this.hurtAlly(a, m.dmg); if (m.z + m.r > GATE - 0.2) this.hurtWall(m.dmg * (m.look === 'rain' ? 0.3 : 0.7), m.x); } }
    this.marks = this.marks.filter(m => m.t < m.T);
  }
  private gather(dt: number) {
    const h = this.hero, all = this.state === 'won' || this.state === 'lost'; let n = 0; for (const c of this.coins) { c.t += dt; if (c.y > 0.12 || c.vy > 0) { c.vy -= 16 * dt; c.y += c.vy * dt; if (c.y < 0.12) { c.y = 0.12; c.vy = c.vy < -2 ? -c.vy * 0.4 : 0; c.vx *= 0.5; c.vz *= 0.5; } } if (!c.pull) { c.x = clamp(c.x + c.vx * dt, -W + 0.2, W - 0.2); c.z = clamp(c.z + c.vz * dt, TOP + 1, GATE - 0.7); }
      const dx = h.x - c.x, dz = h.z - c.z, d = Math.hypot(dx, dz); if (c.t > 0.55 && (d < 2.1 || c.pull || (all && c.t > 0.8))) { c.pull = true; const v = (7 + c.t * 5) * dt; c.x += (dx / (d || 1)) * Math.min(d, v); c.z += (dz / (d || 1)) * Math.min(d, v); c.y += (0.6 - c.y) * 0.2; if (d < 0.45) { c.t = -1; n++; if (c.heart) this.heal(h.max * 0.15); else this.bank(c.val); this.say(c.heart ? 'heart' : 'coin', h.x, h.z, c.val); } } } if (n) this.coins = this.coins.filter(c => c.t >= 0);
  }
  /** a battle left early or lost still pays for the coins picked up; the rest of a win is swept in */
  settle() { let v = this.got; if (this.state === 'won' || this.state === 'fight') for (const c of this.coins) v += c.val; return v; }
}
