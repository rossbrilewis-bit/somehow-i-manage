import { seasonPlan } from './calendar';
// Manager career: objectives, board / fans / players confidence, reputation, sackings and the job market, media.
import { handOverYouthCentre, seedYouthCentre } from './youth';
import { Club, Objective } from './types';
import { leagueDef } from './world';
import { clubsInLeague, sortRows } from './comps';
import { clubStrength } from './team';
import { clamp, squad, W, fullName, money, seasonLabel, isUserClub } from './util';
import { chance, pick, rint, rand, gauss } from './rng';
import { msg, news, wageBill } from './transfers';
import { setUserBudgets } from './club';
import { LEAGUES } from '../data/leagues';
import { randomName } from './player';

export function leaguePos(clubId: number): number {
  const c = W.g.clubs[clubId];
  const comp = W.g.comps[c.league];
  if (!comp?.table) return 0;
  return sortRows(comp.table.slice()).findIndex(r => r.team === clubId) + 1;
}
export function expectedPos(clubId: number): number {
  const c = W.g.clubs[clubId];
  const ids = clubsInLeague(c.league);
  const str = ids.map(id => ({ id, s: clubStrength(id) + W.g.clubs[id].rep * 0.05 })).sort((a, b) => b.s - a.s);
  return str.findIndex(x => x.id === clubId) + 1;
}

function ordinal(n: number) { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }

/** Club "interests": what this board cares about. */
export function clubInterests(c: Club): string[] {
  const out: string[] = [];
  const lg = leagueDef(c.league);
  if (c.wealthy || c.rep >= 86) out.push('Trophies');
  if (c.fac.youth >= 7 || (c.rep >= 60 && c.rep < 82 && lg && lg.rep < 80)) out.push('Youth development');
  if (c.bal < estRev(c) * 0.05 || (!c.wealthy && c.rep < 70)) out.push('Financial stability');
  if (c.fans < c.cap * 1.0) out.push('Growing the fan base');
  if (!out.length) out.push('Steady progress');
  return out;
}
const estRev = (c: Club) => (leagueDef(c.league)?.tv ?? 1) * 1e6 * 1.6;

