// Everything the phone remembers.
import type { Sport } from './sim/course';
export interface Settings { fx: number; around: number; music: number; buzz: boolean; sens: number; fine: 'auto' | 'high' | 'low'; ghost: boolean; rings: boolean; hints: boolean }
export type Skill = 'speed' | 'pop' | 'spin' | 'catch' | 'balance' | 'nerve'; export const SKILLS: Skill[] = ['speed', 'pop', 'spin', 'catch', 'balance', 'nerve'];
export interface Career { /** stars won in each chapter */ stars: Record<string, number>; xp: number; points: number; skills: Record<Skill, number>; gear: Record<Skill, number>; look: number; looks: number[]; /** every trick landed, and how often */ book: Record<string, number> }
export interface Best { score: number; combo: number; runs: number; clean: boolean }
export interface Save { v: 1; set: Settings; sport: Sport; cash: number; best: Record<string, Best>; career: Record<Sport, Career>; seen: Record<string, boolean>; stats: { runs: number; bails: number; air: number; tricks: number; grind: number } }
const KEY = 'dropin-1', six = (v: number): Record<Skill, number> => ({ speed: v, pop: v, spin: v, catch: v, balance: v, nerve: v });
const career = (): Career => ({ stars: {}, xp: 0, points: 0, skills: six(1), gear: six(0), look: 0, looks: [0], book: {} });
export const fresh = (): Save => ({ v: 1, set: { fx: 0.9, around: 0.7, music: 0.5, buzz: true, sens: 1, fine: 'auto', ghost: true, rings: true, hints: true }, sport: 'bmx', cash: 0, best: {}, career: { bmx: career(), skate: career(), snow: career(), ski: career() }, seen: {}, stats: { runs: 0, bails: 0, air: 0, tricks: 0, grind: 0 } });
export const save: Save = (() => { const f = fresh(); try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s?.v === 1) { const c = { ...f.career }; for (const k of Object.keys(c) as Sport[]) c[k] = { ...c[k], ...s.career?.[k], skills: { ...c[k].skills, ...s.career?.[k]?.skills }, gear: { ...c[k].gear, ...s.career?.[k]?.gear } }; return { ...f, ...s, set: { ...f.set, ...s.set }, stats: { ...f.stats, ...s.stats }, career: c }; } } catch { /* start again */ } return f; })();
export const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* full or private */ } };
/** ghosts are kept apart, so a full phone can lose one without losing anything else */
export const keepGhost = (id: string, s: string) => { try { localStorage.setItem('dropin-g-' + id, s); } catch { /* full */ } }; export const readGhost = (id: string) => { try { return localStorage.getItem('dropin-g-' + id); } catch { return null; } };
export const wipe = () => { const f = fresh(); for (const k of Object.keys(save)) delete (save as any)[k]; Object.assign(save, f); try { for (const k of Object.keys(localStorage)) if (k.startsWith('dropin-g-')) localStorage.removeItem(k); } catch { /* nothing kept */ } store(); };
