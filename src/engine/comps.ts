// Competitions: leagues, cups, continental club competitions, play-offs. Fixture creation & progression.
import { Comp, Fixture, Group, Stage, TableRow, Tie } from './types';
import { LEAGUES, LeagueDef } from '../data/leagues';
import { NATION_BY_CODE } from '../data/nations';
import { seasonPlan, spread } from './calendar';
import { shuffle, rand, pick } from './rng';
import { W, clamp, weekday } from './util';

// ---------- indexes (rebuilt lazily, never saved) ----------
let byDay: Map<number, number[]> | null = null;
let busy: Map<number, Set<number>> | null = null;
let byComp: Map<string, Fixture[]> | null = null;
export function resetIndexes() { byDay = null; busy = null; byComp = null; }
function buildIdx() {
  byDay = new Map(); busy = new Map(); byComp = new Map();
  for (const k in W.g.fixtures) idxAdd(W.g.fixtures[k]);
}
export function compFixtures(id: string): Fixture[] {
  if (!byComp) buildIdx();
  return byComp!.get(id) ?? [];
}
function idxAdd(f: Fixture) {
  if (!byDay || !busy || !byComp) return;
  let cf = byComp.get(f.comp); if (!cf) { cf = []; byComp.set(f.comp, cf); } cf.push(f);
  let a = byDay.get(f.day); if (!a) { a = []; byDay.set(f.day, a); } a.push(f.id);
  for (const t of [f.h, f.a]) { let s = busy.get(t); if (!s) { s = new Set(); busy.set(t, s); } s.add(f.day); }
}
export function fixturesOn(day: number): Fixture[] {
  if (!byDay) buildIdx();
  return (byDay!.get(day) ?? []).map(id => W.g.fixtures[id]).filter(Boolean);
}
export function isBusy(team: number, day: number, gap = 1): boolean {
  if (!busy) buildIdx();
  const s = busy!.get(team); if (!s) return false;
  for (let d = day - gap; d <= day + gap; d++) if (s.has(d)) return true;
  return false;
}
export function clubFixtures(team: number): Fixture[] {
  const out: Fixture[] = [];
  for (const k in W.g.fixtures) { const f = W.g.fixtures[k]; if (f.h === team || f.a === team) out.push(f); }
  return out.sort((a, b) => a.day - b.day);
}
export function nextFixture(team: number, fromDay = W.g.day): Fixture | undefined {
  let best: Fixture | undefined;
  for (const k in W.g.fixtures) { const f = W.g.fixtures[k]; if (!f.played && (f.h === team || f.a === team) && f.day >= fromDay && (!best || f.day < best.day)) best = f; }
  return best;
}

export function addFixture(comp: string, stage: string, day: number, h: number, a: number, extra: Partial<Fixture> = {}): Fixture {
  const f: Fixture = { id: W.g.nextId++, comp, stage, day, h, a, played: false, ...extra };
  W.g.fixtures[f.id] = f;
  idxAdd(f);
  return f;
}
/** Shift a day forward until neither team has a fixture within a day either side. */
function freeDay(h: number, a: number, day: number): number {
  let d = day, guard = 0;
  while ((isBusy(h, d) || isBusy(a, d)) && guard++ < 6) d++;
  return d;
}

// ---------- tables ----------
export const blankRow = (team: number): TableRow => ({ team, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: '' });
export function sortRows(rows: TableRow[]): TableRow[] {
  return rows.sort((x, y) => y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf || y.w - x.w || W.g.clubs[x.team].name.localeCompare(W.g.clubs[y.team].name));
}
function applyRow(rows: TableRow[], f: Fixture) {
  const rh = rows.find(r => r.team === f.h), ra = rows.find(r => r.team === f.a);
  if (!rh || !ra) return;
  const hg = f.hg!, ag = f.ag!;
  for (const [r, gf, ga] of [[rh, hg, ag], [ra, ag, hg]] as [TableRow, number, number][]) {
    r.p++; r.gf += gf; r.ga += ga;
    const res = gf > ga ? 'W' : gf < ga ? 'L' : 'D';
    if (res === 'W') { r.w++; r.pts += 3; } else if (res === 'D') { r.d++; r.pts++; } else r.l++;
    r.form = (r.form + res).slice(-5);
  }
}

// ---------- generators ----------
export function roundRobin(teamsIn: number[], legs = 2): [number, number][][] {
  const teams = shuffle(teamsIn.slice());
  if (teams.length % 2) teams.push(-1);
  const n = teams.length, rounds: [number, number][][] = [];
  const arr = teams.slice();
  for (let r = 0; r < n - 1; r++) {
    const pairs: [number, number][] = [];
    for (let i = 0; i < n / 2; i++) {
      const t1 = arr[i], t2 = arr[n - 1 - i];
      if (t1 < 0 || t2 < 0) continue;
      pairs.push(i === 0 ? (r % 2 ? [t1, t2] : [t2, t1]) : (r % 2 ? [t2, t1] : [t1, t2]));
    }
    rounds.push(pairs);
    arr.splice(1, 0, arr.pop()!);
  }
  const out: [number, number][][] = [];
  for (let l = 0; l < legs; l++) for (const r of rounds) out.push(r.map(([h, a]) => (l % 2 ? [a, h] : [h, a]) as [number, number]));
  // legs 3: third pass alternates relative to first, giving every pair one extra home game for someone
  return out;
}

