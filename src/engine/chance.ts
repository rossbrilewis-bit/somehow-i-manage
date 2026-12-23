// "Attacking moments": a playable chance in live matches. The match engine hands over one of the
// user's natural attacks; the player swipes to pass or shoot and the result goes back into the match.
// The moment is turn-based: everything stands still until a swipe, then the ball travels and the
// players move while it is in the air, then everything freezes again for the next touch.
// The swipe's direction picks the target, its bend curls the ball, its speed sets power and height.
// Coordinates: x 0..100 across the pitch, y 0 at the goal line up to 100 at halfway, z up.

export interface Pt { x: number; y: number }
export interface Actor extends Pt {
  id: number; name: string;
  fin: number; pas: number; cmp: number; tec: number; hea: number; pace: number;
  lon?: number; str?: number; fir?: number;     // long shots, strength, first touch (older scenes may lack them)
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
  crossed: boolean;            // the ball came in from a wide position: headers
}
/** One swipe, read in pitch units: chord direction, bend (-1..1, + bows to the right of travel), power 0.3..1.5. */
export interface Kick { dx: number; dy: number; curve: number; power: number }

export const GOAL = { l: 42, r: 58 };
export const MAX_PASSES = 3;
export const TACKLE_R = 3;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const gauss = (rnd: () => number) => { let u = 0; while (u === 0) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); };
const at = (a: Actor, k: 'lon' | 'str' | 'fir', fb: number) => a[k] ?? fb;

// ---------- what makes a player better at this ----------
/** Shot power: long shots, finishing and strength (0.8 weak .. 1.2 a hammer). */
export const shotStrength = (a: Actor) => 0.8 + 0.4 * (at(a, 'lon', a.fin) * 0.5 + a.fin * 0.2 + at(a, 'str', 60) * 0.3) / 99;
/** How much of the swipe's bend the player can put on the ball: technique. */
export const curlSkill = (a: Actor) => 0.35 + 0.65 * a.tec / 99;
/** Ball speed in pitch units per second. */
export const passSpeed = (a: Actor, power: number) => (13 + 17 * clamp(power, 0.3, 1.5)) * (0.85 + 0.3 * a.pas / 99);
export const shotSpeed = (a: Actor, power: number) => (24 + 26 * clamp(power, 0.3, 1.5)) * shotStrength(a);
/** Peak height of the ball: a firm flick lifts it, a gentle swipe keeps it on the floor. */
export const passLoft = (power: number) => power < 0.95 ? 0.25 : 0.25 + (power - 0.95) * 10;
export const shotLoft = (power: number) => 0.5 + Math.max(0, power - 0.75) * 3.2;
/** Running speed in pitch units per second. */
const runSpeed = (a: Actor) => 4.5 + a.pace / 99 * 5;

/** The bent path of the ball: a quadratic curve whose control point is pushed sideways by the bend. */
export function curveCtrl(from: Pt, to: Pt, bend: number): Pt {
  const mx = (from.x + to.x) / 2, my = (from.y + to.y) / 2;
  const vx = to.x - from.x, vy = to.y - from.y, L = Math.hypot(vx, vy) || 1;
  // perpendicular to the right of travel
  const px = -vy / L, py = vx / L;
  return { x: mx + px * bend * L * 0.45, y: my + py * bend * L * 0.45 };
}
export function bez(a: Pt, c: Pt, b: Pt, t: number): Pt {
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
}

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
  return { kind, holder: 0, actors, defs, gk, defQ, closing: 3.2 * edge + 1.6, passes: 0, crossed: false };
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
  // the nearest defender to where the ball is going presses it; the others pick up runners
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
/** Where a running team-mate will be after `t` seconds (to play the ball into his path). */
function runnerAt(sc: Scene, i: number, t: number): Pt {
  const a = sc.actors[i], p = { x: a.x, y: a.y }, tg = runTarget(sc, i);
  for (let s = 0; s < t; s += 0.05) stepToward(p, tg, runSpeed(a) * Math.min(0.05, t - s));
  return p;
}

// ---------- reading the swipe ----------
export type Intent = { kind: 'pass'; to: number } | { kind: 'shot'; aimX: number } | { kind: 'wild' };

