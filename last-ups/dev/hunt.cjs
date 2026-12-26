// Acts out many plays without drawing and looks for a body, the ball or the camera going to nowhere: node dev/hunt.cjs [seconds] [park] [seed]
const L = require('./lib.cjs'), secs = +(process.argv[2] ?? 40), park = process.argv[3] ?? 'county', seed = +(process.argv[4] ?? 1);
(async () => {
  const { p, b } = await L.open({ save: { v: 1, learned: true, set: { fx: 0, music: 0 } } }), r = await p.evaluate(async ([secs, park, seed]) => {
    const g = window.__game, S = await import('/src/play/setup.ts'), sv = (await import('/src/save.ts')).save, bad = new Map(); g.frozen = true; const cfg = S.quickGame(sv.career, { park, innings: 3, level: 1, pace: 'normal', bat: 'maple' }); cfg.phone = 99; cfg.m.seed = seed; for (const t of cfg.m.teams) t.phones = undefined; await g.start(cfg); g.frozen = true; g.view.draw = () => {}; const t0 = performance.now(); const was_ = new Map(), hops = new Map(); let n = 0, plays = 0, was = null, far = 0; const hows = {}; const M = g.m; for (const t of M.c.teams) t.phones = undefined;
    while (performance.now() - t0 < secs * 1000 && !g.over) {
      g.step(1 / 60); n++; const Q = g.stage, m = g.m, Y = m.res?.play; if (Y && Y !== was && m.phase === 'play') { was = Y; plays++; hows[Y.how] = (hows[Y.how] ?? 0) + 1; } const say = (w, x) => { if (!bad.has(w)) bad.set(w, { ...x, how: Y?.how, man: Y?.man, dive: Y?.dive, yt: Y?.t, y: Y?.y, phase: m.phase, t: Q.since }); };
      if (!isFinite(g.eye.x + g.at.y)) say('camera', {}); if (!isFinite(Q.ball.x + Q.ball.y + Q.ball.z)) say('ball', {});
      for (const T of Q.men) for (const o of T) if (o?.on) { if (!isFinite(o.b.x + o.b.z + o.b.yaw)) say('body', { i: o.i, job: o.job, sc: JSON.stringify({ ...o.sc, other: 0 }) }); if (o.a.rig.p.some(v => !isFinite(v))) say('rig', { i: o.i, job: o.job, sc: JSON.stringify({ ...o.sc, other: 0 }) }); far = Math.max(far, Math.hypot(o.b.x, o.b.z)); const k = o.team + '-' + o.i, w = was_.get(k); if (w && m.phase === 'play' && w[2] === 'play') { const v = Math.hypot(o.b.x - w[0], o.b.z - w[1]) * 60; if (v > 11.5) { const h = `${o.job} ${Y.how}`, q = hops.get(h); if (!q || q.v < v) hops.set(h, { v: +v.toFixed(1), t: +Q.since.toFixed(2), i: o.i, man: Y.man, yt: +Y.t.toFixed(2), n: (q?.n ?? 0) + 1 }); } } was_.set(k, [o.b.x, o.b.z, m.phase]); }
      if (bad.size > 2) break;
    }
    return { pictures: n, plays, hows, far, over: g.over, score: M.s.score, hops: [...hops], bad: [...bad] };
  }, [secs, park, seed]); console.log(park, JSON.stringify(r)); await b.close(); if (r.bad.length || r.hops.length || p.errs.length) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
