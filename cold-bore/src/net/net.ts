import * as T from 'three'; import { Match, type Actor, type Ev, type Mode, type Seat } from '../sim/match'; import { Mover, EYE, type Stance } from '../sim/mover'; import { PRIMARY, SIDEARMS, SNIPERS, WEAPONS } from '../sim/weapons'; import type { Phys } from '../sim/phys'; import type { Nav } from '../sim/nav'; import { MAPS } from '../game/stage'; import { save } from '../save'; import type { Link, Note } from './link';
/** Phones must agree on this to play together. */
export const PROTO = 1; const GUNS = Object.keys(WEAPONS), ST: Stance[] = ['stand', 'crouch', 'prone'], r = Math.round, now = () => performance.now() / 1000, num = (v: unknown, a = -1e4, b = 1e4) => { const n = Number(v); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : 0; };
export interface Rules { map: string; mode: Mode; all: boolean; level: number }
export interface Player { id: number; name: string; team: number }
export interface Room { rules: Rules; players: Player[]; you: number; playing: boolean }
/** Everything a guest needs to build the same match. */
export interface Go { rules: Rules; limit: number; time: number; roster: Seat[]; drops: number[][]; you: number; life: number; t: number }
interface Guest { id: number; name: string; team: number; w: string; w2: string; s: string; actor: number; ready: boolean; ok: boolean; heard: number }
export const clean = (s: unknown) => String(s ?? '').replace(/[<>&"'\u0000-\u001f]/g, '').trim().slice(0, 14) || 'Player';
/** What someone chose: any gun, a sidearm, and the rifle they use when only rifles are allowed. */
export interface Kit { w: string; w2: string; s: string }
const arm = (all: boolean, g: Kit) => all ? [PRIMARY.includes(g.w) ? g.w : 'karst', SIDEARMS.includes(g.w2) ? g.w2 : 'sidekick'] : [SNIPERS.includes(g.s) ? g.s : 'ranger'], kit = (m: any[]): Kit => ({ w: String(m[0]), w2: String(m[1]), s: String(m[2]) });
const flags = (a: Actor) => ST.indexOf(a.stance) | (a.climbing ? 4 : 0) | (a.air ? 8 : 0) | (a.dead ? 16 : 0);
/** The phone that runs the match. */
export class Host {
  kind = 'host' as const; guests: Guest[] = []; team = 0; playing = false; M: Match | null = null; private sent = 0; private beat = 0; private wait = 0; private cd = 0; private wasKills = -1;
  constructor(private l: Link, public rules: () => Rules, public changed: () => void) { l.host(this.card()); }
  private card() { const q = this.rules(); return JSON.stringify({ g: 'coldbore', v: PROTO, n: save.name, m: q.map, k: q.mode, a: q.all, c: this.guests.length + 1, p: this.playing }); }
  get room(): Room { return { rules: this.rules(), players: [{ id: 0, name: save.name, team: this.team }, ...this.guests.filter(g => g.ok).map(g => ({ id: g.id, name: g.name, team: g.team }))], you: 0, playing: this.playing }; }
  /** Tell everyone about the room as it stands. */
  tellRoom() { this.l.info(this.card()); const q = this.room; for (const g of this.guests) if (g.ok) this.l.send(g.id, JSON.stringify(['room', { ...q, you: g.id }])); this.changed(); }
  swap(id: number) { if (this.playing) return; if (id === 0) this.team ^= 1; else { const g = this.guests.find(q => q.id === id); if (g) g.team ^= 1; } this.tellRoom(); }
  pump() { for (const n of this.l.poll()) try { this.note(n); } catch (e) { console.error(e); } const t = now(); if (t - this.beat > 1) { this.beat = t; this.l.send(-1, '["beat"]'); for (const g of [...this.guests]) if (t - g.heard > 12) { this.l.drop(g.id); this.gone(g.id); } } }
  private gone(id: number) { const g = this.guests.find(q => q.id === id); if (!g) return; this.guests = this.guests.filter(q => q !== g); if (this.M && g.actor >= 0) { const a = this.M.actors[g.actor]; this.M.seat(a, a.name + ' (bot)', null); this.all(['name', a.id, a.name]); } this.tellRoom(); }
  private all(m: unknown[], keep = true) { const s = JSON.stringify(m); for (const g of this.guests) if (g.ok) this.l.send(g.id, s, keep); }
  private note(n: Note) {
    if (n.k === 'open') { if (this.guests.length >= 15) { this.l.drop(n.id); return; } this.guests.push({ id: n.id, name: 'Player', team: 0, w: 'ranger', w2: 'sidekick', s: 'ranger', actor: -1, ready: false, ok: false, heard: now() }); return; } if (n.k === 'shut') { this.gone(n.id); return; } if (n.k !== 'data') return; const g = this.guests.find(q => q.id === n.id); if (!g) return; g.heard = now(); const m = JSON.parse(n.s) as any[], M = this.M;
    if (m[0] === 'hi') { if (m[1] !== PROTO) { this.l.send(g.id, '["old"]'); return; } let name = clean(m[2]); const taken = new Set([save.name, ...this.guests.filter(q => q !== g).map(q => q.name)]); for (let i = 2; taken.has(name); i++) name = clean(m[2]).slice(0, 12) + ' ' + i; g.name = name; Object.assign(g, kit(m.slice(3))); const l = this.room.players, a = l.filter(p => p.team === 0).length; g.team = a <= l.length - a ? 0 : 1; g.ok = true; this.tellRoom(); if (M && this.playing && !M.over) this.late(g); return; }
    if (!g.ok) return; if (m[0] === 'gear') { Object.assign(g, kit(m.slice(1))); return; } if (m[0] === 'team') { this.swap(g.id); return; } if (!M || g.actor < 0) return; const a = M.actors[g.actor]; if (m[0] === 'ready') { g.ready = true; return; }
    if (m[0] === 'u') { if (num(m[1]) !== a.life || a.dead) return; g.ready = true; const q = m[2] as number[]; a.tp.set(num(q[0]) / 100, num(q[1]) / 100, num(q[2]) / 100); if (a.p.distanceToSquared(a.tp) > 400) a.p.copy(a.tp); a.yaw = a.cmd.yaw = num(q[3], -1e7, 1e7) / 1000; a.pitch = a.cmd.pitch = num(q[4]) / 1000; a.v.set(num(q[5]) / 10, num(q[6]) / 10, num(q[7]) / 10); const f = num(q[8]) | 0; a.stance = ST[f & 3] ?? 'stand'; a.eye = EYE[a.stance]; a.climbing = !!(f & 4); a.air = !!(f & 8); const w = WEAPONS[GUNS[num(q[9]) | 0]]; if (w && a.w !== w && a.slots.some(s => s.w === w)) { a.w = w; a.bolt = a.reload = 0; } a.aim = num(q[10], 0, 10) / 10; a.climb = num(q[11], -1e6, 1e6) / 10; }
    else if (m[0] === 'f') { const w = WEAPONS[GUNS[num(m[1]) | 0]], o = (m[3] as number[]).map(v => num(v) / 100), aim = (m[4] as number[][]).slice(0, 12).map(q => [num(q[0], -1e6, 1e6), num(q[1], -2, 2)]); if (w && Math.hypot(o[0] - a.tp.x, o[1] - a.tp.y - 1, o[2] - a.tp.z) < 4) M.remoteShot(a, w, o, aim, num(m[2], 0, 1e5)); } else if (m[0] === 'r') { a.reload = a.w.reload; M.ev.push({ k: 'reload', id: a.id }); } else if (m[0] === 'fall' && num(m[2]) === a.life) M.fell(a, num(m[1], 0, 999));
  }
  /** Team sheet for a new match: this phone first, then the guests. */
  humans(mine: { w: string; w2?: string }) { const all = this.rules().all; return [{ name: save.name, team: this.team, ...mine, mods: {} }, ...this.guests.filter(g => g.ok).map(g => { const [w, w2] = arm(all, g); return { name: g.name, team: g.team, w, w2, remote: true }; })]; }
  begin(M: Match) { this.M = M; this.playing = true; this.wait = 0; this.sent = 0; this.guests.filter(g => g.ok).forEach((g, i) => { g.actor = i + 1; g.ready = false; this.invite(g); }); this.tellRoom(); }
  private invite(g: Guest) { const M = this.M!, go: Go = { rules: this.rules(), limit: M.o.limit, time: M.o.time, you: g.actor, life: M.actors[g.actor].life, t: M.t, drops: M.drops.map(d => [d.p.x, d.p.y, d.p.z]), roster: M.actors.map(a => ({ n: a.name, t: a.team, l: a.look, w: a.slots.map(s => s.w.id), h: a.human ? 1 : 0, k: a.kills, d: a.deaths, hs: a.heads, x: a.dead ? 1 : 0 })) }; this.l.send(g.id, JSON.stringify(['go', go, this.spot(M.actors[g.actor])])); }
  private spot(a: Actor) { return [a.p.x, a.p.y, a.p.z, a.yaw, a.life].map(v => r(v * 1000) / 1000); }
  /** Someone arrived in the middle of it: they take over a bot. */
  private late(g: Guest) { const M = this.M!, tdm = M.o.mode === 'tdm', bots = M.actors.filter(a => !a.human), n = (t: number) => M.actors.filter(a => a.human && a.team === t).length, side = n(0) <= n(1) ? 0 : 1, a = (tdm && bots.find(q => q.team === side)) || bots[0]; if (!a) return; M.seat(a, g.name, arm(this.rules().all, g)); g.actor = a.id; g.team = tdm ? a.team : g.team; g.ready = false; a.safe = 20; this.all(['name', a.id, a.name, a.slots.map(s => s.w.id)]); this.invite(g); }
  /** Has everyone finished loading? Gives up on slow phones after a while. */
  held(dt: number) { return this.guests.some(g => g.ok && g.actor >= 0 && !g.ready) && (this.wait += dt) < 40; }
  out(M: Match, cd: number) {
    const e: unknown[] = []; for (const q of M.ev) if (q.k !== 'impact' && q.k !== 'near') e.push(q.k === 'spawn' ? { ...q, at: this.spot(M.actors[q.id]) } : q); if (e.length) this.all(['e', r(M.t * 1000), e.map(q => trim(q as Ev))]); const t = now(); if (t - this.sent < .048) return; this.sent = t; this.cd = cd; const tot = M.actors.reduce((n, a) => n + a.kills + a.deaths, 0); if (tot !== this.wasKills) { this.wasKills = tot; this.all(['k', M.actors.map(a => [a.kills, a.deaths, a.heads])]); }
    this.all(['s', r(M.t * 1000), r(this.cd * 10), M.score[0], M.score[1], M.drops.reduce((n, d, i) => n | (d.on ? 1 << i : 0), 0), M.actors.map(a => [r(a.p.x * 100), r(a.p.y * 100), r(a.p.z * 100), r(a.yaw * 1000), r(a.pitch * 1000), r(a.v.x * 10), r(a.v.z * 10), flags(a), GUNS.indexOf(a.w.id), r(a.aim * 10), r(a.climb * 10), r(a.hp), r(a.armour)])], false);
  }
  /** Back to the room after a match. */
  rest() { this.M = null; this.playing = false; this.guests.forEach(g => { g.actor = -1; }); this.tellRoom(); }
  close() { this.l.send(-1, '["bye"]'); setTimeout(() => this.l.close(), 150); this.M = null; }
}
const T3 = (v: number) => r(v * 1000) / 1000;
function trim(e: Ev) { const o: any = { ...e }; for (const k of ['from', 'to', 'p', 'dir', 'at']) if (Array.isArray(o[k])) o[k] = o[k].map(T3); if (o.dmg) o.dmg = r(o.dmg); if (o.d) o.d = r(o.d); return o; }
interface Snap { t: number; a: number[][] }
/** The host's match as seen from a guest's phone: own body runs here, everyone else is played back a moment late. */
export class Echo extends Match {
  me: Actor; private snaps: Snap[] = []; private off = 0; private jit = .02; private first = true; private wait: { t: number; e: any }[] = []; rt = 0; heard = now(); private lastU = 0; cd = 3;
  constructor(phys: Phys, nav: Nav, go: Go, spot: number[], private say: (m: unknown[], keep?: boolean) => void) { super(phys, nav, { a: [], b: [] }, { mode: go.rules.mode, limit: go.limit, time: go.time, level: go.rules.level, guns: [], humans: [], roster: go.roster, dropsAt: go.drops }); this.t = go.t; this.me = this.actors[go.you]; this.me.remote = false; this.me.mover = new Mover(phys); this.rise(spot); this.tell = (a, w, o, aim) => say(['f', GUNS.indexOf(w.id), T3(this.rt), o.map(v => r(v * 100)), aim.map(q => q.map(v => r(v * 1e5) / 1e5))]); }
  private rise(s: number[]) { const a = this.me; a.mover!.place(s[0], s[1], s[2], s[3]); a.p.copy(a.mover!.p); a.yaw = a.cmd.yaw = s[3]; a.pitch = a.cmd.pitch = 0; a.cmd.stance = a.stance = 'stand'; a.eye = EYE.stand; a.v.set(0, 0, 0); a.climbing = false; a.hp = 100; a.armour = 0; a.life = s[4]; a.arm(a.slots.map(q => q.w.id)); a.reload = a.cool = a.bolt = a.aim = 0; a.dead = false; }
  feed(m: any[]) {
    this.heard = now(); if (m[0] === 's') { const t = m[1] / 1000, o = t - now(); if (this.first || Math.abs(o - this.off) > .6) { this.off = o; this.first = false; } this.jit += (Math.abs(o - this.off) - this.jit) * .06; this.off += (o - this.off) * .08; this.cd = m[2] / 10; this.score = [m[3], m[4]]; this.drops.forEach((d, i) => { d.on = !!(m[5] & 1 << i); }); this.snaps.push({ t, a: m[6] }); if (this.snaps.length > 40) this.snaps.shift(); const q = m[6][this.me.id]; if (q && !this.me.dead) { this.me.hp = q[11]; this.me.armour = q[12]; } }
    else if (m[0] === 'e') for (const e of m[2]) { const mine = e.id === this.me.id || e.by === this.me.id || e.k === 'end'; this.wait.push({ t: mine ? -1 : m[1] / 1000, e }); } else if (m[0] === 'k') m[1].forEach((q: number[], i: number) => { const a = this.actors[i]; if (a) [a.kills, a.deaths, a.heads] = q; }); else if (m[0] === 'name') { const a = this.actors[m[1]]; if (a) { a.name = m[2]; if (m[3]) a.arm(m[3]); } }
  }
  /** Everyone else, placed where they were `lag` ago. */
  sync(dt: number) {
    const lag = Math.max(.09, Math.min(.28, .06 + this.jit * 2.5)), T1 = now() + this.off; this.t = Math.max(0, T1); this.rt = T1 - lag; const s = this.snaps; let i = s.length - 1; while (i > 0 && s[i].t > this.rt) i--; const A = s[i], B = s[i + 1] ?? A; if (!A) return; const k = B === A ? 0 : Math.max(0, Math.min(1, (this.rt - A.t) / (B.t - A.t))), late = B === A ? Math.min(.15, Math.max(0, this.rt - A.t)) : 0;
    for (const a of this.actors) { if (a === this.me) continue; const p = A.a[a.id], q = B.a[a.id]; if (!p || !q) continue; const jump = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 400, u = jump ? 1 : k, L = (n: number) => p[n] + (q[n] - p[n]) * u; if (!a.dead) { a.p.set(L(0) / 100 + q[5] / 10 * late, L(1) / 100, L(2) / 100 + q[6] / 10 * late); let dy = q[3] - p[3]; dy -= Math.round(dy / 6283.185) * 6283.185; a.yaw = (p[3] + dy * u) / 1000; a.pitch = L(4) / 1000; a.v.set(L(5) / 10, 0, L(6) / 10); const f = q[7]; a.stance = ST[f & 3]; a.eye = EYE[a.stance]; a.climbing = !!(f & 4); a.air = !!(f & 8); a.aim = L(9) / 10; a.climb = L(10) / 10; const w = WEAPONS[GUNS[q[8]]]; if (w) a.w = w; } a.hp = q[11]; a.armour = q[12]; a.kick *= Math.exp(-dt * 7); a.bolt = Math.max(0, a.bolt - dt); a.reload = Math.max(0, a.reload - dt); }
    const go = this.wait.filter(w => w.t <= this.rt); if (go.length) { this.wait = this.wait.filter(w => w.t > this.rt); for (const w of go) this.play(w.e); }
  }
  private play(e: any) {
    const a = this.actors[e.id]; if (!a && e.k !== 'end') return; if (e.k === 'shot') { if (a === this.me) return; const w = WEAPONS[e.w]; if (!w) return; a.kick = 1; if (!e.sup) a.seen = this.t; for (let i = 0; i < Math.min(4, w.pellets ?? 1); i++) { const s = i ? .03 : 0, j = () => (Math.random() - .5) * s; this.bullets.push({ x: e.from[0], y: e.from[1], z: e.from[2], vx: (e.to[0] + j()) * w.vel, vy: (e.to[1] + j()) * w.vel, vz: (e.to[2] + j()) * w.vel, by: a, w, d: 0, near: new Set() }); } }
    else if (e.k === 'bolt') { if (a === this.me) return; a.bolt = a.w.bolt; } else if (e.k === 'reload') { if (a === this.me) return; a.reload = a.w.reload; } else if (e.k === 'kill') { a.dead = true; a.hp = 0; } else if (e.k === 'spawn') { if (a === this.me) this.rise(e.at); else { a.dead = false; a.p.set(e.at[0], e.at[1], e.at[2]); a.yaw = e.at[3]; a.reload = a.bolt = 0; } } else if (e.k === 'end') { this.over = true; this.win = e.win; } this.ev.push(e as Ev);
  }
  step(dt: number) { this.sync(dt); if (this.over) return; if (!this.me.dead) { const n = this.ev.length; this.tick(this.me, dt); for (let i = n; i < this.ev.length; i++) if (this.ev[i].k === 'reload' && (this.ev[i] as any).id === this.me.id) this.say(['r']); } this.fly(dt); this.report(); }
  /** Health, death and scores belong to the host. */
  protected hurt(a: Actor, by: Actor, dmg: number, _p: unknown, w: string) { if (a === this.me && by === a && w === 'fall') this.say(['fall', r(dmg), a.life]); }
  protected finish() { /* the host decides */ }
  report() { const t = now(), a = this.me; if (t - this.lastU < .031 || a.dead) return; this.lastU = t; this.say(['u', a.life, [r(a.p.x * 100), r(a.p.y * 100), r(a.p.z * 100), r(a.yaw * 1000), r(a.pitch * 1000), r(a.v.x * 10), r(a.v.y * 10), r(a.v.z * 10), flags(a), GUNS.indexOf(a.w.id), r(a.aim * 10), r(a.climb * 10)]], false); }
}
/** A phone that joined someone else's match. */
export class Visitor {
  kind = 'guest' as const; room: Room | null = null; go: Go | null = null; spot: number[] = []; M: Echo | null = null; lost = ''; private beat = 0; private heard = now(); private early: any[][] = [];
  constructor(private l: Link, public address: string, private gear: () => Kit, public changed: () => void, public called: () => void) { l.join(address); }
  private say = (m: unknown[], keep = true) => this.l.send(0, JSON.stringify(m), keep);
  pump() { for (const n of this.l.poll()) try { this.note(n); } catch (e) { console.error(e); } const t = now(); if (t - this.beat > 1) { this.beat = t; if (this.room) this.say(['beat']); if (t - this.heard > 12) this.end(this.room ? 'Lost contact with the host.' : 'Nobody answered at that address.'); } }
  /** Seconds since the host was last heard from. */
  get quiet() { return now() - this.heard; }
  private end(t: string) { if (this.lost) return; this.lost = t; this.l.close(); this.changed(); }
  private note(n: Note) {
    this.heard = now(); if (n.k === 'open') { const g = this.gear(); this.say(['hi', PROTO, save.name, g.w, g.w2, g.s]); return; } if (n.k === 'shut') { this.end('The host closed the game.'); return; } if (n.k === 'fail') { this.end('Could not reach that phone. Check you are both on the same Wi-Fi.'); return; } if (n.k !== 'data') return; const m = JSON.parse(n.s) as any[];
    if (m[0] === 'room') { const q = m[1] as Room; if (!MAPS[q.rules?.map]) return; this.room = q; this.changed(); } else if (m[0] === 'go') { if (!MAPS[m[1]?.rules?.map]) return; this.go = m[1]; this.spot = m[2]; this.M = null; this.early = []; this.called(); } else if (m[0] === 'old') this.end('You have different versions of Cold Bore. Install the same one on both phones.'); else if (m[0] === 'bye') this.end('The host closed the game.'); else if (this.M) this.M.feed(m); else if (this.go && m[0] !== 's' && m[0] !== 'beat') this.early.push(m);
  }
  match(phys: Phys, nav: Nav) { const M = (this.M = new Echo(phys, nav, this.go!, this.spot, this.say)); for (const m of this.early) M.feed(m); this.early = []; return M; }
  ready() { this.say(['ready']); } sendGear() { const g = this.gear(); this.say(['gear', g.w, g.w2, g.s]); } swap() { this.say(['team']); } rest() { this.M = null; this.go = null; } close() { this.l.close(); this.M = null; }
}
export type Net = Host | Visitor;