/** Read a swipe (chord direction in pitch units, from the ball) as a pass to a team-mate or a shot. */
export function readSwipe(sc: Scene, dx: number, dy: number): Intent {
  const ball = sc.actors[sc.holder];
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return { kind: 'wild' };
  const ang = Math.atan2(dy, dx);
  let best = -1, bestDiff = 0.36;   // ~20 degrees
  sc.actors.forEach((a, i) => {
    if (i === sc.holder) return;
    const t = Math.atan2(a.y - ball.y, a.x - ball.x);
    let d = Math.abs(t - ang); if (d > Math.PI) d = 2 * Math.PI - d;
    if (d < bestDiff) { bestDiff = d; best = i; }
  });
  // a swipe that would cross the goal mouth is a shot; otherwise a pass if it points at a team-mate
  if (dy < 0) {
    const aimX = ball.x + dx * (ball.y / -dy);
    const atMate = best >= 0 && bestDiff < 0.07 && sc.passes < MAX_PASSES;   // pointed straight at a team-mate (~4°)
    if (!atMate && aimX > GOAL.l - 3 && aimX < GOAL.r + 3) return { kind: 'shot', aimX };
    if (best < 0 && aimX > 25 && aimX < 75) return { kind: 'shot', aimX };
  }
  if (best >= 0 && sc.passes < MAX_PASSES) return { kind: 'pass', to: best };
  return { kind: 'wild' };
}

// ---------- passing ----------
export interface PassPlan {
  ok: boolean; to: number; from: Pt; end: Pt; ctrl: Pt; dur: number; peak: number;
  cutBy?: number; cutT?: number; why?: 'cut' | 'misplaced';
}
/**
 * Plan a pass to team-mate `to`: played into his path, bent by the swipe, lifted by a fast flick.
 * Ground passes can be cut out by a defender near the line; lofted ones clear heads but are harder
 * to place. Decided up front so the animation can show exactly what happens.
 */
export function planPass(sc: Scene, to: number, kick: Kick, rnd: () => number): PassPlan {
  const a = sc.actors[sc.holder];
  const from = { x: a.x + 0.6, y: a.y + 0.2 };
  const sp = passSpeed(a, kick.power), peak = passLoft(kick.power);
  const hang = 1 + Math.max(0, peak - 1) * 0.12;            // a lofted ball takes longer
  let end: Pt = { x: sc.actors[to].x, y: sc.actors[to].y }, dur = 0.3;
  for (let k = 0; k < 3; k++) { dur = Math.max(0.3, dist(from, end) / sp * hang); end = runnerAt(sc, to, dur); }
  const len = dist(from, end);
  const bend = clamp(kick.curve, -1, 1) * curlSkill(a);
  // accuracy: passing, distance, bend and lift all matter
  const sigma = (0.4 + len * 0.035) * (1.45 - a.pas / 99) * (1 + Math.abs(bend) * 0.5) * (1 + Math.max(0, kick.power - 1) * 1.2);
  const err = { x: gauss(rnd) * sigma, y: gauss(rnd) * sigma };
  const aimed = { x: end.x + err.x, y: end.y + err.y };
  const ctrl = curveCtrl(from, aimed, bend);
  const base = { to, from, end: aimed, ctrl, dur, peak };
  // interception: each defender gets one chance, at the point where he gets closest to the ball while
  // it is low enough to win (he moves towards it as it travels); the earliest successful one wins it
  const reach0 = 0.9 + sc.defQ / 99 * 1.0;
  let cut: { i: number; t: number } | undefined;
  sc.defs.forEach((d, i) => {
    let best = 1e9, bt = 0, br = 1;
    for (let t = 0.08; t <= 0.92; t += 0.02) {
      if (peak * 4 * t * (1 - t) > 2.3) continue;                // over his head
      const r = reach0 + sc.closing * 0.35 * t * dur;
      const m = dist(d, bez(from, ctrl, aimed, t)) / r;
      if (m < best) { best = m; bt = t; br = r; }
    }
    if (best < 1 && rnd() < 0.72 - best * 0.45 && (!cut || bt < cut.t)) cut = { i, t: bt };
    void br;
  });
  if (cut) return { ...base, ok: false, cutBy: cut.i, cutT: cut.t, why: 'cut' };
  if (Math.hypot(err.x, err.y) > 3.2 + runSpeed(sc.actors[to]) * 0.15) return { ...base, ok: false, why: 'misplaced' };
  return { ...base, ok: true };
}
/** Complete a pass that arrived. */
export function completePass(sc: Scene, plan: PassPlan) {
  if (sc.kind === 'wide' && sc.holder === 0 && (plan.peak > 1.2 || Math.abs(sc.actors[0].x - 50) > 22)) sc.crossed = true;
  sc.holder = plan.to; sc.passes++;
  const r = sc.actors[plan.to]; r.x = plan.end.x; r.y = plan.end.y;
}
/** First touch under pressure: a defender who got close can nick it. Returns true if the ball is lost. */
export function contested(sc: Scene, rnd: () => number, peak = 0): boolean {
  const r = sc.actors[sc.holder];
  const nd = Math.min(...sc.defs.map(d => dist(d, r)));
  const touch = at(r, 'fir', r.tec) / 99;
  const high = Math.max(0, peak - 2) * 0.05 * (1.3 - touch);     // bringing down a high ball
  const press = nd < TACKLE_R ? (1 - nd / TACKLE_R) * 0.75 * (1.25 - touch) : 0;
  return rnd() < press + high;
}

