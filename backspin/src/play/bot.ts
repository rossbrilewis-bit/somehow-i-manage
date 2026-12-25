// The computer players: read the ball, get the feet there, pick a shot, swing. `wits` sets how soon they react, how well they time it and
// how clever the shot is. They use the same sticks as everybody else.
import { clamp, len, lerp, sat } from '../move/dmath';
import { HL, HW, TH } from '../venues';
import { topOf } from './ball';
import { HAND, Match, REST, idle, type Cmd, type Man } from './match';
import { Rnd } from './people';
interface Mind { shot: number; /** seconds before it notices the ball */ late: number; go: [number, number] | null; swing: [number, number]; /** how early it swings */ lead: number; done: boolean; wait: number; sees: number; redo: number }
export class Brains {
  private r: Rnd; private q: Mind[] = [];
  constructor(private M: Match) { this.r = new Rnd(M.r.s * 7 + 13); this.q = M.men.map(() => ({ shot: -1, late: 0, go: null, swing: [0, 1], lead: 0, done: false, wait: 0.7, sees: 0, redo: 0 })); }
  cmd(m: Man): Cmd {
    const M = this.M, q = this.q[m.id], c = idle(), w = m.e.wits, r = this.r; [c.hx, c.hy] = REST; if (M.rules.mode === 'drill') return c;
    if (M.phase === 'serve' && M.server === m.id) { q.done = false; if (M.t > q.wait) { c.toss = true; q.wait = 0.6 + r.next() * 0.9; } this.walk(m, c, M.spot(m)); return c; }
    if (M.phase === 'toss' && M.server === m.id) { if (!q.done && M.ball.vy < 0 && M.ball.y < 1.03 + r.bell() * 0.01) { q.done = true; c.swing = this.serve(m); } return c; }
    if (M.phase !== 'rally' || M.next !== m.id) { q.shot = -1; this.walk(m, c, M.spot(m)); return c; }
    const key = M.id * 1000 + M.n; if (q.shot !== key) { q.shot = key; q.late = lerp(0.3, 0.13, w) * (0.8 + r.next() * 0.4); q.go = null; q.done = false; q.lead = r.bell() * lerp(0.042, 0.011, w) + 0.012; q.sees = 0; q.redo = 0; }
    q.sees += 1 / 120; if (q.sees < q.late) { this.walk(m, c, M.spot(m)); return c; }
    if (!q.go || q.redo <= 0) { q.go = this.stand(m) ?? q.go; q.redo = 0.12; } q.redo -= 1 / 120; if (q.go) this.walk(m, c, q.go); else this.walk(m, c, M.spot(m));
    const t = m.meet; if (t && !q.done && M.bounced === 1 && t.t < 0.03 + q.lead) { q.done = true; if (t.lat > -0.95 && t.lat < 1.15) c.swing = this.pick(m, t.lat, t.y); }
    return c;
  }
  /** where the feet would like to go, for a player who has asked for help with them */
  feet(m: Man): [number, number] {
    const c = idle(), M = this.M, k = M.id * 1000 + M.n, H = this.help; if (M.phase === 'rally' && M.next === m.id) { if (H.k !== k || (!M.bounced && --H.redo < 0)) { H.k = k; H.redo = 30; H.go = this.stand(m) ?? H.go; } if (H.go) this.walk(m, c, H.go); } else { H.go = null; if (M.phase !== 'toss') this.walk(m, c, M.spot(m)); } return [c.x, c.z]; // choose once the ball is on its way and stick to it: choosing again every moment backs away from it for ever
  }
  private help: { k: number; redo: number; go: [number, number] | null } = { k: -1, redo: 0, go: null };
  private walk(m: Man, c: Cmd, [x, z]: [number, number]) { const dx = x - m.b.x, dz = z - m.b.z, d = len(dx, dz); if (d < 0.03) return; const k = Math.min(1, d * 6) / d; c.x = -m.dir * dx * k; c.z = m.dir * dz * k; }
  /** the best place to hit it from: somewhere the ball is at a good height and there is time to get to */
  private stand(m: Man): [number, number] | null {
    const M = this.M, p = M.path; if (p.land < 0) return null; const back = m.e.style === 'defend' ? 0.75 : m.e.style === 'loop' ? 0.35 : 0.1; let best = 1e9, at: [number, number] | null = null;
    for (let i = Math.max(p.i, p.land + 4); i < p.end - 2; i += 3) {
      const y = p.y[i], deep = -p.z[i] * m.dir, zed = Math.max(HL + 0.26, deep + HAND - 0.02), t = (i - p.i) / 240; if (deep + HAND - zed < -0.3) continue; const h = y - TH;
      for (const side of [1, 0]) {
        const lat = side ? 0.4 : -0.14, x = p.x[i] + m.dir * lat, z = -m.dir * zed, far = Math.max(0, len(x - m.b.x, z - m.b.z) - 0.1), need = far / m.tn.run + 0.12, short = Math.max(0, need - t), love = (side ? m.e.skills.fore : m.e.skills.back) * 0.05;
        const s = short * 9 + Math.abs(h - (m.e.style === 'defend' ? 0.1 : 0.25)) * 1.6 + Math.abs(zed - HL - 0.3 - back) * 0.45 + far * 0.35 - love; if (s < best) { best = s; at = [x, z]; }
      }
    } return at;
  }
  /** which way to swing */
  private pick(m: Man, lat: number, y: number): [number, number] {
    const M = this.M, r = this.r, w = m.e.wits, st = m.e.style, h = y - TH, tin = -topOf(M.ball, m.dir), v = len(M.ball.vx, M.ball.vz), foe = M.men[M.after(m.id)], deep = -m.b.z * m.dir - HL, calm = M.rules.mode === 'rally';
    if (calm) return [clamp(r.bell() * 0.1, -0.3, 0.3), tin < -60 ? 0.5 : 0.3];
    // aim: away from where they are, more so the cleverer they are; -1..1 to our right
    const them = clamp(((foe.b.x + (foe.dir * 0.12)) * -m.dir) / HW, -1, 1); let ax = r.next() < 0.3 + w * 0.55 ? -Math.sign(them || r.next() - 0.5) * (0.5 + r.next() * 0.5) : (r.next() - 0.5) * 1.3; ax = clamp(ax, -0.92, 0.92) * lerp(0.6, 1, w); const way = (p: number, up = 1): [number, number] => { const a = ax * 0.8; return [Math.sin(a) * p, up * Math.cos(a) * p]; };
    const hot = v > 7.5, easy = Math.abs(lat - 0.4) < 0.35 || Math.abs(lat + 0.14) < 0.2, bold = { allround: 0.5, attack: 0.8, loop: 0.7, defend: 0.2, touch: 0.4 }[st] * lerp(0.7, 1.05, w);
    if (h > 0.33 && r.next() < 0.45 + bold * 0.6) return way(lerp(0.65, 1, r.next()));
    if (!easy && hot) return r.next() < 0.6 ? [0, 0] : way(0.45);
    if (deep > 1.7 && hot && r.next() < 0.3) return [0, 0.35];
    if (st === 'defend' && r.next() < 0.68) return way(lerp(0.5, 0.95, r.next()), -1);
    if (tin < -50 && h < 0.16) return r.next() < bold * 0.85 ? way(lerp(0.6, 0.95, r.next())) : way(r.next() < (st === 'touch' ? 0.45 : 0.2) ? 0.3 : 0.6, -1);
    if (hot && r.next() > bold) return r.next() < 0.7 ? [clamp(ax, -0.1, 0.1), 0.02] : way(0.5);
    return way(clamp(lerp(0.4, 0.95, bold * 0.7 + r.next() * 0.45), 0.3, 1));
  }
  private serve(m: Man): [number, number] { const r = this.r, w = m.e.wits, p = lerp(0.35, 0.95, sat(w * 0.7 + r.next() * 0.45)), a = (r.next() - 0.5) * 1.5 * lerp(0.5, 1, w); if (this.M.rules.mode === 'rally') return [0, 0.25]; return r.next() < 0.3 ? [Math.sin(a) * p, Math.cos(a) * p] : r.next() < 0.25 ? [Math.sign(a || 1) * p, 0.1] : [Math.sin(a) * p, -Math.cos(a) * p]; }
}
