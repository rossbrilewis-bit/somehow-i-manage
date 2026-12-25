// Everything the phone remembers.
import { usual, type Setup as RoomSetup } from './net/room';
export interface Settings { fx: number; music: number; buzz: boolean; fine: 'auto' | 'high' | 'low'; rate: boolean; /** villagers with nothing to do find work */ busy: boolean; big: number }
export interface Quick { map: string; size: number; rich: number; age: number; nat: number; foes: { nat: number; level: number; team: number }[]; limit: number; wonder: boolean; fort: boolean; nomad: boolean; speed: number }
export interface Record_ { played: number; won: number; best: number; taken: number; kills: number }
export interface Save { v: 1; name: string; set: Settings; quick: Quick; /** missions finished, by chapter id, with the stars earned */ story: Record<string, number>; rec: Record_; wifi: { nat: number; setup: RoomSetup }; learned: boolean; last: string; /** story: 0 as written, -1 gentler, 1 harder */ hard: number }
const KEY = 'warhorn-1', WAR = 'warhorn-war-1';
export const fresh = (): Save => ({ v: 1, name: 'Player', set: { fx: 0.9, music: 0.5, buzz: true, fine: 'auto', rate: false, busy: true, big: 1 }, quick: { map: 'fields', size: 1, rich: 1, age: 0, nat: 0, foes: [{ nat: 2, level: 1, team: 2 }], limit: 0, wonder: true, fort: false, nomad: false, speed: 1 }, story: {}, rec: { played: 0, won: 0, best: 0, taken: 0, kills: 0 }, wifi: { nat: 0, setup: usual() }, learned: false, last: '', hard: 0 });
export const save: Save = (() => { const f = fresh(); try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s?.v === 1) return { ...f, ...s, set: { ...f.set, ...s.set }, quick: { ...f.quick, ...s.quick }, rec: { ...f.rec, ...s.rec }, wifi: { ...f.wifi, ...s.wifi, setup: { ...f.wifi.setup, ...s.wifi?.setup } } }; } catch { /* start again */ } return f; })();
export const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* full or private */ } };
/** the war that was left unfinished */
export interface Kept { /** for the button */ title: string; at: number; me: number; speed: number; mission: string; war: string; seen: string; cam: [number, number, number] }
export const keepWar = (k: Kept | null) => { try { if (k) localStorage.setItem(WAR, JSON.stringify(k)); else localStorage.removeItem(WAR); return true; } catch { return false; } };
export const keptWar = (): Kept | null => { try { const k = JSON.parse(localStorage.getItem(WAR) || 'null'); return k && typeof k.war === 'string' ? k : null; } catch { return null; } };
/** the places seen, eight to a letter */
export const pack = (a: Uint8Array) => { let s = ''; for (let i = 0; i < a.length; i += 8) { let b = 0; for (let k = 0; k < 8; k++) if (a[i + k]) b |= 1 << k; s += String.fromCharCode(b); } return btoa(s); };
export const unpack = (t: string, n: number) => { const a = new Uint8Array(n); try { const s = atob(t); for (let i = 0; i < n; i++) if ((s.charCodeAt(i >> 3) >> (i & 7)) & 1) a[i] = 1; } catch { /* nothing seen */ } return a; };
