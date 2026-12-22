// Scouting knowledge, scout reports and pre-match opposition insight.
import { A, ATTRS, Fixture, Player, ScoutReport, Tactic } from './types';
import { abilityAt, FORMATIONS, keyAttrs } from './positions';
import { bestXI, clubStrength, nationSquad } from './team';
import { staffQuality, clubStaff } from './club';
import { askingPrice, wageDemand, interest, msg } from './transfers';
import { personality, shortPersonalityDesc } from './player';
import { clamp, squad, W, shortName, fullName, money, age, isUserClub } from './util';
import { gauss, rint, pick, weightedPick, rand } from './rng';
import { STYLES } from './matchday';
import { NATION_BY_CODE } from '../data/nations';

export function knowledge(pid: number): number {
  const g = W.g, p = g.players[pid];
  if (!p) return 0;
  if (isUserClub(p.club) && g.userClub >= 0) return 100;
  if (p.loan && p.loan.from === g.userClub) return 100;
  const k = g.scouting.knowledge[pid] ?? 0;
  const c = g.userClub >= 0 ? g.clubs[g.userClub] : undefined;
  let base = 10;
  if (c && p.club >= 0 && g.clubs[p.club]?.league === c.league) base = 35;
  if (c && p.nat === c.nation) base += 10;
  base += Math.min(30, p.rep / 3);
  return clamp(Math.max(k, base), 0, 100);
}

/** Masked attribute value for display, e.g. "72" or "66-78". */
export function attrView(p: Player, i: number): { lo: number; hi: number; exact: boolean } {
  const k = knowledge(p.id);
  const v = p.a[i];
  if (k >= 90) return { lo: v, hi: v, exact: true };
  const w = Math.round((100 - k) / 9);
  const off = ((p.id * 7 + i * 13) % (w + 1)) - Math.floor(w / 2);
  const lo = clamp(v - w + off, 1, 99), hi = clamp(v + w + off, 1, 99);
  return { lo: Math.min(lo, v), hi: Math.max(hi, v), exact: false };
}
export function ovrView(p: Player): string {
  const k = knowledge(p.id);
  if (k >= 90) return String(p.ovr);
  const w = Math.round((100 - k) / 12);
  return `${clamp(p.ovr - w, 1, 99)}-${clamp(p.ovr + w, 1, 99)}`;
}
export function paView(p: Player): string {
  const k = knowledge(p.id);
  const yq = W.g.userClub >= 0 ? staffQuality(W.g.userClub, 'SCO', 'jP') : 40;
  const w = Math.round((100 - k) / 7 + (100 - yq) / 12);
  const off = (p.id % 5) - 2;
  return w <= 1 ? String(p.pa) : `${clamp(p.pa - w + off, p.ovr, 99)}-${clamp(p.pa + w + off, p.ovr, 99)}`;
}
export function stars(v: number): number { return clamp(Math.round((v - 35) / 12 * 2) / 2, 0.5, 5); }

export function scoutDays(): number {
  const q = W.g.userClub >= 0 ? staffQuality(W.g.userClub, 'SCO', 'jA') : 40;
  return clamp(Math.round(16 - q / 9), 4, 16);
}

export function assignScout(pid: number) {
  const g = W.g;
  if (g.scouting.assignments.some(a => a.kind === 'player' && a.target === pid)) return;
  const scouts = clubStaff(g.userClub).filter(s => s.role === 'SCO');
  g.scouting.assignments.push({ id: g.nextId++, kind: 'player', target: pid, staff: scouts[0]?.id ?? -1, until: g.day + scoutDays() });
}
export function assignRegion(nation: string, maxAge: number) {
  const g = W.g;
  g.scouting.assignments.push({ id: g.nextId++, kind: 'region', target: `${nation}|${maxAge}`, staff: -1, until: g.day + 30 });
}

