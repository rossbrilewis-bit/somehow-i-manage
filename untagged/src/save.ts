// Everything the phone remembers.
import type { Career } from './play/career';
import type { CamMode } from './app/camera';
export interface Settings { fx: number; crowd: number; music: number; buzz: boolean; cam: CamMode; sens: number; left: boolean; size: number; fine: 'auto' | 'high' | 'low'; replays: boolean; hints: boolean; names: boolean }
export interface Save { v: 1; name: string; set: Settings; career: Career | null; /** best time and the run itself */ trials: Record<string, { t: number; run: number[] }>; stunts: Record<string, number>; done: string[]; quick: { me: string; foe: string; course: string; level: number; chases: number; fair: boolean }; learned: boolean; stats: { tags: number; escapes: number; wins: number; matches: number } }
const KEY = 'untagged-1';
export const fresh = (): Save => ({ v: 1, name: 'Player', set: { fx: 0.9, crowd: 0.8, music: 0.5, buzz: true, cam: 'follow', sens: 1, left: false, size: 1, fine: 'auto', replays: true, hints: true, names: true }, career: null, trials: {}, stunts: {}, done: [], quick: { me: 'leo', foe: 'axel', course: 'quad', level: 0, chases: 4, fair: false }, learned: false, stats: { tags: 0, escapes: 0, wins: 0, matches: 0 } });
export const save: Save = (() => { const f = fresh(); try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s?.v === 1) return { ...f, ...s, set: { ...f.set, ...s.set }, quick: { ...f.quick, ...s.quick }, stats: { ...f.stats, ...s.stats } }; } catch { /* start again */ } return f; })();
export const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* full or private */ } };
/** runs of the same input, so a ghost takes a few hundred numbers */
export const squash = (a: number[]) => { const o: number[] = []; for (const n of a) if (o.length && o[o.length - 2] === n) o[o.length - 1]++; else o.push(n, 1); return o; };
export const spread = (a: number[]) => { const o: number[] = []; for (let i = 0; i + 1 < a.length; i += 2) for (let k = 0; k < a[i + 1]; k++) o.push(a[i]); return o; };
