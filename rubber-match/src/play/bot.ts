// The computer players. Each sees what a person would, a little late, and is wrong now and then. `wits` (0 to 1) sets how late and how wrong.
import { S } from '../move/body';
import { PI, angleBetween, atan2, clamp, headingOf, len, lerp } from '../move/dmath';
import { ATTACK, D, W } from '../venues';
import { Bout, EYE, TICK, idle, passes, type Ball, type Cmd, type Man } from './bout';

type Plan = 'none' | 'catch' | 'block' | 'dash' | 'duck' | 'jump' | 'lean';
interface Mind {
  /** where to stand */ gx: number; gz: number; hurry: number; next: number; look: number; pit: number;
  ball: number; /** ticks to wait before attacking */ hold: number; run: boolean; foe: number; want: number; fake: number; high: number; err: number;
  had: number; threat: number; at: number; plan: Plan; when: number; side: number; until: number;
}
const mind = (): Mind => ({ gx: 0, gz: 0, hurry: 0, next: 0, look: 0, pit: 0, ball: -1, hold: 0, run: false, foe: -1, want: 1, fake: 0, high: 1, err: 0, had: -1, threat: -1, at: 0, plan: 'none', when: 0, side: 1, until: 0 });

export class Brains {
  private M = new Map<number, Mind>(); private wasSet = 0; private sorted = -99; /** in a lesson the others can be told to hold still */ calm = false;
  constructor(public b: Bout) {}
  private of(m: Man) { let q = this.M.get(m.id); if (!q) this.M.set(m.id, (q = mind())); return q; }

  /** who goes for which ball */
  private sort() {
    const B = this.b, early = B.t < 5; for (const team of [0, 1]) {
      const s = team ? 1 : -1, free = B.men.filter(m => m.team === team && m.where === 'in' && m.ball < 0 && m.bot), taken = new Set<number>(), pairs: [number, Man, Ball][] = []; for (const m of free) this.of(m).ball = -1;
      const runners = early ? new Set([...free].sort((a, c) => c.tn.fwd - a.tn.fwd || a.id - c.id).slice(0, 5).map(m => m.id)) : null;
      for (const q of B.balls) if (q.st === 'loose' && (q.z * s > 0.1 || (q.cold && Math.abs(q.z) < 0.2))) { const px = q.x + q.vx * 0.5, pz = q.z + q.vz * 0.5; for (const m of free) { if (q.cold && Math.abs(q.z) < 0.2 && runners && !runners.has(m.id)) continue; pairs.push([len(m.b.x - px, m.b.z - pz), m, q]); } for (const h of B.men) if (!h.bot && h.team === team && h.where === 'in' && h.ball < 0 && len(h.b.x - q.x, h.b.z - q.z) < 1.8 && B.t > 1) taken.add(q.id); }
      pairs.sort((a, c) => a[0] - c[0]); for (const [d, m, q] of pairs) { const I = this.of(m); if (I.ball >= 0 || taken.has(q.id)) continue; const enemy = q.cold ? Math.min(...B.men.filter(o => o.team !== team && o.where === 'in' && o.ball < 0).map(o => len(o.b.x - q.x, o.b.z - q.z)), 99) : 99; if (enemy < d - 1.6) continue; I.ball = q.id; taken.add(q.id); }
    }
  }