export function makeReport(pid: number): ScoutReport {
  const g = W.g, p = g.players[pid];
  const jA = W.g.userClub >= 0 ? staffQuality(g.userClub, 'SCO', 'jA') : 40;
  const jP = W.g.userClub >= 0 ? staffQuality(g.userClub, 'SCO', 'jP') : 40;
  const know = clamp(Math.max(g.scouting.knowledge[pid] ?? 0, 55 + jA * 0.45), 0, 98);
  g.scouting.knowledge[pid] = know;
  const errO = (100 - jA) / 14, errP = (100 - jP) / 9;
  const eo = Math.round(p.ovr + gauss(0, errO * 0.5)), ep = Math.round(p.pa + gauss(0, errP * 0.5));
  const myLvl = g.userClub >= 0 ? clubStrength(g.userClub) : 60;
  const val = Math.max(eo, (eo + ep) / 2 - (age(p) > 24 ? 3 : 0));
  const grade = val >= myLvl + 6 ? 'A+' : val >= myLvl + 3 ? 'A' : val >= myLvl ? 'B' : val >= myLvl - 4 ? 'C' : val >= myLvl - 8 ? 'D' : 'E';
  const kas = keyAttrs(p.best);
  const strengths = kas.filter(k => p.a[A[k]] >= p.ovr + 3).slice(0, 3).map(k => ATTRS[A[k]][1]);
  const weak = kas.filter(k => p.a[A[k]] <= p.ovr - 6).slice(0, 2).map(k => ATTRS[A[k]][1]);
  const notes: string[] = [];
  notes.push(`${personality(p)} personality.`);
  if (strengths.length) notes.push(`Strengths: ${strengths.join(', ')}.`);
  if (weak.length) notes.push(`Weaknesses: ${weak.join(', ')}.`);
  notes.push(...shortPersonalityDesc(p).slice(0, 3).map(s => s + '.'));
  if (p.club >= 0 && g.userClub >= 0) { const it = interest(p, g.userClub); notes.push(it.ok ? 'Would be open to joining us.' : `Unlikely to join: ${it.why.toLowerCase()}.`); }
  const r: ScoutReport = {
    player: pid, day: g.day, knowledge: know, ovrLo: Math.round(eo - errO), ovrHi: Math.round(eo + errO), paLo: Math.round(Math.max(eo, ep - errP)), paHi: Math.round(ep + errP),
    grade, notes, fee: p.club >= 0 ? askingPrice(p, g.userClub) : 0, wage: g.userClub >= 0 ? wageDemand(p, g.userClub) : 0,
  };
  g.scouting.reports[pid] = r;
  return r;
}

export function processScouting() {
  const g = W.g;
  const done = g.scouting.assignments.filter(a => g.day >= a.until);
  g.scouting.assignments = g.scouting.assignments.filter(a => g.day < a.until);
  for (const a of done) {
    if (a.kind === 'player') {
      const p = g.players[a.target as number];
      if (!p) continue;
      const r = makeReport(p.id);
      msg(`Scout report: ${fullName(p)}`, `Grade ${r.grade}. Current ability ${r.ovrLo}-${r.ovrHi}, potential ${r.paLo}-${r.paHi}.\n${r.notes.join(' ')}\nEstimated fee ${money(r.fee)}, wage ~${money(r.wage)}/wk.`, 'Chief Scout', { kind: 'scout', ref: p.id });
    } else if (a.kind === 'region') {
      const [nat, maxAge] = String(a.target).split('|');
      const cands = Object.values(g.players).filter(p => p.nat === nat && age(p) <= +maxAge && !isUserClub(p.club) && !W.g.clubs[p.club]?.isNat);
      const picks: Player[] = [];
      for (let i = 0; i < 8 && cands.length; i++) {
        const p = weightedPick(cands, x => Math.pow(Math.max(1, x.pa - 40), 2) * (picks.includes(x) ? 0 : 1));
        if (!picks.includes(p)) picks.push(p);
      }
      for (const p of picks) makeReport(p.id);
      msg(`Scouting trip: ${NATION_BY_CODE[nat]?.name ?? nat}`, `Your scouts have filed reports on ${picks.length} players:\n` + picks.map(p => `• ${fullName(p)} (${age(p)}, ${p.best}) – grade ${g.scouting.reports[p.id].grade}`).join('\n'), 'Chief Scout', { kind: 'scout' });
    }
  }
}

// ---------- opposition insight ----------
export interface Insight {
  opp: number; formation: string; style: string; form: string; keyPlayers: { id: number; note: string }[];
  units: { name: string; us: number; them: number }[]; notes: string[]; suggestion: Tactic; suggestionWhy: string[]; strengthUs: number; strengthThem: number;
}
function unitsFor(clubId: number) {
  const c = W.g.clubs[clubId];
  const ps = c.isNat ? nationSquad(c.isNat) : squad(clubId);
  const sel = bestXI(ps, c.tactic.formation, true, 0);
  const slots = FORMATIONS[c.tactic.formation];
  let att = 0, mid = 0, def = 0, pace = 0, aer = 0, gk = 0, n = 0, wide = 0, dpace = 0, dn = 0;
  sel.xi.forEach((id, i) => {
    const p = W.g.players[id]; if (!p) return;
    const s = slots[i];
    const r = abilityAt(p.a, s.pos);
    if (s.pos === 'GK') { gk = r; return; }
    if (s.y >= 60) { att += r; pace += (p.a[A.pac] + p.a[A.acc]) / 2; n++; }
    else if (s.y >= 34) mid += r; else { def += r; dpace += (p.a[A.pac] + p.a[A.acc]) / 2; dn++; aer += (p.a[A.hea] + p.a[A.jum]) / 2; }
    if (s.x < 25 || s.x > 75) wide += (p.a[A.cro] + p.a[A.dri]) / 2;
  });
  const cnt = (f: (y: number) => boolean) => slots.filter(s => s.pos !== 'GK' && f(s.y)).length || 1;
  return { att: att / cnt(y => y >= 60), mid: mid / cnt(y => y >= 34 && y < 60), def: def / cnt(y => y < 34), midN: cnt(y => y >= 34 && y < 60), pace: n ? pace / n : 60, dpace: dn ? dpace / dn : 60, aer: dn ? aer / dn : 60, gk, wide, xi: sel.xi };
}

