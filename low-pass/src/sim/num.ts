// Small maths, dice that every phone rolls the same, and the noise that hills are made of.
export const PI = Math.PI, TAU = PI * 2;
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const sat = (v: number) => clamp(v, 0, 1);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const wrap = (a: number) => a - TAU * Math.floor((a + PI) / TAU);
export const ease = (a: number, b: number, v: number) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** how far a value moves towards its goal in dt at this rate, whatever the frame rate */
export const near = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
export class Dice {
  constructor(private s: number) { this.s = (s >>> 0) || 1; }
  next() { let t = (this.s = (this.s + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  in(a: number, b: number) { return a + (b - a) * this.next(); }
  pick<T>(l: readonly T[]): T { return l[Math.floor(this.next() * l.length)]; }
  mix<T>(l: T[]): T[] { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }
}
const hash = (x: number, y: number, s: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** smooth noise, 0 to 1. Whole-number hashing only, so it is the same on every phone. */
export function noise(x: number, y: number, s: number) {
  const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  const p = hash(X, Y, s), q = hash(X + 1, Y, s), r = hash(X, Y + 1, s), t = hash(X + 1, Y + 1, s);
  return p + (q - p) * a + (r - p) * b + (p - q - r + t) * a * b;
}
export function fbm(x: number, y: number, s: number, n: number) { let v = 0, a = 0.5, t = 0; for (let i = 0; i < n; i++) { v += noise(x, y, s + i) * a; t += a; a *= 0.5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; } return v / t; }
/** sharp ridges, 0 to 1 */
export function ridge(x: number, y: number, s: number, n: number) { let v = 0, a = 0.5, t = 0; for (let i = 0; i < n; i++) { const r = 1 - Math.abs(noise(x, y, s + i) * 2 - 1); v += r * r * a; t += a; a *= 0.5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; } return v / t; }
