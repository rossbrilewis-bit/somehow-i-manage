// From the bench in a school gym to captain of the world champions. Plain data and rules, no drawing.
//
// A week is two training sessions and one match. The match earns XP (level up for skill points), the coach's trust (which decides whether you
// start), and sometimes the interest of a scout. Doing things often enough earns traits. Forty clubs live in five divisions and go up and down.
import type { Tally } from './bout';
import { ALL_CLUBS, Rnd, ROLES, STARS, club, hash, player, squad, type Player } from './clubs';
import { SKILLS, even, rating, type Skill, type Skills } from './skills';
import { TRAITS, earned, noDeeds, slots, type Deeds, type TraitId, type Traits } from './traits';

export interface Row { id: string; you: boolean; w: number; l: number; pf: number }
export interface Goal { k: 'hits' | 'catches' | 'dodges' | 'saves' | 'blocks' | 'clean' | 'perfect'; n: number; xp: number }
export interface Scout { id: string; /** 0 to 100 */ heat: number }
/** an offer from another club for next season */
export interface Bid { id: string; div: number; trust: number }
export interface Season { place: number; up: number; avg: number; best: boolean }
export interface Career {
  v: 2; name: string; look: string; num: number; skills: Skills; /** part of the way to the next point of a skill, from training */ prog: Partial<Skills>; xp: number; level: number; points: number;
  club: string; /** ten teammates, the first seven play */ mates: Player[]; trust: number; /** matches for this club */ apps: number; /** last summer's arrival */ fresh?: string;
  div: number; season: number; week: number; seed: number; /** who is in each division */ world: string[][]; str: Record<string, number>; /** the eight clubs of your league this season */ order: string[]; rows: Record<string, { w: number; l: number; pf: number }>;
  deeds: Deeds; known: Traits; on: TraitId[]; /** traits you may pick without earning them */ free: number;
  sessions: number; /** the drill under way */ drilling?: string; goal: Goal; scouts: Scout[]; /** who sent somebody to watch this week */ eye?: string; marks: number[];
  titles: number; caps: number; log: { s: number; div: number; club: string; place: number; avg: number }[]; over?: Season; offers?: Player[]; signed?: boolean; bids?: Bid[];
}
export const DIVS = [
  { name: 'Gym League', n: 3.4, wits: 0.08, venues: ['school', 'depot'], sets: 3 }, { name: 'City League', n: 4.8, wits: 0.28, venues: ['depot', 'school', 'dome'], sets: 3 },
  { name: 'National League', n: 6.2, wits: 0.5, venues: ['dome', 'black', 'depot'], sets: 3 }, { name: 'Continental League', n: 7.6, wits: 0.74, venues: ['black', 'dome', 'crown'], sets: 5 }, { name: 'World League', n: 9, wits: 0.96, venues: ['dome', 'crown', 'black', 'crown'], sets: 5 },
];
const TOP = DIVS.length - 1, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Who is where when a career begins. Your own club is moved into your division. */
const START = [['bake', 'mill', 'east', 'park', 'tram', 'quar', 'dock', 'hill'], ['iron', 'north', 'pies', 'pink', 'foun', 'cana', 'owls', 'stag'], ['viper', 'harb', 'kites', 'falc', 'bear', 'pilo', 'mona', 'sent'], ['saint', 'comet', 'oslo', 'berl', 'lisb', 'mila', 'lyon', 'warw'], ['crown', 'toky', 'sydn', 'auck', 'newy', 'rio', 'seou', 'cair']];
export const WEEKS = 7, START_POINTS = 8, SESSIONS = 2, startSkills = () => even(3);
export const need = (level: number) => 170 + (level - 1) * 13;
export const cost = (n: number) => (n >= 9 ? 3 : n >= 7 ? 2 : 1);