/** Swiss "league phase": each team plays m (8 or 6) opponents, half at home. Teams ordered by pot. */
function swissRounds(order: number[], m: number): [number, number][][] {
  const n = order.length;
  const K = m === 8 ? [1, 2, 3, 5] : [1, 2, 3];
  const rounds: [number, number][][] = [];
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  for (const k of K) {
    const A: [number, number][] = [], B: [number, number][] = [];
    const d = gcd(n, k);
    for (let r = 0; r < d; r++) {
      let v = r, j = 0;
      do { const w = (v + k) % n; (j % 2 ? B : A).push([order[v], order[w]]); v = w; j++; } while (v !== r);
    }
    rounds.push(A, B);
  }
  return shuffle(rounds);
}

// ---------- competition factory ----------
function comp(id: string, kind: Comp['kind'], name: string, short: string, teams: number[], extra: Partial<Comp> = {}): Comp {
  const c: Comp = { id, kind, name, short, season: W.g.season, teams, stages: [], stageIdx: 0, done: false, prize: 0, ...extra };
  W.g.comps[id] = c;
  return c;
}

export interface KOSpec { name: string; legs: 1 | 2; days: number[]; neutral?: boolean }

export const CUP_NAMES: Record<string, string> = {
  ENG: 'FA Cup', ESP: 'Copa del Rey', GER: 'DFB-Pokal', ITA: 'Coppa Italia', FRA: 'Coupe de France', NED: 'KNVB Cup', POR: 'Taça de Portugal', SCO: 'Scottish Cup',
  BEL: 'Belgian Cup', TUR: 'Turkish Cup', GRE: 'Greek Cup', AUT: 'ÖFB-Cup', SUI: 'Swiss Cup', DEN: 'Danish Cup', NOR: 'Norwegian Cup', SWE: 'Svenska Cupen',
  POL: 'Polish Cup', CZE: 'Czech Cup', CRO: 'Croatian Cup', SRB: 'Serbian Cup', UKR: 'Ukrainian Cup', RUS: 'Russian Cup', ROU: 'Cupa României', HUN: 'Magyar Kupa',
  IRL: 'FAI Cup', USA: 'U.S. Open Cup', MEX: 'Copa MX', BRA: 'Copa do Brasil', ARG: 'Copa Argentina', COL: 'Copa Colombia', CHI: 'Copa Chile', URU: 'Copa AUF Uruguay',
  ECU: 'Copa Ecuador', PAR: 'Copa Paraguay', JPN: "Emperor's Cup", KOR: 'Korea Cup', CHN: 'Chinese FA Cup', KSA: "King's Cup", UAE: "President's Cup", QAT: 'Emir Cup',
  AUS: 'Australia Cup', EGY: 'Egypt Cup', MAR: 'Throne Cup', RSA: 'Nedbank Cup', TUN: 'Tunisian Cup', ALG: 'Algerian Cup',
};
export const SUPER_NAMES: Record<string, string> = { ENG: 'Community Shield', ESP: 'Supercopa de España', GER: 'DFL-Supercup', ITA: 'Supercoppa Italiana', FRA: 'Trophée des Champions', NED: 'Johan Cruyff Shield', POR: 'Supertaça' };

export const nationLeagues = (nat: string) => LEAGUES.filter(l => l.nation === nat).sort((a, b) => a.tier - b.tier);
export const clubsInLeague = (id: string) => W.g.clubs.filter(c => c.league === id).map(c => c.id);

const cupWeeksByNation = new Map<string, Set<number>>();

