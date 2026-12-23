// The playable "attacking moment", full screen and turn-based: everything stands still until you swipe.
// Swipe at a team-mate to pass or at the goal to shoot. Bend the swipe to curl the ball, flick it
// faster for more power and height. While the ball travels the runners make their runs and the
// defenders close in, then the play freezes again for your next touch.
// Drawn as a broadcast-style 3D view (pitch3d.ts); the rules live in engine/chance.ts.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Match, MomentResult } from '../../engine/match';
import {
  GOAL, MAX_PASSES, keeperAt, readSwipe, planPass, completePass, contested, moveScene, resolveShot, curveCtrl, bez, curlSkill, shotSpeed, shotLoft,
  type Intent, type Scene, type ShotOutcome, type Pt,
} from '../../engine/chance';
import { frameView, camPt, camAngle, unproject, drawPitch, drawGoal, drawPlayer, drawBall, toScreen, kitsFor, skinFor, hairFor, type View, type Kit } from './pitch3d';

const MIN_SWIPE = 22;   // px

interface Flight {
  from: Pt; ctrl: Pt; to: Pt; z0: number; z1: number; peak: number; t0: number; dur: number;
  move?: { target: Pt; recv?: number };   // players move while it travels
  then: () => void;
}
const OUT_TXT: Record<ShotOutcome, string> = { goal: 'GOAL!', saved: 'Saved!', wide: 'Wide!', over: 'Over the bar!', post: 'Off the post!', blocked: 'Blocked!' };

/** Power from swipe speed (px per ms): about 1 for a firm flick; over ~1.1 is lofted / risks blazing it over. */
export const swipePower = (pxPerMs: number) => Math.max(0.3, Math.min(1.5, 0.45 + pxPerMs * 0.6));
/** Bend of a swipe from its path on the ground: -1..1, positive when it bows to the right of travel. */
export function swipeBend(pts: Pt[]): number {
  if (pts.length < 3) return 0;
  const a = pts[0], b = pts[pts.length - 1];
  const vx = b.x - a.x, vy = b.y - a.y, L = Math.hypot(vx, vy);
  if (L < 1e-6) return 0;
  const px = -vy / L, py = vx / L;
  let dev = 0;
  for (const p of pts) { const d = (p.x - a.x) * px + (p.y - a.y) * py; if (Math.abs(d) > Math.abs(dev)) dev = d; }
  // a bow of a quarter of the swipe's length is a full curl; tiny wobbles are ignored
  const k = dev / L;
  return Math.abs(k) < 0.05 ? 0 : Math.max(-1, Math.min(1, k * 4));
}

