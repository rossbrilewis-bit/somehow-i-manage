import { DIFFS, POINTS, ROUTES, driverName, makeTeams, money, type Division, type Route, type Team } from './data';
import { CHAPTERS, LIFE, type Choice, type Effect, type Scene } from './story';
import { clamp, hash, lerp, rng } from '../sim/util';
import { stdMods, type Livery, type Mods } from '../sim/car';
import type { Entrant } from '../sim/race';

export interface Driver { id: string; name: string; team: string; skill: number; aggr: number; num: number; pts: number; wins: number; pods: number; rival?: boolean }
export interface Scout { team: string; goal: 'top' | 'rival' | 'pass' | 'clean' | 'podium' | 'score'; n: number; text: string }
export interface Offer { team: Team; div: number; wage: number; target: number; why: string }
export interface SeasonLog { year: number; age: number; div: number; team: string; pos: number; of: number; wins: number; pods: number }
export interface Career {
  v: 1; id: string; name: string; num: number; route: Route; diff: number; colour: string; seed: number;
  year: number; age: number; div: number; round: number; team: string; teams: Team[]; drivers: Driver[]; calendar: string[];
  rep: number; cash: number; skills: number[]; energy: number; actions: number; bond: number; perks: string[];
  pts: number; wins: number; pods: number; target: number; wage: number; interest: Record<string, number>; next: Team[]; scouts: Scout[];
  rival: string; rivalScore: [number, number]; log: SeasonLog[]; titles: string[]; news: string[]; scene: { s: Scene; key: string } | null; seen: number[];
  phase: 'hub' | 'offers' | 'retired'; offers: Offer[]; total: { races: number; wins: number; pods: number }; saved: number; lastDone: string[]; fired?: boolean;
}
export const divOf = (c: Career): Division => ROUTES[c.route].divs[c.div];
export const teamOf = (c: Career): Team => c.teams.find(t => t.id === c.team)!;
const nDiv = (c: Career) => ROUTES[c.route].divs.length;
const band = (c: Career) => 100 / nDiv(c);
let salt = 0; const R = (c: Career) => rng(c.seed + c.year * 131 + c.round * 17 + c.total.races * 7919 + salt++);

export function newCareer(o: { name: string; num: number; route: Route; diff: number; colour: string }, seed = (Date.now() & 0xffffff) + 1): Career {
  const D = ROUTES[o.route].divs[0];
  const c: Career = { v: 1, id: seed.toString(36), ...o, seed, year: 1, age: D.age, div: 0, round: 0, team: '', teams: [], drivers: [], calendar: [], rep: 1, cash: 120, skills: [14, 14, 14, 14, 14], energy: 90, actions: 2, bond: 50, perks: [], pts: 0, wins: 0, pods: 0, target: 0, wage: 0, interest: {}, next: [], scouts: [], rival: driverName(rng(seed + 5)), rivalScore: [0, 0], log: [], titles: [], news: [], scene: null, seen: [], phase: 'hub', offers: [], total: { races: 0, wins: 0, pods: 0 }, saved: Date.now(), lastDone: [] };
  if (c.rival === c.name) c.rival = 'Luca Moretti'; const T = makeTeams(o.route, 0, seed); startSeason(c, T[Math.min(T.length - 1, 4)], 0, T); return c;
}
export const wageFor = (c: Career, div: number, tier: number, of: number) => Math.round(ROUTES[c.route].divs[div].wage * (1.9 - (tier / of) * 1.2) * (c.perks.includes('agent') ? 1.25 : 1) / 10) * 10;
const targetFor = (tier: number, per: number) => clamp(Math.round(tier * per + per * 0.75), 1, 99);
/** Reputation a team wants before it will call you. */
export const repNeeded = (c: Career, div: number, tier: number, of: number) => Math.round(Math.max(0, (div + (1 - tier / Math.max(1, of - 1)) * 0.82) * band(c) - 1));

