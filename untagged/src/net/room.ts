// Finding the other phone, agreeing on the match, and noticing when somebody has gone.
import type { Side } from '../play/match';
import { lan, PORT } from './lan';
export interface Pick { name: string; star: string }
export interface Rules { course: string; chases: number; fair: boolean }
export interface Found { ip: string; port: number; name: string; what: string; at: number }
export interface Start { t: 'start'; sides: [Side, Side]; rules: Rules; first: 0 | 1; ver: number }
const VER = 1;
export class Room {
  host = false; open = false; peer: Pick | null = null; peerId = 0; rules: Rules = { course: 'quad', chases: 6, fair: false }; me: Pick = { name: 'Player', star: 'leo' }; ip = ''; err = ''; found: Found[] = []; searching = false; busy = false; private heard = 0; private beat: ReturnType<typeof setInterval> | null = null; private wired = false; private here = new Set<number>(); private there = new Set<number>(); private sent = new Set<number>();
  onChange: () => void = () => {}; onStart: (s: Start) => void = () => {}; onLost: (why: string) => void = () => {}; onGo: (n: number) => void = () => {}; onPlay: (s: string) => void = () => {};
  get can() { return !!lan(); }
  private wire() { if (this.wired) return; const l = lan(); if (!l) return; this.wired = true; void l.addListener('open', d => this.joined(d.id)); void l.addListener('close', d => { if (this.open && (!this.host || d.id === this.peerId)) this.gone('The other phone left.'); }); void l.addListener('msg', d => this.msg(d.from, d.data)); void l.addListener('found', d => { try { const i = JSON.parse(d.info); if (i.v !== VER) return; const f: Found = { ip: d.ip, port: d.port, name: String(i.name).slice(0, 16), what: String(i.what).slice(0, 30), at: Date.now() }, k = this.found.findIndex(q => q.ip === f.ip && q.port === f.port); if (k >= 0) this.found[k] = f; else this.found.push(f); this.onChange(); } catch { /* somebody else's game */ } }); }
  private info() { return JSON.stringify({ v: VER, name: this.me.name, what: this.peer ? 'Full' : 'Waiting for a player' }); }
  search() { this.wire(); if (this.searching) return; this.searching = true; this.found = []; void lan()?.scan(); void lan()?.address().then(a => { this.ip = a.ip; this.onChange(); }); this.beat ??= setInterval(() => this.tick(), 1000); }
  stopSearch() { if (this.searching) { this.searching = false; void lan()?.stopScan(); } }
  /** Counts up whenever a room is opened, joined or left, so an answer that comes late can tell it is no longer wanted. */
  private visit = 0; private ending: ReturnType<typeof setTimeout> | undefined; /** what the phone itself said when joining failed */ why = '';
  /** a new room is starting: the last one's late closing must not close this one (opening and joining both close the old one themselves) */
  private fresh() { clearTimeout(this.ending); this.busy = true; this.err = this.why = ''; return ++this.visit; }
  async create() { this.wire(); const n = this.fresh(); this.onChange(); try { const r = await lan()!.host({ info: this.info() }); if (n !== this.visit) return; this.ip = r.ip; this.host = true; this.open = true; this.peer = null; this.stopSearch(); this.begin(); } catch (e) { if (n !== this.visit) return; this.err = `Could not open a room. ${(e as Error).message ?? ''}`; } this.busy = false; this.onChange(); }
  async join(ip: string, port = PORT) { this.wire(); const n = this.fresh(); this.onChange(); try { await lan()!.join({ ip: ip.trim(), port }); if (n !== this.visit) return; this.host = false; this.open = true; this.peer = null; this.peerId = 0; this.stopSearch(); this.begin(); this.tell({ t: 'hello', v: VER, me: this.me }); } catch (e) { if (n !== this.visit) return; this.why = String((e as Error).message ?? e); this.err = 'Could not reach that phone. Check you are both on the same WiFi.'; } this.busy = false; this.onChange(); }
  private begin() { this.heard = Date.now(); this.reset(); this.beat ??= setInterval(() => this.tick(), 1000); }
  private tick() { const n = Date.now(), k = this.found.length; this.found = this.found.filter(f => n - f.at < 6000); if (k !== this.found.length) this.onChange(); if (this.open && this.peer) { this.tell({ t: 'here' }); if (n - this.heard > 9000) this.gone('Lost touch with the other phone.'); } }
  tell(m: object) { void lan()?.send({ to: this.host ? this.peerId || -1 : 0, data: JSON.stringify(m), fast: false }); }
  play(s: string, fast: boolean) { void lan()?.send({ to: this.host ? this.peerId || -1 : 0, data: s, fast }); }
  private joined(id: number) { if (!this.host) return; if (this.peerId) { void lan()?.kick({ id }); return; } this.peerId = id; this.heard = Date.now(); }
  private gone(why: string) { const was = this.open; if (this.host && was) { this.peer = null; this.peerId = 0; this.reset(); void lan()?.setInfo({ info: this.info() }); this.onLost(why); this.onChange(); return; } this.leave(false); if (was) this.onLost(why); this.onChange(); }
  leave(say = true) { if (say && this.open) this.tell({ t: 'bye' }); const l = lan(); this.visit++; this.busy = false; this.open = false; this.host = false; this.peer = null; this.peerId = 0; this.reset(); if (this.beat) { clearInterval(this.beat); this.beat = null; } clearTimeout(this.ending); this.ending = setTimeout(() => void l?.stop(), 150); }
  setMe(p: Pick) { this.me = p; if (this.open) this.tell({ t: 'me', me: p }); this.onChange(); }
  setRules(r: Rules) { this.rules = r; this.tell({ t: 'rules', r }); this.onChange(); }
  start(sides: [Side, Side], first: 0 | 1) { const s: Start = { t: 'start', sides, rules: this.rules, first, ver: VER }; this.tell(s); this.reset(); this.onStart(s); }
  reset() { this.here.clear(); this.there.clear(); this.sent.clear(); }
  /** this phone is ready for chase n. When both are, the host says go. */
  ready(n: number) { this.here.add(n); this.tell({ t: 'ready', n }); this.pair(n); }
  private pair(n: number) { if (this.host && this.here.has(n) && this.there.has(n) && !this.sent.has(n)) { this.sent.add(n); this.tell({ t: 'go', n }); this.onGo(n); } }
  private msg(from: number, data: string) {
    if (this.host && from !== this.peerId) return; this.heard = Date.now(); if (data[0] === 'I') { this.onPlay(data); return; } let m: any; try { m = JSON.parse(data); } catch { return; }
    const p = (q: any): Pick => ({ name: String(q?.name ?? 'Player').slice(0, 16), star: String(q?.star ?? 'leo').slice(0, 12) });
    switch (m.t) {
      case 'hello': if (m.v !== VER) { this.tell({ t: 'no', why: 'The two phones have different versions of the game.' }); return; } this.peer = p(m.me); this.tell({ t: 'hi', me: this.me, r: this.rules }); void lan()?.setInfo({ info: this.info() }); break;
      case 'hi': this.peer = p(m.me); this.rules = m.r; break; case 'me': this.peer = p(m.me); break; case 'rules': this.rules = m.r; break; case 'start': this.reset(); this.onStart(m); return; case 'fix': this.onPlay(data); return;
      case 'ready': this.there.add(m.n); this.pair(m.n); return; case 'go': this.onGo(m.n); return; case 'bye': this.gone('The other player left.'); return; case 'no': this.leave(false); this.err = String(m.why); break; case 'here': return;
    } this.onChange();
  }
}
