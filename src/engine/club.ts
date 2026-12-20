// Club business: finances, budgets, facilities, stadium, marketing, staff and youth intake.
import { Club, Player, Staff, StaffRole } from './types';
import { leagueDef, commercialValue, estRevenue, genStaff, staffWage, assignStatuses, pickNationality } from './world';
import { makePlayer, randomPosition, playerValue, seasonOfDay } from './player';
import { clamp, squad, W, touch, money, fullName, dateOf } from './util';
import { rint, chance, gauss, rand, pick } from './rng';
import { msg, news, wageBill } from './transfers';
import { NATION_BY_CODE } from '../data/nations';
import { worldGems, youthCentreIntake } from './youth';

let staffIdx: Map<number, Staff[]> | null = null, staffTick = -1;
export function clubStaff(clubId: number): Staff[] {
  if (!staffIdx || staffTick !== W.g.day) {
    staffIdx = new Map();
    for (const k in W.g.staff) { const s = W.g.staff[k]; let a = staffIdx.get(s.club); if (!a) { a = []; staffIdx.set(s.club, a); } a.push(s); }
    staffTick = W.g.day;
  }
  return (staffIdx.get(clubId) ?? []).filter(s => s.club === clubId);
}
export function invalidateStaff() { staffIdx = null; }
export function staffQuality(clubId: number, role: StaffRole, key: keyof Staff): number {
  const s = clubStaff(clubId).filter(x => x.role === role || (role === 'COA' && x.role === 'ASS'));
  if (!s.length) return 25;
  const vals = s.map(x => x[key] as number).sort((a, b) => b - a);
  return vals.slice(0, 3).reduce((a, b) => a + b, 0) / Math.min(3, vals.length);
}
export const staffBill = (clubId: number) => clubStaff(clubId).reduce((s, x) => s + x.wage, 0);

/** Weekly running costs: wages. */
export function weeklyFinances() {
  for (const c of W.g.clubs) {
    if (c.isNat) continue;
    const wages = c.virtual ? 0 : wageBill(c.id);
    const staff = c.virtual ? 0 : staffBill(c.id);
    c.bal -= wages + staff; c.fin.wages += wages; c.fin.staff += staff;
  }
}

/** Monthly income & costs: TV, sponsors, merchandise, facilities, youth, scouting, marketing. */
export function monthlyFinances() {
  const g = W.g;
  const month = dateOf(g.day).getUTCMonth();
  for (const c of g.clubs) {
    if (c.isNat || c.virtual) continue;
    const lg = leagueDef(c.league);
    if (lg && month !== 5 && month !== 6) { const tv = lg.tv * 1e6 * 0.75 / 10; c.bal += tv; c.fin.tv += tv; }
    const sp = (c.sponsor.value + c.kitDeal.value) / 12;
    c.bal += sp; c.fin.spons += sp;
    const merch = commercialValue(c.rep) * 0.4 / 12 * (0.7 + 0.6 * c.fanMood / 100) * (1 + c.marketing * 0.06);
    c.bal += merch; c.fin.merch += merch;
    const facCost = (c.fac.train ** 2 + c.fac.medical ** 2) * 3600 + c.cap * 0.6;
    c.bal -= facCost; c.fin.facilities += facCost;
    const youthCost = c.fac.youth ** 2 * 6000;
    c.bal -= youthCost; c.fin.youth += youthCost;
    const mk = marketingCost(c);
    c.bal -= mk; c.fin.marketing += mk;
    const sc = c.fac.recruit ** 2 * 3200;
    c.bal -= sc; c.fin.scouting += sc;
    // general operating costs (matchday operations, admin, travel, insurance)
    const ops = estRevenue(c) * 0.22 / 12;
    c.bal -= ops; c.fin.other -= ops;
    // owners keep struggling clubs afloat / wealthy owners keep spending
    if (c.id !== g.userClub && c.bal < -estRevenue(c) * 0.25) { const inj = estRevenue(c) * 0.3; c.bal += inj; c.fin.other += inj; }
    // cash-rich AI clubs: debt service, dividends and infrastructure soak up surplus cash
    if (c.id !== g.userClub && c.bal > estRevenue(c) * 0.6) {
      const drain = (c.bal - estRevenue(c) * 0.6) * 0.08 + Math.max(0, c.bal - estRevenue(c) * 1.2) * 0.2; c.bal -= drain; c.fin.other -= drain;
      if (chance(0.02)) { const k = pick(['train', 'youth', 'medical', 'recruit'] as (keyof Club['fac'])[]); if (c.fac[k] < 10) c.fac[k]++; }
    }
    if (c.id !== g.userClub && c.bal > estRevenue(c) * 1.2) { c.tBudget = Math.max(c.tBudget, c.bal * 0.5); c.wBudget = Math.round(c.wBudget * 1.03); }
    // fan base drift: success, marketing, stadium size
    const target = c.cap * (0.9 + Math.pow(c.rep / 100, 2) * 2.5) * (1 + c.marketing * 0.04);
    c.fans = Math.round(c.fans + (target - c.fans) * 0.03 + (c.fanMood - 55) * c.fans * 0.0004);
    // building work
    if (c.build && g.day >= c.build.done) completeBuild(c);
    // AI clubs keep transfer budgets in line with balance
    if (c.id !== g.userClub) c.tBudget = Math.max(0, Math.round(Math.min(c.tBudget, Math.max(0, c.bal) * 0.6 + estRevenue(c) * 0.05) / 1e5) * 1e5);
  }
}
export const MARKETING = ['None', 'Local campaign', 'National campaign', 'Global campaign'];
export function marketingCost(c: Club): number { return [0, 25000, 120000, 450000][c.marketing] * (0.5 + c.rep / 100); }