// ------------------------------------------------------------------ your place in the team
export const JOBS = [
  { name: 'Reserve', at: 0, note: 'You come on for the last set or two' }, { name: 'Rotation', at: 25, note: 'You come on for the second set' }, { name: 'Starter', at: 50, note: 'You are in the first eight' },
  { name: 'Star', at: 75, note: 'The team is built around you, and you have a say in who joins' }, { name: 'Captain', at: 90, note: 'You choose who starts' },
];
export const CAP_APPS = 14;
export const job = (c: Career) => { let k = 0; JOBS.forEach((j, i) => { if (c.trust >= j.at && (i < 4 || c.apps >= CAP_APPS)) k = i; }); return k; };
export const starting = (c: Career) => job(c) >= 2;
/** the seven beside you once you are on, and the eight that start without you */
export const eight = (c: Career) => (starting(c) ? c.mates.slice(0, 7) : c.mates.slice(0, 8));
/** a captain swaps somebody between the court and the bench */
export function swap(c: Career, a: number, b: number) { if (job(c) < 4) return false; [c.mates[a], c.mates[b]] = [c.mates[b], c.mates[a]]; return true; }
export const strength = (c: Career) => (c.mates.slice(0, 7).reduce((a, m) => a + rating(m.skills), 0) + rating(c.skills)) / 8;

// ------------------------------------------------------------------ goals
const GOALS: Goal[] = [{ k: 'hits', n: 3, xp: 40 }, { k: 'hits', n: 5, xp: 60 }, { k: 'catches', n: 1, xp: 35 }, { k: 'catches', n: 3, xp: 70 }, { k: 'dodges', n: 4, xp: 40 }, { k: 'saves', n: 2, xp: 60 }, { k: 'blocks', n: 2, xp: 40 }, { k: 'clean', n: 1, xp: 45 }, { k: 'perfect', n: 4, xp: 40 }];
export const goalText = (g: Goal) => ({ hits: `Hit ${g.n} opponents`, catches: g.n === 1 ? 'Make a catch' : `Make ${g.n} catches`, dodges: `Dodge ${g.n} throws`, saves: `Bring ${g.n} teammates back in`, blocks: `Block ${g.n} throws`, clean: 'Finish a set without going out', perfect: `Make ${g.n} perfect releases` })[g.k];
export const goalMet = (g: Goal, t: Tally, clean: number) => (g.k === 'clean' ? clean >= g.n : t[g.k] >= g.n);
/** nobody asks a reserve for five hits in one set */
const setGoal = (c: Career, r: Rnd) => r.pick(starting(c) ? GOALS : GOALS.filter(g => g.xp <= 45));

// ------------------------------------------------------------------ clubs, leagues and fixtures
const PET: Record<string, TraitId> = { Cannon: 'heater', Sniper: 'sniper', Catcher: 'sticky', Dodger: 'ghost', Runner: 'burst', 'All-rounder': 'hothand', 'Quick arm': 'freight' };
/** The same faces at the same club every year. The first is the one to watch. */
export function clubSquad(id: string, n: number, size = 8, clash = -1): Player[] {
  const s = squad(n, hash(id) + 4242, size), k = s.reduce((b, p, i) => (rating(p.skills) > rating(s[b].skills) ? i : b), 0); s[k].skills = Object.fromEntries(SKILLS.map(q => [q, Math.min(10, s[k].skills[q] + 1)])) as Skills; const o = [s[k], ...s.filter((_, i) => i !== k)]; for (const p of o) while (p.num === clash || o.some(q => q !== p && q.num === p.num)) p.num = (p.num % 98) + 1; return o;
}
/** what the best player on the other side is known for */
export const dangerTrait = (p: Player, div: number): Traits => (div < 1 ? {} : { [PET[p.role] ?? 'heater']: div >= 3 ? 2 : 1 });
export const divOf = (c: Career, id: string) => c.world.findIndex(d => d.includes(id));
/** four matches a week, everybody meets everybody once */
export function fixtures(order: string[], week: number): [string, string][] { const r = order.slice(1), k = week % r.length, a = [order[0], ...r.slice(k), ...r.slice(0, k)]; return Array.from({ length: a.length / 2 }, (_, i) => [a[i], a[a.length - 1 - i]]); }
export const rivalId = (c: Career) => { const f = fixtures(c.order, c.week).find(p => p.includes(c.club))!; return f[0] === c.club ? f[1] : f[0]; };
export const place = (c: Career) => { const v = DIVS[c.div].venues; return v[(c.week + c.season) % v.length]; };
export const table = (c: Career): Row[] => c.order.map(id => ({ id, you: id === c.club, ...c.rows[id] })).sort((a, b) => b.w - a.w || b.pf - a.pf || +b.you - +a.you || c.str[b.id] - c.str[a.id]);
const blank = (ids: string[]) => Object.fromEntries(ids.map(i => [i, { w: 0, l: 0, pf: 0 }]));
const spread = (i: number) => -0.6 + (i * 1.2) / 7;
function build(mine: string, div: number) {
  const world = START.map(d => [...d]), from = world.findIndex(d => d.includes(mine)); if (from !== div) { const k = world[from].indexOf(mine), j = world[div].length - 1, out = world[div][j]; world[div][j] = mine; world[from][k] = out; }
  const str: Record<string, number> = {}; world.forEach((d, i) => d.forEach((id, k) => (str[id] = DIVS[i].n + spread((k * 3) % 8)))); return { world, str };
}
function open(c: Career, r: Rnd) { c.order = r.shuffle(c.world[c.div]); c.rows = blank(c.order); c.week = 0; c.marks = []; c.eye = undefined; c.over = undefined; c.offers = undefined; c.signed = undefined; c.bids = undefined; newWeek(c, r); }
/** two sessions, a goal, and now and then somebody in the crowd with a notebook */
function newWeek(c: Career, r: Rnd) {
  c.sessions = SESSIONS; c.goal = setGoal(c, r); c.eye = undefined; if (r.next() < (c.week ? 0.62 : 0.3)) {
    const old = c.scouts.filter(s => scoutable(c, s.id)); if (old.length && (old.length >= 3 || r.next() < 0.7)) c.eye = r.pick(old).id; else { const fresh = c.world.flat().filter(id => scoutable(c, id) && !old.some(s => s.id === id)); if (fresh.length) c.eye = r.pick(fresh); } }
}
/** a club from the division above, or a stronger one from yours when you are at the top */
const scoutable = (c: Career, id: string) => { const d = divOf(c, id); return id !== c.club && (c.div < TOP ? d === c.div + 1 : d === TOP && c.str[id] > c.str[c.club] - 0.3); };