function startSeason(c: Career, team: Team, div: number, teams: Team[]) {
  const D = ROUTES[c.route].divs[div], r = rng(c.seed + c.year * 401 + div), n = nDiv(c);
  c.div = div; c.teams = teams; c.team = team.id; c.round = 0; c.pts = c.wins = c.pods = 0; c.phase = 'hub'; c.offers = []; c.interest = {}; c.lastDone = []; c.fired = false;
  c.next = div < n - 1 ? makeTeams(c.route, div + 1, c.seed + c.year) : []; c.calendar = Array.from({ length: D.rounds }, (_, i) => D.tracks[(i + c.year * (c.route === 'derby' ? 0 : 1)) % D.tracks.length]);
  c.wage = wageFor(c, div, team.tier, teams.length); c.target = targetFor(team.tier, D.perTeam);
  const used = new Set([c.num]), names = new Set([c.name, c.rival]); c.drivers = [];
  teams.forEach(t => { for (let i = 0; i < D.perTeam; i++) { if (t.id === team.id && i === 1) continue; let nm = driverName(r); while (names.has(nm)) nm = driverName(r); names.add(nm); let num = 2 + Math.floor(r() * 97); while (used.has(num)) num = 2 + Math.floor(r() * 97); used.add(num); const q = 1 - t.tier / Math.max(1, teams.length - 1); c.drivers.push({ id: `d${c.drivers.length}`, name: nm, team: t.id, num, skill: clamp(0.18 + q * 0.5 + r() * 0.32 - i * 0.07, 0.05, 1), aggr: 0.25 + r() * 0.65, pts: 0, wins: 0, pods: 0 }); } });
  const rv = c.drivers.filter(d => d.team !== team.id).sort((a, b) => b.skill - a.skill)[Math.min(2, Math.floor(r() * 3))]; rv.name = c.rival; rv.rival = true; rv.skill = Math.min(1, rv.skill + 0.08); rv.aggr = 0.85;
  c.rivalScore = [0, 0]; const key = 'c' + div; if (!c.seen.includes(div)) { c.scene = { s: CHAPTERS[c.route][div][0], key }; c.seen.push(div); } prepRound(c);
}
export function news(c: Career, s: string) { c.news.unshift(s); c.news.length = Math.min(c.news.length, 24); }

/** Set up the paddock before a round: energy, actions, scouts and maybe something from real life. */
function prepRound(c: Career) {
  const r = R(c), D = divOf(c); c.actions = 2 + (c.perks.includes('jet') ? 1 : 0); c.energy = clamp(c.energy + (c.perks.includes('physio') ? 12 : 0), 0, 100); c.lastDone = [];
  // Rival teams develop with money; so does yours.
  if (c.round > 0) for (const t of c.teams) { const k = t.budget / 100 * 0.9; t.power = clamp(t.power + r() * k, 30, 99); t.grip = clamp(t.grip + r() * k, 30, 99); t.brake = clamp(t.brake + r() * k, 30, 99); }
  c.scouts = []; const field = c.drivers.length + 1, pool = [...c.next.slice(-6), ...c.teams.filter(t => t.tier < teamOf(c).tier)].filter(t => t.id !== c.team);
  const k = c.round === 0 ? 1 : r() < 0.75 ? (r() < 0.4 ? 2 : 1) : 0;
  for (let i = 0; i < k && pool.length; i++) { const t = pool.splice(Math.floor(r() * pool.length), 1)[0], top = Math.max(3, Math.min(field - 2, Math.round(c.target * 0.9 + 1))), derby = c.calendar[c.round]?.startsWith('@');
    const opts: Scout[] = c.route === 'drift' ? [{ team: t.id, goal: 'podium', n: 4, text: 'Reach the semi-final' }, { team: t.id, goal: 'top', n: 8, text: 'Qualify in the top 8' }] : derby ? [{ team: t.id, goal: 'top', n: top, text: `Finish in the top ${top}` }, { team: t.id, goal: 'score', n: 2, text: 'Wreck 2 cars' }] : [{ team: t.id, goal: 'top', n: top, text: `Finish in the top ${top}` }, { team: t.id, goal: 'rival', n: 0, text: `Beat ${c.rival}` }, { team: t.id, goal: 'pass', n: 4, text: 'Make 4 overtakes' }, ...(c.route === 'f1' ? [{ team: t.id, goal: 'clean' as const, n: 0, text: 'Bring the car home with under 25% damage' }] : [])];
    c.scouts.push(opts[Math.floor(r() * opts.length)]); }
  if (c.round === Math.floor(D.rounds / 2) && !c.scene && !c.seen.includes(100 + c.div)) { c.scene = { s: CHAPTERS[c.route][c.div][1], key: 'm' }; c.seen.push(100 + c.div); }
  else if (c.round > 0 && !c.scene && r() < 0.5) { const o = LIFE.map((l, i) => ({ l, i })).filter(q => c.age >= q.l.min && c.age <= q.l.max && !c.seen.includes(200 + q.i)); if (o.length) { const q = o[Math.floor(r() * o.length)]; c.scene = { s: q.l.s, key: 'l' }; c.seen.push(200 + q.i); } else c.seen = c.seen.filter(n => n < 200); }
}
export const scoutTeam = (c: Career, id: string) => c.next.find(t => t.id === id) ?? c.teams.find(t => t.id === id)!;

