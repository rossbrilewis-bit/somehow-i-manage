// The ball in the air and on the ground, worked out sixty times a second.
import { DEG } from './num';
import { fence, type Park } from './parks';
import type { Hit } from './swing';
export const DT = 1 / 60;
export interface Flight { /** x, y, z for every sixtieth of a second */ p: Float32Array; n: number; /** seconds until it first touches the ground */ land: number; /** seconds until it goes over the fence, or 0 */ gone: number; /** seconds until it hits the fence, or 0 */ wall: number; fair: boolean; /** metres from the plate to where it lands, or would have */ dist: number; /** highest point */ top: number }
const DRAG = 0.0056, LIFT = 0.0021;
export const START = { y: 0.85, z: -0.25 };
export function fly(park: Park, h: Hit, y0 = START.y, x0 = 0): Flight {
  const N = 60 * 11, p = new Float32Array(N * 3), a = h.spray * DEG, l = h.la * DEG, c = Math.cos(l), dirx = Math.sin(a), dirz = -Math.cos(a); let vh = h.ev * c, vy = h.ev * Math.sin(l), r = 0, y = y0, n = 0, land = 0, gone = 0, wall = 0, top = y0, back = 1, dist = 0; const fair = Math.abs(h.spray) <= 45, [fr, fh] = fence(park, h.spray), lift = h.la > 6 ? LIFT * Math.min(1, h.la / 20) : 0; const out = !fair ? Math.abs(h.spray) : 0;
  // foul ground ends sooner the further round it goes
  const wallAt = fair ? fr : Math.min(fr, out > 90 ? park.back / Math.max(0.2, Math.cos((180 - out) * DEG)) : park.side / Math.max(0.05, Math.sin((out - 45) * DEG)) + 2);
  const wallHigh = fair ? fh : 3.2;
  for (; n < N; n++) {
    p[n * 3] = x0 + dirx * r; p[n * 3 + 1] = y; p[n * 3 + 2] = START.z + dirz * r; if (land && vh < 0.15 && y < 0.08) { n++; break; }
    const v = Math.hypot(vh, vy); if (!land || y > 0.05 || vy > 0.5) { const k = DRAG * v; vh -= (k * vh + lift * v * vy * (gone || land ? 0 : 1)) * DT; vy -= (9.81 + k * vy - lift * v * vh * (gone || land ? 0 : 1)) * DT; } else { vh = Math.max(0, vh - (2.2 + vh * 0.22) * DT); vy = 0; }
    const was = r; r += vh * back * DT; y += vy * DT; if (y > top) top = y;
    if (y <= 0.037) { y = 0.037; if (!land) { land = (n + 1) * DT; dist = dist || r; } if (vy < -1) { vy *= -0.46; vh *= 0.76; } else vy = 0; }
    if (!wall && !gone && was < wallAt && r >= wallAt) { if (y > wallHigh) gone = (n + 1) * DT; else { wall = (n + 1) * DT; r = wallAt - 0.02; vh *= 0.32; back = -1; vy *= 0.6; } }
  }
  // how far it would have gone without a fence in the way
  if (wall && (!land || wall < land)) dist = wallAt; return { p, n, land: land || n * DT, gone, wall, fair, dist, top };
}
export const ballAt = (f: Flight, t: number, o: { x: number; y: number; z: number }) => { const i = Math.min(f.n - 1.001, Math.max(0, t / DT)), a = Math.floor(i), k = i - a, p = f.p; o.x = p[a * 3] * (1 - k) + p[a * 3 + 3] * k; o.y = p[a * 3 + 1] * (1 - k) + p[a * 3 + 4] * k; o.z = p[a * 3 + 2] * (1 - k) + p[a * 3 + 5] * k; return o; };
