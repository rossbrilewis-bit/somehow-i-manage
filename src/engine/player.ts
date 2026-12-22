import { A, AttrKey, ATTRS, H, HIDDEN, Player, Pos, POSITIONS, SeasonStats } from './types';
import { abilityAt, ADJ, computeOvr, posWeights, TRAITS } from './positions';
import { chance, gauss, pick, rand, rint, weightedPick } from './rng';
import { NATION_POOL, poolNames } from '../data/names';
import { age, clamp, g, nextId } from './util';

export const emptyStats = (): SeasonStats => ({ apps: 0, sub: 0, gls: 0, ast: 0, rat: 0, mom: 0, yc: 0, rc: 0, cs: 0, mins: 0 });

export function randomName(nat: string): [string, string] {
  let pool = NATION_POOL[nat] ?? 'ENG';
  if (Array.isArray(pool)) pool = rand() < pool[2] ? pool[1] : pool[0];
  const [f, l] = poolNames(pool);
  return [pick(f), pick(l)];
}

const OUTFIELD_GK_ATTRS: AttrKey[] = ['ref', 'han', 'one', 'aer', 'kic'];
const MENTAL_DEV: AttrKey[] = ['dec', 'cmp', 'ant', 'pos', 'vis', 'tea', 'ldr'];
const PHYS_DECLINE: AttrKey[] = ['pac', 'acc', 'sta', 'agi', 'jum', 'nat'];

export interface GenOpts {
  nat: string; age: number; ovr: number; pa?: number; pos: Pos; club: number; day: number;
  hints?: Partial<Record<AttrKey, number>>; second?: Pos[]; fn?: string; ln?: string; foot?: 'R' | 'L' | 'B'; real?: boolean;
}

/** Build attributes for a target overall at a position. */
function buildAttrs(target: number, pos: Pos, ageY: number, hints?: Partial<Record<AttrKey, number>>): number[] {
  const weights = new Array(ATTRS.length).fill(0);
  for (const [i, w] of posWeights(pos)) weights[i] = w;
  const isGK = pos === 'GK';
  // archetype flavour: a random emphasis that makes players differ
  const flavour = pick([['pac', 'acc', 'agi'], ['str', 'jum', 'hea', 'agg'], ['tec', 'fir', 'fla', 'dri'], ['vis', 'pas', 'dec'], ['wor', 'sta', 'tea'], ['fin', 'cmp', 'otb'], []] as AttrKey[][]);
  const a: number[] = ATTRS.map(([k], i) => {
    let v: number;
    if (isGK && !OUTFIELD_GK_ATTRS.includes(k as AttrKey) && weights[i] === 0) v = target * 0.55 + gauss(0, 9);
    else if (!isGK && OUTFIELD_GK_ATTRS.includes(k as AttrKey)) v = rint(5, 25);
    else if (weights[i] > 0) v = target + gauss(0, 5) + 2;
    else v = target * 0.82 + gauss(0, 9);
    if (flavour.includes(k as AttrKey)) v += rint(3, 9);
    // age shaping
    if (['pac', 'acc', 'agi'].includes(k)) v += ageY < 24 ? 3 : ageY > 29 ? -(ageY - 29) * 2.2 : 0;
    if (['str'].includes(k)) v += ageY < 20 ? -(20 - ageY) * 3 : 0;
    if (MENTAL_DEV.includes(k as AttrKey)) v += ageY < 23 ? -(23 - ageY) * 1.6 : Math.min(6, (ageY - 23) * 0.8);
    if (k === 'nat' || k === 'sta') v += gauss(0, 4);
    return v;
  });
  if (hints) for (const k in hints) a[A[k as AttrKey]] = hints[k as AttrKey]!;
  const fixed = new Set(Object.keys(hints ?? {}).map(k => A[k as AttrKey]));
  // normalise so ability at position == target
  for (let iter = 0; iter < 6; iter++) {
    for (let i = 0; i < a.length; i++) a[i] = clamp(Math.round(a[i]), 1, 99);
    const cur = abilityAt(a, pos);
    const diff = target - cur;
    if (Math.abs(diff) < 0.5) break;
    let free = 0;
    for (const [i, w] of posWeights(pos)) if (!fixed.has(i)) free += w;
    const k = free > 0 ? diff / free : 0;
    for (let i = 0; i < a.length; i++) {
      if (fixed.has(i)) continue;
      a[i] += weights[i] > 0 ? k : k * 0.5;
    }
  }
  for (let i = 0; i < a.length; i++) a[i] = clamp(Math.round(a[i]), 1, 99);
  return a;
}

