// Points for moving well. Different moves strung together without slowing down are worth the most.
import type { Told } from '../move/body';
const WORTH: Record<string, [number, string]> = { vault: [100, 'Vault'], climb: [80, 'Climb'], spin: [90, 'Pole spin'], swing: [150, 'Swing'], kick: [160, 'Wall kick'], slide: [70, 'Slide'], roll: [90, 'Roll'], grab: [60, 'Catch'], launch: [60, 'Release'], dash: [30, 'Dash'], cut: [25, 'Cut'], drop: [30, 'Drop'], grabturn: [60, 'Grab turn'], bigair: [140, 'Big drop'] };
/** Seconds to find the next move. Small moves pay, but do not buy more time. */
export const GAP = 1.9; const SMALL = ['Dash', 'Cut', 'Drop', 'Catch', 'Release'];
export class Stunt {
  total = 0; pot = 0; mult = 1; left = 0; chain: string[] = []; private done: Record<string, number> = {}; best = 0; longest = 0; last = ''; lastPts = 0; stamp = 0;
  /** returns true when it counted */
  add(e: Told): boolean {
    let k: string = e.k; if (k === 'cut' && e.v < 1.6) return false; if (k === 'land' && e.v > 5.6) k = 'bigair'; if (k === 'climb' && e.v < 0.8) return false; if (k === 'slide' && e.v < 3.5) return false; if (k === 'launch' && this.chain[this.chain.length - 1] !== 'Swing' && this.chain[this.chain.length - 1] !== 'Pole spin') return false;
    const w = WORTH[k]; if (!w) return false; const seen = this.chain.filter(c => c === w[1]).length, recent = this.chain.slice(-2).includes(w[1]); const pts = Math.round(w[0] / (1 + seen * 0.8) / (1 + (this.done[w[1]] = (this.done[w[1]] ?? 0) + 1) * 0.12) / (recent ? 2 : 1) / 5) * 5; this.pot += pts; this.chain.push(w[1]); this.mult = Math.min(10, new Set(this.chain.filter(c => !SMALL.includes(c)).slice(-7)).size || 1); if (!SMALL.includes(w[1]) || this.left <= 0) this.left = this.left > 0 && recent ? Math.max(this.left, GAP * 0.55) : GAP; this.last = w[1]; this.lastPts = pts; this.stamp++; return true;
  }
  /** speed keeps a chain alive a little longer. Returns points banked, or 0. */
  step(dt: number, speed: number, busy: boolean): number { if (!this.chain.length) return 0; this.left -= busy ? dt * 0.4 : dt * (speed > 4.8 ? 0.85 : speed < 2.5 ? 2 : 1.25); return this.left <= 0 ? this.bank() : 0; }
  bank(): number { const p = this.pot * this.mult; this.total += p; this.best = Math.max(this.best, p); this.longest = Math.max(this.longest, this.chain.length); this.pot = 0; this.mult = 1; this.chain = []; this.left = 0; return p; }
}
export const STUNT_TIME = 60, STUNT_MEDALS: [number, number, number] = [20000, 13000, 7000];