export function MomentGame({ m, onDone, onSkip }: { m: Match; onDone: (r: MomentResult) => void; onSkip?: () => void }) {
  const [sc] = useState<Scene | undefined>(() => m.momentScene(Math.random));
  const [, tick] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const st = useRef({
    last: 0, hud: 0, touched: false, done: false, banner: '', bannerCls: '', note: '',
    focus: undefined as Pt | undefined,   // what the camera follows: the ball carrier, or where a pass is going
    keeperX: 50, dive: 0, diveTo: 0, diveAt: 0, ripple: 0, spin: 0,
    ball: undefined as undefined | { x: number; y: number; z: number }, flight: undefined as Flight | undefined, assister: undefined as number | undefined,
    drag: undefined as undefined | { t: number; pts: { x: number; y: number }[]; len: number },
    view: undefined as View | undefined, kits: undefined as undefined | [Kit, Kit, Kit],
    cam: undefined as undefined | { fx: number; fy: number; rot: number }, size: { w: 0, h: 0 },
    gait: new Map<string, { x: number; y: number; ph: number; mv: boolean }>(),
  });
  const P = m.pending;
  const S = st.current;
  const finish = (r: MomentResult, banner: string, cls: string, delay = 1400) => {
    if (S.done) return;
    S.done = true; S.banner = banner; S.bannerCls = cls; tick(x => x + 1);
    setTimeout(() => onDone(r), delay);
  };

  /** Where the camera wants to be: behind the ball looking at goal, tight, with the goal and your team-mates in shot. */
  const camTarget = () => {
    const b = S.focus ?? sc!.actors[sc!.holder];
    return { fx: b.x, fy: b.y, rot: camAngle(b) };
  };
  const rebuildView = () => {
    const c = S.cam!;
    const f = camPt(c.rot, c.fx, c.fy);
    // keep a team-mate who is just behind the ball in shot too, so you can play it back to him
    const behind = Math.max(...sc!.actors.map(a => camPt(c.rot, a.x, a.y).y)) + 3;
    const maxY = Math.max(20, f.y + 6, Math.min(f.y + 14, behind));
    // the ball carrier (or where the ball is going) and both posts must be in shot; team-mates too, with room for their names
    const keep = [{ x: c.fx, y: c.fy, k: 0.6 }, { x: GOAL.l - 2, y: 0 }, { x: GOAL.r + 2, y: 0 }, ...sc!.actors.map(a => ({ x: a.x + (a.x < 50 ? -1.6 : 1.6), y: a.y }))];
    S.view = frameView(S.size.w, S.size.h, { maxY, keep, minWidth: 30, maxCamH: 105, focusX: c.fx, persp: 1.85, topPad: 0.09, rot: c.rot });
  };

  useEffect(() => {
    if (!sc || !P) { onDone({ kind: 'auto' }); return; }
    S.kits = kitsFor(m.T[P.side].t.col, m.T[1 - P.side].t.col);
    S.keeperX = keeperAt(sc.actors[sc.holder]);
    S.cam = camTarget();
    const cv = canvas.current!;
    const fit = () => {
      const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
      S.size = { w: r.width, h: r.height };
      rebuildView();
      cv.getContext('2d')!.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit();
    window.addEventListener('resize', fit);
    let raf = 0, alive = true, moved = true;
    const loop = (now: number) => {
      const dt = S.last ? Math.min(0.05, (now - S.last) / 1000) : 0;
      S.last = now;
      const f = S.flight;
      if (f) {
        const k = Math.min(1, (now - f.t0) / f.dur);
        const g = bez(f.from, f.ctrl, f.to, k);
        S.ball = { x: g.x, y: g.y, z: f.z0 + (f.z1 - f.z0) * k + f.peak * 4 * k * (1 - k) };
        S.spin += dt * 18;
        if (f.move) moveScene(sc, dt, f.move.target, f.move.recv);
        S.keeperX += (keeperAt(S.ball) - S.keeperX) * Math.min(1, dt * 3);
        if (k >= 1) { S.flight = undefined; f.then(); }
      }
      if (S.diveAt && now >= S.diveAt) S.dive += (S.diveTo - S.dive) * Math.min(1, dt * 10);
      S.ripple = Math.max(0, S.ripple - dt * 0.7);
      // the camera glides after the play
      const t = camTarget(), c = S.cam!, e = Math.min(1, dt * (S.flight ? 2.2 : 6));   // settles quickly once play freezes
      const off = () => Math.abs(t.fy - c.fy) + Math.abs(t.fx - c.fx) + Math.abs(t.rot - c.rot) * 20;
      if (off() > 0.02) { c.fy += (t.fy - c.fy) * e; c.fx += (t.fx - c.fx) * e; c.rot += (t.rot - c.rot) * e; }
      if (S.flight || moved) rebuildView();   // team-mates move during play, so keep them framed
      moved = off() > 0.02;
      draw();
      if (now - S.hud > 90) { S.hud = now; tick(x => x + 1); }
      if (alive) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { alive = false; cancelAnimationFrame(raf); window.removeEventListener('resize', fit); };
  }, []);

  if (!sc || !P) return null;
  const holder = sc.actors[sc.holder];

  function draw() {
    const v = S.view, cv = canvas.current;
    if (!v || !cv || !sc || !S.kits) return;
    const c = cv.getContext('2d')!;
    const [ours, theirs, gk] = S.kits;
    drawPitch(c, v, 60);
    drawGoal(c, v, S.ripple);
    const hold = sc.actors[sc.holder];
    const gait = (key: string, x: number, y: number) => {
      const g = S.gait.get(key) ?? { x, y, ph: (key.charCodeAt(1) || 5) * 1.7, mv: false };
      const moved = Math.hypot(x - g.x, y - g.y);
      g.ph += moved * 2.4; g.mv = moved > 0.003; g.x = x; g.y = y;
      S.gait.set(key, g);
      return g;
    };
    const frozen = !S.flight && !S.done;
    const ents: { y: number; draw: () => void }[] = [];
    sc.defs.forEach((d, i) => { const g = gait('d' + i, d.x, d.y); ents.push({ y: d.y, draw: () => drawPlayer(c, v, { x: d.x, y: d.y, kit: theirs, skin: skinFor(i + 3), hair: hairFor(i + 1), phase: g.ph, moving: g.mv }) }); });
    sc.actors.forEach((a, i) => { const g = gait('a' + i, a.x, a.y); ents.push({ y: a.y, draw: () => drawPlayer(c, v, { x: a.x, y: a.y, kit: ours, skin: skinFor(a.id), hair: hairFor(a.id), phase: g.ph, moving: g.mv, ring: i === sc.holder && frozen ? '#2ee59d' : undefined, label: a.name }) }); });
    const kx = S.keeperX + S.dive * 2.6;
    const kg = gait('k', kx, 0.9);
    ents.push({ y: 0.9, draw: () => drawPlayer(c, v, { x: kx, y: 0.9, kit: gk, skin: skinFor(97), hair: hairFor(2), phase: kg.ph, moving: kg.mv && Math.abs(S.dive) < 0.1, keeper: true, dive: S.dive }) });
    const b = S.ball ?? { x: hold.x + 0.7, y: hold.y + 0.25, z: 0 };
    ents.push({ y: b.y + 0.01, draw: () => drawBall(c, v, b.x, b.y, b.z, S.spin) });
    ents.sort((p, q) => p.y - q.y).forEach(e => e.draw());
    if (S.drag && frozen) drawPreview(c, v);
  }

  /** While swiping: your finger's trail, and the bent path the ball will take along the ground. */
  function drawPreview(c: CanvasRenderingContext2D, v: View) {
    const d = S.drag!, r = canvas.current!.getBoundingClientRect();
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 6; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); d.pts.forEach((p, i) => (i ? c.lineTo(p.x - r.left, p.y - r.top) : c.moveTo(p.x - r.left, p.y - r.top))); c.stroke();
    const k = readKick();
    if (!k) return;
    const h = sc!.actors[sc!.holder];
    const from = { x: h.x + 0.6, y: h.y + 0.2 };
    let to: Pt, bend = k.bend * curlSkill(h);
    if (k.it.kind === 'pass') to = sc!.actors[k.it.to];
    else if (k.it.kind === 'shot') to = { x: k.it.aimX, y: 0 };
    else { const L = Math.hypot(k.dx, k.dy) || 1; to = { x: from.x + k.dx / L * 12, y: from.y + k.dy / L * 12 }; bend = 0; }
    const ctrl = curveCtrl(from, to, bend);
    const col = k.it.kind === 'wild' ? '#ff8a8a' : k.it.kind === 'shot' ? '#ffd166' : '#ffffff';
    c.strokeStyle = col; c.lineWidth = 3; c.setLineDash([7, 6]);
    c.beginPath();
    for (let i = 0; i <= 24; i++) { const p = bez(from, ctrl, to, i / 24); const [sx, sy] = toScreen(v, p.x, p.y); if (i) c.lineTo(sx, sy); else c.moveTo(sx, sy); }
    c.stroke(); c.setLineDash([]);
    const [ex, ey] = toScreen(v, to.x, to.y);
    c.fillStyle = col; c.beginPath(); c.arc(ex, ey, 6, 0, 7); c.fill();
  }

  // ---- input: the swipe is read on the ground plane, so aiming matches what you see ----
  const toWorld = (p: { x: number; y: number }) => {
    const r = canvas.current!.getBoundingClientRect();
    return unproject(S.view!, p.x - r.left, p.y - r.top);
  };
  /** What the current swipe means: who or where, and how much bend. */
  function readKick(): undefined | { it: Intent; dx: number; dy: number; bend: number } {
    const d = S.drag;
    if (!d || !sc || !S.view || d.pts.length < 2) return undefined;
    const a = d.pts[0], b = d.pts[d.pts.length - 1];
    if (Math.hypot(b.x - a.x, b.y - a.y) < MIN_SWIPE) return undefined;
    const w = d.pts.map(toWorld), wa = w[0], wb = w[w.length - 1];
    const dx = wb.x - wa.x, dy = wb.y - wa.y;
    return { it: readSwipe(sc, dx, dy), dx, dy, bend: swipeBend(w) };
  }
  const down = (e: PointerEvent) => {
    if (S.done || S.flight) return;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    S.drag = { t: performance.now(), pts: [{ x: e.clientX, y: e.clientY }], len: 0 };
  };
  const move = (e: PointerEvent) => {
    const d = S.drag;
    if (!d) return;
    const l = d.pts[d.pts.length - 1];
    const step = Math.hypot(e.clientX - l.x, e.clientY - l.y);
    if (step >= 2) { d.pts.push({ x: e.clientX, y: e.clientY }); d.len += step; }
  };
  const up = (e: PointerEvent) => {
    const d = S.drag;
    if (!d) return;
    move(e);
    const k = readKick();
    const ms = performance.now() - d.t;
    S.drag = undefined;
    if (!k || S.done || S.flight) return;
    act(k.it, swipePower(d.len / Math.max(40, ms)), k.bend);
  };

  function act(it: Intent, power: number, bend: number) {
    if (!sc) return;
    S.touched = true;
    const h = sc.actors[sc.holder];
    const from = { x: h.x + 0.6, y: h.y + 0.2 };
    const now = performance.now();
    if (it.kind === 'wild') {
      const to = { x: from.x + (h.x > 50 ? 16 : -16), y: from.y + 4 };
      S.note = 'Nobody there';
      S.flight = { from, ctrl: curveCtrl(from, to, 0), to, z0: 0, z1: 0, peak: 0.6, t0: now, dur: 520, move: { target: to }, then: () => finish({ kind: 'lost', why: 'wild', assister: h.id }, 'Loose ball', 'bad') };
      return;
    }
    if (it.kind === 'pass') {
      const passer = h.id;
      const plan = planPass(sc, it.to, { dx: 0, dy: 0, curve: bend, power }, Math.random);
      S.note = plan.peak > 1.5 ? 'Lofted ball' : Math.abs(bend) > 0.3 ? 'Curled pass' : 'Ball played in';
      S.focus = plan.ok || plan.cutBy === undefined ? plan.end : bez(plan.from, plan.ctrl, plan.end, plan.cutT ?? 0.5);
      if (plan.ok) {
        S.flight = {
          from: plan.from, ctrl: plan.ctrl, to: plan.end, z0: 0, z1: 0, peak: plan.peak, t0: now, dur: plan.dur * 1000, move: { target: plan.end, recv: plan.to },
          then: () => {
            S.assister = passer; S.ball = undefined;
            completePass(sc, plan); S.focus = undefined;
            if (contested(sc, Math.random, plan.peak)) finish({ kind: 'lost', why: 'tackled', assister: sc.actors[sc.holder].id }, 'Dispossessed!', 'bad');
            else S.note = sc.passes >= MAX_PASSES ? 'Last touch: you have to shoot' : '';
          },
        };
      } else if (plan.cutBy !== undefined) {
        // the ball travels along its path until the defender gets to it
        const ct = plan.cutT ?? 0.5, mid = bez(plan.from, plan.ctrl, plan.end, ct);
        // the first part of a quadratic curve is itself a quadratic curve with this control point
        const ctrl = { x: plan.from.x + (plan.ctrl.x - plan.from.x) * ct, y: plan.from.y + (plan.ctrl.y - plan.from.y) * ct };
        const d = sc.defs[plan.cutBy];
        S.flight = {
          from: plan.from, ctrl, to: mid, z0: 0, z1: plan.peak * 4 * ct * (1 - ct), peak: 0, t0: now, dur: plan.dur * ct * 1000, move: { target: mid, recv: plan.to },
          then: () => { d.x = mid.x; d.y = mid.y + 0.4; finish({ kind: 'lost', why: 'cut', assister: passer }, 'Intercepted!', 'bad'); },
        };
      } else {
        S.flight = { from: plan.from, ctrl: plan.ctrl, to: plan.end, z0: 0, z1: 0, peak: plan.peak, t0: now, dur: plan.dur * 1000, move: { target: plan.end, recv: plan.to },
          then: () => finish({ kind: 'lost', why: 'misplaced', assister: passer }, 'Misplaced pass', 'bad') };
      }
      return;
    }
    // ---- shot ----
    const res = resolveShot(sc, it.aimX, power, Math.random, bend);
    const sb = res.bend ?? 0;
    S.note = res.header ? 'Header!' : Math.abs(sb) > 0.3 ? 'Curler!' : power > 1.1 ? 'Thunderbolt!' : power < 0.7 ? 'Side-foot finish' : 'Shot!';
    const loft = res.height ?? shotLoft(power);
    let to: Pt, z1: number;
    switch (res.outcome) {
      case 'blocked': { const g = { x: it.aimX, y: 0 }; to = bez(from, curveCtrl(from, g, sb), g, 0.25); z1 = 0.6; break; }
      case 'saved': to = { x: Math.max(res.keeperX - res.reach, Math.min(res.keeperX + res.reach, res.landX)), y: 0.9 }; z1 = Math.min(2.6, 0.3 + loft * 0.9); break;
      case 'over': to = { x: res.landX, y: -6 }; z1 = 6.5 + loft; break;
      case 'post': to = { x: res.landX < 50 ? GOAL.l : GOAL.r, y: 0 }; z1 = Math.min(4.6, 0.4 + loft * 1.2); break;
      case 'wide': to = { x: res.landX, y: -5 }; z1 = Math.min(4, 0.3 + loft); break;
      default: to = { x: res.landX, y: 0 }; z1 = Math.min(4.6, 0.2 + loft * (0.8 + Math.random() * 0.8));
    }
    const ctrl = curveCtrl(from, { x: to.x, y: Math.max(0, to.y) }, sb);
    const len = Math.hypot(to.x - from.x, to.y - from.y);
    const speed = res.speed ?? shotSpeed(h, power);
    const dur = res.outcome === 'blocked' ? 260 : Math.max(260, len / speed * 1000);
    const peak = res.header ? 0.4 : Math.max(0, loft - 0.5) * 0.6;
    S.diveTo = res.outcome === 'saved' || res.outcome === 'goal' ? Math.max(-1, Math.min(1, (to.x - keeperAt(h)) / 3.5)) : 0;
    S.diveAt = now + dur * 0.45;
    S.flight = {
      from, ctrl, to, z0: 0.1, z1, peak, t0: now, dur, move: { target: { x: 50, y: 6 } },
      then: () => {
        if (res.outcome === 'goal') {
          S.ripple = 1;
          // carry on into the net
          const into = { x: to.x + (to.x - ctrl.x) * 0.08, y: -3.2 };
          S.flight = { from: to, ctrl: { x: (to.x + into.x) / 2, y: -1.6 }, to: into, z0: z1, z1: Math.max(0.3, z1 - 0.6), peak: 0, t0: performance.now(), dur: 180, then: () => {} };
        }
        finish({ kind: res.outcome, shooter: h.id, assister: S.assister, xg: res.xg, header: res.header, passes: sc.passes }, OUT_TXT[res.outcome], res.outcome === 'goal' ? 'good' : 'bad', res.outcome === 'goal' ? 1900 : 1400);
      },
    };
  }

  const k = S.drag ? readKick() : undefined;
  const curl = k && Math.abs(k.bend) > 0.25 ? (k.bend > 0 ? ' ↷' : ' ↶') : '';
  const label = !k ? '' : k.it.kind === 'pass' ? `Pass → ${sc.actors[k.it.to].name}${curl}` : k.it.kind === 'shot' ? `Shoot${curl}` : 'No one there';
  const [ours, theirs] = S.kits ?? [];
  const frozen = !S.flight && !S.done;
  // screen positions of the ball carrier, team-mates and goal (used by automated tests; harmless otherwise)
  const pts = S.view ? { holder: toScreen(S.view, holder.x, holder.y, 1.2), goal: toScreen(S.view, 50, 0, 1), mates: sc.actors.map(a => toScreen(S.view!, a.x, a.y, 1.2)), defs: sc.defs.map(d => toScreen(S.view!, d.x, d.y, 1.2)), ball: S.ball ? toScreen(S.view!, S.ball.x, S.ball.y, S.ball.z) : undefined } : undefined;
  return <div class="moment full">
    <canvas ref={canvas} class="mpitch" data-pts={pts ? JSON.stringify(pts) : ''} data-result={S.banner} data-frozen={frozen ? '1' : ''}
      data-world={JSON.stringify([...sc.actors, ...sc.defs].map(p => [Math.round(p.x * 100), Math.round(p.y * 100)]))}
      onPointerDown={down as any} onPointerMove={move as any} onPointerUp={up as any} onPointerCancel={() => { S.drag = undefined; }} />
    <div class="mtop">
      <span class="mtag">⚡ Attacking moment</span>
      <span class="mscore"><b>{m.T[0].t.short}</b> {m.score[0]} – {m.score[1]} <b>{m.T[1].t.short}</b> <span class="mmin">{P.minute}'</span></span>
    </div>
    <div class="mhint">
      {label && !S.done ? <span class={'mintent ' + (k?.it.kind ?? '')}>{label}</span>
        : S.note && !S.done ? <span class="mintent soft">{S.note}</span>
        : <><span class="tag mstat"><b>{holder.name}</b> <i title="Shot power">PWR {Math.round((holder.lon ?? holder.fin) * 0.5 + holder.fin * 0.2 + (holder.str ?? 60) * 0.3)}</i> <i title="Curl">CRL {holder.tec}</i> <i title="Pace">PAC {holder.pace}</i></span><span class="tag">{sc.passes}/{MAX_PASSES} passes</span></>}
    </div>
    {S.banner && <div class={'mbanner ' + S.bannerCls}>{S.banner}</div>}
    <div class="mbot">
      {frozen && !S.touched && <div class="mhelp">Swipe at a team-mate to pass or at the goal to shoot. <b>Bend</b> your swipe to curl it, swipe <b>faster</b> for power and height.
        {ours && theirs && <> You <i class="kitdot" style={{ background: ours.shirt }} /> · them <i class="kitdot" style={{ background: theirs.shirt }} /></>}</div>}
      <div class="btns">
        <button class="btn sm" disabled={S.done} onClick={() => { S.touched = false; finish({ kind: 'auto' }, 'The players play it out…', '', 500); }}>Let them play it</button>
        {onSkip && <button class="btn sm ghost" disabled={S.done} onClick={() => { S.done = true; onSkip(); }}>Skip to full time ⏭</button>}
      </div>
    </div>
  </div>;
}
