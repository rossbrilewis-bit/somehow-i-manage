// The career: from the parish hall to a world final. Win matches for money, experience and ranking points; spend them on skills, rackets
// and shoes; enter knockout tournaments you are ranked high enough for.
import type { Entry, Tally } from './match';
import { Rnd, kitBy, mess, racketFor, shaped, STARS, type Style } from './people';
import { BLADES, RUBBERS, SHOES, SKILLS, blade, rubber, rating, shoes, type Racket, type Skill, type Skills } from './skills';
export const STARTER = (): Skills => ({ fore: 3, back: 3, power: 3, spin: 3, control: 3, serve: 3, feet: 3, reflex: 3 });
export const START_POINTS = 6, START_CASH = 60;
export interface Foe { name: string; look: string; style: Style; n: number; kit: string; seed: number }
export interface Cup { id: number; tier: number; name: string; round: number; /** the seven others: one of these is next */ foes: Foe[]; /** set when it is finished: how far you got */ out?: number }
export interface Career {
  v: 1; name: string; look: string; kit: string; skills: Skills; points: number; level: number; xp: number; cash: number; /** ranking points; the rank follows from them */ rp: number; week: number;
  own: { blades: string[]; rubbers: string[]; shoes: string[] }; use: { blade: string; fh: string; bh: string; shoes: string }; /** how far each thing has been tuned, 0 to 3 */ tuned: Record<string, number>; cup: Cup | null; rival: Foe; drilled: number; seed: number; tot: { played: number; won: number; cups: number; winners: number; best: number }; trophies: number[]; sponsor: number; news: string[]; long: boolean;
}
export interface Tier { name: string; events: string[]; /** you have to be ranked this high */ rank: number; n: number; fee: number; prize: number; rp: number; venue: string }
export const TIERS: Tier[] = [
  { name: 'Local', events: ['Parish Hall Open', 'Church Street Shield', 'Thursday League Cup'], rank: 999, n: 2.3, fee: 0, prize: 90, rp: 60, venue: 'club' },
  { name: 'County', events: ['County Championship', 'Foundry Trophy', 'Northern Grand Prix'], rank: 380, n: 3.7, fee: 20, prize: 260, rp: 160, venue: 'works' },
  { name: 'National', events: ['National Closed', 'Riverside Masters', 'Winter Nationals'], rank: 230, n: 5, fee: 60, prize: 700, rp: 380, venue: 'open' },
  { name: 'Continental', events: ['Neon Series', 'Continental Cup', 'City of Lights Open'], rank: 110, n: 6.3, fee: 140, prize: 1700, rp: 850, venue: 'neon' },
  { name: 'World Tour', events: ['Tour Finals', 'Harbour Smash', 'Grand Hall Open'], rank: 40, n: 7.7, fee: 300, prize: 4000, rp: 1900, venue: 'final' },
  { name: 'World Championship', events: ['World Championship'], rank: 12, n: 9, fee: 0, prize: 12000, rp: 4200, venue: 'final' },
];
export const ROUNDS = ['Quarter-final', 'Semi-final', 'Final'];
/** points to a place in the world: 480th with nothing, 1st with about nine thousand */
export const rankOf = (rp: number) => { const T: [number, number][] = [[0, 480], [60, 420], [150, 365], [400, 260], [800, 190], [1500, 118], [3000, 58], [5200, 24], [7500, 9], [9500, 2], [11000, 1]]; for (let i = 1; i < T.length; i++) if (rp < T[i][0]) { const [a, x] = T[i - 1], [b, y] = T[i]; return Math.max(1, Math.round(x + ((y - x) * (rp - a)) / (b - a))); } return 1; };
export const need = (level: number) => 90 + level * 45;
export const cost = (n: number) => (n < 5 ? 1 : n < 8 ? 2 : 3);
export const raise = (c: { skills: Skills; points: number }, s: Skill) => { const k = cost(c.skills[s]); if (c.skills[s] >= 10 || c.points < k) return false; c.skills[s]++; c.points -= k; return true; };
export function gain(c: Career, xp: number) { c.xp += Math.round(xp); let up = 0; while (c.xp >= need(c.level)) { c.xp -= need(c.level); c.level++; c.points += 2; up++; } return up; }
const FIRST = 'Aiko Bruno Carla Deniz Elif Fabio Greta Hugo Ines Jonas Karim Lena Marek Nadia Oskar Priya Quentin Rosa Sami Tilda Umar Vera Wes Ximena Yusuf Zofia Anton Bea Caleb Dina Emil Freya'.split(' '), LAST = 'Abbott Brink Castell Dahl Ekdahl Farrow Grieve Hollis Ivarsson Jansky Kessler Lindqvist Moreau Nakada Ostrow Pell Quiroga Reyes Sandoval Tremblay Ueda Vance Wexler Yilmaz Zeller Ashby Corrigan Duarte Fenn Halloran Kitto Mercer'.split(' '), STYLES: Style[] = ['allround', 'attack', 'loop', 'defend', 'touch'];
const MALE = ['leo', 'finn', 'dre', 'kai', 'axel', 'zane', 'theo'], KIT = ['ember', 'navy', 'moss', 'ink', 'sky', 'plum'], HER = new Set('Aiko Carla Elif Greta Ines Lena Nadia Priya Rosa Tilda Vera Ximena Zofia Bea Dina Freya'.split(' '));
export function foe(n: number, r: Rnd, not: string[] = []): Foe { let name = ''; do name = `${r.pick(FIRST)} ${r.pick(LAST)}`; while (not.some(q => q.split(' ')[0] === name.split(' ')[0] || q.split(' ')[1] === name.split(' ')[1])); const her = HER.has(name.split(' ')[0]); return { name, look: her ? r.pick(['mia', 'juno', 'isla']) : r.pick(MALE), style: r.pick(STYLES), n: Math.max(1.5, Math.min(10, +n.toFixed(1))), kit: r.pick(KIT), seed: 1 + r.int(1e6) }; }
/** how clever the computer plays somebody this good */
export const witsAt = (n: number) => Math.max(0, Math.min(1, (n - 2.6) / 6.4));
export const foeEntry = (f: Foe): Entry => { const w = witsAt(f.n), skills = shaped(f.n, f.style, new Rnd(f.seed)); return { name: f.name, look: f.look, skills, racket: racketFor(f.n, f.style), kit: kitBy(f.kit), style: f.style, wits: w, feet: f.n > 6 ? 1 : 0, ease: mess(w) + (f.n < 2 ? 1.1 : f.n < 2.6 ? 0.6 : 0) }; };
export function begin(o: { name: string; look: string; kit: string; skills: Skills; points: number }, seed: number): Career { const r = new Rnd(seed); return { v: 1, ...o, level: 1, xp: 0, cash: START_CASH, rp: 0, week: 1, own: { blades: ['hall'], rubbers: ['dead'], shoes: ['old'] }, use: { blade: 'hall', fh: 'dead', bh: 'dead', shoes: 'old' }, tuned: {}, cup: null, rival: foe(2, r, [o.name]), drilled: 0, seed: r.s, tot: { played: 0, won: 0, cups: 0, winners: 0, best: 0 }, trophies: TIERS.map(() => 0), sponsor: 0, news: [], long: false }; }
export const myRacket = (c: Career): Racket => ({ blade: c.use.blade, fh: c.use.fh, bh: c.use.bh, tune: [c.tuned['b:' + c.use.blade] ?? 0, c.tuned['r:' + c.use.fh] ?? 0, c.tuned['r:' + c.use.bh] ?? 0] });
export const myEntry = (c: Career, assist: number): Entry => ({ name: c.name, look: c.look, skills: c.skills, racket: myRacket(c), kit: kitBy(c.kit), style: 'allround', wits: 0, feet: shoes(c.use.shoes).feet, phone: 0, assist, ease: 0.88 });
export const strength = (c: Career) => rating(c.skills);