// ---------- budgets ----------
/** Board budgets at the start of a season (user club) */
export function setUserBudgets(c: Club) {
  const rev = estRevenue(c);
  const mult = W.g.settings.budgetMult * [1.3, 1, 0.85, 0.7][W.g.settings.difficulty];
  const wageShare = c.wealthy ? 0.78 : 0.62;
  c.wBudget = Math.round(Math.max(wageBill(c.id) * 1.03, rev * wageShare / 52) / 100) * 100;
  const fromBal = Math.max(0, c.bal) * (c.wealthy ? 0.6 : 0.4);
  c.tBudget = Math.round(Math.max(0, (fromBal + rev * 0.08 * (c.wealthy ? 2 : 1)) * mult) / 1e5) * 1e5;
}

/** Move money between transfer and wage budgets (1 week of wages = 52 / 1 rate). */
export function adjustBudgets(c: Club, toWages: number) {
  // toWages: weekly £ moved into wage budget (negative moves back)
  const annual = toWages * 52;
  if (annual > c.tBudget) return false;
  if (toWages < 0 && c.wBudget + toWages < wageBill(c.id)) return false;
  c.tBudget -= annual; c.wBudget += toWages;
  return true;
}

// ---------- facilities & stadium ----------
export function facilityUpgradeCost(c: Club, key: keyof Club['fac']): number {
  // Priced so a club can afford the next step at its own size (1→2 ≈ £100k, 5→6 ≈ £4.8m, 9→10 ≈ £19m);
  // each level costs much more than the last, so climbing well above your size takes years of saving.
  const lvl = c.fac[key];
  return Math.round(Math.pow(lvl, 2.4) * 100000 / 5e4) * 5e4;
}
/** Days of building work for the next level. */
export function facilityUpgradeDays(c: Club, key: keyof Club['fac']): number { return 90 + c.fac[key] * 25; }
export function startFacilityUpgrade(c: Club, key: keyof Club['fac']): string {
  if (c.build) return 'Building work is already under way.';
  if (c.fac[key] >= 10) return 'Already at the maximum level.';
  const cost = facilityUpgradeCost(c, key);
  if (c.bal < cost) return `The club can't afford ${money(cost)}.`;
  c.bal -= cost; c.fin.facilities += cost;
  c.build = { kind: 'facility', what: key, done: W.g.day + facilityUpgradeDays(c, key), cost };
  return '';
}
export function expansionCost(c: Club, seats: number): number { return Math.round(seats * (2200 + c.rep * 45) / 1e5) * 1e5; }
export function startExpansion(c: Club, seats: number): string {
  if (c.build) return 'Building work is already under way.';
  const cost = expansionCost(c, seats);
  if (c.bal < cost * 0.3) return `The board needs at least ${money(cost * 0.3)} in the bank to start (30% deposit).`;
  c.bal -= cost; c.fin.stadium += cost;
  c.build = { kind: 'expand', what: 'stadium', seats, done: W.g.day + 150 + Math.round(seats / 40), cost };
  return '';
}
function completeBuild(c: Club) {
  const b = c.build!;
  if (b.kind === 'expand') { c.cap += b.seats ?? 0; if (c.id === W.g.userClub) msg('Stadium expansion complete', `${c.stadium} now holds ${c.cap.toLocaleString('en-GB')} fans.`, 'Chairman'); }
  else { const k = b.what as keyof Club['fac']; c.fac[k] = Math.min(10, c.fac[k] + 1); if (c.id === W.g.userClub) msg('Facilities upgraded', `The ${FAC_NAMES[k].toLowerCase()} have been upgraded to level ${c.fac[k]}.`, 'Chairman'); }
  c.build = undefined;
}
export const FAC_NAMES: Record<keyof Club['fac'], string> = { train: 'Training facilities', youth: 'Youth facilities', recruit: 'Youth recruitment', medical: 'Medical & sports science' };

