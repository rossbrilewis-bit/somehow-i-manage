// Builds a brand new world: clubs, national teams, real + generated players, staff, finances.
import { LEAGUES, LeagueDef, WEALTHY } from '../data/leagues';
import { REAL_PLAYERS } from '../data/realPlayers';
import { NATIONS, NATION_BY_CODE } from '../data/nations';
import { A, AttrKey, Club, Finances, Game, Player, Pos, Settings, Staff, StaffRole, Manager } from './types';
import { chance, gauss, pick, rfloat, rint, seedRng, getRngState, weightedPick, shuffle, rand } from './rng';
import { makePlayer, playerValue, marketWage, randomName, potentialFor, randomPosition } from './player';
import { clamp, dayOf, W, touch, squad } from './util';
import { chooseFormation } from './team';

export const SAVE_VERSION = 2;

export const leagueById = new Map<string, LeagueDef>(LEAGUES.map(l => [l.id, l]));
export const leagueDef = (id: string) => leagueById.get(id);

export function clubLevel(rep: number, wealthy?: boolean): number {
  return 40 + rep * 0.47 + (wealthy ? 3 : 0);
}

export const emptyFin = (): Finances => ({ tv: 0, gate: 0, merch: 0, spons: 0, prize: 0, transIn: 0, other: 0, wages: 0, staff: 0, facilities: 0, transOut: 0, youth: 0, scouting: 0, marketing: 0, stadium: 0 });

const SPONSORS = ['Apex Air', 'Northstar Bank', 'Vireo Telecom', 'Kestrel Motors', 'Bluewave Energy', 'Orion Bet', 'Summit Insurance', 'Halcyon Tech', 'Meridian Group', 'Pioneer Foods', 'Atlas Logistics', 'Crescent Airways', 'Lumen Mobile', 'Harbor Freight Co', 'Zenith Finance', 'Redline Tyres', 'Evergreen Homes', 'Solace Health', 'Quantum Cloud', 'Falcon Ports'];
const KITS = ['Stride', 'Velox', 'Kairo', 'Forma', 'Altis', 'Nordic Sport', 'Pace', 'Vanta'];

export function ticketFor(leagueRep: number, clubRep: number): number {
  return Math.round(8 + Math.pow(leagueRep / 100, 2.5) * 45 + Math.pow(clubRep / 100, 3) * 25);
}
export function fanBase(cap: number, rep: number): number {
  return Math.round(cap * (0.9 + Math.pow(rep / 100, 2) * 2.5));
}
export function commercialValue(rep: number): number {
  return 4000 * Math.exp(rep * 0.12);
}

function makeClub(id: number, line: string, lg: LeagueDef | null, nation: string): Club {
  let [name, rep, cap, c1, c2, short, stadium] = line.split('|');
  let nat = nation;
  const m = /^([A-Z]{3}):(.*)$/.exec(name);
  if (m) { nat = m[1]; name = m[2]; }
  const r = +rep;
  const capacity = +cap;
  const wealthy = WEALTHY.has(name);
  const lrep = lg?.rep ?? 50;
  // facilities 1-10: elite clubs 8-10, mid-sized 4-6, small clubs 1-3 (league standing nudges them too)
  const fac = (x: number) => clamp(Math.round((x - 25) / 7 + (lrep - 60) / 25 + gauss(0, 0.8)), 1, 10);
  const comm = commercialValue(r);
  const c: Club = {
    id, name, short: short || name.slice(0, 3).toUpperCase(), nation: nat, league: lg?.id ?? '', rep: r,
    col: ['#' + c1, '#' + c2], stadium: stadium || name + ' Stadium', cap: capacity, fans: fanBase(capacity, r),
    bal: 0, tBudget: 0, wBudget: 0,
    fac: { train: fac(r + (wealthy ? 7 : 0)), youth: fac(r), recruit: fac(r), medical: fac(r + (wealthy ? 7 : 0)) },
    ticket: ticketFor(lrep, r), seasonTicket: 0,
    tactic: { formation: '4-3-3', mentality: 2, passing: 1, tempo: 1, width: 1, press: 1, line: 1, counter: false, timeWaste: false },
    fam: {}, wealthy: wealthy || undefined,
    mgr: { name: randomName(nat).join(' '), rep: clamp(Math.round(r + gauss(0, 7)), 5, 99), since: -rint(30, 1500), nat },
    fin: emptyFin(), finHist: [],
    sponsor: { name: pick(SPONSORS), value: Math.round(comm * 0.35), until: 2026 + rint(1, 4) },
    kitDeal: { name: pick(KITS), value: Math.round(comm * 0.25), until: 2026 + rint(1, 4) },
    marketing: 1, fanMood: 60 + rint(0, 15), trophies: [], form: '', history: [],
    youthRating: clamp(Math.round(r / 6 + (NATION_BY_CODE[nat]?.str ?? 60) / 12 - 4 + gauss(0, 2)), 1, 20),
  };
  c.seasonTicket = Math.round(c.ticket * 15);
  return c;
}