export function genHidden(): number[] {
  const h = HIDDEN.map(() => clamp(Math.round(gauss(56, 17)), 5, 99));
  // correlations
  if (h[H.professionalism] > 75) h[H.temperament] = Math.max(h[H.temperament], 50);
  return h;
}

export function personality(p: Player): string {
  const h = p.h, ldr = p.a[A.ldr], det = p.a[A.det];
  if (h[H.professionalism] >= 82 && det >= 75) return 'Model Professional';
  if (ldr >= 82 && det >= 70) return 'Born Leader';
  if (h[H.pressure] >= 80 && h[H.bigMatch] >= 78) return 'Big-Game Player';
  if (h[H.ambition] >= 80 && h[H.loyalty] <= 35) return 'Mercenary';
  if (h[H.ambition] >= 80) return 'Ambitious';
  if (h[H.loyalty] >= 82) return 'Loyal';
  if (h[H.temperament] <= 25) return 'Volatile';
  if (h[H.professionalism] <= 28) return 'Casual';
  if (h[H.consistency] <= 28) return 'Inconsistent';
  if (h[H.professionalism] >= 70) return 'Professional';
  if (det >= 78) return 'Determined';
  return 'Balanced';
}

export function genTraits(pos: Pos, a: number[]): number[] {
  const out: number[] = [];
  const add = (i: number, p: number) => { if (chance(p) && !out.includes(i)) out.push(i); };
  const wide = ['AMR', 'AML', 'MR', 'ML'].includes(pos);
  if (wide) { add(0, 0.35); add(8, 0.3); add(15, a[A.dri] > 75 ? 0.3 : 0.05); }
  if (pos === 'ST') { add(9, 0.3); add(18, 0.25); add(19, a[A.str] > 70 ? 0.3 : 0.05); add(12, a[A.cmp] > 70 ? 0.25 : 0.05); }
  if (['MC', 'AMC', 'DM'].includes(pos)) { add(2, a[A.vis] > 70 ? 0.3 : 0.05); add(14, a[A.pas] > 75 ? 0.25 : 0.03); add(6, 0.2); add(17, 0.15); }
  if (['DR', 'DL', 'WBR', 'WBL'].includes(pos)) { add(3, 0.3); add(10, 0.08); }
  if (pos === 'DC') { add(4, 0.25); add(16, 0.2); add(5, a[A.agg] > 70 ? 0.25 : 0.05); add(23, a[A.pas] > 68 ? 0.2 : 0.02); }
  if (pos === 'GK') { add(11, 0.3); add(22, 0.25); }
  if (a[A.lon] > 72) add(1, 0.35);
  if (a[A.set] > 75) add(24, 0.35);
  if (a[A.fla] > 78) add(20, 0.25);
  return out.slice(0, 4);
}

