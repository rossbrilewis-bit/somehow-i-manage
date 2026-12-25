// Small maths shared by everything that moves.
export const PI = Math.PI, TAU = PI * 2;
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const sat = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => { t = sat(t); return t * t * (3 - 2 * t); };
export const len = (x: number, z: number) => Math.sqrt(x * x + z * z);
export const wrap = (a: number) => a - TAU * Math.floor((a + PI) / TAU);
/** Heading of a ground vector. 0 faces +Z, a quarter turn faces +X. */
export const headingOf = (x: number, z: number) => Math.atan2(x, z);