// ---------- sponsorship ----------
export function renewSponsors(c: Club) {
  const season = seasonOfDay(W.g.day);
  const comm = commercialValue(c.rep) * (1 + c.marketing * 0.05);
  if (c.sponsor.until <= season) {
    c.sponsor = { name: c.sponsor.name, value: Math.round(comm * 0.35 * (0.9 + rand() * 0.25)), until: season + rint(2, 4) };
    if (c.id === W.g.userClub) msg('New shirt sponsorship', `A new shirt deal with ${c.sponsor.name} is worth ${money(c.sponsor.value)} a year until ${c.sponsor.until}.`, 'Commercial Director');
  }
  if (c.kitDeal.until <= season) c.kitDeal = { name: c.kitDeal.name, value: Math.round(comm * 0.25 * (0.9 + rand() * 0.25)), until: season + rint(3, 5) };
}

// ---------- staff ----------
export function hireStaff(c: Club, s: Staff): string {
  if (s.club >= 0) return 'Already employed.';
  if (clubStaff(c.id).length >= 22) return 'Staff limit reached.';
  s.club = c.id; s.until = seasonOfDay(W.g.day) + 2; s.wage = staffWage(s);
  invalidateStaff();
  return '';
}
export function fireStaff(s: Staff): number {
  const c = W.g.clubs[s.club];
  const cost = Math.round(s.wage * 26);
  if (c) { c.bal -= cost; c.fin.other -= cost; }
  s.club = -1;
  invalidateStaff();
  return cost;
}
export function staffPool(role?: StaffRole): Staff[] {
  return Object.values(W.g.staff).filter(s => s.club === -1 && (!role || s.role === role)).sort((a, b) => b.rep - a.rep);
}
export function refreshStaffPool() {
  const pool = staffPool();
  if (pool.length < 120) for (let i = 0; i < 40; i++) {
    const role = pick(['COA', 'COA', 'SCO', 'SCO', 'PHY', 'FIT', 'GKC', 'YTH', 'ANA', 'ASS'] as StaffRole[]);
    const s = genStaff(-1, role, rint(25, 88), pick(Object.keys(NATION_BY_CODE)), W.g.day);
    s.until = 0; W.g.staff[s.id] = s;
  }
  invalidateStaff();
}

// ---------- youth intake ----------
export function youthIntake(c: Club): Player[] {
  const g = W.g;
  const yq = c.fac.youth * 2, rec = c.fac.recruit * 2, yr = c.youthRating;   // formulas below work on a 0-20 scale
  const headYouth = c.isNat ? 40 : staffQuality(c.id, 'YTH', 'yth');
  const n = c.virtual ? rint(4, 6) : rint(3, 5) + (rec >= 14 ? 2 : rec >= 9 ? 1 : 0);
  const out: Player[] = [];
  const base = 39.5 + yq * 0.9 + yr * 0.55 + headYouth * 0.05;
  for (let i = 0; i < n; i++) {
    const nat = chance(0.85 - rec * 0.02) ? c.nation : pickNationality(c.nation, 1);
    const pa = clamp(Math.round(gauss(base, 8) + (chance(0.008 + yq * 0.0008) ? rint(8, 16) : 0)), 35, 96);
    const ageY = rint(15, 16);
    const ovr = clamp(Math.round(pa * 0.48 + gauss(0, 4)), 22, 62);
    const p = makePlayer({ nat, age: ageY, ovr, pa, pos: randomPosition(), club: c.id, day: g.day });
    p.youth = !c.virtual; p.wage = c.virtual ? 100 : 150 + Math.round(c.rep * 4); p.until = seasonOfDay(g.day) + 3; p.status = 6;
    p.rep = clamp(Math.round(5 + c.rep * 0.05), 1, 30);
    g.players[p.id] = p; out.push(p);
  }
  touch();
  // keep academies to a sensible size: release the weakest prospects
  const yth = squad(c.id).filter(p => c.virtual ? true : p.youth).sort((a, b) => b.pa - a.pa);
  const cap = c.virtual ? 26 : c.rep >= 75 ? 11 : c.rep >= 55 ? 9 : 7;
  if (c.id !== g.userClub) for (const p of yth.slice(cap)) releaseYouth(p);
  touch();
  return out;
}

