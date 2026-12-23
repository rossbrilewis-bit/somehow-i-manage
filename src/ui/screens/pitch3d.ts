// Broadcast-style perspective renderer for attacking moments (canvas 2D, no assets).
// World: x 0..100 across the pitch, y 0 at the goal line growing toward the camera, z up. 1 unit ≈ 0.68 m.
import { GOAL } from '../../engine/chance';

export interface View { W: number; H: number; F: number; K: number; cx: number; yc: number; horizon: number; rot?: number }
/** The camera can swing round the goal: world → camera ground coordinates (rotated about the goal's centre). */
export function camPt(rot: number | undefined, x: number, y: number) {
  if (!rot) return { x, y };
  const c = Math.cos(rot), s = Math.sin(rot), dx = x - 50;
  return { x: 50 + dx * c - y * s, y: dx * s + y * c };
}
function worldPt(rot: number | undefined, x: number, y: number) {
  if (!rot) return { x, y };
  const c = Math.cos(rot), s = Math.sin(rot), dx = x - 50;
  return { x: 50 + dx * c + y * s, y: -dx * s + y * c };
}
/** How far to swing the camera so it looks from behind the ball towards the goal (most of the way, up to ~50°). */
export const camAngle = (p: { x: number; y: number }) => Math.max(-0.85, Math.min(0.85, Math.atan2(p.x - 50, Math.max(4, p.y)) * 0.9));
export interface Kit { shirt: string; trim: string; shorts: string; socks: string }

/**
 * A TV-style camera behind the attack. Zooms in as far as it can (up to the point where the camera would
 * sit no higher than maxCamH) while every point in `keep` stays on screen at its own depth, and centres
 * the shot as close to focusX as that allows.
 */
export function frameView(W: number, H: number, o: { maxY: number; keep: { x: number; y: number; k?: number }[]; minWidth?: number; maxCamH?: number; focusX?: number; persp?: number; topPad?: number; margin?: number; rot?: number }): View {
  // keep points and focus are given in world coordinates; maxY in camera coordinates
  const keep = o.keep.map(p => ({ ...camPt(o.rot, p.x, p.y), k: p.k ?? 1 }));   // k < 1: keep it nearer the middle
  const back = -12;                      // stands behind the goal
  const span = o.maxY + 2.5 - back;
  const r = o.persp ?? 1.55;             // how much bigger the near edge looks than the far edge
  const D = span * r / (r - 1);
  const yc = back + D;
  const top = H * (o.topPad ?? 0.02), bottom = H * 0.99;
  const K = (bottom - top) / (1 / (D - span) - 1 / D);
  const half = W / 2 - (o.margin ?? 4);
  const xs = keep.map(p => p.x);
  const fitF = W * D / Math.max(o.minWidth ?? 46, Math.max(...xs) - Math.min(...xs) + 16);
  // for a zoom F, the camera centre has to lie inside every point's window
  const window = (F: number) => {
    let lo = -1e9, hi = 1e9;
    for (const p of keep) { const w = half * p.k * Math.max(1, yc - p.y) / F; lo = Math.max(lo, p.x - w); hi = Math.min(hi, p.x + w); }
    return [lo, hi] as const;
  };
  let F = Math.max(fitF, o.maxCamH ? K / o.maxCamH : 0);
  if (window(F)[0] > window(F)[1]) {
    let a = 1, b = F;                     // largest zoom that still fits everything
    for (let i = 0; i < 30; i++) { const m = (a + b) / 2; const [lo, hi] = window(m); if (lo <= hi) a = m; else b = m; }
    F = a;
  }
  const [lo, hi] = window(F);
  const want = o.focusX !== undefined ? camPt(o.rot, o.focusX, Math.max(0, o.maxY - 6)).x : (Math.min(...xs) + Math.max(...xs)) / 2;
  const cx = lo <= hi ? Math.max(lo, Math.min(hi, want)) : (lo + hi) / 2;
  return { W, H, F, K, cx, yc, horizon: top - K / D, rot: o.rot };
}
/** Screen point → ground point. */
export function unproject(v: View, sx: number, sy: number) {
  const d = v.K / Math.max(1e-3, sy - v.horizon);
  return worldPt(v.rot, v.cx + (sx - v.W / 2) * d / v.F, v.yc - d);
}
// vertical pixels per unit of height at depth d: the camera looks down, so height is foreshortened a little
const zPx = (v: View, d: number) => v.F / d * 0.92;
/** World point → screen pixels. */
export const toScreen = (v: View, x: number, y: number, z = 0) => P(v, x, y, z);
/** Camera-space projection (no swing): used for the backdrop, which always faces the camera. */
const Pc = (v: View, x: number, y: number, z = 0) => { const d = Math.max(1, v.yc - y); const s = v.F / d; return [v.W / 2 + (x - v.cx) * s, v.horizon + v.K / d - z * zPx(v, d)] as const; };
const P = (v: View, x: number, y: number, z = 0) => { const q = camPt(v.rot, x, y); return Pc(v, q.x, q.y, z); };
/** Distance from the camera along its view (sets how big things look). */
const depth = (v: View, x: number, y: number) => Math.max(1, v.yc - camPt(v.rot, x, y).y);

