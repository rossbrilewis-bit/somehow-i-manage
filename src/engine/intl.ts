// International football: friendlies, Nations League, qualifiers, World Cup and continental championships.
import { Comp, Group, Stage } from './types';
import { NATIONS, NATION_BY_CODE, Confed } from '../data/nations';
import { seasonPlan, isWorldCupYear, isContinentalYear } from './calendar';
import { addFixture, blankRow, KOSpec, sortRows } from './comps';
import { shuffle, pick, rand } from './rng';
import { W } from './util';

export const natClub = (code: string) => W.g.clubs.find(c => c.isNat === code)!;
let natIdCache: Map<string, number> | null = null;
export function natClubId(code: string): number {
  if (!natIdCache || natIdCache.size === 0) { natIdCache = new Map(); for (const c of W.g.clubs) if (c.isNat) natIdCache.set(c.isNat, c.id); }
  return natIdCache.get(code) ?? -1;
}
export function resetNatCache() { natIdCache = null; }

export const eloRank = (): string[] => Object.keys(W.g.natElo).sort((a, b) => W.g.natElo[b] - W.g.natElo[a]);
const confedTeams = (cf: Confed) => eloRank().filter(c => NATION_BY_CODE[c]?.confed === cf);

export const TOURNEYS: { id: string; name: string; confed: Confed | 'ALL'; size: number }[] = [
  { id: 'WC', name: 'World Cup', confed: 'ALL', size: 48 },
  { id: 'EURO', name: 'European Championship', confed: 'UEFA', size: 24 },
  { id: 'COPA', name: 'Copa América', confed: 'CONMEBOL', size: 12 },
  { id: 'AFCON', name: 'Africa Cup of Nations', confed: 'CAF', size: 16 },
  { id: 'ASIAN', name: 'AFC Asian Cup', confed: 'AFC', size: 8 },
  { id: 'GOLD', name: 'Gold Cup', confed: 'CONCACAF', size: 8 },
];
const WC_SLOTS: Record<string, number> = { UEFA: 16, CONMEBOL: 7, CONCACAF: 6, AFC: 9, CAF: 9, OFC: 1 };
const HOSTS: Record<string, string[]> = { 'WC2030': ['ESP', 'POR', 'MAR'], 'WC2034': ['KSA'], 'EURO2028': ['ENG', 'IRL', 'SCO', 'WAL'], 'EURO2032': ['ITA', 'TUR'], 'GOLD2028': ['USA'], 'ASIAN2028': ['KSA'] };
export function hostsOf(id: string, year: number, pool: string[]): string[] {
  const key = id + year;
  if (HOSTS[key]) return HOSTS[key];
  const h = W.g.comps['_hosts']?.meta?.[key];
  if (h) return h;
  const strong = pool.slice(0, Math.min(12, pool.length));
  const pickH = [pick(strong)];
  if (!W.g.comps['_hosts']) W.g.comps['_hosts'] = { id: '_hosts', kind: 'friendly', name: '', short: '', season: 0, teams: [], stages: [], stageIdx: 0, done: true, prize: 0, meta: {} };
  W.g.comps['_hosts'].meta[key] = pickH;
  return pickH;
}

function natComp(id: string, kind: Comp['kind'], name: string, short: string, teams: number[], extra: Partial<Comp> = {}): Comp {
  const c: Comp = { id, kind, name, short, season: W.g.season, teams, stages: [], stageIdx: 0, done: false, prize: 0, ...extra };
  W.g.comps[id] = c;
  return c;
}

