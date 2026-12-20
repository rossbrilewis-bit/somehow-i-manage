// The game loop: day/week/month processing, season end & new season.
import { Club, Fixture, Game, Player, Staff } from './types';
import { createWorld, NewGameOpts, leagueDef, fillSquad, assignStatuses } from './world';
import { createSeasonComps, progressComps, createPlayoffs, allocateContinental, sortRows, fixturesOn, resetIndexes, nationLeagues, clubsInLeague, SUPER_NAMES, CompEvent } from './comps';
import { createIntlSeason, finalizeQualification, resetNatCache, natClubId } from './intl';
import { seasonPlan } from './calendar';
import { playAIMatches, isUserFixture, importance } from './matchday';
import { developWeek, playerValue, seasonOfDay, potentialFor } from './player';
import { weeklyFinances, monthlyFinances, setUserBudgets, worldYouthIntake, aiSquadTidy, renewSponsors, refreshStaffPool } from './club';
import { youthCentreDaily, schoolboys } from './youth';
import { aiMarketWeek, aiInterestInUser, aiContracts, freeAgentUpkeep, msg, news, endLoan } from './transfers';
import { monthlyBoard, setObjectives, seasonReview, trophyRep, aiManagerChanges, weeklyMorale, takeJob, ensureVacancies, expectedPos } from './manager';
import { processScouting } from './scouting';
import { chooseFormation, nationSquad } from './team';
import { LEAGUES } from '../data/leagues';
import { clamp, dateOf, squad, W, touch, weekday, fullName, shortName, clubName, seasonLabel, money, age, dayOf } from './util';
import { chance, getRngState, seedRng, rint, gauss, rand } from './rng';
import { H, A } from './types';
import { rollInjury } from './match';

export function newGame(o: NewGameOpts, clubId: number): Game {
  const g = createWorld(o);
  resetIndexes(); resetNatCache();
  createSeasonComps();
  createIntlSeason();
  ensureVacancies();
  if (clubId >= 0) takeJob(clubId);
  else msg('Welcome', 'You are currently without a club. Visit the Jobs screen to apply for vacancies.', 'Agent', { kind: 'job' });
  msg('Welcome to Somehow I Manage', `Season ${seasonLabel(g.season)} is about to begin. The transfer window is open until ${dateOf(seasonPlan(g.season).summerClose).toDateString().slice(4)}.\n\nTips: set your tactics and line-up, check the pre-match insight before each game, and keep an eye on player condition — stamina and natural fitness decide how fast players recover.`, 'Assistant Manager');
  g.rng = getRngState();
  return g;
}

export interface StopReason { kind: 'match' | 'message' | 'week' | 'season' | 'none'; fixture?: Fixture; text?: string }

/** Unplayed user fixture today? */
export function userFixtureToday(): Fixture | undefined {
  return fixturesOn(W.g.day).find(f => !f.played && isUserFixture(f));
}

/**
 * Advance the game until something needs the manager. maxDays guards long runs.
 * Plays AI fixtures each day; returns when the user has a match today, an actionable message, or after a week.
 */
export function advance(maxDays = 7, stopOnMessage = true): StopReason {
  const g = W.g;
  seedRng(g.rng);
  let reason: StopReason = { kind: 'none' };
  const startInbox = g.inbox.filter(m => !m.read && m.action && !m.done).length;
  for (let i = 0; i < maxDays; i++) {
    const uf = userFixtureToday();
    if (uf) { reason = { kind: 'match', fixture: uf }; break; }
    endOfDay();
    g.day++;
    startOfDay();
    if (userFixtureToday()) { reason = { kind: 'match', fixture: userFixtureToday() }; break; }
    if (stopOnMessage && g.inbox.filter(m => !m.read && m.action && !m.done).length > startInbox) { reason = { kind: 'message' }; break; }
    if (i === maxDays - 1) reason = { kind: 'week' };
  }
  g.rng = getRngState();
  return reason;
}

