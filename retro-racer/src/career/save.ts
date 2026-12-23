import type { Career } from './career';
export interface Settings { steer: 'slide' | 'buttons' | 'tilt'; autoGas: boolean; assist: boolean; sound: number; music: number; quality: number; cam: 'chase' | 'far' | 'hood'; kmh: boolean; fps: boolean; vibrate: boolean; swap: boolean }
export interface Save { v: 1; settings: Settings; slots: (Career | null)[]; stunts: Record<string, { stars: number; best: number }>; trials: Record<string, { medal: number; time: number }>; records: Record<string, number>; seen: string[] }
export const SLOTS = 6; const KEY = 'redline93.v1';
const fresh = (): Save => ({ v: 1, settings: { steer: 'slide', autoGas: false, assist: true, sound: 0.8, music: 0.5, quality: 2, cam: 'chase', kmh: true, fps: false, vibrate: true, swap: false }, slots: Array(SLOTS).fill(null), stunts: {}, trials: {}, records: {}, seen: [] });
const merge = (o: Partial<Save>): Save => { const f = fresh(); const slots = Array.isArray(o.slots) ? o.slots.slice(0, SLOTS).map(s => (s && s.v === 1 && Array.isArray(s.teams) && Array.isArray(s.drivers) ? s : null)) : []; while (slots.length < SLOTS) slots.push(null); return { ...f, ...o, v: 1, settings: { ...f.settings, ...(o.settings ?? {}) }, slots, stunts: o.stunts ?? {}, trials: o.trials ?? {}, records: o.records ?? {}, seen: o.seen ?? [] }; };
export let save: Save = fresh(); export let storageOk = true;
export function load() { try { const s = localStorage.getItem(KEY); if (s) save = merge(JSON.parse(s)); } catch { storageOk = false; } return save; }
export function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); storageOk = true; } catch { storageOk = false; } }
export const exportCode = () => 'RL93-' + btoa(unescape(encodeURIComponent(JSON.stringify({ ...save, settings: undefined }))));
export function importCode(t: string) { const m = t.trim().replace(/\s+/g, ''); if (!m.startsWith('RL93-')) throw new Error('That is not a Redline save code'); const o = JSON.parse(decodeURIComponent(escape(atob(m.slice(5))))); if (o?.v !== 1) throw new Error('That save code is not readable'); save = merge({ ...o, settings: save.settings }); store(); }