/** Build the season's international programme. */
export function createIntlSeason() {
  const s = W.g.season, Y = s + 1, plan = seasonPlan(s);
  const windowDays: number[] = plan.intl.flatMap(w => w);
  const qualDays = windowDays.slice(0, 6); // Sep, Oct, Nov
  const used = new Set<string>();
  let target: { t: typeof TOURNEYS[number]; year: number }[] = [];
  if (isWorldCupYear(Y)) target = [{ t: TOURNEYS[0], year: Y }];
  else if (isContinentalYear(Y)) target = TOURNEYS.slice(1).map(t => ({ t, year: Y }));
  for (const { t, year } of target) {
    const confeds: Confed[] = t.confed === 'ALL' ? ['UEFA', 'CONMEBOL', 'CONCACAF', 'AFC', 'CAF', 'OFC'] : [t.confed];
    const id = `${t.id}${year}`;
    const allPool = t.confed === 'ALL' ? eloRank() : confedTeams(t.confed);
    const hosts = hostsOf(t.id, year, allPool).filter(h => NATION_BY_CODE[h]);
    W.g.comps['_hosts'] = W.g.comps['_hosts'] ?? { id: '_hosts', kind: 'friendly', name: '', short: '', season: 0, teams: [], stages: [], stageIdx: 0, done: true, prize: 0, meta: {} };
    W.g.comps['_hosts'].meta['q_' + id] = { hosts, quals: {} as Record<string, string[]>, size: t.size, name: t.name, year };
    for (const cf of confeds) {
      let slots = t.confed === 'ALL' ? WC_SLOTS[cf] : t.size;
      const teams = confedTeams(cf);
      const myHosts = hosts.filter(h => NATION_BY_CODE[h]?.confed === cf);
      slots -= myHosts.length;
      if (t.id === 'COPA') slots = t.size - 2; // 2 invitees
      const pool = teams.filter(x => !myHosts.includes(x));
      const meta = W.g.comps['_hosts'].meta['q_' + id];
      if (slots >= pool.length - 1 || pool.length < 6) { meta.quals[cf] = myHosts.concat(pool.slice(0, Math.max(0, slots))); continue; }
      meta.quals[cf] = myHosts; // rest decided by qualifiers
      const qid = `Q-${id}-${cf}`;
      const ng = Math.max(1, Math.floor(pool.length / 4));
      const groups: Group[] = [];
      for (let i = 0; i < ng; i++) groups.push({ name: String.fromCharCode(65 + i), teams: [], table: [] });
      pool.forEach((code, i) => {
        const pot = Math.floor(i / ng);
        const gi = pot % 2 === 0 ? i % ng : ng - 1 - (i % ng);
        groups[gi].teams.push(natClubId(code));
      });
      for (const gr of groups) gr.table = gr.teams.map(blankRow);
      const qc = natComp(qid, 'intl', `${t.name} Qualifying (${cf})`, 'Q', pool.map(natClubId), { confed: cf });
      qc.meta = { target: id, slots, cf };
      qc.stages.push({ name: 'Qualifying groups', kind: 'groups', groups, done: false });
      for (const gr of groups) {
        const rounds = doubleRR(gr.teams);
        rounds.forEach((pairs, r) => { for (const [h, a] of pairs) addFixture(qid, `Grp ${gr.name} MD${r + 1}`, qualDays[Math.min(r, qualDays.length - 1)], h, a); });
      }
      used.add(cf);
    }
  }
  // Nations Leagues in "free" seasons
  if (!target.length) {
    for (const cf of ['UEFA', 'CONCACAF'] as Confed[]) {
      const teams = confedTeams(cf);
      const tiers = cf === 'UEFA' ? [teams.slice(0, 16), teams.slice(16, 32), teams.slice(32)] : [teams.slice(0, 8)];
      tiers.forEach((tt, li) => {
        if (tt.length < 4) return;
        const id = `NL-${cf}-${'ABC'[li]}-${s}`;
        const ng = Math.floor(tt.length / 4);
        const groups: Group[] = [];
        for (let i = 0; i < ng; i++) groups.push({ name: String.fromCharCode(65 + i), teams: [], table: [] });
        shuffle(tt.slice()).sort((a, b) => W.g.natElo[b] - W.g.natElo[a]).forEach((code, i) => groups[i % ng].teams.push(natClubId(code)));
        tt.slice(ng * 4).forEach(() => undefined);
        for (const gr of groups) gr.table = gr.teams.map(blankRow);
        const c = natComp(id, 'intl', `${cf === 'UEFA' ? 'UEFA' : 'CONCACAF'} Nations League ${'ABC'[li]}`, 'NL', groups.flatMap(g => g.teams), { confed: cf, prize: 0 });
        c.stages.push({ name: 'League phase', kind: 'groups', groups, done: false });
        for (const gr of groups) doubleRR(gr.teams).forEach((pairs, r) => { for (const [h, a] of pairs) addFixture(id, `Grp ${gr.name} MD${r + 1}`, qualDays[Math.min(r, qualDays.length - 1)], h, a); });
        if (li === 0 && ng >= 2) c.meta = { adv: 1, ko: (ng >= 4 ? [{ name: 'Semi-finals', legs: 1, days: [plan.junWindow[0]], neutral: true }] : []).concat([{ name: 'Final', legs: 1, days: [plan.junWindow[1]], neutral: true }]) as KOSpec[], koIdx: 0 };
        else c.meta = { adv: 0, ko: [], koIdx: 0 };
        used.add(cf);
      });
    }
  }
  // Friendlies for everyone not busy on each window day
  const fid = `FR-${s}`;
  const fc = natComp(fid, 'friendly', 'International Friendlies', 'FR', NATIONS.map(n => natClubId(n.code)));
  fc.stages.push({ name: 'Friendlies', kind: 'league', done: true });
  fc.meta = { noTable: true };
  const friendlyDays = windowDays.slice();
  if (!target.length) friendlyDays.push(...plan.junWindow);
  else if (!isWorldCupYear(Y)) { /* continental year: June is the tournament */ }
  for (const d of friendlyDays) {
    const free = eloRank().map(natClubId).filter(t => !Object.values(W.g.fixtures).some(f => f.day === d && (f.h === t || f.a === t)));
    // pair similar strength with some randomness
    const pool = free.slice();
    while (pool.length >= 2) {
      const a = pool.shift()!;
      const j = Math.min(pool.length - 1, Math.floor(rand() * Math.min(6, pool.length)));
      const b = pool.splice(j, 1)[0];
      const [h, aw] = rand() < 0.5 ? [a, b] : [b, a];
      addFixture(fid, 'Friendly', d, h, aw);
    }
  }
  W.g.calendar.intl = plan.intl.map(w => [w[0] - 3, w[1]]);
}