/** Create all club competitions for a season. */
export function createSeasonComps() {
  const g = W.g, s = g.season, plan = seasonPlan(s);
  cupWeeksByNation.clear();
  const nations = Array.from(new Set(LEAGUES.map(l => l.nation)));
  // ---- domestic cups first (so league midweeks avoid them) ----
  for (const nat of nations) {
    const teams = nationLeagues(nat).flatMap(l => clubsInLeague(l.id));
    if (teams.length < 4) continue;
    const used = new Set<number>();
    const rounds = Math.ceil(Math.log2(teams.length));
    const cand = plan.freeWeds.filter(d => d < plan.lastLeague - 20);
    const days = spread(cand, rounds - 1).concat([plan.cupFinal]);
    days.forEach(d => used.add(d));
    makeCup(`CUP-${nat}`, CUP_NAMES[nat] ?? `${NATION_BY_CODE[nat]?.name ?? nat} Cup`, teams, days, nat, 1.0);
    if (nat === 'ENG') {
      const lcTeams = teams;
      const cand2 = plan.freeWeds.filter(d => !used.has(d) && d < plan.cont[10]);
      const days2 = spread(cand2, Math.ceil(Math.log2(lcTeams.length)));
      days2.forEach(d => used.add(d));
      makeCup('LC-ENG', 'EFL Cup', lcTeams, days2, nat, 0.4);
    }
    cupWeeksByNation.set(nat, used);
  }
  // ---- leagues ----
  for (const lg of LEAGUES) makeLeague(lg);
  // ---- super cups ----
  for (const nat of Object.keys(SUPER_NAMES)) {
    const q = g.qualified[`SC-${nat}`];
    let pair = q;
    if (!pair) { const top = W.g.clubs.filter(c => c.league === nationLeagues(nat)[0]?.id).sort((a, b) => b.rep - a.rep); pair = [top[0].id, top[1].id]; }
    if (!pair || pair.length < 2) continue;
    const c = comp(`SC-${nat}`, 'cup', SUPER_NAMES[nat], 'SC', pair, { nation: nat, prize: 1e6 });
    const st: Stage = { name: 'Final', kind: 'ko', ties: [], done: false };
    c.stages.push(st);
    const day = plan.sats[0] - 7 + (nat === 'ENG' ? 1 : 0);
    const f = addFixture(c.id, 'Final', day, pair[0], pair[1], { tie: 0, neutral: true });
    st.ties!.push({ a: pair[0], b: pair[1], legs: 1, fixtures: [f.id] });
  }
  // ---- continental ----
  createContinental();
}

function makeLeague(lg: LeagueDef) {
  const plan = seasonPlan(W.g.season);
  const teams = clubsInLeague(lg.id);
  if (teams.length < 2) return;
  const legs = lg.legs ?? 2;
  const rounds = roundRobin(teams, legs);
  const R = rounds.length;
  let dates: number[];
  if (R <= plan.sats.length) dates = spread(plan.sats, R);
  else {
    const cupW = cupWeeksByNation.get(lg.nation) ?? new Set<number>();
    const avail = plan.freeWeds.filter(d => !cupW.has(d) && d > plan.sats[0] && d < plan.lastLeague);
    const mid = spread(avail, R - plan.sats.length);
    dates = plan.sats.concat(mid).sort((a, b) => a - b);
    while (dates.length < R) dates.push(dates[dates.length - 1] + 3);
  }
  const c = comp(lg.id, 'league', lg.name, lg.id, teams, { nation: lg.nation, leagueId: lg.id, tier: lg.tier, prize: lg.tv * 1e6 });
  c.table = teams.map(blankRow);
  c.stages.push({ name: 'League', kind: 'league', done: false });
  rounds.forEach((pairs, r) => { for (const [h, a] of pairs) addFixture(c.id, `MD${r + 1}`, dates[r], h, a); });
}

function makeCup(id: string, name: string, teams: number[], days: number[], nat: string, prizeMult: number) {
  const c = comp(id, 'cup', name, id.startsWith('LC') ? 'LC' : 'Cup', teams.slice(), { nation: nat, prize: 1.5e6 * prizeMult, koDays: days.map(d => [d]) });
  c.meta = { draw: 'random', rounds: days.length };
  // seeding: top tiers get byes
  const N = teams.length, P = 1 << Math.ceil(Math.log2(N)), byes = P - N;
  const seeded = teams.slice().sort((a, b) => tierOf(a) - tierOf(b) || W.g.clubs[b].rep - W.g.clubs[a].rep);
  const byeTeams = seeded.slice(0, byes);
  const playing = shuffle(seeded.slice(byes));
  c.meta.byes = byeTeams;
  const stName = roundName(P, days.length, 0);
  const st: Stage = { name: stName, kind: 'ko', ties: [], done: false };
  c.stages.push(st);
  for (let i = 0; i + 1 < playing.length; i += 2) {
    const [h, a] = rand() < 0.5 ? [playing[i], playing[i + 1]] : [playing[i + 1], playing[i]];
    const homeAdv = tierOf(h) > tierOf(a) ? [h, a] : tierOf(a) > tierOf(h) && rand() < 0.7 ? [a, h] : [h, a];
    const f = addFixture(id, stName, freeDay(homeAdv[0], homeAdv[1], days[0]), homeAdv[0], homeAdv[1], { tie: st.ties!.length });
    st.ties!.push({ a: homeAdv[0], b: homeAdv[1], legs: 1, fixtures: [f.id] });
  }
  if (!st.ties!.length) { st.done = true; }
}
const tierOf = (team: number) => { const lg = W.g.clubs[team].league; return LEAGUES.find(l => l.id === lg)?.tier ?? 9; };