export function begin(o: { name: string; look: string; num: number; club: string; skills: Skills; points: number }, seed: number): Career {
  const r = new Rnd(seed + hash(o.name)), { world, str } = build(o.club, 0); str[o.club] = DIVS[0].n;
  const c: Career = { v: 2, ...o, skills: { ...o.skills }, prog: {}, xp: 0, level: 1, mates: line(clubSquad(o.club, str[o.club], 10, o.num)), trust: 14, apps: 0, div: 0, season: 1, week: 0, seed: 1, world, str, order: [], rows: {}, deeds: noDeeds(), known: {}, on: [], free: 1, sessions: SESSIONS, goal: GOALS[0], scouts: [], marks: [], titles: 0, caps: 0, log: [] };
  open(c, r); c.seed = r.s; return c;
}
const line = (m: Player[]) => [...m].sort((a, b) => rating(b.skills) - rating(a.skills));

// ------------------------------------------------------------------ traits
export function pickFree(c: Career, id: TraitId) { if (c.free < 1 || c.known[id]) return false; c.free--; c.known[id] = 1; if (c.on.length < slots(c.level)) c.on.push(id); return true; }
export function toggle(c: Career, id: TraitId) { if (!c.known[id]) return false; const i = c.on.indexOf(id); if (i >= 0) c.on.splice(i, 1); else { if (c.on.length >= slots(c.level)) c.on.shift(); c.on.push(id); } return true; }
export const worn = (c: Career): Traits => Object.fromEntries(c.on.map(id => [id, c.known[id] ?? 1]));
/** Anything newly earned? Says so, and switches it on if there is room. */
function award(c: Career): string[] { const out: string[] = []; for (const t of TRAITS) { const n = earned(t, c.deeds), was = c.known[t.id] ?? 0; if (n <= was) continue; c.known[t.id] = n; out.push(n > 1 ? `${t.name} is now level 2` : `New trait: ${t.name}`); if (!was && c.on.length < slots(c.level)) c.on.push(t.id); } return out; }