  cmd(m: Man): Cmd {
    const B = this.b, I = this.of(m), b = m.b, w = m.e.wits, s = m.team ? 1 : -1, c = idle(b.yaw); m.aimAt = null; if (this.wasSet !== B.set) { this.wasSet = B.set; this.M.clear(); return this.cmd(m); }
    if (!B.live) { c.yaw = m.team ? PI : 0; if (B.phase === 'set' || B.phase === 'done') { I.run = false; c.yaw = b.yaw; } return c; } if (this.calm) { c.yaw = this.turn(b.yaw, m.team ? PI : 0, 4); return c; }
    if (B.tick - this.sorted > 6) { this.sorted = B.tick; this.sort(); }
    if (B.tick >= I.next) this.think(m, I);
    let gx = I.gx, gz = I.gz, pace = I.hurry, yaw = I.look, pitch = 0;
    const armed = m.ball >= 0, cold = armed && B.balls[m.ball].cold;
    if (cold) { gz = s * (ATTACK + 1.4); gx = b.x; pace = 1; yaw = m.team ? PI : 0; if (B.rnd() < 0.004) pace = 0.9; }
    else if (!armed && I.ball >= 0) { const q = B.balls[I.ball]; if (q.st === 'loose') { const t = clamp(len(q.x - b.x, q.z - b.z) / 5, 0, 0.7); gx = clamp(q.x + q.vx * t, -W / 2 + 0.3, W / 2 - 0.3); gz = q.z + q.vz * t; pace = 1; if (len(q.x - b.x, q.z - b.z) < 2.5) pitch = -0.4; if (B.t < 3) yaw = m.team ? PI : 0; } else I.ball = -1; }
    else if (armed && !I.run && I.hold <= 0 && I.had === m.ball) this.pick(m, I);
    if (armed && I.had !== m.ball) { I.had = m.ball; I.hold = B.t < 9 ? 90 + B.rnd() * 430 : 90 + B.rnd() * lerp(440, 340, w); } else if (!armed) I.had = -1;
    if (armed && !cold) {
      I.hold--; const v = B.volley[m.team]; if (!I.run && I.hold > 12 && B.tick - v < 14 && B.tick - v > 1 && m.held > 0.5 && B.rnd() < 0.01 + w * 0.03) I.hold = 0;
      if (I.run) { const r = this.attack(m, I, c); gx = r[0]; gz = r[1]; yaw = r[2]; pitch = r[3]; pace = 1; }
    } else I.run = false;
    // ---- something coming
    this.watch(m, I); if (I.threat >= 0) {
      const q = B.balls[I.threat % 16]; if (q.st !== 'live' || q.n * 16 + q.id !== I.threat) I.threat = -1; else if (B.tick >= I.at) {
        const [t, , , side] = passes(q, m), a = headingOf(q.x - b.x, q.z - b.z); if (I.plan !== 'none') { yaw = a; pitch = 0; if (I.plan !== 'block') c.throw = false; }
        if (I.plan === 'catch') { gx = b.x; gz = b.z; if (t < I.when) c.catch = true; } else if (I.plan === 'block') c.catch = t < I.when + 0.25;
        else if (I.plan === 'dash' && t < I.when) { const px = -q.vz, pz = q.vx, l = len(px, pz) || 1, k = side > 0 ? 1 : -1; let dx = (px / l) * k, dz = (pz / l) * k; if (Math.abs(b.x + dx * 1.6) > W / 2 - 0.3) { dx = -dx; dz = -dz; } c.x = dx; c.z = dz; c.yaw = this.turn(b.yaw, yaw, 9 + w * 6); if (b.s === S.Run && m.cool <= 0) c.dodge = true; else if (b.s === S.Run && t < 0.22) { c.x = c.z = 0; c.dodge = !m.pd || m.duck; } I.until = B.tick + 5; return c; }
        else if (I.plan === 'duck') { if (t < I.when) { c.dodge = true; I.until = B.tick + 9; } gx = b.x; gz = b.z; } else if (I.plan === 'jump' && t < 0.3) c.jump = true; else if (I.plan === 'lean') { gx = b.x + (side > 0 ? -1 : 1) * Math.sign(q.vz || 1) * 1.5; pace = 1; }
      }
    } else if (B.tick < I.until && m.duck) c.dodge = true;
    const dx = gx - b.x, dz = gz - b.z, d = len(dx, dz), k = d < 0.12 ? 0 : Math.min(1, d * 1.6) * pace; if (k) { c.x = (dx / d) * k; c.z = (dz / d) * k; if (Math.abs(b.vx) + Math.abs(b.vz) < 0.2 && B.rnd() < 0.02) c.x += B.rnd() - 0.5; }
    c.yaw = this.turn(b.yaw, yaw, 7 + w * 6); c.pitch = pitch; return c;
  }
  private turn(a: number, to: number, rate: number) { const d = angleBetween(a, to); return a + clamp(d, -rate * TICK, rate * TICK); }

