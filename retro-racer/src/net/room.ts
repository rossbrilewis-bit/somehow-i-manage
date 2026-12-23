import { lan, PORT, type LanApi } from './lan'; import { decode, encode, snapOf } from './wire'; import { receive } from '../sim/remote'; import { clamp, fmtTime } from '../sim/util';
import type { Sim } from '../sim/sim'; import type { Car } from '../sim/car'; import type { Entrant, RaceSim } from '../sim/race'; import type { DerbySim } from '../sim/derby'; import { driftResults, type DriftSim } from '../sim/drift'; import type { Setup } from '../ui/setup';

/** Bump whenever messages or the rules of the simulation change: both phones must match. */
export const PROTO = 1; export const MAX = 8;
export interface Member { id: number; name: string; col: number; wins: number; here: boolean }
/** Everything needed to build the same event on every phone. owner: member id, or -1 for a computer car (run by the host). */
export interface NetStart { k: 'race' | 'drift' | 'derby'; place: string; spec: string; laps: number; diff: number; banger: boolean; title: string; grid: (Entrant & { owner: number })[] }
export interface NetRow { name: string; a: string; v: string; id: number }
export interface Lobby { list: Member[]; set: Setup; racing: boolean }
export interface Found { ip: string; port: number; name: string; what: string; n: number; racing: boolean; old: boolean; at: number }
const cleanName = (s: unknown) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14) || 'Driver';

export class Room {
  me = 0; host = false; ip = ''; lobby: Lobby; phase: 'lobby' | 'load' | 'race' | 'done' = 'lobby'; rows: NetRow[] = []; lost = '';
  onChange = () => {}; onStart: ((s: NetStart) => void) | null = null; hold = true;
  private api: LanApi; private offs: { remove: () => void }[] = []; private heard = new Map<number, number>(); private rtt = new Map<number, number>(); private loaded = new Set<number>(); private seq = 0; private last = new Map<number, number>(); private cfg: NetStart | null = null; private sim: Sim | null = null; private timer = 0; private sendT = 0; private loadAt = 0; private firstDone = 0; private told = new Set<number>(); private idle = 0; private gone = false;
  constructor(public name: string, set: Setup, col: number) { this.api = lan()!; this.lobby = { list: [{ id: 0, name: cleanName(name), col, wins: 0, here: true }], set, racing: false }; }
  private async listen() {
    for (const [ev, fn] of [['open', (d: any) => this.heard.set(d.id, performance.now())], ['close', (d: any) => this.closed(d.id)], ['msg', (d: any) => { try { this.got(d.from, d.data); } catch (e) { console.warn('bad message', e); } }]] as const) this.offs.push(await this.api.addListener(ev, fn));
    this.timer = window.setInterval(() => this.beat(), 250);
  }
  async open() { this.host = true; await this.listen(); const r = await this.api.host({ info: this.info() }); this.ip = r.ip; }
  async join(ip: string, port: number) {
    await this.listen(); this.heard.set(0, performance.now()); const me = this.lobby.list[0]; const r = await this.api.join({ ip, port }); this.ip = ip; this.me = r.id; this.say(0, { t: 'hello', v: PROTO, name: me.name, col: me.col });
    await new Promise<void>((ok, no) => { const at = performance.now(), i = setInterval(() => { if (this.lost) { clearInterval(i); no(new Error(this.lost)); } else if (this.welcome) { clearInterval(i); ok(); } else if (performance.now() - at > 5000) { clearInterval(i); no(new Error('The host did not answer')); } }, 40); });
  }
  private welcome = false;
  leave() { if (this.gone) return; this.gone = true; clearInterval(this.timer); this.offs.forEach(o => o.remove()); if (!this.host) this.say(0, { t: 'bye' }); else this.say(-1, { t: 'shut' }); setTimeout(() => { if (current === this) { current = null; void this.api.stop(); } }, 120); }
  private say(to: number, m: object) { this.api.send({ to, data: JSON.stringify(m), fast: false }); }
  private quick(to: number, data: string) { this.api.send({ to, data, fast: true }); }
  private info() { return JSON.stringify({ v: PROTO, name: this.lobby.list[0].name, what: this.lobby.set.label, n: this.lobby.list.length, racing: this.lobby.racing }); }
  get mine() { return this.lobby.list.find(m => m.id === this.me); }