/** A released academy player: decent prospects hit the free-agent market, the rest drop out of the professional game. */
function releaseYouth(p: Player) {
  if (p.pa < 60 || p.ovr < 38) { delete W.g.players[p.id]; return; }
  p.club = -1; p.wage = 0; p.until = 0; p.youth = false; p.joined = W.g.day;
}
/** Annual intake for every club (in March). */
export function worldYouthIntake() {
  const g = W.g;
  let userKids: Player[] = [];
  const all: Player[] = [];
  for (const c of g.clubs) {
    if (c.isNat) continue;
    const kids = youthIntake(c);
    all.push(...kids);
    if (c.id === g.userClub) userKids = kids;
  }
  worldGems(all);
  userKids = userKids.map(p => g.players[p.id]).filter(Boolean);
  const school = g.userClub >= 0 ? youthCentreIntake(g.clubs[g.userClub]) : [];
  if (userKids.length) {
    const best = userKids.slice().sort((a, b) => b.pa - a.pa)[0];
    const hy = staffQuality(g.userClub, 'YTH', 'jP');
    const stars = (p: Player) => '★'.repeat(clamp(Math.round((p.pa - 30 + gauss(0, (100 - hy) / 12)) / 13), 1, 5));
    msg('Youth intake day', `${userKids.length} youngsters have joined the academy. Your Head of Youth Development picks out ${fullName(best)} (${best.best}) as the standout prospect.${best.gem ? ' He believes the boy is a once-in-a-generation talent.' : ''}\n\n` + userKids.map(p => `• ${fullName(p)} – ${p.best}, ${stars(p)} potential`).join('\n')
      + (school.length ? `\n\nAlso joining the youth centre (too young to sign yet):\n` + school.map(p => `• ${fullName(p)} (${Math.floor((g.day - p.dob) / 365.25)}) – ${p.best}, ${stars(p)} potential`).join('\n') : ''), 'Head of Youth Development', { kind: 'youth' });
  }
  news('Youth intake day: clubs around the world unveil their new academy talents.', 'club');
}

/** Promote youth players who are good enough / tidy squads (AI, at season end). */
export function aiSquadTidy(c: Club) {
  const ps = squad(c.id);
  const lvl = 40 + c.rep * 0.47;
  for (const p of ps) {
    if (!p.youth) continue;
    const ag = Math.floor((W.g.day - p.dob) / 365.25);
    if (ag >= 18 && (p.pa >= lvl - 6 || p.ovr >= lvl - 14)) { p.youth = false; p.status = 5; continue; }
    if (ag >= 19 || (ag >= 18 && p.pa < lvl - 12)) releaseYouth(p);
  }
  if (c.virtual) {
    const all = squad(c.id).slice().sort((a, b) => b.ovr - a.ovr);
    for (const p of all.slice(26)) releaseYouth(p);
  }
  // release excess seniors
  const seniors = squad(c.id).filter(p => !p.youth && !p.loan).sort((a, b) => a.ovr - b.ovr);
  while (seniors.length > 30) { const p = seniors.shift()!; p.club = -1; p.wage = 0; p.until = 0; }
  touch();
  assignStatuses(c.id);
}

export function clubValueSummary(c: Club) {
  const ps = squad(c.id);
  return { players: ps.length, value: ps.reduce((s, p) => s + playerValue(p, W.g.day), 0), wages: wageBill(c.id), staff: staffBill(c.id) };
}
export { news };