  /** Where to be and whom to watch, a few times a second. */
  private think(m: Man, I: Mind) {
    const B = this.b, b = m.b, s = m.team ? 1 : -1, w = m.e.wits; I.next = B.tick + 26 + Math.floor(B.rnd() * 50);
    const foes = B.men.filter(o => o.team !== m.team && o.where === 'in'), guns = foes.filter(o => o.ball >= 0).length, mine = B.men.filter(o => o.team === m.team && o.where === 'in'), i = mine.indexOf(m), n = mine.length;
    const slot = -W / 2 + (W / (n + 1)) * (i + 1), deep = m.ball >= 0 ? 5 + B.rnd() * 2.6 : guns > 2 ? 7 + B.rnd() * 2.2 : guns ? 6 + B.rnd() * 2.8 : 3.8 + B.rnd() * 2.6;
    I.gx = clamp(slot + (B.rnd() - 0.5) * (n > 4 ? 1.6 : 4), -W / 2 + 0.6, W / 2 - 0.6); I.gz = s * Math.min(deep, D / 2 - 0.6); I.hurry = 0.35 + B.rnd() * 0.5; if (len(I.gx - b.x, I.gz - b.z) > 3) I.hurry = 0.9;
    let best = -9, at: Man | null = null; for (const o of foes) { const d = len(o.b.x - b.x, o.b.z - b.z), v = (o.charge >= 0 ? 3 : 0) + (o.ball >= 0 ? 2 : 0) - d * 0.12 + B.rnd() * (2 - w); if (v > best) { best = v; at = o; } } I.look = at ? headingOf(at.b.x - b.x, at.b.z - b.z) : m.team ? PI : 0;
  }

  /** Choose somebody to throw at. */
  private pick(m: Man, I: Mind) {
    const B = this.b, w = m.e.wits; let best = -99; I.foe = -1; for (const o of B.men) if (o.team !== m.team && o.where === 'in') {
      const d = len(o.b.x - m.b.x, o.b.z - m.b.z), away = Math.abs(angleBetween(o.b.yaw, headingOf(m.b.x - o.b.x, m.b.z - o.b.z))), others = B.men.reduce((k, p) => k + +(p !== m && p.team === m.team && this.M.get(p.id)?.run === true && this.M.get(p.id)!.foe === o.id), 0);
      const v = -d * 0.32 + w * (away * 0.8 + (o.ball < 0 ? 0.3 : -0.4) + (o.thrown < 0.7 ? 1.5 : 0) + (o.charge >= 0 ? 0.8 : 0)) - others * (o.bot ? 0.4 : 0.9 + (1 - w)) + B.rnd() * 2.2; if (v > best) { best = v; I.foe = o.id; } }
    if (I.foe < 0) return; I.run = true; I.want = lerp(0.72 + B.rnd() * 0.5, 0.92 + B.rnd() * 0.16, w); I.fake = B.rnd() < 0.05 + w * 0.13 ? 0.4 + B.rnd() * 0.4 : 0; I.high = [0.55, 0.95, 1.1, 1.3][Math.floor(B.rnd() * 4)]; I.err = B.bell();
  }
  private attack(m: Man, I: Mind, c: Cmd): [number, number, number, number] {
    const B = this.b, b = m.b, s = m.team ? 1 : -1, w = m.e.wits, o = B.men[I.foe]; if (!o || o.where !== 'in') { I.run = false; c.throw = m.charge >= 0; c.catch = m.charge >= 0; I.hold = 6; return [b.x, b.z, b.yaw, 0]; }
    const p = Bout.power(m), v = Bout.speed(m, Math.max(m.charge, m.tn.fill * 0.9)), t = Bout.arc(B.hand(m), [o.b.x, 1, o.b.z], v)[3] + (1 - w) * 0.05, lead = lerp(0.25, 0.92, w), k = o.b.s === S.Dash ? 0.3 : 1, x = clamp(o.b.x + o.b.vx * t * lead * k + I.err * (1 - w) * 0.5, -W / 2 + 0.2, W / 2 - 0.2), z = o.b.z + o.b.vz * t * lead * k, y = Math.min(I.high, o.b.h * 0.75), yaw = headingOf(x - b.x, z - b.z), d = len(x - b.x, z - b.z);
    m.aimAt = [x, y, z]; const start = Math.abs(b.z) < 1 + m.tn.fill * m.tn.fwd * 0.6 && m.charge < 0 && B.rnd() > 0.03; let gz = s * 0.45, gx = b.x + (x - b.x) * 0.25;
    if (start) { gz = s * 5; I.hold--; if (I.hold < -90) c.throw = true; } else c.throw = m.charge < 0 ? Math.abs(angleBetween(b.yaw, yaw)) < 0.5 : p < 1 && m.charge < m.tn.fill * I.want ? true : false;
    if (I.fake && m.charge > m.tn.fill * I.fake) { c.catch = true; c.throw = true; I.run = false; I.hold = 20 + B.rnd() * 60; I.fake = 0; } if (m.charge >= 0 && Math.abs(b.z) < 0.6 && p > 0.6) c.throw = false;
    if (m.charge >= 0 && !c.throw) { I.run = false; I.next = 0; I.hold = 60 + B.rnd() * lerp(170, 70, w); }
    return [gx, gz, yaw, atan2(y - EYE, Math.max(0.5, d))];
  }