export function apply(c: Career, fx: Effect) {
  const out: string[] = [], D = divOf(c);
  if (fx.cash) { const n = Math.round(fx.cash * D.wage * 0.6 / 10) * 10 || fx.cash * 10; c.cash = Math.max(0, c.cash + n); out.push((n > 0 ? '+' : '') + money(n)); }
  if (fx.rep) { gainRep(c, fx.rep * band(c) / 14); out.push('Reputation up'); }
  if (fx.energy) { c.energy = clamp(c.energy + fx.energy, 0, 100); out.push(`${fx.energy > 0 ? '+' : ''}${fx.energy} energy`); }
  if (fx.skill) { c.skills[fx.skill[0]] = clamp(c.skills[fx.skill[0]] + fx.skill[1], 0, 100); out.push(`+${fx.skill[1]} ${ROUTES[c.route].skills[fx.skill[0]][0].toLowerCase()}`); }
  if (fx.bond) { c.bond = clamp(c.bond + fx.bond, 0, 100); out.push(`Team spirit ${fx.bond > 0 ? 'up' : 'down'}`); }
  if (fx.car) { const t = teamOf(c); t.power += fx.car * 0.5; t.grip += fx.car * 0.5; t.brake += fx.car * 0.5; out.push('Car improved'); }
  if (fx.interest) { for (const t of c.next.slice(-4)) c.interest[t.id] = clamp((c.interest[t.id] ?? 0) + fx.interest, 0, 100); if (c.next.length) out.push('Scouts take notice'); }
  return out;
}
export function choose(c: Career, ch: Choice) { const out = apply(c, ch.fx); c.scene = null; return out; }
function gainRep(c: Career, n: number) { if (n > 0 && c.perks.includes('media')) n *= 1.2; if (n < 0 && c.perks.includes('home')) n *= 0.5; const cap = Math.min(100, (c.div + 1.95) * band(c)); c.rep = clamp(c.rep + (n > 0 ? Math.max(0, Math.min(n, cap - c.rep)) : n), Math.max(0, c.div * band(c) * 0.7), 100); }

export const trainCost = (c: Career) => Math.round(18 * (c.perks.includes('gym') ? 0.75 : 1));
export function trainGain(c: Career, i: number) { const youth = c.age < 16 ? 1.2 : c.age < 26 ? 1 : c.age < 34 ? 0.8 : 0.6; return Math.max(0.5, 6.4 * (1 - c.skills[i] / 112) * youth * (1 + (c.perks.includes('sim') ? 0.25 : 0) + (c.perks.includes('coach') ? 0.25 : 0)) * (c.energy < 25 ? 0.5 : 1)); }
export type Action = { k: 'train'; i: number } | { k: 'rest' } | { k: 'media' } | { k: 'engineers' } | { k: 'job' };
export function act(c: Career, a: Action): string {
  if (c.actions <= 0) return ''; c.actions--; let msg = '';
  if (a.k === 'train') { const g = trainGain(c, a.i); c.skills[a.i] = clamp(c.skills[a.i] + g, 0, 100); c.energy = clamp(c.energy - trainCost(c), 0, 100); msg = `+${g.toFixed(1)} ${ROUTES[c.route].skills[a.i][0].toLowerCase()}`; }
  else if (a.k === 'rest') { c.energy = clamp(c.energy + 38, 0, 100); msg = '+38 energy'; }
  else if (a.k === 'media') { gainRep(c, 0.5 * band(c) / 14); const m = Math.round(divOf(c).wage * 0.35 / 10) * 10 + 10; c.cash += m; c.energy = clamp(c.energy - 8, 0, 100); msg = `Reputation up, +${money(m)}`; }
  else if (a.k === 'engineers') { const t = teamOf(c), g = 0.9 + c.bond / 60, lo = (['power', 'grip', 'brake'] as const).slice().sort((x, y) => t[x] - t[y])[0]; t[lo] = clamp(t[lo] + g * 1.5, 30, 99); c.bond = clamp(c.bond + 4, 0, 100); c.energy = clamp(c.energy - 8, 0, 100); msg = `${{ power: 'Engine', grip: 'Handling', brake: c.route === 'derby' ? 'Armour' : 'Brakes' }[lo]} improved`; }
  else { const m = Math.round(divOf(c).wage * 0.9 / 10) * 10 + 60; c.cash += m; c.energy = clamp(c.energy - 15, 0, 100); msg = `+${money(m)}`; }
  c.lastDone.push(msg); return msg;
}