/** Process today's AI fixtures and competition progress (user match must already be played). */
export function endOfDay() {
  const g = W.g;
  playAIMatches(g.day);
  handleEvents(progressComps());
}

function handleEvents(evs: CompEvent[]) {
  const g = W.g;
  for (const e of evs) {
    const c = g.comps[e.comp];
    if (!c) continue;
    if ((e.kind === 'leagueDone' || e.kind === 'compDone') && c.winner !== undefined) {
      const wc = g.clubs[c.winner];
      if (c.kind !== 'friendly' && !(c.kind === 'playoff' && c.meta?.type === 'releg')) {
        const title = c.kind === 'playoff' ? `${c.name}` : c.name;
        wc.trophies.push({ comp: title, season: g.season });
        g.champions.push({ season: g.season, comp: c.id, club: c.winner, name: title });
        trophyRep(c.id, c.winner);
        if (c.winner === g.userClub || c.winner === g.manager.natJob) msg(`Champions! ${c.name}`, `Congratulations — you have won the ${c.name}! The fans are ecstatic and your reputation has soared.`, 'Chairman', { kind: 'board' });
        if (wc.rep > 70 || c.kind !== 'league' || c.winner === g.userClub) news(`${wc.name} win the ${c.name}${c.runnerUp !== undefined ? `, beating ${clubName(c.runnerUp)}` : ''}.`, 'trophy');
      }
      if (c.kind === 'cup' && c.prize) { const w = g.clubs[c.winner]; w.bal += c.prize; w.fin.prize += c.prize; if (c.runnerUp !== undefined) { const r = g.clubs[c.runnerUp]; r.bal += c.prize * 0.5; r.fin.prize += c.prize * 0.5; } }
      if (c.kind === 'cont') { const w = g.clubs[c.winner]; const pr = c.prize * 1.5; w.bal += pr; w.fin.prize += pr; }
      if (e.kind === 'leagueDone') createPlayoffs(c.id);
    }
    if (e.kind === 'stage' && c.kind === 'cont') {
      // prize for reaching a knockout stage
      const st = c.stages[c.stages.length - 1];
      for (const t of st.ties ?? []) for (const id of [t.a, t.b]) { const cl = g.clubs[id]; const pr = c.prize * 0.5; cl.bal += pr; cl.fin.prize += pr; }
    }
    if (e.kind === 'stage' && (c.teams.includes(g.userClub)) && e.stage) {
      const st = c.stages[c.stages.length - 1];
      const tie = st.ties?.find(t => t.a === g.userClub || t.b === g.userClub);
      if (tie) { const opp = tie.a === g.userClub ? tie.b : tie.a; msg(`${c.name}: ${e.stage} draw`, `You have been drawn against ${clubName(opp)} in the ${e.stage.toLowerCase()}.`, c.name, { kind: 'match' }); }
    }
  }
}

export function startOfDay() {
  const g = W.g;
  const d = dateOf(g.day);
  const plan = seasonPlan(g.season);
  dailyPlayers();
  processScouting();
  youthCentreDaily();
  if (weekday(g.day) === 1) weekly();
  if (d.getUTCDate() === 1) monthly();
  if (g.day === plan.endOfSeason) endSeason();
  if (d.getUTCMonth() === 6 && d.getUTCDate() === 1 && seasonOfDay(g.day) !== g.season) newSeason(seasonOfDay(g.day));
  if (d.getUTCMonth() === 2 && d.getUTCDate() === 15) { worldYouthIntake(); retirementDecisions(); }
  if (g.day === plan.summerClose || g.day === plan.winterClose) msg('Transfer deadline day', 'The transfer window closes today. Any deals must be completed now.', 'Director of Football', { kind: 'info' });
  if (g.day === plan.winterOpen) msg('January transfer window', 'The winter transfer window is now open until early February.', 'Director of Football');
  // international call-ups
  for (const w of plan.intl) if (g.day === w[0] - 3) callUps();
}