// ---------- shooting ----------
export type ShotOutcome = 'goal' | 'saved' | 'wide' | 'over' | 'post' | 'blocked';
export interface ShotResult { outcome: ShotOutcome; landX: number; keeperX: number; reach: number; xg: number; header: boolean; height?: number; bend?: number; speed?: number }

/** Chance quality before the shot, for the stats (expected goals). */
export function shotXg(sc: Scene): number {
  const s = sc.actors[sc.holder];
  const d = Math.hypot(s.x - 50, s.y);
  const angle = clamp(1 - Math.abs(s.x - 50) / 60, 0.3, 1);
  return clamp(0.62 * Math.exp(-d / 15) * angle * (sc.crossed ? 0.6 : 1), 0.02, 0.65);
}

/** Where their keeper stands: on the line from the ball to the middle of the goal, never outside his posts. */
export function keeperAt(s: Pt): number { return clamp(50 + (s.x - 50) * 0.3, GOAL.l + 1.5, GOAL.r - 1.5); }

/**
 * A shot aimed at aimX on the goal line. power ~0.3..1.5 from the swipe (1 = firm; above ~1.1 risks
 * blazing over); bend -1..1 from the swipe's curve. Stronger players hit it harder (less time for the
 * keeper), better technique bends it more (a curler beats the keeper's reach, but is harder to place).
 */
export function resolveShot(sc: Scene, aimX: number, power: number, rnd: () => number, curve = 0): ShotResult {
  const s = sc.actors[sc.holder];
  const d = Math.hypot(s.x - 50, s.y);
  const header = sc.crossed && s.y < 22;
  const skill = header ? s.hea * 0.7 + s.cmp * 0.3 : s.fin * 0.6 + s.cmp * 0.25 + s.tec * 0.15;
  const pw = clamp(power, 0.3, 1.5);
  const pace = header ? pw * 0.75 : pw * shotStrength(s);         // how hard it is actually struck
  const bend = header ? 0 : clamp(curve, -1, 1) * curlSkill(s);
  const xg = shotXg(sc);
  const keeperX = keeperAt(s);
  const speed = header ? 18 : shotSpeed(s, pw);
  // from a tight angle less of the goal is visible: aim suffers and the keeper covers more of it
  const cos = clamp(s.y / Math.max(1, d), 0.25, 1);
  const reaction = clamp(0.45 + d / 40 + (1 - pace) * 0.6, 0.35, 2.1);
  const reach = (2 + sc.gk / 99 * 5.5) * reaction * (1 + (1 - cos) * 0.8) * (1 - Math.abs(bend) * 0.28);
  const height = header ? 1.6 : shotLoft(pw);
  const base = { keeperX, reach, xg, header, height, bend, speed };
  // a defender in the line of fire (along the bent path, while the ball is low) can block it
  const from = { x: s.x, y: s.y }, goalPt = { x: aimX, y: 0 }, ctrl = curveCtrl(from, goalPt, bend);
  for (const df of sc.defs) {
    for (let t = header ? 0.2 : 0.05; t < 0.55; t += 0.05) {
      const z = height * 4 * t * (1 - t);
      if (z > 2.2) continue;
      if (dist(df, bez(from, ctrl, goalPt, t)) < 1.6) { if (rnd() < (header ? 0.25 : 0.4)) return { ...base, outcome: 'blocked', landX: aimX }; break; }
    }
  }
  const sigma = (2 + d * 0.1) * (1.55 - skill / 99) * (1 + Math.max(0, pw - 1) * 1.5) * (1 + Math.abs(bend) * 0.45) / Math.pow(cos, 0.8);
  const landX = aimX + gauss(rnd) * sigma;
  const pOver = clamp((pw - 1.1) * 1.2 * (1.3 - skill / 99 * 0.6) + d * 0.002 + (header ? 0.08 : 0), 0, 0.6);
  if (rnd() < pOver) return { ...base, outcome: 'over', landX };
  if (landX < GOAL.l - 0.8 || landX > GOAL.r + 0.8) return { ...base, outcome: 'wide', landX };
  if (landX < GOAL.l || landX > GOAL.r) return { ...base, outcome: 'post', landX };
  if (Math.abs(landX - keeperX) <= reach) return { ...base, outcome: 'saved', landX };
  return { ...base, outcome: 'goal', landX };
}

/** Moments per match: 2 in an even game, +1 per 2 points of strength advantage, never fewer than 1, at most 6. */
export function momentsFor(edge: number): number { return clamp(Math.round(2 + edge / 2), 1, 6); }