function roundName(teamsInRound: number, totalRounds: number, idx: number): string {
  const left = totalRounds - idx;
  if (left === 1) return 'Final';
  if (left === 2) return 'Semi-finals';
  if (left === 3) return 'Quarter-finals';
  if (left === 4 && teamsInRound <= 16) return 'Round of 16';
  return `Round ${idx + 1}`;
}

// ---------- continental ----------
export const CONT_COMPS: { id: string; name: string; short: string; confed: string; format: 'swiss8' | 'swiss6' | 'groups' | 'ko16'; dayOff: number; prize: number }[] = [
  { id: 'UCL', name: 'Champions League', short: 'UCL', confed: 'UEFA', format: 'swiss8', dayOff: 0, prize: 16e6 },
  { id: 'UEL', name: 'Europa League', short: 'UEL', confed: 'UEFA', format: 'swiss8', dayOff: 2, prize: 4.5e6 },
  { id: 'UECL', name: 'Conference League', short: 'UECL', confed: 'UEFA', format: 'swiss6', dayOff: 2, prize: 2.8e6 },
  { id: 'LIB', name: 'Copa Libertadores', short: 'LIB', confed: 'CONMEBOL', format: 'groups', dayOff: 1, prize: 3e6 },
  { id: 'SUD', name: 'Copa Sudamericana', short: 'SUD', confed: 'CONMEBOL', format: 'groups', dayOff: 2, prize: 1e6 },
  { id: 'ACL', name: 'AFC Champions League Elite', short: 'ACL', confed: 'AFC', format: 'ko16', dayOff: 0, prize: 1.6e6 },
  { id: 'CAFCL', name: 'CAF Champions League', short: 'CAF', confed: 'CAF', format: 'ko16', dayOff: 0, prize: 0.8e6 },
  { id: 'CCC', name: 'CONCACAF Champions Cup', short: 'CCC', confed: 'CONCACAF', format: 'ko16', dayOff: 0, prize: 1.2e6 },
];

export function createContinental() {
  const g = W.g, plan = seasonPlan(g.season);
  if (!g.qualified['UCL']) initialQualification();
  for (const cc of CONT_COMPS) {
    const teams = (g.qualified[cc.id] ?? []).filter(t => W.g.clubs[t] && !W.g.clubs[t].isNat);
    if (teams.length < 4) continue;
    const off = cc.dayOff;
    const c = comp(cc.id, 'cont', cc.name, cc.short, teams, { confed: cc.confed, prize: cc.prize });
    const contFinal = cc.id === 'UEL' ? plan.contFinal - 3 : cc.id === 'UECL' ? plan.contFinal - 4 : plan.contFinal;
    const D = (i: number) => plan.cont[i] + off;
    if (cc.format === 'swiss8' || cc.format === 'swiss6') {
      const m = cc.format === 'swiss8' ? 8 : 6;
      const sorted = teams.slice().sort((a, b) => W.g.clubs[b].rep - W.g.clubs[a].rep);
      const pots = [0, 1, 2, 3].map(i => shuffle(sorted.slice(i * 9, i * 9 + 9)));
      const order: number[] = [];
      for (let j = 0; j < 9; j++) for (let p = 0; p < 4; p++) if (pots[p][j] !== undefined) order.push(pots[p][j]);
      const rounds = order.length === 36 ? swissRounds(order, m) : roundRobin(order, 1).slice(0, m);
      c.table = teams.map(blankRow);
      c.stages.push({ name: 'League phase', kind: 'swiss', done: false });
      rounds.forEach((pairs, r) => { for (const [h, a] of pairs) addFixture(c.id, `MD${r + 1}`, D(r), h, a); });
      c.meta = { direct: 8, playoffTo: 24, ko: [
        { name: 'Knockout play-offs', legs: 2, days: [D(8), D(9)] }, { name: 'Round of 16', legs: 2, days: [D(10), D(11)] },
        { name: 'Quarter-finals', legs: 2, days: [D(12), D(13)] }, { name: 'Semi-finals', legs: 2, days: [D(14), D(15)] },
        { name: 'Final', legs: 1, days: [contFinal], neutral: true }] as KOSpec[], koIdx: 0 };
    } else if (cc.format === 'groups') {
      const sorted = teams.slice().sort((a, b) => W.g.clubs[b].rep - W.g.clubs[a].rep);
      const ng = Math.floor(sorted.length / 4);
      const groups: Group[] = [];
      for (let i = 0; i < ng; i++) groups.push({ name: String.fromCharCode(65 + i), teams: [], table: [] });
      for (let pot = 0; pot < 4; pot++) {
        const pt = shuffle(sorted.slice(pot * ng, pot * ng + ng));
        pt.forEach((t, i) => { groups[i].teams.push(t); groups[i].table.push(blankRow(t)); });
      }
      c.stages.push({ name: 'Group stage', kind: 'groups', groups, done: false });
      for (const gr of groups) roundRobin(gr.teams, 2).forEach((pairs, r) => { for (const [h, a] of pairs) addFixture(c.id, `Grp ${gr.name} MD${r + 1}`, D(r), h, a); });
      c.meta = { adv: 2, ko: [
        { name: 'Round of 16', legs: 2, days: [D(10), D(11)] }, { name: 'Quarter-finals', legs: 2, days: [D(12), D(13)] },
        { name: 'Semi-finals', legs: 2, days: [D(14), D(15)] }, { name: 'Final', legs: 1, days: [contFinal], neutral: true }] as KOSpec[], koIdx: 0 };
    } else {
      c.meta = { ko: [
        { name: 'Round of 16', legs: 2, days: [D(6), D(7)] }, { name: 'Quarter-finals', legs: 2, days: [D(10), D(11)] },
        { name: 'Semi-finals', legs: 2, days: [D(14), D(15)] }, { name: 'Final', legs: 1, days: [contFinal], neutral: true }] as KOSpec[], koIdx: 0 };
      const sorted = teams.slice().sort((a, b) => W.g.clubs[b].rep - W.g.clubs[a].rep).slice(0, 16);
      const top = shuffle(sorted.slice(0, 8)), bot = shuffle(sorted.slice(8));
      buildKO(c, top.map((t, i) => [t, bot[i]] as [number, number]).filter(p => p[1] !== undefined));
    }
  }
  // UEFA Super Cup
  const usc = g.qualified['USC'];
  if (usc && usc.length === 2) {
    const c = comp('USC', 'cont', 'UEFA Super Cup', 'USC', usc, { confed: 'UEFA', prize: 4e6 });
    const st: Stage = { name: 'Final', kind: 'ko', ties: [], done: false };
    c.stages.push(st);
    const f = addFixture('USC', 'Final', seasonPlan(g.season).sats[1] - 3, usc[0], usc[1], { tie: 0, neutral: true });
    st.ties!.push({ a: usc[0], b: usc[1], legs: 1, fixtures: [f.id] });
  }
}