  // ---- Lobby
  setSetup(set: Setup) { this.lobby.set = set; this.share(); }
  setColour(col: number) { const m = this.mine; if (!m) return; m.col = col; if (this.host) this.share(); else this.say(0, { t: 'col', col }); this.onChange(); }
  private share() { this.say(-1, { t: 'lobby', ...this.lobby }); void this.api.setInfo({ info: this.info() }); this.onChange(); }
  private closed(id: number) {
    if (!this.host) { if (id === 0) this.fail('The host left the room'); return; }
    const m = this.lobby.list.find(q => q.id === id); this.lobby.list = this.lobby.list.filter(q => q.id !== id); this.heard.delete(id); this.rtt.delete(id); this.last.delete(id); if (!m) return;
    // The computer takes over the car so the race carries on.
    if (this.cfg) this.cfg.grid.forEach((e, i) => { if (e.owner !== id) return; e.owner = -1; if (!this.sim) return; const c = this.sim!.cars[i]; c.remote = false; c.human = false; c.ghost = undefined; if (this.sim!.kind === 'drift') { c.out = true; c.remote = true; } this.sim!.ev.push({ t: 'msg', text: m.name + ' left', tone: 'info' }); });
    this.share();
  }
  private fail(why: string) { if (this.lost || this.gone) return; this.lost = why; if (this.sim) this.sim.over = true; this.hold = false; this.onChange(); }
  private beat() {
    const now = performance.now(); if (this.gone) return;
    if (this.host) for (const m of this.lobby.list.slice(1)) { this.quick(m.id, 'P' + now.toFixed(1)); if (now - (this.heard.get(m.id) ?? now) > 12000) { void this.api.kick({ id: m.id }); this.closed(m.id); } }
    else if (now - (this.heard.get(0) ?? now) > 12000) this.fail('Lost contact with the host'); else this.quick(0, 'P' + now.toFixed(1));
    if (this.host && this.phase === 'load' && this.sim && (this.racers().every(id => id === 0 || this.loaded.has(id)) || now - this.loadAt > 20000)) { this.phase = 'race'; for (const id of this.racers()) if (id) this.say(id, { t: 'go' }); this.hold = false; }
    if (this.host && this.phase === 'race') this.judge(now);
  }
  private racers() { return this.cfg ? this.cfg.grid.map(e => e.owner).filter(o => o >= 0) : []; }
  private got(from: number, d: string) {
    const now = performance.now(); this.heard.set(from, now); const k = d[0];
    if (k === 'P') { this.quick(from, 'Q' + d.slice(1)); return; }
    if (k === 'Q') { const r = now - +d.slice(1); if (r >= 0 && r < 3000) { const o = this.rtt.get(from); this.rtt.set(from, o === undefined ? r : o + (r - o) * (r < o ? 0.5 : 0.1)); } return; }
    if (k === 'S') { this.cars(from, d.slice(1), now); return; }
    const m = JSON.parse(d); if (this.host) this.fromGuest(from, m); else this.fromHost(m);
  }
  private fromGuest(id: number, m: any) {
    if (m.t === 'hello') {
      if (m.v !== PROTO) { this.say(id, { t: 'no', why: 'You need the same version of the game as the host' }); setTimeout(() => void this.api.kick({ id }), 300); return; }
      if (this.lobby.list.length >= MAX || this.lobby.list.some(q => q.id === id)) return; let name = cleanName(m.name); for (let n = 2; this.lobby.list.some(q => q.name === name); n++) name = cleanName(m.name).slice(0, 12) + ' ' + n;
      this.lobby.list.push({ id, name, col: Math.abs(m.col | 0) % 24, wins: 0, here: true }); this.say(id, { t: 'hi', you: id }); this.share(); return;
    }
    const p = this.lobby.list.find(q => q.id === id); if (!p) return;
    if (m.t === 'col') { p.col = Math.abs(m.col | 0) % 24; this.share(); } else if (m.t === 'loaded') this.loaded.add(id); else if (m.t === 'bye') { void this.api.kick({ id }); this.closed(id); }
  }
  private fromHost(m: any) {
    if (m.t === 'hi') { this.me = m.you; this.welcome = true; } else if (m.t === 'no') this.fail(String(m.why)); else if (m.t === 'shut') this.fail('The host closed the room');
    else if (m.t === 'lobby') { this.lobby = { list: m.list, set: m.set, racing: m.racing }; this.onChange(); }
    else if (m.t === 'start') this.begin(m.cfg); else if (m.t === 'go') { this.phase = 'race'; if (this.sim) (this.sim as RaceSim).countdown -= (this.rtt.get(0) ?? 0) / 2000; this.hold = false; } else if (m.t === 'end') this.end(m.rows, m.list);
  }