const carMod = (v: number, k = 0.05) => 1 + ((v - 72) / 28) * k;
export function playerMods(c: Career): Mods { const t = teamOf(c), s = c.skills, exp = 18 + c.div * (62 / nDiv(c)), q = (i: number, k: number) => 1 + clamp((s[i] - exp) / 40, -1, 1.3) * k, tired = c.energy < 30 ? 0.985 : 1, bond = 1 + (c.bond - 50) / 50 * 0.008; return { ...stdMods(), power: carMod(t.power, 0.09) * q(2, 0.05) * bond, top: carMod(t.power, 0.022) * bond, grip: carMod(t.grip) * q(0, 0.04) * tired, brake: carMod(t.brake) * q(1, 0.08) * tired, launch: q(2, 0.12), nerve: q(3, 0.45), tough: (c.route === 'derby' ? carMod(t.brake, 0.18) : 1) * q(4, 0.25) }; }
export function aiMods(c: Career, t: Team): Mods { return { ...stdMods(), power: carMod(t.power, 0.09), top: carMod(t.power, 0.022), grip: carMod(t.grip), brake: carMod(t.brake), tough: c.route === 'derby' ? carMod(t.brake, 0.18) : 1 }; }
export const livery = (t: Team, num: number): Livery => ({ a: t.a, b: t.b, c: t.c, num });
export const diffOf = (c: Career) => clamp(DIFFS[c.diff].d + c.div * 0.02, 0, 1);
export function entrants(c: Career): Entrant[] { return [...c.drivers.map(d => { const t = c.teams.find(q => q.id === d.team)!; return { id: d.id, name: d.name, livery: livery(t, d.num), mods: aiMods(c, t), skill: d.skill, aggr: d.aggr }; }), { id: 'me', name: c.name, livery: livery(teamOf(c), c.num), mods: playerMods(c), skill: 0.5, aggr: 0.5, player: true }]; }
/** How strong the package looks, 0..1, used for auto-qualifying and expectations. */
const strength = (t: Team, skill: number) => ((t.power + t.grip + t.brake) / 3 - 50) / 50 * 0.6 + skill * 0.4;
/** Grid order. `myLap` is a real qualifying time against the ideal lap; without it the result is simulated. */
export function qualify(c: Career, ideal: number, myLap?: number) {
  const r = R(c), d = diffOf(c), mySkill = clamp((c.skills[0] + c.skills[1]) / 200 / (0.25 + c.div / nDiv(c) * 0.7), 0.1, 0.95);
  const rows = c.drivers.map(q => { const t = c.teams.find(x => x.id === q.team)!, p = lerp(0.845, 0.965, d) + (q.skill - 0.5) * lerp(0.12, 0.07, d); return { id: q.id, name: q.name, time: ideal * 1.012 * Math.pow(0.955 / p, 0.92) * (1 - (strength(t, 0.5) - 0.4) * 0.03) * (0.996 + r() * 0.012) }; });
  if (myLap !== undefined) rows.push({ id: 'me', name: c.name, time: myLap }); else { const s = rows.map(q => q.time).sort((a, b) => a - b), st = strength(teamOf(c), mySkill), rank = c.drivers.filter(q => strength(c.teams.find(x => x.id === q.team)!, q.skill) > st).length; const i = clamp(Math.round(rank + (r() - 0.5) * 4), 0, s.length - 1); rows.push({ id: 'me', name: c.name, time: s[i] + 0.004 }); }
  return rows.sort((a, b) => a.time - b.time);
}
export interface RoundIn { order: string[]; overtakes: number; hp: number; wrecks: number; fastest?: string }
export interface RoundOut { pos: number; of: number; pts: number; lines: { text: string; tone: 'good' | 'bad' | 'info' }[]; prize: number; rep: number; seasonOver: boolean }
export function finishRound(c: Career, q: RoundIn): RoundOut {
  const of = q.order.length, pos = q.order.indexOf('me') + 1, D = divOf(c), lines: RoundOut['lines'] = [], t = teamOf(c), before = c.rep;
  q.order.forEach((id, i) => { const p = (POINTS[i] ?? 0) + (q.fastest === id && i < 10 ? 1 : 0); if (id === 'me') { c.pts += p; if (i === 0) c.wins++; if (i < 3) c.pods++; } else { const d = c.drivers.find(x => x.id === id); if (d) { d.pts += p; if (i === 0) d.wins++; if (i < 3) d.pods++; } } });
  c.total.races++; if (pos === 1) c.total.wins++; if (pos <= 3) c.total.pods++;
  const rv = c.drivers.find(d => d.rival)!, rp = q.order.indexOf(rv.id) + 1, beat = pos < rp; c.rivalScore[beat ? 0 : 1]++;
  let g = clamp((c.target - pos) / of * 3.4, -0.8, 1.9) + (pos === 1 ? 1.3 : 0) + (pos <= 3 ? 0.7 : 0) + (beat ? 0.25 : 0); gainRep(c, g * band(c) / 14);
  c.bond = clamp(c.bond + (pos <= c.target ? 4 : -3) - (q.hp < 0.5 && c.route === 'f1' ? 3 : 0), 0, 100);
  const pay = Math.round(c.wage / 10) * 10, prize = Math.round(D.wage * Math.max(0, 1 - (pos - 1) / of) * (pos === 1 ? 1.6 : 1) * 0.8 / 10) * 10; c.cash += pay + prize;
  lines.push({ text: pos <= c.target ? `${t.name} wanted P${c.target} or better. Job done.` : `${t.name} wanted P${c.target} or better.`, tone: pos <= c.target ? 'good' : 'bad' });
  lines.push({ text: beat ? `You finished ahead of ${c.rival}` : `${c.rival} finished ahead of you`, tone: beat ? 'good' : 'bad' });
  for (const s of c.scouts) { const T = scoutTeam(c, s.team), win = s.goal === 'top' ? pos <= s.n : s.goal === 'rival' ? beat : s.goal === 'pass' ? q.overtakes >= s.n : s.goal === 'clean' ? q.hp > 0.75 : s.goal === 'podium' ? pos <= s.n : q.wrecks >= s.n; const k = c.perks.includes('agent') ? 1.25 : 1; c.interest[T.id] = clamp((c.interest[T.id] ?? 0) + (win ? 30 * k : -6), 0, 100); lines.push({ text: win ? `${T.name}\u2019s scout is impressed` : `${T.name}\u2019s scout leaves early`, tone: win ? 'good' : 'info' }); if (win) news(c, `${T.name} are keeping an eye on ${c.name}`); }
  const place = c.calendar[c.round]; news(c, pos === 1 ? `${c.name} wins round ${c.round + 1}` : pos <= 3 ? `Podium for ${c.name} in round ${c.round + 1}` : `${c.name} finishes P${pos} in round ${c.round + 1}`); void place;
  c.energy = clamp(c.energy - Math.round(16 - c.skills[4] * 0.08), 0, 100); c.scouts = []; c.round++; const over = c.round >= D.rounds; if (over) endSeason(c); else prepRound(c);
  return { pos, of, pts: POINTS[pos - 1] ?? 0, lines, prize: pay + prize, rep: c.rep - before, seasonOver: over };
}
export interface Row { id: string; name: string; team: Team; pts: number; wins: number; me: boolean; rival: boolean }
export function standings(c: Career): Row[] { return [...c.drivers.map(d => ({ id: d.id, name: d.name, team: c.teams.find(t => t.id === d.team)!, pts: d.pts, wins: d.wins, pods: d.pods, me: false, rival: !!d.rival })), { id: 'me', name: c.name, team: teamOf(c), pts: c.pts, wins: c.wins, pods: c.pods, me: true, rival: false }].sort((a, b) => b.pts - a.pts || b.wins - a.wins || b.pods - a.pods); }

