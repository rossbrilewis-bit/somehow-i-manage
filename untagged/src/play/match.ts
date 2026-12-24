// A match is a run of chases with the roles swapping each time. The runner scores by lasting the full time.
import type { Kit } from '../gfx/athlete';
import type { Skills } from '../move/tuning';
export interface Side { name: string; id: string; kit: Kit; skills: Skills }
export interface MatchCfg { course: string; sides: [Side, Side]; /** chases, an even number */ chases: number; /** who chases first */ first: 0 | 1 }
export interface Done { runner: 0 | 1; safe: boolean; time: number }
export class Match {
  log: Done[] = [];
  constructor(public cfg: MatchCfg) {}
  get score(): [number, number] { const s: [number, number] = [0, 0]; for (const d of this.log.slice(0, this.cfg.chases)) if (d.safe) s[d.runner]++; return s; }
  /** number of the chase about to be run, from 0 */
  get no() { return this.log.length; }
  get chaser(): 0 | 1 { return ((this.cfg.first + this.no) % 2) as 0 | 1; }
  get decider() { return this.no >= this.cfg.chases; }
  /** chases still to run as the runner, in normal time */
  runsLeft(who: 0 | 1) { let n = 0; for (let k = this.no; k < this.cfg.chases; k++) if ((this.cfg.first + k) % 2 !== who) n++; return n; }
  /** 0 or 1 for a winner, -1 while it is still on, 2 for a draw */
  get winner(): -1 | 0 | 1 | 2 {
    const [a, b] = this.score, n = this.cfg.chases; if (this.no < n) return a > b + this.runsLeft(1) ? 0 : b > a + this.runsLeft(0) ? 1 : -1; if (a !== b) return a > b ? 0 : 1;
    // level: one chase each, whoever lasts longer wins, three goes at most
    const extra = this.log.slice(n); for (let k = 0; k + 1 < extra.length; k += 2) { const p = extra[k], q = extra[k + 1]; if (Math.abs(p.time - q.time) > 0.01) return p.time > q.time ? p.runner : q.runner; } return extra.length >= 6 ? 2 : -1;
  }
  record(d: Done) { this.log.push(d); }
  time(who: 0 | 1) { return this.log.reduce((s, d) => s + (d.runner === who ? d.time : 0), 0); }
  best(who: 0 | 1) { return this.log.reduce((s, d) => (d.runner === who ? Math.max(s, d.time) : s), 0); }
  /** quickest tag as the chaser, 0 if none */
  quick(who: 0 | 1) { const t = this.log.filter(d => d.runner !== who && !d.safe).map(d => d.time); return t.length ? Math.min(...t) : 0; }
}