export function setObjectives() {
  const g = W.g;
  const c = g.clubs[g.userClub];
  if (!c || c.isNat) return;
  const lg = leagueDef(c.league)!;
  const n = clubsInLeague(c.league).length;
  const exp = expectedPos(c.id);
  const slack = [3, 1, 0, -1][g.settings.difficulty];
  let target = clamp(exp + slack, 1, n);
  const objs: Objective[] = [];
  const down = lg.down ?? 0;
  const lower = LEAGUES.find(l => l.nation === lg.nation && l.tier === lg.tier + 1);
  const relLine = n - (lower ? down : 0);
  let text: string;
  if (target === 1) text = `Win the ${lg.name}`;
  else if (lg.up !== undefined || (lg.playoff && lg.tier > 1)) {
    const up = lg.up ?? 0, po = lg.playoff?.[1] ?? up;
    text = target <= up ? `Win automatic promotion (top ${up})` : target <= po ? `Reach the play-offs (top ${po})` : target >= relLine - 1 && down ? `Avoid relegation` : `Finish in the top ${target}`;
    if (target > po && target < relLine - 1) text = `Finish in the top ${Math.min(n, target)}`;
  } else if (target >= relLine - 1 && down) text = 'Avoid relegation';
  else if (target <= 4 && lg.tier === 1) text = `Finish in the top ${target}`;
  else text = `Finish ${ordinal(target)} or higher`;
  if (text === 'Avoid relegation') target = relLine;
  objs.push({ id: 'league', text, kind: 'league', target, importance: 'Critical' });
  // cups
  for (const comp of Object.values(g.comps)) {
    if (!comp.teams.includes(c.id) || comp.kind === 'league' || comp.kind === 'playoff' || comp.id.startsWith('SC-') || comp.id === 'USC') continue;
    const field = comp.teams.map(t => g.clubs[t].rep).sort((a, b) => b - a);
    const rank = field.indexOf(c.rep) + 1;
    const frac = rank / field.length;
    let tgt: string, imp: Objective['importance'] = 'Medium';
    if (comp.kind === 'cont') { tgt = frac < 0.15 ? 'Semi-finals' : frac < 0.35 ? 'Quarter-finals' : frac < 0.6 ? 'Round of 16' : 'Knockout'; imp = comp.id === 'UCL' || comp.id === 'LIB' ? 'High' : 'Medium'; }
    else { tgt = frac < 0.04 ? 'Final' : frac < 0.1 ? 'Semi-finals' : frac < 0.25 ? 'Quarter-finals' : 'Round 3'; imp = frac < 0.1 ? 'Medium' : 'Low'; }
    objs.push({ id: 'cup:' + comp.id, text: tgt === 'Knockout' ? `Reach the knockout stage of the ${comp.name}` : tgt === 'Final' ? `Reach the ${comp.name} final` : `Reach the ${tgt.toLowerCase()} of the ${comp.name}`, kind: 'cup', target: ({ 'Round 3': 1, Knockout: 1.5, 'Round of 16': 2, 'Quarter-finals': 3, 'Semi-finals': 4, Final: 5 } as Record<string, number>)[tgt], importance: imp });
  }
  const ints = clubInterests(c);
  objs.push({ id: 'wages', text: 'Keep the wage bill within budget', kind: 'finance', target: c.wBudget, importance: ints.includes('Financial stability') ? 'High' : 'Medium' });
  if (ints.includes('Financial stability')) objs.push({ id: 'profit', text: 'Avoid making a loss this season', kind: 'finance', target: c.bal, importance: 'High' });
  if (ints.includes('Youth development')) objs.push({ id: 'youth', text: 'Give first-team football to at least 3 players aged 21 or under (10+ appearances)', kind: 'development', target: 3, importance: 'Medium' });
  if (ints.includes('Growing the fan base')) objs.push({ id: 'att', text: `Average attendance of at least ${Math.round(Math.min(98, (Math.min(c.cap, c.fans * 0.6) / c.cap) * 100 + 4))}% of capacity`, kind: 'fans', target: Math.round(Math.min(98, (Math.min(c.cap, c.fans * 0.6) / c.cap) * 100 + 4)), importance: 'Low' });
  if (ints.includes('Trophies') && target > 1) objs.push({ id: 'trophy', text: 'Win at least one trophy', kind: 'trophy', target: 1, importance: 'High' });
  g.manager.objectives = objs;
  msg(`Board objectives ${seasonLabel(g.season)}`, `The board has set out its expectations for the season. Club priorities: ${ints.join(', ')}.\n\n` + objs.map(o => `• ${o.text} (${o.importance})`).join('\n') + `\n\nTransfer budget: ${money(c.tBudget)} · Wage budget: ${money(c.wBudget)}/week`, 'Chairman', { kind: 'board' });
}