  /** Notice a throw, then settle on what to do about it. */
  private watch(m: Man, I: Mind) {
    const B = this.b, w = m.e.wits; if (I.threat >= 0) return; for (const q of B.balls) {
      if (q.st !== 'live' || B.men[q.by].team === m.team) continue; const P = passes(q, m, 1), Q = passes(q, m, 0), [t, d, y] = P[1] < Q[1] ? P : Q; if (t > 1.4 || d > 0.62 + (1 - w) * 0.12 || y > 2.3) continue; const key = q.n * 16 + q.id; if (I.at === -key) continue;
      const blind = Math.abs(angleBetween(m.b.yaw, headingOf(q.x - m.b.x, q.z - m.b.z))) > 1.5, late = lerp(0.36, 0.15, w) + B.rnd() * 0.1 + (blind ? 0.22 : 0) + (m.charge >= 0 || m.follow < 0.35 ? 0.1 : 0) - (blind ? 0 : 0.04 + w * 0.07); if (B.rnd() < lerp(0.3, 0.05, w)) { I.at = -key; continue; }
      const v = len(q.vx, q.vz), wait = Math.max(0, late - q.t); if (wait > t) { I.at = -key; continue; } I.threat = key; I.at = B.tick + Math.round(wait / TICK); const bold = lerp(0.12, 0.33, w) + (m.tn.window - 0.45) * 1.2 - (v - 15) * 0.022 + (B.alive(m.team) < 4 ? 0.12 : 0);
      if (m.ball < 0 && y > 0.35 && y < 1.85 && B.rnd() < bold) { I.plan = 'catch'; I.when = m.tn.window * 0.5 + B.bell() * lerp(0.26, 0.09, w); } else if (m.ball >= 0 && B.rnd() < 0.42 && y > 0.6) { I.plan = 'block'; I.when = 0.12 + B.rnd() * 0.12; }
      else if (y > 1.25 && B.rnd() < 0.55) { I.plan = 'duck'; I.when = 0.34 + B.rnd() * 0.12; } else if (y < 0.42 && B.rnd() < 0.6) { I.plan = 'jump'; } else if (m.cool <= 0 || t > 0.5) { I.plan = 'dash'; I.when = 0.36 + B.rnd() * 0.16; } else { I.plan = 'lean'; I.when = 0; } return;
    }
  }
}
