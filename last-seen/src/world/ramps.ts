// Ramps to jump from. Each runs straight along a street or across a yard, starts flat and gets steeper to its lip.
import { spot, type Spot } from './ground';
export type RampKind = 'steel' | 'wood' | 'dirt' | 'steps';
export interface Ramp { id: string; name: string; /** middle of the low end, in the plan */ x: number; z: number; /** which way you drive up: 0 +z, 1 +x, 2 -z, 3 -x */ q: 0 | 1 | 2 | 3; l: number; w: number; h: number; k: RampKind; /** ground kept free before and after it, in metres */ run: number; land: number; g0: number; g1: number }
const R = (id: string, name: string, x: number, z: number, q: Ramp['q'], k: RampKind, l: number, h: number, w: number, run: number, land: number): Ramp => ({ id, name, x, z, q, l, w, h, k, run, land, g0: 0, g1: 0 });
export const DIR: [number, number][] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
export const RAMPS: Ramp[] = [
  /* over the river, where the streets have no bridge. There is one on each side, so the far one catches you */
  R('heronE', 'Heron St river jump', -78.5, -460, 1, 'steel', 19, 5.1, 7, 16, 0), R('heronW', 'Heron St river jump, back', 28.5, -460, 3, 'steel', 19, 5.1, 7, 16, 0),
  R('pelicanE', 'Pelican St river jump', -78.5, 90, 1, 'steel', 19, 5.1, 7, 16, 0), R('pelicanW', 'Pelican St river jump, back', 28.5, 90, 3, 'steel', 19, 5.1, 7, 16, 0),
  /* the beach */ R('pier', 'Pier hop', 658, -3, 0, 'wood', 13, 2.5, 5.5, 30, 45), R('north', 'North sands', 648, -390, 0, 'dirt', 12, 2.3, 6, 40, 45), R('south', 'South sands', 648, 400, 2, 'dirt', 12, 2.3, 6, 40, 45),
  /* through the gardens behind Ocean Drive, over a whole street */ R('coral', 'Heron St flyover', 521, -497, 0, 'wood', 14, 3, 5.5, 45, 55), R('ocean', 'Pelican St flyover', 521, 53, 0, 'wood', 14, 3, 5.5, 45, 55),
  /* yards */ R('smoke', 'Back lot', -335, 62, 0, 'steel', 9, 1.9, 5, 45, 45), R('yard', 'Warehouse row', -515, 149, 1, 'wood', 10, 2.1, 5, 30, 45), R('boxes', 'Over the containers', -672, 432, 1, 'steel', 15, 4.1, 6, 44, 58),
  /* parks */ R('grove', 'Grove Park', -330, -400, 1, 'dirt', 11, 2.2, 6, 45, 50), R('west', 'West Park', -632, -160, 2, 'dirt', 11, 2.2, 6, 50, 50),
  /* up the steps and off the top */ R('mall', 'Galleria steps', 480, -166, 0, 'steps', 16, 3, 9, 26, 60), R('tower', 'Tower steps', 92, 122, 0, 'steps', 14, 2.6, 8, 20, 36),
];
const O: Spot = { y: 0, on: 0, road: null }, POW: Record<RampKind, number> = { steel: 1.55, wood: 1.5, dirt: 1.45, steps: 1 }, TOP = 0.7;
for (const r of RAMPS) { const [sx, sz] = DIR[r.q]; r.g0 = spot(r.x, r.z, O).y; r.g1 = spot(r.x + sx * (r.l - 0.3), r.z + sz * (r.l - 0.3), O).y; }
/** how high it is `u` (0 to 1) of the way up, above the street */
export const rise = (r: Ramp, u: number) => (r.k === 'steps' ? r.h * Math.min(1, u / TOP) : r.h * u ** POW[r.k]);
export const STEP_TOP = TOP;
/** the ground round a ramp from `a` metres before its foot to `b` metres past its lip, `w` metres to each side */
export const strip = (r: Ramp, a: number, b: number, w: number) => { const [sx, sz] = DIR[r.q], x0 = r.x - sx * a, z0 = r.z - sz * a, x1 = r.x + sx * (r.l + b), z1 = r.z + sz * (r.l + b); return { x0: Math.min(x0, x1) - (sx ? 0 : w), x1: Math.max(x0, x1) + (sx ? 0 : w), z0: Math.min(z0, z1) - (sz ? 0 : w), z1: Math.max(z0, z1) + (sz ? 0 : w) }; };
const BOX = RAMPS.map(r => strip(r, 0, 0, r.w / 2)), A = { y: 0, /** up per metre, along x and z */ dx: 0, dz: 0, r: RAMPS[0] };
/** the ramp at this place in the plan, how high its top is and how steep. The same object is handed back every time */
export function rampAt(x: number, z: number) {
  for (let i = 0; i < BOX.length; i++) { const b = BOX[i]; if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue; const r = RAMPS[i], [sx, sz] = DIR[r.q], u = Math.min(1, Math.max(0, ((x - r.x) * sx + (z - r.z) * sz) / r.l)), g = (r.g1 - r.g0) / r.l, s = g + (r.k === 'steps' ? (u < TOP ? r.h / TOP / r.l : 0) : r.h * POW[r.k] * Math.max(u, 0.02) ** (POW[r.k] - 1) / r.l); A.y = r.g0 + (r.g1 - r.g0) * u + rise(r, u); A.dx = sx * s; A.dz = sz * s; A.r = r; return A; }
  return null;
}
