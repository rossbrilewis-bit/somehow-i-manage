// Development context shared by weekly training, plus forecasts of how a player will develop.
import type { Club, Player } from './types';
import { W, isUserClub, dayOf } from './util';
import { staffQuality } from './club';
import { growthPerYearAt, growthFactor, declineFactor, seasonOfDay, type DevContext } from './player';
import { paView } from './scouting';
import { youthPotView } from './youth';

export interface ClubDev { train: number; coach: number; youthCoach: number; games: number }

type StaffQ = (clubId: number, role: 'COA' | 'YTH', key: 'coa' | 'yth') => number;
const q3: StaffQ = (clubId, role, key) => staffQuality(clubId, role, key);

/** Club-level development inputs (facilities, coaches, league games played). */
export function clubDev(c: Club, q: StaffQ = q3): ClubDev {
  const g = W.g;
  if (c.virtual) return { train: 0.4, coach: 0.4, youthCoach: 0.4, games: 0 };
  const games = g.comps[c.league]?.table?.find(r => r.team === c.id)?.p ?? 0;
  return { train: c.fac.train / 10, coach: q(c.id, 'COA', 'coa') / 99, youthCoach: q(c.id, 'YTH', 'yth') / 99, games };
}

/** Share of available minutes a player is getting (or is expected to get early in the season). */
export function minutesShare(p: Player, x: ClubDev, virtual = false): number {
  const share = virtual ? 0.6 : x.games >= 4 ? p.st.mins / (x.games * 90 * 1.25) : Math.max(0.1, 0.8 - p.status * 0.12);
  return p.youth ? Math.max(0.35, share) : share;
}

/** The weekly development context for a player at his current club. */
export function playerDev(p: Player, x: ClubDev, share?: number): DevContext {
  if (p.club < 0) return { train: 0.25, coach: 0.25, intensity: 1, minutesShare: 0 };
  const c = W.g.clubs[p.club];
  const train = p.youth ? (c.virtual ? x.train : (c.fac.train + c.fac.youth * 1.5) / 25) : x.train;
  return { train, coach: x.coach, youthCoach: x.youthCoach, intensity: isUserClub(p.club) ? W.g.training.intensity : 1, minutesShare: share ?? minutesShare(p, x, c.virtual) };
}

/** What the user's staff believe a player's potential is: [low, high]. */
export function believedPotential(p: Player): [number, number] {
  if (p.school) return youthPotView(p);
  const v = paView(p);
  if (v.includes('-')) { const [a, b] = v.split('-').map(Number); return [a, b]; }
  return [+v, +v];
}

/** Expected overall after each future season end, stepping the same weekly model with average luck. */
export function project(p: Player, ctx: DevContext, ceiling: number, seasons: number): { season: number; age: number; ovr: number }[] {
  const g = W.g;
  const out: { season: number; age: number; ovr: number }[] = [];
  let ovr = p.ovr, day = g.day;
  const s0 = seasonOfDay(g.day);
  for (let k = 0; k < seasons; k++) {
    const end = dayOf(s0 + k + 1, 6, 30);
    for (; day + 7 <= end; day += 7) {
      const ag = Math.floor((day - p.dob) / 365.25);
      let rate = growthPerYearAt(ag) / 52;
      if (rate > 0) {
        const gap = ceiling - ovr;
        if (gap <= 0) continue;
        rate *= Math.min(1, gap / 8) * growthFactor(p, ag, ovr, ctx);
      } else rate *= declineFactor(p);
      ovr = Math.max(1, Math.min(99, ovr + rate));
    }
    out.push({ season: s0 + k, age: Math.floor((end - p.dob) / 365.25), ovr });
  }
  return out;
}

export interface Forecast {
  ceiling: [number, number];
  share: number;
  rows: { season: number; age: number; lo: number; mid: number; hi: number }[];
  regular?: { season: number; age: number; ovr: number }[];   // if he played regularly (shown when he doesn't now)
  peak: { age: number; ovr: number };
}

/** Forecast for the next few seasons, using staff's view of his potential and his current playing time. */
export function forecast(p: Player, seasons = 5): Forecast {
  const g = W.g;
  const club = p.club >= 0 ? g.clubs[p.club] : undefined;
  const x = club ? clubDev(club) : { train: 0.25, coach: 0.25, youthCoach: 0.25, games: 0 };
  const ctx = playerDev(p, x);
  const [lo, hi] = believedPotential(p);
  const mid = Math.round((lo + hi) / 2);
  const pm = project(p, ctx, mid, seasons), pl = project(p, ctx, lo, seasons), ph = project(p, ctx, hi, seasons);
  const rows = pm.map((r, i) => ({ season: r.season, age: r.age, mid: Math.round(r.ovr), lo: Math.round(Math.min(pl[i].ovr, r.ovr)), hi: Math.round(Math.max(ph[i].ovr, r.ovr)) }));
  let peak = { age: Math.floor((g.day - p.dob) / 365.25), ovr: p.ovr };
  for (const r of rows) if (r.mid > peak.ovr) peak = { age: r.age, ovr: r.mid };
  let regular: Forecast['regular'];
  const ag = Math.floor((g.day - p.dob) / 365.25);
  if (ctx.minutesShare < 0.55 && ag <= 23 && p.club >= 0) regular = project(p, { ...ctx, minutesShare: 0.85 }, mid, seasons).map(r => ({ ...r, ovr: Math.round(r.ovr) }));
  return { ceiling: [lo, hi], share: ctx.minutesShare, rows, regular, peak };
}

/** Overall at the start of this season (or when he first appears in the records), for "development this season". */
export function seasonStartOvr(p: Player, sinceDay: number): { ovr: number; from: number } | undefined {
  if (!p.prog.length) return undefined;
  let base = p.prog[0];
  for (const e of p.prog) { if (e[0] <= sinceDay) base = e; else break; }
  return { ovr: base[1], from: base[0] };
}