/** met: true = achieved, false = failed for good, undefined = still open (behind = currently off target). */
export function objectiveProgress(o: Objective): { met: boolean | undefined; text: string; behind?: boolean } {
  const g = W.g, c = g.clubs[g.userClub];
  if (!c) return { met: undefined, text: '' };
  switch (o.kind) {
    case 'league': {
      const p = leaguePos(c.id); const pl = g.comps[c.league]?.table?.find(r => r.team === c.id)?.p ?? 0;
      const done = !!g.comps[c.league]?.done || seasonOver();
      return { met: done && pl > 0 ? p <= o.target : undefined, behind: pl > 0 && p > o.target, text: pl ? `${done ? 'Finished' : 'Currently'} ${ordinal(p)}${!done ? (p <= o.target ? ' · on track' : ' · behind') : ''}` : 'Season not started' };
    }
    case 'cup': {
      const id = o.id.slice(4), comp = g.comps[id];
      if (!comp) return { met: undefined, text: '' };
      const reached = cupReach(id, c.id);
      const out = reached < o.target && (comp.done || eliminated(id, c.id));
      const stage = reached === 1.5 ? 'Knockout play-offs' : ['Early rounds', comp.kind === 'cup' ? 'Round 3+' : 'Group/league phase', 'Round of 16', 'Quarter-finals', 'Semi-finals', 'Final', 'Winners'][Math.floor(reached)] ?? '';
      return { met: reached >= o.target ? true : out ? false : undefined, text: out ? `Knocked out (${stage.toLowerCase()})` : reached >= o.target ? `Reached: ${stage}` : `Still in: ${stage.toLowerCase()}` };
    }
    case 'finance': if (o.id === 'wages') { const w = wageBill(c.id); const okW = w <= c.wBudget * 1.01; return { met: seasonOver() ? okW : undefined, behind: !okW, text: `${money(w)}/wk of ${money(c.wBudget)}${okW ? ' · on track' : ' · over budget'}` }; } return { met: seasonOver() ? c.bal >= o.target : undefined, behind: c.bal < o.target, text: `${money(c.bal)} vs ${money(o.target)} at the start${c.bal >= o.target ? ' · on track' : ' · behind'}` };
    case 'development': { const n = squad(c.id).filter(p => Math.floor((g.day - p.dob) / 365.25) <= 21 && p.st.apps + p.st.sub >= 10).length; return { met: n >= o.target ? true : seasonOver() ? false : undefined, text: `${n} of ${o.target}` }; }
    case 'fans': { const fx = Object.values(g.fixtures).filter(f => f.h === c.id && f.played && f.att && g.comps[f.comp]?.kind === 'league'); const avg = fx.length ? fx.reduce((s, f) => s + f.att!, 0) / fx.length : 0; const pc = Math.round(avg / c.cap * 100); return { met: seasonOver() && fx.length ? pc >= o.target : undefined, behind: fx.length > 0 && pc < o.target, text: fx.length ? `${pc}% so far (target ${o.target}%)` : 'No home games yet' }; }
    case 'trophy': { const t = c.trophies.filter(t => t.season === g.season).length; return { met: t >= 1 ? true : seasonOver() ? false : undefined, text: `${t} won` }; }
  }
  return { met: undefined, text: '' };
}
function cupReach(compId: string, clubId: number): number {
  const comp = W.g.comps[compId];
  if (!comp) return 0;
  if (comp.winner === clubId) return 6;
  let r = 0;
  for (const st of comp.stages) {
    const inIt = st.ties?.some(t => t.a === clubId || t.b === clubId) || st.groups?.some(g => g.teams.includes(clubId)) || (st.kind === 'swiss' && comp.teams.includes(clubId));
    if (!inIt) continue;
    const rn = /^Round (\d+)$/.exec(st.name);
    const lvl = /Final/.test(st.name) ? 5 : /Semi/.test(st.name) ? 4 : /Quarter/.test(st.name) ? 3 : /16/.test(st.name) ? 2 : /play-offs/.test(st.name) ? 1.5 : /League phase|Group/.test(st.name) ? 1 : rn && +rn[1] >= 3 ? 1 : 0;
    r = Math.max(r, lvl);
  }
  return r;
}
function eliminated(compId: string, clubId: number): boolean {
  const comp = W.g.comps[compId];
  if (!comp) return true;
  if (comp.done) return comp.winner !== clubId;
  const st = comp.stages[comp.stages.length - 1];
  if (!st || st.kind !== 'ko') return false;
  const inIt = (s: typeof st) => !!s.ties?.some(t => t.a === clubId || t.b === clubId) || !!s.groups?.some(gr => gr.teams.includes(clubId)) || (s.kind === 'swiss' && comp.teams.includes(clubId));
  if (st.ties!.some(t => (t.a === clubId || t.b === clubId))) return st.ties!.some(t => (t.a === clubId || t.b === clubId) && t.winner !== undefined && t.winner !== clubId);
  // not in the current round: out if they played an earlier round, otherwise they have a bye / enter later
  return comp.stages.slice(0, -1).some(inIt);
}
function seasonOver() { return W.g.day >= seasonPlan(W.g.season).lastLeague; }

