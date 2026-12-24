// From the local club to world champion. Plain data and rules, no drawing.
import type { Kit } from '../gfx/athlete';
import { SKILLS, type Skill, type Skills } from '../move/tuning';
import { STARS } from './roster';
export interface Rival { name: string; id: string; kit: Kit; skills: Skills; wits: number; w: number; l: number; pf: number }
export interface Goal { k: 'dashtag' | 'fast' | 'safe' | 'vaults' | 'swings' | 'spins' | 'kicks' | 'sweep' | 'slides'; n: number; xp: number }
export interface Career { v: 1; name: string; id: string; kit: Kit; skills: Skills; xp: number; level: number; points: number; div: number; season: number; week: number; rivals: Rival[]; w: number; l: number; pf: number; titles: number; caps: number; tags: number; escapes: number; seed: number; goal: Goal; sponsor: string; log: { s: number; div: number; place: number }[]; over?: { place: number; up: number } }
export const DIVS = [
  { name: 'Club Nights', skill: 3.2, wits: 0.05, courses: ['quad', 'skylight'], chases: 4 }, { name: 'City League', skill: 4.6, wits: 0.28, courses: ['quad', 'foundry', 'skylight'], chases: 6 },
  { name: 'National League', skill: 6.2, wits: 0.5, courses: ['foundry', 'skylight', 'quad', 'neon'], chases: 6 }, { name: 'Continental Tour', skill: 7.8, wits: 0.72, courses: ['neon', 'foundry', 'quad', 'skylight'], chases: 8 }, { name: 'World Series', skill: 9.2, wits: 0.95, courses: ['quad', 'neon', 'foundry', 'neon'], chases: 8 },
];
export const RIVALS = 5, SPONSORS = ['Flywheel Energy', 'Kiwi Grip', 'Flywheel Energy', 'Kiwi Grip', 'Pro Series'];
const FIRST = 'Sam Alex Remi Noor Tane Aroha Luca Ines Omar Yuki Priya Nico Eli Zoe Marek Ana Hemi Skye Ravi Lena Jonah Mele Otis Freya Tomas Wren Kofi Niko Dani Ari'.split(' '), LAST = 'Walker Reyes Novak Okafor Hughes Tamati Moreau Costa Lindgren Haddad Sato Patel Vega Kowalski Brandt Silva Rangi Nakoa Iyer Fischer Doyle Fonoti Barnes Holm Petrov Finch Mensah Ivers Quinn Sol'.split(' ');
const HUES = ['#d8372a', '#1f5fd0', '#f1b21a', '#1f9a63', '#7a3fc4', '#e86a1c', '#16a3b8', '#e9e9e4', '#1b1e25', '#e0508c', '#7fae2a', '#8a1f2b'];
export class Rnd { constructor(public s: number) {} next() { this.s = (this.s * 16807) % 2147483647; return this.s / 2147483647; } int(n: number) { return Math.floor(this.next() * n); } pick<T>(a: T[]) { return a[this.int(a.length)]; } }
export const need = (level: number) => 100 + (level - 1) * 10; // XP to get from this level to the next
/** Points to raise a skill from n. The last steps are the hard ones. */
export const cost = (n: number) => (n >= 9 ? 3 : n >= 7 ? 2 : 1);
function rivals(div: number, r: Rnd, you: string): Rival[] {
  const D = DIVS[div], out: Rival[] = [], used = new Set<string>(); const bodies = STARS.map(s => s.id).sort(() => r.next() - 0.5);
  for (let i = 0; i < RIVALS; i++) {
    const strong = (i - 2) * 0.35; if (div === 4) { const s = STARS.filter(q => q.id !== you)[(i * 2 + r.int(2)) % 9]; if (!used.has(s.name)) { used.add(s.name); used.add(s.name.split(' ')[1]); out.push({ name: s.name, id: s.id, kit: s.kit, skills: Object.fromEntries(SKILLS.map(k => [k, Math.min(10, Math.max(7, Math.round(s.skills[k] + 2.6 + strong)))])) as Skills, wits: Math.min(1, D.wits + strong * 0.06), w: 0, l: 0, pf: 0 }); continue; } }
    let name = ''; do name = `${r.pick(FIRST)} ${r.pick(LAST)}`; while (used.has(name) || used.has(name.split(' ')[1]) || used.has(name.split(' ')[0])); for (const q of [name, ...name.split(' ')]) used.add(q); const best = r.int(10), next = (best + 1 + r.int(9)) % 10, worst = (best + 5) % 10;
    const shirt = HUES[(r.int(12) + i * 5) % 12], dark = ['#1b1e25', '#8a1f2b', '#7a3fc4', '#1f5fd0'].includes(shirt);
    out.push({ name, id: bodies[i % 10] === you ? bodies[9] : bodies[i], kit: { shirt, legs: r.next() < 0.6 ? '#191c22' : '#2b3350', shoes: r.next() < 0.6 ? '#f2f2f2' : '#22242a', trim: dark ? '#ffffff' : '#15171c', num: 2 + r.int(97), style: r.int(7) }, skills: Object.fromEntries(SKILLS.map((k, j) => [k, Math.min(10, Math.max(1, Math.round(D.skill + strong + (j === best ? 2.4 : j === next ? 1.4 : j === worst ? -1.8 : 0) + (r.next() - 0.5) * 1.4)))])) as Skills, wits: Math.max(0, D.wits + strong * 0.1), w: 0, l: 0, pf: 0 });
  }
  return out.sort((a, b) => a.wits - b.wits);
}
const GOALS: [Goal['k'], number, number][] = [['dashtag', 1, 45], ['fast', 8, 50], ['safe', 2, 45], ['vaults', 6, 35], ['swings', 2, 45], ['spins', 3, 40], ['kicks', 2, 50], ['slides', 4, 35]];
export const goalText = (g: Goal) => ({ dashtag: 'Make a tag with a dash', fast: `Tag someone inside ${g.n} seconds`, safe: `Last the full time ${g.n} times`, vaults: `Vault ${g.n} times`, swings: `Swing on ${g.n} bars`, spins: `Spin round ${g.n} poles`, kicks: `Kick off ${g.n} walls`, sweep: 'Do not get tagged', slides: `Slide ${g.n} times` })[g.k];
const newGoal = (r: Rnd): Goal => { const [k, n, xp] = r.pick(GOALS); return { k, n, xp }; };
export function begin(name: string, id: string, kit: Kit, skills: Skills, seed: number): Career { const r = new Rnd(Math.max(1, seed % 2147483646)); const c: Career = { v: 1, name, id, kit, skills, xp: 0, level: 1, points: 0, div: 0, season: 1, week: 0, rivals: rivals(0, r, id), w: 0, l: 0, pf: 0, titles: 0, caps: 0, tags: 0, escapes: 0, seed: 0, goal: newGoal(r), sponsor: SPONSORS[0], log: [] }; c.seed = r.s; return c; }
/** three to start with everywhere, and this many to hand out */
export const START_POINTS = 8, startSkills = (): Skills => Object.fromEntries(SKILLS.map(s => [s, 3])) as Skills;
/** Points you have earned in style: what each thing pays in XP. */
export interface Haul { win: boolean; safe: number; tags: number; chases: number; style: number; goal: boolean }
export const haulXp = (c: Career, h: Haul) => Math.round((h.win ? 70 : 25) + h.safe * 14 + h.tags * 14 + Math.min(50, h.style / 60) + (h.goal ? c.goal.xp : 0)) + c.div * 12;
/** Adds XP and returns how many levels that was. One level is one skill point, and every fifth gives an extra. */
export function gain(c: Career, xp: number): number { let up = 0; c.xp += xp; while (c.xp >= need(c.level)) { c.xp -= need(c.level); c.level++; up++; c.points += c.level % 5 === 0 ? 3 : 2; } return up; }
export function raise(c: Career, s: Skill): boolean { const n = c.skills[s], p = cost(n); if (n >= 10 || c.points < p) return false; c.points -= p; c.skills[s]++; return true; }
export const rival = (c: Career) => c.rivals[c.week % c.rivals.length], course = (c: Career) => { const l = DIVS[c.div].courses; return l[(c.week + c.season) % l.length]; };
export interface Row { name: string; you: boolean; w: number; l: number; pf: number }
export const table = (c: Career): Row[] => [{ name: c.name, you: true, w: c.w, l: c.l, pf: c.pf }, ...c.rivals.map(r => ({ name: r.name, you: false, w: r.w, l: r.l, pf: r.pf }))].sort((a, b) => b.w - a.w || b.pf - a.pf || +b.you - +a.you);
/** After your match: the others play theirs, and a season may end. pf is points for minus against. */
export function week(c: Career, won: boolean, pf: number) {
  const r = new Rnd(c.seed), me = rival(c); if (won) { c.w++; me.l++; } else { c.l++; me.w++; } c.pf += pf; me.pf -= pf; c.caps++;
  const rest = c.rivals.filter(q => q !== me); for (let i = 0; i + 1 < rest.length; i += 2) { const k = (i + c.week) % rest.length, a = rest[k], b = rest[(k + 1) % rest.length]; const s = 0.5 + (a.wits - b.wits) * 1.4, w = r.next() < s, m = 1 + r.int(3); if (w) { a.w++; b.l++; a.pf += m; b.pf -= m; } else { b.w++; a.l++; b.pf += m; a.pf -= m; } }
  c.week++; c.goal = newGoal(r); if (c.week >= c.rivals.length) { const place = table(c).findIndex(t => t.you) + 1, top = c.div === DIVS.length - 1, up = place <= 2 && !top ? 1 : place >= 6 && c.div > 0 ? -1 : 0; c.over = { place, up }; c.log.push({ s: c.season, div: c.div, place }); if (place === 1) c.titles++; } c.seed = r.s;
}
/** Close the old season and draw up the new one. */
export function nextSeason(c: Career) { const r = new Rnd(c.seed); if (c.over) c.div += c.over.up; c.over = undefined; c.season++; c.week = 0; c.w = c.l = c.pf = 0; c.rivals = rivals(c.div, r, c.id); c.sponsor = SPONSORS[c.div]; c.goal = newGoal(r); c.seed = r.s; }
