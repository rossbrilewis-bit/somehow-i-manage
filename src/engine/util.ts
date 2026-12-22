import type { Game, Player, Club } from './types';

export const BASE_DATE = Date.UTC(2026, 6, 1); // 1 July 2026 = day 0
export const DAY_MS = 86400000;

export function dateOf(day: number): Date { return new Date(BASE_DATE + day * DAY_MS); }
export function dayOf(y: number, m: number, d: number): number { return Math.round((Date.UTC(y, m - 1, d) - BASE_DATE) / DAY_MS); }
export const weekday = (day: number) => dateOf(day).getUTCDay(); // 0 Sun..6 Sat
export function fmtDate(day: number, withYear = true): string {
  const d = dateOf(day);
  const s = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC', ...(withYear ? { year: 'numeric' } : {}) });
  return s;
}
export function fmtDay(day: number): string {
  const d = dateOf(day);
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
export const seasonStart = (season: number) => dayOf(season, 7, 1);
export const seasonLabel = (s: number) => `${s}/${String((s + 1) % 100).padStart(2, '0')}`;

/** Mutable reference to the running game (set by store). */
export const W = { g: null as unknown as Game };
export const g = () => W.g;

export function age(p: Player, day = W.g.day): number { return Math.floor((day - p.dob) / 365.25); }
export const fullName = (p: Player) => `${p.fn} ${p.ln}`.trim();
export const shortName = (p: Player) => (p.fn ? p.fn[0] + '. ' : '') + p.ln;
export const club = (id: number): Club | undefined => (id >= 0 ? W.g.clubs[id] : undefined);
export const clubName = (id: number) => (id >= 0 ? W.g.clubs[id]?.name ?? '?' : 'Free agent');

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const round = (v: number, step = 1) => Math.round(v / step) * step;

const CUR: Record<string, [string, number]> = { GBP: ['£', 1], EUR: ['€', 1.17], USD: ['$', 1.27], AUD: ['A$', 1.95], NZD: ['NZ$', 2.15] };
export function money(v: number, short = true): string {
  const [sym, rate] = CUR[W.g?.settings.currency ?? 'GBP'];
  const x = v * rate;
  const neg = x < 0 ? '-' : '';
  const a = Math.abs(x);
  if (!short) return neg + sym + Math.round(a).toLocaleString('en-GB');
  if (a >= 1e9) return `${neg}${sym}${(a / 1e9).toFixed(2)}bn`;
  if (a >= 1e6) return `${neg}${sym}${(a / 1e6).toFixed(a >= 1e8 ? 0 : 1)}m`;
  if (a >= 1e3) return `${neg}${sym}${(a / 1e3).toFixed(a >= 1e5 ? 0 : 0)}k`;
  return `${neg}${sym}${Math.round(a)}`;
}
export const currencyRate = () => CUR[W.g?.settings.currency ?? 'GBP'][1];
export const currencySym = () => CUR[W.g?.settings.currency ?? 'GBP'][0];

/** True only for the club the user manages: free agents (club -1) never count, even when the user is unemployed. */
export function isUserClub(clubId: number | undefined): boolean { return clubId !== undefined && clubId >= 0 && clubId === W.g.userClub; }
export function nextId(): number { return W.g.nextId++; }

export function clubPlayers(clubId: number): Player[] {
  const out: Player[] = [];
  const ps = W.g.players;
  for (const k in ps) { const p = ps[k]; if (p.club === clubId) out.push(p); }
  return out;
}

// Fast club → players index, rebuilt on demand
let idx: Map<number, Player[]> | null = null;
let loanIdx: Map<number, Player[]> | null = null;
let idxTick = -1;
export function invalidateIndex() { idx = null; }
function buildSquadIdx() {
  idx = new Map(); loanIdx = new Map();
  const ps = W.g.players;
  for (const k in ps) {
    const p = ps[k];
    if (p.school) continue;   // schoolboys live in the youth centre, not the squad
    let arr = idx.get(p.club);
    if (!arr) { arr = []; idx.set(p.club, arr); }
    arr.push(p);
    if (p.loan) { let l = loanIdx.get(p.loan.from); if (!l) { l = []; loanIdx.set(p.loan.from, l); } l.push(p); }
  }
  idxTick = W.g.tick ?? 0;
}
export function squad(clubId: number): Player[] {
  if (clubId < 0) return [];   // free agents are not a squad (and an unemployed user has none)
  if (!idx || idxTick !== (W.g.tick ?? 0)) buildSquadIdx();
  return idx!.get(clubId) ?? [];
}
/** Players owned by clubId who are out on loan elsewhere. */
export function loanedOut(clubId: number): Player[] {
  if (!idx || idxTick !== (W.g.tick ?? 0)) buildSquadIdx();
  return (loanIdx!.get(clubId) ?? []).filter(p => p.club !== clubId);
}
/** Move a player between clubs in the squad index without a full rebuild. */
export function relocate(p: Player, oldClub: number) {
  if (!idx || idxTick !== (W.g.tick ?? 0)) { touch(); return; }
  const from = idx.get(oldClub);
  if (from) { const i = from.indexOf(p); if (i >= 0) from.splice(i, 1); }
  let to = idx.get(p.club); if (!to) { to = []; idx.set(p.club, to); } if (!to.includes(p)) to.push(p);
  if (p.loan) { let l = loanIdx!.get(p.loan.from); if (!l) { l = []; loanIdx!.set(p.loan.from, l); } if (!l.includes(p)) l.push(p); }
  W.g.tick = (W.g.tick ?? 0) + 1; idxTick = W.g.tick;
}
export function touch() { W.g.tick = (W.g.tick ?? 0) + 1; idx = null; }

export function hashColor(s: string): string {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `hsl(${h % 360} 60% 42%)`;
}

export const STATUS = ['Star Player', 'Important Player', 'Regular Starter', 'Squad Player', 'Fringe Player', 'Hot Prospect', 'Youngster'];
export const MENTALITY = ['Very Defensive', 'Defensive', 'Balanced', 'Attacking', 'Very Attacking'];
export const PASSING = ['Short', 'Mixed', 'Direct'];
export const TEMPO = ['Slow', 'Normal', 'High'];
export const WIDTH = ['Narrow', 'Normal', 'Wide'];
export const PRESS = ['Low Block', 'Mid Press', 'High Press'];
export const LINE = ['Deep', 'Normal', 'High'];
export const DIFFICULTY = ['Easy', 'Normal', 'Hard', 'Legendary'];