/** Called after each user match. */
export function afterUserMatch(gd: number, imp: number, expectedDiff: number) {
  const m = W.g.manager;
  const surprise = (gd > 0 ? 1 : gd < 0 ? -1 : 0) - clamp(expectedDiff / 8, -0.8, 0.8);
  m.confBoard = clamp(m.confBoard + surprise * 2.2 * (0.6 + imp), 0, 100);
  m.confFans = clamp(m.confFans + surprise * 3 * (0.6 + imp) + (gd >= 3 ? 1 : 0), 0, 100);
  m.rep = clamp(m.rep + surprise * 0.18 * (0.5 + imp) * (m.rep < 40 ? 1.5 : 1), 1, 99);
  m.xp++;
  const rec = m.history[m.history.length - 1];
  if (rec) { rec.p++; if (gd > 0) rec.w++; else if (gd < 0) rec.l++; else rec.d++; }
}

/** Monthly confidence update & sack check. */
export function monthlyBoard() {
  const g = W.g, m = g.manager;
  if (g.userClub < 0) return;
  const c = g.clubs[g.userClub];
  const lo = m.objectives.find(o => o.id === 'league');
  if (lo) {
    const pos = leaguePos(c.id);
    if (pos) {
      const played = W.g.comps[c.league]?.table?.find(r => r.team === c.id)?.p ?? 0;
      const weight = clamp(played / 15, 0.2, 1);
      const target = 55 + clamp((lo.target - pos) * 5, -45, 35);
      m.confBoard = clamp(m.confBoard + (target - m.confBoard) * 0.25 * weight, 0, 100);
    }
  }
  if (c.bal < 0) m.confBoard = clamp(m.confBoard - 3, 0, 100);
  if (wageBill(c.id) > c.wBudget * 1.05) m.confBoard = clamp(m.confBoard - 2, 0, 100);
  // fans
  const priceRef = c.ticket / Math.max(1, (8 + Math.pow((leagueDef(c.league)?.rep ?? 50) / 100, 2.5) * 45));
  m.confFans = clamp(m.confFans + (c.fanMood - m.confFans) * 0.3 - (priceRef > 1.3 ? 2 : 0), 0, 100);
  // players: average morale of the core squad
  const core = squad(c.id).filter(p => !p.youth).sort((a, b) => a.status - b.status).slice(0, 18);
  m.confPlayers = core.length ? Math.round(core.reduce((s, p) => s + p.morale, 0) / core.length) : 50;
  // sack check
  const patience = g.settings.boardPatience * [1.3, 1, 0.85, 0.7][g.settings.difficulty];
  const tenure = g.day - (m.history[m.history.length - 1]?.from ?? 0);
  if (tenure > 90 && m.confBoard < 12 * (1 / patience) && chance(0.6)) sackUser('The board has lost confidence in your ability to deliver its objectives.');
  else if (m.confBoard < 25 && tenure > 60) msg('A word from the chairman', 'The board are concerned about the direction of the club. Results need to improve quickly.', 'Chairman', { kind: 'board' });
}

export function sackUser(reason: string) {
  const g = W.g, m = g.manager;
  const c = g.clubs[g.userClub];
  if (!c) return;
  const rec = m.history[m.history.length - 1];
  if (rec) rec.to = g.day;
  m.rep = clamp(m.rep - 4, 1, 99);
  news(`${m.name} has been sacked by ${c.name}.`, 'manager');
  msg('You have been sacked', `${reason}\n\nYou are now free to apply for other jobs. Your reputation has taken a hit, but a good run elsewhere will repair it.`, 'Chairman', { kind: 'job' });
  c.mgr = { name: randomName(c.nation).join(' '), rep: clamp(c.rep + rint(-8, 4), 5, 99), since: g.day, nat: c.nation };
  handOverYouthCentre(g.userClub);
  g.userClub = -1; m.unemployedSince = g.day;
}

