// Youth centre: schoolboys (13-15) the user's club brings in and develops until they can sign at 16,
// youth scouting trips that find schoolboy talent abroad, and the rare generational talents ("gems").
import { Club, Player, Pos, YouthFind } from './types';
import { makePlayer, randomPosition, seasonOfDay } from './player';
import { staffQuality } from './club';
import { pickNationality } from './world';
import { W, clamp, touch, money, fullName, shortName, age, fmtDate, squad, isUserClub } from './util';
import { rint, chance, gauss, pick, rand } from './rng';
import { msg, news } from './transfers';
import { NATION_BY_CODE } from '../data/nations';

export const SIGN_AGE = 16;
/** Days a schoolboy waits for a contract after turning 16 before he signs elsewhere. */
export const SIGN_WINDOW = 45;

/** Places in the youth centre grow with the youth facilities (1-10). */
export function youthCentreCap(c: Club): number { return 4 + c.fac.youth; }

export function schoolboys(clubId: number): Player[] {
  const out: Player[] = [];
  const ps = W.g.players;
  for (const k in ps) { const p = ps[k]; if (p.school && p.club === clubId) out.push(p); }
  return out.sort((a, b) => a.dob - b.dob);
}

/** Head of Youth Development's eye for talent, 0-99. */
function youthEye(clubId: number): number { return clubId >= 0 ? staffQuality(clubId, 'YTH', 'jP') : 40; }
function scoutEye(clubId: number): number { return clubId >= 0 ? staffQuality(clubId, 'SCO', 'jP') : 40; }

/** Potential as the club's youth staff see it: exact for a top coach, a range otherwise. */
export function youthPotView(p: { pa: number; id: number }, clubId = W.g.userClub): [number, number] {
  const w = Math.round((100 - youthEye(clubId)) / 9);
  const off = (p.id % 5) - 2;
  return [clamp(p.pa - w + off, 30, 99), clamp(p.pa + w + off, 30, 99)];
}

/** Rough current ability for a boy of this age and potential. */
function ovrForAge(ageY: number, pa: number, gem: boolean): number {
  const share = ageY <= 13 ? 0.36 : ageY === 14 ? 0.4 : ageY === 15 ? 0.45 : 0.5;
  return clamp(Math.round(pa * share + (gem ? rint(4, 10) : 0) + gauss(0, 3)), 20, 70);
}

function newSchoolboy(c: Club, o: { nat: string; age: number; pa: number; ovr: number; pos: Pos; gem?: boolean; fn?: string; ln?: string }): Player {
  const g = W.g;
  const p = makePlayer({ nat: o.nat, age: o.age, ovr: o.ovr, pa: o.pa, pos: o.pos, club: c.id, day: g.day, fn: o.fn, ln: o.ln });
  p.pa = Math.max(p.ovr, o.pa);
  p.school = true; p.youth = true; p.wage = 0; p.status = 6;
  p.until = seasonOfDay(g.day) + 10;
  p.rep = clamp(Math.round(3 + c.rep * 0.04), 1, 20);
  if (o.gem) p.gem = true;
  p.prog = [[g.day, p.ovr]];
  g.players[p.id] = p;
  touch();
  return p;
}

/** Potential for a boy from a club's own catchment: driven by youth facilities, youth rating and staff. */
function catchmentPa(c: Club): { pa: number; gem: boolean } {
  const yq = c.fac.youth * 2, yr = c.youthRating;
  const base = 39.5 + yq * 0.9 + yr * 0.55 + youthEye(c.id) * 0.05;
  const gem = chance(0.012 + c.fac.youth * 0.004);
  return { pa: clamp(Math.round(gem ? rint(88, 99) : gauss(base, 8)), 35, 99), gem };
}

/** Annual intake (March) for the user's club: schoolboys join the youth centre while there is room. */
export function youthCentreIntake(c: Club): Player[] {
  const room = youthCentreCap(c) - schoolboys(c.id).length;
  const n = Math.min(room, rint(1, 2) + (c.fac.youth >= 7 ? 1 : 0));
  const out: Player[] = [];
  for (let i = 0; i < n; i++) {
    const { pa, gem } = catchmentPa(c);
    const ageY = rint(13, 14);
    out.push(newSchoolboy(c, { nat: chance(0.9) ? c.nation : pickNationality(c.nation, 1), age: ageY, pa, ovr: ovrForAge(ageY, pa, gem), pos: randomPosition(), gem }));
  }
  return out;
}

// ---------- youth scouting trips ----------
export function youthScoutDays(): number {
  const q = W.g.userClub >= 0 ? staffQuality(W.g.userClub, 'SCO', 'jA') : 40;
  return clamp(Math.round(40 - q / 4), 14, 40);
}
export function youthScoutCost(nation: string): number {
  const c = W.g.clubs[W.g.userClub];
  return nation === c.nation ? 15000 : 40000;
}
export function startYouthScouting(nation: string): string {
  const g = W.g;
  if (g.userClub < 0) return 'You need a club.';
  if (g.youthScout) return 'Your youth scouts are already on a trip.';
  const c = g.clubs[g.userClub];
  const cost = youthScoutCost(nation);
  if (c.bal < cost) return `The club can't afford the ${money(cost)} trip.`;
  c.bal -= cost; c.fin.scouting += cost;
  g.youthScout = { nation, done: g.day + youthScoutDays() };
  touch();
  return '';
}

