import * as T from 'three'; import type { Phys } from './phys'; import type { Nav } from './nav'; import { EYE, Mover, type Stance } from './mover'; import { falloff, G0, WEAPONS, type Weapon } from './weapons'; import { Brain } from './bot';
export type Mode = 'tdm' | 'ffa';
/** What a human sends each frame, whether from this phone or over the network. */
export interface Cmd { mx: number; my: number; yaw: number; pitch: number; sprint: boolean; jump: boolean; stance: Stance; aim: boolean; fire: boolean; reload: boolean; swap?: boolean }
export const idle = (): Cmd => ({ mx: 0, my: 0, yaw: 0, pitch: 0, sprint: false, jump: false, stance: 'stand', aim: false, fire: false, reload: false });
export type Part = 'head' | 'chest' | 'limb';
export type Ev = { k: 'shot'; id: number; w: string; from: number[]; to: number[]; sup: boolean } | { k: 'impact'; p: number[]; n: number[] } | { k: 'hit'; id: number; by: number; part: Part; dmg: number; p: number[]; armour: boolean } | { k: 'kill'; id: number; by: number; w: string; part: Part; d: number; dir: number[]; at: number[] } | { k: 'spawn'; id: number } | { k: 'pickup'; id: number; what: number } | { k: 'reload'; id: number } | { k: 'bolt'; id: number } | { k: 'near'; id: number; p: number[] } | { k: 'break'; id: number } | { k: 'end'; win: number };
export interface Drop { p: T.Vector3; on: boolean; t: number }
export class Actor {
  p = new T.Vector3(); v = new T.Vector3(); yaw = 0; pitch = 0; stance: Stance = 'stand'; eye = EYE.stand; climbing = false; climb = 0; air = false; aim = 0; hp = 100; armour = 0; dead = false; respawn = 0; w: Weapon; ammo: number; cool = 0; reload = 0; bolt = 0; hurtT = 99; safe = 0; kills = 0; deaths = 0; heads = 0; streak = 0; best = 0; shots = 0; hits = 0; mover: Mover | null = null; brain: Brain | null = null; cmd: Cmd = idle(); trigger = false; lastBy = -1; seen = -99; sup = false; mods = { ads: 1, reload: 1, vel: 1, spread: 1, mag: 0, bolt: 1, kick: 1 }; kick = 0; /** people bring a scope up a little slower than the bots, so the eye can follow */ raise = 1; ping = 0; slots: { w: Weapon; ammo: number }[] = []; slot = 0; swap = 0;
  /** A person is behind this one; `remote` means on another phone, which moves its own body. */
  human = false; remote = false; life = 0; tp = new T.Vector3(); past: Past[] = [];
  constructor(public id: number, public name: string, public team: number, public look: number, w: string) { this.w = WEAPONS[w]; this.ammo = this.w.mag; this.slots = [{ w: this.w, ammo: this.ammo }]; }
  /** Carry these guns, first one in hand. */
  arm(l: string[]) { this.slots = l.filter(k => WEAPONS[k]).map((k, i) => ({ w: WEAPONS[k], ammo: WEAPONS[k].mag + (i ? 0 : this.mods.mag) })); this.slot = 0; this.swap = 0; this.w = this.slots[0].w; this.ammo = this.slots[0].ammo; }
  get mag() { return this.w.mag + (this.slot ? 0 : this.mods.mag); } get moving() { return Math.hypot(this.v.x, this.v.z); }
}
interface Past { t: number; p: T.Vector3; yaw: number; stance: Stance; climbing: boolean }
interface Bullet { back?: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; by: Actor; w: Weapon; d: number; near: Set<number> }
const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), D = new T.Vector3();
/** Closest approach of a bullet segment to a body segment; returns the bullet parameter 0..1 or -1. */
export function segHit(o: T.Vector3, d: T.Vector3, len: number, a: T.Vector3, b: T.Vector3, r: number) { const u = B.copy(b).sub(a), w = C.copy(o).sub(a), uu = u.dot(u), du = d.dot(u), dw = d.dot(w), uw = u.dot(w), den = uu - du * du; let s = den > 1e-6 ? (du * uw - uu * dw) / den : -dw; s = Math.max(0, Math.min(len, s)); let t = uu > 1e-6 ? (uw + s * du) / uu : 0; t = Math.max(0, Math.min(1, t)); s = Math.max(0, Math.min(len, D.copy(a).addScaledVector(u, t).sub(o).dot(d))); const q = D.copy(a).addScaledVector(u, t).sub(o).addScaledVector(d, -s).lengthSq(); return q < r * r ? s : -1; }
/** Hit volumes that follow the drawn pose. */
export function hitboxes(a: { p: T.Vector3; yaw: number; stance: Stance; climbing?: boolean }): { part: Part; a: T.Vector3; b: T.Vector3; r: number }[] {
  const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), V = (f: number, y: number, r = 0) => new T.Vector3(a.p.x + fx * f - fz * r, a.p.y + y, a.p.z + fz * f + fx * r);
  if (a.stance === 'prone') return [{ part: 'head', a: V(.24, .36), b: V(.26, .30), r: .135 }, { part: 'chest', a: V(.02, .22), b: V(-.42, .18), r: .2 }, { part: 'limb', a: V(-.5, .14), b: V(-1.4, .1), r: .2 }];
  if (a.stance === 'crouch' && !a.climbing) return [{ part: 'head', a: V(.12, 1.22), b: V(.13, 1.14), r: .135 }, { part: 'chest', a: V(.07, 1.0), b: V(.0, .66), r: .215 }, { part: 'limb', a: V(.0, .5), b: V(.1, .15), r: .25 }];
  return [{ part: 'head', a: V(.06, 1.68), b: V(.07, 1.59), r: .135 }, { part: 'chest', a: V(.03, 1.42), b: V(.0, 1.04), r: .215 }, { part: 'limb', a: V(0, .86), b: V(0, .12), r: .18 }];
}
const NAMES = ['Kestrel', 'Bishop', 'Rook', 'Vandal', 'Juno', 'Sixer', 'Moth', 'Tundra', 'Ghostline', 'Halberd', 'Cinder', 'Nomad', 'Wren', 'Saber', 'Odin', 'Pike', 'Echo', 'Marrow', 'Dusk', 'Lynx', 'Viper', 'Haze', 'Flint', 'Crow'];
export interface MatchOpts { mode: Mode; limit: number; time: number; level: number; guns: string[]; humans: { name: string; w: string; w2?: string; team?: number; mods?: Partial<Actor['mods']>; sup?: boolean; remote?: boolean }[]; size?: number; seed?: number; roster?: Seat[]; dropsAt?: number[][] }
/** One line of the team sheet as sent to a guest. */
export interface Seat { n: string; t: number; l: number; w: string[]; h: number; k: number; d: number; hs: number; x: number }
export const SWAP = .56;
/** Where someone was a moment ago. */
function then(a: Actor, t: number) { const h = a.past; for (let i = h.length - 1; i > 0; i--) if (h[i - 1].t <= t) { const k = Math.min(1, (t - h[i - 1].t) / Math.max(1e-4, h[i].t - h[i - 1].t)); return { p: h[i - 1].p.clone().lerp(h[i].p, k), yaw: h[i].yaw, stance: h[i].stance, climbing: h[i].climbing }; } return h[0] ?? a; }
/** Trigger, bolt, magazine and aim timing: shared by the arena and by contracts. */
export function gunTick(a: Actor, dt: number, moving: boolean, emit: (e: Ev) => void, shoot: () => void) {
  const c = a.cmd; a.cool = Math.max(a.cool - dt, -dt); a.kick *= Math.exp(-dt * 7); if (a.bolt > 0) a.bolt = Math.max(0, a.bolt - dt); if (c.swap && a.slots.length > 1 && !a.swap && !a.climbing) { a.swap = SWAP; a.reload = 0; a.bolt = 0; } c.swap = false; if (a.swap > 0) { const h = a.swap > SWAP / 2; a.swap = Math.max(0, a.swap - dt); if (h && a.swap <= SWAP / 2) { a.slots[a.slot].ammo = a.ammo; a.slot = (a.slot + 1) % a.slots.length; a.w = a.slots[a.slot].w; a.ammo = a.slots[a.slot].ammo; a.cool = 0; a.aim = 0; } } const busy = moving || a.reload > 0 || a.swap > 0;
  a.aim = Math.max(0, Math.min(1, a.aim + (c.aim && !busy ? 1 : -1.35) * dt / (a.w.ads * a.mods.ads * (a.w.sight === 'scope' ? a.raise : 1))));
  if (a.reload > 0) { a.reload -= dt; if (a.reload <= 0) { a.reload = 0; a.ammo = a.mag; } } else if ((c.reload && a.ammo < a.mag || a.ammo <= 0) && a.cool <= 0 && !a.climbing && !a.swap) { a.reload = a.w.reload * a.mods.reload; emit({ k: 'reload', id: a.id }); }
  if (!c.fire) a.trigger = false; if (c.fire && (a.w.auto || !a.trigger) && a.cool <= 0 && a.reload <= 0 && a.ammo > 0 && !busy) { a.trigger = true; shoot(); }
}
/** The authoritative game. Knows nothing about drawing, sound or touch, so a phone can host it for others. */
export class Match {
  actors: Actor[] = []; bullets: Bullet[] = []; ev: Ev[] = []; drops: Drop[] = []; score = [0, 0]; t = 0; over = false; win = -1; wind = new T.Vector3(); private seed: number;
  constructor(public phys: Phys, public nav: Nav, public spawns: { a: number[][]; b: number[][] }, public o: MatchOpts) {
    this.seed = o.seed ?? 7; const n = o.size ?? (o.mode === 'tdm' ? 16 : 12), used = [...NAMES].sort(() => this.rnd() - .5);
    if (o.roster) { o.roster.forEach((r, i) => { const a = new Actor(i, r.n, r.t, r.l, r.w[0]); a.arm(r.w); a.human = !!r.h; a.kills = r.k; a.deaths = r.d; a.heads = r.hs; a.dead = !!r.x; a.remote = true; this.actors.push(a); }); for (const d of o.dropsAt ?? []) this.drops.push({ p: new T.Vector3(d[0], d[1], d[2]), on: false, t: 9e9 }); return; }
    o.humans.forEach((h, i) => { const a = new Actor(i, h.name, o.mode === 'ffa' ? i : h.team ?? 0, i % 3, h.w); Object.assign(a.mods, h.mods); a.sup = !!h.sup; a.arm([h.w, ...(h.w2 ? [h.w2] : [])]); a.human = true; a.remote = !!h.remote; if (!a.remote) a.mover = new Mover(phys); this.actors.push(a); });
    for (let i = this.actors.length; i < n; i++) { const team = o.mode === 'ffa' ? i : this.actors.filter(a => a.team === 0).length < n / 2 ? 0 : 1; const a = new Actor(i, used.pop() ?? 'Bot ' + i, team, Math.floor(this.rnd() * 3), o.guns[Math.floor(this.rnd() * o.guns.length)]); a.brain = new Brain(this, a, o.level); this.actors.push(a); }
    this.actors.forEach(a => this.spawn(a, true)); for (const f of [.33, .67]) { let best = -1, bs = -1; for (let k = 0; k < 160; k++) { const i = Math.floor(this.rnd() * nav.n), q = nav.see[i] / 255 + this.rnd() * .5 - Math.abs((nav.x(i) - phys.bounds[0]) / (phys.bounds[3] - phys.bounds[0]) - f) * 4; if (q > bs || best < 0) { bs = q; best = i; } } this.drops.push({ p: new T.Vector3(nav.x(best), nav.y[best], nav.z(best)), on: false, t: 20 + this.rnd() * 25 }); }
  }
  rnd() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 4294967296; } gauss() { return Math.sqrt(-2 * Math.log(this.rnd() + 1e-9)) * Math.cos(6.2832 * this.rnd()); }
  foe(a: Actor, b: Actor) { return a !== b && (this.o.mode === 'ffa' || a.team !== b.team); }
  protected spawn(a: Actor, first = false) { a.life++;
    const foes = this.actors.filter(b => this.foe(a, b) && !b.dead && b.hp > 0 && (b.p.x || b.p.z)); let best: number[] | null = null, bs = -1e9; const cand: number[][] = []; if (this.o.mode === 'tdm') { for (const [k, l] of [this.spawns.a, this.spawns.b].entries()) for (const s of l) cand.push([...s, k === a.team ? 14 : first ? -999 : 0]); } if (this.o.mode === 'ffa' || !first) for (let k = 0; k < 26; k++) { const i = Math.floor(this.rnd() * this.nav.n); cand.push([this.nav.x(i), this.nav.y[i], this.nav.z(i), this.rnd() * 6.28, this.o.mode === 'ffa' ? 0 : -6]); }
    for (const c of cand) { let q = c[4] + this.rnd() * 5; for (const f of foes) { const d = Math.hypot(f.p.x - c[0], f.p.z - c[2]); q += Math.min(d, 45) / 45 * 3; if (d < 14) q -= 25; if (d < 90 && !first && this.phys.clear(c[0], c[1] + 1.4, c[2], f.p.x, f.p.y + f.eye, f.p.z)) q -= 12; } for (const m of this.actors) if (m !== a && !m.dead && Math.hypot(m.p.x - c[0], m.p.z - c[2]) < 1.4 && Math.abs(m.p.y - c[1]) < 2) q -= 40; if (q > bs) { bs = q; best = c; } }
    const s = best!; if (this.o.mode === 'ffa' || s[4] <= 0) { let far = 0; for (let k = 0; k < 10; k++) { const y = s[3] + k * .628, h = this.phys.cast(s[0], s[1] + 1.4, s[2], -Math.sin(y), 0, -Math.cos(y), 40), d = h ? h.t : 40; if (d > far + 3) { far = d; s[3] = y; } } } if (a.mover) { a.mover.place(s[0], s[1], s[2], s[3]); a.p.copy(a.mover.p); } else { a.p.set(s[0], this.phys.floor(s[0], s[1] + 1, s[2], 4), s[2]); if (a.p.y < -1e8) a.p.y = s[1]; } a.yaw = s[3]; a.pitch = 0; a.cmd.yaw = s[3]; a.cmd.pitch = 0; a.cmd.stance = 'stand'; a.v.set(0, 0, 0); a.stance = 'stand'; a.eye = EYE.stand; a.climbing = false; a.hp = 100; a.armour = 0; a.dead = false; a.arm(a.slots.map(s => s.w.id)); a.reload = a.cool = a.bolt = 0; a.aim = 0; a.safe = 1.5; a.hurtT = 99; a.streak = 0; a.brain?.reset(); a.tp.copy(a.p); a.past.length = 0; this.ev.push({ k: 'spawn', id: a.id });
  }
  step(dt: number) {
    if (this.over) { this.t += dt; return; } this.t += dt;
    for (const a of this.actors) { if (a.dead) { a.respawn -= dt; if (a.respawn <= 0) this.spawn(a); continue; } if (a.brain) a.brain.think(dt); this.tick(a, dt); }
    if (this.actors.some(a => a.human && a.remote)) for (const a of this.actors) { a.past.push({ t: this.t, p: a.p.clone(), yaw: a.yaw, stance: a.stance, climbing: a.climbing }); if (a.past.length > 60) a.past.shift(); }
    this.fly(dt); for (const d of this.drops) { if (!d.on) { d.t -= dt; if (d.t <= 0) d.on = true; } else for (const a of this.actors) if (!a.dead && a.armour < 100 && Math.hypot(a.p.x - d.p.x, a.p.z - d.p.z) < 1.1 && Math.abs(a.p.y - d.p.y) < 1.5) { a.armour = 100; d.on = false; d.t = 55 + this.rnd() * 30; this.ev.push({ k: 'pickup', id: a.id, what: this.drops.indexOf(d) }); break; } }
    if (this.t > this.o.time) this.finish();
  }
  /** Take a bot out of a seat and give it to a person, or the other way round. */
  seat(a: Actor, name: string, guns: string[] | null) { a.name = name; a.human = !!guns; a.remote = !!guns; if (guns) { a.brain = null; a.arm(guns); a.tp.copy(a.p); a.life++; } else { a.mover = null; a.brain = new Brain(this, a, this.o.level); const f = this.phys.floor(a.p.x, a.p.y + 1, a.p.z, 8); if (f > -1e8) a.p.y = f; a.climbing = a.air = false; a.stance = 'stand'; a.eye = EYE.stand; } }
  /** A shot reported by another phone, judged against where everyone was on that screen. */
  remoteShot(a: Actor, w: Weapon, o: number[], aim: number[][], seenAt: number) { if (a.dead || this.over || !a.slots.some(s => s.w === w)) return; const back = Math.max(0, Math.min(.45, this.t - seenAt)); a.w = w; a.kick = 1; a.safe = 0; if (w.bolt) { a.bolt = w.bolt; this.ev.push({ k: 'bolt', id: a.id }); } let to = [0, 0, -1]; for (const [y, p] of aim.slice(0, w.pellets ?? 1)) { to = [-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)]; this.bullets.push({ x: o[0], y: o[1], z: o[2], vx: to[0] * w.vel, vy: to[1] * w.vel, vz: to[2] * w.vel, by: a, w, d: 0, near: new Set(), back }); } this.ev.push({ k: 'shot', id: a.id, w: w.id, from: o, to, sup: a.sup }); a.seen = this.t; for (const b of this.actors) b.brain?.hear(a); }
  fell(a: Actor, dmg: number) { this.hurt(a, a, Math.min(999, dmg), 'limb', 'fall', a.p, D.set(0, -1, 0)); }
  protected tick(a: Actor, dt: number) {
    if (a.remote) { a.tp.addScaledVector(a.v, dt); if (a.p.distanceToSquared(a.tp) > 9) a.p.copy(a.tp); else a.p.lerp(a.tp, 1 - Math.exp(-dt * 22)); a.kick *= Math.exp(-dt * 7); a.bolt = Math.max(0, a.bolt - dt); a.reload = Math.max(0, a.reload - dt); }
    const c = a.cmd, m = a.mover; if (m) { m.yaw = c.yaw; m.pitch = c.pitch; if (c.stance !== m.stance && !m.mantle) { if (c.stance === 'stand' || m.ground) m.setStance(c.stance); } m.step(dt, { x: c.mx, y: c.my, sprint: c.sprint && !c.aim && !c.fire && a.reload <= 0, jump: c.jump, slow: a.w.move * (c.aim ? .5 : 1) }); a.p.copy(m.p); a.v.copy(m.v); a.yaw = c.yaw; a.pitch = c.pitch; a.stance = m.stance; a.eye = m.eye; a.climbing = !!m.ladder || !!m.mantle; a.climb = m.climb; a.air = !m.ground; if (m.fell > 9.5) this.hurt(a, a, (m.fell - 9.5) * 16, 'limb', 'fall', a.p, D.set(0, -1, 0)); }
    if (a.p.y < this.phys.kill) { this.hurt(a, a, 999, 'limb', 'fall', a.p, D.set(0, -1, 0)); return; }
    a.hurtT += dt; a.safe -= dt; if (a.hurtT > 4.5 && a.hp < 100) a.hp = Math.min(100, a.hp + dt * 32);
    if (a.remote) return; gunTick(a, dt, a.climbing || (m ? m.sprinting : false), e => this.ev.push(e), () => this.shoot(a));
  }
  muzzle(a: Actor, out = new T.Vector3()) { return out.set(a.p.x, a.p.y + a.eye, a.p.z); }
  /** Set on a guest's phone: passes the shot on to the host. */
  tell: ((a: Actor, w: Weapon, o: number[], aim: number[][]) => void) | null = null;
  protected shoot(a: Actor) { const aim: number[][] = [];
    const w = a.w, sp = (w.spread[1] + (w.spread[0] - w.spread[1]) * Math.pow(1 - a.aim, 1.5)) * a.mods.spread * (a.stance === 'prone' ? .5 : a.stance === 'crouch' ? .75 : 1) * (1 + a.moving * .28 * (1 - a.aim * .4)) * (a.air ? 3 : 1); a.ammo--; a.cool = w.bolt ? w.bolt * a.mods.bolt : a.cool + 60 / w.rpm; if (w.bolt) { a.bolt = a.cool; this.ev.push({ k: 'bolt', id: a.id }); } a.safe = 0; a.shots++; a.kick = 1; const o = this.muzzle(a, A), n = w.pellets ?? 1; let to: number[] = [];
    for (let i = 0; i < n; i++) { const y = a.yaw + this.gauss() * sp, p = a.pitch + this.gauss() * sp, V = w.vel * a.mods.vel, b: Bullet = { x: o.x, y: o.y, z: o.z, vx: -Math.sin(y) * Math.cos(p) * V, vy: Math.sin(p) * V, vz: -Math.cos(y) * Math.cos(p) * V, by: a, w, d: 0, near: new Set() }; this.bullets.push(b); aim.push([y, p]); to = [b.vx / V, b.vy / V, b.vz / V]; } this.ev.push({ k: 'shot', id: a.id, w: w.id, from: [o.x, o.y, o.z], to, sup: a.sup }); this.tell?.(a, w, [o.x, o.y, o.z], aim); a.seen = a.sup ? a.seen : this.t; for (const b of this.actors) b.brain?.hear(a);
  }
  protected fly(dt: number) {
    for (let i = this.bullets.length - 1; i >= 0; i--) { const b = this.bullets[i]; let left = dt, gone = false; while (left > 1e-5 && !gone) { const h = Math.min(left, 1 / 240); left -= h; b.vy -= G0 * h; b.vx += this.wind.x * h; b.vz += this.wind.z * h; const V = Math.hypot(b.vx, b.vy, b.vz), L = V * h, o = A.set(b.x, b.y, b.z).clone(), d = new T.Vector3(b.vx / V, b.vy / V, b.vz / V); const wall = this.phys.cast(o.x, o.y, o.z, d.x, d.y, d.z, L); const reach = wall ? wall.t : L; let hit: Actor | null = null, part: Part = 'limb', bt = reach;
        for (const a of this.actors) { if (a.dead || a === b.by || !this.foe(b.by, a)) continue; const g = b.back ? then(a, this.t - b.back) : a, cx = g.p.x - o.x, cy = g.p.y + .9 - o.y, cz = g.p.z - o.z, t = Math.max(0, Math.min(reach, cx * d.x + cy * d.y + cz * d.z)), q = (cx - d.x * t) ** 2 + (cy - d.y * t) ** 2 + (cz - d.z * t) ** 2; if (q > 9) continue; if (!b.near.has(a.id) && a.mover) { b.near.add(a.id); this.ev.push({ k: 'near', id: a.id, p: [o.x + d.x * t, o.y + d.y * t, o.z + d.z * t] }); } if (a.brain) a.brain.scare(b.by); if (q > 2.6) continue; for (const x of hitboxes(g)) { const s = segHit(o, d, reach, x.a, x.b, x.r); if (s >= 0 && (s < bt - .001 || (hit === a && x.part === 'head' && s < bt + .25))) { hit = a; part = x.part; bt = s; } } }
        b.x = o.x + d.x * L; b.y = o.y + d.y * L; b.z = o.z + d.z * L; b.d += L; if (hit) { const at = o.clone().addScaledVector(d, bt), k: Record<Part, number> = { head: b.w.dmg[0], chest: b.w.dmg[1], limb: b.w.dmg[2] }; b.by.hits++; this.hurt(hit, b.by, k[part] * falloff(b.w, b.d), part, b.w.id, at, d); gone = true; } else if (wall) { this.ev.push({ k: 'impact', p: [wall.x, wall.y, wall.z], n: [wall.nx, wall.ny, wall.nz] }); gone = true; } else if (b.d > 1500) gone = true; }
      if (gone) this.bullets.splice(i, 1); }
  }
  protected hurt(a: Actor, by: Actor, dmg: number, part: Part, w: string, at: T.Vector3, dir: T.Vector3) {
    if (a.dead || (a.safe > 0 && by !== a)) return; const sniper = WEAPONS[w]?.cls === 'sniper' || WEAPONS[w]?.cls === 'dmr', arm = a.armour > 0; if (part === 'head' && sniper) dmg = 999; else if (arm && w !== 'fall') { const s = Math.min(a.armour, dmg * .75); a.armour -= s; dmg -= s; if (a.armour <= 0) this.ev.push({ k: 'break', id: a.id }); }
    a.hp -= dmg; a.hurtT = 0; a.lastBy = by.id; this.ev.push({ k: 'hit', id: a.id, by: by.id, part, dmg, p: [at.x, at.y, at.z], armour: arm }); a.brain?.hit(by); if (a.hp > 0) return;
    a.hp = 0; a.dead = true; a.deaths++; a.respawn = 4; if (by !== a) { by.kills++; by.streak++; by.best = Math.max(by.best, by.streak); if (part === 'head') by.heads++; if (this.o.mode === 'tdm') this.score[by.team]++; } else if (this.o.mode === 'ffa') a.kills = Math.max(0, a.kills - 1); this.ev.push({ k: 'kill', id: a.id, by: by.id, w, part, d: a.p.distanceTo(by.p), dir: [dir.x, dir.y, dir.z], at: [at.x, at.y, at.z] });
    if (this.o.mode === 'tdm' ? Math.max(...this.score) >= this.o.limit : by.kills >= this.o.limit) this.finish();
  }
  protected finish() { if (this.over) return; this.over = true; this.win = this.o.mode === 'tdm' ? (this.score[0] === this.score[1] ? -1 : this.score[0] > this.score[1] ? 0 : 1) : [...this.actors].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)[0].id; this.ev.push({ k: 'end', win: this.win }); }
}
