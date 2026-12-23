// "Attacking moments": a playable chance in live matches. The match engine hands over one of the
// user's natural attacks; the player swipes to pass or shoot and the result goes back into the match.
// The moment is turn-based: everything stands still until a swipe, then the ball travels and the
// players move while it is in the air, then everything freezes again for the next touch.
// The ball goes where you swipe; its bend curls it a little, its speed sets power and height.
// Coordinates: x 0..100 across the pitch, y 0 at the goal line up to 100 at halfway, z up.

export interface Pt { x: number; y: number }
export interface Actor extends Pt {
  id: number; name: string;
  fin: number; pas: number; cmp: number; tec: number; hea: number; pace: number;
  lon?: number; str?: number; fir?: number; dri?: number;   // long shots, strength, first touch, dribbling (older scenes may lack them)
}
export type SceneKind = 'central' | 'wide' | 'edge';
export interface Scene {
  kind: SceneKind;
  holder: number;              // index into actors
  actors: Actor[];             // our players: [carrier, runner, runner]
  defs: Pt[];                  // their outfield defenders
  gk: number;                  // their keeper's ability (1-99)
  defQ: number;                // their defensive quality (1-99)
  closing: number;             // how fast defenders close down, units per second
  passes: number;
  moves?: number;              // passes and dribbles so far (older saves may lack it)
  crossed: boolean;            // the ball came in from a wide position: headers
  airborne?: number;           // how high the ball was when the carrier received it (a header or volley if high)
}

export const GOAL = { l: 42, r: 58 };
/** How many touches (passes and dribbles) you get before you must shoot. */
export const MAX_MOVES = 8;
export const MAX_PASSES = MAX_MOVES;
/** Furthest one tap's dribble goes (pitch units). */
export const DRIBBLE_MAX = 11;
export const TACKLE_R = 3;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const gauss = (rnd: () => number) => { let u = 0; while (u === 0) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); };
const at = (a: Actor, k: 'lon' | 'str' | 'fir' | 'dri', fb: number) => a[k] ?? fb;

// ---------- what makes a player better at this ----------
/** Shot power: long shots, finishing and strength (0.8 weak .. 1.2 a hammer). */
export const shotStrength = (a: Actor) => 0.8 + 0.4 * (at(a, 'lon', a.fin) * 0.5 + a.fin * 0.2 + at(a, 'str', 60) * 0.3) / 99;
/** How much of the swipe's bend the player can put on the ball: technique. */
export const curlSkill = (a: Actor) => 0.35 + 0.65 * a.tec / 99;
/** Beating a man: dribbling, technique and pace. */
export const dribbleSkill = (a: Actor) => at(a, 'dri', a.tec) * 0.6 + a.tec * 0.2 + a.pace * 0.2;
/** Running speed in pitch units per second. */
const runSpeed = (a: Actor) => 4.5 + a.pace / 99 * 5;

/** Engine chance type → scene layout. */
export function sceneKind(type: string): SceneKind {
  return type === 'cross' || type === 'cutback' ? 'wide' : type === 'long' ? 'edge' : 'central';
}

/** Lay out a scene. `rnd` jitters positions so every moment looks a little different. */
export function buildScene(kind: SceneKind, us: Actor[], gk: number, defQ: number, attQ: number, counter: boolean, rnd: () => number): Scene {
  const j = (v: number, r = 4) => v + (rnd() - 0.5) * 2 * r;
  const flip = rnd() < 0.5;
  const fx = (x: number) => (flip ? 100 - x : x);
  let pos: Pt[], defs: Pt[];
  if (kind === 'wide') {
    pos = [{ x: fx(j(84, 3)), y: j(27, 4) }, { x: fx(j(52, 4)), y: j(14, 3) }, { x: fx(j(38, 4)), y: j(24, 3) }];
    defs = [{ x: fx(j(48, 3)), y: j(9, 2) }, { x: fx(j(58, 4)), y: j(17, 3) }, { x: fx(j(77, 3)), y: j(31, 3) }];
  } else if (kind === 'edge') {
    pos = [{ x: j(50, 6), y: j(33, 3) }, { x: fx(j(30, 4)), y: j(22, 4) }, { x: fx(j(69, 4)), y: j(25, 4) }];
    defs = [{ x: j(44, 3), y: j(25, 2) }, { x: j(57, 3), y: j(24, 2) }, { x: j(50, 4), y: j(13, 2) }];
  } else {
    pos = [{ x: j(50, 7), y: j(44, 4) }, { x: fx(j(37, 5)), y: j(28, 4) }, { x: fx(j(64, 5)), y: j(31, 4) }];
    defs = counter
      ? [{ x: j(44, 4), y: j(25, 3) }, { x: j(60, 4), y: j(19, 3) }]
      : [{ x: j(43, 4), y: j(35, 3) }, { x: j(58, 4), y: j(32, 3) }, { x: j(50, 4), y: j(18, 3) }];
  }
  const actors = us.slice(0, 3).map((a, i) => ({ ...a, ...pos[i] }));
  const edge = clamp(defQ / Math.max(30, attQ), 0.6, 1.6);
  return { kind, holder: 0, actors, defs, gk, defQ, closing: 3.2 * edge + 1.6, passes: 0, moves: 0, crossed: false };
}

