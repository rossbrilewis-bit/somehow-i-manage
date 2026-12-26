// The room: finding it, who is in it, what they drive, starting together, and getting back in after losing the connection. Up to eight phones, one of them hosting. From Low Pass, with its fixes.
import type { Sky } from '../gfx/light';
import type { Entry } from '../sim/race';
import { SPECS, STOCK, type Tune } from '../sim/specs';
import { codeOf, ipOf, lan, PORT, web } from './lan';
export interface Pick { name: string; car: string; paint: number; stripe: number; tune: Tune }
export interface Guest extends Pick { id: number; heard: number; ready: boolean; /** stays the same when a phone comes back under another number */ key: string; /** which car on the grid is theirs */ seat: number; /** when the connection went, or 0 */ away: number }
export interface Rules { course: string; rev: boolean; laps: number; sky: Sky; /** computer drivers fill the grid */ fill: boolean; level: number; /** everybody's car without upgrades */ fair: boolean; hurt: 0 | 1 | 2 }
export interface Found { ip: string; port: number; name: string; what: string; full: boolean; at: number }
export interface Start { t: 'start'; men: Entry[]; rules: Rules; seed: number }
export const VER = 1, ROOM = 8, GRACE = 30000;
export class Room {
  host = false; open = false; /** this phone's number: 0 is the host */ id = 0; hostName = ''; rules: Rules = { course: 'cedar', rev: false, laps: 2, sky: 'mist', fill: true, level: 1, fair: true, hurt: 2 }; me: Pick = { name: 'Driver', car: 'vela', paint: 0, stripe: -1, tune: { ...STOCK } }; guests: Guest[] = []; ip = ''; err = ''; found: Found[] = []; searching = false; busy = false; playing = false; /** a guest whose connection has dropped in a race, trying to get back */ broken = false; readonly key = Math.random().toString(36).slice(2, 10); private heard = 0; private beat: ReturnType<typeof setInterval> | null = null; private wired = false; private readyAt = 0; private went = false; private mine = false; private at = { ip: '', port: PORT };
  onChange: () => void = () => {}; onStart: (s: Start) => void = () => {}; onLost: (why: string) => void = () => {}; onGo: () => void = () => {}; onLeft: (seat: number, name: string) => void = () => {}; /** race traffic. `seat` is whose it is, for the host */ onPlay: (seat: number, s: string) => void = () => {}; onAgain: (back: boolean, name: string) => void = () => {};
  get can() { return !!lan(); } get code() { return codeOf(this.ip); }
  /** everybody in the room, the host first */
  get all(): (Pick & { id: number })[] { return this.host ? [{ ...this.me, id: 0 }, ...this.guests] : this.guests; }
  private wire() {
    if (this.wired) return; const l = lan(); if (!l) return; this.wired = true; void l.addListener('open', () => 0); void l.addListener('close', d => { if (!this.open) return; if (this.host) { const g = this.guests.find(q => q.id === d.id); if (g && this.playing && this.went) this.lose(g); else this.dropGuest(d.id); } else if (this.playing && this.went) void this.retry(); else this.gone('The room has closed.'); }); void l.addListener('msg', d => this.msg(d.from, d.data));
    void l.addListener('found', d => { try { const i = JSON.parse(d.info); if (i.v !== VER) return; const f: Found = { ip: d.ip, port: d.port, name: String(i.name).slice(0, 16), what: String(i.what).slice(0, 30), full: !!i.full, at: Date.now() }, k = this.found.findIndex(q => q.ip === f.ip && q.port === f.port); if (k >= 0) this.found[k] = f; else this.found.push(f); this.onChange(); } catch { /* somebody else's game */ } });
  }
  private info() { const n = this.guests.length + 1; return JSON.stringify({ v: VER, name: this.me.name, what: this.playing ? 'Racing now' : n >= ROOM ? 'Full' : `${n} of ${ROOM} in`, full: this.playing || n >= ROOM }); }
  search() { this.wire(); if (this.searching) return; this.searching = true; this.found = []; void lan()?.scan(); void lan()?.address().then(a => { if (!this.open) this.ip = a.ip; this.onChange(); }); this.beat ??= setInterval(() => this.tick(), 1000); }
  stopSearch() { if (this.searching) { this.searching = false; void lan()?.stopScan(); } }
  /** Counts up whenever a room is opened, joined or left, so an answer that comes late can tell it is no longer wanted. */
  private turn = 0; private ending: ReturnType<typeof setTimeout> | undefined; port = 0; /** what the phone itself said when joining failed, and how long it took */ why = ''; took = 0;
  /** a new room is starting: the last one's late closing must not close this one (opening and joining both close the old one themselves) */
  private fresh() { clearTimeout(this.ending); this.busy = true; this.err = this.why = ''; return ++this.turn; }
  async create() { this.wire(); const n = this.fresh(); this.guests = []; this.onChange(); try { const r = await lan()!.host({ info: this.info() }); if (n !== this.turn) return; this.ip = r.ip; this.port = r.port; this.host = true; this.open = true; this.id = 0; this.hostName = this.me.name; this.stopSearch(); this.begin(); } catch (e) { if (n !== this.turn) return; this.why = String((e as Error).message ?? e); this.err = `Could not open a room. ${this.why}`; } this.busy = false; this.onChange(); }
  joinCode(code: string) { const ip = ipOf(code, this.ip); if (!ip) { this.err = web() || this.ip ? 'That is not a room code. It is four letters, on the host’s screen.' : 'This phone is not on WiFi.'; this.onChange(); return; } /* the usual port may have been taken when they opened it: the phone they shout from says which it is */ const f = this.found.find(q => q.ip === ip); return this.join(ip, f?.port); }
  async join(ip: string, port = PORT) { this.wire(); const n = this.fresh(), t = Date.now(); this.at = { ip: ip.trim(), port }; this.onChange(); try { const r = await lan()!.join(this.at); if (n !== this.turn) return; this.took = Date.now() - t; this.host = false; this.id = r.id; this.open = true; this.guests = []; this.stopSearch(); this.begin(); this.tell({ t: 'hello', v: VER, me: this.me, key: this.key }); } catch (e) { if (n !== this.turn) return; this.took = Date.now() - t; this.why = String((e as Error).message ?? e); this.err = web() ? this.why : 'Could not reach that phone. Check you are both on the same WiFi.'; } this.busy = false; this.onChange(); }
  private begin() { this.heard = Date.now(); this.playing = false; this.broken = false; this.beat ??= setInterval(() => this.tick(), 1000); }
  /** a guest in a race: keep knocking until the host lets us back in */
  private async retry() { if (this.broken) return; this.broken = true; const n = ++this.turn, t0 = Date.now(); this.onAgain(false, this.hostName); while (n === this.turn && this.open && Date.now() - t0 < GRACE) { try { const r = await lan()!.join(this.at); if (n !== this.turn) return; this.id = r.id; this.heard = Date.now(); this.broken = false; this.tell({ t: 'back', v: VER, key: this.key }); return; } catch (e) { this.why = String((e as Error).message ?? e); await new Promise(ok => setTimeout(ok, 1200)); } } if (n === this.turn && this.open) this.gone('Lost touch with the host.'); }
  /** the host has lost a guest in a race: keep their place for a while. Their car is looked after by net/wire.ts */
  private lose(g: Guest) { if (g.away) return; g.away = Date.now(); this.onAgain(false, g.name); this.onChange(); }
  /** a phone that is loading a course may go quiet for a while */
  private get wait() { return this.playing && !(this.went && this.mine) ? 45000 : 9000; }
  private tick() { const n = Date.now(), k = this.found.length; this.found = this.found.filter(f => n - f.at < 6000); if (k !== this.found.length) this.onChange(); if (!this.open) return; this.tell({ t: 'here' }); if (this.host) { for (const g of [...this.guests]) { if (g.away ? n - g.away > GRACE : n - g.heard > (this.playing && !g.ready ? 45000 : this.wait)) { if (!g.away && this.playing && this.went) { void lan()?.kick({ id: g.id }); this.lose(g); } else { void lan()?.kick({ id: g.id }); this.dropGuest(g.id); } } } if (this.readyAt && !this.went && this.mine && n - this.readyAt > 25000) this.go(); } else if (!this.broken && n - this.heard > this.wait) { if (this.playing && this.went) void this.retry(); else this.gone('Lost touch with the host.'); } }
  /** reliable. The host tells everybody, or one guest; a guest tells the host */
  tell(m: object, to = this.host ? -1 : 0) { void lan()?.send({ to, data: JSON.stringify(m), fast: false }); }
  fast(s: string, to = this.host ? -1 : 0) { void lan()?.send({ to, data: s, fast: true }); }
  private dropGuest(id: number) { const g = this.guests.find(q => q.id === id); if (!g) return; this.guests = this.guests.filter(q => q !== g); this.share(); if (this.playing) this.onLeft(g.seat, g.name); this.readied(); this.onChange(); }
  private gone(why: string) { const was = this.open; this.leave(false); if (was) this.onLost(why); this.onChange(); }
  leave(say = true) { if (say && this.open) this.tell({ t: 'bye' }); const l = lan(); this.turn++; this.busy = false; this.open = this.host = this.playing = this.mine = this.went = this.broken = false; this.guests = []; this.readyAt = 0; if (this.beat) { clearInterval(this.beat); this.beat = null; } this.stopSearch(); clearTimeout(this.ending); this.ending = setTimeout(() => void l?.stop(), 150); }
  setMe(p: Pick) { this.me = p; if (this.open) { if (this.host) this.share(); else { const m = this.guests.find(g => g.id === this.id); if (m) Object.assign(m, p); this.tell({ t: 'me', me: p }); } } this.onChange(); }
  set(o: Partial<Rules>) { this.rules = { ...this.rules, ...o }; this.share(); this.onChange(); }
  private share() { if (!this.host) return; this.tell({ t: 'room', all: this.all.map(({ name, car, paint, stripe, tune, id }) => ({ name, car, paint, stripe, tune, id })), s: this.rules }); void lan()?.setInfo({ info: this.info() }); }
  /** `men` is the grid; people's entries are called p and their number */
  start(men: Entry[], seed: number) { const s: Start = { t: 'start', men, rules: this.rules, seed }; for (const g of this.guests) { g.ready = false; g.seat = men.findIndex(e => e.id === 'p' + g.id); } this.mine = this.went = false; this.readyAt = Date.now(); this.playing = true; this.tell(s); this.share(); this.onStart(s); }
  /** this phone has loaded the course. When all have, the host says go. */
  ready() { this.mine = true; if (this.host) this.readied(); else this.tell({ t: 'ready' }); }
  private readied() { if (this.host && this.readyAt && !this.went && this.mine && this.guests.every(g => g.ready)) this.go(); }
  private go() { this.went = true; const n = Date.now(); for (const g of this.guests) g.heard = n; this.readyAt = 0; this.tell({ t: 'go' }); this.onGo(); }
  /** back in the lobby afterwards */
  finish() { this.playing = false; this.readyAt = 0; this.mine = this.went = false; this.heard = Date.now(); if (this.host) { for (const g of [...this.guests]) if (g.away) this.dropGuest(g.id); this.share(); } else if (this.broken) this.gone('Lost touch with the host.'); }
  private msg(from: number, data: string) {
    this.heard = Date.now(); const g = this.guests.find(q => q.id === from); if (this.host && g) g.heard = this.heard; if (data[0] === 'S' || data[0] === 'P') { if (!this.host || (g && g.seat >= 0)) this.onPlay(this.host ? g!.seat : 0, data); return; } let m: any; try { m = JSON.parse(data); } catch { return; }
    const num = (v: unknown, a: number, b: number, d: number) => (typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, Math.floor(v))) : d), p = (q: any): Pick => ({ name: String(q?.name ?? 'Driver').slice(0, 14), car: SPECS.some(s => s.id === q?.car) ? q.car : 'falke', paint: num(q?.paint, 0, 0xffffff, 0x888888), stripe: num(q?.stripe, -1, 0xffffff, -1), tune: { engine: num(q?.tune?.engine, 0, 3, 0), tyres: num(q?.tune?.tyres, 0, 3, 0), brakes: num(q?.tune?.brakes, 0, 3, 0), weight: num(q?.tune?.weight, 0, 3, 0) } });
    if (this.host) switch (m.t) {
      case 'hello': if (m.v !== VER || this.playing || this.guests.length >= ROOM - 1) { this.tell({ t: 'no', why: m.v !== VER ? 'The two phones have different versions of the game.' : this.playing ? 'They have already started.' : 'That room is full.' }, from); return; } if (g) return; this.guests.push({ ...p(m.me), id: from, heard: this.heard, ready: false, key: String(m.key ?? ''), seat: -1, away: 0 }); this.share(); break;
      case 'back': { const o = this.guests.find(q => q.key && q.key === m.key); if (!o || !this.playing) { this.tell({ t: 'no', why: 'That race is over.' }, from); return; } if (o.id !== from) void lan()?.kick({ id: o.id }); o.id = from; o.away = 0; o.heard = this.heard; o.ready = true; this.tell({ t: 'yes' }, from); this.share(); this.onAgain(true, o.name); break; }
      case 'me': if (g) { Object.assign(g, p(m.me)); this.share(); } break; case 'ready': if (g) { g.ready = true; this.readied(); } return; case 'bye': this.dropGuest(from); return; case 'here': return; default: return;
    } else switch (m.t) {
      case 'room': this.guests = (m.all as any[]).map(q => ({ ...p(q), id: +q.id, heard: 0, ready: false, key: '', seat: -1, away: 0 })); this.rules = m.s; this.hostName = this.guests[0]?.name ?? ''; break; case 'yes': this.onAgain(true, this.hostName); return;
      case 'start': this.playing = true; this.mine = this.went = false; this.onStart(m); return; case 'go': this.went = true; this.onGo(); return; case 'bye': this.gone('The host closed the room.'); return; case 'no': { const was = this.playing; if (was) { this.gone(String(m.why)); return; } this.leave(false); this.err = String(m.why); break; } case 'here': return; default: this.onPlay(0, data); return;
    } this.onChange();
  }
}
