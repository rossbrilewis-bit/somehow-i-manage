// The playable "attacking moment", full screen and turn-based: everything stands still until you act.
// Draw a path from the ball to pass or shoot (the ball follows it when you let go; flick for power),
// or tap anywhere to dribble there. While the ball or the carrier moves, the runners make their runs
// and the defenders close in and try to tackle, then the play freezes again for your next touch.
// Drawn as a broadcast-style 3D view (pitch3d.ts); the rules live in engine/chance.ts.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Match, MomentResult } from '../../engine/match';
import {
  GOAL, MAX_MOVES, keeperAt, simulateKick, receive, contested, moveScene, dribble,
  type Scene, type ShotOutcome, type Pt, type BallPt, type DribbleSim,
} from '../../engine/chance';
import { frameView, camPt, camAngle, unproject, drawPitch, drawGoal, drawPlayer, drawBall, toScreen, kitsFor, skinFor, hairFor, type View, type Kit } from './pitch3d';

const MIN_SWIPE = 22;   // px: shorter than this and nothing happens

interface Flight {
  path: BallPt[]; t0: number; extra?: BallPt[];   // extra: where the ball carries on after the decisive moment
  move?: { target: Pt; recv?: number };            // players move while it travels
  then: () => void;
}
/** The ball's position along a simulated path at time t (seconds). */
function along(path: BallPt[], t: number): BallPt {
  if (t <= 0) return path[0];
  const last = path[path.length - 1];
  if (t >= last.t) return last;
  let i = Math.min(path.length - 1, Math.max(1, Math.round(t * 60)));
  while (i < path.length - 1 && path[i].t < t) i++;
  while (i > 1 && path[i - 1].t > t) i--;
  const a = path[i - 1], b = path[i], k = (t - a.t) / Math.max(1e-6, b.t - a.t);
  return { t, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
}
const OUT_TXT: Record<ShotOutcome, string> = { goal: 'GOAL!', saved: 'Saved!', wide: 'Wide!', over: 'Over the bar!', post: 'Off the post!', blocked: 'Blocked!' };

/** Power from how fast your finger is moving as you let go (px per ms): a slow release still plays a
 *  firm ground pass; a quick flick at the end hits it hard and lifts it. */
export const releasePower = (pxPerMs: number) => Math.max(0.55, Math.min(1.5, 0.45 + pxPerMs * 0.6));
const START_R = 90;     // px: a drawing has to start this close to the ball
const CANCEL_R = 34;    // px: bring your finger back this close to the ball to start again
const TAP_R = 14;       // px: a touch that moves less than this is a tap (dribble there)

export function MomentGame({ m, onDone, onSkip }: { m: Match; onDone: (r: MomentResult) => void; onSkip?: () => void }) {
  const [sc] = useState<Scene | undefined>(() => m.momentScene(Math.random));
  const [, tick] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const st = useRef({
    last: 0, hud: 0, touched: false, done: false, banner: '', bannerCls: '', note: '',
    focus: undefined as Pt | undefined,   // what the camera follows: the ball carrier, or where a pass is going
    keeperX: 50, dive: 0, diveTo: 0, diveAt: 0, ripple: 0, spin: 0,
    ball: undefined as undefined | { x: number; y: number; z: number }, flight: undefined as Flight | undefined, assister: undefined as number | undefined,
    drag: undefined as undefined | { pts: { x: number; y: number; t: number }[]; len: number; away: boolean },
    trail: undefined as undefined | { pts: { x: number; y: number }[]; at: number },   // the drawing, fading after you let go
    hint: '',
    run: undefined as undefined | { sim: DribbleSim; t0: number },          // a dribble being shown
    tap: undefined as undefined | { x: number; y: number; t: number; onBall: boolean },
    mark: undefined as undefined | { p: Pt; at: number },                   // where you tapped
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
        const el = (now - f.t0) / 1000, dur = f.path[f.path.length - 1].t;
        const b = along(f.path, el);
        S.ball = { x: b.x, y: b.y, z: b.z };
        S.spin += dt * 18;
        const k = el >= dur ? 1 : 0;
        if (f.move) moveScene(sc, dt, f.move.target, f.move.recv);
        S.keeperX += (keeperAt(S.ball) - S.keeperX) * Math.min(1, dt * 3);
        if (k >= 1) { S.flight = undefined; f.then(); }
      }
      const run = S.run;
      if (run) {
        const fr = run.sim.frames, el = (now - run.t0) / 1000;
        const i = Math.max(0, Math.min(fr.length - 1, Math.floor(el * 60)));   // (the frame clock can lag the tap by a moment)
        const F = fr[i];
        sc.actors.forEach((a, k) => { a.x = F.mates[k].x; a.y = F.mates[k].y; });
        sc.defs.forEach((d, k) => { d.x = F.defs[k].x; d.y = F.defs[k].y; });
        S.ball = { x: F.ball.x, y: F.ball.y, z: 0 }; S.spin += dt * 10;
        S.keeperX += (keeperAt(S.ball) - S.keeperX) * Math.min(1, dt * 3);
        if (i >= fr.length - 1) { S.run = undefined; afterRun(run.sim); }
      }
      if (S.diveAt && now >= S.diveAt) S.dive += (S.diveTo - S.dive) * Math.min(1, dt * 10);
      S.ripple = Math.max(0, S.ripple - dt * 0.7);
      // the camera glides after the play
      const t = camTarget(), c = S.cam!, e = Math.min(1, dt * (S.flight || S.run ? 2.2 : 6));   // settles quickly once play freezes
      const off = () => Math.abs(t.fy - c.fy) + Math.abs(t.fx - c.fx) + Math.abs(t.rot - c.rot) * 20;
      if (off() > 0.02) { c.fy += (t.fy - c.fy) * e; c.fx += (t.fx - c.fx) * e; c.rot += (t.rot - c.rot) * e; }
      if (S.flight || S.run || moved) rebuildView();   // team-mates move during play, so keep them framed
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
    const frozen = !S.flight && !S.run && !S.done;
    const ents: { y: number; draw: () => void }[] = [];
    sc.defs.forEach((d, i) => { const g = gait('d' + i, d.x, d.y); ents.push({ y: d.y, draw: () => drawPlayer(c, v, { x: d.x, y: d.y, kit: theirs, skin: skinFor(i + 3), hair: hairFor(i + 1), phase: g.ph, moving: g.mv }) }); });
    sc.actors.forEach((a, i) => { const g = gait('a' + i, a.x, a.y); ents.push({ y: a.y, draw: () => drawPlayer(c, v, { x: a.x, y: a.y, kit: ours, skin: skinFor(a.id), hair: hairFor(a.id), phase: g.ph, moving: g.mv, ring: i === sc.holder && frozen ? '#2ee59d' : undefined, label: a.name }) }); });
    const kx = S.keeperX + S.dive * 2.6;
    const kg = gait('k', kx, 0.9);
    ents.push({ y: 0.9, draw: () => drawPlayer(c, v, { x: kx, y: 0.9, kit: gk, skin: skinFor(97), hair: hairFor(2), phase: kg.ph, moving: kg.mv && Math.abs(S.dive) < 0.1, keeper: true, dive: S.dive }) });
    const b = S.ball ?? { x: hold.x + 0.7, y: hold.y + 0.25, z: 0 };
    ents.push({ y: b.y + 0.01, draw: () => drawBall(c, v, b.x, b.y, b.z, S.spin) });
    ents.sort((p, q) => p.y - q.y).forEach(e => e.draw());
    drawTrail(c);
    drawMark(c, v);
  }

  /** The path you are drawing (and, briefly, the one you just let go of). */
  function drawTrail(c: CanvasRenderingContext2D) {
    const r = canvas.current!.getBoundingClientRect();
    const d = S.drag, t = S.trail;
    const pts = d ? d.pts : t ? t.pts : undefined;
    if (!pts || pts.length < 2) return;
    const fade = d ? 1 : Math.max(0, 1 - (performance.now() - t!.at) / 700);
    if (fade <= 0) { S.trail = undefined; return; }
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    const path = () => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p.x - r.left, p.y - r.top) : c.moveTo(p.x - r.left, p.y - r.top))); };
    c.globalAlpha = 0.35 * fade; c.strokeStyle = '#2ee59d'; c.lineWidth = 14; path(); c.stroke();
    c.globalAlpha = 0.95 * fade; c.strokeStyle = '#ffffff'; c.lineWidth = 5; path(); c.stroke();
    c.restore();
  }

  /** A ring where you tapped, shrinking away. */
  function drawMark(c: CanvasRenderingContext2D, v: View) {
    const mk = S.mark;
    if (!mk) return;
    const k = (performance.now() - mk.at) / 900;
    if (k >= 1) { S.mark = undefined; return; }
    const [x, y] = toScreen(v, mk.p.x, mk.p.y, 0);
    c.save(); c.globalAlpha = 0.9 * (1 - k); c.strokeStyle = '#2ee59d'; c.lineWidth = 3;
    c.beginPath(); c.ellipse(x, y, 16 * (1 - k * 0.5), 7 * (1 - k * 0.5), 0, 0, Math.PI * 2); c.stroke(); c.restore();
  }

  // ---- input: the swipe is read on the ground plane, so aiming matches what you see ----
  const toWorld = (p: { x: number; y: number }) => {
    const r = canvas.current!.getBoundingClientRect();
    return unproject(S.view!, p.x - r.left, p.y - r.top);
  };
  /** Where the ball sits on screen. */
  const ballScreen = () => {
    const r = canvas.current!.getBoundingClientRect(), h = sc!.actors[sc!.holder];
    const [x, y] = toScreen(S.view!, h.x + 0.7, h.y + 0.25, 0.3);
    return { x: x + r.left, y: y + r.top };
  };
  const down = (e: PointerEvent) => {
    if (S.done || S.flight || S.run || !S.view) return;
    const b = ballScreen(), db = Math.hypot(e.clientX - b.x, e.clientY - b.y);
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    // every touch might be a tap (dribble there); one that starts on the ball can also be a drawing
    S.tap = { x: e.clientX, y: e.clientY, t: performance.now(), onBall: db <= START_R };
    if (db > START_R) return;
    S.hint = '';
    S.drag = { pts: [{ x: b.x, y: b.y, t: performance.now() }], len: 0, away: false };
  };
  const move = (e: PointerEvent) => {
    const tp = S.tap;
    if (tp && Math.hypot(e.clientX - tp.x, e.clientY - tp.y) > TAP_R) {
      S.tap = undefined;
      if (!tp.onBall) S.hint = 'Start your swipe on the ball · tap to dribble';
    }
    const d = S.drag;
    if (!d) return;
    const l = d.pts[d.pts.length - 1];
    const step = Math.hypot(e.clientX - l.x, e.clientY - l.y);
    if (step < 2) return;
    d.pts.push({ x: e.clientX, y: e.clientY, t: performance.now() }); d.len += step;
    // back on the ball without letting go: wipe the drawing and start again from here
    const b = ballScreen(), near = Math.hypot(e.clientX - b.x, e.clientY - b.y) < CANCEL_R;
    // (while the finger is on the ball the drawing stays empty: it starts once you move off it)
    if (!near && d.len > 50) d.away = true;
    if (near) {
      if (d.away) S.hint = 'Cleared: draw again';
      S.drag = { pts: [{ x: b.x, y: b.y, t: performance.now() }], len: 0, away: false };
    }
  };
  const up = (e: PointerEvent) => {
    move(e);
    const tp = S.tap;
    S.tap = undefined;
    if (tp && !S.done && !S.flight && !S.run && S.view) {
      // a tap: run there with the ball (a tap right on the ball does nothing)
      const b = ballScreen();
      S.drag = undefined;
      if (Math.hypot(tp.x - b.x, tp.y - b.y) > 22) runTo(toWorld(tp));
      return;
    }
    const d = S.drag;
    if (!d) return;
    const dd = S.drag!;
    S.drag = undefined;
    const a = dd.pts[0], z = dd.pts[dd.pts.length - 1];
    if (S.done || S.flight || dd.len < MIN_SWIPE || Math.hypot(z.x - a.x, z.y - a.y) < MIN_SWIPE) return;
    // how fast the finger was moving over the last tenth of a second
    const now = performance.now();
    let i = dd.pts.length - 1;
    while (i > 0 && now - dd.pts[i - 1].t < 100) i--;
    const p0 = dd.pts[Math.max(0, i - 1)], seg = dd.pts.slice(Math.max(0, i - 1)).reduce((s2, p, k, arr) => k ? s2 + Math.hypot(p.x - arr[k - 1].x, p.y - arr[k - 1].y) : 0, 0);
    const speed = seg / Math.max(16, now - p0.t);
    S.trail = { pts: dd.pts.map(p => ({ x: p.x, y: p.y })), at: now };
    S.hint = '';
    act(dd.pts.map(toWorld), releasePower(speed));
  };

  function runTo(p: Pt) {
    if (!sc) return;
    if ((sc.moves ?? sc.passes) >= MAX_MOVES) { S.hint = 'No time left: shoot!'; return; }
    S.touched = true; S.hint = ''; S.note = '';
    const start = { actors: sc.actors.map(a => ({ x: a.x, y: a.y })), defs: sc.defs.map(d => ({ x: d.x, y: d.y })) };
    const sim = dribble(sc, p, Math.random);
    // dribble() moved everyone to where they end up; play it back from the start
    sc.actors.forEach((a, k) => { a.x = start.actors[k].x; a.y = start.actors[k].y; });
    sc.defs.forEach((d, k) => { d.x = start.defs[k].x; d.y = start.defs[k].y; });
    S.mark = { p: sim.to, at: performance.now() };
    S.run = { sim, t0: performance.now() };
  }
  function afterRun(sim: DribbleSim) {
    if (!sc) return;
    S.ball = undefined;
    if (sim.end.kind === 'tackled') { const F = sim.frames[sim.frames.length - 1]; S.ball = { x: F.ball.x, y: F.ball.y, z: 0 }; finish({ kind: 'lost', why: 'tackled', assister: sc.actors[sc.holder].id }, 'Tackled!', 'bad'); return; }
    // got past someone who came close?
    const beaten = sim.frames.some(F => F.defs.some(d => Math.hypot(d.x - F.ball.x, d.y - F.ball.y) < 1.9));
    S.note = (sc.moves ?? 0) >= MAX_MOVES ? 'Last touch: shoot!' : beaten ? 'Skipped past him' : '';
  }

  function act(drawn: Pt[], power: number) {
    if (!sc) return;
    S.touched = true;
    const h = sc.actors[sc.holder];
    const sim = simulateKick(sc, { pts: drawn, power }, Math.random);
    const e = sim.end, path = sim.path, last = path[path.length - 1];
    const now = performance.now();
    const lift = path.reduce((m, p) => Math.max(m, p.z), 0);
    S.note = sim.header ? 'Header!' : lift > 2.4 ? 'Lofted' : Math.abs(sim.curl) > 0.3 ? 'Curled' : power > 1.15 ? 'Hit hard' : '';
    if (e.kind !== 'shot') {
      S.focus = { x: last.x, y: last.y };
      S.flight = {
        path, t0: now, move: { target: last, recv: e.kind === 'pass' ? e.to : undefined },
        then: () => {
          if (e.kind === 'pass') {
            S.assister = h.id; S.ball = undefined;
            receive(sc, e.to, last); S.focus = undefined;
            if (contested(sc, Math.random, last.z)) finish({ kind: 'lost', why: 'tackled', assister: sc.actors[sc.holder].id }, 'Dispossessed!', 'bad');
            else S.note = (sc.moves ?? sc.passes) >= MAX_MOVES ? 'Last touch: shoot!' : '';
          } else if (e.kind === 'cut') {
            if (e.by >= 0) { const d = sc.defs[e.by]; d.x = last.x; d.y = last.y + 0.4; }
            finish({ kind: 'lost', why: 'cut', assister: h.id }, e.by < 0 ? 'Keeper claims it' : 'Intercepted!', 'bad');
          } else finish({ kind: 'lost', why: 'wild', assister: h.id }, 'Loose ball', 'bad');
        },
      };
      return;
    }
    // a shot: the keeper goes for it, then the ball carries on into the net, out, or back off the post
    const out = e.outcome;
    const kx = keeperAt(h);
    S.diveTo = out === 'saved' || out === 'goal' ? Math.max(-1, Math.min(1, (e.landX - kx) / 3.5)) : 0;
    S.diveAt = now + last.t * 450;
    const extra: BallPt[] = [];
    const vx = (last.x - path[Math.max(0, path.length - 4)].x) / 3, vy = (last.y - path[Math.max(0, path.length - 4)].y) / 3;
    if (out === 'goal' || out === 'wide' || out === 'over') {
      const stopY = out === 'goal' ? -3.4 : -7;
      for (let i = 1; i < 60; i++) { const y = last.y + vy * i; if (y < stopY) break; extra.push({ t: last.t + i / 60, x: last.x + vx * i, y, z: Math.max(0, e.z + (out === 'over' ? i * 0.04 : -i * 0.01)) }); }
    } else if (out === 'post' || out === 'saved') {
      for (let i = 1; i < 25; i++) extra.push({ t: last.t + i / 60, x: last.x - vx * i * 0.35 + (out === 'saved' ? (last.x < 50 ? -0.12 : 0.12) * i : 0), y: last.y - vy * i * 0.35, z: Math.max(0, e.z - i * 0.05) });
    }
    S.flight = {
      path: [...path, ...extra], t0: now, move: { target: { x: 50, y: 6 } },
      then: () => {},
    };
    // the result shows the moment the ball reaches the goal line (or a defender)
    setTimeout(() => {
      if (out === 'goal') S.ripple = 1;
      finish({ kind: out, shooter: h.id, assister: S.assister, xg: e.xg, header: sim.header, passes: sc.passes }, OUT_TXT[out], out === 'goal' ? 'good' : 'bad', out === 'goal' ? 2000 : 1500);
    }, last.t * 1000);
  }

  const label = S.drag ? (S.drag.len < MIN_SWIPE ? S.hint : 'Let go to kick · back to the ball to redo') : S.hint;
  const [ours, theirs] = S.kits ?? [];
  const frozen = !S.flight && !S.run && !S.done;
  // screen positions of the ball carrier, team-mates and goal (used by automated tests; harmless otherwise)
  const pts = S.view ? { foot: toScreen(S.view, holder.x + 0.7, holder.y + 0.25, 0.3), holder: toScreen(S.view, holder.x, holder.y, 1.2), goal: toScreen(S.view, 50, 0, 1), posts: [toScreen(S.view, GOAL.l, 0, 0), toScreen(S.view, GOAL.r, 0, 0)], kx: keeperAt(holder), mates: sc.actors.map(a => toScreen(S.view!, a.x, a.y, 1.2)), defs: sc.defs.map(d => toScreen(S.view!, d.x, d.y, 1.2)), ball: S.ball ? toScreen(S.view!, S.ball.x, S.ball.y, S.ball.z) : undefined } : undefined;
  return <div class="moment full">
    <canvas ref={canvas} class="mpitch" data-pts={pts ? JSON.stringify(pts) : ''} data-result={S.banner} data-frozen={frozen ? '1' : ''} data-drawing={S.drag ? String(S.drag.pts.length) : ''}
      data-world={JSON.stringify([...sc.actors, ...sc.defs].map(p => [Math.round(p.x * 100), Math.round(p.y * 100)]))}
      onPointerDown={down as any} onPointerMove={move as any} onPointerUp={up as any} onPointerCancel={() => { S.drag = undefined; }} onPointerLeave={(e: any) => { if (S.drag && e.pointerType === 'mouse') up(e); }} />
    <div class="mtop">
      <span class="mtag">⚡ Attacking moment</span>
      <span class="mscore"><b>{m.T[0].t.short}</b> {m.score[0]} – {m.score[1]} <b>{m.T[1].t.short}</b> <span class="mmin">{P.minute}'</span></span>
    </div>
    <div class="mhint">
      {label && !S.done ? <span class="mintent soft">{label}</span>
        : S.note && !S.done ? <span class="mintent soft">{S.note}</span>
        : <><span class="tag mstat"><b>{holder.name}</b> <i title="Shot power">PWR {Math.round((holder.lon ?? holder.fin) * 0.5 + holder.fin * 0.2 + (holder.str ?? 60) * 0.3)}</i> <i title="Curl">CRL {holder.tec}</i> <i title="Pace">PAC {holder.pace}</i></span><span class="tag">{Math.max(0, MAX_MOVES - (sc.moves ?? sc.passes))} moves left</span></>}
    </div>
    {S.banner && <div class={'mbanner ' + S.bannerCls}>{S.banner}</div>}
    <div class="mbot">
      {frozen && !S.touched && <div class="mhelp"><b>Draw a path from the ball</b> to pass or shoot: it follows your line when you let go, and a <b>flick</b> at the end adds power and height. Back to the ball to redraw. <b>Tap</b> anywhere to dribble there, but defenders will try to tackle.
        {ours && theirs && <> You <i class="kitdot" style={{ background: ours.shirt }} /> · them <i class="kitdot" style={{ background: theirs.shirt }} /></>}</div>}
      <div class="btns">
        <button class="btn sm" disabled={S.done} onClick={() => { S.touched = false; finish({ kind: 'auto' }, 'The players play it out…', '', 500); }}>Let them play it</button>
        {onSkip && <button class="btn sm ghost" disabled={S.done} onClick={() => { S.done = true; onSkip(); }}>Skip to full time ⏭</button>}
      </div>
    </div>
  </div>;
}
