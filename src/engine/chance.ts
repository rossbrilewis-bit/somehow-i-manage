// "Attacking moments": a playable chance in live matches. The match engine hands over one of the
// user's natural attacks; the player swipes to pass or shoot and the result goes back into the match.
// Coordinates: x 0..100 across the pitch, y 0 at the goal line up to 100 at halfway.

export interface Pt { x: number; y: number }
export interface Actor extends Pt { id: number; name: string; fin: number; pas: number; cmp: number; tec: number; hea: number; pace: number }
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

export const GOAL = { l: 42, r: 58 };
export const MAX_PASSES = 3;
export const TACKLE_R = 3;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const gauss = (rnd: () => number) => { let u = 0; while (u === 0) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); };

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
    pos = [{ x: fx(j(86, 3)), y: j(28, 4) }, { x: fx(j(52, 4)), y: j(13, 3) }, { x: fx(j(38, 4)), y: j(24, 3) }];
    defs = [{ x: fx(j(48, 3)), y: j(9, 2) }, { x: fx(j(58, 4)), y: j(17, 3) }, { x: fx(j(78, 3)), y: j(34, 3) }];
  } else if (kind === 'edge') {
    pos = [{ x: j(50, 6), y: j(34, 3) }, { x: fx(j(28, 4)), y: j(22, 4) }, { x: fx(j(70, 4)), y: j(26, 4) }];
    defs = [{ x: j(44, 3), y: j(25, 2) }, { x: j(57, 3), y: j(24, 2) }, { x: j(50, 4), y: j(13, 2) }];
  } else {
    pos = [{ x: j(50, 8), y: j(52, 4) }, { x: fx(j(36, 5)), y: j(30, 4) }, { x: fx(j(65, 5)), y: j(34, 4) }];
    defs = counter
      ? [{ x: j(44, 4), y: j(26, 3) }, { x: j(60, 4), y: j(20, 3) }]
      : [{ x: j(42, 4), y: j(40, 3) }, { x: j(58, 4), y: j(37, 3) }, { x: j(50, 4), y: j(20, 3) }];
  }
  const actors = us.slice(0, 3).map((a, i) => ({ ...a, ...pos[i] }));
  const edge = clamp(defQ / Math.max(30, attQ), 0.6, 1.6);
  return { kind, holder: 0, actors, defs, gk, defQ, closing: 2.4 * edge + 0.9, passes: 0, crossed: false };
}

/** Run the scene for dt seconds: runners attack the box, the carrier drives on, defenders close in.
 *  Returns true if a defender has closed the carrier down (not during the opening grace period). */
export function pressure(sc: Scene, dt: number, grace: boolean): boolean {
  const ball = sc.actors[sc.holder];
  sc.actors.forEach((a, i) => {
    if (i === sc.holder) { a.y = Math.max(6, a.y - (0.5 + a.pace / 99 * 0.9) * dt); return; }   // drive forward a little
    const t = runTarget(sc, i);
    const dd = dist(a, t), v = (3 + a.pace / 99 * 5) * dt;
    if (dd > 0.3) { a.x += (t.x - a.x) / dd * Math.min(v, dd); a.y += (t.y - a.y) / dd * Math.min(v, dd); }
  });
  let tackled = false;
  const ni = nearestDef(sc);
  sc.defs.forEach((d, i) => {
    // the nearest defender presses the ball; the others track runners and drift across
    const target = i === ni ? ball : markTarget(sc, d);
    const v = sc.closing * (i === ni ? 1 : 0.55) * dt;
    const dd = dist(d, target);
    if (dd > 0.01) { d.x += (target.x - d.x) / dd * Math.min(v, dd); d.y += (target.y - d.y) / dd * Math.min(v, dd); }
    if (!grace && dist(d, ball) < TACKLE_R) tackled = true;
  });
  return tackled;
}
/** Where a runner is heading: into the box, spread across the goal. */
function runTarget(sc: Scene, i: number): Pt {
  const lane = i === 1 ? -1 : 1;
  const holderX = sc.actors[sc.holder].x;
  const x = sc.kind === 'wide' ? 50 + (holderX > 50 ? -1 : 1) * (i === 1 ? 2 : 10) : 50 + lane * 9;
  return { x, y: sc.kind === 'wide' ? (i === 1 ? 9 : 15) : 13 };
}
/** A covering defender heads for a point between the nearest runner and goal. */
function markTarget(sc: Scene, d: Pt): Pt {
  let best: Actor | undefined, bd = 1e9;
  sc.actors.forEach((a, i) => { if (i === sc.holder) return; const x = dist(a, d); if (x < bd) { bd = x; best = a; } });
  if (!best) return d;
  const b = best as Actor;
  return { x: b.x + (50 - b.x) * 0.25, y: Math.max(3, b.y - 3) };
}
function nearestDef(sc: Scene): number {
  const ball = sc.actors[sc.holder];
  let bi = 0, bd = 1e9;
  sc.defs.forEach((d, i) => { const x = dist(d, ball); if (x < bd) { bd = x; bi = i; } });
  return bi;
}

