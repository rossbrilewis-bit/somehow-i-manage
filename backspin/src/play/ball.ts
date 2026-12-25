// A table tennis ball: gravity, drag, the curl that spin gives it, and what the table, net and floor do to it.
// Metres, seconds, radians. The figures are the real ones: 40 mm, 2.7 g, and a bounce to about 77% of the drop height.
import { HL, HW, NET, OVER, TH } from '../venues';
import { clamp } from '../move/dmath';
export const R = 0.02, STEP = 1 / 240;
const G = 9.81, DRAG = 0.126, CURL = 0.0043, FADE = 0.12, BOUNCE = 0.885, GRIP = 0.24, TOP = TH + R, TAPE = TH + NET;
export interface Ball { x: number; y: number; z: number; vx: number; vy: number; vz: number; wx: number; wy: number; wz: number }
export const newBall = (): Ball => ({ x: 0, y: TOP, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 });
export const copyBall = (a: Ball, b: Ball) => { a.x = b.x; a.y = b.y; a.z = b.z; a.vx = b.vx; a.vy = b.vy; a.vz = b.vz; a.wx = b.wx; a.wy = b.wy; a.wz = b.wz; return a; };
/** What a step ran into. */
export const enum Hit { None, Table, Net, Cord, Floor }

/** the pull of the air, without touching anything */
function air(b: Ball, dt: number) {
  const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz), k = DRAG * v, ax = -k * b.vx + CURL * (b.wy * b.vz - b.wz * b.vy), ay = -G - k * b.vy + CURL * (b.wz * b.vx - b.wx * b.vz), az = -k * b.vz + CURL * (b.wx * b.vy - b.wy * b.vx);
  b.x += (b.vx + ax * dt * 0.5) * dt; b.y += (b.vy + ay * dt * 0.5) * dt; b.z += (b.vz + az * dt * 0.5) * dt; b.vx += ax * dt; b.vy += ay * dt; b.vz += az * dt; const f = 1 - FADE * dt; b.wx *= f; b.wy *= f; b.wz *= f;
}
/** The surface takes speed from the bottom of the ball: topspin kicks on, backspin holds up. */
function bounce(b: Ball, up: number, grip: number) {
  const down = -b.vy, ux = b.vx + b.wz * R, uz = b.vz - b.wx * R, slip = Math.sqrt(ux * ux + uz * uz), j = Math.min(grip * (1 + up) * down, slip * 0.4); b.vy = down * up;
  if (slip > 1e-6) { const jx = (-ux / slip) * j, jz = (-uz / slip) * j; b.vx += jx; b.vz += jz; b.wx -= (jz * 1.5) / R; b.wz += (jx * 1.5) / R; b.wy *= 0.85; }
}
export const overTable = (x: number, z: number) => Math.abs(x) < HW + R * 0.6 && Math.abs(z) < HL + R * 0.6;
/** One step of the real thing. */
export function step(b: Ball, dt = STEP): Hit {
  const y0 = b.y, z0 = b.z, x0 = b.x; air(b, dt); let hit = Hit.None;
  if (z0 * b.z <= 0 && z0 !== b.z) { // crossing the line of the net
    const k = z0 / (z0 - b.z), y = y0 + (b.y - y0) * k, x = x0 + (b.x - x0) * k;
    if (Math.abs(x) < HW + OVER && y > TH - 0.02 && y < TAPE + R * 0.75) {
      const side = Math.sign(z0) || -Math.sign(b.vz);
      if (y < TAPE - R * 0.55) { b.x = x; b.y = y; b.z = side * (R * 0.6); b.vz *= -0.1; b.vx *= 0.3; b.vy *= 0.35; b.wx *= 0.2; b.wy *= 0.2; b.wz *= 0.2; return Hit.Net; }
      const c = clamp((TAPE + R - y) / (R * 1.6), 0, 1); b.vz *= 1 - 0.45 * c; b.vx *= 1 - 0.25 * c; b.vy = Math.max(b.vy, 0) * 0.5 + 0.5 + c * 0.7; b.wx *= 0.5; b.wz *= 0.5; hit = Hit.Cord; // clips the tape and hops over
    }
  }
  if (b.y < TOP && y0 >= TOP - 1e-9 && b.vy < 0 && overTable(b.x, b.z)) { const k = (y0 - TOP) / Math.max(1e-6, y0 - b.y); b.x = x0 + (b.x - x0) * k; b.z = z0 + (b.z - z0) * k; b.y = TOP; bounce(b, clamp(BOUNCE - (-b.vy - 2.5) * 0.012, 0.76, 0.9), GRIP); return Hit.Table; }
  if (b.y < TH && b.y > TH - 0.06 && Math.abs(b.x) < HW + R && Math.abs(b.z) < HL + R && !overTable(x0, z0)) { if (Math.abs(z0) > HL) { b.z = z0; b.vz *= -0.4; } else { b.x = x0; b.vx *= -0.4; } } // into the side of the table
  if (b.y < R && b.vy < 0) { b.y = R; bounce(b, 0.7, 0.3); return Hit.Floor; }
  return hit;
}