/** Talent pool of a nation, from its national team strength. */
function nationTalent(nation: string): number {
  const elo = W.g.natElo[nation] ?? 1500;
  return clamp((elo - 1450) / 40, -4, 17);
}
function scoutFinds(nation: string): YouthFind[] {
  const g = W.g;
  const eye = scoutEye(g.userClub);
  const n = rint(3, 4) + (eye >= 70 ? 1 : 0);
  const base = 50 + nationTalent(nation) + eye * 0.13;
  const out: YouthFind[] = [];
  for (let i = 0; i < n; i++) {
    const gem = chance(0.02 + eye * 0.0006 + Math.max(0, nationTalent(nation)) * 0.002);
    const pa = clamp(Math.round(gem ? rint(89, 99) : gauss(base, 9)), 40, 99);
    const ageY = rint(13, 15);
    const p = makePlayer({ nat: nation, age: ageY, ovr: ovrForAge(ageY, pa, gem), pa, pos: randomPosition(), club: -1, day: g.day });
    const fee = Math.max(20000, Math.round(Math.pow(Math.max(0, pa - 50), 2) * 350 * (ageY >= 15 ? 1.4 : 1) / 10000) * 10000);
    out.push({ id: p.id, fn: p.fn, ln: p.ln, nat: nation, age: ageY, pos: p.best, ovr: p.ovr, pa, gem, fee, found: g.day, expires: g.day + 30 });
  }
  return out.sort((a, b) => b.pa - a.pa);
}
export function recruitFind(id: number): string {
  const g = W.g;
  const f = g.youthFinds.find(x => x.id === id);
  if (!f || g.day > f.expires) return 'He is no longer available.';
  const c = g.clubs[g.userClub];
  if (schoolboys(c.id).length >= youthCentreCap(c)) return `The youth centre is full (${youthCentreCap(c)} places). Upgrade the youth facilities or release a boy to make room.`;
  if (c.tBudget < f.fee) return `His compensation (${money(f.fee)}) is more than your transfer budget.`;
  c.tBudget -= f.fee; c.bal -= f.fee; c.fin.transOut += f.fee;
  const p = newSchoolboy(c, { nat: f.nat, age: f.age, pa: f.pa, ovr: f.ovr, pos: f.pos, gem: f.gem, fn: f.fn, ln: f.ln });
  g.youthFinds = g.youthFinds.filter(x => x.id !== id);
  return `${fullName(p)} (${age(p)}) has joined your youth centre.`;
}