function dailyPlayers() {
  const g = W.g;
  const userInt = g.training.intensity;
  for (const k in g.players) {
    const p = g.players[k];
    const sta = p.a[A.sta], nat = p.a[A.nat];
    let rec = 4 + nat * 0.06 + sta * 0.02;
    if (p.jaded > 60) rec *= 0.7;
    if (p.club === g.userClub) rec *= [1.15, 1, 0.85][userInt] ?? 1;
    p.cond = Math.min(100, p.cond + rec);
    p.jaded = Math.max(0, p.jaded - (0.9 + nat / 100));
    if (p.lastMatchDay !== undefined && g.day - p.lastMatchDay > 5) p.sharp = Math.max(20, p.sharp - 0.6);
    if (p.inj) {
      p.inj.days--;
      if (p.inj.days <= 0) {
        p.inj = undefined; p.sharp = Math.max(20, p.sharp - 15); p.cond = Math.min(p.cond, 85);
        if (p.club === g.userClub) msg(`${shortName(p)} back in training`, `${fullName(p)} has recovered from injury and is available again (match sharpness ${Math.round(p.sharp)}%).`, 'Medical Team', { kind: 'player', ref: p.id });
      }
    }
  }
}

function weekly() {
  const g = W.g;
  // staff quality per club, computed once
  const staffBy = new Map<number, Staff[]>();
  for (const k in g.staff) { const s = g.staff[k]; if (s.club < 0) continue; let a = staffBy.get(s.club); if (!a) { a = []; staffBy.set(s.club, a); } a.push(s); }
  const q = (cid: number, role: string, key: keyof Staff) => {
    const arr = (staffBy.get(cid) ?? []).filter(s => s.role === role || (role === 'COA' && s.role === 'ASS'));
    if (!arr.length) return 30;
    const v = arr.map(s => s[key] as number).sort((a, b) => b - a).slice(0, 3);
    return v.reduce((a, b) => a + b, 0) / v.length;
  };
  const ctxCache = new Map<number, { train: number; coach: number; youthCoach: number; games: number }>();
  const ctxOf = (c: Club) => {
    let x = ctxCache.get(c.id);
    if (!x) {
      const lg = g.comps[c.league];
      const games = lg?.table?.find(r => r.team === c.id)?.p ?? 0;
      x = c.virtual ? { train: 0.4, coach: 0.4, youthCoach: 0.4, games: 0 } : { train: c.fac.train / 10, coach: q(c.id, 'COA', 'coa') / 99, youthCoach: q(c.id, 'YTH', 'yth') / 99, games };
      ctxCache.set(c.id, x);
    }
    return x;
  };
  const intensity = g.training.intensity;
  for (const k in g.players) {
    const p = g.players[k];
    let ctx;
    if (p.club < 0) ctx = { train: 0.25, coach: 0.25, intensity: 1, minutesShare: 0 };
    else {
      const c = g.clubs[p.club];
      if (c.isNat) continue;
      const x = ctxOf(c);
      const share = c.virtual ? 0.6 : x.games >= 4 ? p.st.mins / (x.games * 90 * 1.25) : Math.max(0.1, 0.8 - p.status * 0.12);
      const train = p.youth ? (c.virtual ? x.train : (c.fac.train + c.fac.youth * 1.5) / 25) : x.train;
      ctx = { train, coach: x.coach, youthCoach: x.youthCoach, intensity: p.club === g.userClub ? intensity : 1, minutesShare: p.youth ? Math.max(0.35, share) : share };
    }
    const tf = p.club === g.userClub && !p.focus && p.best !== 'GK' ? TEAM_FOCUS[g.training.focus] : undefined;
    if (tf) p.focus = tf;
    developWeek(p, g.day, ctx);
    if (tf) p.focus = undefined;
    // training injuries
    if (p.club >= 0 && !p.inj) {
      const ti = p.club === g.userClub ? [0.5, 1, 1.8][intensity] : 1;
      if (rand() < 0.0035 * (0.5 + p.h[H.injuryProne] / 66) * ti) {
        const med = g.clubs[p.club]?.fac.medical ?? 5;
        const inj = rollInjury(med);
        inj.days = Math.max(1, Math.round(inj.days * 0.7));
        p.inj = inj;
        if (p.club === g.userClub) msg(`${shortName(p)} injured in training`, `${fullName(p)} picked up a ${inj.name.toLowerCase()} in training and will miss around ${inj.days} days.`, 'Medical Team', { kind: 'player', ref: p.id });
      }
    }
    if (p.club === g.userClub) p.cond = Math.max(40, p.cond - [0, 2, 5][intensity]);
  }
  // user tactical familiarity from training
  if (g.userClub >= 0) {
    const c = g.clubs[g.userClub];
    const tf = g.training.focus === 'Tactical' ? 4 : 1.5;
    c.fam[c.tactic.formation] = clamp((c.fam[c.tactic.formation] ?? 40) + tf, 0, 100);
    if (c.tactic.style) c.fam['style:' + c.tactic.style] = clamp((c.fam['style:' + c.tactic.style] ?? 40) + tf, 0, 100);
    for (const k in c.fam) if (k !== c.tactic.formation && !k.startsWith('_') && k !== 'style:' + c.tactic.style) c.fam[k] = Math.max(0, c.fam[k] - 0.5);
  }
  weeklyMorale();
  weeklyFinances();
  aiMarketWeek();
  aiInterestInUser();
  touch();
}