// ------------------------------------------------------------------ getting better
/** Adds XP and says how many levels that was. A level is a skill point, every third gives two. */
export function gain(c: Career, xp: number) { let up = 0; c.xp += xp; while (c.xp >= need(c.level)) { c.xp -= need(c.level); c.level++; up++; c.points += c.level % 3 === 0 ? 2 : 1; } return up; }
export function raise(c: { skills: Skills; points: number }, s: Skill) { const n = c.skills[s], p = cost(n); if (n >= 10 || c.points < p) return false; c.points -= p; c.skills[s]++; return true; }
const levelled = (c: Career, up: number, lines: string[]) => { if (!up) return; lines.push(`Level ${c.level}. ${c.points} skill point${c.points === 1 ? '' : 's'} to spend`); if (slots(c.level) > slots(c.level - up)) lines.push(`Room for ${slots(c.level)} traits at once`); };
export interface Drilled { stars: number; xp: number; lines: string[]; /** skill, how far along before and after, and points gained */ ups: { s: Skill; from: number; to: number; up: number }[]; trust: [number, number] }
/** A training session. Stars are 0 to 3; letting the coach run it is always worth one. */
export function trained(c: Career, d: { id: string; skills: readonly [Skill, Skill] }, stars: number): Drilled {
  const lines: string[] = [], ups: Drilled['ups'] = [], was = c.trust; c.sessions = Math.max(0, c.sessions - 1);
  d.skills.forEach((s, i) => { const n = c.skills[s], from = c.prog[s] ?? 0, add = n >= 10 ? 0 : ([0.03, 0.14, 0.23, 0.34][stars] * (i ? 0.7 : 1)) / cost(n); let to = from + add, up = 0; if (to >= 1) { to -= 1; up = 1; c.skills[s]++; if (c.skills[s] >= 10) to = 0; } c.prog[s] = to; ups.push({ s, from, to, up }); });
  if (stars >= 3) { if (d.id === 'target') c.deeds.aimGold++; if (d.id === 'catch') c.deeds.catchGold++; if (d.id === 'run') c.deeds.runGold++; } const xp = stars * 9; levelled(c, gain(c, xp), lines); const j = job(c); c.trust = clamp(c.trust + [0, 0.4, 0.8, 1.5][stars], 0, 100); if (job(c) > j) lines.push(promoted(c)); lines.push(...award(c)); return { stars, xp, lines, ups, trust: [was, c.trust] };
}
const promoted = (c: Career) => ['', 'You are in the rotation now', 'You have made the starting eight', 'You are the star of the side', 'The coach has made you captain'][job(c)];