export function drawPitch(c: CanvasRenderingContext2D, v: View, maxY: number) {
  // sky / stands
  const g0 = c.createLinearGradient(0, 0, 0, v.H);
  g0.addColorStop(0, '#0b1424'); g0.addColorStop(1, '#0e1a2c');
  c.fillStyle = g0; c.fillRect(0, 0, v.W, v.H);
  stands(c, v);
  // grass in mown bands
  const y0 = v.rot ? -12 : -6, y1 = maxY + 30;
  for (let y = y0, i = 0; y < y1; y += 5, i++) {
    const [ax, ay] = Pc(v, -40, y), [bx] = Pc(v, 140, y), [, by] = Pc(v, 140, Math.min(y1, y + 5));
    c.fillStyle = i % 2 ? '#2f8a4c' : '#2a8045';
    c.fillRect(Math.min(ax, 0), ay, Math.max(bx, v.W) - Math.min(ax, 0), by - ay + 1);
  }
  // soft light toward the goal, darker toward the camera
  const g1 = c.createLinearGradient(0, Pc(v, 50, 0)[1], 0, v.H);
  g1.addColorStop(0, 'rgba(255,255,255,0.06)'); g1.addColorStop(1, 'rgba(0,0,0,0.22)');
  c.fillStyle = g1; c.fillRect(0, Pc(v, 50, y0)[1], v.W, v.H);
  // markings (never over the stands)
  c.save(); c.beginPath(); c.rect(0, Pc(v, 50, y0 - 0.5)[1], v.W, v.H); c.clip();
  c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineCap = 'round';
  // drawn in short pieces, each as wide as its distance says, and nothing too close to (or behind) the camera
  const line = (pts: [number, number][]) => {
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0p] = pts[i - 1], [x1, y1p] = pts[i];
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1p - y0p) / 3));
      for (let k = 0; k < n; k++) {
        const ax = x0 + (x1 - x0) * k / n, ay = y0p + (y1p - y0p) * k / n, bx = x0 + (x1 - x0) * (k + 1) / n, by = y0p + (y1p - y0p) * (k + 1) / n;
        const da = v.yc - camPt(v.rot, ax, ay).y, db = v.yc - camPt(v.rot, bx, by).y;
        if (da < 6 || db < 6) continue;
        c.lineWidth = Math.min(4, Math.max(1, 0.44 * v.F / (da + db)));
        const [sx, sy] = P(v, ax, ay), [ex, ey] = P(v, bx, by);
        c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.stroke();
      }
    }
  };
  line([[0, 0], [100, 0]]);
  line([[21, 0], [21, 24], [79, 24], [79, 0]]);
  line([[37, 0], [37, 8], [63, 8], [63, 0]]);
  line([[0, 0], [0, maxY + 30]]); line([[100, 0], [100, maxY + 30]]);
  const arc: [number, number][] = []; for (let a = 0; a <= 1; a += 0.05) { const t = Math.PI * (0.2 + 0.6 * a); arc.push([50 + Math.cos(t) * 13.5, 16 + Math.sin(t) * 13.5]); }
  line(arc.filter(p => p[1] >= 24));
  const [px, py] = P(v, 50, 16); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(px, py, 0.35 * v.F / depth(v, 50, 16), 0.25 * v.F / depth(v, 50, 16), 0, 0, 7); c.fill();
  c.restore();
}

