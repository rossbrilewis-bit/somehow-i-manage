// The playable "attacking moment": swipe toward a team-mate to pass, toward the goal to shoot.
// Drawn as a broadcast-style 3D view (pitch3d.ts); the rules live in engine/chance.ts.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Match, MomentResult } from '../../engine/match';
import { GOAL, MAX_PASSES, keeperAt, pressure, readSwipe, resolvePass, resolveShot, type Intent, type Scene, type ShotOutcome } from '../../engine/chance';
import { makeView, unproject, drawPitch, drawGoal, drawPlayer, drawBall, drawAim, toScreen, kitsFor, skinFor, hairFor, type View, type Kit } from './pitch3d';

const GRACE = 1.5;      // seconds before defenders can make a tackle
const LIMIT = 8;        // seconds before the defence is back in shape
const MIN_SWIPE = 22;   // px

type V3 = { x: number; y: number; z: number };
interface Flight { from: V3; to: V3; peak: number; t0: number; dur: number; then: () => void }
const OUT_TXT: Record<ShotOutcome, string> = { goal: 'GOAL!', saved: 'Saved!', wide: 'Wide!', over: 'Over the bar!', post: 'Off the post!', blocked: 'Blocked!' };

/** power from swipe speed (px per ms): about 1 for a firm flick, over ~1.1 risks blazing it over */
export const swipePower = (pxPerMs: number) => Math.max(0.3, Math.min(1.5, 0.45 + pxPerMs * 0.6));