// ---------- movement (only while the ball is travelling) ----------
/** Where a runner is heading: into the box, spread across the goal. */
function runTarget(sc: Scene, i: number, holder = sc.holder): Pt {
  const others = [0, 1, 2].filter(k => k !== holder);
  const lane = i === others[0] ? -1 : 1;
  const hx = sc.actors[holder].x;
  if (sc.kind === 'wide' && holder === 0) return { x: 50 + (hx > 50 ? -1 : 1) * (lane < 0 ? 2 : 10), y: lane < 0 ? 9 : 15 };
  return { x: clamp(hx + lane * 13, 30, 70), y: clamp(sc.actors[holder].y - 12, 8, 30) };
}
function stepToward(p: Pt, t: Pt, v: number) {
  const dd = dist(p, t);
  if (dd > 0.05) { const k = Math.min(v, dd) / dd; p.x += (t.x - p.x) * k; p.y += (t.y - p.y) * k; }
}
/**
 * Run the scene for dt seconds while the ball is travelling towards `target` (a pitch point, and the
 * index of the team-mate who will receive it, if any). Runners make their runs, the receiver goes to
 * meet the ball, the passer follows play, defenders close the ball's destination and mark runners.
 */
export function moveScene(sc: Scene, dt: number, target: Pt, recv?: number) {
  sc.actors.forEach((a, i) => {
    if (i === recv) { stepToward(a, target, runSpeed(a) * dt); return; }
    if (i === sc.holder) { stepToward(a, { x: a.x, y: Math.max(8, a.y - 6) }, runSpeed(a) * 0.5 * dt); return; }
    stepToward(a, runTarget(sc, i, recv ?? sc.holder), runSpeed(a) * dt);
  });
  moveDefs(sc, dt, target, recv);
}
/** Defenders: the nearest to where the ball is going presses it; the others pick up runners. */
function moveDefs(sc: Scene, dt: number, target: Pt, recv?: number) {
  let ni = 0, nd = 1e9;
  sc.defs.forEach((d, i) => { const x = dist(d, target); if (x < nd) { nd = x; ni = i; } });
  sc.defs.forEach((d, i) => {
    const t = i === ni ? target : markTarget(sc, d, recv);
    stepToward(d, t, sc.closing * (i === ni ? 1 : 0.6) * dt);
  });
}
/** A covering defender heads for a point goal-side of the nearest runner. */
function markTarget(sc: Scene, d: Pt, recv?: number): Pt {
  let best: Actor | undefined, bd = 1e9;
  sc.actors.forEach((a, i) => { if (i === sc.holder || i === recv) return; const x = dist(a, d); if (x < bd) { bd = x; best = a; } });
  if (!best) return d;
  const b = best as Actor;
  return { x: b.x + (50 - b.x) * 0.25, y: Math.max(3, b.y - 3) };
}
// ---------- the kick: the ball goes where you swipe ----------
// No "pass or shot" decision: the ball flies along the swipe. If a team-mate can get to it, it's a pass;
// if it crosses the goal line, it's a shot; a defender (or the keeper) may get there first.
export const GOAL_HT = 5.2;          // crossbar height (the goal is drawn 1.5x real size)
const GRAV = 14.4;                   // units/s² (1 unit ≈ 0.68 m)

/** A kick: the path drawn with the finger on the pitch (from the ball), and power 0.3..1.5. */
export interface KickIn { pts: Pt[]; power: number }
export interface BallPt { t: number; x: number; y: number; z: number }
export type ShotOutcome = 'goal' | 'saved' | 'wide' | 'over' | 'post' | 'blocked';
export type KickEnd =
  | { kind: 'pass'; to: number }
  | { kind: 'cut'; by: number }                  // by -1: the keeper claims it
  | { kind: 'shot'; outcome: ShotOutcome; landX: number; z: number; keeperX: number; xg: number }
  | { kind: 'loose' };