const TEAM_FOCUS: Record<string, string> = { Fitness: 'Physical', Attacking: 'Attacking', Defending: 'Defending', Technical: 'Playmaking' };

function monthly() {
  const g = W.g;
  monthlyFinances();
  monthlyBoard();
  aiContracts();
  aiManagerChanges();
  freeAgentUpkeep();
  refreshStaffPool();
  for (const k in g.players) { const p = g.players[k]; p.value = playerValue(p, g.day); }
  // monthly snapshot for progress tracking & loan reports
  if (g.userClub >= 0) {
    const loaned = Object.values(g.players).filter(p => p.loan && p.loan.from === g.userClub && p.club !== g.userClub);
    for (const p of squad(g.userClub).concat(loaned, schoolboys(g.userClub))) { p.prog.push([g.day, p.ovr]); if (p.prog.length > 48) p.prog.shift(); }
    if (loaned.length) {
      msg('Loan report', loaned.map(p => {
        const avg = p.st.apps + p.st.sub ? (p.st.rat / (p.st.apps + p.st.sub) / 10).toFixed(2) : '–';
        const d = p.ovr - p.loan!.prevOvr;
        return `• ${fullName(p)} at ${clubName(p.club)}: ${p.st.apps}(${p.st.sub}) apps, ${p.st.gls} gls, avg ${avg}. Development ${d > 0 ? '+' + d : d === 0 ? 'steady' : d}.`;
      }).join('\n'), 'Loans Manager', { kind: 'loan' });
    }
  }
  // AI clubs occasionally reshape tactics
  for (const c of g.clubs) if (!c.isNat && !c.virtual && c.id !== g.userClub && chance(0.03)) { c.tactic.formation = chooseFormation(c.id); c.fam[c.tactic.formation] = Math.max(c.fam[c.tactic.formation] ?? 0, 60); }
  if (dateOf(g.day).getUTCMonth() === 6) for (const c of g.clubs) if (!c.isNat && !c.virtual) renewSponsors(c);
}

