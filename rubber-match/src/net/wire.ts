// What goes over the air during a match, as short lines of numbers.
//   S  the host's picture of everything, 20 times a second, in two halves so each fits one packet
//   P  one guest's own player, 30 times a second
// Throws, hits, catches and announcements go as JSON over the reliable link instead, because each one matters.
import { S } from '../move/body';
import { BALL, Bout, type Ball, type BallState, type Ev, type EvKind, type Man, type Phase, type Where } from '../play/bout';
const PH: Phase[] = ['line', 'play', 'sudden', 'set', 'done'], WH: Where[] = ['in', 'going', 'bench', 'back'], ST: BallState[] = ['held', 'live', 'pop', 'loose'], n2 = (v: number) => Math.round(v * 100), n3 = (v: number) => Math.round(v * 1000), short = (v: number) => Math.min(999, Math.round(v * 100));
const body = (m: Man) => { const b = m.b; return [n2(b.x), n2(b.y), n2(b.z), n3(b.yaw), n2(m.pitch), n2(b.vx), n2(b.vy), n2(b.vz), n2(b.h), b.s, b.kind, b.side, n2(b.T), short(b.t), n2(b.ph), m.charge < 0 ? -1 : n2(m.charge), short(m.grab), +m.pc]; };
const BN = 18, MN = BN + 7, QN = 13;
export const packMe = (m: Man, tick: number) => 'P' + [tick, ...body(m)].join();
export function packAll(B: Bout, half: 0 | 1): string {
  const o: number[] = [B.tick, B.men.length, PH.indexOf(B.phase), n2(B.t), n2(B.clock), B.set, B.won[0], B.won[1], B.winner, B.last], k = Math.ceil(B.men.length / 2); for (const m of B.men.slice(half * k, half * k + k)) o.push(...body(m), WH.indexOf(m.where), m.order, n2(m.held), n2(m.safe), short(m.hurt), n2(m.hx), n2(m.hz));
  for (const q of B.balls) o.push(q.n, ST.indexOf(q.st), q.by, q.off, n2(q.x), n2(q.y), n2(q.z), n2(q.vx), n2(q.vy), n2(q.vz), +q.cold, +q.perfect, short(q.t)); return 'S' + half + o.join();
}
function setBody(m: Man, a: number[], i: number, late: number) {
  const b = m.b, s = a[i + 9]; b.x = a[i] / 100 + (a[i + 5] / 100) * late; b.y = a[i + 1] / 100; b.z = a[i + 2] / 100 + (a[i + 7] / 100) * late; b.yaw = a[i + 3] / 1000; m.pitch = a[i + 4] / 100; b.vx = a[i + 5] / 100; b.vy = a[i + 6] / 100; b.vz = a[i + 7] / 100; b.h = a[i + 8] / 100; if (b.s !== s || a[i + 13] / 100 < b.t - 0.2) b.t = a[i + 13] / 100; b.s = s; b.kind = a[i + 10]; b.side = a[i + 11]; b.T = a[i + 12] / 100; b.on = +(s !== S.Air && s !== S.Vault); const d = a[i + 14] / 100 - b.ph; if (Math.abs(d) > 0.25 && Math.abs(d) < 0.75) b.ph = a[i + 14] / 100; const c = a[i + 15] / 100; m.charge = c < 0 ? -1 : c; const g = a[i + 16] / 100; if (g < 9) m.grab = g; m.pc = !!a[i + 17];
}
const nums = (s: string, at: number) => s.slice(at).split(',').map(Number);
/** Host: a guest's word about its own player. Old news is dropped. */
export function takeMe(m: Man, s: string, seen: { t: number }) { const a = nums(s, 1); if (a.length !== BN + 1 || a.some(v => !isFinite(v)) || a[0] <= seen.t || m.where !== 'in') return; seen.t = a[0]; setBody(m, a, 1, 0.02); }
/** Guest: the host's picture. Your own player and any ball you have just played are left as you see them. `late` is how old the picture is, in seconds. */
export function takeAll(B: Bout, s: string, me: number, late: number, seen: { t: number; ahead: Map<number, number> }): boolean {
  const half = +s[1] as 0 | 1, a = nums(s, 2); if (a.length < 10 || a.some(v => !isFinite(v))) return false; const tick = a[0], N = a[1], k = Math.ceil(N / 2), from = half * k, cnt = Math.min(k, N - from); if (N !== B.men.length || a.length !== 10 + cnt * MN + B.balls.length * QN || tick < seen.t) return false;
  const fresh = tick > seen.t; seen.t = tick; if (fresh) { const ph = PH[a[2]]; if (B.phase === 'set' && ph === 'line' && B.set !== a[5]) B.lineUp(); B.set = a[5]; B.phase = ph; B.t = a[3] / 100; B.clock = a[4] / 100; B.won = [a[6], a[7]]; B.winner = a[8]; B.last = a[9]; B.tick = tick; }
  for (let i = 0; i < cnt; i++) { const m = B.men[from + i], j = 10 + i * MN, w = WH[a[j + BN]], mine = m.id === me; if (!mine || w !== 'in' || m.where !== 'in') { const was = m.where; setBody(m, a, j, late); m.where = w; if (mine && w === 'in' && was !== 'in') { m.charge = -1; m.pt = m.pc = m.pd = m.pj = false; m.b.s = S.Run; m.b.vy = 0; m.b.y = 0; } m.b.free = +(w === 'in' || w === 'going'); } m.order = a[j + BN + 1]; m.held = a[j + BN + 2] / 100; m.safe = a[j + BN + 3] / 100; const h = a[j + BN + 4] / 100; if (h < 9) { m.hurt = h; m.hx = a[j + BN + 5] / 100; m.hz = a[j + BN + 6] / 100; } }
  if (fresh || half) for (let i = 0; i < B.balls.length; i++) { const q = B.balls[i], j = 10 + cnt * MN + i * QN, n = a[j]; if (n < q.n) { const w = (seen.ahead.get(i) ?? 0) + 1; seen.ahead.set(i, w); if (w < 24) continue; } seen.ahead.set(i, 0); setBall(B, q, a, j, late); }
  for (const m of B.men) { m.ball = -1; } for (const q of B.balls) if (q.st === 'held' && q.by >= 0 && B.men[q.by]?.where === 'in') B.men[q.by].ball = q.id; return true;
}
function setBall(B: Bout, q: Ball, a: number[], j: number, late: number) {
  const st = ST[a[j + 1]], same = q.n === a[j] && q.st === st; q.n = a[j]; q.st = st; q.by = a[j + 2]; q.off = a[j + 3]; q.cold = !!a[j + 10]; q.perfect = !!a[j + 11]; if (!same) q.t = a[j + 12] / 100; const x = a[j + 4] / 100, y = a[j + 5] / 100, z = a[j + 6] / 100, vx = a[j + 7] / 100, vy = a[j + 8] / 100, vz = a[j + 9] / 100, X = x + vx * late, Z = z + vz * late, Y = Math.max(BALL, y + vy * late - 4.9 * late * late); if (st === 'held') return;
  const off = Math.hypot(X - q.x, Y - q.y, Z - q.z), k = same && off < 1.2 ? 0.3 : 1; q.x += (X - q.x) * k; q.y += (Y - q.y) * k; q.z += (Z - q.z) * k; q.vx = vx; q.vy = vy - 9.8 * (st === 'loose' && y < BALL + 0.02 ? 0 : late); q.vz = vz; void B;
}
/** things every phone should show or play a sound for */
const NEWS = new Set<EvKind>(['throw', 'hit', 'catch', 'block', 'pick', 'fake', 'grab', 'clear', 'back', 'in', 'warn', 'late', 'count', 'whistle', 'sudden', 'set', 'done', 'drop', 'near']);
export const isNews = (e: Ev) => NEWS.has(e.k);
/** what a guest already showed for itself */
const OWN = new Set<EvKind>(['throw', 'catch', 'block', 'fake', 'grab', 'near']);
export const heardIt = (e: Ev, me: number) => e.who === me && OWN.has(e.k);
/** what a guest sends the referee: each number at a sensible size, and a throw no arm could manage is refused */
const three = (v: unknown): v is [number, number, number] => Array.isArray(v) && v.length === 3 && v.every(n => typeof n === 'number' && isFinite(n));
export const throwMsg = (q: Ball) => ({ t: 'throw', b: q.id, n: q.n, p: [q.x, q.y, q.z].map(v => +v.toFixed(3)), v: [q.vx, q.vy, q.vz].map(v => +v.toFixed(3)), f: +q.perfect });
/** Host: a throw or a claim ("I was hit", "I caught it", "I blocked it") from the phone that runs `who`. */
export function hostHears(B: Bout, who: Man, m: any): boolean {
  if (who.local || !m) return false; if (m.t === 'claim' && m.who === who.id && ['hit', 'catch', 'block', 'near'].includes(m.k)) { B.settle({ k: m.k, who: who.id, ball: m.ball | 0, n: m.n | 0 }); return true; } if (m.t !== 'throw') return false;
  const q = B.balls[m.b]; if (!q || who.ball !== q.id || who.where !== 'in' || !three(m.p) || !three(m.v) || Math.hypot(...m.v) > 32 || Math.hypot(m.p[0] - who.b.x, m.p[2] - who.b.z) > 2.5) return false; B.launch(who, q, m.p, m.v, !!m.f); q.n = Math.max(q.n, m.n | 0); return true;
}
