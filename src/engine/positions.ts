import { A, AttrKey, Player, Pos, POSITIONS } from './types';

// Attribute weights that define how good a player is in each position.
const W: Record<Pos, Partial<Record<AttrKey, number>>> = {
  GK: { ref: 6, han: 5, one: 4, aer: 4, kic: 2, pos: 3, dec: 2, cmp: 2, ant: 2, agi: 3, jum: 1, cmn: 0 } as any,
  DC: { tck: 5, mar: 5, hea: 4, pos: 5, jum: 3, str: 3, ant: 3, dec: 3, cmp: 2, pac: 2, bra: 2, pas: 1, fir: 1, acc: 1 },
  DR: { tck: 4, mar: 3, pos: 3, pac: 3, acc: 3, sta: 3, cro: 2, wor: 2, ant: 2, dec: 2, dri: 1, pas: 2, tea: 2, agi: 1 },
  DL: { tck: 4, mar: 3, pos: 3, pac: 3, acc: 3, sta: 3, cro: 2, wor: 2, ant: 2, dec: 2, dri: 1, pas: 2, tea: 2, agi: 1 },
  WBR: { cro: 4, pac: 3, acc: 3, sta: 4, wor: 3, dri: 3, tck: 2, mar: 1, pos: 1, otb: 2, tea: 2, pas: 2, dec: 1, fir: 1 },
  WBL: { cro: 4, pac: 3, acc: 3, sta: 4, wor: 3, dri: 3, tck: 2, mar: 1, pos: 1, otb: 2, tea: 2, pas: 2, dec: 1, fir: 1 },
  DM: { tck: 4, mar: 2, pos: 5, pas: 4, ant: 3, dec: 4, tea: 3, wor: 3, cmp: 2, sta: 2, str: 2, fir: 2, vis: 1 },
  MC: { pas: 5, vis: 4, dec: 4, fir: 3, tec: 3, tea: 3, wor: 2, sta: 2, cmp: 3, ant: 2, tck: 1, lon: 1, otb: 2, dri: 1, pos: 1 },
  MR: { cro: 4, dri: 4, pac: 3, acc: 3, sta: 3, wor: 2, pas: 3, tec: 3, otb: 2, fir: 2, tea: 1, dec: 1, agi: 1 },
  ML: { cro: 4, dri: 4, pac: 3, acc: 3, sta: 3, wor: 2, pas: 3, tec: 3, otb: 2, fir: 2, tea: 1, dec: 1, agi: 1 },
  AMC: { pas: 4, vis: 5, tec: 4, fir: 4, dri: 3, dec: 3, cmp: 3, otb: 3, lon: 2, fla: 2, fin: 2, agi: 2, acc: 1 },
  AMR: { dri: 5, pac: 4, acc: 4, tec: 3, fir: 3, cro: 2, fla: 3, otb: 3, fin: 3, agi: 3, pas: 2, vis: 1, dec: 1, cmp: 1 },
  AML: { dri: 5, pac: 4, acc: 4, tec: 3, fir: 3, cro: 2, fla: 3, otb: 3, fin: 3, agi: 3, pas: 2, vis: 1, dec: 1, cmp: 1 },
  ST: { fin: 6, otb: 5, cmp: 4, fir: 4, ant: 3, pac: 3, acc: 4, hea: 3, dri: 2, tec: 2, str: 2, dec: 1, agi: 1, jum: 1 },
};

const WEIGHTS: Record<Pos, [number, number][]> = {} as any;
for (const p of POSITIONS) {
  const entries = Object.entries(W[p]).filter(([k]) => k in A) as [AttrKey, number][];
  const tot = entries.reduce((s, [, w]) => s + w, 0);
  WEIGHTS[p] = entries.map(([k, w]) => [A[k], w / tot]);
}
export const posWeights = (p: Pos) => WEIGHTS[p];
export const keyAttrs = (p: Pos): AttrKey[] => (Object.entries(W[p]) as [AttrKey, number][]).filter(([k]) => k in A).sort((a, b) => b[1] - a[1]).slice(0, 7).map(e => e[0]);

/** Raw ability at a position from attributes (1-99). */
export function abilityAt(attrs: number[], p: Pos): number {
  let s = 0;
  for (const [i, w] of WEIGHTS[p]) s += attrs[i] * w;
  return s;
}