function endSeason(c: Career) {
  const S = standings(c), pos = S.findIndex(r => r.me) + 1, D = divOf(c), t = teamOf(c), of = S.length, r = R(c), n = nDiv(c);
  c.log.push({ year: c.year, age: c.age, div: c.div, team: t.name, pos, of, wins: c.wins, pods: c.pods });
  gainRep(c, (pos === 1 ? 6 : pos <= 3 ? 4 : pos <= c.target ? 2.2 : pos <= of / 2 ? 1 : -1) * band(c) / 14);
  if (pos === 1) { c.titles.push(`${D.name}, year ${c.year}`); c.cash += D.wage * 6; news(c, `${c.name} is the ${D.name} champion`); }
  c.fired = pos > c.target + Math.max(3, of * 0.35) && c.bond < 45;
  const offers: Offer[] = [], add = (T: Team, div: number, of2: number, why: string) => { if (!offers.some(o => o.team.id === T.id)) offers.push({ team: T, div, wage: wageFor(c, div, T.tier, of2), target: targetFor(T.tier, ROUTES[c.route].divs[div].perTeam), why }); };
  // Teams reshuffle a little over the winter, following money and results.
  const same = c.teams.map(q => ({ ...q, power: clamp(q.power - 5 + r() * 5, 45, 95), grip: clamp(q.grip - 5 + r() * 5, 45, 95), brake: clamp(q.brake - 5 + r() * 5, 45, 95) }));
  const mine = same.find(q => q.id === c.team)!; if (!c.fired) add(mine, c.div, same.length, c.bond > 70 ? 'They would hate to lose you' : 'Offering you another year');
  for (const T of same) if (T.id !== c.team) { const need = repNeeded(c, c.div, T.tier, same.length), I = c.interest[T.id] ?? 0; if (T.tier < mine.tier && c.rep + I * 0.08 >= need && (I > 20 || r() < 0.5)) add(T, c.div, same.length, I > 20 ? 'Their scout pushed for you' : 'A stronger car in the same series'); }
  if (c.div < n - 1) { for (const T of c.next) { const need = repNeeded(c, c.div + 1, T.tier, c.next.length), I = c.interest[T.id] ?? 0; if (c.rep + I * 0.09 >= need && (I > 15 || pos <= 5 || r() < 0.6)) add(T, c.div + 1, c.next.length, I > 40 ? 'Watched you all season' : I > 15 ? 'Their scout pushed for you' : 'Likes your results'); } if (pos <= 3 && !offers.some(o => o.div > c.div)) add(c.next[c.next.length - 1], c.div + 1, c.next.length, 'Always takes a chance on a front-runner'); }
  // Nobody stays in the junior classes for ever: once you are old enough, a back-of-the-grid seat opens up.
  if (c.div < Math.min(3, n - 1) && !offers.some(o => o.div > c.div) && c.age + 1 >= ROUTES[c.route].divs[c.div + 1].age) { add(c.next[c.next.length - 1], c.div + 1, c.next.length, 'You have outgrown the junior class'); if (c.rep < c.div * band(c) + 4) c.rep = c.div * band(c) + 4; }
  if (!offers.length) add(same[same.length - 1], c.div, same.length, 'The only phone that rang');
  c.offers = offers.sort((a, b) => b.div - a.div || a.team.tier - b.team.tier).slice(0, 6); c.phase = 'offers';
}
export function sign(c: Career, o: Offer) {
  const up = o.div > c.div, fresh = o.div === c.div ? c.teams.map(t => (t.id === o.team.id ? o.team : { ...t })) : c.next; const from = c.age;
  c.year++; c.age = Math.max(c.age + 1, ROUTES[c.route].divs[o.div].age); c.energy = 100; c.bond = c.team === o.team.id && !up ? c.bond : 50;
  if (c.age > 33) c.skills = c.skills.map((s, i) => (i === 3 ? s : s - (c.age - 33) * 0.35)); // time catches everyone, racecraft last
  if (o.div === c.div) { const r = R(c); for (const t of fresh) { t.power = clamp(t.power - 3 + r() * 5, 45, 94); t.grip = clamp(t.grip - 3 + r() * 5, 45, 94); t.brake = clamp(t.brake - 3 + r() * 5, 45, 94); } }
  news(c, up ? `${c.name} steps up to ${ROUTES[c.route].divs[o.div].name} with ${o.team.name}` : `${c.name} signs with ${o.team.name}`); startSeason(c, o.team, o.div, fresh); return c.age - from;
}
export function buyPerk(c: Career, id: string, price: number) { if (c.cash < price || c.perks.includes(id)) return false; c.cash -= price; c.perks.push(id); return true; }
export const isDerby = (t: string) => t.startsWith('@');
export const seedOf = (c: Career) => hash(`${c.seed}-${c.year}-${c.round}`);