export function makePlayer(o: GenOpts): Player {
  const nat = o.nat;
  const [fn, ln] = o.fn !== undefined ? [o.fn, o.ln ?? ''] : randomName(nat);
  const ovr = clamp(Math.round(o.ovr), 20, 97);
  let pa = o.pa ?? potentialFor(o.age, ovr);
  pa = clamp(Math.max(pa, ovr), ovr, 99);
  const a = buildAttrs(ovr, o.pos, o.age, o.hints);
  const posMap: Partial<Record<Pos, number>> = { [o.pos]: 100 };
  if (o.second) for (const s of o.second) posMap[s] = s === o.pos ? 100 : Math.max(posMap[s] ?? 0, rint(88, 100));
  else for (const [s, pr] of ADJ[o.pos]) if (chance(pr)) posMap[s] = rint(55, 96);
  const ht = o.pos === 'GK' ? rint(183, 199) : o.pos === 'DC' ? rint(178, 196) : o.pos === 'ST' ? rint(172, 195) : rint(165, 188);
  const p: Player = {
    id: nextId(), fn, ln, nat, dob: o.day - Math.round(o.age * 365.25 + rint(0, 364)),
    pos: posMap, best: o.pos, a, h: genHidden(), pa, ovr,
    foot: o.foot ?? (['DL', 'WBL', 'ML'].includes(o.pos) ? (chance(0.7) ? 'L' : 'R') : ['AMR', 'MR'].includes(o.pos) ? (chance(0.4) ? 'L' : 'R') : chance(0.18) ? 'L' : chance(0.08) ? 'B' : 'R'),
    ht, traits: genTraits(o.pos, a), club: o.club, wage: 0, until: 0, status: 3, morale: 65 + rint(0, 15), cond: 95, sharp: 60, jaded: 0,
    ban: 0, yc: 0, form: [], st: emptyStats(), hist: [], rep: 0, caps: 0, igls: 0, value: 0, joined: o.day, gp: 0, prog: [],
  };
  if (o.real) p.real = true;
  const c = computeOvr(p);
  p.ovr = c.ovr; p.best = c.best;
  if (p.pa < p.ovr) p.pa = p.ovr;
  p.rep = clamp(Math.round((p.ovr - 45) * 1.9 + gauss(0, 5)), 1, 99);
  p.value = playerValue(p, o.day);
  return p;
}

export function potentialFor(ageY: number, ovr: number): number {
  const headroom = ageY <= 17 ? 20 : ageY <= 19 ? 16 : ageY <= 21 ? 11 : ageY <= 23 ? 7 : ageY <= 25 ? 3.5 : ageY <= 27 ? 1.2 : 0;
  return clamp(Math.round(ovr + Math.max(0, headroom * (0.3 + rand() * 0.9) + gauss(0, 2))), ovr, 97);
}

// ---------- economics ----------
function youthFactor(a: number): number {
  return a <= 18 ? 0.55 : a === 19 ? 0.5 : a === 20 ? 0.45 : a === 21 ? 0.4 : a === 22 ? 0.32 : a === 23 ? 0.25 : a === 24 ? 0.17 : a === 25 ? 0.1 : a === 26 ? 0.04 : 0;
}
function ageValueFactor(a: number): number {
  return a <= 27 ? 1 : a === 28 ? 0.9 : a === 29 ? 0.8 : a === 30 ? 0.68 : a === 31 ? 0.55 : a === 32 ? 0.42 : a === 33 ? 0.3 : a === 34 ? 0.2 : 0.12;
}
export function effOvr(p: Player, day: number): number {
  const ag = Math.floor((day - p.dob) / 365.25);
  return p.ovr + (p.pa - p.ovr) * youthFactor(ag);
}
export function playerValue(p: Player, day: number): number {
  const ag = Math.floor((day - p.dob) / 365.25);
  let e = effOvr(p, day);
  if (e > 85) e = 85 + (e - 85) * 0.6;
  let v = 52e6 * Math.exp(0.16 * (e - 80));
  v *= ageValueFactor(ag);
  v *= 0.3 + 0.7 * Math.pow(p.rep / 100, 1.5);
  if (p.best === 'GK') v *= 0.65;
  const season = seasonOfDay(day);
  const yearsLeft = p.until - season - 1; // contract ending at end of this season => 0
  if (p.club >= 0) v *= yearsLeft <= 0 ? 0.45 : yearsLeft === 1 ? 0.8 : 1;
  if (v > 1e6) v = Math.round(v / 250000) * 250000; else if (v > 1e5) v = Math.round(v / 25000) * 25000; else v = Math.round(v / 5000) * 5000;
  return Math.max(v, 10000);
}
export function seasonOfDay(day: number): number {
  // season year starts 1 July
  const d = new Date(Date.UTC(2026, 6, 1) + day * 86400000);
  return d.getUTCMonth() >= 6 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
}
/** Market wage per week for a player (what a typical top-flight club would pay). */
export function marketWage(p: Player, day: number): number {
  let e = effOvr(p, day);
  if (e > 86) e = 86 + (e - 86) * 0.7;
  let w = 70000 * Math.exp(0.18 * (e - 80)) * (0.7 + 0.6 * p.rep / 100);
  const ag = Math.floor((day - p.dob) / 365.25);
  if (ag < 20) w *= 0.55;
  return Math.max(200, w > 10000 ? Math.round(w / 500) * 500 : Math.round(w / 50) * 50);
}