/** End-of-season review. */
export function seasonReview(): string {
  const g = W.g, m = g.manager;
  if (g.userClub < 0) return '';
  const c = g.clubs[g.userClub];
  let score = 0, wsum = 0;
  const lines: string[] = [];
  for (const o of m.objectives) {
    const pr = objectiveProgress(o);
    const w = { Critical: 4, High: 3, Medium: 2, Low: 1 }[o.importance];
    o.met = !!pr.met;
    score += (o.met ? 1 : -0.7) * w; wsum += w;
    lines.push(`${o.met ? '✅' : '❌'} ${o.text} — ${pr.text}`);
  }
  const r = wsum ? score / wsum : 0;
  m.confBoard = clamp(m.confBoard + r * 25, 0, 100);
  m.rep = clamp(m.rep + r * 4 + (c.rep - m.rep) * 0.05, 1, 99);
  let verdict = r > 0.6 ? 'The board are delighted with your work.' : r > 0.1 ? 'The board are satisfied overall.' : r > -0.4 ? 'The board are disappointed and expect improvement.' : 'The board feel this season was a failure.';
  if (r < -0.5 && m.confBoard < 35) { sackUser('Following a poor season, the board has decided to make a change.'); return verdict; }
  if (r > 0.5) {
    // contract extension + budget boost
    verdict += ' They have increased next season\'s budgets in recognition.';
    c.bal += 0; (c as any).boardBoost = 1.15;
  }
  msg(`Season review ${seasonLabel(g.season)}`, verdict + '\n\n' + lines.join('\n'), 'Chairman', { kind: 'board' });
  return verdict;
}

export function trophyRep(compId: string, clubId: number) {
  const g = W.g;
  const comp = g.comps[compId];
  if (!comp) return;
  const club = g.clubs[clubId];
  const boost = comp.kind === 'league' ? (leagueDef(comp.id)?.rep ?? 50) / 12 : comp.kind === 'cont' ? (comp.id === 'UCL' ? 12 : comp.id === 'LIB' ? 7 : 4) : comp.kind === 'intl' ? 10 : comp.kind === 'playoff' ? 3 : 2;
  club.rep = clamp(club.rep + boost * 0.15, 1, 99);
  if (clubId === g.userClub || g.manager.natJob === clubId) {
    g.manager.rep = clamp(g.manager.rep + boost * 0.45, 1, 99);
    g.manager.trophies.push({ comp: comp.name, season: g.season, club: clubId });
    g.manager.history[g.manager.history.length - 1]?.trophies.push(`${comp.name} ${seasonLabel(g.season)}`);
    g.manager.confBoard = clamp(g.manager.confBoard + 10, 0, 100); g.manager.confFans = clamp(g.manager.confFans + 12, 0, 100);
  }
}

// ---------- job market ----------
export function aiManagerChanges() {
  const g = W.g;
  for (const c of g.clubs) {
    if (c.isNat || c.virtual || c.id === g.userClub || !c.league) continue;
    if (g.vacancies.some(v => v.club === c.id)) continue;
    const pos = leaguePos(c.id);
    if (!pos) continue;
    const n = clubsInLeague(c.league).length;
    const exp = Math.max(1, Math.round(n * (1 - c.rep / 100) * 0.9));
    const bad = pos - exp;
    if (bad > n * 0.35 && chance(0.12)) {
      news(`${c.mgr.name} has been sacked by ${c.name}.`, 'manager');
      g.vacancies.push({ club: c.id, day: g.day });
    }
  }
  // fill old vacancies with AI managers
  g.vacancies = g.vacancies.filter(v => {
    if (g.day - v.day < 21) return true;
    const c = g.clubs[v.club];
    if (c.id === g.userClub) return false;
    c.mgr = { name: randomName(c.nation).join(' '), rep: clamp(Math.round(c.rep + gauss(0, 6)), 5, 99), since: g.day, nat: c.nation };
    news(`${c.name} appoint ${c.mgr.name} as their new manager.`, 'manager');
    return false;
  });
  // headhunting the user
  const m = g.manager;
  const cur = g.userClub >= 0 ? g.clubs[g.userClub] : undefined;
  for (const v of g.vacancies) {
    const c = g.clubs[v.club];
    if ((v as any).asked) continue;
    if (c.rep > m.rep + 12 || (cur && c.rep <= cur.rep)) continue;
    const perf = cur ? (m.confBoard - 50) / 50 : 0;
    if (chance(0.25 + perf * 0.3)) {
      (v as any).asked = true;
      msg(`Approach from ${c.name}`, `${c.name} (${leagueDef(c.league)?.name ?? ''}) would like to discuss their managerial vacancy with you. Club reputation ${Math.round(c.rep)}.`, `${c.name} Chairman`, { kind: 'job', action: 'job', ref: c.id });
    }
  }
}