/** Build a KO stage from pairs [seeded a, b]; a hosts the 2nd leg. */
function buildKO(c: Comp, pairs: [number, number][]) {
  const spec: KOSpec = c.meta.ko[c.meta.koIdx];
  const st: Stage = { name: spec.name, kind: 'ko', ties: [], done: false };
  c.stages.push(st);
  c.stageIdx = c.stages.length - 1;
  for (const [a, b] of pairs) {
    const tie: Tie = { a, b, legs: spec.legs, fixtures: [] };
    const ti = st.ties!.length;
    if (spec.legs === 2) {
      const f1 = addFixture(c.id, `${spec.name} L1`, freeDay(b, a, spec.days[0]), b, a, { tie: ti, leg: 1 });
      const f2 = addFixture(c.id, `${spec.name} L2`, freeDay(a, b, spec.days[1]), a, b, { tie: ti, leg: 2 });
      tie.fixtures.push(f1.id, f2.id);
    } else {
      const [h, aw] = rand() < 0.5 ? [a, b] : [b, a];
      const f = addFixture(c.id, spec.name, spec.neutral ? spec.days[0] : freeDay(h, aw, spec.days[0]), h, aw, { tie: ti, neutral: spec.neutral });
      tie.fixtures.push(f.id);
    }
    st.ties!.push(tie);
  }
  c.meta.koIdx++;
}

/** Ranking used for continental places in the very first season (no previous tables). */
function initialQualification() {
  const standings: Record<string, number[]> = {};
  const cupW: Record<string, number> = {};
  for (const lg of LEAGUES) if (lg.tier === 1) {
    const t = clubsInLeague(lg.id).sort((a, b) => W.g.clubs[b].rep + Math.random() * 3 - W.g.clubs[a].rep);
    standings[lg.nation] = t;
    cupW[lg.nation] = pick(t.slice(0, 8));
  }
  allocateContinental(standings, cupW);
  // super cups (champion vs cup winner)
  for (const nat of Object.keys(SUPER_NAMES)) {
    const st = standings[nat]; if (!st) continue;
    W.g.qualified[`SC-${nat}`] = [st[0], cupW[nat] !== st[0] ? cupW[nat] : st[1]];
  }
}

