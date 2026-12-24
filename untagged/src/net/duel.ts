// Two phones, one chase. Each runs the whole thing and only button presses travel. Your own moves show at once; the other
// player's are guessed until they arrive, and if the guess was wrong the last few ticks are quietly played again.
import { IDLE, unpack } from '../app/controls';
import type { Told } from '../move/body';
import { Chase, P, type ChaseState } from '../play/rules';
export const DELAY = 2, AHEAD = 14, RING = 240, CHECK = 30;
const mix = (h: number, v: number) => Math.imul(h ^ (v | 0), 16777619) >>> 0;
export function hash(s: ChaseState) { let h = mix(mix(2166136261, s.p), s.n); for (const b of s.b) for (const v of [b.s, b.x * 1e4, b.y * 1e4, b.z * 1e4, b.vx * 1e3, b.vz * 1e3, b.yaw * 1e3, b.t * 1e3, b.cool * 1e3, b.ph * 1e3, b.let * 1e3]) h = mix(h, Math.round(v)); return h; }
export class Duel {
  mine: number[] = []; theirs: number[] = []; frame = 0; private used: number[] = []; private saved: ChaseState[] = []; private seen = new Map<string, number>(); private now = 0; private peerFrame = 0; private peerAdv = 0; private ack = 0; private sums = new Map<number, number>(); private summed = 0; private skip = 0; rollbacks = 0; deepest = 0; stalls = 0; fixes = 0; private told: (e: Told) => void;
  constructor(public chase: Chase, public me: 0 | 1, public id: number, private host: boolean, private send: (s: string, fast: boolean) => void, tell: (e: Told) => void) {
    this.told = tell; chase.tell = e => { const k = e.who + e.k, l = this.seen.get(k) ?? -99; if (this.now - l > 7 || (this.now > l && this.now >= this.frame)) { this.seen.set(k, this.now); this.told(e); } else if (this.now > l) this.seen.set(k, this.now); }; for (let i = 0; i < DELAY; i++) { this.mine.push(IDLE); this.theirs.push(IDLE); }
  }
  /** everything before this tick is agreed */
  get sure() { return Math.min(this.theirs.length, this.frame); }
  private in(k: number) { const g = this.theirs.length > k ? this.theirs[k] : this.theirs[this.theirs.length - 1] & ~8; this.used[k] = g; const a = unpack(this.mine[k]), b = unpack(g); return (this.me ? [b, a] : [a, b]) as [ReturnType<typeof unpack>, ReturnType<typeof unpack>]; } // guess: they keep doing what they were doing, but a dash is never guessed
  private one() { const k = this.frame, i = k % RING; this.saved[i] = this.chase.save(this.saved[i]); this.now = k; this.chase.step(this.in(k)); this.frame++; }
  /** one tick with this input. False if the other phone is too far behind to go on. */
  tick(input: number): boolean {
    if (this.frame - this.theirs.length >= AHEAD) { this.stalls++; this.flush(); return false; }
    const lead = (this.frame - this.peerFrame - this.peerAdv) / 2; if (lead > 1.2 && ++this.skip > 8 && this.chase.s.p !== P.Go ? true : lead > 2.5 && this.skip > 20) { this.skip = 0; this.flush(); return true; } // let the slower clock catch up, a tick at a time
    this.mine.push(input); this.one(); this.check(); this.flush(); return true;
  }
  private flush() { const from = Math.max(this.ack, this.mine.length - 90), c = this.summed; this.send(`I${this.id}|${this.frame}|${this.frame - this.peerFrame}|${this.theirs.length}|${from}|${this.mine.slice(from).map(n => n.toString(36)).join('.')}|${c}|${this.sums.get(c) ?? 0}`, true); }
  private check() { while (this.summed + CHECK <= this.sure && this.summed + CHECK > this.frame - RING) { this.summed += CHECK; if (this.summed < this.frame) this.sums.set(this.summed, hash(this.saved[this.summed % RING])); else { this.summed -= CHECK; break; } this.sums.delete(this.summed - CHECK * 12); } }
  receive(s: string) {
    const w = s.slice(1).split('|'); if (+w[0] !== this.id) return; const f = +w[1]; if (f >= this.peerFrame) { this.peerFrame = f; this.peerAdv = +w[2]; } this.ack = Math.max(this.ack, +w[3]); const from = +w[4], list = w[5] ? w[5].split('.').map(x => parseInt(x, 36)) : []; if (from > this.theirs.length) return; let bad = -1;
    for (let i = this.theirs.length - from; i < list.length; i++) { const k = this.theirs.length; this.theirs.push(list[i]); if (k < this.frame && bad < 0 && this.used[k] !== list[i]) bad = k; } if (bad >= 0) this.again(bad); this.check();
    const c = +w[6], h = this.sums.get(c); if (this.host && c && h !== undefined && h !== +w[7]) { const at = Math.max(0, this.sure - 1); if (at > this.frame - RING && at < this.frame && this.frame - this.lastFix > 60) { this.lastFix = this.frame; this.fixes++; this.send(JSON.stringify({ t: 'fix', id: this.id, f: at, s: this.saved[at % RING] }), false); } }
  }
  private lastFix = -99;
  private again(from: number) { const to = this.frame; if (to - from >= RING) return; this.rollbacks++; this.deepest = Math.max(this.deepest, to - from); this.chase.load(this.saved[from % RING]); this.frame = from; while (this.frame < to) this.one(); }
  /** the host's word is final if the two phones ever disagree */
  fix(m: { id: number; f: number; s: ChaseState }) { if (m.id !== this.id || m.f >= this.frame || m.f <= this.frame - RING) return; this.fixes++; const to = this.frame; this.chase.load(m.s); this.frame = m.f; while (this.frame < to) this.one(); this.sums.clear(); this.summed = Math.floor(this.sure / CHECK) * CHECK; }
  /** the state both phones agree on */
  agreed(): ChaseState { const k = this.sure; return k >= this.frame ? this.chase.s : this.saved[k % RING]; }
}
