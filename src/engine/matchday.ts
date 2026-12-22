// Prepares teams for a fixture, runs matches, and applies the consequences everywhere.
import { Club, Fixture, Player, Tactic } from './types';
import { Match, MatchOpts, TeamIn } from './match';
import { applyResult, firstLegFor, needsWinner, fixturesOn, progressComps, CompEvent } from './comps';
import { bestXI, available, nationSquad, natFormation, clubStrength, condFactor } from './team';
import { updateElo } from './intl';
import { leagueDef } from './world';
import { clamp, squad, W, touch, shortName, clubName, isUserClub } from './util';
import { gauss, rint, chance } from './rng';
import { FORMATIONS, ratingAt } from './positions';

export const STYLES: Record<string, Partial<Tactic>> = {
  Balanced: { mentality: 2, passing: 1, tempo: 1, width: 1, press: 1, line: 1, counter: false },
  Possession: { mentality: 2, passing: 0, tempo: 0, width: 1, press: 1, line: 2, counter: false },
  Gegenpress: { mentality: 3, passing: 1, tempo: 2, width: 1, press: 2, line: 2, counter: false },
  'Counter-attack': { mentality: 1, passing: 2, tempo: 2, width: 1, press: 0, line: 0, counter: true },
  Direct: { mentality: 3, passing: 2, tempo: 2, width: 2, press: 1, line: 1, counter: false },
  'Wing Play': { mentality: 3, passing: 1, tempo: 1, width: 2, press: 1, line: 1, counter: false },
  'Park the Bus': { mentality: 0, passing: 2, tempo: 0, width: 0, press: 0, line: 0, counter: true },
};
export const STYLE_NAMES = Object.keys(STYLES);

export function importance(f: Fixture): number {
  const c = W.g.comps[f.comp];
  if (!c) return 0.3;
  if (f.stage === 'Final') return 1;
  if (f.stage.startsWith('Semi')) return 0.85;
  if (f.stage.startsWith('Quarter')) return 0.7;
  if (c.kind === 'playoff') return 0.85;
  if (c.kind === 'friendly') return 0.1;
  if (c.kind === 'cont' && f.tie !== undefined) return 0.75;
  if (c.kind === 'cont') return 0.5;
  if (c.kind === 'intl') return c.id.startsWith('Q-') || c.id.startsWith('NL') ? 0.5 : 0.8;
  if (c.kind === 'cup') return 0.4;
  // league: run-in matters more
  const md = +(f.stage.replace(/\D/g, '') || 0);
  const total = c.teams.length * 2 - 2;
  return md > total - 6 ? 0.55 : 0.3;
}

function aiTactic(club: Club, myStr: number, oppStr: number, home: boolean): Tactic {
  const base = { ...club.tactic };
  const d = myStr - oppStr + (home ? 2 : -1);
  base.mentality = d > 9 ? 3 : d > 3 ? (home ? 3 : 2) : d < -10 ? 0 : d < -4 ? 1 : 2;
  if (d < -6 && chance(0.5)) { base.counter = true; base.press = 0; base.line = 0; }
  base.timeWaste = false;
  return base;
}

const TAC_KEYS = ['mentality', 'passing', 'tempo', 'width', 'press', 'line'] as const;
/** How used the squad is to a set of instructions (0-100). */
export function instructionFamiliarity(c: Club, t: Tactic): number {
  const u = c.usual ?? TAC_KEYS.map(k => c.tactic[k]);
  let d = 0;
  TAC_KEYS.forEach((k, i) => { d += Math.abs(t[k] - u[i]) * (k === 'mentality' ? 0.5 : 1); });
  if (t.counter !== c.tactic.counter) d += 0.3;
  return clamp(Math.round(100 - 17 * d), 30, 100);
}
export function tacticalFamiliarity(c: Club, t: Tactic): number {
  return Math.round(0.6 * (c.fam[t.formation] ?? 35) + 0.4 * instructionFamiliarity(c, t));
}
function learnUsual(c: Club, t: Tactic) {
  const u = c.usual ?? TAC_KEYS.map(k => t[k]);
  c.usual = TAC_KEYS.map((k, i) => Math.round((u[i] * 0.85 + t[k] * 0.15) * 100) / 100);
}

export function natCode(clubId: number) { return W.g.clubs[clubId]?.isNat; }