function stands(c: CanvasRenderingContext2D, v: View) {
  const by = v.rot ? -12.5 : -7;
  const [, boardTop] = Pc(v, 50, by, 1.3), [, boardBot] = Pc(v, 50, by, 0);
  // crowd
  const g = c.createLinearGradient(0, 0, 0, boardTop);
  g.addColorStop(0, '#111b2e'); g.addColorStop(1, '#1b2a44');
  c.fillStyle = g; c.fillRect(0, 0, v.W, boardTop);
  const cols = ['#c9d3e6', '#8fa3c4', '#e0b25a', '#d9534f', '#5b8def', '#f2f2f2'];
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 4; y < boardTop - 2; y += 5) for (let x = (y % 10) / 2; x < v.W; x += 5) {
    c.fillStyle = cols[Math.floor(rnd() * cols.length)]; c.globalAlpha = 0.35 + rnd() * 0.35;
    c.fillRect(x, y, 2.2, 2.6);
  }
  c.globalAlpha = 1;
  // advertising boards
  c.fillStyle = '#0d2238'; c.fillRect(0, boardTop, v.W, boardBot - boardTop);
  c.fillStyle = '#2ee59d'; c.fillRect(0, boardTop, v.W, Math.max(1, (boardBot - boardTop) * 0.12));
  c.fillStyle = 'rgba(255,255,255,0.85)';
  c.font = `800 ${Math.max(8, (boardBot - boardTop) * 0.55)}px system-ui, sans-serif`;
  c.textBaseline = 'middle';
  const txt = 'SOMEHOW I MANAGE  ·  ';
  const w = c.measureText(txt).width;
  for (let x = -((Date.now() / 40) % w); x < v.W; x += w) c.fillText(txt, x, (boardTop + boardBot) / 2 + 1);
}

/** Crossbar height: the game's goal is drawn 1.5x real size, so this matches its width. */
export const GOAL_H = 5.2;
export function drawGoal(c: CanvasRenderingContext2D, v: View, ripple = 0) {
  const h = GOAL_H, back = -4.2, topBack = -2.8;
  const pt = (x: number, y: number, z: number) => P(v, x, y, z);
  // net
  c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 0.8;
  const wob = (k: number) => ripple * Math.sin(k * 1.7 + Date.now() / 60) * 0.25;
  for (let x = GOAL.l; x <= GOAL.r + 0.01; x += 0.9) {
    c.beginPath(); let [a, b] = pt(x, topBack + wob(x), h); c.moveTo(a, b); [a, b] = pt(x, back + wob(x), 0); c.lineTo(a, b); c.stroke();
  }
  for (let z = 0; z <= h + 0.01; z += 0.6) {
    const yb = back + (topBack - back) * (z / h);
    c.beginPath(); let [a, b] = pt(GOAL.l, yb, z); c.moveTo(a, b); [a, b] = pt(GOAL.r, yb, z); c.lineTo(a, b); c.stroke();
  }
  for (const x of [GOAL.l, GOAL.r]) for (let z = 0; z <= h + 0.01; z += 0.6) {
    const yb = back + (topBack - back) * (z / h);
    c.beginPath(); let [a, b] = pt(x, 0, z); c.moveTo(a, b); [a, b] = pt(x, yb, z); c.lineTo(a, b); c.stroke();
  }
  // frame
  c.strokeStyle = '#fff'; c.lineCap = 'round'; c.lineWidth = Math.max(2, 0.3 * v.F / v.yc);
  c.beginPath();
  let [a, b] = pt(GOAL.l, 0, 0); c.moveTo(a, b); [a, b] = pt(GOAL.l, 0, h); c.lineTo(a, b); [a, b] = pt(GOAL.r, 0, h); c.lineTo(a, b); [a, b] = pt(GOAL.r, 0, 0); c.lineTo(a, b);
  c.stroke();
}

/** Players are drawn a little larger than life so they read well on a phone. */
const FIG = 1.3;
export interface Fig { x: number; y: number; kit: Kit; skin: string; hair: string; phase: number; moving: boolean; dive?: number; keeper?: boolean; ring?: string; label?: string; face?: number }

