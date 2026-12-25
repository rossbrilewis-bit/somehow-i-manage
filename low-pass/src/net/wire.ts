// What goes over the air while you fly, as short lines of numbers.
//   P  one guest's own plane, 30 times a second, to the host
//   S  every plane as the host has it, 20 times a second, to every guest, in two halves so each fits one packet
// Shots landing, missiles leaving and planes going down go as JSON over the reliable link, because each one matters.
import type { Flyer } from '../sim/flyer';
import type { Ev, EvKind, Sim } from '../sim/sim';
const n1 = (v: number) => Math.round(v * 10), n3 = (v: number) => Math.round(v * 1000), TR = ['', 'roll', 'flip'] as const, PH = ['grid', 'fly', 'done'] as const;
const NUM = 23;
const body = (f: Flyer) => [n1(f.x), n1(f.y), n1(f.z), n3(f.yaw), n3(f.pitch), n3(f.roll), n1(f.vx), n1(f.vy), n1(f.vz), n3(f.turning), +f.burning + 2 * +f.firing + 4 * +f.braking + 8 * +(f.down > 0) + 16 * +(f.flareT > 0), TR.indexOf(f.trick), Math.round(f.tt * 100), f.dir, Math.round(f.hp), n1(f.far), f.lap, Math.round(f.done * 1000), Math.round(f.best * 1000), Math.round(f.ghost * 100), f.kills, f.deaths, +f.out * 100 + f.place];
export const packMe = (f: Flyer, n: number, time: number) => 'P' + [n, Math.round(time * 1000), ...body(f)].join();
export function packAll(S: Sim, half: 0 | 1) { const k = Math.ceil(S.men.length / 2), o = [S.tick, S.men.length, PH.indexOf(S.phase), Math.round(S.t * 1000), Math.round(S.time * 1000), Math.round(S.clock * 100), S.score[0], S.score[1], S.winner, +S.won]; for (const f of S.men.slice(half * k, half * k + k)) o.push(...body(f)); return 'S' + half + o.join(); }
/** Put news about a plane into it. `late` is how old the news is, in seconds. The host's word on kills and places wins; everything else is the owner's. */
function setBody(f: Flyer, a: number[], i: number, late: number, host: boolean) {
  const g = (k: number) => a[i + k]; f.vx = g(6) / 10; f.vy = g(7) / 10; f.vz = g(8) / 10; f.turning = g(9) / 1000; f.x = g(0) / 10 + f.vx * late; f.y = g(1) / 10 + f.vy * late; f.z = g(2) / 10 + f.vz * late; f.yaw = g(3) / 1000 - f.turning * late; f.pitch = g(4) / 1000; f.roll = g(5) / 1000; f.v = Math.hypot(f.vx, f.vy, f.vz); const b = g(10); f.burning = !!(b & 1); f.firing = !!(b & 2); f.braking = !!(b & 4); f.flareT = b & 16 ? 0.5 : 0; const dn = !!(b & 8); if (dn) f.down = Math.max(f.down, 0.5); else f.down = 0; f.trick = TR[g(11)] ?? ''; f.tt = g(12) / 100 + (f.trick ? late : 0); f.dir = g(13); f.hp = g(14); f.far = g(15) / 10; f.lap = g(16); if (g(17)) f.done = g(17) / 1000; f.best = g(18) / 1000; f.ghost = g(19) / 100; f.shake = 0; if (host) standing(f, a, i);
}
function standing(f: Flyer, a: number[], i: number) { f.kills = a[i + 20]; f.deaths = a[i + 21]; const p = a[i + 22]; f.out = p >= 100; f.place = p % 100; }
const nums = (s: string, at: number) => s.slice(at).split(',').map(Number);
export interface Seen { t: number }
/** Host: a guest's word about its own plane. Old news is dropped. */
export function takeMe(f: Flyer, s: string, seen: Seen, late: number) { const a = nums(s, 1); if (a.length !== NUM + 2 || a.some(v => !isFinite(v)) || a[0] <= seen.t || f.local || f.out) return false; seen.t = a[0]; setBody(f, a, 2, late, false); return true; }
/** Guest: the host's picture. Your own plane stays as you have it, apart from the score. */
export function takeAll(S: Sim, s: string, late: number, seen: Seen[]): boolean {
  const half = +s[1], a = nums(s, 2), N = a[1], k = Math.ceil(N / 2), from = half * k, cnt = Math.min(k, N - from); if (N !== S.men.length || a.length !== 10 + cnt * NUM || a.some(v => !isFinite(v)) || a[0] <= seen[half].t) return false; const newest = a[0] > Math.max(seen[0].t, seen[1].t); seen[half].t = a[0];
  if (newest) { const ph = PH[a[2]]; if (ph !== 'grid' || S.phase === 'grid') { S.phase = ph; S.t = a[3] / 1000 + late; } S.time = a[4] / 1000 + (ph === 'fly' ? late : 0); S.clock = a[5] / 100; S.score = [a[6], a[7]]; S.winner = a[8]; S.won = !!a[9]; }
  for (let i = 0; i < cnt; i++) { const f = S.men[from + i], j = 10 + i * NUM; if (f.local) standing(f, a, j); else setBody(f, a, j, late, true); } return true;
}
/** things every phone should see or hear, sent by whichever phone decided them */
const NEWS = new Set<EvKind>(['launch', 'boom', 'down', 'flare', 'pick', 'out', 'finish', 'done', 'pop', 'mach']);
export const isNews = (e: Ev) => NEWS.has(e.k) && (e.k !== 'boom' || e.a === 1);
export const packEv = (e: Ev) => [e.k, e.who, e.by, +e.x.toFixed(1), +e.y.toFixed(1), +e.z.toFixed(1), +e.v.toFixed(3), +e.a.toFixed(3)];
export const readEv = (l: unknown): Ev | null => { if (!Array.isArray(l) || l.length !== 8 || !NEWS.has(l[0]) || l.slice(1).some(v => typeof v !== 'number' || !isFinite(v))) return null; const [k, who, by, x, y, z, v, a] = l; return { k, who, by, x, y, z, v, a }; };
/** Put news from another phone into this phone's copy of the fight. False if it is about something we decide ourselves, or already know. */
export function hear(S: Sim, e: Ev): boolean {
  const f = S.men[e.who]; if (f?.local && e.k !== 'done' && e.k !== 'out') return false;
  switch (e.k) {
    case 'launch': if (!f || S.missiles.some(m => m.id === e.v)) return false; S.launch(e.v, f, e.by); f.ammo = Math.max(0, f.ammo - 1); break;
    case 'boom': { const m = S.missiles.find(q => q.id === e.v); if (!m) return false; S.missiles = S.missiles.filter(q => q !== m); break; }
    case 'down': if (!f) return false; f.deaths++; f.firing = false; f.down = Math.max(f.down, 0.5); S.credit(f.id, e.by); break;
    case 'flare': if (!f) return false; f.flareT = 1.3; S.dazzle(f, 700); break; case 'pick': if (!f || !S.picks[e.v]) return false; S.loot(f, e.v); break; case 'pop': S.popped.set(e.a, S.time + 6); break;
    case 'finish': if (!f) return false; f.done = e.v; break; case 'out': if (!f) return false; f.out = true; f.place = e.v; f.firing = false; break; case 'done': if (S.phase === 'done' && S.winner === e.who) return false; S.phase = 'done'; S.t = 0; S.winner = e.who; break;
  } return true;
}
export interface Link { host: boolean; fast(s: string, to?: number): void; tell(m: object, to?: number): void; ready(): void }
/** One phone's end of a flight: what it sends after each tick, and what it does with what it hears. Tests run this same code over a bad pretend network. */
export class Talk {
  private news: Ev[] = []; private seen = new Map<number, Seen>(); private all: Seen[] = [{ t: -1 }, { t: -1 }]; /** own-plane packets, counted by themselves: sharing this with anything else once stopped them going out */ sent = 0;
  constructor(private S: Sim, private me: Flyer, private link: Link, /** wraps any change to the planes, so the picture can slide instead of jump */ private eased: (f: () => void) => void = f => f()) { S.claim = c => this.claim(c); }
  /** something happened here; tell the others if they should know */
  note(e: Ev) { if (isNews(e)) this.news.push({ ...e }); }
  /** harm to a plane another phone looks after */
  private claim(c: { who: number; by: number; dmg: number; m: number }) { const to = this.S.men[c.who]?.e.phone; if (to !== undefined) this.link.tell({ t: 'claim', ...c }, this.link.host ? to : 0); }
  after() { const { S, link: L, me } = this; if (this.news.length) { L.tell({ t: 'ev', l: this.news.map(packEv) }); this.news = []; } if (L.host) { if (S.tick % 3 === 0) { L.fast(packAll(S, 0)); if (S.men.length > 1) L.fast(packAll(S, 1)); } } else if (!me.out && ++this.sent % 2 === 0) L.fast(packMe(me, this.sent, S.time)); }
  receive(from: number, s: string, happen: (e: Ev) => void) {
    const { S, link: L } = this; if (s[0] === 'P') { const f = L.host ? S.men.find(q => q.e.phone === from) : null; if (!f) return; let w = this.seen.get(from); if (!w) this.seen.set(from, (w = { t: -1 })); this.eased(() => takeMe(f, s, w!, 0.02)); return; } if (s[0] === 'S') { if (!L.host) this.eased(() => takeAll(S, s, 0.03, this.all)); return; }
    let m: any; try { m = JSON.parse(s); } catch { return; } if (m.t === 'claim') { const f = S.men[m.who]; if (!f || !(m.dmg > 0 && m.dmg < 200) || !S.men[m.by]) return; if (f.local) S.take(f, m.dmg, m.by, m.m ? 1 : 0); else if (L.host) this.claim({ who: m.who, by: m.by, dmg: m.dmg, m: m.m }); return; }
    if (m.t !== 'ev' || !Array.isArray(m.l)) return; const l = (m.l as unknown[]).map(readEv).filter((e): e is Ev => !!e && (!L.host || (e.k !== 'done' && e.k !== 'out'))); if (L.host && l.length) L.tell({ t: 'ev', l: l.map(packEv) }); for (const e of l) if (hear(S, e)) happen(e);
  }
}