/** Build a team sheet for a fixture side. */
export function teamSheet(clubId: number, oppId: number, home: boolean, forceAI = false): TeamIn {
  const c = W.g.clubs[clubId];
  const isUser = !forceAI && (clubId === W.g.userClub || (c.isNat && W.g.manager.natJob === clubId));
  if (c.isNat) {
    const sq = nationSquad(c.isNat);
    const formation = natFormation(c.isNat, sq);
    let sel = bestXI(sq, formation, true, 12);
    if (isUser && c.lineup && c.lineup.length === 11 && c.lineup.every(id => sq.some(p => p.id === id && available(p)))) sel = { xi: c.lineup, bench: sq.filter(p => !c.lineup!.includes(p.id) && available(p)).slice(0, 12).map(p => p.id) };
    const tac = isUser ? c.tactic : aiTactic(c, W.g.natElo[c.isNat] / 22, W.g.natElo[W.g.clubs[oppId].isNat ?? 'ENG'] / 22, home);
    tac.formation = isUser ? c.tactic.formation : formation;
    if (isUser && tac.formation !== formation) sel = bestXI(sq, tac.formation, true, 12);
    return { club: clubId, xi: sel.xi, bench: sel.bench, tactic: { ...tac }, fam: 75, chem: 60, ai: !isUser, name: c.name, short: c.short, col: c.col };
  }
  const players = squad(clubId);
  let xi: number[], bench: number[];
  const formation = c.tactic.formation;
  if (isUser && c.lineup && c.lineup.length === FORMATIONS[formation].length && c.lineup.every(id => { const p = W.g.players[id]; return p && p.club === clubId && available(p); })) {
    xi = c.lineup.slice();
    bench = (c.subs ?? []).filter(id => { const p = W.g.players[id]; return p && p.club === clubId && available(p) && !xi.includes(id); });
    if (bench.length < 5) bench = bestXI(players.filter(p => !xi.includes(p.id)), formation, true, 9).xi.filter(id => id >= 0).slice(0, 9);
  } else {
    const locked = isUser && c.lineup ? c.lineup.map(id => { const p = W.g.players[id]; return p && p.club === clubId && available(p) ? id : undefined; }) : undefined;
    const sel = bestXI(players, formation, true, 9, locked);
    xi = sel.xi; bench = sel.bench;
  }
  xi = xi.filter(id => id >= 0);
  let tactic: Tactic = { ...c.tactic };
  if (!isUser) tactic = aiTactic(c, clubStrength(clubId), clubStrength(oppId), home);
  const fam = isUser ? tacticalFamiliarity(c, tactic) : (c.fam[formation] ?? 50);
  return { club: clubId, xi, bench, tactic, fam, chem: chemistry(clubId, xi), ai: !isUser, pens: c.pens, fk: c.fk, corners: c.corners, name: c.name, short: c.short, col: c.col };
}

/** Team chemistry 0-100: how settled the XI is, shared languages, morale and time together. */
export function chemistry(clubId: number, xi: number[]): number {
  const ps = xi.map(id => W.g.players[id]).filter(Boolean) as Player[];
  if (!ps.length) return 50;
  const day = W.g.day;
  let settled = 0, morale = 0;
  const nats: Record<string, number> = {};
  for (const p of ps) { settled += Math.min(1, (day - p.joined) / 450); morale += p.morale; nats[p.nat] = (nats[p.nat] ?? 0) + 1; }
  const biggest = Math.max(...Object.values(nats)) / ps.length;
  const c = W.g.clubs[clubId];
  const tog = c.together ? Object.values(c.together).length : 0;
  return clamp(Math.round(30 + 40 * settled / ps.length + 15 * biggest + 15 * (morale / ps.length - 50) / 50 + Math.min(5, tog / 20)), 5, 100);
}

export function matchOpts(f: Fixture, verbose = false): MatchOpts {
  const c = W.g.comps[f.comp];
  const lg = c?.kind === 'league';
  return {
    needWinner: needsWinner(f), firstLeg: firstLegFor(f), neutral: !!f.neutral, importance: importance(f), verbose,
    maxSubs: lg || c?.kind !== 'friendly' ? 5 : 6,
  };
}

export function createMatch(f: Fixture, verbose = false, userSide: -1 | 0 | 1 = -1, autoSubs = false): Match {
  const h = teamSheet(f.h, f.a, !f.neutral), a = teamSheet(f.a, f.h, false);
  const o = matchOpts(f, verbose);
  o.userSide = userSide; o.autoSubsUser = autoSubs;
  return new Match(f, h, a, o);
}

export function isUserFixture(f: Fixture): boolean {
  const u = W.g.userClub, n = W.g.manager.natJob;
  return f.h === u || f.a === u || (n !== undefined && (f.h === n || f.a === n));
}