function callUps() {
  const g = W.g;
  if (g.userClub < 0) return;
  const mine = squad(g.userClub);
  const nats = new Set(mine.map(p => p.nat));
  const called: Player[] = [];
  for (const n of nats) { const sq = nationSquad(n); for (const p of sq) if (p.club === g.userClub) called.push(p); }
  if (called.length) msg('International call-ups', `${called.length} of your players have been called up for the international break:\n` + called.map(p => `• ${fullName(p)} (${p.nat})`).join('\n'), 'Assistant Manager', { kind: 'player' });
}

function retirementDecisions() {
  const g = W.g;
  for (const k in g.players) {
    const p = g.players[k];
    const ag = age(p);
    if (ag < 33) continue;
    const pr = ag >= 39 ? 1 : ag >= 37 ? 0.6 : ag >= 35 ? 0.3 : 0.1;
    const f = p.club < 0 ? 1.6 : p.ovr < 55 ? 1.3 : 1;
    if (rand() < pr * f) {
      p.retiring = true;
      if (p.club === g.userClub) msg(`${shortName(p)} to retire`, `${fullName(p)} has announced he will retire at the end of the season.`, 'Assistant Manager', { kind: 'player', ref: p.id });
      else if (p.rep > 75) news(`${fullName(p)} announces he will retire at the end of the season.`, 'player');
    }
  }
}

