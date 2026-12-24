// The places you play. Metres: x across the court, z along it, y up. The middle line is z = 0. Team 0 owns z < 0, team 1 owns z > 0.
// The same numbers feed the movement engine, the computer players and the 3D build (tools/arena.py).
import type { BoxDef } from './move/world';

/** Inside the boards. The painted court is 9 by 18, the size used in world championship play. */
export const W = 10.4, D = 20, COURT_W = 9, COURT_D = 18, ATTACK = 3, BOARD = 1, BENCH_X = W / 2 + 0.95;
export type HallKind = 'gym' | 'warehouse' | 'arena' | 'neon';
export interface Venue {
  id: string; name: string; blurb: string; hall: HallKind; accent: string;
  /** size of the room, where it has walls of its own */ hw: number; hd: number;
  /** floor colours: team 0's half, team 1's half, round the outside */ floor: [string, string, string];
  /** how loud the place is, 0 to 1 */ crowd: number;
}
export const VENUES: Venue[] = [
  { id: 'school', name: 'Westgate Gym', blurb: 'Old boards, high windows. Where everybody starts.', hall: 'gym', accent: '#1f7a8c', hw: 18, hd: 26, floor: ['wood', 'wood', 'wood'], crowd: 0 },
  { id: 'depot', name: 'The Depot', blurb: 'A cold warehouse with a painted court.', hall: 'warehouse', accent: '#e6a91a', hw: 18, hd: 26, floor: ['#6f7476', '#6f7476', '#5d6062'], crowd: 0.25 },
  { id: 'dome', name: 'The Dome', blurb: 'Full stands on all four sides.', hall: 'arena', accent: '#e8452c', hw: 0, hd: 0, floor: ['#c2412f', '#2a5fa8', '#1d2f4d'], crowd: 0.9 },
  { id: 'black', name: 'Blacklight', blurb: 'Lights down, lines glowing.', hall: 'neon', accent: '#20c8ff', hw: 0, hd: 0, floor: ['#151823', '#151823', '#0e1016'], crowd: 0.85 },
  { id: 'crown', name: 'Crown Hall', blurb: 'The world final is played here.', hall: 'arena', accent: '#f0b41c', hw: 0, hd: 0, floor: ['#1f6b5c', '#54307a', '#17181f'], crowd: 1 },
];
export const venue = (id: string) => VENUES.find(v => v.id === id) ?? VENUES[0];

const T = 0.14, wall = (x: number, z: number, w: number, d: number, h: number, noGrip = true): BoxDef => ({ x, y: 0, z, w, h, d, noGrip });
/** What bodies bump into. The side boards are low enough to vault, which is how players leave and come back. */
export const boxes = (): BoxDef[] => [
  { x: 0, y: -1, z: 0, w: W + 12, h: 1, d: D + 6 },
  wall(0, -D / 2 - 0.2, W + 6, 0.4, 5), wall(0, D / 2 + 0.2, W + 6, 0.4, 5),
  wall(-W / 2 - T / 2, 0, T, D, BOARD, false), wall(W / 2 + T / 2, 0, T, D, BOARD, false),
  wall(-W / 2 - 2.3, 0, 0.4, D, 5), wall(W / 2 + 2.3, 0, 0.4, D, 5),
];
/** Where the nth player out stands and waits. */
export const benchSpot = (team: number, n: number): [number, number] => [BENCH_X, (team ? 1 : -1) * (1.7 + n * 1.0)];
/** Balls start in a row along the middle line. */
export const ballSpot = (i: number, n: number): number => (n < 2 ? 0 : -COURT_W / 2 + 0.75 + (i * (COURT_W - 1.5)) / (n - 1));
