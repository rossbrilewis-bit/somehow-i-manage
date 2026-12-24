// From the local gym to world champions. Plain data and rules, no drawing.
import type { Tally } from './bout';
import { CLUBS, Rnd, STARS, hash, player, squad, type Player } from './clubs';
import { SKILLS, even, rating, type Skill, type Skills } from './skills';
export interface Rival { id: string; n: number; w: number; l: number; pf: number; seed: number }
export interface Goal { k: 'hits' | 'catches' | 'dodges' | 'saves' | 'blocks' | 'clean'; n: number; xp: number }
export interface Career {
  v: 1; name: string; look: string; num: number; skills: Skills; club: string; mates: Player[]; xp: number; level: number; points: number; div: number; season: number; week: number; rivals: Rival[];
  w: number; l: number; pf: number; titles: number; caps: number; tot: { hits: number; catches: number; dodges: number; saves: number }; seed: number; goal: Goal; log: { s: number; div: number; place: number }[]; over?: { place: number; up: number }; /** players on offer at the end of a season */ offers?: Player[]; signed?: boolean;
}
export const DIVS = [
  { name: 'Gym League', n: 3.2, wits: 0.08, venues: ['school', 'depot'], sets: 3 }, { name: 'City League', n: 4.6, wits: 0.28, venues: ['depot', 'school', 'dome'], sets: 3 },
  { name: 'National League', n: 6.1, wits: 0.5, venues: ['dome', 'black', 'depot'], sets: 3 }, { name: 'Continental Cup', n: 7.6, wits: 0.74, venues: ['black', 'dome', 'crown'], sets: 5 }, { name: 'World League', n: 9, wits: 0.96, venues: ['dome', 'crown', 'black', 'crown'], sets: 5 },
];
export const RIVALS = 5, START_POINTS = 8, startSkills = () => even(3);
export const need = (level: number) => 100 + (level - 1) * 10;
export const cost = (n: number) => (n >= 9 ? 3 : n >= 7 ? 2 : 1);
const GOALS: Goal[] = [{ k: 'hits', n: 3, xp: 40 }, { k: 'hits', n: 5, xp: 60 }, { k: 'catches', n: 1, xp: 35 }, { k: 'catches', n: 3, xp: 70 }, { k: 'dodges', n: 4, xp: 40 }, { k: 'saves', n: 2, xp: 60 }, { k: 'blocks', n: 2, xp: 40 }, { k: 'clean', n: 1, xp: 45 }];
export const goalText = (g: Goal) => ({ hits: `Hit ${g.n} opponents`, catches: g.n === 1 ? 'Make a catch' : `Make ${g.n} catches`, dodges: `Dodge ${g.n} throws`, saves: `Bring ${g.n} teammates back in`, blocks: `Block ${g.n} throws`, clean: 'Finish a set without going out' })[g.k];
export const goalMet = (g: Goal, t: Tally, clean: number) => (g.k === 'clean' ? clean >= g.n : t[g.k] >= g.n);
function rivals(div: number, r: Rnd, mine: string): Rival[] { const D = DIVS[div]; return r.shuffle(CLUBS.filter(c => c.id !== mine)).slice(0, RIVALS).map((c, i) => ({ id: c.id, n: D.n + (i - 2) * 0.3, w: 0, l: 0, pf: 0, seed: r.int(1e9) })).sort((a, b) => a.n - b.n); }
const mates = (n: number, seed: number, look: string, num: number) => squad(n, seed, 7, [look], new Set(['#' + num]));
export function begin(o: { name: string; look: string; num: number; club: string; skills: Skills; points: number }, seed: number): Career {
  const r = new Rnd(seed + hash(o.name)); const c: Career = { v: 1, ...o, mates: mates(DIVS[0].n + 0.2, r.int(1e9), o.look, o.num), xp: 0, level: 1, div: 0, season: 1, week: 0, rivals: rivals(0, r, o.club), w: 0, l: 0, pf: 0, titles: 0, caps: 0, tot: { hits: 0, catches: 0, dodges: 0, saves: 0 }, seed: 1, goal: GOALS[0], log: [] }; c.seed = r.s; return c;
}
export const rival = (c: Career) => c.rivals[c.week % c.rivals.length], place = (c: Career) => { const v = DIVS[c.div].venues; return v[(c.week + c.season) % v.length]; };
export interface Row { id: string; you: boolean; w: number; l: number; pf: number }
export const table = (c: Career): Row[] => [{ id: c.club, you: true, w: c.w, l: c.l, pf: c.pf }, ...c.rivals.map(r => ({ id: r.id, you: false, w: r.w, l: r.l, pf: r.pf }))].sort((a, b) => b.w - a.w || b.pf - a.pf || +b.you - +a.you);
export interface Haul { won: boolean; sets: number; t: Tally; goal: boolean }
export const haulXp = (c: Career, h: Haul) => Math.round((h.won ? 60 : 22) + h.sets * 8 + h.t.hits * 9 + h.t.catches * 16 + h.t.dodges * 2 + h.t.saves * 6 + h.t.blocks * 3 + (h.goal ? c.goal.xp : 0) + c.div * 10);
/** Adds XP and says how many levels that was. A level is two skill points, every fifth gives three. */
export function gain(c: Career, xp: number) { let up = 0; c.xp += xp; while (c.xp >= need(c.level)) { c.xp -= need(c.level); c.level++; up++; c.points += c.level % 5 === 0 ? 3 : 2; } return up; }
export function raise(c: { skills: Skills; points: number }, s: Skill) { const n = c.skills[s], p = cost(n); if (n >= 10 || c.points < p) return false; c.points -= p; c.skills[s]++; return true; }
/** After your match: the others play theirs, and a season may end. pf is sets for minus against. */
export function week(c: Career, won: boolean, pf: number) {
  const r = new Rnd(c.seed), me = rival(c); if (won) { c.w++; me.l++; } else { c.l++; me.w++; } c.pf += pf; me.pf -= pf; c.caps++;
  const rest = r.shuffle(c.rivals.filter(q => q !== me)); for (let i = 0; i + 1 < rest.length; i += 2) { const a = rest[i], b = rest[i + 1], w = r.next() < 0.5 + (a.n - b.n) * 0.28, m = 1 + r.int(2); (w ? a : b).w++; (w ? b : a).l++; a.pf += w ? m : -m; b.pf += w ? -m : m; }
  c.week++; c.goal = r.pick(GOALS); if (c.week >= c.rivals.length) {
    const at = table(c).findIndex(t => t.you) + 1, top = c.div === DIVS.length - 1; c.over = { place: at, up: at <= 2 && !top ? 1 : at >= 6 && c.div > 0 ? -1 : 0 }; c.log.push({ s: c.season, div: c.div, place: at }); if (at === 1) c.titles++;
    const n = DIVS[Math.min(DIVS.length - 1, c.div + Math.max(0, c.over.up))].n + 0.7, used = new Set(c.mates.map(m => m.name.split(' ')[1])); for (const m of c.mates) used.add('#' + m.num); used.add('#' + c.num); c.offers = r.shuffle(STARS.map(s => s.id)).slice(0, 3).map((l, i) => player(n + (at === 1 ? 0.4 : 0) - i * 0.2, r, used, l)); c.signed = false;
  } c.seed = r.s;
}
/** Bring in one of the players on offer. The weakest teammate makes way. */
export function sign(c: Career, i: number) { const p = c.offers?.[i]; if (!p || c.signed) return null; let k = 0; c.mates.forEach((m, j) => { if (rating(m.skills) < rating(c.mates[k].skills)) k = j; }); const gone = c.mates[k]; c.mates[k] = p; c.signed = true; return gone; }
/** Close the old season and draw up the new one. The rest of the team trains with you. */
export function nextSeason(c: Career) {
  const r = new Rnd(c.seed); if (c.over) c.div += c.over.up; c.over = undefined; c.offers = undefined; c.signed = undefined; c.season++; c.week = 0; c.w = c.l = c.pf = 0; const to = DIVS[c.div].n;
  for (const m of c.mates) for (let i = 0; i < 24 && rating(m.skills) < to; i++) { const k = r.pick(SKILLS); if (m.skills[k] < 10) m.skills[k]++; } c.rivals = rivals(c.div, r, c.club); c.goal = r.pick(GOALS); c.seed = r.s;
}
