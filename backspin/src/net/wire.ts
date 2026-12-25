// What goes over the air during a match. Where people are and where they hold their rackets goes as short lines of numbers, 30 times a
// second, and may get lost. Shots, tosses and the score go as JSON over the reliable link, because each one matters.
import type { Man } from '../play/match';
const n2 = (v: number) => Math.round(v * 100), N = 9;
/** 'P', a counter, then nine numbers for each player */
export const packMen = (tick: number, men: Man[]) => 'P' + [tick, ...men.flatMap(m => [m.id, n2(m.b.x), n2(m.b.z), n2(m.b.vx), n2(m.b.vz), n2(m.b.yaw), n2(m.hx), n2(m.hy), n2(m.b.ph)])].join();
/** Puts news into the players this phone does not run. Old news is dropped. `from` limits a guest to its own player. */
export function takeMen(men: Man[], s: string, seen: { t: number }, late: number, from?: number): boolean {
  const a = s.slice(1).split(',').map(Number); if ((a.length - 1) % N || a.length < 1 + N || a.some(v => !Number.isFinite(v)) || a[0] <= seen.t) return false; seen.t = a[0];
  for (let i = 1; i < a.length; i += N) { const m = men[a[i]]; if (!m || m.local || (from !== undefined && m.e.phone !== from)) continue; const b = m.b; b.vx = Math.max(-6, Math.min(6, a[i + 3] / 100)); b.vz = Math.max(-6, Math.min(6, a[i + 4] / 100)); b.x = a[i + 1] / 100 + b.vx * late; b.z = a[i + 2] / 100 + b.vz * late; b.yaw = a[i + 5] / 100; m.hx = a[i + 6] / 100; m.hy = a[i + 7] / 100; m.back = m.back ? m.hx < 0.1 : m.hx < 0; const d = a[i + 8] / 100 - b.ph; if (Math.abs(d) > 0.25 && Math.abs(d) < 0.75) b.ph = a[i + 8] / 100; } return true;
}
