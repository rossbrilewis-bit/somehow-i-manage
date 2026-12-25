// Everything the phone remembers.
export interface Settings { fx: number; around: number; music: number; buzz: boolean; sens: number; left: boolean; size: number; fine: 'auto' | 'high' | 'low'; hints: boolean; aim: boolean; ghost: boolean }
export interface Save { v: 1; set: Settings; me: string; /** best time up each route, the falls in it, and the climb itself */ best: Record<string, { t: number; falls: number; run: number[] }>; tide: number; /** best race times against each level, and whether they were beaten */ race: Record<number, number>; level: number; learned: boolean; stats: { metres: number; falls: number; leaps: number } }
/** old climbs were made with one stick and two buttons, so their ghosts and times mean nothing now. Settings carry over. */
const KEY = 'crux-2', OLD = 'crux-1';
export const fresh = (): Save => ({ v: 1, set: { fx: 0.9, around: 0.7, music: 0.5, buzz: true, sens: 1, left: false, size: 1, fine: 'auto', hints: true, aim: true, ghost: true }, me: 'mia', best: {}, tide: 0, race: {}, level: 0, learned: false, stats: { metres: 0, falls: 0, leaps: 0 } });
export const save: Save = (() => { const f = fresh(); try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s?.v === 1) return { ...f, ...s, set: { ...f.set, ...s.set }, stats: { ...f.stats, ...s.stats } }; const o = JSON.parse(localStorage.getItem(OLD) || 'null'); if (o?.v === 1) return { ...f, me: o.me ?? f.me, set: { ...f.set, ...o.set }, stats: { ...f.stats, ...o.stats } }; } catch { /* start again */ } return f; })();
export const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* full or private */ } };
/** runs of the same input, so a ghost takes a few hundred numbers */
export const squash = (a: number[]) => { const o: number[] = []; for (const n of a) if (o.length && o[o.length - 2] === n) o[o.length - 1]++; else o.push(n, 1); return o; };
export const spread = (a: number[]) => { const o: number[] = []; for (let i = 0; i + 1 < a.length; i += 2) for (let k = 0; k < a[i + 1]; k++) o.push(a[i]); return o; };