// ---------- end of season ----------
export function endSeason() {
  const g = W.g;
  handleEvents(progressComps());
  const standings: Record<string, number[]> = {};
  const cupW: Record<string, number> = {};
  // league records, merit money, club rep
  for (const lg of LEAGUES) {
    const c = g.comps[lg.id];
    if (!c?.table) continue;
    const order = sortRows(c.table.slice()).map(r => r.team);
    if (lg.tier === 1) standings[lg.nation] = order;
    const n = order.length;
    order.forEach((t, i) => {
      const cl = g.clubs[t];
      cl.history.push({ season: g.season, league: lg.id, pos: i + 1 });
      const merit = lg.tv * 1e6 * 0.25 * (2 * (n - i) / n);
      cl.bal += merit; cl.fin.tv += merit;
      const exp = Math.max(1, Math.round(n * (1 - (cl.rep - lg.rep + 50) / 100)));
      cl.rep = clamp(cl.rep + clamp((exp - (i + 1)) / n * 3, -2, 2) + (lg.rep - 8 - cl.rep) * 0.02, 1, 99);
    });
  }
  for (const id in g.comps) { const c = g.comps[id]; if (id.startsWith('CUP-') && c.winner !== undefined) cupW[c.nation!] = c.winner; }
  // promotion & relegation
  const nations = Array.from(new Set(LEAGUES.map(l => l.nation)));
  const moves: [number, string][] = [];
  for (const nat of nations) {
    const ls = nationLeagues(nat);
    for (let t = 0; t + 1 < ls.length; t++) {
      const up = ls[t], low = ls[t + 1];
      const cu = g.comps[up.id], cl = g.comps[low.id];
      if (!cu?.table || !cl?.table) continue;
      const uo = sortRows(cu.table.slice()).map(r => r.team), lo = sortRows(cl.table.slice()).map(r => r.team);
      const down = uo.slice(uo.length - (up.down ?? 0));
      const upList = lo.slice(0, low.up ?? 0);
      const po = g.comps[`PO-${low.id}`];
      if (po?.winner !== undefined) upList.push(po.winner);
      const rpo = g.comps[`RPO-${up.id}`];
      if (rpo?.winner !== undefined && rpo.meta?.lower === rpo.winner) { down.push(rpo.meta.upper); upList.push(rpo.meta.lower); }
      const k = Math.min(down.length, upList.length);
      for (let i = 0; i < k; i++) { moves.push([down[down.length - 1 - i], low.id]); moves.push([upList[i], up.id]); }
    }
  }
  for (const [cid, lid] of moves) {
    const c = g.clubs[cid];
    const wasUp = (leagueDef(lid)?.tier ?? 9) < (leagueDef(c.league)?.tier ?? 9);
    c.league = lid;
    c.rep = clamp(c.rep + (wasUp ? 3 : -3), 1, 99);
    if (cid === g.userClub) msg(wasUp ? 'Promoted!' : 'Relegated', wasUp ? `${c.name} will play in the ${leagueDef(lid)!.name} next season!` : `${c.name} have been relegated to the ${leagueDef(lid)!.name}.`, 'Chairman', { kind: 'board' });
    if (wasUp) news(`${c.name} are promoted to the ${leagueDef(lid)!.name}.`, 'club');
  }
  // continental qualification & super cups
  allocateContinental(standings, cupW);
  for (const nat of Object.keys(SUPER_NAMES)) { const st = standings[nat]; if (st) g.qualified[`SC-${nat}`] = [st[0], cupW[nat] !== undefined && cupW[nat] !== st[0] ? cupW[nat] : st[1]]; }
  const ucl = g.comps['UCL'], uel = g.comps['UEL'];
  if (ucl?.winner !== undefined && uel?.winner !== undefined) g.qualified['USC'] = [ucl.winner, uel.winner];
  // coefficients
  const pts: Record<string, [number, number]> = {};
  for (const k in g.fixtures) {
    const f = g.fixtures[k];
    if (!f.played || !['UCL', 'UEL', 'UECL'].includes(f.comp)) continue;
    for (const [t, gf, ga] of [[f.h, f.hg!, f.ag!], [f.a, f.ag!, f.hg!]] as [number, number, number][]) {
      const n = g.clubs[t].nation; const e = (pts[n] ??= [0, 0]);
      e[0] += gf > ga ? 2 + (f.comp === 'UCL' ? 0.5 : 0) : gf === ga ? 1 : 0;
    }
  }
  for (const nat in pts) { const nClubs = new Set(Object.values(g.fixtures).filter(f => ['UCL', 'UEL', 'UECL'].includes(f.comp)).flatMap(f => [f.h, f.a]).filter(t => g.clubs[t].nation === nat)).size || 1; pts[nat][1] = nClubs; }
  for (const nat in g.coef) { const e = pts[nat]; const sc = e ? e[0] / e[1] : 0; g.coef[nat] = Math.round((g.coef[nat] * 0.8 + sc * 6) * 10) / 10; }
  awards();
  // player reputation
  for (const k in g.players) {
    const p = g.players[k];
    const n = p.st.apps + p.st.sub;
    if (n >= 5) { const avg = p.st.rat / n / 10; p.rep = clamp(p.rep + (avg - 6.8) * 5 + ((g.clubs[p.club]?.rep ?? p.rep) - p.rep) * 0.08, 1, 99); }
    else p.rep = clamp(p.rep - 1.5, 1, 99);
  }
  seasonReview();
  finalizeQualification();
  if (g.userClub >= 0) msg('Season over', `The ${seasonLabel(g.season)} season is complete. Use the summer to rebuild: contracts expire on 30 June and the transfer window is open.`, 'Assistant Manager');
}