const UEFA_EXCLUDED = new Set(['RUS']);
/** Allocate next season's continental places from final standings (club ids in order) and cup winners. */
export function allocateContinental(standings: Record<string, number[]>, cupW: Record<string, number>) {
  const q: Record<string, number[]> = { UCL: [], UEL: [], UECL: [], LIB: [], SUD: [], ACL: [], CAFCL: [], CCC: [] };
  const taken = new Set<number>();
  const take = (comp: string, nat: string, n: number, cupFirst = false) => {
    const st = standings[nat]; if (!st) return;
    if (cupFirst && cupW[nat] !== undefined && !taken.has(cupW[nat]) && n > 0) { q[comp].push(cupW[nat]); taken.add(cupW[nat]); n--; }
    for (const t of st) { if (n <= 0) break; if (taken.has(t)) continue; q[comp].push(t); taken.add(t); n--; }
  };
  // UEFA by coefficient rank
  const uefa = Object.keys(standings).filter(n => NATION_BY_CODE[n]?.confed === 'UEFA' && !UEFA_EXCLUDED.has(n)).sort((a, b) => (W.g.coef[b] ?? 0) - (W.g.coef[a] ?? 0));
  const cl = (r: number) => r < 4 ? 4 : r === 4 ? 3 : r < 7 ? 2 : r < 20 ? 1 : 0;
  const el = (r: number) => r < 12 ? 2 : r < 24 ? 1 : 0;
  const ecl = (r: number) => r < 11 ? 1 : r < 22 ? 2 : 1;
  uefa.forEach((n, r) => take('UCL', n, cl(r)));
  uefa.forEach((n, r) => take('UEL', n, el(r), true));
  uefa.forEach((n, r) => take('UECL', n, ecl(r)));
  for (const k of ['UCL', 'UEL', 'UECL']) q[k] = q[k].slice(0, 36);
  // fill any gaps to 36 with next best clubs of top nations
  for (const k of ['UCL', 'UEL', 'UECL']) {
    let i = 0;
    while (q[k].length < 36 && i < 400) { const n = uefa[i % uefa.length]; const st = standings[n] ?? []; const t = st.find(x => !taken.has(x)); if (t !== undefined) { q[k].push(t); taken.add(t); } i++; }
  }
  const lib: [string, number][] = [['BRA', 7], ['ARG', 6], ['COL', 4], ['CHI', 4], ['URU', 4], ['ECU', 4], ['PAR', 3]];
  lib.forEach(([n, k]) => take('LIB', n, k));
  const sud: [string, number][] = [['BRA', 6], ['ARG', 6], ['COL', 4], ['CHI', 4], ['URU', 4], ['ECU', 4], ['PAR', 4]];
  sud.forEach(([n, k]) => take('SUD', n, k, true));
  ([['KSA', 4], ['JPN', 3], ['KOR', 3], ['UAE', 2], ['QAT', 2], ['CHN', 1], ['AUS', 1]] as [string, number][]).forEach(([n, k]) => take('ACL', n, k));
  ([['EGY', 4], ['MAR', 4], ['RSA', 3], ['TUN', 3], ['ALG', 2]] as [string, number][]).forEach(([n, k]) => take('CAFCL', n, k));
  ([['USA', 8], ['MEX', 8]] as [string, number][]).forEach(([n, k]) => take('CCC', n, k));
  for (const k in q) W.g.qualified[k] = q[k];
}

// ---------- results & progression ----------
export function applyResult(f: Fixture) {
  const c = W.g.comps[f.comp];
  if (!c) return;
  const st = c.stages[c.stages.length - 1];
  if (c.kind === 'league' || (c.table && /^MD\d+/.test(f.stage) && (st?.kind === 'swiss' || st?.kind === 'league'))) {
    if (c.table) applyRow(c.table, f);
  }
  if (f.stage.startsWith('Grp ')) {
    const gName = f.stage.split(' ')[1];
    const gst = c.stages.find(s => s.kind === 'groups');
    const gr = gst?.groups?.find(x => x.name === gName);
    if (gr) applyRow(gr.table, f);
  }
  if (f.tie !== undefined) {
    const kst = c.stages.slice().reverse().find(s => s.kind === 'ko' && s.ties?.some(t => t.fixtures.includes(f.id)));
    const tie = kst?.ties?.[f.tie];
    if (tie && tie.fixtures[tie.fixtures.length - 1] === f.id) {
      if (f.pens) tie.winner = f.pens[0] > f.pens[1] ? f.h : f.a;
      else if (tie.legs === 2) {
        const f1 = W.g.fixtures[tie.fixtures[0]];
        const aGoals = (f1.h === tie.a ? f1.hg! : f1.ag!) + (f.h === tie.a ? f.hg! : f.ag!);
        const bGoals = (f1.h === tie.b ? f1.hg! : f1.ag!) + (f.h === tie.b ? f.hg! : f.ag!);
        tie.winner = aGoals > bGoals ? tie.a : aGoals < bGoals ? tie.b : (rand() < 0.5 ? tie.a : tie.b);
      } else tie.winner = f.hg! > f.ag! ? f.h : f.hg! < f.ag! ? f.a : (rand() < 0.5 ? f.h : f.a);
    }
  }
}

