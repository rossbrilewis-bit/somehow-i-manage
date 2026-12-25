// What to do next: a chain of goals that doubles as the lessons, and three small jobs a day.
import { AGES, LINES, NAGE, lineName } from './ages';
import * as E from './econ';
import type { State } from './state';
export type Go = 'tap' | 'build' | 'fight' | 'army' | 'tools' | 'hall' | 'chest' | 'wonder';
export interface Goal { text: string; have: (s: State) => number; want: number; gems: number; go: Go; tip?: string }
const lv = (i: number, want: number, gems = 10): Goal => ({ text: `${LINES[i].names[0]} to level ${want}`, have: s => s.lv[i], want, gems, go: 'build' });
const win = (st: number, gems = 10, tip?: string): Goal => ({ text: `Win battle ${E.stageName(st)}`, have: s => +(s.stage > st), want: 1, gems, go: 'fight', tip });
const age = (a: number): Goal => ({ text: `Reach the ${AGES[a].name}`, have: s => s.age, want: a, gems: 30 + a * 10, go: 'hall', tip: a === 1 ? 'Your Town Hall shows what the next age needs. Tap the bar at the top.' : undefined });
const army = (id: E.ArmyId, name: string, want: number, gems = 10, tip?: string): Goal => ({ text: `${name} to level ${want}`, have: s => s.army[id], want, gems, go: 'army', tip });
const CHAIN: Goal[] = [
  { text: 'Tap the town 25 times', have: s => s.stats.taps, want: 25, gems: 5, go: 'tap', tip: 'Tap anywhere in your camp. Every tap earns a coin or two.' },
  { ...lv(0, 1, 5), text: 'Plant a Berry Patch', tip: 'Spend your coins under Build. Buildings earn by themselves, even while you are away.' }, lv(0, 5, 5),
  win(0, 15, 'Raiders are coming. Drag to move, and stand still to shoot. Keep them off the wall!'),
  army('weapon', 'Hero\'s weapon', 3, 10, 'Battles pay for upgrades, and upgrades win battles.'), { ...lv(1, 5), tip: 'Every 10, 25, 50 levels a building doubles what it earns.' },
  { text: 'Open a relic chest', have: s => s.stats.chests, want: 1, gems: 10, go: 'chest', tip: 'Gems open chests. Relics are yours for ever.' }, win(1), { text: 'Strong Hands to level 10', have: s => s.tap.hand, want: 10, gems: 10, go: 'tools' }, lv(2, 5), win(2), army('suit', 'Hero\'s armour', 6), lv(0, 25), army('wall', 'Wall', 6), win(3),
  { text: `Build the ${AGES[0].wonder}`, have: s => +(s.wonders > 0 || s.age > 0), want: 1, gems: 20, go: 'wonder', tip: 'Every age has a wonder. Each one lifts all your income by half.' }, win(4, 30, 'A boss waits in the last battle of every age. Watch the ground: red means move.'), age(1),
];
for (let a = 1; a < NAGE; a++) { const nu = LINES.findIndex(l => l.from === a); if (nu >= 0) CHAIN.push({ text: `${LINES[nu].names[0]} to level 10`, have: s => s.lv[nu], want: 10, gems: 15, go: 'build' }); if (a === 1) CHAIN.push(army('troop', 'Troops', 1, 15, 'Troops stand at the wall and fight beside you.'), army('tower', 'Towers', 1, 15)); CHAIN.push(win(a * 5, 10), { text: `Build the ${AGES[a].wonder}`, have: s => +(s.wonders > a), want: 1, gems: 25, go: 'wonder' }, win(a * 5 + 2, 15), win(a * 5 + 4, 30)); if (a < NAGE - 1) CHAIN.push(age(a + 1)); }
CHAIN.push({ text: 'Launch the Ark', have: s => s.stats.arks, want: 1, gems: 200, go: 'hall', tip: 'The Ark carries your people to a new world. You start again, but wiser, and with every relic.' });
/** after the chain (and on every world after the first) the goals go on for ever */
function more(s: State, n: number): Goal { const k = n - CHAIN.length, i = k % 3; if (i === 0) { const l = LINES.map((_, j) => j).filter(j => E.open(s, j)), j = l[Math.floor(k / 3) % l.length]; const want = Math.max(10, Math.floor(s.lv[j] / 25) * 25 + 25); return { text: `${lineName(j, s.age)} to level ${want}`, have: q => q.lv[j], want, gems: 15, go: 'build' }; } if (i === 1) { const w = Math.min(NAGE * 5, s.stage + 1); return s.stage >= NAGE * 5 ? { text: 'Beat 500 raiders', have: q => q.stats.kills, want: Math.ceil(s.stats.kills / 500) * 500 + 500, gems: 15, go: 'fight' } : { text: `Win battle ${E.stageName(w - 1)}`, have: q => +(q.stage >= w), want: 1, gems: 15, go: 'fight' }; } const w = s.army.weapon + 3; return { text: `Hero's weapon to level ${w}`, have: q => q.army.weapon, want: w, gems: 15, go: 'army' }; }
let memo: { n: number; w: number; g: Goal } | null = null;
export function goal(s: State): Goal { if (s.goal < CHAIN.length) return CHAIN[s.goal]; if (memo?.n !== s.goal || memo.w !== s.world) memo = { n: s.goal, w: s.world, g: more(s, s.goal) }; return memo.g; }
export const goalDone = (s: State) => { const g = goal(s); return g.have(s) >= g.want; };
export function goalClaim(s: State) { if (!goalDone(s)) return 0; const n = E.gems(s, goal(s).gems); s.goal++; if (s.world > 0 && s.goal < CHAIN.length) s.goal = CHAIN.length; return n; }