function awards() {
  const g = W.g;
  for (const lg of LEAGUES.filter(l => l.tier === 1)) {
    const clubs = new Set(clubsInLeague(lg.id));
    const ps = Object.values(g.players).filter(p => clubs.has(p.club) && p.st.apps >= 15);
    if (!ps.length) continue;
    const best = ps.slice().sort((a, b) => b.st.rat / (b.st.apps + b.st.sub) - a.st.rat / (a.st.apps + a.st.sub))[0];
    const top = ps.slice().sort((a, b) => b.st.gls - a.st.gls)[0];
    const young = ps.filter(p => age(p) <= 21).sort((a, b) => b.st.rat / (b.st.apps + b.st.sub) - a.st.rat / (a.st.apps + a.st.sub))[0];
    g.awards.push({ season: g.season, award: `${lg.name} Player of the Season`, player: best.id, club: best.club });
    g.awards.push({ season: g.season, award: `${lg.name} Golden Boot (${top.st.gls})`, player: top.id, club: top.club });
    if (young) g.awards.push({ season: g.season, award: `${lg.name} Young Player of the Season`, player: young.id, club: young.club });
    for (const p of [best, top]) p.rep = clamp(p.rep + 4, 1, 99);
  }
  // world player of the year
  const all = Object.values(g.players).filter(p => p.st.apps >= 20 && p.club >= 0);
  const score = (p: Player) => (p.st.rat / (p.st.apps + p.st.sub)) / 10 * 10 + p.ovr * 0.5 + p.st.gls * 0.3 + (g.clubs[p.club]?.rep ?? 0) * 0.1 + g.clubs[p.club].trophies.filter(t => t.season === g.season).length * 3;
  const wp = all.sort((a, b) => score(b) - score(a))[0];
  if (wp) { g.awards.push({ season: g.season, award: 'World Player of the Year', player: wp.id, club: wp.club }); news(`${fullName(wp)} (${clubName(wp.club)}) is named World Player of the Year.`, 'award'); wp.rep = clamp(wp.rep + 6, 1, 99); }
  if (g.awards.length > 2000) g.awards = g.awards.slice(-2000);
}