/** First-leg score from the perspective of leg 2's home team, if f is a deciding 2nd leg. */
export function firstLegFor(f: Fixture): [number, number] | undefined {
  if (f.leg !== 2 || f.tie === undefined) return undefined;
  const c = W.g.comps[f.comp]; if (!c) return undefined;
  for (const st of c.stages) {
    const tie = st.ties?.[f.tie];
    if (tie && tie.fixtures[1] === f.id) { const f1 = W.g.fixtures[tie.fixtures[0]]; return [f1.ag ?? 0, f1.hg ?? 0]; }
  }
  return undefined;
}
export function needsWinner(f: Fixture): boolean {
  if (f.tie === undefined) return false;
  if (f.leg === 1) return false;
  return true;
}

export type CompEvent = { kind: 'leagueDone' | 'compDone' | 'stage'; comp: string; stage?: string };

/** Check every competition for finished stages; build next rounds. Returns notable events. */
export function progressComps(): CompEvent[] {
  const ev: CompEvent[] = [];
  for (const id in W.g.comps) {
    const c = W.g.comps[id];
    if (c.done) continue;
    const st = c.stages[c.stages.length - 1];
    if (!st || st.done) continue;
    if (st.kind === 'league' || st.kind === 'swiss' || st.kind === 'groups') {
      if (!allPlayed(c.id, st)) continue;
      st.done = true;
      if (st.kind === 'league') {
        sortRows(c.table!);
        c.done = true; c.winner = c.table![0].team; c.runnerUp = c.table![1]?.team;
        ev.push({ kind: 'leagueDone', comp: c.id });
        continue;
      }
      if (st.kind === 'swiss') {
        const order = sortRows(c.table!).map(r => r.team);
        const po: [number, number][] = [];
        for (let i = 0; i < 8; i++) { const a = order[8 + i], b = order[23 - i]; if (a !== undefined && b !== undefined) po.push([a, b]); }
        c.meta.direct8 = order.slice(0, 8);
        buildKO(c, po);
        ev.push({ kind: 'stage', comp: c.id, stage: 'Knockout play-offs' });
      } else {
        const groups = st.groups!;
        if (!c.meta?.ko || c.meta.koIdx >= c.meta.ko.length) {
          c.done = true;
          const top = sortRows(groups[0].table.slice())[0];
          c.winner = top?.team;
          ev.push({ kind: 'compDone', comp: c.id });
          continue;
        }
        const adv: { t: number; place: number; r: TableRow; g: string }[] = [];
        const thirds: { t: number; place: number; r: TableRow; g: string }[] = [];
        for (const gr of groups) {
          const s = sortRows(gr.table);
          for (let i = 0; i < (c.meta.adv ?? 2); i++) if (s[i]) adv.push({ t: s[i].team, place: i, r: s[i], g: gr.name });
          if (s[2]) thirds.push({ t: s[2].team, place: 2, r: s[2], g: gr.name });
        }
        const bt = c.meta.bestThirds ?? 0;
        if (bt) adv.push(...thirds.sort((a, b) => b.r.pts - a.r.pts || (b.r.gf - b.r.ga) - (a.r.gf - a.r.ga) || b.r.gf - a.r.gf).slice(0, bt));
        adv.sort((a, b) => a.place - b.place || b.r.pts - a.r.pts || (b.r.gf - b.r.ga) - (a.r.gf - a.r.ga));
        const n = adv.length, pairs: [number, number][] = [];
        const rest = adv.slice();
        while (rest.length >= 2) {
          const a = rest.shift()!;
          let j = rest.length - 1;
          while (j > 0 && rest[j].g === a.g) j--;
          const b = rest.splice(j, 1)[0];
          pairs.push([a.t, b.t]);
        }
        void n;
        buildKO(c, pairs);
        ev.push({ kind: 'stage', comp: c.id, stage: c.stages[c.stages.length - 1].name });
      }
      continue;
    }
    if (st.kind === 'ko') {
      if (!st.ties!.every(t => t.winner !== undefined)) continue;
      st.done = true;
      const winners = st.ties!.map(t => t.winner!);
      if (winners.length === 1 && (!c.meta?.ko || c.meta.koIdx >= c.meta.ko.length || c.kind === 'cup' && c.meta?.draw === 'random' && st.name === 'Final' || st.name === 'Final')) {
        c.done = true; c.winner = winners[0];
        const t = st.ties![0]; c.runnerUp = t.a === c.winner ? t.b : t.a;
        ev.push({ kind: 'compDone', comp: c.id });
        continue;
      }
      if (c.meta?.draw === 'random') {
        // domestic cup: add byes after the first round, then a fresh random draw
        let pool = winners.slice();
        if (c.meta.byes && c.stages.length === 1) { pool = pool.concat(c.meta.byes); c.meta.byes = undefined; }
        const idx = c.stages.length;
        const days: number[][] = c.koDays ?? [];
        const day = days[Math.min(idx, days.length - 1)][0];
        const name = roundName(pool.length, days.length, idx);
        const nst: Stage = { name, kind: 'ko', ties: [], done: false };
        c.stages.push(nst); c.stageIdx = c.stages.length - 1;
        shuffle(pool);
        for (let i = 0; i + 1 < pool.length; i += 2) {
          let [h, a] = [pool[i], pool[i + 1]];
          if (tierOf(a) > tierOf(h) && rand() < 0.6) [h, a] = [a, h];
          const final = name === 'Final';
          const f = addFixture(c.id, name, final ? day : freeDay(h, a, day), h, a, { tie: nst.ties!.length, neutral: final || name === 'Semi-finals' && c.nation === 'ENG' ? true : undefined });
          nst.ties!.push({ a: h, b: a, legs: 1, fixtures: [f.id] });
        }
        ev.push({ kind: 'stage', comp: c.id, stage: name });
        continue;
      }
      // bracket progression
      if (c.meta?.direct8 && st.name === 'Knockout play-offs') {
        const d8: number[] = c.meta.direct8;
        const pairs: [number, number][] = d8.map((t, i) => [t, winners[7 - i]] as [number, number]).filter(p => p[1] !== undefined);
        buildKO(c, pairs);
      } else {
        const pairs: [number, number][] = [];
        for (let i = 0; i + 1 < winners.length; i += 2) pairs.push([winners[i], winners[i + 1]]);
        if (c.meta?.ko && c.meta.koIdx < c.meta.ko.length) buildKO(c, pairs);
        else { c.done = true; c.winner = winners[0]; }
      }
      ev.push({ kind: 'stage', comp: c.id, stage: c.stages[c.stages.length - 1].name });
    }
  }
  return ev;
}
function allPlayed(compId: string, st: Stage): boolean {
  for (const f of compFixtures(compId)) {
    if (f.played) continue;
    if (st.kind === 'groups' && f.stage.startsWith('Grp ')) return false;
    if ((st.kind === 'league' || st.kind === 'swiss') && /^MD\d+$/.test(f.stage)) return false;
  }
  return true;
}

