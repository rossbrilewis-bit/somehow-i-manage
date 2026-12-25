// Everything the phone remembers. Kept twice, so a save cut off half way never loses the town.
import { NAGE, NLINE } from './ages';
export interface Settings { fx: number; music: number; buzz: boolean; fine: 'auto' | 'high' | 'low'; notify: boolean; left: boolean; numbers: boolean }
export interface Stats { taps: number; kills: number; wins: number; losses: number; bosses: number; earned: number; arks: number; visitors: number; chests: number; built: number; time: number; bestWave: number; began: number }
export interface State {
  v: 1; coins: number; gems: number; /** coins earned in this world */ run: number; age: number; lv: number[]; wonders: number; // how many ages' wonders stand
  tap: { hand: number; luck: number; fever: number; help: number; share: number }; store: number;
  army: { weapon: number; suit: number; wall: number; troop: number; tower: number };
  /** stages beaten, 5 to an age */ stage: number; relics: Record<string, { lv: number; n: number }>; dust: number;
  world: number; stars: number; spent: Record<string, number>;
  goal: number; daily: { day: string; streak: number; q: { k: string; at: number; want: number; got: boolean }[] };
  /** coins waiting in each building */ due: number[]; last: number; visit: number; tips: Record<string, 1>; set: Settings; stats: Stats;
  /** a boost bought with gems or found with a visitor */ boost: { until: number; by: number };
}
export const fresh = (now = Date.now()): State => ({
  v: 1, coins: 0, gems: 0, run: 0, age: 0, lv: Array(NLINE).fill(0), wonders: 0, tap: { hand: 1, luck: 0, fever: 0, help: 0, share: 0 }, store: 0, army: { weapon: 1, suit: 1, wall: 1, troop: 0, tower: 0 },
  stage: 0, relics: {}, dust: 0, world: 0, stars: 0, spent: {}, goal: 0, daily: { day: '', streak: 0, q: [] }, due: Array(NLINE).fill(0), last: now, visit: 0, tips: {},
  set: { fx: 0.9, music: 0.55, buzz: true, fine: 'auto', notify: false, left: false, numbers: true },
  stats: { taps: 0, kills: 0, wins: 0, losses: 0, bosses: 0, earned: 0, arks: 0, visitors: 0, chests: 0, built: 0, time: 0, bestWave: 0, began: now }, boost: { until: 0, by: 1 },
});
const num = (x: unknown, d: number, lo = 0, hi = 1e300) => (typeof x === 'number' && isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d);
/** Take whatever was saved, by this version or an older one, and make it whole. */
export function mend(raw: any, now = Date.now()): State | null {
  if (!raw || raw.v !== 1) return null; const f = fresh(now), o = (a: any, b: any) => { const r: any = {}; for (const k in a) r[k] = typeof a[k] === 'number' ? num(b?.[k], a[k]) : typeof b?.[k] === typeof a[k] ? b[k] : a[k]; return r; };
  const list = (b: any) => f.lv.map((_, i) => num(b?.[i], 0)), s: State = { ...f, coins: num(raw.coins, 0), gems: num(raw.gems, 0), run: num(raw.run, 0), age: num(raw.age, 0, 0, NAGE - 1) | 0, lv: list(raw.lv).map(Math.floor), wonders: num(raw.wonders, 0, 0, NAGE) | 0, tap: o(f.tap, raw.tap), store: num(raw.store, 0, 0, 10), army: o(f.army, raw.army), stage: num(raw.stage, 0, 0, NAGE * 5) | 0, dust: num(raw.dust, 0), world: num(raw.world, 0) | 0, stars: num(raw.stars, 0), goal: num(raw.goal, 0) | 0, due: list(raw.due), last: num(raw.last, now), visit: num(raw.visit, 0), set: o(f.set, raw.set), stats: o(f.stats, raw.stats), boost: o(f.boost, raw.boost) };
  s.relics = {}; for (const k in raw.relics ?? {}) s.relics[k] = { lv: num(raw.relics[k]?.lv, 0), n: num(raw.relics[k]?.n, 0) }; s.spent = {}; for (const k in raw.spent ?? {}) s.spent[k] = num(raw.spent[k], 0); s.tips = { ...raw.tips };
  if (raw.daily?.day && Array.isArray(raw.daily.q)) s.daily = { day: String(raw.daily.day), streak: num(raw.daily.streak, 0), q: raw.daily.q.map((q: any) => ({ k: String(q.k), at: num(q.at, 0), want: num(q.want, 1), got: !!q.got })) };
  return s;
}
const KEY = 'firstfire', sum = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const unwrap = (t: string | null) => { if (!t) return null; const i = t.indexOf('|'); try { return i > 0 && sum(t.slice(i + 1)) === t.slice(0, i) ? (JSON.parse(t.slice(i + 1)) as { n: number; s: any }) : null; } catch { return null; } };
let turn = 0;
/** the newer of the two copies that is still in one piece */
export function load(box: Pick<Storage, 'getItem'> = localStorage, now = Date.now()): State {
  const a = [0, 1].map(i => { try { return unwrap(box.getItem(`${KEY}-${i}`)); } catch { return null; } }).filter(x => x).sort((x, y) => y!.n - x!.n);
  for (const c of a) { const s = mend(c!.s, now); if (s) { turn = c!.n; return s; } } return fresh(now);
}
export function store(s: State, box: Pick<Storage, 'setItem'> = localStorage) { turn++; const j = JSON.stringify({ n: turn, s }); try { box.setItem(`${KEY}-${turn % 2}`, sum(j) + '|' + j); } catch { /* full or private */ } }
export const pack = (s: State) => { const j = JSON.stringify({ n: 0, s }); return 'FF1.' + btoa(unescape(encodeURIComponent(sum(j) + '|' + j))); };
export const unpack = (t: string): State | null => { try { const c = t.replace(/\s/g, ''); if (!c.startsWith('FF1.')) return null; const u = unwrap(decodeURIComponent(escape(atob(c.slice(4))))); return u && mend(u.s); } catch { return null; } };
