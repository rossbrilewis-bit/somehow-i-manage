// Bat meets ball: where the thumb was and when it let go, turned into a ball off the bat.
import { clamp, lerp, Rnd, sat } from './num';
import { MID, REACH, type Pitch } from './pitch';
export interface Bat { id: string; name: string; line: string; /** 0 to 1 each */ pop: number; barrel: number; quick: number; price: number; look: [string, string, string] }
export interface Hitter { power: number; contact: number; eye: number; speed: number; bat: Bat; left?: boolean }
export interface Swing { /** seconds early (-) or late (+) */ e: number; /** middle of the barrel in the plane of the plate */ x: number; y: number; /** swinging for the fence: harder, but the barrel is smaller */ big: boolean }
export interface Hit { /** metres a second off the bat */ ev: number; /** degrees up, and degrees from centre */ la: number; spray: number; /** 0 to 1: how cleanly */ q: number; seed: number }
/** seconds from letting go to the bat reaching the ball */
export const LEAD = 0.13;
/** seconds early or late that puts the ball right down the line, and the most that still touches it */
export const LINE = 0.082, EDGE = 0.125;
/** half the width and height of the part of the bat that hits well */
export function barrel(h: Hitter, big: boolean): [number, number] { const k = (0.8 + 0.036 * h.contact) * (0.9 + 0.22 * h.bat.barrel) * (big ? 0.74 : 1); return [0.185 * k, 0.105 * k]; }
export const topSpeed = (h: Hitter) => (28 + 2.45 * h.power) * (0.95 + 0.13 * h.bat.pop);
/** null: missed */
export function strike(h: Hitter, p: Pitch, s: Swing, seed: number): Hit | null {
  const r = new Rnd(seed), [w, t] = barrel(h, s.big), dx = (p.x - s.x) / w, dy = (p.y - s.y) / t, d = Math.hypot(dx, dy), late = Math.abs(s.e), edge = EDGE + 0.004 * h.contact; if (d > 1.75 || late > edge) return null;
  if (d > 1.35 && r.next() < (d - 1.35) * 1.6) return null;
  const place = Math.exp(-d * d * 0.62), time = 1 - Math.pow(late / edge, 2) * 0.45, q = place * time, side = h.left ? -1 : 1;
  /* over the ball drives it down, under it lifts it. Best a little under */ const la = 11 + dy * 27 + r.bell() * lerp(7, 2, q), sway = Math.abs(la - 22) / 90, ev = topSpeed(h) * (s.big ? 1.09 : 1) * lerp(0.4, 1, Math.pow(q, 0.75)) * (1 - 0.3 * sat(sway)) + r.bell() * 0.5;
  /* early pulls it, late sends it the other way; so does a pitch close in or far out */ const spray = side * ((s.e / LINE) * 45 + clamp((p.x * side) / 0.3, -1, 1) * 7) + r.bell() * 2.5;
  return { ev: Math.max(6, ev), la: clamp(la, -55, 82), spray, q, seed };
}
/** the thumb's offset (each -1 to 1) to a place in the plane of the plate */
export const aimAt = (sx: number, sy: number) => ({ x: sx * REACH.x, y: MID + sy * REACH.y });
/** what the ball will do, said in a few words */
export const eager = (e: number) => (e < -0.028 ? 'early' : e > 0.028 ? 'late' : 'on time');