export function MomentGame({ m, onDone, onSkip }: { m: Match; onDone: (r: MomentResult) => void; onSkip?: () => void }) {
  const [sc] = useState<Scene | undefined>(() => m.momentScene(Math.random));
  const [, tick] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const st = useRef({
    t: 0, grace: 0, last: 0, hud: 0, touched: false, done: false, banner: '', bannerCls: '',
    keeperX: 50, dive: 0, diveTo: 0, ripple: 0, spin: 0,
    ball: undefined as V3 | undefined, flight: undefined as Flight | undefined, assister: undefined as number | undefined,
    drag: undefined as undefined | { x: number; y: number; t: number; cx: number; cy: number },
    view: undefined as View | undefined, kits: undefined as undefined | [Kit, Kit, Kit],
    gait: new Map<string, { x: number; y: number; ph: number; mv: boolean }>(),
  });
  const P = m.pending;
  const S = st.current;
  const finish = (r: MomentResult, banner: string, cls: string, delay = 1300) => {
    if (S.done) return;
    S.done = true; S.banner = banner; S.bannerCls = cls; tick(x => x + 1);
    setTimeout(() => onDone(r), delay);
  };

  useEffect(() => {
    if (!sc || !P) { onDone({ kind: 'auto' }); return; }
    S.kits = kitsFor(m.T[P.side].t.col, m.T[1 - P.side].t.col);
    S.keeperX = keeperAt(sc.actors[sc.holder]);
    const cv = canvas.current!;
    const fit = () => {
      const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
      const xs = [...sc.actors.map(a => a.x), ...sc.defs.map(d => d.x), GOAL.l, GOAL.r];
      const ys = [...sc.actors.map(a => a.y), ...sc.defs.map(d => d.y)];
      S.view = makeView(r.width, r.height, Math.min(...xs) - 4, Math.max(...xs) + 4, Math.max(...ys) + 3);
      cv.getContext('2d')!.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit();
    window.addEventListener('resize', fit);
    let raf = 0, alive = true;
    const loop = (now: number) => {
      const dt = S.last ? Math.min(0.05, (now - S.last) / 1000) : 0;
      S.last = now;
      if (S.flight) {
        const f = S.flight, k = Math.min(1, (now - f.t0) / f.dur);
        S.ball = { x: f.from.x + (f.to.x - f.from.x) * k, y: f.from.y + (f.to.y - f.from.y) * k, z: f.from.z + (f.to.z - f.from.z) * k + f.peak * Math.sin(Math.PI * k) };
        S.spin += dt * 16;
        if (k >= 1) { S.flight = undefined; f.then(); }
      } else if (!S.done) {
        S.t += dt;
        if (pressure(sc, dt, S.t < Math.max(GRACE, S.grace))) finish({ kind: 'lost', why: 'tackled', assister: sc.actors[sc.holder].id }, 'Tackled!', 'bad');
        else if (S.t > LIMIT) finish(S.touched ? { kind: 'lost', why: 'time', assister: sc.actors[sc.holder].id } : { kind: 'auto' }, S.touched ? 'Too slow!' : 'The players play it out…', S.touched ? 'bad' : '');
        S.keeperX += (keeperAt(sc.actors[sc.holder]) - S.keeperX) * Math.min(1, dt * 4);
      }
      S.dive += (S.diveTo - S.dive) * Math.min(1, dt * 9);
      S.ripple = Math.max(0, S.ripple - dt * 0.7);
      draw(now);
      if (now - S.hud > 90) { S.hud = now; tick(x => x + 1); }   // the text around the pitch only needs ~10 updates a second
      if (alive) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { alive = false; cancelAnimationFrame(raf); window.removeEventListener('resize', fit); };
  }, []);

  if (!sc || !P) return null;
  const holder = sc.actors[sc.holder];

  function draw(now: number) {
    const v = S.view, cv = canvas.current;
    if (!v || !cv || !sc || !S.kits) return;
    const c = cv.getContext('2d')!;
    const [ours, theirs, gk] = S.kits;
    drawPitch(c, v, Math.max(...sc.actors.map(a => a.y), ...sc.defs.map(d => d.y)) + 4);
    drawGoal(c, v, S.ripple);
    const hold = sc.actors[sc.holder];
    const gait = (key: string, x: number, y: number) => {
      const g = S.gait.get(key) ?? { x, y, ph: key.charCodeAt(1) * 1.7, mv: false };
      const moved = Math.hypot(x - g.x, y - g.y);
      g.ph += moved * 2.4; g.mv = moved > 0.003; g.x = x; g.y = y;
      S.gait.set(key, g);
      return g;
    };
    const ents: { y: number; draw: () => void }[] = [];
    sc.defs.forEach((d, i) => { const g = gait('d' + i, d.x, d.y); ents.push({ y: d.y, draw: () => drawPlayer(c, v, { x: d.x, y: d.y, kit: theirs, skin: skinFor(i + 3), hair: hairFor(i + 1), phase: g.ph, moving: g.mv }) }); });
    sc.actors.forEach((a, i) => { const g = gait('a' + i, a.x, a.y); ents.push({ y: a.y, draw: () => drawPlayer(c, v, { x: a.x, y: a.y, kit: ours, skin: skinFor(a.id), hair: hairFor(a.id), phase: g.ph, moving: g.mv, ring: i === sc.holder && !S.flight && !S.done ? '#2ee59d' : undefined, label: a.name }) }); });
    const kx = S.keeperX + S.dive * 2.6;
    ents.push({ y: 0.9, draw: () => drawPlayer(c, v, { x: kx, y: 0.9, kit: gk, skin: skinFor(97), hair: hairFor(2), phase: now / 170, moving: !S.done && Math.abs(S.dive) < 0.1, keeper: true, dive: S.dive }) });
    const b = S.ball ?? { x: hold.x + 0.7, y: hold.y + 0.25, z: 0 };
    ents.push({ y: b.y + 0.01, draw: () => drawBall(c, v, b.x, b.y, b.z, S.spin) });
    ents.sort((p, q) => p.y - q.y).forEach(e => e.draw());
    const it = intentNow();
    if (it && S.drag && !S.done && !S.flight) {
      let tgt: { x: number; y: number };
      if (it.kind === 'pass') tgt = sc.actors[it.to];
      else if (it.kind === 'shot') tgt = { x: it.aimX, y: 0 };
      else { const w = dragWorld()!; const L = Math.hypot(w.dx, w.dy) || 1; tgt = { x: hold.x + w.dx / L * 12, y: hold.y + w.dy / L * 12 }; }
      drawAim(c, v, hold.x, hold.y, tgt.x, tgt.y, it.kind === 'wild' ? '#ff8a8a' : it.kind === 'shot' ? '#ffd166' : '#ffffff');
    }
  }

  // ---- input: the swipe is read on the ground plane, so aiming matches what you see ----
  function dragWorld() {
    const d = S.drag, v = S.view, cv = canvas.current;
    if (!d || !v || !cv) return undefined;
    const r = cv.getBoundingClientRect();
    const a = unproject(v, d.x - r.left, d.y - r.top), b = unproject(v, d.cx - r.left, d.cy - r.top);
    return { dx: b.x - a.x, dy: b.y - a.y };
  }
  function intentNow(): Intent | undefined {
    const d = S.drag;
    if (!d || !sc || Math.hypot(d.cx - d.x, d.cy - d.y) < MIN_SWIPE) return undefined;
    const w = dragWorld();
    return w ? readSwipe(sc, w.dx, w.dy) : undefined;
  }
  const down = (e: PointerEvent) => {
    if (S.done || S.flight) return;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    S.drag = { x: e.clientX, y: e.clientY, t: performance.now(), cx: e.clientX, cy: e.clientY };
  };
  const move = (e: PointerEvent) => { if (S.drag) { S.drag.cx = e.clientX; S.drag.cy = e.clientY; } };
  const up = (e: PointerEvent) => {
    const d = S.drag;
    if (!d) return;
    d.cx = e.clientX; d.cy = e.clientY;
    const it = intentNow();
    S.drag = undefined;
    if (!it || S.done || S.flight) return;
    const px = Math.hypot(e.clientX - d.x, e.clientY - d.y);
    act(it, swipePower(px / Math.max(40, performance.now() - d.t)));
  };
  function act(it: Intent, power: number) {
    if (!sc) return;
    S.touched = true;
    const h = sc.actors[sc.holder];
    const from: V3 = { x: h.x + 0.7, y: h.y + 0.25, z: 0 };
    const now = performance.now();
    if (it.kind === 'wild') {
      S.flight = { from, to: { x: from.x + (h.x > 50 ? 15 : -15), y: from.y + 5, z: 0 }, peak: 0.6, t0: now, dur: 420, then: () => finish({ kind: 'lost', why: 'wild', assister: h.id }, 'Loose ball', 'bad') };
      return;
    }
    if (it.kind === 'pass') {
      const passer = h.id, mate = sc.actors[it.to];
      const r = resolvePass(sc, it.to, Math.random);
      const len = Math.hypot(mate.x - from.x, mate.y - from.y);
      if (r.ok) {
        S.assister = passer;
        S.flight = { from, to: { x: mate.x + 0.7, y: mate.y + 0.25, z: 0 }, peak: Math.min(2.4, len / 13), t0: now, dur: 260 + len * 9, then: () => { S.ball = undefined; S.t = Math.min(S.t, LIMIT - 3); S.grace = S.t + 0.7; } };
      } else {
        const to = r.cutBy !== undefined ? sc.defs[r.cutBy] : { x: (from.x + mate.x) / 2 + 8, y: (from.y + mate.y) / 2 };
        S.flight = { from, to: { x: to.x, y: to.y, z: 0.3 }, peak: 0.8, t0: now, dur: 300, then: () => finish({ kind: 'lost', why: r.cutBy !== undefined ? 'cut' : 'misplaced', assister: passer }, r.cutBy !== undefined ? 'Intercepted!' : 'Misplaced pass', 'bad') };
      }
      return;
    }
    const res = resolveShot(sc, it.aimX, power, Math.random);
    const hgt = res.header ? 2.2 : 0.3 + Math.random() * 3.4;
    let to: V3;
    switch (res.outcome) {
      case 'blocked': to = { x: from.x + (it.aimX - from.x) * 0.22, y: from.y * 0.8, z: 0.7 }; break;
      case 'saved': to = { x: Math.max(res.keeperX - res.reach, Math.min(res.keeperX + res.reach, res.landX)), y: 1.2, z: Math.min(hgt, 2.6) }; break;
      case 'over': to = { x: res.landX, y: -8, z: 7.5 }; break;
      case 'post': to = { x: res.landX < 50 ? GOAL.l : GOAL.r, y: 0, z: hgt }; break;
      case 'wide': to = { x: res.landX, y: -6, z: hgt }; break;
      default: to = { x: res.landX, y: -3.2, z: Math.min(hgt, 4.4) };
    }
    S.diveTo = res.outcome === 'saved' || res.outcome === 'goal' ? Math.max(-1, Math.min(1, (to.x - S.keeperX) / 3.5)) : 0;
    const d = Math.hypot(to.x - from.x, to.y - from.y);
    S.flight = { from, to, peak: res.header ? 0.4 : 0.4 + d / 45, t0: now, dur: res.outcome === 'blocked' ? 220 : 260 + d * 7 / Math.max(0.6, power), then: () => {
      if (res.outcome === 'goal') S.ripple = 1;
      finish({ kind: res.outcome, shooter: h.id, assister: S.assister, xg: res.xg, header: res.header, passes: sc.passes }, OUT_TXT[res.outcome], res.outcome === 'goal' ? 'good' : 'bad', res.outcome === 'goal' ? 1800 : 1300);
    } };
  }

  const it = intentNow();
  const left = Math.max(0, LIMIT - S.t);
  const label = it?.kind === 'pass' ? `Pass → ${sc.actors[it.to].name}` : it?.kind === 'shot' ? 'Shoot' : it ? 'No one there' : '';
  const [ours, theirs] = S.kits ?? [];
  // screen positions of the ball carrier, team-mates and goal (used by automated tests; harmless otherwise)
  const pts = S.view ? { holder: toScreen(S.view, holder.x, holder.y, 1.2), goal: toScreen(S.view, 50, 0, 1), mates: sc.actors.map(a => toScreen(S.view!, a.x, a.y, 1.2)) } : undefined;
  return <div class="moment">
    <div class="moment-card">
      <div class="mhud">
        <span class="mtag">⚡ Attacking moment</span>
        <span class="mscore"><b>{m.T[0].t.short}</b> {m.score[0]} – {m.score[1]} <b>{m.T[1].t.short}</b> <span class="mmin">{P.minute}'</span></span>
      </div>
      <div class="mstage">
        <canvas ref={canvas} class="mpitch" data-pts={pts ? JSON.stringify(pts) : ''} data-result={S.banner} onPointerDown={down as any} onPointerMove={move as any} onPointerUp={up as any} onPointerCancel={() => { S.drag = undefined; }} />
        <div class="mtimer"><i style={{ width: (left / LIMIT * 100) + '%', background: left < 2.5 ? 'var(--bad)' : 'var(--acc)' }} /></div>
        {label && !S.done && <div class={'mintent ' + (it?.kind ?? '')}>{label}</div>}
        {S.banner && <div class={'mbanner ' + S.bannerCls}>{S.banner}</div>}
      </div>
      <div class="mfoot">
        <div class="flex between"><span class="small">{S.done ? '\u00a0' : S.t < GRACE ? 'Your runners are making their runs…' : 'Defenders are closing in!'}</span><span class="tag">{sc.passes}/{MAX_PASSES} passes</span></div>
        <div class="tiny muted">Swipe at a team-mate to pass, or at the goal to shoot. Flick harder for power, but too hard can fly over.
          {ours && theirs && <> Your team <i class="kitdot" style={{ background: ours.shirt }} /> · opponents <i class="kitdot" style={{ background: theirs.shirt }} /></>}</div>
        <div class="btns mt">
          <button class="btn sm" disabled={S.done} onClick={() => { S.touched = false; finish({ kind: 'auto' }, 'The players play it out…', '', 500); }}>Let them play it</button>
          {onSkip && <button class="btn sm ghost" disabled={S.done} onClick={() => { S.done = true; onSkip(); }}>Skip to full time ⏭</button>}
        </div>
      </div>
    </div>
  </div>;
}