export function insight(f: Fixture): Insight {
  const g = W.g, me = (f.h === g.userClub || f.a === g.userClub) ? g.userClub : (g.manager.natJob ?? g.userClub);
  const opp = f.h === me ? f.a : f.h;
  const oc = g.clubs[opp];
  const ana = g.userClub >= 0 ? Math.max(staffQuality(g.userClub, 'ANA', 'tac'), staffQuality(g.userClub, 'ASS', 'tac')) : 50;
  const noise = () => gauss(0, (100 - ana) / 25);
  const U = unitsFor(me), O = unitsFor(opp);
  const style = Object.entries(STYLES).find(([, t]) => t.press === oc.tactic.press && t.passing === oc.tactic.passing)?.[0] ?? 'Balanced';
  const notes: string[] = [];
  const why: string[] = [];
  const sug: Tactic = { ...g.clubs[me].tactic };
  const strengthUs = clubStrength(me), strengthThem = clubStrength(opp) + noise();
  const diff = strengthUs - strengthThem + (f.h === me ? 2 : -2);
  if (diff > 6) { notes.push(`We are clear favourites (squad rating ${strengthUs.toFixed(0)} v ${strengthThem.toFixed(0)}).`); sug.mentality = Math.max(sug.mentality, 3); why.push('Be positive: we are the stronger side.'); }
  else if (diff < -6) { notes.push(`${oc.name} are stronger on paper (${strengthThem.toFixed(0)} v ${strengthUs.toFixed(0)}).`); sug.mentality = Math.min(sug.mentality, 1); sug.counter = true; why.push('Stay compact and counter: they are the stronger side.'); }
  else notes.push('An evenly matched game on paper.');
  if (U.pace - O.dpace > 6 + noise()) { notes.push(`Their back line lacks pace (≈${Math.round(O.dpace)}) compared with our forwards (≈${Math.round(U.pace)}).`); sug.passing = 2; sug.tempo = 2; why.push('Play direct balls in behind their slow defence.'); }
  if (O.pace - U.dpace > 6 + noise()) { notes.push('Their forwards are quick — a high line is risky.'); sug.line = 0; why.push('Drop the defensive line to deny space in behind.'); }
  if (O.midN > U.midN && O.mid > U.mid - 2) { notes.push(`They pack the midfield (${O.midN} v ${U.midN}).`); why.push('Consider an extra midfielder, or go direct to bypass their midfield.'); if (sug.passing < 2) sug.passing = 2; }
  if (U.mid - O.mid > 5) { notes.push('We should control midfield.'); sug.passing = 0; sug.press = 2; why.push('Keep the ball and press high to pin them back.'); }
  if (O.aer < 62 && U.wide > 120) { notes.push('They are vulnerable in the air.'); sug.width = 2; why.push('Get wide and put crosses in.'); }
  if (oc.tactic.press === 2) { notes.push(`${oc.name} press high and aggressively.`); why.push('Mix in direct passing to play through their press.'); }
  if (oc.tactic.counter) notes.push('They like to sit deep and hit on the counter.');
  const formChars = oc.form.split('').slice(-5).join(' ');
  const keys = O.xi.map(id => g.players[id]).filter(Boolean).sort((a, b) => b.ovr - a.ovr).slice(0, 3).map(p => ({ id: p.id, note: [p.best, p.st.gls ? p.st.gls + ' goals' : '', p.st.apps ? (p.st.rat / Math.max(1, p.st.apps + p.st.sub) / 10).toFixed(2) + ' avg' : ''].filter(Boolean).join(', ') }));
  return {
    opp, formation: oc.tactic.formation, style, form: formChars, keyPlayers: keys,
    units: [{ name: 'Attack', us: Math.round(U.att), them: Math.round(O.att + noise()) }, { name: 'Midfield', us: Math.round(U.mid), them: Math.round(O.mid + noise()) }, { name: 'Defence', us: Math.round(U.def), them: Math.round(O.def + noise()) }, { name: 'Goalkeeper', us: Math.round(U.gk), them: Math.round(O.gk + noise()) }, { name: 'Pace (forwards)', us: Math.round(U.pace), them: Math.round(O.pace) }],
    notes, suggestion: sug, suggestionWhy: why, strengthUs, strengthThem,
  };
}

export { shortName, rint, pick, rand };