// ------------------------------------------------------------------ match day
/** Starting on the bench: the sets played without you, already decided for this week so that nobody can try again for a better one. */
export function bench(c: Career): { set: number; won: [number, number] } | null {
  const j = job(c); if (j >= 2) return null; const r = new Rnd(c.seed + 977 + c.week * 31), sets = DIVS[c.div].sets, full = (sets + 1) / 2, on = j === 1 ? 2 : sets === 3 ? (r.next() < 0.5 ? 2 : 3) : 3 + r.int(2), p = clamp(0.5 + (c.mates.slice(0, 8).reduce((a, m) => a + rating(m.skills), 0) / 8 - c.str[rivalId(c)]) * 0.25, 0.2, 0.8), won: [number, number] = [0, 0];
  for (let s = 1; s < on; s++) { let w = r.next() < p ? 0 : 1; if (won[w] + 1 >= full) w = 1 - w; won[w]++; } return { set: on, won };
}
/** Marks out of ten, the way a paper would. Six is a quiet match. */
export function mark(t: Tally, sets: number, won: boolean) { const n = Math.max(1, sets), q = (t.hits * 0.62 + t.catches * 0.95 + t.saves * 0.3 + t.blocks * 0.25 + t.dodges * 0.07 - t.outs * 0.55) / n; return clamp(Math.round((5.5 + q * 1.15 + (won ? 0.6 : -0.1)) * 10) / 10, 2, 10); }
export interface Played { won: boolean; quit?: boolean; /** sets for you and against */ score: [number, number]; t: Tally; /** sets you finished without going out */ clean: number; /** sets you were on for */ sets: number; /** came off the bench */ sub: boolean; /** went to the last set */ decider: boolean }
export interface Report { xp: number; mark: number; trust: [number, number]; lines: string[] }
export const haulXp = (c: Career, h: { won: boolean; sets: number; t: Tally; goal: boolean }) => Math.round((h.won ? 55 : 24) + h.sets * 8 + h.t.hits * 8 + h.t.catches * 15 + h.t.dodges * 2 + h.t.saves * 5 + h.t.blocks * 3 + (h.goal ? c.goal.xp : 0) + c.div * 10);
/** Your match is over: marks, trust, scouts, traits. Then the others play theirs, and the season may end. */
export function played(c: Career, m: Played): Report {
  const { t } = m, lines: string[] = [], was = c.trust, j = job(c), got = !m.quit && goalMet(c.goal, t, m.clean), xp = m.quit ? 10 : haulXp(c, { won: m.won, sets: m.score[0], t, goal: got }), k = m.quit ? 3 : mark(t, m.sets, m.won);
  if (got) lines.push(`Goal done: ${goalText(c.goal).toLowerCase()}`); levelled(c, gain(c, xp), lines); c.caps++; c.apps++; c.marks.push(k);
  if (!m.quit) { const d = c.deeds; d.hits += t.hits; d.catches += t.catches; d.dodges += t.dodges; d.saves += t.saves; d.blocks += t.blocks; d.perfect += t.perfect; d.runs += t.runs; d.best = Math.max(d.best, t.hits); d.clean += m.clean; if (m.won && m.decider) d.deciders++; if (m.won && m.sub) d.bench++; }
  c.trust = clamp(c.trust + (m.quit ? -10 : clamp((k - 6) * 3.4, -8, 9) + (got ? 2 : 0) + (m.won ? 1.5 : -1)), 0, 100); const now = job(c); if (now > j) lines.push(promoted(c)); else if (now < j) lines.push(`You have slipped to ${JOBS[now].name.toLowerCase()}`);
  if (c.eye) { const n = club(c.eye).name; let s = c.scouts.find(x => x.id === c.eye); if (!s) c.scouts.push((s = { id: c.eye, heat: 0 })); const add = clamp((k - 5.8) * 20 + (m.won ? 5 : 0), -18, 48); s.heat = clamp(s.heat + add, 0, 100); lines.push(add > 28 ? `The scout from ${n} could not stop writing` : add > 8 ? `The scout from ${n} liked what they saw` : `The scout from ${n} left early`); }
  lines.push(...award(c)); week(c, m.won, m.quit ? -2 : m.score[0] - m.score[1]); return { xp, mark: k, trust: [was, c.trust], lines };
}
function week(c: Career, won: boolean, pf: number) {
  const r = new Rnd(c.seed), foe = rivalId(c), put = (a: string, b: string, m: number) => { c.rows[a].w++; c.rows[b].l++; c.rows[a].pf += m; c.rows[b].pf -= m; }; if (won) put(c.club, foe, Math.max(1, pf)); else put(foe, c.club, Math.max(1, -pf));
  for (const [a, b] of fixtures(c.order, c.week)) if (a !== c.club && b !== c.club) { const w = r.next() < clamp(0.5 + (c.str[a] - c.str[b]) * 0.28, 0.1, 0.9), n = 1 + r.int(2); if (w) put(a, b, n); else put(b, a, n); }
  c.week++; if (c.week >= WEEKS) finish(c, r); else newWeek(c, r); c.seed = r.s;
}