export interface KickSim { path: BallPt[]; end: KickEnd; onTarget: boolean; curl: number; speed: number; header: boolean }

/** Ball speed off the boot (units/s): the swipe's power times the player's striking strength. */
export const kickSpeed = (a: Actor, power: number) => (14 + 26 * clamp(power, 0.3, 1.5)) * shotStrength(a);
/** Upward speed: a gentle swipe keeps it on the floor, a fast flick lifts it. */
export const kickLift = (power: number) => Math.max(0, clamp(power, 0.3, 1.5) - 0.85) * 16;
/** Running speed in pitch units per second (exported for the screen). */
export const runPace = (a: Actor) => runSpeed(a);

/**
 * The ball's line on the ground follows the path you drew from the ball, then carries straight on in the
 * direction you finished. `fidelity` (0..1) is how much of the drawn bend the player can actually put on
 * it (the rest straightens towards a direct line); `err` turns the whole path by a small angle.
 */
export function drawnPath(from: Pt, pts: Pt[], fidelity: number, err = 0) {
  // drawn relative to the ball, so it always starts at the ball
  const o = pts[0], raw = pts.map(p => ({ x: from.x + p.x - o.x, y: from.y + p.y - o.y }));
  const end = raw[raw.length - 1], cx = end.x - from.x, cy = end.y - from.y, CL2 = cx * cx + cy * cy || 1;
  const c = Math.cos(err), sn = Math.sin(err);
  let dev = 0;
  const q = raw.map(p => {
    const t = ((p.x - from.x) * cx + (p.y - from.y) * cy) / CL2, ox = from.x + cx * t, oy = from.y + cy * t;
    const d = (p.x - ox) * (-cy) + (p.y - oy) * cx;          // signed sideways distance × chord length
    if (Math.abs(d) > Math.abs(dev)) dev = d;
    const bx = ox + (p.x - ox) * fidelity - from.x, by = oy + (p.y - oy) * fidelity - from.y;
    return { x: from.x + bx * c - by * sn, y: from.y + bx * sn + by * c };
  });
  const cum = [0];
  for (let i = 1; i < q.length; i++) cum.push(cum[i - 1] + Math.hypot(q[i].x - q[i - 1].x, q[i].y - q[i - 1].y));
  const total = cum[cum.length - 1];
  // the direction it leaves the drawing in: the last ~3 units drawn, so a wobble at the very end doesn't send it astray
  let j = q.length - 1;
  while (j > 0 && total - cum[j] < 3) j--;
  const last = q[q.length - 1], tl = Math.hypot(last.x - q[j].x, last.y - q[j].y) || 1;
  const ux = total > 0 ? (last.x - q[j].x) / tl : 0, uy = total > 0 ? (last.y - q[j].y) / tl : -1;
  const curl = clamp(dev / CL2 * 4 * fidelity, -1, 1);        // how bent the ball's path is, for the keeper
  const at = (sd: number): Pt => {
    if (sd >= total) return { x: last.x + ux * (sd - total), y: last.y + uy * (sd - total) };
    let i = 1; while (i < cum.length - 1 && cum[i] < sd) i++;
    const k = (sd - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
    return { x: q[i - 1].x + (q[i].x - q[i - 1].x) * k, y: q[i - 1].y + (q[i].y - q[i - 1].y) * k };
  };
  return { at, curl };
}
/** A drawn path for tests and the AI: from the ball towards `to`, bowed by `bend` (-1..1, + bows right). */
export function arcPts(from: Pt, to: Pt, bend = 0, n = 12): Pt[] {
  const vx = to.x - from.x, vy = to.y - from.y, L = Math.hypot(vx, vy) || 1, nx = -vy / L, ny = vx / L;
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, off = 4 * bend * 0.25 * L * t * (1 - t); return { x: from.x + vx * t + nx * off, y: from.y + vy * t + ny * off }; });
}

/**
 * Simulate a kick along the drawn path. power 0.3..1.5 from how fast you let go.
 * opts.preview: no randomness and no defenders.
 */
