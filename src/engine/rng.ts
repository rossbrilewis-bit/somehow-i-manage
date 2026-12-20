// Seeded RNG (mulberry32) so a save always continues deterministically from its stored state.
let state = 0x9e3779b9;

export function seedRng(s: number) { state = s >>> 0; }
export function getRngState() { return state >>> 0; }

export function rand(): number {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const rint = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
export const rfloat = (lo: number, hi: number) => lo + rand() * (hi - lo);
export const chance = (p: number) => rand() < p;
export function pick<T>(arr: readonly T[]): T { return arr[Math.floor(rand() * arr.length)]; }

/** Approximately normal via sum of uniforms. */
export function gauss(mean = 0, sd = 1): number {
  let s = 0;
  for (let i = 0; i < 6; i++) s += rand();
  return mean + (s - 3) * sd * 1.414;
}

export function weightedPick<T>(items: readonly T[], weight: (t: T) => number): T {
  let total = 0;
  for (const it of items) total += Math.max(0, weight(it));
  if (total <= 0) return items[Math.floor(rand() * items.length)];
  let r = rand() * total;
  for (const it of items) {
    r -= Math.max(0, weight(it));
    if (r <= 0) return it;
  }
  return items[items.length - 1];
}

export function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function poisson(lambda: number): number {
  const L = Math.exp(-lambda);
  let k = 0, p = 1;
  do { k++; p *= rand(); } while (p > L && k < 15);
  return k - 1;
}