interface RealLine { name: string; pos: Pos[]; year: number; ovr: number; pot: number; nat: string; hints: Partial<Record<AttrKey, number>> }
function parseReal(): Map<string, RealLine[]> {
  const out = new Map<string, RealLine[]>();
  let cur: RealLine[] | null = null;
  for (const raw of REAL_PLAYERS.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('#')) {
      const nm = line.slice(1).trim().replace(/^[A-Z]{3}:/, '');
      cur = out.get(nm) ?? [];
      out.set(nm, cur);
      continue;
    }
    if (!cur) continue;
    const f = line.split('|');
    if (f.length < 6) continue;
    const hints: Partial<Record<AttrKey, number>> = {};
    for (const h of (f[6] ?? '').split(/\s+/)) {
      const mm = /^([a-z]{3})(\d+)$/.exec(h);
      if (mm && mm[1] in A) hints[mm[1] as AttrKey] = clamp(+mm[2], 1, 99);
    }
    cur.push({ name: f[0].trim(), pos: f[1].split('/').map(s => s.trim() as Pos), year: +f[2], ovr: +f[3], pot: +f[4], nat: f[5].trim(), hints });
  }
  return out;
}

// Positional template for squad building
const TEMPLATE: Pos[] = ['GK', 'DR', 'DC', 'DC', 'DL', 'DM', 'MC', 'MC', 'AMR', 'AML', 'ST', // XI
  'GK', 'DR', 'DL', 'DC', 'MC', 'AMC', 'ST', 'DM', 'AMR', 'DC', 'MC', 'AML', 'ST', 'GK', 'DR'];
const GROUP: Record<Pos, string> = { GK: 'GK', DR: 'FB', DL: 'FB', WBR: 'FB', WBL: 'FB', DC: 'CB', DM: 'CM', MC: 'CM', MR: 'W', ML: 'W', AMR: 'W', AML: 'W', AMC: 'AM', ST: 'ST' };

/** Pick a nationality for a generated player at a club. */
export function pickNationality(home: string, foreignShare: number): string {
  if (!chance(foreignShare) && NATION_BY_CODE[home]) return home;
  const confed = NATION_BY_CODE[home]?.confed;
  const n = weightedPick(NATIONS, n => n.code === home ? 0 : Math.pow(n.str / 60, 5) * (n.confed === confed ? 2.5 : 1));
  return n.code;
}

export function genStaff(clubId: number, role: StaffRole, level: number, nat: string, day: number): Staff {
  const v = () => clamp(Math.round(level + gauss(0, 9)), 5, 99);
  const lo = () => clamp(Math.round(level * 0.6 + gauss(0, 10)), 5, 99);
  const s: Staff = {
    id: W.g.nextId++, name: randomName(nat).join(' '), nat, age: rint(30, 66), role, club: clubId, wage: 0, until: 2026 + rint(1, 3),
    coa: lo(), yth: lo(), jA: lo(), jP: lo(), phy: lo(), tac: lo(), mot: lo(), rep: clamp(Math.round(level + gauss(0, 6)), 1, 99),
  };
  if (role === 'COA' || role === 'ASS') { s.coa = v(); s.tac = v(); s.mot = v(); }
  if (role === 'GKC') s.coa = v();
  if (role === 'FIT') s.phy = v();
  if (role === 'PHY') s.phy = v();
  if (role === 'SCO') { s.jA = v(); s.jP = v(); }
  if (role === 'YTH') { s.yth = v(); s.coa = v(); s.jP = v(); }
  if (role === 'ANA') { s.tac = v(); s.jA = v(); }
  s.wage = staffWage(s);
  void day;
  return s;
}
export function staffWage(s: Staff): number {
  const q = Math.max(s.coa, s.yth, s.jA, s.jP, s.phy, s.tac);
  return Math.max(250, Math.round(60 * Math.exp(q * 0.07) / 50) * 50);
}
export const STAFF_ROLES: Record<StaffRole, string> = { ASS: 'Assistant Manager', COA: 'Coach', GKC: 'Goalkeeping Coach', FIT: 'Fitness Coach', SCO: 'Scout', PHY: 'Physio', YTH: 'Head of Youth Development', ANA: 'Performance Analyst' };

