// Decides who acts on each pitch: a thumb on this phone, the computer, or somebody on another phone. The same code runs one phone's game and a WiFi game, and the tests.
//
// Over WiFi every message goes by the link that never loses one. The thrower's phone says what was thrown, the batter's phone says what came of it, because it knows
// exactly when the thumb let go. The host passes both on to everybody, first come first served, and after each pitch says what the score is.
import { fresh, pitchBot, swingBot } from '../sim/bot';
import { make, seats, WIND, type Match, type Order, type Result, type State } from '../sim/match';
import { clamp, Rnd } from '../sim/num';
import { kind, KINDS, type Pitch } from '../sim/pitch';
import { LEAD, type Swing } from '../sim/swing';
export interface Link { host: boolean; tell(m: object, to?: number): void }
/** the thrower sees their own pitch this much later, so that both phones show it at about the same moment */
const LAG = 0.12;
export const CLOCK = 20;
export class Director {
  /** seconds until the computer throws */ private wait = 1.6; private plan: Swing | null = null; private planned = 0; private mp = [fresh(), fresh()]; private mb = [fresh(), fresh()]; private r: Rnd; private pitches = new Map<number, Pitch>(); private results = new Map<number, Result>(); private states = new Map<number, State>(); private sent = 0; private told = 0; private idle = 0; private stuck = 0; gone = new Set<number>(); /** hold everything: other phones are still loading, or a title is up */ hold = false; /** a mistake was put right by the host */ fixed = 0; private slow = 1;
  constructor(public m: Match, /** this phone */ public me: number, public wits: [number, number], public link: Link | null = null) { this.r = new Rnd(m.c.seed + 5); if (link) this.slow = 2; this.seat(); }
  /** everybody works out their own copy: the same pitches, separate bats */
  get apart() { return !!this.m.c.derby; }
  get host() { return !this.link || this.link.host || this.apart; }
  private pair(): [number, number] { const [b, p] = seats(this.m.c, this.m.s), f = (x: number) => (this.gone.has(x) ? -1 : x); return [this.apart && b >= 0 ? this.me : f(b), f(p)]; }
  get iBat() { return this.pair()[0] === this.me; } get iPitch() { return this.pair()[1] === this.me; }
  get batPhone() { return this.pair()[0]; } get pitchPhone() { return this.pair()[1]; }
  /** seconds left to throw, over WiFi */
  get clock() { return this.link && !this.apart ? Math.max(0, CLOCK - this.idle) : 99; }
  private seat() { const [b] = this.pair(); this.m.mine = b === this.me || (b < 0 && this.host); }
  /** a thumb has thrown it */
  throwing(o: Order) { if (!this.m.open || !this.iPitch || this.hold) return false; this.send(make(this.m.c, this.m.s, clean(o))); return true; }
  private send(p: Pitch) { if (this.link && !this.apart) { this.link.tell({ t: 'p', p }); this.pitches.set(p.n, p); this.m.pitch(p, LAG); } else this.m.pitch(p); this.idle = 0; }
  /** a thumb has let go of the bat. e: seconds early or late, if it is known better than the clock knows it */
  swinging(x: number, y: number, big: boolean, e?: number) { if (!this.iBat || !this.m.swing(x, y, big, e)) return false; if (this.link && !this.apart) this.link.tell({ t: 'w', n: this.m.pitchNow!.n, s: this.m.sw!.s }); return true; }
  step(dt: number) {
    const m = this.m, L = this.apart ? null : this.link, was = m.s.n; if (this.hold) return; this.seat();
    // ------------------------------------------ throwing
    if (m.phase === 'set') {
      const st = this.states.get(m.s.n); if (st) { this.states.delete(m.s.n); if (JSON.stringify(st) !== JSON.stringify(m.s)) { this.fixed++; m.sync(st); if (m.phase !== 'set') return; } } const n = m.s.n + 1, p = this.pitches.get(n), [, who] = this.pair();
      if (p) { m.pitch(p); this.idle = 0; } else if (this.pitches.size || this.results.size) for (const k of [...this.pitches.keys(), ...this.results.keys()]) if (k < n) { this.pitches.delete(k); this.results.delete(k); }
      if (m.phase === 'set' && m.open) { this.idle += dt; if (who < 0 && this.host) { this.wait -= dt; if (this.wait <= 0) this.auto(); } else if (L && who === this.me && this.idle > CLOCK) this.auto(); else if (L?.host && this.idle > CLOCK + 7) this.auto(); }
    }
    // ------------------------------------------ swinging
    if (m.phase === 'wind' || m.phase === 'fly') {
      const p = m.pitchNow!, h = m.s.half; if (this.planned !== p.n) { this.planned = p.n; this.stuck = 0; const [b] = this.pair(); this.plan = b < 0 && this.host ? swingBot(m.batter.hit, p, m.s, this.mb[h], this.r, this.wits[h]) : null; }
      if (m.phase === 'fly') { if (this.plan && !m.sw && m.t >= p.T - LEAD + this.plan.e) { const s = this.plan; this.plan = null; m.swing(s.x, s.y, s.big, s.e); if (L) L.tell({ t: 'w', n: p.n, s: m.sw!.s }); } const r = this.results.get(p.n); if (r) { this.results.delete(p.n); m.result(r); } if (L?.host && !m.mine && m.t > p.T) { this.stuck += dt; if (this.stuck > 8) { m.mine = true; } } }
    }
    if (L) { /* behind the others: do not sit through what is already decided */ const n = m.s.n + (m.phase === 'after' ? 0 : 1); if ((m.phase === 'play' || m.phase === 'after') && (this.pitches.has(n + 1) || this.results.has(n + 1) || (m.phase === 'after' && this.pitches.has(m.s.n + 1)))) m.hurry = true; }
    const mine = m.mine; m.step(dt); if (L && mine && m.res && this.sent !== m.res.n && m.phase !== 'set') { this.sent = m.res.n; L.tell({ t: 'r', r: m.res }); }
    if (m.s.n !== was) { this.wait = (m.c.derby ? 0.3 : 0.65 + this.r.next() * 0.7) * (m.c.derby ? 1 : this.slow * 0.75 + 0.25); this.idle = 0; if (m.news?.side) this.wait += 0.8; if (L?.host && this.told !== m.s.n) { this.told = m.s.n; L.tell({ t: 's', n: m.s.n, s: m.s }); } }
  }
  private auto() { const m = this.m, d = (1 - m.s.half) as 0 | 1, o = pitchBot(m.pitcher.arm, m.s, this.mp[d], this.r, this.wits[d], !!m.c.derby); this.send(make(m.c, m.s, o)); }
  receive(from: number, q: any) {
    const L = this.link; if (!L || this.apart) return; const n = this.m.s.n;
    switch (q?.t) {
      case 'p': { const p = okPitch(q.p); if (!p || p.n < n) return; const had = this.pitches.get(p.n) ?? (this.m.pitchNow?.n === p.n ? this.m.pitchNow : null); if (L.host) { if (had || p.n <= n) return; this.pitches.set(p.n, p); L.tell({ t: 'p', p }); } else { if (had && had.seed !== p.seed && this.m.pitchNow?.n === p.n && !this.m.res) { this.m.pitchNow = p; this.fixed++; } this.pitches.set(p.n, p); } return; }
      case 'w': { const s = okSwing(q.s); if (!s) return; if (L.host) L.tell({ t: 'w', n: +q.n, s }); const m = this.m; if (m.pitchNow?.n === +q.n && m.phase === 'fly' && !m.sw && !m.mine) { m.sw = { s, at: m.t }; m.hooks.onSwing?.(s); } return; }
      case 'r': { const r = q.r as Result; if (!r || !Number.isInteger(r.n) || r.n <= n - 1) return; if (L.host) { if (this.results.has(r.n) || (this.m.res && this.m.res.n === r.n) || r.n <= n) return; L.tell({ t: 'r', r }); } if (this.m.res?.n === r.n || r.n <= n) return; this.results.set(r.n, r); return; }
      case 's': if (!L.host && Number.isInteger(q.n) && q.n >= n) this.states.set(q.n, q.s); return;
      case 'gone': if (!L.host) this.leave(+q.id); return;
    } void from;
  }
  /** a phone has left: somebody else on that side takes over, or the computer does */
  leave(id: number) { if (this.gone.has(id)) return; this.gone.add(id); for (const t of this.m.c.teams) if (t.phones) { const rest = [...new Set(t.phones)].filter(p => p >= 0 && !this.gone.has(p)); t.phones = t.phones.map((p, i) => (p === id ? (rest.length ? rest[i % rest.length] : -1) : p)); } if (this.link?.host && !this.apart) this.link.tell({ t: 'gone', id }); if (this.link?.host && this.m.phase === 'fly' && this.pair()[0] < 0) this.m.mine = true; this.seat(); }
}
const num = (v: unknown) => typeof v === 'number' && isFinite(v);
const clean = (o: Order): Order => ({ id: kind(o.id).id, x: clamp(o.x, -0.6, 0.6), y: clamp(o.y, 0.2, 1.5), q: clamp(o.q, 0, 1) });
export const okPitch = (p: any): Pitch | null => (p && ['n', 'mph', 'T', 'x', 'y', 'bx', 'by', 'late', 'rx', 'ry', 'rz', 'q', 'seed'].every(k => num(p[k])) && KINDS.some(k => k.id === p.id) && p.T > 0.2 && p.T < 4 ? p : null);
export const okSwing = (s: any): Swing | null => (s && num(s.e) && num(s.x) && num(s.y) ? { e: s.e, x: s.x, y: s.y, big: !!s.big } : null);
export { WIND };