export type Intent = { kind: 'pass'; to: number } | { kind: 'shot'; aimX: number } | { kind: 'wild' };

/** Read a swipe (direction in pitch units, from the ball) as a pass to a team-mate or a shot. */
export function readSwipe(sc: Scene, dx: number, dy: number): Intent {
  const ball = sc.actors[sc.holder];
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return { kind: 'wild' };
  const ang = Math.atan2(dy, dx);
  let best = -1, bestDiff = 0.33;   // ~19 degrees
  sc.actors.forEach((a, i) => {
    if (i === sc.holder) return;
    const t = Math.atan2(a.y - ball.y, a.x - ball.x);
    let d = Math.abs(t - ang); if (d > Math.PI) d = 2 * Math.PI - d;
    if (d < bestDiff) { bestDiff = d; best = i; }
  });
  // a swipe that would cross the goal mouth is always a shot; otherwise a pass if it points at a team-mate
  if (dy < 0) {
    const aimX = ball.x + dx * (ball.y / -dy);
    const atMate = best >= 0 && bestDiff < 0.07 && sc.passes < MAX_PASSES;   // pointed straight at a team-mate (~4°)
    if (!atMate && aimX > GOAL.l - 3 && aimX < GOAL.r + 3) return { kind: 'shot', aimX };
    if (best < 0 && aimX > 25 && aimX < 75) return { kind: 'shot', aimX };
  }
  if (best >= 0 && sc.passes < MAX_PASSES) return { kind: 'pass', to: best };
  return { kind: 'wild' };
}

export interface PassResult { ok: boolean; cutBy?: number }
/** A pass: cut out if it runs too close to a defender, or occasionally just misplaced. */
export function resolvePass(sc: Scene, to: number, rnd: () => number): PassResult {
  const a = sc.actors[sc.holder], b = sc.actors[to];
  const reach = 1.5 + sc.defQ / 99 * 1.7;
  for (let i = 0; i < sc.defs.length; i++) {
    const d = sc.defs[i];
    const vx = b.x - a.x, vy = b.y - a.y, L2 = vx * vx + vy * vy || 1;
    const t = clamp(((d.x - a.x) * vx + (d.y - a.y) * vy) / L2, 0, 1);
    if (t < 0.08 || t > 0.97) continue;
    const px = a.x + vx * t, py = a.y + vy * t;
    const off = Math.hypot(d.x - px, d.y - py);
    if (off < reach && rnd() < 0.8 - off / reach * 0.5) return { ok: false, cutBy: i };
  }
  const len = dist(a, b);
  const miss = (0.04 + len / 900) * (1.4 - a.pas / 99);
  if (rnd() < miss) return { ok: false };
  if (sc.kind === 'wide' && sc.holder === 0) sc.crossed = true;
  sc.holder = to; sc.passes++;
  return { ok: true };
}