/** Seed vacancies at the start of a game so the user has choices if they want to wait. */
export function ensureVacancies() {
  const g = W.g;
  if (g.vacancies.length >= 6) return;
  const cands = g.clubs.filter(c => !c.isNat && !c.virtual && c.league && c.id !== g.userClub && !g.vacancies.some(v => v.club === c.id));
  for (let i = 0; i < 4; i++) { const c = pick(cands); g.vacancies.push({ club: c.id, day: g.day }); }
}

export function applyForJob(clubId: number): { ok: boolean; text: string } {
  const g = W.g, m = g.manager, c = g.clubs[clubId];
  const gap = m.rep - c.rep;
  const p = 1 / (1 + Math.exp(-(gap + 12) / 5));
  if (c.isNat && m.rep < 50) return { ok: false, text: `The ${c.name} FA want someone with more experience.` };
  if (rand() < p || (!g.manager.history.length && g.day < 30)) return { ok: true, text: `${c.name} have offered you the job!` };
  return { ok: false, text: `${c.name} have decided to go in a different direction.` };
}

export function takeJob(clubId: number) {
  const g = W.g, m = g.manager, c = g.clubs[clubId];
  if (c.isNat) {
    m.natJob = clubId;
    msg(`Welcome, ${c.name} manager`, `You will lead ${c.name} in international windows alongside your club role.`, `${c.name} FA`, { kind: 'job' });
    return;
  }
  const prev = g.userClub;
  if (prev >= 0) handOverYouthCentre(prev);
  if (prev >= 0) { const rec = m.history[m.history.length - 1]; if (rec) rec.to = g.day; const pc = g.clubs[prev]; pc.mgr = { name: randomName(pc.nation).join(' '), rep: clamp(pc.rep, 5, 99), since: g.day, nat: pc.nation }; }
  g.userClub = clubId; m.unemployedSince = undefined;
  g.vacancies = g.vacancies.filter(v => v.club !== clubId);
  c.mgr = { name: m.name, rep: m.rep, since: g.day, nat: m.nat };
  m.history.push({ club: clubId, from: g.day, p: 0, w: 0, d: 0, l: 0, trophies: [] });
  m.confBoard = 60; m.confFans = 55 + Math.round((m.rep - c.rep) / 3); m.confPlayers = 60;
  c.lineup = undefined; c.subs = undefined;
  setUserBudgets(c);
  if (g.settings.firstWindowFree && !m.history.slice(0, -1).length) c.tBudget = Math.round(c.tBudget * 1.25 / 1e5) * 1e5;
  setObjectives();
  seedYouthCentre(c);
  news(`${c.name} appoint ${m.name} as manager.`, 'manager');
}