// ---------- development ----------
const FOCUS: Record<string, AttrKey[]> = {
  Attacking: ['fin', 'otb', 'fir', 'cmp', 'lon'],
  Playmaking: ['pas', 'vis', 'tec', 'dec', 'fir'],
  Defending: ['tck', 'mar', 'pos', 'ant', 'hea'],
  Physical: ['pac', 'acc', 'sta', 'str', 'agi', 'nat'],
  'Set Pieces': ['set', 'cro', 'lon'],
  Goalkeeping: ['ref', 'han', 'one', 'aer', 'kic'],
  Mental: ['dec', 'cmp', 'ant', 'tea', 'wor', 'det'],
  Aerial: ['hea', 'jum', 'str', 'bra'],
  Wide: ['cro', 'dri', 'pac', 'acc', 'sta'],
  Dribbling: ['dri', 'fla', 'tec', 'agi', 'acc'],
};
export const FOCUS_NAMES = Object.keys(FOCUS);

function growthPerYear(ag: number): number {
  const t: Record<number, number> = { 15: 7, 16: 7, 17: 7, 18: 6.5, 19: 6, 20: 5, 21: 4.2, 22: 3.4, 23: 2.6, 24: 1.8, 25: 1.2, 26: 0.7, 27: 0.3, 28: 0, 29: -0.5, 30: -1.1, 31: -1.7, 32: -2.4, 33: -3, 34: -3.7 };
  return ag < 15 ? 7 : ag > 34 ? -4.6 : t[ag];
}

export function growthPerYearAt(ag: number): number { return growthPerYear(ag); }
/** How fast a growing player develops (1 = average), shared by real development and forecasts. */
export function growthFactor(p: Player, ag: number, ovr: number, ctx: DevContext): number {
  const prof = p.h[H.professionalism] / 99, det = p.a[A.det] / 99;
  let f = 0.72 + 0.35 * prof + 0.15 * det;
  f *= 0.82 + 0.3 * ctx.train;
  f *= 0.85 + 0.25 * (ag < 20 && ctx.youthCoach !== undefined ? Math.max(ctx.coach, ctx.youthCoach) : ctx.coach);
  // first-team football matters most for youngsters
  f *= ag < 19 ? 0.85 + 0.35 * Math.min(1, ctx.minutesShare * 2) : 0.62 + (ag <= 21 ? 0.58 : 0.48) * Math.min(1, ctx.minutesShare * 1.5);
  if (p.gem && ag <= 21) f *= ovr < 80 ? 1.25 : ovr < 87 ? 1.08 : 1;   // gems race to the top, then grow like anyone else
  f *= 0.92 + ctx.intensity * 0.06;
  if (p.focus) f *= 1.05;
  return f;
}
/** How fast an ageing player declines (multiplies a negative rate). */
export function declineFactor(p: Player): number {
  return (1.42 - 0.6 * (p.a[A.nat] / 99)) * (1.18 - 0.3 * (p.h[H.professionalism] / 99));
}

export interface DevContext { train: number; coach: number; intensity: number; minutesShare: number; youthCoach?: number }