export type ShotOutcome = 'goal' | 'saved' | 'wide' | 'over' | 'post' | 'blocked';
export interface ShotResult { outcome: ShotOutcome; landX: number; keeperX: number; reach: number; xg: number; header: boolean }

/** Chance quality before the shot, for the stats (expected goals). */
export function shotXg(sc: Scene): number {
  const s = sc.actors[sc.holder];
  const d = Math.hypot(s.x - 50, s.y);
  const angle = clamp(1 - Math.abs(s.x - 50) / 60, 0.3, 1);
  return clamp(0.62 * Math.exp(-d / 15) * angle * (sc.crossed ? 0.6 : 1), 0.02, 0.65);
}

/** Where their keeper stands: on the line from the ball to the middle of the goal, never outside his posts. */
export function keeperAt(s: Pt): number { return clamp(50 + (s.x - 50) * 0.3, GOAL.l + 1.5, GOAL.r - 1.5); }

/** A shot aimed at aimX on the goal line with power ~0.3..1.5 (1 = firm, above ~1.1 risks blazing over). */
export function resolveShot(sc: Scene, aimX: number, power: number, rnd: () => number): ShotResult {
  const s = sc.actors[sc.holder];
  const d = Math.hypot(s.x - 50, s.y);
  const header = sc.crossed && s.y < 22;
  const skill = header ? s.hea * 0.7 + s.cmp * 0.3 : s.fin * 0.6 + s.cmp * 0.25 + s.tec * 0.15;
  const pw = clamp(power, 0.3, 1.5);
  const xg = shotXg(sc);
  const keeperX = keeperAt(s);
  // from a tight angle less of the goal is visible: aim suffers and the keeper covers more of it
  const cos = clamp(s.y / Math.max(1, d), 0.25, 1);
  const reaction = clamp(0.45 + d / 50 + (1 - pw) * 0.6, 0.35, 1.9);
  const reach = (2 + sc.gk / 99 * 5.5) * reaction * (1 + (1 - cos) * 0.8);
  // a defender right in the line of fire can block it
  for (const df of sc.defs) {
    const vx = aimX - s.x, vy = -s.y, L2 = vx * vx + vy * vy || 1;
    const t = clamp(((df.x - s.x) * vx + (df.y - s.y) * vy) / L2, 0, 1);
    const off = Math.hypot(df.x - (s.x + vx * t), df.y - (s.y + vy * t));
    if (t > 0.04 && t < 0.5 && off < 2 && rnd() < 0.45) return { outcome: 'blocked', landX: aimX, keeperX, reach, xg, header };
  }
  const sigma = (2 + d * 0.1) * (1.55 - skill / 99) * (1 + Math.max(0, pw - 1) * 1.5) / Math.pow(cos, 0.8);
  const landX = aimX + gauss(rnd) * sigma;
  const pOver = clamp((pw - 1.1) * 1.2 + d * 0.002 + (header ? 0.08 : 0), 0, 0.6);
  if (rnd() < pOver) return { outcome: 'over', landX, keeperX, reach, xg, header };
  if (landX < GOAL.l - 0.8 || landX > GOAL.r + 0.8) return { outcome: 'wide', landX, keeperX, reach, xg, header };
  if (landX < GOAL.l || landX > GOAL.r) return { outcome: 'post', landX, keeperX, reach, xg, header };
  if (Math.abs(landX - keeperX) <= reach) return { outcome: 'saved', landX, keeperX, reach, xg, header };
  return { outcome: 'goal', landX, keeperX, reach, xg, header };
}

/** How many moments a side gets: one in an even game, one more per two points of strength advantage (max 6). */
/** Moments per match: 2 in an even game, +1 per 2 points of strength advantage, never fewer than 1, at most 6. */
export function momentsFor(edge: number): number { return clamp(Math.round(2 + edge / 2), 1, 6); }
