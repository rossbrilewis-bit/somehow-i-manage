// A pretend person: a real thumb path on the glass, 240 looks a second, with a person's errors in timing and aim. Used to check that
// swinging works, that tapping does not, and how hard the game is.
import { Hand, TALL, WIDE } from '../src/app/hand'; import { REST, idle, type Cmd, type Man, type Match } from '../src/play/match'; import { Brains } from '../src/play/bot'; import { TH } from '../src/venues'; import { topOf } from '../src/play/ball';
export interface Way { /** spread of their timing, in real seconds */ time?: number; /** spread of where they sweep, in pad radii */ place?: number; /** how long and how quick: pad radii, and seconds for the sweep */ long?: number; secs?: number; /** angle: 0 up, pi down; a function picks one */ way?: (m: Man, M: Match) => number; /** do they slide the hand across to the ball? */ slide?: boolean; /** footwork */ walk?: boolean; /** instead of a sweep */ only?: 'tap' | 'nothing' | 'hold'; pace?: number; seed?: number; twitch?: number }
export function thumb(o: Way = {}) {
  const S = 80, h = new Hand(), pace = o.pace ?? 0.62, time = o.time ?? 0, place = o.place ?? 0; let s = o.seed ?? 7, now = 0, key = -1, down = false, x = 0, y = 0, Q: Brains | null = null, of: Match | null = null, plan: { t: number; a: number; dx: number; len: number; secs: number } | null = null, off = 0; h.S = S;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, bell = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.73, put = (k: 0 | 1 | 2, X: number, Y: number) => { x = X; y = Y; h.touch(k, X, Y, 0, 0, now); };
  return (m: Man, M: Match): Cmd => {
    if (of !== M) { of = M; Q = new Brains(M); } const c = idle(); now += 1000 / 120 / pace; if (o.walk !== false) { const [fx, fz] = Q!.feet(m); c.x = fx; c.z = fz; } const serve = M.server === m.id && M.rules.mode !== 'drill' || M.serving, tossing = serve && M.phase === 'toss';
    const k = M.id * 100 + M.n + (tossing ? 50 : 0); if (M.phase === 'serve') key = -1; /* a new throw is a new chance */ if (serve && M.phase === 'serve' && M.t > 0.4) { c.toss = true; if (!down) { down = true; put(0, 0, 0); } }
    // when the ball will be there, in real seconds, and where on the pad that is
    const b = M.ball, fall = tossing ? (b.vy + Math.sqrt(Math.max(0, b.vy * b.vy + 2 * 9.81 * (b.y - 0.96)))) / 9.81 : 0, q = tossing ? { lat: 0.1, y: 0.95, t: fall } : M.phase === 'rally' && M.next === m.id ? m.meet : null;
    if (q && k !== key && q.t < (tossing ? 9 : 0.5)) { key = k; off = bell() * time; const tin = -topOf(M.ball, m.dir), high = q.y - TH; plan = { t: now / 1000 + q.t / pace, a: o.way ? o.way(m, M) : tossing ? (rnd() < 0.5 ? Math.PI : 0) : tin < -60 && high < 0.3 ? Math.PI : (rnd() - 0.5) * 1.1, dx: bell() * place, len: (o.long ?? 1) * (0.85 + rnd() * 0.3), secs: (o.secs ?? 0.09) * (0.85 + rnd() * 0.3) }; }
    if (!q) { if (plan) { plan = null; if (down) { put(2, x, y); down = false; } } }
    else if (plan && k === key) {
      if (q.t > 0.06) plan.t = now / 1000 + q.t / pace; const T = plan.t - now / 1000 + off, X = (o.slide === false ? 0 : ((q.lat - REST[0]) / WIDE) * S) + plan.dx * S, Y = (-(q.y - REST[1]) / TALL) * S;
      if (o.only) { if (o.only === 'tap') { const at = T < 0.03 && T > -0.06; if (at && !down) { down = true; put(0, 0, 0); } else if (down && at) put(1, (rnd() - 0.5) * 6, (rnd() - 0.5) * 6 - (o.twitch ?? 0) * sat01(-T / 0.05)); else if (down) { put(2, x, y); down = false; } } else if (o.only === 'hold') { if (!down) { down = true; put(0, 0, 0); } put(1, x + (X - x) * 0.12, y + (Y - y) * 0.12); } }
      else {
        const ux = Math.sin(plan.a), uy = -Math.cos(plan.a), L = plan.len * S, half = plan.secs / 2, bx = X - ux * L * 0.6, by = Y - uy * L * 0.6; if (!down) { down = true; put(0, 0, 0); }
        for (let i = 0; i < 3; i++) { now += 0.001; const w = T + 0; if (w > half) { put(1, x + (bx - x) * 0.09, y + (by - y) * 0.09); } else { const u = Math.min(1, (half - w) / plan.secs); put(1, bx + ux * L * 1.2 * u, by + uy * L * 1.2 * u); } }
      }
    }
    const g = h.at(now), st = g.stroke; c.hx = REST[0] + g.dx; c.hy = REST[1] + g.dy; c.thumb = { live: g.live, held: g.held, stroke: st && { ...st, x0: REST[0] + st.x0, y0: REST[1] + st.y0 } }; return c;
  };
}
const sat01 = (v: number) => Math.max(0, Math.min(1, v));