function doubleRR(teams: number[]): [number, number][][] {
  const t = teams.slice();
  if (t.length % 2) t.push(-1);
  const n = t.length, rounds: [number, number][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const pairs: [number, number][] = [];
    for (let i = 0; i < n / 2; i++) { const a = t[i], b = t[n - 1 - i]; if (a >= 0 && b >= 0) pairs.push(r % 2 ? [a, b] : [b, a]); }
    rounds.push(pairs);
    t.splice(1, 0, t.pop()!);
  }
  return rounds.concat(rounds.map(r => r.map(([h, a]) => [a, h] as [number, number])));
}

/** After qualifiers finish, decide the field and create the tournament (called on season end). */
export function finalizeQualification() {
  const hostsComp = W.g.comps['_hosts'];
  if (!hostsComp) return;
  for (const key of Object.keys(hostsComp.meta)) {
    if (!key.startsWith('q_')) continue;
    const info = hostsComp.meta[key];
    const id = key.slice(2);
    if (W.g.comps[id] || info.created) continue;
    const field: string[] = [];
    for (const cf of Object.keys(info.quals)) {
      const q = W.g.comps[`Q-${id}-${cf}`];
      const list: string[] = info.quals[cf].slice();
      if (q) {
        const st = q.stages[0];
        const winners: any[] = [], seconds: any[] = [], thirds: any[] = [];
        for (const gr of st.groups!) { const s = sortRows(gr.table); if (s[0]) winners.push(s[0]); if (s[1]) seconds.push(s[1]); if (s[2]) thirds.push(s[2]); }
        const rank = (a: any, b: any) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf;
        const order = winners.sort(rank).concat(seconds.sort(rank), thirds.sort(rank));
        for (const r of order) { if (list.length >= info.quals[cf].length + q.meta.slots) break; const code = W.g.clubs[r.team].isNat!; if (!list.includes(code)) list.push(code); }
      }
      field.push(...list);
    }
    if (id.startsWith('COPA')) field.push(...confedTeams('AFC').slice(0, 2));
    info.created = true;
    createTournament(id, info.name, field.slice(0, info.size), info.hosts);
  }
}

