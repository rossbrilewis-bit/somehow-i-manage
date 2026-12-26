// Everything the phone remembers.
import { mend, newCareer, type Career } from './play/career';
import type { PaceId } from './sim/pitch';
export interface Settings { fx: number; music: number; buzz: boolean; /** how fast pitches come */ pace: PaceId; /** the closing ring: always, only once the ball is well on its way, or never */ aid: 'full' | 'some' | 'off'; sens: number; size: number; swap: boolean; fine: 'auto' | 'high' | 'low'; /** show how fast it is drawing */ rate: boolean }
export interface Save { v: 1; name: string; set: Settings; career: Career; quick: { kind: 'game' | 'derby' | 'cage'; park: string; innings: number; level: number; balls: number; bat: string }; best: Record<string, number>; learned: boolean; /** pitches thrown with the hints showing */ threw: number }
const KEY = 'last-ups-1';
export const fresh = (): Save => ({ v: 1, name: 'Player', set: { fx: 0.9, music: 0.5, buzz: true, pace: 'normal', aid: 'full', sens: 1, size: 1, swap: false, fine: 'auto', rate: false }, career: newCareer(), quick: { kind: 'game', park: 'county', innings: 3, level: 1, balls: 15, bat: 'maple' }, best: {}, learned: false, threw: 0 });
export const save: Save = (() => { const f = fresh(); try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s?.v === 1) return { ...f, ...s, set: { ...f.set, ...s.set }, quick: { ...f.quick, ...s.quick }, career: mend(s.career), best: s.best ?? {} }; } catch { /* start again */ } return f; })();
export const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* full or private */ } };