/** Play every non-user fixture of the day. */
export function playAIMatches(day: number): Fixture[] {
  const out: Fixture[] = [];
  for (const f of fixturesOn(day)) {
    if (f.played || isUserFixture(f)) continue;
    if (W.g.clubs[f.h].virtual || W.g.clubs[f.a].virtual) { f.played = true; f.hg = 0; f.ag = 0; continue; }
    const m = createMatch(f, false);
    m.runToEnd();
    finishMatch(m);
    out.push(f);
  }
  return out;
}

export interface MatchSummary { motm?: number; ratings: [number, number, number][] }

/** Apply a finished match to the world. */
export function finishMatch(m: Match): void {
  const f = m.fx, g = W.g;
  m.finalRatings();
  f.hg = m.score[0]; f.ag = m.score[1]; f.played = true;
  if (m.et) f.et = true;
  if (m.pens) f.pens = m.pens;
  f.scorers = m.scorers;
  const comp = g.comps[f.comp];
  const isNat = !!g.clubs[f.h].isNat;
  const motm = m.motm();
  const userInvolved = isUserFixture(f);
  if (userInvolved) {
    (f as any).sum = {
      st: m.T.map(t => t.st), motm: motm?.id,
      r: m.T.map(t => t.all.filter(x => x.mins > 0 || x.started).map(x => [x.id, x.rating, x.gls, x.ast, x.mins])),
      ev: m.events.filter(e => e.kind === 'goal' || e.kind === 'red' || e.kind === 'pen' || (e.kind === 'inj' && e.big) || e.kind === 'sub').slice(0, 40),
    };
  }
  // players
  for (const ts of m.T) {
    for (const mp of ts.all) {
      const p = mp.p;
      const played = mp.mins > 0 || mp.started;
      if (!played) continue;
      p.cond = Math.round(mp.cond);
      p.sharp = clamp(p.sharp + (mp.mins / 90) * 14, 0, 100);
      p.jaded = clamp(p.jaded + (mp.mins / 90) * (8 - p.a[26] / 20), 0, 100);
      p.lastMatchDay = g.day;
      p.form = (p.form.concat([Math.round(mp.rating * 10)])).slice(-6);
      if (isNat) {
        p.caps++; p.igls += mp.gls;
        if (comp && comp.kind === 'intl' && /^(WC|EURO|COPA|AFCON|ASIAN|GOLD)/.test(comp.id)) p.rep = clamp(p.rep + (mp.rating - 6.6) * 0.8, 1, 99);
      } else {
        const st = p.st;
        if (mp.started) st.apps++; else st.sub++;
        st.gls += mp.gls; st.ast += mp.ast; st.rat += Math.round(mp.rating * 10); st.mins += mp.mins;
        if (motm && motm.id === p.id) st.mom++;
        st.yc += mp.yc ? 1 : 0; if (mp.rc) st.rc++;
        const conceded = ts === m.T[0] ? m.score[1] : m.score[0];
        if (conceded === 0 && mp.mins >= 60 && (p.best === 'GK' || ['DC', 'DR', 'DL', 'WBR', 'WBL'].includes(mp.pos))) st.cs++;
        if (p.loan) p.loan.apps++;
        if (comp?.kind === 'league' && mp.yc && !mp.rc) { p.yc++; if (p.yc >= 5) { p.yc -= 5; p.ban = Math.max(p.ban, 1); } }
      }
      if (mp.rc) p.ban = Math.max(p.ban, mp.yc >= 2 ? 1 : rint(2, 3));
      if (mp.injured && mp.injured.days > 0 && (!p.inj || p.inj.days < mp.injured.days)) {
        if (!(mp.injured.days <= 6 && mp.on)) p.inj = { ...mp.injured };
        if (isUserClub(p.club) && p.inj) inboxInjury(p);
      }
      // morale from result & personal performance
      const gd = ts === m.T[0] ? m.score[0] - m.score[1] : m.score[1] - m.score[0];
      p.morale = clamp(p.morale + (gd > 0 ? 2.5 : gd < 0 ? -2 : 0) + (mp.rating - 6.6) * 1.5, 5, 100);
    }
    // bans served for those not involved
    if (!isNat) for (const p of squad(ts.t.club)) if (p.ban > 0 && !ts.all.some(x => x.id === p.id)) p.ban--;
  }
  if (!isNat) {
    for (const s of [0, 1] as const) {
      const cid = s === 0 ? f.h : f.a, c = g.clubs[cid];
      const gd = s === 0 ? f.hg - f.ag : f.ag - f.hg;
      const res = f.pens && gd === 0 ? (((s === 0) === (f.pens[0] > f.pens[1])) ? 'W' : 'L') : gd > 0 ? 'W' : gd < 0 ? 'L' : 'D';
      c.form = (c.form + res).slice(-6);
      c.fanMood = clamp(c.fanMood + (res === 'W' ? 1.5 : res === 'L' ? -1.8 : -0.2), 0, 100);
      // tactical familiarity grows through matches
      const tac = m.T[s].t.tactic;
      c.fam[tac.formation] = clamp((c.fam[tac.formation] ?? 40) + 2.5, 0, 100);
      if (cid === g.userClub) learnUsual(c, tac);
      if (comp?.kind === 'cont' && comp.prize) {
        const pr = comp.prize * (res === 'W' ? 0.11 : res === 'D' ? 0.037 : 0);
        c.bal += pr; c.fin.prize += pr;
      }
    }
    // gate receipts
    if (!f.neutral) gateIncome(f);
  } else {
    updateElo(g.clubs[f.h].isNat!, g.clubs[f.a].isNat!, f.hg, f.ag, !!f.neutral, comp?.kind === 'friendly' ? 20 : comp?.id.startsWith('WC') ? 60 : 40);
  }
  applyResult(f);
}