/** A stylised player standing on (x, y): shadow, legs, shorts, shirt, arms, head. */
export function drawPlayer(c: CanvasRenderingContext2D, v: View, f: Fig) {
  const d = depth(v, f.x, f.y), s = v.F / d * FIG, zs = zPx(v, d) * FIG;
  const [gx, gy] = P(v, f.x, f.y);
  const lean = f.dive ?? 0;               // -1..1 sideways dive for keepers
  c.save();
  c.translate(gx, gy);
  // shadow
  c.fillStyle = 'rgba(0,0,0,0.32)';
  c.beginPath(); c.ellipse(lean * 0.9 * s, 0, 0.95 * s + Math.abs(lean) * 0.8 * s, 0.32 * s, 0, 0, 7); c.fill();
  if (f.ring) { c.strokeStyle = f.ring; c.lineWidth = Math.max(1.5, 0.16 * s); c.beginPath(); c.ellipse(0, 0, 1.25 * s, 0.45 * s, 0, 0, 7); c.stroke(); }
  c.rotate(lean * 0.9);
  const sw = f.moving ? Math.sin(f.phase) : 0;
  const Y = (z: number) => -z * zs;
  // legs
  const leg = (side: number, swing: number) => {
    const hipX = side * 0.24 * s, footX = hipX + swing * 0.35 * s;
    c.lineCap = 'round';
    c.strokeStyle = f.skin; c.lineWidth = 0.3 * s;
    c.beginPath(); c.moveTo(hipX, Y(1.15)); c.lineTo((hipX + footX) / 2, Y(0.62)); c.stroke();
    c.strokeStyle = f.kit.socks; c.lineWidth = 0.32 * s;
    c.beginPath(); c.moveTo((hipX + footX) / 2, Y(0.62)); c.lineTo(footX, Y(0.12)); c.stroke();
    c.fillStyle = '#111'; c.beginPath(); c.ellipse(footX + 0.08 * s, Y(0.06), 0.2 * s, 0.1 * s, 0, 0, 7); c.fill();
  };
  leg(-1, sw); leg(1, -sw);
  // shorts
  c.fillStyle = f.kit.shorts;
  rr(c, -0.5 * s, Y(1.48), 1.0 * s, 0.42 * zs, 0.12 * s); c.fill();
  // arms (behind torso edges)
  const arm = (side: number, swing: number) => {
    const up = f.keeper && Math.abs(lean) > 0.2 ? 1.2 : 0;
    c.strokeStyle = f.kit.shirt; c.lineWidth = 0.26 * s; c.lineCap = 'round';
    c.beginPath(); c.moveTo(side * 0.5 * s, Y(2.15)); c.lineTo(side * (0.62 + up * 0.2) * s + swing * 0.2 * s, Y(1.75 + up)); c.stroke();
    c.strokeStyle = f.keeper ? '#f4f4f4' : f.skin; c.lineWidth = 0.22 * s;
    c.beginPath(); c.moveTo(side * (0.62 + up * 0.2) * s + swing * 0.2 * s, Y(1.75 + up)); c.lineTo(side * (0.66 + up * 0.35) * s + swing * 0.3 * s, Y(1.4 + up * 1.7)); c.stroke();
  };
  arm(-1, -sw); arm(1, sw);
  // torso with trim
  const tg = c.createLinearGradient(-0.55 * s, 0, 0.55 * s, 0);
  tg.addColorStop(0, shade(f.kit.shirt, -0.18)); tg.addColorStop(0.45, f.kit.shirt); tg.addColorStop(1, shade(f.kit.shirt, -0.28));
  c.fillStyle = tg; rr(c, -0.55 * s, Y(2.3), 1.1 * s, 0.9 * zs, 0.22 * s); c.fill();
  c.fillStyle = f.kit.trim; c.fillRect(-0.55 * s, Y(1.52), 1.1 * s, Math.max(1, 0.08 * zs));
  c.fillRect(-0.12 * s, Y(2.3), 0.24 * s, Math.max(1, 0.1 * zs));
  // head
  c.fillStyle = f.skin; c.beginPath(); c.arc(0, Y(2.6), 0.3 * s, 0, 7); c.fill();
  c.fillStyle = f.hair; c.beginPath(); c.arc(0, Y(2.66), 0.3 * s, Math.PI * 1.05, Math.PI * 1.95); c.fill();
  c.restore();
  if (f.label) {
    c.font = `700 ${Math.max(9, Math.min(13, 0.62 * s))}px system-ui, sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'bottom';
    const ty = gy - 3.15 * zs, tw = c.measureText(f.label).width + 10;
    const lx = Math.max(tw / 2 + 3, Math.min(v.W - tw / 2 - 3, gx));
    c.fillStyle = 'rgba(8,14,26,0.74)'; rr(c, lx - tw / 2, ty - 16, tw, 16, 8); c.fill();
    c.fillStyle = '#fff'; c.fillText(f.label, lx, ty - 2);
  }
}

export function drawBall(c: CanvasRenderingContext2D, v: View, x: number, y: number, z: number, spin: number) {
  const d = depth(v, x, y), s = v.F / d;
  const [gx, gy] = P(v, x, y);
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(gx, gy, 0.36 * s, 0.13 * s, 0, 0, 7); c.fill();
  const [bx, by] = P(v, x, y, z + 0.3);
  const r = Math.max(2.5, 0.36 * s);
  const g = c.createRadialGradient(bx - r * 0.35, by - r * 0.35, r * 0.1, bx, by, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#b9c2cc');
  c.fillStyle = g; c.beginPath(); c.arc(bx, by, r, 0, 7); c.fill();
  c.fillStyle = '#222'; c.beginPath(); c.arc(bx + Math.cos(spin) * r * 0.35, by + Math.sin(spin) * r * 0.35, r * 0.28, 0, 7); c.fill();
}

/** Dashed aiming arrow along the ground. */
export function drawAim(c: CanvasRenderingContext2D, v: View, x: number, y: number, tx: number, ty: number, col: string) {
  const [ax, ay] = P(v, x, y), [bx, by] = P(v, tx, ty);
  c.strokeStyle = col; c.lineWidth = 3; c.setLineDash([7, 6]); c.lineCap = 'round';
  c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); c.setLineDash([]);
  const ang = Math.atan2(by - ay, bx - ax);
  c.fillStyle = col; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx - 11 * Math.cos(ang - 0.45), by - 11 * Math.sin(ang - 0.45)); c.lineTo(bx - 11 * Math.cos(ang + 0.45), by - 11 * Math.sin(ang + 0.45)); c.closePath(); c.fill();
}

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
}
export function shade(hex: string, k: number): string {
  const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
const lum = (hex: string) => { const n = parseInt(hex.replace('#', '').slice(0, 6), 16); return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255); };
const dist = (a: string, b: string) => { const p = parseInt(a.replace('#', '').slice(0, 6), 16), q = parseInt(b.replace('#', '').slice(0, 6), 16); return Math.hypot((p >> 16) - (q >> 16), ((p >> 8) & 255) - ((q >> 8) & 255), (p & 255) - (q & 255)); };

/** Home and away kits that can be told apart, from club colours ([primary, secondary] hex without #). */
export function kitsFor(us: [string, string], them: [string, string]): [Kit, Kit, Kit] {
  const h = (x: string) => '#' + x.replace('#', '');
  const mk = (a: string, b: string): Kit => ({ shirt: h(a), trim: h(b), shorts: lum(h(a)) > 190 ? '#1c2433' : h(b) === h(a) ? '#f4f4f4' : h(b), socks: h(a) });
  const ours = mk(us[0], us[1]);
  let theirs = mk(them[0], them[1]);
  if (dist(ours.shirt, theirs.shirt) < 110) theirs = mk(them[1], them[0]);
  if (dist(ours.shirt, theirs.shirt) < 110) theirs = mk(lum(ours.shirt) > 140 ? '1d2a44' : 'f2f2f2', 'e5484d');
  let gk: Kit = { shirt: '#c6f031', trim: '#1b1b1b', shorts: '#1b1b1b', socks: '#c6f031' };
  if (dist(gk.shirt, ours.shirt) < 120 || dist(gk.shirt, theirs.shirt) < 120) gk = { shirt: '#ff8a1f', trim: '#1b1b1b', shorts: '#1b1b1b', socks: '#ff8a1f' };
  return [ours, theirs, gk];
}
const SKINS = ['#f1c7a5', '#e0ac85', '#c68a62', '#a86b45', '#7d4a2c', '#5a3420'];
const HAIRS = ['#1d1612', '#3b2618', '#6b4a2b', '#c99a55', '#141414'];
export const skinFor = (id: number) => SKINS[(id * 7) % SKINS.length];
export const hairFor = (id: number) => HAIRS[(id * 3) % HAIRS.length];
