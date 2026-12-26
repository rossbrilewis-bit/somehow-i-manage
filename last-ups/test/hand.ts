// A pretend person: plays a game through the same doors the thumbs use, with human mistakes.
import { fresh, pitchBot, swingBot } from '../src/sim/bot'; import { make, Match } from '../src/sim/match'; import { Rnd } from '../src/sim/num'; import { LEVELS } from '../src/play/people'; import { rivalScore, settled, stars, Tally, type Job } from '../src/play/career';
import type { Swing } from '../src/sim/swing'; import { fly } from '../src/sim/flight';
/** seconds of timing error and metres of aiming error; how well pitches are let go */
export interface Hand { t: number; a: number; let: number; take: number }
export const HANDS: Record<string, Hand> = { new: { t: 0.055, a: 0.085, let: 0.45, take: 0.3 }, fair: { t: 0.038, a: 0.06, let: 0.65, take: 0.55 }, good: { t: 0.026, a: 0.042, let: 0.82, take: 0.75 } };
export function play(j: Job, hand: Hand | 'tap' | 'none', seed: number) {
  const m = new Match(j.cfg), r = new Rnd(seed), g = j.event.goal, w = LEVELS[j.event.lv].wits, mb = fresh(), mp = fresh(), tally = new Tally(g, j.side), H = hand === 'tap' || hand === 'none' ? null : hand; let plan: Swing | null = null, time = 0;
  m.hooks.onNews = n => { const p = m.res!.play; tally.take(n, p && { how: p.how, total: p.total, dist: p.dist, spray: p.hit.spray, fair: Math.abs(p.hit.spray) <= 45 }); if (settled(g, m.s, j.side)) m.s.over = true; void fly; };
  for (let i = 0; i < 60 * 2400 && m.phase !== 'over'; i++) {
    if (m.open) { const mine = m.s.half === j.side; let o = pitchBot(m.pitcher.arm, m.s, mp, r, w, !!j.cfg.derby); if (!mine) { o = H ? pitchBot(m.pitcher.arm, m.s, mp, r, 0.7) : { id: 'fast', x: 0, y: 0.82, q: 0.3 }; if (H) o.q = Math.min(1, Math.max(0, H.let + r.bell() * 0.18)); } const p = make(m.c, m.s, o); m.pitch(p);
      if (!mine) plan = swingBot(m.batter.hit, p, m.s, mb, r, w); else if (!H) plan = hand === 'tap' ? { e: r.range(-0.2, 0.1), x: 0, y: 0.82, big: false } : null; else { const out = Math.max(Math.abs(p.x) - 0.29, p.y - 1.16, 0.48 - p.y), quick = Math.max(0, 0.75 - p.T) * 1.2, z = g.k === 'drive' ? (g.zones[r.int(g.zones.length)][0] + g.zones[0][1]) / 2 : 0; plan = out > 0 && r.next() < H.take && !j.cfg.derby ? null : { e: r.bell() * H.t * (1 + quick) + (z / 45) * 0.075 * (m.batter.hit.left ? -1 : 1), x: p.x + r.bell() * H.a * (1 + quick), y: p.y - (g.k === 'derby' ? 0.04 : 0.025) + r.bell() * H.a * 0.75 * (1 + quick), big: g.k === 'derby' }; } }
    if (m.phase === 'fly' && plan && !m.sw && m.t >= m.pitchNow!.T - 0.13 + plan.e) m.swing(plan.x, plan.y, plan.big, plan.e); m.step(1 / 60); time += 1 / 60;
  } const rival = g.k === 'derby' ? rivalScore(j.event.lv, g.balls, j.cfg.seed) : 0; return { stars: stars(g, tally, m.s, j.side, rival), time, over: m.s.over, tally, s: m.s };
}
/** skills somebody would have by this league, spending points as they go */
export const grown = (lv: number, extra = 0) => { const v = [1.6, 3, 4.6, 6, 7.4, 8.8][lv] + extra; return { power: v, contact: v, eye: v, speed: v * 0.8, arm: v, control: v, movement: v, stamina: v * 0.7 }; };
