// The six ballparks. Home plate is the middle of the world, centre field is towards -z and first base is towards +x.
// A direction in the field is an angle from centre: -45 is the left field line, 45 the right.
import { DEG, clamp } from './num';
export type ParkId = 'yard' | 'school' | 'county' | 'dock' | 'metro' | 'lantern';
export interface Park {
  id: ParkId; name: string; where: string; league: string;
  /** metres between bases, and from the pitcher to the plate */ base: number; mound: number;
  /** the fence: direction, distance, height, going round from left to right */ fence: [number, number, number][];
  /** how far the seats or walls are outside the foul lines, and behind the plate */ side: number; back: number;
  /** who is in the field */ men: Post[];
}
export type Post = 'P' | 'C' | '1B' | '2B' | 'SS' | '3B' | 'LF' | 'CF' | 'RF';
const ALL: Post[] = ['P', 'C', '1B', '2B', 'SS', '3B', 'LF', 'CF', 'RF'];
export const PARKS: Park[] = [
  { id: 'yard', name: 'Number 9', where: 'Quarry Lane', league: 'Backyard', base: 13, mound: 11.5, fence: [[-45, 36, 1.9], [-20, 41, 1.9], [0, 44, 1.9], [20, 42, 1.9], [45, 37, 1.9]], side: 7, back: 7, men: ['P', 'C', '1B', 'SS', 'LF', 'RF'] },
  { id: 'school', name: 'Hollis Field', where: 'Hollis High', league: 'School', base: 18.3, mound: 14, fence: [[-45, 58, 1.6], [-22, 65, 1.6], [0, 69, 1.6], [22, 65, 1.6], [45, 59, 1.6]], side: 9, back: 9, men: ALL },
  { id: 'county', name: 'Tanner Park', where: 'Three Rivers', league: 'Regional', base: 23, mound: 16.6, fence: [[-45, 74, 2.4], [-22, 84, 2.4], [0, 89, 2.4], [22, 83, 2.4], [45, 72, 2.4]], side: 11, back: 11, men: ALL },
  { id: 'dock', name: 'Harbour Yard', where: 'Port Ellison', league: 'National', base: 27.4, mound: 18.4, fence: [[-45, 90, 3], [-22, 102, 3], [0, 108, 3], [14, 104, 3], [16, 98, 7.5], [45, 84, 7.5]], side: 13, back: 14, men: ALL },
  { id: 'metro', name: 'Meridian Field', where: 'Capital City', league: 'Professional', base: 27.4, mound: 18.4, fence: [[-45, 98, 2.6], [-22, 111, 2.6], [0, 118, 2.6], [22, 111, 2.6], [45, 98, 2.6]], side: 14, back: 15, men: ALL },
  { id: 'lantern', name: 'The Lantern', where: 'The Grand Final', league: 'World Final', base: 27.4, mound: 18.4, fence: [[-45, 101, 4], [-30, 112, 4], [-8, 125, 3], [8, 125, 3], [30, 112, 4], [45, 101, 4]], side: 14, back: 15, men: ALL },
];
export const park = (id: string) => PARKS.find(p => p.id === id) ?? PARKS[0];
/** distance and height of the fence in a direction, in degrees */
export function fence(p: Park, a: number): [number, number] {
  const f = p.fence; a = clamp(a, -45, 45); let i = 0; while (i < f.length - 2 && a > f[i + 1][0]) i++;
  const [x, y] = [f[i], f[i + 1]], t = (a - x[0]) / (y[0] - x[0]), P = (q: number[]) => [Math.sin(q[0] * DEG) * q[1], -Math.cos(q[0] * DEG) * q[1]], [ax, az] = P(x), [bx, bz] = P(y);
  // straight panels between the posts, as they are built
  const dx = Math.sin(a * DEG), dz = -Math.cos(a * DEG), ex = bx - ax, ez = bz - az, r = (ax * ez - az * ex) / (dx * ez - dz * ex); return [r, Math.abs(y[0] - x[0]) < 4 ? Math.max(x[2], y[2]) : x[2] + (y[2] - x[2]) * t];
}
export const at = (a: number, r: number): [number, number] => [Math.sin(a * DEG) * r, -Math.cos(a * DEG) * r];
/** where a base is: 0 and 4 are home */
export const bag = (p: Park, b: number): [number, number] => { const d = p.base * Math.SQRT1_2; return b === 1 ? [d, -d] : b === 2 ? [0, -2 * d] : b === 3 ? [-d, -d] : [0, 0]; };
/** where somebody stands before the pitch */
export function spot(p: Park, m: Post): [number, number] {
  const B = p.base, few = p.men.length < 9;
  switch (m) {
    case 'P': return [0, -p.mound]; case 'C': return [0, 1.55]; case '1B': return at(few ? 30 : 37, B * 1.12); case '2B': return at(15, B * 1.42); case 'SS': return at(few ? -22 : -15, B * 1.42); case '3B': return at(-37, B * 1.12);
    case 'LF': return at(few ? -20 : -28, fence(p, -28)[0] * 0.75); case 'CF': return at(0, fence(p, 0)[0] * 0.77); case 'RF': return at(few ? 18 : 28, fence(p, 28)[0] * 0.75);
  }
}