function staffPlan(rep: number): [StaffRole, number][] {
  const big = rep >= 80, mid = rep >= 62;
  return [['ASS', 1], ['COA', big ? 5 : mid ? 3 : 2], ['GKC', 1], ['FIT', big ? 2 : 1], ['SCO', big ? 4 : mid ? 2 : 1], ['PHY', big ? 3 : mid ? 2 : 1], ['YTH', 1], ['ANA', big ? 2 : mid ? 1 : 0]];
}

export interface NewGameOpts {
  managerName: string; nat: string; age: number; style: string;
  startRep: 0 | 1 | 2 | 3;   // Sunday League, Semi-pro, Former Pro, International Legend
  settings: Settings;
  seed?: number;
}

export function createWorld(o: NewGameOpts): Game {
  seedRng(o.seed ?? (Date.now() & 0x7fffffff));
  const day = 0;
  const repByStart = [18, 35, 52, 68][o.startRep];
  const manager: Manager = {
    name: o.managerName || 'Manager', nat: o.nat, age: o.age, rep: repByStart, style: o.style,
    history: [], trophies: [], confBoard: 60, confFans: 55, confPlayers: 60, objectives: [],
    attrs: { tac: 45 + o.startRep * 8, mot: 50 + o.startRep * 6, man: 45 + o.startRep * 7, youth: 50, neg: 45 + o.startRep * 5, media: 45 + o.startRep * 8 }, xp: 0,
  };
  const g: Game = {
    version: SAVE_VERSION, saveId: 'S' + Date.now().toString(36), created: Date.now(), rng: 0, day, season: 2026,
    settings: o.settings, manager, userClub: -1, players: {}, staff: {}, clubs: [], comps: {}, fixtures: {}, nextId: 1,
    inbox: [], news: [], offers: [], transferLog: [], youthFinds: [], scouting: { assignments: [], knowledge: {}, reports: {}, shortlist: [] },
    coef: {}, natElo: {}, champions: [], awards: [], vacancies: [], qualified: {}, training: { focus: 'Balanced', intensity: 1 }, calendar: { intl: [] }, tick: 0,
  };
  W.g = g;

  // ---- clubs ----
  for (const lg of LEAGUES) {
    for (const line of lg.clubs.split('\n')) {
      if (!line.includes('|')) continue;
      g.clubs.push(makeClub(g.clubs.length, line.trim(), lg, lg.nation));
    }
  }
  // virtual "domestic football" pools for nations with no loaded top league
  const loaded = new Set(LEAGUES.map(l => l.nation));
  for (const n of NATIONS) {
    if (loaded.has(n.code)) continue;
    const c = makeClub(g.clubs.length, `${n.name} Domestic|${n.dom}|10000|444444|BBBBBB|${n.code}|Various`, null, n.code);
    c.virtual = true;
    g.clubs.push(c);
  }
  // national teams
  for (const n of NATIONS) {
    const c = makeClub(g.clubs.length, `${n.name}|${n.str}|60000|333333|FFFFFF|${n.code}|National Stadium`, null, n.code);
    c.isNat = n.code;
    g.clubs.push(c);
    g.natElo[n.code] = Math.round(1000 + n.str * 10);
  }

  // ---- real players ----
  const real = parseReal();
  const byName = new Map(g.clubs.filter(c => !c.isNat).map(c => [c.name, c]));
  for (const [clubName, lines] of real) {
    const c = byName.get(clubName);
    if (!c) continue;
    for (const r of lines) {
      const ageY = 2026 - r.year;
      const parts = r.name.split(' ');
      const fn = parts.length > 1 ? parts[0] : '';
      const ln = parts.length > 1 ? parts.slice(1).join(' ') : parts[0];
      const nat = NATION_BY_CODE[r.nat] ? r.nat : c.nation;
      const p = makePlayer({ nat, age: ageY, ovr: r.ovr, pa: Math.max(r.pot, r.ovr), pos: r.pos[0], second: r.pos.slice(1), club: c.id, day, hints: r.hints, fn, ln, real: true });
      p.dob = dayOf(r.year, rint(1, 12), rint(1, 28));
      p.rep = clamp(Math.round((p.ovr - 45) * 1.9 + c.rep * 0.18 + gauss(0, 3)), 1, 99);
      p.joined = -rint(0, 1500);
      g.players[p.id] = p;
    }
  }
  touch();

  // ---- fill squads ----
  for (const c of g.clubs) {
    if (c.isNat) continue;
    fillSquad(c, day, true);
  }

  // ---- free agents ----
  for (let i = 0; i < 350; i++) {
    const nat = weightedPick(NATIONS, n => Math.pow(n.str / 60, 4)).code;
    const ageY = rint(19, 34);
    const p = makePlayer({ nat, age: ageY, ovr: clamp(gauss(58, 9), 35, 80), pos: randomPosition(), club: -1, day });
    p.wage = 0; p.until = 0;
    g.players[p.id] = p;
  }

  // ---- staff, finances, contracts, tactics ----
  for (const c of g.clubs) {
    if (c.isNat) continue;
    const level = clamp(c.rep * 0.85 + 5, 15, 92);
    if (!c.virtual) for (const [role, n] of staffPlan(c.rep)) for (let i = 0; i < n; i++) {
      const s = genStaff(c.id, role, level, chance(0.75) ? c.nation : pickNationality(c.nation, 1), day);
      g.staff[s.id] = s;
    }
    setupFinances(c, day);
    c.tactic.formation = chooseFormation(c.id);
    c.fam[c.tactic.formation] = rint(80, 100);
    c.fam['_style'] = rint(70, 95);
  }
  // pool of unemployed staff
  for (let i = 0; i < 120; i++) {
    const role = pick(['COA', 'COA', 'SCO', 'SCO', 'PHY', 'FIT', 'GKC', 'YTH', 'ANA', 'ASS'] as StaffRole[]);
    const s = genStaff(-1, role, rint(30, 85), weightedPick(NATIONS, n => n.str).code, day);
    s.until = 0;
    g.staff[s.id] = s;
  }
  initCoefficients(g);
  touch();
  g.rng = getRngState();
  return g;
}