// ---------- signing and releasing ----------
export function signSchoolboy(pid: number): string {
  const g = W.g, p = g.players[pid];
  if (!p?.school || !isUserClub(p.club)) return 'Not possible.';
  if (age(p) < SIGN_AGE) return `${shortName(p)} can sign a professional contract once he turns ${SIGN_AGE}.`;
  const c = g.clubs[g.userClub];
  p.school = false; p.youth = true; p.signBy = undefined;
  p.wage = 150 + Math.round(c.rep * 4) + (p.gem ? 1500 : 0);
  p.until = seasonOfDay(g.day) + 3; p.status = 6;
  p.morale = clamp(p.morale + 10, 0, 100);
  for (const m of g.inbox) if (m.action === 'youthsign' && m.ref === pid) m.done = true;
  touch();
  return `${fullName(p)} has signed his first professional contract and joins the academy.`;
}
export function releaseSchoolboy(pid: number): string {
  const g = W.g, p = g.players[pid];
  if (!p?.school || !isUserClub(p.club)) return 'Not possible.';
  for (const m of g.inbox) if (m.action === 'youthsign' && m.ref === pid) m.done = true;
  const name = fullName(p);
  delete g.players[pid];
  touch();
  return `${name} has left the youth centre.`;
}
/** A boy the club didn't sign in time joins another academy. */
function leaveForRival(p: Player) {
  const g = W.g;
  const rivals = g.clubs.filter(c => !c.isNat && !c.virtual && c.id !== g.userClub && c.nation === g.clubs[p.club].nation && c.fac.youth >= 5);
  const to = rivals.length ? rivals.reduce((a, b) => (b.fac.youth + rand() * 3 > a.fac.youth + rand() * 3 ? b : a)) : undefined;
  for (const m of g.inbox) if (m.action === 'youthsign' && m.ref === p.id) m.done = true;
  msg(`${shortName(p)} has left`, `${fullName(p)} wasn't offered a contract in time and has ${to ? `signed for ${to.name}'s academy` : 'left the youth centre'}.`, 'Head of Youth Development', { kind: 'youth' });
  if (!to) { delete g.players[p.id]; return; }
  p.school = false; p.youth = true; p.club = to.id; p.signBy = undefined; p.until = seasonOfDay(g.day) + 3; p.wage = 150 + Math.round(to.rep * 4); p.joined = g.day;
}

/** Daily upkeep: birthdays, sign-by deadlines, scouting trips. */
export function youthCentreDaily() {
  const g = W.g;
  if (g.userClub < 0) return;
  for (const p of schoolboys(g.userClub)) {
    if (age(p) >= SIGN_AGE && p.signBy === undefined) {
      p.signBy = g.day + SIGN_WINDOW;
      msg(`${shortName(p)} can now turn professional`, `${fullName(p)} (${p.best}) has turned ${SIGN_AGE}. Offer him his first professional contract by ${fmtDate(p.signBy)}, or he will sign for another club.`, 'Head of Youth Development', { kind: 'youth', action: 'youthsign', ref: p.id });
    } else if (p.signBy !== undefined && g.day > p.signBy) leaveForRival(p);
  }
  if (g.youthScout && g.day >= g.youthScout.done) {
    const nation = g.youthScout.nation;
    g.youthScout = undefined;
    const finds = scoutFinds(nation);
    g.youthFinds = g.youthFinds.filter(f => g.day <= f.expires).concat(finds);
    const nm = NATION_BY_CODE[nation]?.name ?? nation;
    msg(`Youth scouting report: ${nm}`, `Your scouts are back from ${nm} with ${finds.length} schoolboys worth a look. They can be recruited from the Youth centre for the next 30 days.`, 'Chief Scout', { kind: 'scout' });
  }
  if (g.youthFinds.length && g.youthFinds.some(f => g.day > f.expires)) g.youthFinds = g.youthFinds.filter(f => g.day <= f.expires);
}

// ---------- generational talents ----------
/**
 * Each year a handful of wonderkids appear around the world, and very occasionally a prodigy who is
 * already among the best at 16-17. Clubs with better youth set-ups are more likely to produce them.
 */
export function worldGems(newKids: Player[]) {
  const g = W.g;
  if (!newKids.length) return;
  const weight = (p: Player) => { if (p.club < 0) return 0; const c = g.clubs[p.club]; return c && !c.virtual ? Math.pow(c.fac.youth, 2) * (1 + Math.max(0, nationTalent(p.nat)) / 10) : 0.5; };
  const total = newKids.reduce((s, p) => s + weight(p), 0);
  const draw = () => { let r = rand() * total; for (const p of newKids) { r -= weight(p); if (r <= 0) return p; } return newKids[newKids.length - 1]; };
  const wonder = rint(5, 9), prodigies = chance(0.8) ? rint(1, 2) : 0;
  for (let i = 0; i < wonder + prodigies; i++) {
    const kid = draw();
    if (!kid || kid.gem || !g.players[kid.id]) continue;
    const prodigy = i >= wonder;
    const pa = prodigy ? rint(94, 99) : rint(89, 97);
    const ageY = prodigy ? rint(16, 17) : age(kid);
    const ovr = prodigy ? rint(74, 82) : clamp(Math.round(pa * 0.55 + rint(0, 8)), 40, 70);
    const club = kid.club;
    const np = makePlayer({ nat: kid.nat, age: ageY, ovr, pa, pos: kid.best, club, day: g.day, fn: kid.fn, ln: kid.ln });
    np.id = kid.id; np.youth = !prodigy && kid.youth; np.status = prodigy ? 1 : 5; np.gem = true;
    np.wage = prodigy ? Math.max(kid.wage, 15000) : kid.wage; np.until = kid.until; np.pa = Math.max(np.pa, pa);
    np.prog = [[g.day, np.ovr]];
    g.players[kid.id] = np;
    if (prodigy) news(`${fullName(np)}, only ${ageY}, is being talked about as a future Ballon d'Or winner after breaking into ${g.clubs[club]?.name ?? 'senior football'}.`, 'club');
  }
  touch();
}

/** When the manager leaves, the old club's schoolboys move into its normal academy (AI clubs don't run a youth centre). */
export function handOverYouthCentre(clubId: number) {
  const g = W.g;
  for (const p of schoolboys(clubId)) {
    p.school = false; p.signBy = undefined; p.youth = true;
    p.until = seasonOfDay(g.day) + 3; p.wage = 150 + Math.round(g.clubs[clubId].rep * 4);
  }
  for (const m of g.inbox) if (m.action === 'youthsign') m.done = true;
  g.youthScout = undefined; g.youthFinds = [];
  touch();
}
/** A new manager finds a few boys already in the youth centre. */
export function seedYouthCentre(c: Club) {
  if (schoolboys(c.id).length) return;
  const n = Math.min(youthCentreCap(c), rint(2, 3) + Math.floor(c.fac.youth / 4));
  for (let i = 0; i < n; i++) {
    const { pa: pa0, gem } = catchmentPa(c);
    const pa = i === 0 && !gem ? clamp(pa0 + rint(6, 14), 35, 95) : pa0;   // staff point out at least one real prospect
    const ageY = rint(13, 15);
    newSchoolboy(c, { nat: chance(0.9) ? c.nation : pickNationality(c.nation, 1), age: ageY, pa, ovr: ovrForAge(ageY, pa, gem), pos: randomPosition(), gem });
  }
}