// Which positions are similar (for generated secondary positions and natural familiarity spread)
export const ADJ: Record<Pos, [Pos, number][]> = {
  GK: [],
  DC: [['DR', 0.2], ['DL', 0.2], ['DM', 0.2]],
  DR: [['WBR', 0.65], ['DC', 0.2], ['MR', 0.25], ['DL', 0.12]],
  DL: [['WBL', 0.65], ['DC', 0.2], ['ML', 0.25], ['DR', 0.12]],
  WBR: [['DR', 0.75], ['MR', 0.4], ['AMR', 0.15]],
  WBL: [['DL', 0.75], ['ML', 0.4], ['AML', 0.15]],
  DM: [['MC', 0.6], ['DC', 0.25]],
  MC: [['DM', 0.5], ['AMC', 0.4], ['MR', 0.12], ['ML', 0.12]],
  MR: [['AMR', 0.6], ['WBR', 0.3], ['ML', 0.15], ['MC', 0.2]],
  ML: [['AML', 0.6], ['WBL', 0.3], ['MR', 0.15], ['MC', 0.2]],
  AMR: [['MR', 0.6], ['AML', 0.35], ['ST', 0.25], ['AMC', 0.2]],
  AML: [['ML', 0.6], ['AMR', 0.35], ['ST', 0.25], ['AMC', 0.2]],
  AMC: [['MC', 0.5], ['ST', 0.35], ['AMR', 0.2], ['AML', 0.2]],
  ST: [['AMC', 0.25], ['AML', 0.2], ['AMR', 0.2]],
};

// Approximate pitch "distance" between positions, used for players with no listed familiarity.
const COORD: Record<Pos, [number, number]> = {
  GK: [50, 0], DR: [90, 20], DC: [50, 18], DL: [10, 20], WBR: [92, 40], WBL: [8, 40], DM: [50, 38], MR: [90, 55], MC: [50, 52], ML: [10, 55],
  AMR: [88, 72], AMC: [50, 70], AML: [12, 72], ST: [50, 88],
};
export function familiarity(p: Player, pos: Pos): number {
  const f = p.pos[pos];
  if (f) return f;
  if (pos === 'GK' || p.best === 'GK') return 1;
  const [x1, y1] = COORD[p.best], [x2, y2] = COORD[pos];
  const d = Math.hypot(x1 - x2, (y1 - y2) * 1.3);
  return Math.max(5, Math.round(55 - d * 0.6));
}
/** Performance multiplier for familiarity (natural=1). */
export function famMult(fam: number): number {
  if (fam >= 95) return 1;
  if (fam <= 1) return 0.35;
  return 0.6 + 0.4 * Math.pow(fam / 100, 0.75);
}
export function famLabel(fam: number): string {
  if (fam >= 95) return 'Natural';
  if (fam >= 80) return 'Accomplished';
  if (fam >= 60) return 'Competent';
  if (fam >= 40) return 'Unconvincing';
  return 'Awkward';
}

/** Effective rating of a player in a slot position, before condition/morale. */
export function ratingAt(p: Player, pos: Pos): number {
  return abilityAt(p.a, pos) * famMult(familiarity(p, pos));
}

export function computeOvr(p: Player): { ovr: number; best: Pos } {
  let best: Pos = p.best, ovr = 0;
  for (const pos of POSITIONS) {
    const f = p.pos[pos];
    if (!f || f < 90) continue;
    const r = abilityAt(p.a, pos);
    if (r > ovr) { ovr = r; best = pos; }
  }
  if (ovr === 0) { ovr = abilityAt(p.a, p.best); best = p.best; }
  return { ovr: Math.round(ovr), best };
}