// ------------------------------------------------------------------ the shop
export type Shelf = 'blades' | 'rubbers' | 'shoes';
export const goods = (s: Shelf) => (s === 'blades' ? BLADES : s === 'rubbers' ? RUBBERS : SHOES);
export function buy(c: Career, s: Shelf, id: string): boolean { const q = goods(s).find(x => x.id === id); if (!q || c.own[s].includes(id) || c.cash < q.price) return false; c.cash -= q.price; c.own[s].push(id); return true; }
export function fit(c: Career, slot: keyof Career['use'], id: string): boolean { const s: Shelf = slot === 'blade' ? 'blades' : slot === 'shoes' ? 'shoes' : 'rubbers'; if (!c.own[s].includes(id)) return false; c.use[slot] = id; return true; }
export const tuneKey = (slot: 'blade' | 'fh' | 'bh', c: Career) => (slot === 'blade' ? 'b:' : 'r:') + c.use[slot];
export const tuneCost = (slot: 'blade' | 'fh' | 'bh', c: Career) => { const p = slot === 'blade' ? blade(c.use.blade).price : rubber(c.use[slot]).price; return Math.round((30 + p * 0.3) * ((c.tuned[tuneKey(slot, c)] ?? 0) + 1) / 5) * 5; };
export function upgrade(c: Career, slot: 'blade' | 'fh' | 'bh'): boolean { const k = tuneKey(slot, c), n = c.tuned[k] ?? 0, p = tuneCost(slot, c); if (n >= 3 || c.cash < p) return false; c.cash -= p; c.tuned[k] = n + 1; return true; }