/** Weekly development for one player. ctx values: train/coach 0..1, intensity 0..2 */
export function developWeek(p: Player, day: number, ctx: DevContext) {
  const ag = Math.floor((day - p.dob) / 365.25);
  let rate = growthPerYear(ag) / 52;
  if (p.inj && p.inj.days > 14) rate = Math.min(rate, 0) - 0.01;
  if (rate > 0) {
    const gap = p.pa - p.ovr;
    if (gap <= 0) { p.gp = 0; return finishDev(p, ag); }
    rate *= Math.min(1, gap / 8);
    rate *= growthFactor(p, ag, p.ovr, ctx);
    rate *= 0.6 + rand() * 0.8; // weekly noise (averages 1)
  } else {
    rate *= declineFactor(p);
  }
  p.gp += rate;
  if (Math.abs(p.gp) <= 0.04) return finishDev(p, ag);
  const sign = p.gp > 0 ? 1 : -1;
  const pw = posWeights(p.best);
  const wmap = WMAP[p.best];
  const focusSet = p.focus && FOCUS[p.focus] ? FOCUS_IDX[p.focus] : null;
  const wts = new Float64Array(ATTRS.length);
  let tot = 0;
  for (let i = 0; i < wts.length; i++) {
    let w: number;
    if (sign > 0) {
      if (p.a[i] >= 99 || (p.best !== 'GK' && i >= A.ref)) w = 0;
      else w = (wmap[i] || 0.015) * (focusSet && focusSet.has(i) ? 3.5 : 1);
    } else {
      if (p.a[i] <= 1) w = 0;
      else if (PHYS_IDX.has(i)) w = 0.18;
      else if (MENT_IDX.has(i)) w = 0.005;
      else w = (wmap[i] || 0.01) * 0.6;
    }
    wts[i] = w; tot += w;
  }
  void pw;
  let guard = 0;
  while (Math.abs(p.gp) > 0.04 && guard++ < 30 && tot > 0) {
    let r = rand() * tot, idx = 0;
    for (; idx < wts.length - 1; idx++) { r -= wts[idx]; if (r <= 0) break; }
    p.a[idx] = clamp(p.a[idx] + sign, 1, 99);
    p.gp -= sign * Math.max(wmap[idx] || 0, 0.025);
    if (p.a[idx] >= 99 || p.a[idx] <= 1) { tot -= wts[idx]; wts[idx] = 0; }
  }
  finishDev(p, ag);
}
const WMAP: Record<string, number[]> = {};
for (const pos of POSITIONS) { const arr = new Array(ATTRS.length).fill(0); for (const [i, w] of posWeights(pos)) arr[i] = w; WMAP[pos] = arr; }
const PHYS_IDX = new Set(PHYS_DECLINE.map(k => A[k]));
const MENT_IDX = new Set(MENTAL_DEV.map(k => A[k]));
const FOCUS_IDX: Record<string, Set<number>> = Object.fromEntries(Object.entries(FOCUS).map(([k, v]) => [k, new Set(v.map(x => A[x]))]));

function finishDev(p: Player, ag: number) {
  // older players still gain mental experience
  if (ag >= 26 && ag <= 33 && chance(0.04)) { const k = A[pick(MENTAL_DEV)]; p.a[k] = clamp(p.a[k] + 1, 1, 99); }
  // position retraining
  if (p.posTrain) {
    const cur = p.pos[p.posTrain] ?? 20;
    const gain = 1.2 + (p.h[H.adaptability] / 99) * 1.5;
    p.pos[p.posTrain] = clamp(Math.round(cur + gain), 1, 100);
    if (p.pos[p.posTrain]! >= 100) p.posTrain = undefined;
  }
  const c = computeOvr(p);
  p.ovr = c.ovr; p.best = c.best;
}

export function shortPersonalityDesc(p: Player): string[] {
  const out: string[] = [];
  const h = p.h;
  if (h[H.injuryProne] > 75) out.push('Injury prone');
  if (h[H.injuryProne] < 20) out.push('Rarely injured');
  if (h[H.consistency] > 78) out.push('Very consistent');
  if (h[H.consistency] < 30) out.push('Inconsistent');
  if (h[H.bigMatch] > 78) out.push('Thrives in big matches');
  if (h[H.bigMatch] < 25) out.push('Can go missing in big games');
  if (h[H.temperament] < 25) out.push('Hot-headed');
  if (h[H.adaptability] > 78) out.push('Settles quickly abroad');
  if (h[H.ambition] > 80) out.push('Wants to play at the highest level');
  if (h[H.loyalty] > 80) out.push('Very loyal to his club');
  if (p.a[A.sta] > 85) out.push('Tireless engine');
  if (p.a[A.nat] > 85) out.push('Recovers very quickly');
  if (p.a[A.nat] < 40) out.push('Slow to recover between games');
  return out;
}

export function randomPosition(): Pos {
  return weightedPick([...POSITIONS], p => ({ GK: 3, DR: 2, DC: 4, DL: 2, WBR: 0.4, WBL: 0.4, DM: 2, MR: 1, MC: 3.2, ML: 1, AMR: 1.6, AMC: 1.4, AML: 1.6, ST: 3.2 } as Record<Pos, number>)[p]);
}