export function simulateKick(sc: Scene, kick: KickIn, rnd: () => number, opts: { preview?: boolean } = {}): KickSim {
  const a = sc.actors[sc.holder];
  const from = { x: a.x, y: a.y };
  const pw = clamp(kick.power, 0.3, 1.5);
  // a touch of human error: small, smaller for better players, bigger when you leather it
  // met in the air (a header or volley from a cross): less power, less control
  const header = (sc.airborne ?? 0) > 1.2;
  const skill = header ? (a.hea * 2 + a.cmp) / 3 : (a.pas + a.fin + a.tec) / 3;
  const err = opts.preview ? 0 : gauss(rnd) * (Math.PI / 180) * 1.1 * (header ? 3 : 1) * (1.45 - skill / 99) * (1 + Math.max(0, pw - 1.15) * 2.5);
  // better technique follows more of the drawn bend; a header just goes in the direction you drew
  const pts = header && kick.pts.length > 1 ? [kick.pts[0], kick.pts[kick.pts.length - 1]] : kick.pts;
  const dp = drawnPath(from, pts.length > 1 ? pts : [from, { x: from.x, y: from.y - 1 }], curlSkill(a), err);
  const curl = dp.curl, ground = dp.at;
  const v0 = kickSpeed(a, pw) * (header ? 0.6 : 1);
  let vz = header ? 1.5 : kickLift(pw) * (opts.preview ? 1 : 1 + gauss(rnd) * 0.06);
  // heading for the goal mouth? then team-mates let it go through
  let onTarget = false;
  for (let sd = 0; sd < 90; sd += 0.5) { const p = ground(sd); if (p.y <= 0) { onTarget = p.x > GOAL.l - 1 && p.x < GOAL.r + 1; break; } }
  const kx = keeperAt(from);
  const path: BallPt[] = [{ t: 0, x: from.x, y: from.y, z: 0 }];
  const tried = new Set<number>();
  const canPass = (sc.moves ?? sc.passes) < MAX_MOVES;
  let sd = 0, v = v0, z = 0, t = 0, prev = { x: from.x, y: from.y, z: 0 };
  const dt = 1 / 60;
  while (t < 4) {
    t += dt;
    sd += v * dt;
    v = Math.max(0, v - (z > 0.05 ? 0.8 : 5) * dt);
    vz -= GRAV * dt; z += vz * dt;
    if (z < 0) { if (vz < -2.5) { vz = -vz * 0.45; v *= 0.85; } else vz = 0; z = 0; }
    const g = ground(sd), b = { t, x: g.x, y: g.y, z };
    path.push(b);
    // the goal line
    if (b.y <= 0 && prev.y > 0) {
      const k = prev.y / (prev.y - b.y), lx = prev.x + (b.x - prev.x) * k, lz = prev.z + (b.z - prev.z) * k;
      return { path, end: shotEnd(sc, from, lx, lz, t, curl, kx, rnd, opts.preview), onTarget, curl, speed: v0, header };
    }
    // team-mates run to meet it
    if (canPass && t > 0.08 && (!onTarget || b.y > 22) && z < 3) {
      for (let i = 0; i < sc.actors.length; i++) {
        if (i === sc.holder) continue;
        const m = sc.actors[i];
        if (dist(m, b) <= Math.min(8, 1.8 + runSpeed(m) * Math.max(0, t - 0.15) * 0.6)) return { path, end: { kind: 'pass', to: i }, onTarget, curl, speed: v0, header };
      }
    }
    if (!opts.preview && t > 0.1) {
      // defenders: each gets one go when the ball comes within his reach, if it's low enough
      for (let i = 0; i < sc.defs.length; i++) {
        if (tried.has(i) || z > 2.5) continue;
        const r = Math.min(3, 0.9 + sc.defQ / 99 * 0.6 + sc.closing * Math.max(0, t - 0.3) * 0.4);
        if (dist(sc.defs[i], b) <= r) {
          tried.add(i);
          if (rnd() < clamp(0.75 - v / 140, 0.2, 0.7)) return { path, end: onTarget ? { kind: 'shot', outcome: 'blocked', landX: b.x, z: b.z, keeperX: kx, xg: shotXg(sc) } : { kind: 'cut', by: i }, onTarget, curl, speed: v0, header };
        }
      }
      // the keeper comes for balls into the six-yard box
      if (!onTarget && !tried.has(-1) && b.y < 7 && z < 3.2 && Math.abs(b.x - kx) < 2 + sc.gk / 99 * 1.5) {
        tried.add(-1);
        if (rnd() < 0.8) return { path, end: { kind: 'cut', by: -1 }, onTarget, curl, speed: v0, header };
      }
    }
    if (b.x < -2 || b.x > 102 || b.y > 100) return { path, end: { kind: 'loose' }, onTarget, curl, speed: v0, header };
    if (v < 1.5 && z === 0) break;
    prev = b;
  }
  // it didn't go straight to anyone: whoever gets to it first has it. A team-mate who gets there before
  // their defenders (and their keeper, near goal) collects it: still a pass, and you play on.
  const stop = path[path.length - 1];
  const inPlay = stop.x > 0 && stop.x < 100 && stop.y > 0.5 && stop.y < 100;
  if (canPass && inPlay && !opts.preview) {
    let bi = -1, bt = 1e9;
    sc.actors.forEach((m, i) => { if (i === sc.holder) return; const tt = Math.max(0, dist(m, stop) - 1.5) / runSpeed(m); if (tt < bt) { bt = tt; bi = i; } });
    const dt2 = Math.min(...sc.defs.map(d => Math.max(0, dist(d, stop) - 1.5) / sc.closing), stop.y < 7 ? Math.abs(stop.x - kx) / 4 : 1e9);
    if (bi >= 0 && bt < dt2 * 0.9 && bt < 3) {
      // the ball waits for him
      for (let k = 1, n = Math.ceil(Math.max(0, bt - stop.t) * 60); k <= n; k++) path.push({ t: stop.t + k / 60, x: stop.x, y: stop.y, z: 0 });
      return { path, end: { kind: 'pass', to: bi }, onTarget, curl, speed: v0, header };
    }
  }
  return { path, end: { kind: 'loose' }, onTarget, curl, speed: v0, header };
}