function inboxInjury(p: Player) {
  const g = W.g;
  if (!p.inj) return;
  g.inbox.unshift({ id: g.nextId++, day: g.day, from: 'Medical Team', subject: `${shortName(p)} injured`, body: `${p.fn} ${p.ln} has suffered a ${p.inj.name.toLowerCase()} and is expected to be out for around ${weeksTxt(p.inj.days)}.`, kind: 'player', ref: p.id });
}
export const weeksTxt = (d: number) => d < 10 ? `${d} days` : d < 60 ? `${Math.round(d / 7)} weeks` : `${Math.round(d / 30)} months`;

export function attendanceFor(f: Fixture): number {
  const c = W.g.clubs[f.h], opp = W.g.clubs[f.a];
  const comp = W.g.comps[f.comp];
  const lg = leagueDef(c.league);
  const ref = 8 + Math.pow((lg?.rep ?? 50) / 100, 2.5) * 45 + Math.pow(c.rep / 100, 3) * 25;
  const priceF = Math.pow(ref / Math.max(1, c.ticket), 0.9);
  const big = 0.85 + 0.3 * (opp.rep / 100) + (comp?.kind === 'cont' ? 0.25 : 0) + (comp?.kind === 'cup' ? -0.1 : 0) + importance(f) * 0.2;
  const mood = 0.5 + 0.4 * (c.fanMood / 100);
  const demand = c.fans * 0.62 * priceF * big * mood * (1 + (c.marketing ?? 0) * 0.03);
  return Math.round(Math.min(c.cap, demand * (0.95 + gauss(0, 0.04))));
}

function gateIncome(f: Fixture) {
  const c = W.g.clubs[f.h];
  if (c.virtual || c.isNat) return;
  const att = attendanceFor(f);
  f.att = att;
  const comp = W.g.comps[f.comp];
  const share = comp?.kind === 'cup' ? 0.55 : 1;
  const inc = att * c.ticket * share;
  c.bal += inc; c.fin.gate += inc;
  if (share < 1) { const o = W.g.clubs[f.a]; const x = att * c.ticket * 0.45; o.bal += x; o.fin.gate += x; }
  // matchday merchandise / catering
  const merch = att * (3 + c.rep / 12);
  c.bal += merch; c.fin.merch += merch;
}

/** Play the whole day: AI matches, then progress competitions. */
export function playDay(day: number): CompEvent[] {
  playAIMatches(day);
  return progressComps();
}

export function lineupWarnings(clubId: number): string[] {
  const c = W.g.clubs[clubId];
  const out: string[] = [];
  if (!c.lineup) return out;
  for (const id of c.lineup) {
    const p = W.g.players[id];
    if (!p || p.club !== clubId) { out.push('A selected player has left the club.'); continue; }
    if (p.inj) out.push(`${shortName(p)} is injured.`);
    else if (p.ban > 0) out.push(`${shortName(p)} is suspended.`);
    else if (p.cond < 70) out.push(`${shortName(p)} is tired (${Math.round(p.cond)}%).`);
  }
  return out;
}

export function slotRating(p: Player, slot: number, formation: string): number {
  return ratingAt(p, FORMATIONS[formation][slot].pos) * condFactor(p.cond);
}
export { clubName };
