import { Capacitor, registerPlugin } from '@capacitor/core';
import { Rtc } from './rtc';
type Off = { remove: () => void };
/** How phones reach each other. The app uses real sockets (native/lan/LanPlugin.java); Chrome may not open those, so there the phones talk through WebRTC (rtc.ts). */
export interface LanApi {
  address(): Promise<{ ip: string }>; host(o: { info: string }): Promise<{ ip: string; port: number }>; join(o: { ip: string; port: number }): Promise<{ id: number }>;
  setInfo(o: { info: string }): Promise<void>; scan(): Promise<void>; stopScan(): Promise<void>; stop(): Promise<void>; kick(o: { id: number }): Promise<void>; send(o: { to: number; data: string; fast: boolean }): unknown;
  addListener(ev: 'open' | 'close' | 'msg' | 'found', fn: (d: any) => void): Promise<Off> | Off;
}
let api: LanApi | null = null;
/** Tests plug real sockets in through window.__lan. */
export const lan = (): LanApi | null => ((window as any).__net = api ??= (window as any).__lan ?? (Capacitor.isNativePlatform() ? registerPlugin<LanApi>('Lan') : typeof RTCPeerConnection !== 'undefined' ? new Rtc() : null));
/** in Chrome a room is known by its code alone, and nobody can be found by listening */
export const web = () => lan() instanceof Rtc;
export const PORT = 48010;
// Four letters stand for the last two parts of the host's address, which is all that differs between phones on one WiFi.
const AZ = 'ABCDEFGHJKLMNPRSTUWX'; // no I, O, Q, V, Y, Z: easy to mishear or misread
export const codeOf = (ip: string) => { if (/^[A-Z]{4}$/.test(ip)) return ip; const p = ip.split('.').map(Number); if (p.length !== 4 || p.some(v => !(v >= 0 && v < 256))) return ''; let n = (p[2] * 256 + p[3]) * 7 % 160000, s = ''; for (let i = 0; i < 4; i++) { s += AZ[n % 20]; n = Math.floor(n / 20); } return s; };
const back = new Map<string, number>();
export const ipOf = (code: string, mine: string) => { code = clean(code); if (code.length !== 4) return ''; if (web()) return code; if (!back.size) for (let c = 0; c < 256; c++) for (let d = 0; d < 256; d++) back.set(codeOf(`1.1.${c}.${d}`), c * 256 + d); const n = back.get(code), p = mine.split('.'); return n === undefined || p.length !== 4 ? '' : `${p[0]}.${p[1]}.${n >> 8}.${n & 255}`; };
export const clean = (s: string) => [...s.toUpperCase()].filter(c => AZ.includes(c)).join('').slice(0, 4);
export const randomCode = () => Array.from({ length: 4 }, () => AZ[Math.floor(Math.random() * 20)]).join('');