// ------------------------------------------------------------------ every day
const JOBS: Record<string, { text: (n: number) => string; at: (s: State) => number; want: number; go: Go }> = {
  taps: { text: n => `Tap ${n} times`, at: s => s.stats.taps, want: 300, go: 'tap' }, kills: { text: n => `Beat ${n} raiders`, at: s => s.stats.kills, want: 120, go: 'fight' }, wins: { text: n => `Win ${n} battles`, at: s => s.stats.wins, want: 3, go: 'fight' },
  built: { text: n => `Build ${n} levels`, at: s => s.stats.built, want: 60, go: 'build' }, visit: { text: n => `Catch ${n} travelling traders`, at: s => s.stats.visitors, want: 2, go: 'tap' },
};
export const jobText = (k: string, n: number) => JOBS[k]?.text(n) ?? k; export const jobGo = (k: string) => JOBS[k]?.go ?? 'tap'; export const jobAt = (s: State, q: { k: string; at: number; want: number }) => Math.min(q.want, Math.max(0, (JOBS[q.k]?.at(s) ?? 0) - q.at));
const dayOf = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
export const JOB_GEMS = 10, streakGems = (n: number) => 10 + Math.min(7, n) * 5;
/** a new day: three new jobs, and a gift that grows with days in a row */
export function newDay(s: State, now: number) { const d = dayOf(now); if (s.daily.day === d) return 0; s.daily.streak = s.daily.day === dayOf(now - 864e5) ? s.daily.streak + 1 : 1; s.daily.day = d; const seed = Math.floor(now / 864e5), all = Object.keys(JOBS), k = [all[seed % 5], all[(seed + 1 + (seed % 2)) % 5], all[(seed + 3 + (seed % 2)) % 5]]; s.daily.q = [...new Set(k)].map(k => ({ k, at: JOBS[k].at(s), want: JOBS[k].want, got: false })); return E.gems(s, streakGems(s.daily.streak)); }
export function jobClaim(s: State, i: number) { const q = s.daily.q[i]; if (!q || q.got || jobAt(s, q) < q.want) return 0; q.got = true; return E.gems(s, JOB_GEMS); }
