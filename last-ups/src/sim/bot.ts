// Computer batters and pitchers. They see what a person sees, and make the same sort of mistakes.
import { clamp, lerp, Rnd, sat } from './num';
import { inZone, kind, MID, ZONE, type Arm, type Pitch, type PitchId } from './pitch';
import type { Order, State } from './match';
import { LINE, type Hitter, type Swing } from './swing';
/** what a batter remembers of the last pitches */
export interface Memory { last: number; ids: PitchId[] }
export const fresh = (): Memory => ({ last: 0, ids: [] });
/** null: let it go by. `wits` 0 to 1 is how good at the game they are, on top of the player's skills */
export function swingBot(h: Hitter, p: Pitch, s: State, m: Memory, r: Rnd, wits: number): Swing | null {
  const good = inZone(p.x, p.y), two = s.strikes === 2, out = Math.max(Math.abs(p.x) - ZONE.x, p.y - ZONE.hi, ZONE.lo - p.y, 0), k = kind(p.id), odd = m.last ? Math.abs(p.mph - m.last) / Math.max(40, m.last) : 0.05, sharp = lerp(0.35, 1, wits) * (0.6 + 0.04 * h.eye); m.last = m.last ? lerp(m.last, p.mph, 0.6) : p.mph; m.ids.push(p.id);
  const mov = Math.hypot(p.bx, p.by), fooled = clamp(mov * 0.9 + odd * 1.6 + (k.late > 3 ? 0.1 : 0) + p.q * 0.6 - sharp * 0.24, 0, 1), chase = clamp(0.62 - out * 3.6 * (0.6 + sharp) + fooled * 0.25 + (two ? 0.16 : 0), 0.02, 0.75), take = good ? clamp(0.26 - 0.1 * s.strikes + (s.balls === 3 ? 0.2 : 0) - (Math.abs(p.x) < 0.12 && Math.abs(p.y - MID) < 0.15 ? 0.14 : 0), 0.03, 0.6) : 0; if (r.next() < (good ? (p.q < 0.42 ? take * 0.3 : take) : 1 - chase)) return null;
  const quick = sat((0.62 - p.T) / 0.35), gift = p.q < 0.42 && Math.abs(p.x) < 0.16 ? 0.62 : 1, st = gift * lerp(0.066, 0.05, wits) * (1 + quick * 0.6) * (1 + fooled * 1.1), sa = gift * lerp(0.105, 0.108, wits) * (1 + fooled * 1.1) * (1 + quick * 0.4), slow = odd > 0.1 && p.mph < m.last ? -0.03 * fooled : 0; const big = !two && r.next() < 0.18 + 0.03 * h.power;
  return { e: r.bell() * st + slow, x: p.x + r.bell() * sa - p.bx * fooled * 0.35, y: p.y - 0.028 + r.bell() * sa * 0.62 - p.by * fooled * 0.3, big };
}
/** what to throw, and where */
export function pitchBot(a: Arm, s: State, m: Memory, r: Rnd, wits: number, derby = false): Order {
  if (derby) return { id: r.next() < 0.72 ? a.kinds[0] : r.pick(a.kinds), x: r.range(-0.17, 0.17), y: MID + r.range(-0.17, 0.2), q: 0.92 };
  const need = s.balls === 3 && s.strikes < 2, waste = s.strikes === 2 && s.balls < 2, last = m.ids[m.ids.length - 1]; let id = r.next() < (need ? 0.7 : 0.42) ? a.kinds[0] : r.pick(a.kinds); if (id === last && r.next() < 0.45) id = r.pick(a.kinds); m.ids.push(id); if (m.ids.length > 6) m.ids.shift();
  const edge = lerp(0.5, 1.1, wits) * (need ? 0.55 : waste ? 1.28 : 1), low = kind(id).my < -0.1, sx = r.next() < 0.5 ? -1 : 1, x = sx * ZONE.x * edge * r.range(0.55, 1.08), y = low ? lerp(MID, ZONE.lo - (waste ? 0.1 : 0), r.range(0.3, 1)) : r.next() < 0.3 ? lerp(MID, ZONE.hi, edge) : MID + r.range(-0.24, 0.24); return { id, x, y, q: clamp(lerp(0.42, 0.84, wits) + r.bell() * 0.16, 0, 1) };
}
void LINE;