  // ---- Race
  start(cfg: NetStart) { this.lobby.racing = true; this.share(); this.loaded.clear(); this.loadAt = performance.now(); for (const e of cfg.grid) if (e.owner > 0) this.say(e.owner, { t: 'start', cfg }); this.begin(cfg); }
  private begin(cfg: NetStart) { this.cfg = cfg; this.sim = null; this.phase = 'load'; this.hold = true; this.rows = []; this.firstDone = 0; this.told.clear(); this.last.clear(); this.seq = 0; this.idle = 0; this.onStart?.(cfg); }
  /** The event as this phone sees it: which car is ours, which are driven elsewhere. */
  grid(cfg: NetStart): Entrant[] { return cfg.grid.map(e => ({ ...e, player: e.owner === this.me, human: e.owner >= 0, remote: e.owner !== this.me && !(this.host && e.owner < 0) })); }
  attach(sim: Sim) { this.sim = sim; if (this.lost) { sim.over = true; return; } if (!this.host) this.say(0, { t: 'loaded' }); else this.cfg?.grid.forEach((e, i) => { const c = sim.cars[i]; if (e.owner < 0 && c.remote) { c.human = false; if (sim.kind === 'drift') c.out = true; else c.remote = false; } }); }
  /** Called every frame by the game loop. */
  frame(sim: Sim, dt: number, hud: (a: string, b: string) => void) {
    const now = performance.now(); if (this.hold) { if ((this.idle -= dt) <= 0) { this.idle = 1; hud('Get ready', 'Waiting for the other phones'); } return; }
    if (this.phase !== 'race') return; if ((this.sendT -= dt) <= 0) { this.sendT = Math.max(0, this.sendT + 1 / 30); this.push(sim, now); }
    const p = sim.player, done = !!p.finished || p.out; this.cfg!.grid.forEach((e, i) => { const c = sim.cars[i]; if (c === p || e.owner < 0 || this.told.has(i) || !c.finished || c.out) return; this.told.add(i); if (!done && sim.kind !== 'derby') sim.ev.push({ t: 'msg', text: c.name + ' is home', sub: '45 seconds to finish', tone: 'info' }); });
    if (done && (this.idle += dt) > 2.5) { this.idle = 1; hud(p.out && sim.kind !== 'drift' ? 'You are out' : sim.kind === 'race' ? `P${p.place}` : 'Finished', 'Waiting for the others'); }
  }
  private push(sim: Sim, now: number) {
    if (!this.host) { this.quick(0, 'S' + encode(++this.seq, [snapOf(sim.player, sim.cars.indexOf(sim.player))])); return; }
    const all = sim.cars.map((c, i) => { if (!c.remote) return snapOf(c, i); const g = c.ghost; return g ? { ...g.last, i, age: (now - g.at) / 1000 + g.last.age } : null; }).filter(s => !!s); const d = 'S' + encode(++this.seq, all);
    for (const id of new Set(this.racers())) if (id > 0) this.quick(id, d);
  }
  private cars(from: number, d: string, now: number) {
    if (!this.sim || !this.cfg) return; const m = decode(d); if (!m) return; const o = this.last.get(from); if (o !== undefined && ((m.seq - o) & 65535) > 32768) return; this.last.set(from, m.seq); const way = clamp((this.rtt.get(from) ?? 8) / 2000, 0, 0.15);
    for (const s of m.cars) { const c = this.sim.cars[s.i], e = this.cfg.grid[s.i]; if (!c || !e || !c.remote || (this.host && e.owner !== from)) continue; s.age += way; receive(c, s, s.age, now); }
  }
  /** Host: is it all over? */
  private judge(now: number) {
    const s = this.sim!; const hum: Car[] = this.cfg!.grid.map((e, i) => (e.owner >= 0 ? s.cars[i] : null)).filter(c => !!c); const fin = (c: Car) => !!c.finished || c.out;
    if (!this.firstDone && s.kind !== 'derby' && hum.some(c => c.finished && !c.out)) this.firstDone = now;
    const all = hum.every(fin), derbyEnd = s.kind === 'derby' && (s as DerbySim).ended; if (all || derbyEnd || (this.firstDone && now - this.firstDone > 45000)) { if (!this.doneAt) this.doneAt = now; if (now - this.doneAt > 3200) this.finish(); } else this.doneAt = 0;
  }
  private doneAt = 0;
  /** Host: call the result now. */
  finish() {
    if (!this.host || !this.sim || !this.cfg || this.phase === 'done') return; const s = this.sim, k = s.kind, idx = (c: Car) => s.cars.indexOf(c), res = k === 'race' ? (s as RaceSim).results() : k === 'derby' ? (s as DerbySim).results() : driftResults(s as DriftSim), t0 = res[0]?.time ?? 0;
    const rows: NetRow[] = res.map((x, i) => ({ id: this.cfg!.grid[idx(x.car)].owner, name: x.car.name, a: x.car.livery.a, v: k === 'drift' ? String(x.car.score) : x.out ? (k === 'derby' ? 'Wrecked' : 'Out') : k === 'derby' ? `${Math.round(x.car.hp * 100)}% left` : i === 0 ? fmtTime(x.time) : `+${(x.time - t0).toFixed(2)}` }));
    const best = rows.find(r => r.id >= 0), w = this.lobby.list.find(m => m.id === best?.id); if (w && this.lobby.list.length > 1) w.wins++; this.lobby.racing = false; for (const id of new Set(this.racers())) if (id > 0) this.say(id, { t: 'end', rows, list: this.lobby.list }); this.share(); this.end(rows, this.lobby.list);
  }
  private end(rows: NetRow[], list: Member[]) { this.rows = rows; this.lobby.list = list; this.lobby.racing = false; this.phase = 'done'; this.doneAt = 0; this.hold = false; if (this.sim) this.sim.over = true; this.sim = null; this.cfg = null; this.onChange(); }
}
export let current: Room | null = null;
export const setRoom = (r: Room | null) => (current = r);

/** Live list of rooms on this WiFi. Returns a function that stops looking. */
export function look(cb: (l: Found[]) => void) {
  const api = lan()!, map = new Map<string, Found>(); let off: { remove: () => void } | null = null, dead = false; const tell = () => cb([...map.values()]);
  void Promise.resolve(api.addListener('found', (d: { ip: string; port: number; info: string }) => { try { const i = JSON.parse(d.info); map.set(d.ip + ':' + d.port, { ip: d.ip, port: d.port, name: cleanName(i.name), what: String(i.what ?? '').slice(0, 60), n: +i.n || 1, racing: !!i.racing, old: i.v !== PROTO, at: performance.now() }); tell(); } catch { /* not ours */ } })).then(o => { off = o; if (dead) o.remove(); });
  void api.scan(); const t = setInterval(() => { let ch = false; for (const [k, f] of map) if (performance.now() - f.at > 5000) { map.delete(k); ch = true; } if (ch) tell(); }, 1000);
  return () => { dead = true; clearInterval(t); off?.remove(); void api.stopScan(); };
}
export { PORT };