// ------------------------------------------------------------------ the end of a season
function finish(c: Career, r: Rnd) {
  const T = table(c), at = T.findIndex(t => t.you) + 1, avg = c.marks.reduce((a, b) => a + b, 0) / Math.max(1, c.marks.length), best = avg >= 7.6 && at <= 4; c.eye = undefined;
  // every other league is played out on paper, then the top two and the bottom two change places
  const end = c.world.map((d, i) => (i === c.div ? T.map(t => t.id) : d.map(id => [c.str[id] + (r.next() + r.next() - 1) * 1.1, id] as const).sort((a, b) => b[0] - a[0]).map(x => x[1]))), next = end.map(d => [...d]); for (let i = 0; i < TOP; i++) { next[i][0] = end[i + 1][6]; next[i][1] = end[i + 1][7]; next[i + 1][6] = end[i][0]; next[i + 1][7] = end[i][1]; } c.world = next;
  for (const [i, d] of next.entries()) d.forEach((id, k) => { if (id !== c.club) c.str[id] = c.str[id] * 0.4 + (DIVS[i].n + spread(r.int(8))) * 0.6; void k; });
  c.over = { place: at, up: divOf(c, c.club) - c.div, avg, best }; c.log.push({ s: c.season, div: c.div, club: c.club, place: at, avg }); if (at === 1) c.titles++; if (best) c.points += 2;
  c.bids = c.scouts.filter(s => s.heat >= 40 && s.id !== c.club).sort((a, b) => b.heat - a.heat).map(s => ({ id: s.id, div: divOf(c, s.id), trust: Math.round(clamp(18 + (rating(c.skills) - c.str[s.id]) * 12 + (s.heat - 40) * 0.2, 10, 48)) })).filter(b => b.div >= divOf(c, c.club)).slice(0, 3);
  if (job(c) >= 3) { const used = taken(c), n = DIVS[divOf(c, c.club)].n + 0.7; c.offers = r.shuffle(STARS.map(s => s.id)).slice(0, 3).map((l, i) => player(n + (at === 1 ? 0.4 : 0) - i * 0.2, r, used, l)); c.signed = false; }
}
const taken = (c: Career) => new Set([...c.mates.flatMap(m => [m.name.split(' ')[1], '#' + m.num]), '#' + c.num]);
/** Bring in one of the players on offer. The weakest teammate makes way. */
export function sign(c: Career, i: number) { const p = c.offers?.[i]; if (!p || c.signed) return null; c.signed = true; return bring(c, p); }
function bring(c: Career, p: Player) { let k = 0; c.mates.forEach((m, j) => { if (rating(m.skills) < rating(c.mates[k].skills)) k = j; }); const gone = c.mates[k]; c.mates[k] = p; c.fresh = p.name; return gone; }
/** Close the old season and draw up the new one, here or at a club that wants you. */
export function nextSeason(c: Career, bid?: Bid) {
  const r = new Rnd(c.seed); if (!c.signed) c.fresh = undefined; if (bid) { c.club = bid.id; c.div = divOf(c, bid.id); c.trust = bid.trust; c.apps = 0; c.fresh = undefined; c.mates = line(clubSquad(bid.id, c.str[bid.id], 10, c.num)); c.scouts = []; }
  else {
    c.div = divOf(c, c.club); const to = DIVS[c.div].n; if (!c.signed) { const p = player(to + 0.4, r, taken(c), r.pick(STARS).id, r.pick(ROLES)[0]); bring(c, p); } // the coach signs somebody anyway
    for (const m of c.mates) for (let i = 0; i < 24 && rating(m.skills) < to - (m.name === c.fresh ? 0 : 0.1); i++) { const k = r.pick(SKILLS); if (m.skills[k] < 10) m.skills[k]++; } c.mates = line(c.mates); c.str[c.club] = c.mates.slice(0, 7).reduce((a, m) => a + rating(m.skills), 0) / 7;
    if (c.over?.up === 1 && job(c) < 4) c.trust *= 0.93; c.scouts = c.scouts.filter(s => scoutable(c, s.id)).map(s => ({ ...s, heat: s.heat * 0.5 }));
  } c.season++; open(c, r); c.seed = r.s;
}

// ------------------------------------------------------------------ careers from the first version of the game
/** Keeps your level, skills, club, division, teammates and records. The season in progress starts again among the new clubs. */
export function upgrade(o: any): Career {
  const div = clamp(o.div + (o.over?.up ?? 0), 0, TOP), c = begin({ name: o.name, look: o.look, num: o.num, club: o.club, skills: { ...even(3), ...o.skills }, points: o.points ?? 0 }, (o.seed ?? 1) + 5), { world, str } = build(o.club, div), r = new Rnd((o.seed ?? 1) + 17);
  Object.assign(c, { div, world, str, level: o.level ?? 1, xp: Math.min(o.xp ?? 0, need(o.level ?? 1) - 1), titles: o.titles ?? 0, caps: o.caps ?? 0, apps: Math.min(CAP_APPS, o.caps ?? 0), trust: 60, season: (o.season ?? 1) + (o.over ? 1 : 0), log: (o.log ?? []).map((l: any) => ({ s: l.s, div: l.div, club: o.club, place: l.place, avg: 0 })) });
  const used = new Set<string>([...(o.mates ?? []).flatMap((m: Player) => [m.name.split(' ')[1], '#' + m.num]), '#' + o.num]); c.mates = [...(o.mates ?? [])]; while (c.mates.length < 10) c.mates.push(player(DIVS[div].n - 0.5, r, used, r.pick(STARS).id)); c.mates = line(c.mates); c.str[c.club] = c.mates.slice(0, 7).reduce((a, m) => a + rating(m.skills), 0) / 7;
  Object.assign(c.deeds, { hits: o.tot?.hits ?? 0, catches: o.tot?.catches ?? 0, dodges: o.tot?.dodges ?? 0, saves: o.tot?.saves ?? 0 }); award(c); open(c, r); c.seed = r.s; return c;
}
export { ALL_CLUBS };
