// Maths that gives the same answer on every phone. JavaScript only promises exact results for + - * / and sqrt,
// so the movement code never calls Math.sin and friends. That is what lets two phones run the same chase from inputs alone.
export const PI = 3.141592653589793, TAU = 6.283185307179586, DEG = PI / 180;
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const sat = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => { t = sat(t); return t * t * (3 - 2 * t); };
export const toward = (v: number, to: number, by: number) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));
export const len = (x: number, z: number) => Math.sqrt(x * x + z * z);
export const wrap = (a: number) => a - TAU * Math.floor((a + PI) / TAU);
export function sin(x: number) {
  x = wrap(x); if (x > PI / 2) x = PI - x; else if (x < -PI / 2) x = -PI - x;
  const q = x * x; return x * (1 + q * (-1 / 6 + q * (1 / 120 + q * (-1 / 5040 + q * (1 / 362880 - q / 39916800)))));
}
export const cos = (x: number) => sin(x + PI / 2);
export function atan2(y: number, x: number) {
  if (x === 0 && y === 0) return 0;
  const ax = Math.abs(x), ay = Math.abs(y), flip = ay > ax; let t = flip ? ax / ay : ay / ax, add = 0;
  if (t > 0.4142135623730951) { t = (t - 1) / (t + 1); add = PI / 4; }
  const q = t * t; let r = add + t * (1 + q * (-1 / 3 + q * (1 / 5 + q * (-1 / 7 + q * (1 / 9 + q * (-1 / 11 + q * (1 / 13 - q / 15)))))));
  if (flip) r = PI / 2 - r; if (x < 0) r = PI - r; return y < 0 ? -r : r;
}
/** Heading of a ground vector. 0 faces +Z, a quarter turn faces +X. */
export const headingOf = (x: number, z: number) => atan2(x, z);
export const angleBetween = (a: number, b: number) => wrap(b - a);
