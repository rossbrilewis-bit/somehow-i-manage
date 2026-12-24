// Everything the phone remembers.
import type { Career } from './play/career';
export interface Settings { fx: number; crowd: number; music: number; buzz: boolean; sens: number; assist: number; left: boolean; size: number; fine: 'auto' | 'high' | 'low'; replays: boolean; fov: number; invert: boolean; bob: boolean }
export interface Stats { matches: number; wins: number; hits: number; catches: number; dodges: number; saves: number; best: number }
export interface Save { v: 1; name: string; set: Settings; career: Career | null; quick: { me: string; club: string; foe: string; venue: string; level: number; sets: number; balls: number; fair: boolean }; learned: boolean; stats: Stats }
const KEY = 'rubber-1';
export const fresh = (): Save => ({ v: 1, name: 'Player', set: { fx: 0.9, crowd: 0.8, music: 0.5, buzz: true, sens: 1, assist: 0.5, left: false, size: 1, fine: 'auto', replays: true, fov: 52, invert: false, bob: true }, career: null, quick: { me: 'leo', club: 'iron', foe: 'north', venue: 'school', level: 0, sets: 3, balls: 8, fair: false }, learned: false, stats: { matches: 0, wins: 0, hits: 0, catches: 0, dodges: 0, saves: 0, best: 0 } });
export const save: Save = (() => { const f = fresh(); try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s?.v === 1) return { ...f, ...s, set: { ...f.set, ...s.set }, quick: { ...f.quick, ...s.quick }, stats: { ...f.stats, ...s.stats } }; } catch { /* start again */ } return f; })();
export const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* full or private */ } };