// ---------- promotion / relegation play-offs ----------
export function createPlayoffs(lgId: string) {
  const lg = LEAGUES.find(l => l.id === lgId);
  const c = W.g.comps[lgId];
  if (!lg || !c?.table) return;
  const order = sortRows(c.table).map(r => r.team);
  const last = Math.max(...Object.values(W.g.fixtures).filter(f => f.comp === lgId).map(f => f.day));
  if (lg.playoff) {
    const [a, b] = lg.playoff;
    const teams = order.slice(a - 1, b);
    if (teams.length === 4) {
      const pc = comp(`PO-${lgId}`, 'playoff', `${lg.name} Play-offs`, 'PO', teams, { nation: lg.nation, leagueId: lgId, prize: 0.5e6 });
      pc.meta = { type: 'promo', ko: [{ name: 'Semi-finals', legs: 2, days: [last + 4, last + 7] }, { name: 'Final', legs: 1, days: [last + 15], neutral: true }] as KOSpec[], koIdx: 0 };
      buildKO(pc, [[teams[0], teams[3]], [teams[1], teams[2]]]);
    }
  }
  // relegation play-off of the league above (needs both leagues finished)
  const upper = LEAGUES.find(l => l.nation === lg.nation && l.tier === lg.tier - 1 && l.relPlayoff);
  const lower = LEAGUES.find(l => l.nation === lg.nation && l.tier === lg.tier + 1);
  for (const [up, low] of [[upper, lg], [lg.relPlayoff ? lg : undefined, lower]] as [LeagueDef | undefined, LeagueDef | undefined][]) {
    if (!up || !low || !up.relPlayoff) continue;
    const cu = W.g.comps[up.id], cl = W.g.comps[low.id];
    if (!cu?.done || !cl?.done || W.g.comps[`RPO-${up.id}`]) continue;
    const ut = sortRows(cu.table!)[up.relPlayoff[0] - 1]?.team, lt = sortRows(cl.table!)[up.relPlayoff[1] - 1]?.team;
    if (ut === undefined || lt === undefined) continue;
    const lastAll = Math.max(W.g.day, ...Object.values(W.g.fixtures).filter(f => f.comp === up.id || f.comp === low.id).map(f => f.day));
    const rc = comp(`RPO-${up.id}`, 'playoff', `${up.name} Relegation Play-off`, 'RPO', [ut, lt], { nation: up.nation, leagueId: up.id, prize: 0 });
    rc.meta = { type: 'releg', upper: ut, lower: lt, ko: [{ name: 'Play-off', legs: 2, days: [lastAll + 4, lastAll + 8] }] as KOSpec[], koIdx: 0 };
    buildKO(rc, [[ut, lt]]);
  }
}

export function compName(id: string): string { return W.g.comps[id]?.name ?? id; }
export function isCupComp(c: Comp) { return c.kind === 'cup' || c.kind === 'cont' || c.kind === 'intl'; }
export { clamp, weekday };
