// Playing one war on several phones. Only orders travel, never armies: every phone works out the same war from the same orders in the same turns.
// The host puts all orders into numbered turns. Each packet carries every turn the other side has not said it has, so a lost packet costs nothing.
import type { Cmd } from '../sim/sim';
import type { Room } from './room';
/** steps in one turn */
export const PER = 2; const FIT = 1650, EVERY = 40, PART = 30000;
interface Peer { seat: number; /** has every turn up to here */ ack: number; /** has carried out up to here */ ran: number; /** the last of their orders taken in */ seq: number; big: number; live: boolean; fixed: number }
export class Lock {
  turns = new Map<number, Cmd[]>(); /** the next turn to carry out */ next = 0; /** the newest there is */ top = -1; private pend: Cmd[] = []; peers = new Map<number, Peer>(); private out: [number, Cmd][] = []; private seq = 0; private marks = new Map<number, number>(); private mark: [number, number] = [-1, 0]; private snap: string[] = []; private snapN = -1; resent = 0; fixes = 0; bigAt = 0; private last = 0;
  /** the host's word that this phone's war has gone wrong, or that it is joining late: a whole new copy */ onSnap: (text: string) => void = () => {}; /** a copy is wanted for this guest */ onNeed: (id: number) => void = () => {}; /** talk in the war: pausing, speed, messages */ onTalk: (from: number, m: any) => void = () => {};
  constructor(private room: Room, who: [number, number][], public seat: number) { if (room.host) for (const [id, s] of who) if (id) this.peers.set(id, { seat: s, ack: -1, ran: -1, seq: 0, big: -1, live: true, fixed: -99 }); }
  order(c: Cmd) { if (this.room.host) this.pend.push({ ...c, p: this.seat }); else this.out.push([++this.seq, c]); }
  /** Host: an order that is nobody's own, such as the computer taking a seat over */ inject(c: Cmd) { this.pend.push(c); }
  /** Host: close the turn that is filling up, send it, and hand it over to be carried out. */
  make(): Cmd[] { const n = ++this.top, c = this.pend; this.pend = []; this.turns.set(n, c); this.next = n + 1; this.push(); let low = n; for (const p of this.peers.values()) low = Math.min(low, p.ack); for (const k of this.turns.keys()) { if (k < low - 2) this.turns.delete(k); else break; } return c; }
  /** Host: a phone that is far behind gets waited for. Its name, or -1. */
  slow(): number { for (const [id, p] of this.peers) if (p.live && this.top - p.ran > 45) return id; return -1; }
  /** Guest: the next turn's orders, or null if they have not come yet */
  take(): Cmd[] | null { const c = this.turns.get(this.next); if (!c) return null; this.turns.delete(this.next); this.next++; return c; }
  get ahead() { return this.top - this.next + 1; }
  /** a check that both phones still have the same war */
  check(n: number, hash: () => number) { if (n % EVERY) return; const h = hash(); if (this.room.host) { this.marks.set(n, h); if (this.marks.size > 60) this.marks.delete(this.marks.keys().next().value!); } else this.mark = [n, h]; }
  /** send what the other side is missing. The host calls it every turn, everybody a few times a second. */
  push() {
    const now = performance.now(); this.last = now; if (this.room.host) for (const [id, p] of this.peers) { if (!p.live) continue; let s = '', n = p.ack + 1, k = n; for (; k <= this.top; k++) { const t = JSON.stringify(this.turns.get(k) ?? []); if (s.length + t.length > FIT) break; s += (s ? ',' : '') + t; } if (k === n && n <= this.top) { /* one turn too big for a small packet: by the sure road, once a second */ if (p.big !== n || now - this.bigAt > 1000) { p.big = n; this.bigAt = now; this.room.tell({ t: 'turn', n, c: this.turns.get(n) }, id); } continue; } this.room.fast(`S${JSON.stringify([p.seq, n, this.top])}[${s}]`, id); }
    else { let k = 0, s = ''; for (; k < this.out.length; k++) { const t = JSON.stringify(this.out[k]); if (s.length + t.length > FIT) break; s += (s ? ',' : '') + t; } if (!k && this.out.length) { if (now - this.bigAt > 1000) { this.bigAt = now; this.room.tell({ t: 'cmds', l: this.out }); } } this.room.fast(`P${JSON.stringify([this.got, this.next - 1, ...this.mark])}[${s}]`); }
  }
  beat() { if (performance.now() - this.last > 120) this.push(); }
  /** the last turn there is without a gap */ private get got() { let k = this.next - 1; while (this.turns.has(k + 1)) k++; return k; }
  hear(from: number, data: string) {
    if (data[0] === 'S') { const i = data.indexOf(']') + 1, [seq, n, top] = JSON.parse(data.slice(1, i)) as number[], l = JSON.parse(data.slice(i)) as Cmd[][]; this.out = this.out.filter(o => o[0] > seq); l.forEach((c, k) => { if (n + k >= this.next) this.turns.set(n + k, c); }); if (top > this.top) this.top = top; return; }
    if (data[0] === 'P') { const p = this.peers.get(from); if (!p) return; const i = data.indexOf(']') + 1, [ack, ran, mn, mh] = JSON.parse(data.slice(1, i)) as number[]; if (ack > p.ack) p.ack = ack; if (ran > p.ran) p.ran = ran; this.taken(p, JSON.parse(data.slice(i))); const h = this.marks.get(mn); if (h !== undefined && h !== mh && mn > p.fixed) { this.fixes++; p.fixed = this.top + 1; this.onNeed(from); } return; }
    const m = JSON.parse(data); switch (m.t) {
      case 'turn': if (m.n >= this.next) { this.turns.set(m.n, m.c); if (m.n > this.top) this.top = m.n; } return;
      case 'cmds': { const p = this.peers.get(from); if (p) this.taken(p, m.l); return; }
      case 'snap': if (m.i === 0) { this.snap = []; this.snapN = m.n; } if (m.n !== this.snapN) return; this.snap[m.i] = m.d; if (m.i === m.of - 1 && this.snap.length === m.of) { const s = this.snap.join(''); this.snap = []; for (const k of [...this.turns.keys()]) if (k < m.n) this.turns.delete(k); this.next = m.n; if (this.top < m.n - 1) this.top = m.n - 1; this.mark = [-1, 0]; this.onSnap(s); } return;
      default: this.onTalk(from, m);
    }
  }
  private taken(p: Peer, l: [number, Cmd][]) { for (const [s, c] of l) if (s === p.seq + 1) { p.seq = s; if (c && typeof c.c === 'string' && c.c !== 'bot') this.pend.push({ ...c, p: p.seat }); } }
  /** Host: a whole copy of the war for one guest, as it stands before turn `next` */
  give(id: number, text: string) { const p = this.peers.get(id); if (!p) return; const of = Math.ceil(text.length / PART); p.ack = p.ran = this.next - 1; p.fixed = this.next; p.live = true; for (let i = 0; i < of; i++) this.room.tell({ t: 'snap', n: this.next, i, of, d: text.slice(i * PART, (i + 1) * PART) }, id); }
  left(id: number) { this.peers.delete(id); }
  back(id: number, seat: number) { this.peers.set(id, { seat, ack: this.top, ran: this.top, seq: 0, big: -1, live: false, fixed: this.top }); }
}