// ---------- new season ----------
export function newSeason(s: number) {
  const g = W.g;
  // finances
  for (const c of g.clubs) {
    if (c.isNat) continue;
    const f = c.fin;
    const inc = f.tv + f.gate + f.merch + f.spons + f.prize + f.transIn + Math.max(0, f.other);
    const exp = f.wages + f.staff + f.facilities + f.transOut + f.youth + f.scouting + f.marketing + f.stadium + Math.max(0, -f.other);
    c.finHist.push({ season: g.season, inc, exp, bal: c.bal });
    if (c.finHist.length > 10) c.finHist.shift();
    c.fin = { tv: 0, gate: 0, merch: 0, spons: 0, prize: 0, transIn: 0, other: 0, wages: 0, staff: 0, facilities: 0, transOut: 0, youth: 0, scouting: 0, marketing: 0, stadium: 0 };
  }
  const prevSeason = g.season;
  g.season = s;
  const userExpired: Player[] = [];
  for (const k of Object.keys(g.players)) {
    const p = g.players[+k];
    // history & reset stats
    const n = p.st.apps + p.st.sub;
    if (n > 0 && p.club >= 0) p.hist.push([prevSeason, p.club, n, p.st.gls, p.st.ast, Math.round(p.st.rat / n)]);
    if (p.hist.length > 25) p.hist.shift();
    p.st = { apps: 0, sub: 0, gls: 0, ast: 0, rat: 0, mom: 0, yc: 0, rc: 0, cs: 0, mins: 0 };
    p.yc = 0; p.jaded = 0;
    if (p.retiring) { if (p.club >= 0) removeLU(p); delete g.players[+k]; continue; }
    if (p.loan && p.loan.until <= s) endLoan(p);
    if (p.club >= 0 && !p.loan && p.until <= s && !g.clubs[p.club].virtual) {
      if (p.club === g.userClub) userExpired.push(p);
      removeLU(p);
      p.club = -1; p.wage = 0; p.until = 0; p.youth = false; p.joined = g.day;
    } else if (p.club >= 0 && g.clubs[p.club].virtual && p.until <= s) p.until = s + 2;
    p.promise = p.promise && p.promise.due < g.day ? undefined : p.promise;
  }
  if (userExpired.length) msg('Contracts expired', `${userExpired.length} player${userExpired.length > 1 ? 's have' : ' has'} left the club at the end of their contract: ${userExpired.map(shortName).join(', ')}.`, 'Director of Football', { kind: 'contract' });
  touch();
  // clubs: tidy, fill, budgets
  for (const c of g.clubs) {
    if (c.isNat) continue;
    if (c.id !== g.userClub) { aiSquadTidy(c); fillSquad(c, g.day); if (chance(0.3)) c.tactic.formation = chooseFormation(c.id); c.fam[c.tactic.formation] = Math.max(c.fam[c.tactic.formation] ?? 0, 70); }
    else {
      const up = squad(c.id).filter(p => p.youth && age(p) >= 19);
      for (const p of up) { p.youth = false; p.status = 5; }
      if (up.length) msg('Academy graduates', `${up.map(shortName).join(', ')} ${up.length > 1 ? 'have' : 'has'} outgrown the academy and moved into the senior squad. Release or loan them if they are not ready.`, 'Head of Youth Development', { kind: 'youth' });
      assignStatuses(c.id);
    }
    if (c.virtual) fillSquad(c, g.day);
    if (c.id !== g.userClub && !c.virtual) {
      const lg = leagueDef(c.league);
      const rev = (lg?.tv ?? 1) * 1e6 + Math.min(c.cap, c.fans * 0.6) * c.ticket * 19 + 4000 * Math.exp(c.rep * 0.12);
      c.wBudget = Math.round(rev * (c.wealthy ? 0.8 : 0.62) / 52 / 100) * 100;
      c.tBudget = Math.round(Math.max(0, c.bal * 0.5 + rev * 0.08 * (c.wealthy ? 2.5 : 1)) / 1e5) * 1e5;
      c.ticket = Math.round(8 + Math.pow((lg?.rep ?? 50) / 100, 2.5) * 45 + Math.pow(c.rep / 100, 3) * 25);
    }
  }
  // old competitions & fixtures
  const keep = new Set<string>();
  for (const id in g.comps) if (/^(WC|EURO|COPA|AFCON|ASIAN|GOLD)\d/.test(id) && !g.comps[id].done) keep.add(id);
  for (const id of Object.keys(g.comps)) if (!keep.has(id) && id !== '_hosts' && !id.startsWith('Q-')) delete g.comps[id];
  for (const id of Object.keys(g.comps)) if (id.startsWith('Q-') && g.comps[id].season < s - 1) delete g.comps[id];
  for (const k of Object.keys(g.fixtures)) { const f = g.fixtures[+k]; if (!keep.has(f.comp)) delete g.fixtures[+k]; }
  resetIndexes();
  createSeasonComps();
  createIntlSeason();
  if (g.userClub >= 0) {
    const c = g.clubs[g.userClub];
    setUserBudgets(c);
    if ((c as any).boardBoost) { c.tBudget = Math.round(c.tBudget * (c as any).boardBoost / 1e5) * 1e5; (c as any).boardBoost = undefined; }
    setObjectives();
    msg(`Welcome to ${seasonLabel(s)}`, `A new season begins. Pre-season is under way — use it to bring your players' match sharpness up. Expected league finish according to the media: ${expectedPos(c.id)}.`, 'Assistant Manager');
  }
  g.manager.age++;
  if (g.userClub < 0) g.manager.rep = clamp(g.manager.rep - 1, 1, 99);
  touch();
}
function removeLU(p: Player) {
  const c = W.g.clubs[p.club];
  if (!c) return;
  if (c.lineup) c.lineup = c.lineup.map(id => (id === p.id ? -1 : id));
  if (c.subs) c.subs = c.subs.filter(id => id !== p.id);
}

/** Simulate until the given day (for testing / holiday mode). User matches are auto-played by the assistant. */
export function holiday(untilDay: number, autoMatch: (f: Fixture) => void) {
  const g = W.g;
  let guard = 0;
  while (g.day < untilDay && guard++ < 4000) {
    const r = advance(30, false);
    if (r.kind === 'match' && r.fixture) autoMatch(r.fixture);
  }
}
export { importance, natClubId, potentialFor, gauss, rint, dayOf, money };