// ---------- press conferences ----------
export interface PressQ { q: string; a: { t: string; fx: { morale?: number; fans?: number; board?: number; rep?: number } }[] }
export function pressQuestions(kind: 'pre' | 'post', ctx: { opp: string; result?: 'W' | 'D' | 'L'; big?: boolean }): PressQ[] {
  const qs: PressQ[] = [];
  if (kind === 'pre') {
    qs.push(pick([
      { q: `How do you see the game against ${ctx.opp}?`, a: [{ t: 'We expect to win. Simple as that.', fx: { morale: 3, fans: 2, rep: 0.1 } }, { t: 'They are a good side; we must be at our best.', fx: { morale: 1 } }, { t: 'No pressure on us — we will enjoy it.', fx: { morale: -1, fans: -1 } }] },
      { q: `${ctx.opp}'s manager says your team is beatable. Your reaction?`, a: [{ t: 'Talk is cheap. We will answer on the pitch.', fx: { morale: 4, fans: 3 } }, { t: 'He is entitled to his opinion.', fx: {} }, { t: 'Maybe he is right — we have work to do.', fx: { morale: -3, board: -1 } }] },
      { q: 'Are the players feeling the pressure?', a: [{ t: 'This group thrives under pressure.', fx: { morale: 2 } }, { t: 'Pressure is part of the job.', fx: {} }, { t: 'There is a lot of noise; I am protecting them from it.', fx: { morale: 1, fans: -1 } }] },
    ]));
  } else {
    if (ctx.result === 'W') qs.push({ q: 'A great result today. What pleased you most?', a: [{ t: 'The players were magnificent — all credit to them.', fx: { morale: 4 } }, { t: 'The tactical plan worked perfectly.', fx: { rep: 0.2, morale: 1 } }, { t: 'Good, but we can still improve a lot.', fx: { morale: -1, board: 1 } }] });
    else if (ctx.result === 'L') qs.push({ q: 'A disappointing defeat. What went wrong?', a: [{ t: 'I take full responsibility.', fx: { morale: 3, board: -1 } }, { t: 'Some players were not at the level required.', fx: { morale: -5, fans: 1 } }, { t: 'The referee had a poor game.', fx: { fans: 2, board: -1, rep: -0.2 } }] });
    else qs.push({ q: 'A draw — fair result?', a: [{ t: 'We deserved more.', fx: { morale: 1, fans: 1 } }, { t: 'A fair point.', fx: {} }, { t: 'We have to be more clinical.', fx: { morale: -1 } }] });
  }
  return qs;
}
export function applyPress(fx: PressQ['a'][number]['fx']) {
  const g = W.g, m = g.manager;
  if (fx.morale && g.userClub >= 0) for (const p of squad(g.userClub)) p.morale = clamp(p.morale + fx.morale * (0.6 + rand() * 0.8), 0, 100);
  if (fx.fans) m.confFans = clamp(m.confFans + fx.fans, 0, 100);
  if (fx.board) m.confBoard = clamp(m.confBoard + fx.board, 0, 100);
  if (fx.rep) m.rep = clamp(m.rep + fx.rep, 1, 99);
  m.attrs.media = clamp(m.attrs.media + 0.2, 1, 99);
}

export function playerHappiness(pid: number): { score: number; factors: [string, number][] } {
  const g = W.g, p = g.players[pid];
  const f: [string, number][] = [];
  const expMins = [0.85, 0.7, 0.55, 0.35, 0.15, 0.15, 0.05][p.status] ?? 0.3;
  const club = p.club >= 0 ? g.clubs[p.club] : undefined;
  const leagueGames = club ? (g.comps[club.league]?.table?.find(r => r.team === club.id)?.p ?? 0) : 0;
  const share = leagueGames >= 4 ? p.st.mins / Math.max(1, leagueGames * 90 * 1.3) : expMins;
  f.push(['Playing time', clamp(Math.round((share - expMins) * 60), -25, 15)]);
  const form = club?.form ?? '';
  f.push(['Team form', (form.split('W').length - 1) * 2 - (form.split('L').length - 1) * 2]);
  if (p.wantsAway) f.push(['Wants a move', -15]);
  if (p.promise) f.push([`Promise: ${p.promise.kind}`, g.day > p.promise.due ? -20 : 3]);
  const yl = p.until - g.season - 1;
  if (yl <= 0 && p.status <= 2) f.push(['Contract running down', -5]);
  if (club && club.rep < p.rep - 15) f.push(['Feels too good for the club', -Math.round((p.rep - club.rep - 15) / 2)]);
  if (p.inj) f.push(['Injured', -4]);
  const score = clamp(60 + f.reduce((s, x) => s + x[1], 0), 0, 100);
  return { score, factors: f };
}

/** Weekly morale drift toward happiness for all players. */
export function weeklyMorale() {
  const g = W.g;
  for (const k in g.players) {
    const p = g.players[k];
    if (p.club < 0 || p.school) continue;
    if (!isUserClub(p.club) && rand() > 0.3) continue; // cheaper: AI players updated less often
    const h = playerHappiness(p.id).score;
    p.morale = clamp(p.morale + (h - p.morale) * 0.15, 0, 100);
    p.happy = h;
    if (isUserClub(p.club) && p.morale < 25 && !p.wantsAway && p.h[7] < 60 && chance(0.15)) {
      p.wantsAway = true;
      msg(`${fullName(p)} unhappy`, `${fullName(p)} has told the media he is unhappy at the club and would welcome a move.`, 'Assistant Manager', { kind: 'player', ref: p.id });
    }
  }
}
