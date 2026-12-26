// What a pitcher can throw, and the path of the ball from hand to plate.
import { clamp, lerp, Rnd, sat } from './num';
import type { Park } from './parks';
export type PitchId = 'fast' | 'sink' | 'change' | 'curve' | 'slide' | 'cut' | 'split' | 'knuckle';
export interface Kind { id: PitchId; name: string; short: string; line: string; /** part of the pitcher's top speed */ pace: number; /** movement in metres at full strength: towards the throwing-arm side, and up */ mx: number; my: number; /** 2 bends evenly, more bends late */ late: number; /** harder pitches to place */ wild: number; tint: string }
export const KINDS: Kind[] = [
  { id: 'fast', name: 'Fastball', short: 'Fast', line: 'Straight and quick.', pace: 1, mx: 0.03, my: 0.05, late: 2, wild: 0.8, tint: '#ff6b4a' },
  { id: 'change', name: 'Changeup', short: 'Change', line: 'Looks like the fastball, arrives late.', pace: 0.8, mx: 0.08, my: -0.1, late: 2.4, wild: 0.9, tint: '#59d18c' },
  { id: 'curve', name: 'Curveball', short: 'Curve', line: 'Slow, with a big drop.', pace: 0.75, mx: -0.12, my: -0.5, late: 2.1, wild: 1.1, tint: '#6fb7ff' },
  { id: 'slide', name: 'Slider', short: 'Slider', line: 'Darts away sideways.', pace: 0.87, mx: -0.36, my: -0.12, late: 2.7, wild: 1.05, tint: '#ffd24a' },
  { id: 'sink', name: 'Sinker', short: 'Sinker', line: 'Runs in and dives. Gets hit into the ground.', pace: 0.95, mx: 0.2, my: -0.2, late: 2.5, wild: 1, tint: '#ff9f45' },
  { id: 'cut', name: 'Cutter', short: 'Cutter', line: 'A fastball that nips away at the end.', pace: 0.94, mx: -0.17, my: 0, late: 3.4, wild: 0.95, tint: '#f08bd8' },
  { id: 'split', name: 'Splitter', short: 'Split', line: 'Falls off a table.', pace: 0.88, mx: 0.04, my: -0.36, late: 3.8, wild: 1.2, tint: '#4fd6d6' },
  { id: 'knuckle', name: 'Knuckleball', short: 'Knuckle', line: 'Nobody knows where it is going. Not even you.', pace: 0.66, mx: 0, my: -0.06, late: 2, wild: 1.7, tint: '#c9b6ff' },
];
export const kind = (id: string) => KINDS.find(k => k.id === id) ?? KINDS[0];
export interface Arm { arm: number; control: number; movement: number; stamina: number; kinds: PitchId[]; /** left-handed */ left?: boolean }
export interface Pitch { n: number; id: PitchId; mph: number; /** seconds from the hand to the plate, as played */ T: number; /** where it crosses the plate */ x: number; y: number; /** how much it bends on the way */ bx: number; by: number; late: number; /** the hand */ rx: number; ry: number; rz: number; /** 0 to 1: how well it was thrown */ q: number; seed: number }
/** the strike zone, in metres, in the plane of the front of the plate */
export const ZONE = { x: 0.25, lo: 0.52, hi: 1.12 }, MID = (ZONE.lo + ZONE.hi) / 2;
/** how far aiming can reach from the middle of the zone */
export const REACH = { x: 0.46, y: 0.48 };
export const inZone = (x: number, y: number) => Math.abs(x) <= ZONE.x + 0.036 && y >= ZONE.lo - 0.036 && y <= ZONE.hi + 0.036;
export const topMph = (arm: number) => 44 + arm * 5.4;
/** seconds the ball is slowed to, so that a thumb has a chance. Chosen in the settings; over WiFi the host's counts */
export const PACES = { easy: 1.85, normal: 1.55, quick: 1.25 } as const;
export type PaceId = keyof typeof PACES;
/** a pitch from a pitcher, a choice, a target, and how well it was let go (0 to 1) */
export function throwIt(a: Arm, id: PitchId, tx: number, ty: number, q: number, tired: number, park: Park, pace: number, n: number, seed: number): Pitch {
  const k = kind(id), r = new Rnd(seed), hand = a.left ? -1 : 1, fresh = 1 - 0.14 * tired, m = topMph(a.arm) * k.pace * fresh * lerp(0.95, 1.01, q) + r.bell() * 0.5, mov = (0.35 + 0.085 * a.movement) * lerp(0.6, 1.08, q);
  const miss = (0.03 + 0.028 * (10 - a.control)) * k.wild * lerp(1.45, 0.38, q) * (1 + tired * 0.8); let x = tx + r.bell() * miss * 0.62, y = ty + r.bell() * miss * 0.62;
  // a pitch let go badly drifts over the middle, where it gets hit
  const hang = sat(0.4 - q) * 1.3; x = clamp(lerp(x, 0, hang), -0.75, 0.75); y = clamp(lerp(y, MID + 0.06, hang), 0.12, 1.75); const rz = -(park.mound - 1.05), v = m * 0.447;
  return { n, id, mph: Math.round(m), /* never slower than anybody could wait for */ T: Math.min(1.12, -rz / v) * pace, x, y, bx: k.mx * mov * hand, by: k.my * mov, late: k.late, rx: -0.6 * hand, ry: 1.72, rz, q, seed };
}
/** Where the ball is, u from 0 at the hand to 1 at the plate and a little beyond. */
export function path(p: Pitch, u: number, o: { x: number; y: number; z: number }) {
  const b = Math.pow(Math.max(0, u), p.late), g = 0.55 * p.T * u * (1 - u); // the bend comes late, and everything falls a little
  let x = lerp(p.rx, p.x - p.bx, u) + p.bx * b, y = lerp(p.ry, p.y - p.by, u) + p.by * b + g;
  if (p.id === 'knuckle') { const w = u * (1 - u) * 4, s = (p.seed % 628) / 100; x += Math.sin(u * 9 + s) * 0.085 * w; y += Math.sin(u * 7.3 + s * 2) * 0.07 * w; }
  o.x = x; o.y = y; o.z = p.rz * (1 - u); return o;
}
/** How tired after so many pitches: 0 fresh, 1 done. */
export const tiredAt = (count: number, stamina: number) => sat((count - (14 + stamina * 5)) / 45);