/** The ball reached the goal line at (lx, height lz) after t seconds. */
function shotEnd(sc: Scene, from: Pt, lx: number, lz: number, t: number, curl: number, kx: number, rnd: () => number, preview?: boolean): KickEnd {
  const xg = shotXg(sc);
  const base = { landX: lx, z: lz, keeperX: kx, xg };
  const nearPost = Math.min(Math.abs(lx - GOAL.l), Math.abs(lx - GOAL.r));
  const inside = lx > GOAL.l && lx < GOAL.r;
  if ((nearPost < 0.45 && lz < GOAL_HT) || (inside && Math.abs(lz - GOAL_HT) < 0.3)) return { kind: 'shot', outcome: 'post', ...base };
  if (!inside) return { kind: 'shot', outcome: 'wide', ...base };
  if (lz > GOAL_HT) return { kind: 'shot', outcome: 'over', ...base };
  if (preview) return { kind: 'shot', outcome: 'goal', ...base };
  // the keeper: reacts, then moves; a harder shot gives him less time, a curler and the top corner are harder to reach
  const vk = 9.5 + sc.gk / 99 * 7;
  const close = Math.max(0, 22 - Math.hypot(from.x - 50, from.y)) * 0.32;     // off his line to narrow the angle
  const reach = 1.3 + close + Math.min(8, Math.max(0, t - 0.2) * vk);
  const need = Math.abs(lx - kx) + Math.max(0, lz - 3) * 0.7 + Math.abs(curl) * 1.2;
  return { kind: 'shot', outcome: need < reach * (0.8 + 0.4 * rnd()) ? 'saved' : 'goal', ...base };
}

/** A pass that arrived: the team-mate has it. */
export function receive(sc: Scene, to: number, at: BallPt) {
  if (sc.kind === 'wide' && sc.holder === 0 && (at.z > 1 || Math.abs(sc.actors[0].x - 50) > 22)) sc.crossed = true;
  sc.holder = to; sc.passes++; sc.moves = (sc.moves ?? sc.passes - 1) + 1; sc.airborne = at.z;
  const r = sc.actors[to]; r.x = at.x; r.y = at.y;
}
/** First touch under pressure: a defender who got close can nick it. Returns true if the ball is lost. */
export function contested(sc: Scene, rnd: () => number, height = 0): boolean {
  const r = sc.actors[sc.holder];
  const nd = Math.min(...sc.defs.map(d => dist(d, r)));
  const touch = at(r, 'fir', r.tec) / 99;
  const high = Math.max(0, height - 1.5) * 0.05 * (1.3 - touch);     // bringing down a high ball
  const press = nd < 2.2 ? (1 - nd / 2.2) * 0.45 * (1.25 - touch) : 0;
  return rnd() < press + high;
}

/** Chance quality before the shot, for the stats (expected goals). */
export function shotXg(sc: Scene): number {
  const s = sc.actors[sc.holder];
  const d = Math.hypot(s.x - 50, s.y);
  const angle = clamp(1 - Math.abs(s.x - 50) / 60, 0.3, 1);
  return clamp(0.62 * Math.exp(-d / 15) * angle * (sc.crossed ? 0.6 : 1), 0.02, 0.65);
}