/** Revenue estimate for a season (GBP). */
export function estRevenue(c: Club): number {
  const lg = leagueDef(c.league);
  if (!lg) return c.virtual ? 2e6 : 0;
  const homeGames = lg.legs === 1 ? 16 : 20;
  const att = Math.min(c.cap, c.fans * 0.6);
  return lg.tv * 1e6 + att * c.ticket * homeGames + commercialValue(c.rep);
}

export function setupFinances(c: Club, day: number) {
  const rev = estRevenue(c);
  const wageShare = c.wealthy ? 0.8 : 0.62;
  c.wBudget = Math.round(rev * wageShare / 52 / 100) * 100;
  c.bal = Math.round(rev * rfloat(0.05, 0.35) * (c.wealthy ? 3 : 1));
  c.tBudget = Math.round(Math.max(0, c.bal * 0.5 + rev * 0.1) / 1e5) * 1e5;
  // wages: market proportional, scaled to budget
  const ps = squad(c.id);
  const mw = ps.map(p => marketWage(p, day) * (p.real ? 1.15 : 1));
  const tot = mw.reduce((s, x) => s + x, 0) || 1;
  const scale = (c.wBudget * 0.88) / tot;
  ps.forEach((p, i) => {
    const w = mw[i] * scale;
    p.wage = Math.max(150, w > 10000 ? Math.round(w / 500) * 500 : Math.round(w / 50) * 50);
    const ag = Math.floor((day - p.dob) / 365.25);
    if (!p.until) p.until = 2027 + (ag < 23 ? rint(1, 4) : ag < 30 ? rint(0, 4) : rint(0, 1));
    p.value = playerValue(p, day);
  });
  assignStatuses(c.id);
}