export interface Slot { pos: Pos; x: number; y: number }
const S = (pos: Pos, x: number, y: number): Slot => ({ pos, x, y });
const BACK4 = [S('DR', 86, 24), S('DC', 62, 18), S('DC', 38, 18), S('DL', 14, 24)];
const BACK3 = [S('DC', 72, 20), S('DC', 50, 16), S('DC', 28, 20)];
export const FORMATIONS: Record<string, Slot[]> = {
  '4-4-2': [S('GK', 50, 4), ...BACK4, S('MR', 86, 54), S('MC', 62, 50), S('MC', 38, 50), S('ML', 14, 54), S('ST', 62, 84), S('ST', 38, 84)],
  '4-3-3': [S('GK', 50, 4), ...BACK4, S('DM', 50, 38), S('MC', 70, 54), S('MC', 30, 54), S('AMR', 86, 76), S('ST', 50, 86), S('AML', 14, 76)],
  '4-2-3-1': [S('GK', 50, 4), ...BACK4, S('DM', 64, 38), S('DM', 36, 38), S('AMR', 86, 68), S('AMC', 50, 66), S('AML', 14, 68), S('ST', 50, 86)],
  '4-1-4-1': [S('GK', 50, 4), ...BACK4, S('DM', 50, 36), S('MR', 86, 58), S('MC', 64, 56), S('MC', 36, 56), S('ML', 14, 58), S('ST', 50, 86)],
  '4-4-2 Diamond': [S('GK', 50, 4), ...BACK4, S('DM', 50, 36), S('MC', 72, 52), S('MC', 28, 52), S('AMC', 50, 66), S('ST', 62, 86), S('ST', 38, 86)],
  '4-3-1-2': [S('GK', 50, 4), ...BACK4, S('MC', 72, 48), S('MC', 50, 44), S('MC', 28, 48), S('AMC', 50, 66), S('ST', 62, 86), S('ST', 38, 86)],
  '4-5-1': [S('GK', 50, 4), ...BACK4, S('MR', 86, 56), S('MC', 66, 50), S('MC', 50, 46), S('MC', 34, 50), S('ML', 14, 56), S('ST', 50, 86)],
  '3-5-2': [S('GK', 50, 4), ...BACK3, S('WBR', 90, 48), S('MC', 66, 54), S('DM', 50, 40), S('MC', 34, 54), S('WBL', 10, 48), S('ST', 62, 84), S('ST', 38, 84)],
  '3-4-3': [S('GK', 50, 4), ...BACK3, S('WBR', 90, 48), S('MC', 62, 48), S('MC', 38, 48), S('WBL', 10, 48), S('AMR', 82, 76), S('ST', 50, 86), S('AML', 18, 76)],
  '3-4-2-1': [S('GK', 50, 4), ...BACK3, S('WBR', 90, 48), S('MC', 62, 46), S('MC', 38, 46), S('WBL', 10, 48), S('AMC', 64, 70), S('AMC', 36, 70), S('ST', 50, 86)],
  '5-3-2': [S('GK', 50, 4), S('WBR', 90, 30), ...BACK3, S('WBL', 10, 30), S('MC', 70, 52), S('MC', 50, 48), S('MC', 30, 52), S('ST', 62, 82), S('ST', 38, 82)],
  '5-4-1': [S('GK', 50, 4), S('WBR', 90, 30), ...BACK3, S('WBL', 10, 30), S('MR', 86, 56), S('MC', 62, 52), S('MC', 38, 52), S('ML', 14, 56), S('ST', 50, 84)],
  '4-2-2-2': [S('GK', 50, 4), ...BACK4, S('DM', 64, 38), S('DM', 36, 38), S('AMR', 80, 66), S('AML', 20, 66), S('ST', 62, 86), S('ST', 38, 86)],
};
export const FORMATION_NAMES = Object.keys(FORMATIONS);

export const POS_GROUP: Record<Pos, 'GK' | 'DEF' | 'MID' | 'ATT'> = {
  GK: 'GK', DR: 'DEF', DC: 'DEF', DL: 'DEF', WBR: 'DEF', WBL: 'DEF', DM: 'MID', MR: 'MID', MC: 'MID', ML: 'MID', AMR: 'ATT', AMC: 'ATT', AML: 'ATT', ST: 'ATT',
};
export const POS_COLOR: Record<string, string> = { GK: '#f5b700', DEF: '#3b82f6', MID: '#22c55e', ATT: '#ef4444' };
export const posColor = (p: Pos) => POS_COLOR[POS_GROUP[p]];

export const TRAITS = [
  'Cuts inside from wings', 'Shoots from distance', 'Tries killer balls', 'Gets forward whenever possible', 'Stays back at all times',
  'Dives into tackles', 'Plays one-twos', 'Comes deep to get ball', 'Runs with ball often', 'Penalty box player',
  'Long throws', 'Rushes out of goal', 'Places shots', 'Powers shots', 'Dictates tempo',
  'Likes to beat opponent repeatedly', 'Marks opponent tightly', 'Arrives late in box', 'Moves into channels', 'Plays with back to goal',
  'Tries tricks', 'Curls ball', 'Distributes quickly (GK)', 'Brings ball out of defence', 'Set-piece specialist',
] as const;