const T: Ball = newBall();
export interface Flight { /** where it comes down to table height */ x: number; z: number; t: number; /** height as it passes the net, or NaN if it never gets there */ net: number; vy: number }
/** Follows a ball down to table height, seeing the net but not stopping for it. The table's edges are ignored, so aim can be corrected smoothly. */
export function flight(b: Ball, o: Flight, dt = STEP): Flight {
  copyBall(T, b); o.net = NaN; for (let i = 0; i < 700; i++) { const y0 = T.y, z0 = T.z, x0 = T.x; air(T, dt); if (z0 * T.z <= 0 && z0 !== T.z && isNaN(o.net)) o.net = y0 + (T.y - y0) * (z0 / (z0 - T.z)); if (T.vy < 0 && T.y < TOP) { const k = y0 > TOP ? (y0 - TOP) / (y0 - T.y) : 1; o.x = x0 + (T.x - x0) * k; o.z = z0 + (T.z - z0) * k; o.t = (i + k) * dt; o.vy = T.vy; return o; } }
  o.x = T.x; o.z = T.z; o.t = 700 * dt; o.vy = T.vy; return o;
}
const F: Flight = { x: 0, z: 0, t: 0, net: 0, vy: 0 };
/** Finds the launch that carries a ball from `b` to (tx, tz) at this speed with the spin it already has. If the ball cannot be hit that hard
 *  and still clear the net by `clear`, it goes slower: a low ball simply cannot be smashed. */
export function aim(b: Ball, tx: number, tz: number, speed: number, clear: number): { el: number; hd: number; v: number; t: number } {
  const dir = Math.sign(tz - b.z) || 1, far = Math.sqrt((tx - b.x) ** 2 + (tz - b.z) ** 2), S = STEP * 2; let v = speed, el = 0, hd = 0;
  for (let go = 0; go < 26; go++) {
    hd = Math.atan2(tx - b.x, tz - b.z); for (let turn = 0; turn < 3; turn++) { let lo = -0.75, hi = 0.85; for (let i = 0; i < 13; i++) { el = (lo + hi) / 2; launch(b, el, hd, v); flight(b, F, S); if ((F.z - b.z) * dir < (tz - b.z) * dir) lo = el; else hi = el; } const off = (F.x - tx) / Math.max(0.5, far); hd -= off * dir; if (Math.abs(off) < 0.004) break; }
    if ((F.net - TAPE - R > clear && Math.abs(F.z - tz) < 0.12) || v < 2.4) break; v *= F.z * dir < tz * dir - 0.12 ? 1.07 : 0.93; if (go > 18) v *= 0.93;
  }
  launch(b, el, hd, v); return { el, hd, v, t: F.t };
}
export function launch(b: Ball, el: number, hd: number, v: number) { const c = Math.cos(el) * v; b.vx = Math.sin(hd) * c; b.vy = Math.sin(el) * v; b.vz = Math.cos(hd) * c; }

/** A lob: thrown up at a fixed steep angle, as hard as it takes to come down there. */
export function aimLob(b: Ball, tx: number, tz: number, el = 1.0): { el: number; hd: number; v: number; t: number } {
  const dir = Math.sign(tz - b.z) || 1; let hd = Math.atan2(tx - b.x, tz - b.z), v = 6; for (let turn = 0; turn < 2; turn++) { let lo = 3, hi = 13; for (let i = 0; i < 13; i++) { v = (lo + hi) / 2; launch(b, el, hd, v); flight(b, F, STEP * 2); if (F.z * dir < tz * dir) lo = v; else hi = v; } hd -= (dir * (F.x - tx)) / Math.max(0.5, Math.abs(tz - b.z)); }
  launch(b, el, hd, v); return { el, hd, v, t: F.t };
}

/** A serve has to bounce on both sides. Finds the push that lands at z1 on the server's half and comes down again at (tx, tz). */
export function aimServe(b: Ball, tx: number, tz: number, clear: number): { el: number; hd: number; v: number } {
  const dir = Math.sign(tz), spin = { wx: b.wx, wy: b.wy, wz: b.wz }, q = newBall(); let best = { el: 0, hd: 0, v: 4, bad: 1e9 };
  for (const z1 of [0.95, 0.8, 1.1, 0.62, 0.45]) {
    let lo = 1.2, hi = 11, el = 0, v = 0, hd = Math.atan2(tx - b.x, tz - b.z); for (let turn = 0; turn < 2; turn++) { lo = 1.2; hi = 11; for (let i = 0; i < 13; i++) {
      const vh = (lo + hi) / 2; let a = -6, z = 4; for (let k = 0; k < 12; k++) { const vy = (a + z) / 2; v = Math.hypot(vh, vy); el = Math.atan2(vy, vh); launch(b, el, hd, v); flight(b, F, STEP * 2); if ((F.z - b.z) * dir < -z1 - b.z * dir) a = vy; else z = vy; }
      copyBall(q, b); land(q); flight(q, F, STEP * 2); if (F.z * dir < tz * dir) lo = vh; else hi = vh; } hd -= (dir * (F.x - tx)) / Math.max(1, Math.abs(tz - b.z)); }
    const over = F.net - TAPE - R - clear, bad = (over < 0 ? 5 - over * 20 : over) + (Math.abs(F.z - tz) > 0.15 ? 20 : 0); if (bad < best.bad) best = { el, hd, v, bad }; b.wx = spin.wx; b.wy = spin.wy; b.wz = spin.wz; if (bad < 0.05) break;
  }
  launch(b, best.el, best.hd, best.v); return best;
}
/** on to its next bounce, and off it */
function land(q: Ball) { for (let i = 0; i < 400; i++) { const y0 = q.y; air(q, STEP); if (q.vy < 0 && q.y < TOP && y0 >= TOP) { q.y = TOP; bounce(q, clamp(BOUNCE - (-q.vy - 2.5) * 0.012, 0.76, 0.9), GRIP); return; } } }

/** How much of the spin helps the ball dive (+) or float (-), seen by whoever hit it toward dir. */
export const topOf = (b: Ball, dir: number) => b.wx * dir;