export function assignStatuses(clubId: number) {
  const ps = squad(clubId).filter(p => !p.loan || p.loan.from !== clubId).slice().sort((a, b) => b.ovr - a.ovr);
  const day = W.g.day;
  ps.forEach((p, i) => {
    const ag = Math.floor((day - p.dob) / 365.25);
    p.status = i < 2 ? 0 : i < 6 ? 1 : i < 12 ? 2 : i < 18 ? 3 : ag <= 20 && p.pa - p.ovr >= 10 ? 5 : ag <= 20 ? 6 : 4;
  });
}

/** Top a club's squad up to its target size with generated players. */
export function fillSquad(c: Club, day: number, initial = false) {
  const lg = leagueDef(c.league);
  const L = c.virtual ? clubLevel(c.rep) - 2 : clubLevel(c.rep, c.wealthy);
  const size = c.virtual ? 24 : (lg && lg.rep >= 80 && lg.tier === 1) ? 26 : lg && lg.tier >= 3 ? 23 : 24;
  const cur = squad(c.id);
  if (cur.length >= size) return;
  const need = TEMPLATE.slice(0, size);
  const have = new Map<string, number>();
  for (const p of cur) have.set(GROUP[p.best], (have.get(GROUP[p.best]) ?? 0) + 1);
  const slots: { pos: Pos; rank: number }[] = [];
  need.forEach((pos, rank) => {
    const grp = GROUP[pos];
    const h = have.get(grp) ?? 0;
    if (h > 0) have.set(grp, h - 1); else slots.push({ pos, rank });
  });
  let toAdd = size - cur.length;
  // real-heavy squads: fill remaining slots with youngsters
  const realCount = cur.filter(p => p.real).length;
  const foreign = c.virtual ? 0.02 : lg?.foreign ?? 0.3;
  for (const s of slots) {
    if (toAdd <= 0) break;
    toAdd--;
    let ovr: number, ageY: number, pa: number | undefined;
    const young = s.rank >= 20 || (realCount >= 16 && s.rank >= 14) || (!initial && chance(0.4));
    if (young) { ageY = rint(17, 20); ovr = 30 + (L - 30) * 0.62 + (ageY - 17) * 2.5 + gauss(0, 4); pa = undefined; }
    else if (s.rank < 11) { ageY = rint(22, 31); ovr = L + gauss(0, 2.5) - (realCount >= 8 ? 3 : 0); }
    else if (s.rank < 18) { ageY = rint(20, 33); ovr = L - 4 + gauss(0, 3); }
    else { ageY = rint(19, 34); ovr = L - 8 + gauss(0, 3); }
    const nat = pickNationality(c.nation, foreign * (young ? 0.5 : 1));
    const p = makePlayer({ nat, age: ageY, ovr, pa, pos: s.pos, club: c.id, day });
    if (young) p.pa = Math.max(p.pa, potentialFor(ageY, p.ovr));
    p.pa = Math.min(p.pa, 95);
    p.joined = initial ? -rint(0, 1200) : day;
    p.rep = clamp(Math.round((p.ovr - 45) * 1.9 + c.rep * 0.12 + gauss(0, 4)), 1, 99);
    W.g.players[p.id] = p;
  }
  // still short (all positions covered) → add generic depth
  while (toAdd-- > 0) {
    const p = makePlayer({ nat: pickNationality(c.nation, foreign), age: rint(18, 30), ovr: L - 8 + gauss(0, 3), pos: randomPosition(), club: c.id, day });
    p.joined = initial ? -rint(0, 1200) : day;
    W.g.players[p.id] = p;
  }
  touch();
}

const COEF_INIT: Record<string, number> = { ENG: 100, ITA: 92, ESP: 90, GER: 85, FRA: 76, NED: 64, POR: 62, BEL: 56, TUR: 50, CZE: 48, GRE: 46, POL: 45, DEN: 44, NOR: 43, SUI: 42, AUT: 41, SCO: 40, CRO: 38, SRB: 35, SWE: 33, UKR: 32, ROU: 30, HUN: 29, IRL: 25, RUS: 20 };
function initCoefficients(g: Game) {
  for (const [k, v] of Object.entries(COEF_INIT)) g.coef[k] = v;
  for (const lg of LEAGUES) if (g.coef[lg.nation] === undefined) g.coef[lg.nation] = lg.rep;
}

export function realPlayerCount(): number {
  let n = 0; for (const k in W.g.players) if (W.g.players[k].real) n++; return n;
}

export { rand };
