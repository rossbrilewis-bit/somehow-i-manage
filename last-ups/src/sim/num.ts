// Small sums used everywhere, and dice that roll the same on every phone.
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const sat = (v: number) => clamp(v, 0, 1);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => { t = sat(t); return t * t * (3 - 2 * t); };
export const DEG = Math.PI / 180;
export class Rnd {
  s: number;
  constructor(s: number) { this.s = Math.max(1, Math.floor(Math.abs(s)) % 2147483646); this.next(); }
  next() { this.s = (this.s * 16807) % 2147483647; return this.s / 2147483647; }
  range(a: number, b: number) { return a + this.next() * (b - a); }
  int(n: number) { return Math.floor(this.next() * n); }
  pick<T>(a: readonly T[]) { return a[this.int(a.length)]; }
  /** a bell curve round 0 */
  bell() { return Math.sqrt(-2 * Math.log(this.next() || 1e-9)) * Math.cos(Math.PI * 2 * this.next()); }
  shuffle<T>(a: readonly T[]) { const o = [...a]; for (let i = o.length - 1; i > 0; i--) { const k = this.int(i + 1); [o[i], o[k]] = [o[k], o[i]]; } return o; }
}
