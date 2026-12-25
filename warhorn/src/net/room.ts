// The lobby: finding a room, who is in it, which nation they lead, and starting together. Up to eight phones, one of them hosting. From Low Pass, with its fixes.
import type { Setup as War } from '../sim/sim';
import { NATIONS } from '../sim/data';
import { lan, PORT } from './lan';
export interface Pick { name: string; nat: number; team: number }
export interface Guest extends Pick { id: number; heard: number; ready: boolean }
export interface Setup { map: string; size: number; rich: number; age: number; bots: number; level: number; limit: number; wonder: boolean; fort: boolean; speed: number; coop: boolean }
export interface Found { ip: string; port: number; name: string; what: string; full: boolean; at: number }
/** who: which seat each phone has. late: this one is coming back to a war already under way */
export interface Start { t: 'start'; war: War; who: [number, number][]; speed: number; late?: boolean }
export const VER = 1, ROOM = 8;
export const usual = (): Setup => ({ map: 'fields', size: 1, rich: 1, age: 0, bots: 1, level: 2, limit: 0, wonder: true, fort: false, speed: 1, coop: true });
export class Room {
  host = false; open = false; /** this phone's number: 0 is the host */ id = 0; hostName = ''; setup: Setup = usual(); me: Pick = { name: 'Player', nat: 0, team: 0 }; guests: Guest[] = []; ip = ''; err = ''; found: Found[] = []; searching = false; busy = false; playing = false; private heard = 0; private beat: ReturnType<typeof setInterval> | null = null; private wired = false; private readyAt = 0; private went = false; private mine = false;
  onChange: () => void = () => {}; onStart: (s: Start) => void = () => {}; onLost: (why: string) => void = () => {}; onGo: () => void = () => {}; onLeft: (id: number, name: string) => void = () => {}; /** traffic of the war itself */ onPlay: (from: number, s: string) => void = () => {}; /** somebody who dropped out wants back in: give their start, or null */ onBack: (id: number, name: string) => Start | null = () => null; /** they have loaded again */ onReady: (id: number) => void = () => {};
  get can() { return !!lan(); }
  /** everybody in the room, the host first */
  get all(): (Pick & { id: number })[] { return this.host ? [{ ...this.me, id: 0 }, ...this.guests] : this.guests; }
  private wire() {
    if (this.wired) return; const l = lan(); if (!l) return; this.wired = true; void l.addListener('open', () => 0); void l.addListener('close', d => { if (!this.open) return; if (this.host) this.dropGuest(d.id); else this.gone('The host has gone.'); }); void l.addListener('msg', d => this.msg(d.from, d.data));
    void l.addListener('found', d => { try { const i = JSON.parse(d.info); if (i.v !== VER) return; const f: Found = { ip: d.ip, port: d.port, name: String(i.name).slice(0, 16), what: String(i.what).slice(0, 30), full: !!i.full, at: Date.now() }, k = this.found.findIndex(q => q.ip === f.ip && q.port === f.port); if (k >= 0) this.found[k] = f; else this.found.push(f); this.onChange(); } catch { /* somebody else's game */ } });
  }
  private info() { const n = this.guests.length + 1; return JSON.stringify({ v: VER, name: this.me.name, what: this.playing ? 'At war. Dropped out? Tap to go back in' : n >= ROOM ? 'Full' : `${n} of ${ROOM} in`, full: !this.playing && n >= ROOM }); }
  search() { this.wire(); if (this.searching) return; this.searching = true; this.found = []; void lan()?.scan(); void lan()?.address().then(a => { this.ip = a.ip; this.onChange(); }); this.beat ??= setInterval(() => this.tick(), 1000); }
  stopSearch() { if (this.searching) { this.searching = false; void lan()?.stopScan(); } }
  /** Counts up whenever a room is opened, joined or left, so an answer that comes late can tell it is no longer wanted. */
  private turn = 0; private ending: ReturnType<typeof setTimeout> | undefined; /** what the phone itself said when joining failed, and how long it took */ why = ''; took = 0;
  /** a new room is starting: the last one's late closing must not close this one (opening and joining both close the old one themselves) */
  private fresh() { clearTimeout(this.ending); this.busy = true; this.err = this.why = ''; return ++this.turn; }
  async create() { this.wire(); const n = this.fresh(); this.guests = []; this.onChange(); try { const r = await lan()!.host({ info: this.info() }); if (n !== this.turn) return; this.ip = r.ip; this.host = true; this.open = true; this.id = 0; this.hostName = this.me.name; this.stopSearch(); this.begin(); } catch (e) { if (n !== this.turn) return; this.err = `Could not open a room. ${(e as Error).message ?? ''}`; } this.busy = false; this.onChange(); }
  async join(ip: string, port = PORT) { this.wire(); const n = this.fresh(), t = Date.now(); this.onChange(); try { const r = await lan()!.join({ ip: ip.trim(), port }); if (n !== this.turn) return; this.took = Date.now() - t; this.host = false; this.id = r.id; this.open = true; this.guests = []; this.stopSearch(); this.begin(); this.tell({ t: 'hello', v: VER, me: this.me }); } catch (e) { if (n !== this.turn) return; this.took = Date.now() - t; this.why = String((e as Error).message ?? e); this.err = 'Could not reach that phone. Check you are both on the same WiFi.'; } this.busy = false; this.onChange(); }
  private begin() { this.heard = Date.now(); this.playing = false; this.mine = this.went = false; this.beat ??= setInterval(() => this.tick(), 1000); }
  /** a phone that is loading may go quiet for a while */
  private get wait() { return this.playing && !(this.went && this.mine) ? 45000 : 12000; }
  private tick() { const n = Date.now(), k = this.found.length; this.found = this.found.filter(f => n - f.at < 6000); if (k !== this.found.length) this.onChange(); if (!this.open) return; this.tell({ t: 'here' }); if (this.host) { for (const g of [...this.guests]) if (n - g.heard > (this.playing && !g.ready ? 45000 : this.wait)) { void lan()?.kick({ id: g.id }); this.dropGuest(g.id); } if (this.readyAt && !this.went && this.mine && n - this.readyAt > 25000) this.go(); } else if (n - this.heard > this.wait) this.gone('Lost touch with the host.'); }
  /** reliable. The host tells everybody, or one guest; a guest tells the host */
  tell(m: object, to = this.host ? -1 : 0) { void lan()?.send({ to, data: JSON.stringify(m), fast: false }); }
  fast(s: string, to = this.host ? -1 : 0) { void lan()?.send({ to, data: s, fast: true }); }
  private dropGuest(id: number) { const g = this.guests.find(q => q.id === id); if (!g) return; this.guests = this.guests.filter(q => q !== g); this.share(); if (this.playing) this.onLeft(id, g.name); this.readied(); this.onChange(); }
  private gone(why: string) { const was = this.open; this.leave(false); if (was) this.onLost(why); this.onChange(); }
  leave(say = true) { if (say && this.open) this.tell({ t: 'bye' }); const l = lan(); this.turn++; this.busy = false; this.open = this.host = this.playing = this.mine = this.went = false; this.guests = []; this.readyAt = 0; if (this.beat) { clearInterval(this.beat); this.beat = null; } clearTimeout(this.ending); this.ending = setTimeout(() => void l?.stop(), 150); }
  setMe(p: Partial<Pick>) { this.me = { ...this.me, ...p }; if (this.open) { if (this.host) this.share(); else { const m = this.guests.find(g => g.id === this.id); if (m) Object.assign(m, p); this.tell({ t: 'me', me: this.me }); } } this.onChange(); }
  set(o: Partial<Setup>) { this.setup = { ...this.setup, ...o }; this.share(); this.onChange(); }
  private share() { if (!this.host) return; this.tell({ t: 'room', all: this.all, s: this.setup }); void lan()?.setInfo({ info: this.info() }); }
  start(war: War, who: [number, number][], speed: number) { const s: Start = { t: 'start', war, who, speed }; for (const g of this.guests) g.ready = false; this.mine = this.went = false; this.readyAt = Date.now(); this.playing = true; this.tell(s); this.share(); this.onStart(s); }
  /** this phone has loaded. When all have, the host says go. */
  ready() { this.mine = true; if (this.host) this.readied(); else this.tell({ t: 'ready' }); }
  private readied() { if (this.host && this.readyAt && !this.went && this.mine && this.guests.every(g => g.ready)) this.go(); }
  private go() { this.went = true; const n = Date.now(); for (const g of this.guests) g.heard = n; this.readyAt = 0; this.tell({ t: 'go' }); this.onGo(); }
  /** is the war under way? */ get began() { return this.went; }
  /** back in the lobby afterwards */
  finish() { this.playing = false; this.readyAt = 0; this.mine = this.went = false; this.heard = Date.now(); if (this.host) this.share(); }
  private msg(from: number, data: string) {
    this.heard = Date.now(); const g = this.guests.find(q => q.id === from); if (this.host && g) g.heard = this.heard; if (data[0] === 'S' || data[0] === 'P') { if (!this.host || g) this.onPlay(from, data); return; } let m: any; try { m = JSON.parse(data); } catch { return; }
    const p = (q: any): Pick => ({ name: String(q?.name ?? 'Player').slice(0, 16), nat: Math.max(0, Math.min(NATIONS.length - 1, Math.floor(+q?.nat || 0))), team: Math.max(0, Math.min(4, Math.floor(+q?.team || 0))) });
    if (this.host) switch (m.t) {
      case 'hello': {
        if (g) return; const me = p(m.me); if (m.v === VER && this.playing) { const s = this.went ? this.onBack(from, me.name) : null; if (s) { this.guests.push({ ...me, id: from, heard: this.heard, ready: false }); this.tell({ ...s, late: true }, from); this.share(); this.onChange(); return; } }
        if (m.v !== VER || this.playing || this.guests.length >= ROOM - 1) { this.tell({ t: 'no', why: m.v !== VER ? 'The two phones have different versions of the game.' : this.playing ? 'They have already started.' : 'That room is full.' }, from); return; }
        /* two people with one name could not be told apart if one drops out */ const base = me.name; for (let k = 2; this.all.some(a => a.name === me.name); k++) me.name = `${base.slice(0, 13)} ${k}`; me.team = this.setup.coop ? 1 : 0; this.guests.push({ ...me, id: from, heard: this.heard, ready: false }); this.share(); break;
      }
      case 'me': if (g) { const n = g.name; Object.assign(g, p(m.me)); if (this.all.some(a => a.id !== g.id && a.name === g.name)) g.name = n; this.share(); } break; case 'ready': if (g) { g.ready = true; if (this.went) this.onReady(from); else this.readied(); } return; case 'bye': this.dropGuest(from); return; case 'here': return; default: if (g) this.onPlay(from, data); return;
    } else switch (m.t) {
      case 'room': this.guests = (m.all as any[]).map(q => ({ ...p(q), id: +q.id, heard: 0, ready: false })); this.setup = { ...usual(), ...m.s }; this.hostName = this.guests[0]?.name ?? ''; { const me = this.guests.find(q => q.id === this.id); if (me) this.me = { name: me.name, nat: me.nat, team: me.team }; } break;
      case 'start': this.playing = true; this.mine = false; this.went = !!m.late; this.onStart(m); return; case 'go': this.went = true; this.onGo(); return; case 'bye': this.gone('The host closed the room.'); return; case 'no': this.leave(false); this.err = String(m.why); break; case 'here': return; default: this.onPlay(from, data); return;
    } this.onChange();
  }
}