export function createTournament(id: string, name: string, codes: string[], hosts: string[]) {
  const s = W.g.season, plan = seasonPlan(s);
  let start = plan.tournamentStart;
  const teams = codes.map(natClubId).filter(x => x >= 0);
  const n = teams.length;
  const ng = n >= 48 ? 12 : n >= 32 ? 8 : n >= 24 ? 6 : n >= 16 ? 4 : n >= 12 ? 3 : 2;
  const sorted = teams.slice().sort((a, b) => W.g.natElo[W.g.clubs[b].isNat!] - W.g.natElo[W.g.clubs[a].isNat!]);
  // hosts are top seeds
  const hostIds = hosts.map(natClubId).filter(h => teams.includes(h));
  const seeded = hostIds.concat(sorted.filter(t => !hostIds.includes(t)));
  const groups: Group[] = [];
  for (let i = 0; i < ng; i++) groups.push({ name: String.fromCharCode(65 + i), teams: [], table: [] });
  for (let pot = 0; pot * ng < seeded.length; pot++) {
    const pt = pot === 0 ? seeded.slice(0, ng) : shuffle(seeded.slice(pot * ng, pot * ng + ng));
    pt.forEach((t, i) => groups[i].teams.push(t));
  }
  for (const gr of groups) gr.table = gr.teams.map(blankRow);
  const c = natComp(id, 'intl', `${name} ${id.replace(/\D/g, '')}`, id.replace(/\d/g, ''), teams, { prize: 0 });
  c.meta = { hosts: hostIds };
  c.stages.push({ name: 'Group stage', kind: 'groups', groups, done: false });
  for (const gr of groups) {
    const t = gr.teams;
    const md: [number, number][][] = t.length === 4 ? [[[t[0], t[1]], [t[2], t[3]]], [[t[0], t[2]], [t[3], t[1]]], [[t[3], t[0]], [t[1], t[2]]]] : [[[t[0], t[1]]], [[t[1], t[2]]], [[t[2], t[0]]]];
    md.forEach((pairs, r) => { for (const [h, a] of pairs) if (h !== undefined && a !== undefined) addFixture(id, `Grp ${gr.name} MD${r + 1}`, start + r * 4 + (gr.name.charCodeAt(0) % 2), h, a, { neutral: !hostIds.includes(h) }); });
  }
  const advCount = n >= 48 ? 32 : n >= 24 ? 16 : n >= 12 ? 8 : n >= 8 ? 4 : 2;
  const adv = Math.min(2, Math.floor(advCount / ng));
  const bestThirds = advCount - adv * ng;
  let d = start + 13;
  const names = advCount === 32 ? ['Round of 32', 'Round of 16', 'Quarter-finals', 'Semi-finals', 'Final'] : advCount === 16 ? ['Round of 16', 'Quarter-finals', 'Semi-finals', 'Final'] : advCount === 8 ? ['Quarter-finals', 'Semi-finals', 'Final'] : ['Semi-finals', 'Final'];
  const ko: KOSpec[] = names.map(nm => { const k: KOSpec = { name: nm, legs: 1, days: [d], neutral: true }; d += nm === 'Semi-finals' ? 5 : 4; return k; });
  c.meta.adv = adv; c.meta.bestThirds = bestThirds; c.meta.ko = ko; c.meta.koIdx = 0;
  W.g.calendar.tournament = id;
}

/** Elo update after a national-team match. */
export function updateElo(hCode: string, aCode: string, hg: number, ag: number, neutral: boolean, weight = 40) {
  const e = W.g.natElo;
  const rh = e[hCode] + (neutral ? 0 : 100), ra = e[aCode];
  const exp = 1 / (1 + Math.pow(10, (ra - rh) / 400));
  const res = hg > ag ? 1 : hg < ag ? 0 : 0.5;
  const gd = Math.abs(hg - ag);
  const k = weight * (gd <= 1 ? 1 : gd === 2 ? 1.5 : (11 + gd) / 8);
  const delta = Math.round(k * (res - exp));
  e[hCode] += delta; e[aCode] -= delta;
}

export function isIntlComp(id: string) { const c = W.g.comps[id]; return !!c && (c.kind === 'intl' || c.kind === 'friendly') && (c.id.startsWith('FR-') || c.id.startsWith('NL-') || c.id.startsWith('Q-') || /^(WC|EURO|COPA|AFCON|ASIAN|GOLD)\d/.test(c.id)); }
export function stagesOf(c: Comp): Stage[] { return c.stages; }
