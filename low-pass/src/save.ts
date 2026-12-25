// Everything the phone remembers.
import { fresh as newCareer, renew, type Career } from './play/career';
import type { Mode } from './sim/sim';
export interface Settings { fx: number; music: number; buzz: boolean; sens: number; assist: number; size: number; fine: 'auto' | 'high' | 'low'; invert: boolean; tilt: boolean; mph: boolean; /** show how fast it is drawing */ rate: boolean }
export interface Save { v: 1; name: string; set: Settings; career: Career; quick: { mode: Mode; place: string; rev: boolean; laps: number; level: number; plane: string }; best: Record<string, number>; learned: boolean }
const KEY = 'lowpass-1';
export const fresh = (): Save => ({ v: 1, name: 'Player', set: { fx: 0.9, music: 0.55, buzz: true, sens: 1, assist: 0.7, size: 1, fine: 'auto', invert: false, tilt: false, mph: false, rate: false }, career: newCareer(), quick: { mode: 'race', place: 'fjord', rev: false, laps: 2, level: 1, plane: '' }, best: {}, learned: false });
export const save: Save = (() => { const f = fresh(); try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s?.v === 1) return { ...f, ...s, set: { ...f.set, ...s.set }, quick: { ...f.quick, ...s.quick }, career: renew(s.career), /* times set on tracks that have since been rebuilt */ best: s.career?.rev === f.career.rev ? s.best ?? {} : {} }; } catch { /* start again */ } return f; })();
export const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* full or private */ } };