/** Where their keeper stands: on the line from the ball to the middle of the goal, never outside his posts. */
export function keeperAt(s: Pt): number { return clamp(50 + (s.x - 50) * 0.3, GOAL.l + 1.5, GOAL.r - 1.5); }

/** Moments per match: 2 in an even game, +1 per 2 points of strength advantage, never fewer than 1, at most 6. */
export function momentsFor(edge: number): number { return clamp(Math.round(2 + edge / 2), 1, 6); }

// ---------- dribbling: tap where to run with the ball ----------
export interface DribbleFrame { t: number; hold: Pt; ball: Pt; mates: Pt[]; defs: Pt[] }
export interface DribbleSim { frames: DribbleFrame[]; end: { kind: 'kept' } | { kind: 'tackled'; by: number }; to: Pt }   // by -1: the keeper
/**
 * The carrier runs at `to` (at most DRIBBLE_MAX away) with the ball at his feet. Team-mates keep making
 * runs; the nearest defender comes to close him down and every defender who gets close has one go at a
 * tackle: likelier for a good defence against a poor dribbler. A beaten defender is left behind.
 * Moves the scene to where everyone ends up, and returns the frames to show it.
 */
export function dribble(sc: Scene, to: Pt, rnd: () => number): DribbleSim {
  const h = sc.actors[sc.holder];
  let tx = clamp(to.x, 3, 97), ty = clamp(to.y, 2.5, 95);
  const d0 = Math.hypot(tx - h.x, ty - h.y);
  if (d0 > DRIBBLE_MAX) { tx = h.x + (tx - h.x) * DRIBBLE_MAX / d0; ty = h.y + (ty - h.y) * DRIBBLE_MAX / d0; }
  const target = { x: tx, y: ty };
  const v = runSpeed(h) * 0.82, skill = dribbleSkill(h);
  const ux = d0 > 0.01 ? (tx - h.x) / Math.hypot(tx - h.x, ty - h.y) : 0, uy = d0 > 0.01 ? (ty - h.y) / Math.hypot(tx - h.x, ty - h.y) : -1;
  const frames: DribbleFrame[] = [];
  const snap = (t: number) => frames.push({ t, hold: { x: h.x, y: h.y }, ball: { x: h.x + ux * 0.9, y: h.y + uy * 0.9 }, mates: sc.actors.map(a => ({ x: a.x, y: a.y })), defs: sc.defs.map(d => ({ x: d.x, y: d.y })) });
  const tried = new Map<number, number>();   // defender → when he last went in (he can go again once he recovers)
  const dt = 1 / 60;
  let t = 0, end: DribbleSim['end'] = { kind: 'kept' }, kTried = false;
  snap(0);
  sc.moves = (sc.moves ?? sc.passes) + 1; sc.airborne = 0;
  for (let n = 0; n < 600; n++) {
    t += dt;
    stepToward(h, target, v * dt);
    sc.actors.forEach((a, i) => { if (i !== sc.holder) stepToward(a, runTarget(sc, i), runSpeed(a) * 0.75 * dt); });
    moveDefs(sc, dt, h);
    const ball = { x: h.x + ux * 0.9, y: h.y + uy * 0.9 };
    for (let i = 0; i < sc.defs.length; i++) {
      const d = sc.defs[i];
      if (t - (tried.get(i) ?? -9) < 0.8 || Math.min(dist(d, ball), dist(d, h)) > 1.9) continue;
      tried.set(i, t);
      if (rnd() < clamp(0.5 + (sc.defQ - skill) / 110, 0.18, 0.8)) { end = { kind: 'tackled', by: i }; d.x = ball.x; d.y = ball.y; break; }
      // beaten: he is left a step behind (but recovers)
      d.x -= ux * 1.5; d.y -= uy * 1.5;
    }
    // too close to goal: the keeper comes out and spreads himself at your feet
    if (end.kind === 'kept' && !kTried && h.y < 9 && Math.abs(h.x - keeperAt(h)) < 7) {
      kTried = true;
      if (rnd() < 0.3 + sc.gk / 99 * 0.35) end = { kind: 'tackled', by: -1 };
    }
    snap(t);
    if (end.kind === 'tackled' || dist(h, target) < 0.05) break;
  }
  return { frames, end, to: target };
}