// ------------------------------------------------------------------ playing
export const open = (c: Career, t: number) => rankOf(c.rp) <= TIERS[t].rank;
/** the best thing on offer: the highest tier you are ranked for */
export const best = (c: Career) => { let b = 0; TIERS.forEach((_, i) => { if (open(c, i)) b = i; }); return b; };
export function enterCup(c: Career, tier: number): boolean { const T = TIERS[tier]; if (c.cup || !open(c, tier) || c.cash < T.fee) return false; const r = new Rnd(c.seed + c.week * 131 + tier); c.cash -= T.fee; const names = [c.name], foes = [0, 1, 2].map(k => { const f = foe(T.n + (k - 1) * 0.55 + (r.next() - 0.5) * 0.4, r, names); names.push(f.name); return f; }); if (tier === 5) { const s = r.pick(STARS.filter(s => s.id !== c.look)); foes[2] = { ...foes[2], name: s.name, look: s.id, style: s.style, n: 9.6 }; } c.cup = { id: c.week, tier, name: r.pick(T.events), round: 0, foes }; return true; }
export const nextFoe = (c: Career): Foe => (c.cup ? c.cup.foes[c.cup.round] : c.rival);
export interface Result { won: boolean; games: [number, number]; pts: number; t: Tally; quit?: boolean }
export interface News { xp: number; cash: number; rp: number; lines: string[]; bar: number; title: string }
const xpFor = (c: Career, r: Result, n: number) => { const t = r.t; void c; return 30 + (r.won ? 45 : 12) + n * 6 + Math.min(40, r.pts * 1.2) + Math.min(25, t.winners * 2 + t.aces * 3) + Math.min(20, t.perfect); };
/** a match in the tournament, or a friendly against your rival */
export function played(c: Career, r: Result): News {
  const lines: string[] = [], cup = c.cup, f = nextFoe(c); let cash = 0, rp = 0, title = r.won ? 'You win' : 'You lose'; const xp = r.quit ? 5 : Math.round(xpFor(c, r, f.n)); c.tot.played++; if (r.won) c.tot.won++; c.tot.winners += r.t.winners; c.tot.best = Math.max(c.tot.best, r.t.best); const was = rankOf(c.rp);
  if (cup) {
    const T = TIERS[cup.tier]; if (r.won) { cup.round++; if (cup.round >= 3) { cash = T.prize; rp = T.rp; c.tot.cups++; c.trophies[cup.tier]++; title = cup.tier === 5 ? 'World champion' : 'You win the ' + cup.name; lines.push(`$${T.prize} prize money`); cup.out = 3; } else { cash = Math.round(T.prize * (cup.round === 1 ? 0.1 : 0.22)); rp = Math.round(T.rp * (cup.round === 1 ? 0.12 : 0.22)); lines.push(`Through to the ${ROUNDS[cup.round].toLowerCase()}`); } } else { cup.out = cup.round; cash = Math.round(T.prize * [0.06, 0.1, 0.3][cup.round]); rp = r.quit ? 0 : Math.round(T.rp * [0.05, 0.06, 0.16][cup.round]); lines.push(`Out in the ${ROUNDS[cup.round].toLowerCase()} of the ${cup.name}`); }
  } else { cash = r.quit ? 0 : Math.round((r.won ? 18 : 8) * (1 + f.n * 0.45)); if (r.won) { const g = new Rnd(c.seed + c.week * 17), top = TIERS[best(c)].n; c.rival = foe(Math.min(9.5, Math.max(f.n + 0.35, top - 0.8)), g, [c.name]); lines.push(`${c.rival.name} wants a game next`); } nextWeek(c); }
  if (c.sponsor && !r.quit) { const s = [0, 10, 30, 80, 200][c.sponsor] * (r.won ? 1 : 0.5); cash += s; lines.push(`$${s} from your sponsor`); } c.cash += cash; c.rp += rp; const now = rankOf(c.rp); if (now < was) lines.push(`World ranking ${was} to ${now}`); const S = now <= 12 ? 4 : now <= 60 ? 3 : now <= 160 ? 2 : now <= 330 ? 1 : 0; if (S > c.sponsor) { c.sponsor = S; lines.push(['', 'The sports shop will sponsor you', 'A racket maker signs you', 'A drinks company wants your name', 'You are on posters now'][S]); }
  const up = gain(c, xp); if (up) lines.push(`Level ${c.level}. ${c.points} skill points to spend`); if (cup?.out !== undefined) { c.cup = null; nextWeek(c); } return { xp, cash, rp, lines, bar: c.xp / need(c.level), title };
}
function nextWeek(c: Career) { c.week++; c.drilled = 0; }
/** practice pays in experience, twice a week */
export const DRILLS_A_WEEK = 2;
export function trained(c: Career, score: number, of: number): News { const k = score / Math.max(1, of), xp = Math.round(12 + k * 38), lines = [`${score} of ${of}`]; c.drilled++; const up = gain(c, xp); if (up) lines.push(`Level ${c.level}. ${c.points} skill points to spend`); if (k >= 0.8) lines.push('Sharp'); return { xp, cash: 0, rp: 0, lines, bar: c.xp / need(c.level), title: 'Practice over' }; }
export { SKILLS, blade, rubber };
