import { LEVELS } from '../src/sim/stuntlevels'; import { StuntSim, stuntBot } from '../src/sim/stunt';
const only = process.argv[2]; let bad = 0;
for (const lv of LEVELS) { if (only && lv.id !== only) continue;
  let res: string[] = [], ok = false;
  for (const mod of [1, 0.85, 0.7, 0.55]) { // the bot tries a few top speeds, as a player would
    const s = new StuntSim(lv, { a: '', b: '', c: '', num: 1 }), st = { i: 0, flip: lv.goal === 'tricks' && lv.id !== 't2' }; let log = '';
    while (!s.over && s.time < 90) { const i = stuntBot(s, st, mod); if (s.player.speed > s.player.spec.vmax * Math.min(1.3, mod === 1 ? 1.3 : mod + 0.05) && lv.loops.length === 0) { i.gas = 0; } if (mod < 1) i.boost = false; s.step(i, 0.01); for (const e of s.ev) if (only && (e.t === 'score' || e.t === 'msg')) log += `\n   ${s.time.toFixed(1)} z${s.player.z.toFixed(0)} v${s.player.speed.toFixed(0)} ${e.text} ${(e as any).pts ?? ''}`; s.ev.length = 0; }
    if (s.won) ok = true;
    res.push(`${mod}:${s.won ? '*'.repeat(s.stars) : s.lost || 'TIMEOUT'} ${s.time.toFixed(1)}s j${s.best.toFixed(0)} p${s.points}${s.landed !== null ? ' L' + s.landed.toFixed(1) : ''} x${s.player.x.toFixed(0)} z${s.player.z.toFixed(0)}${log}`);
  }
  if (!ok) bad++; if (!process.env.V && !only) res = res.map(r => r.split(' x')[0]); console.log(ok ? 'ok  ' : 'FAIL', lv.id.padEnd(4), lv.name, '|', res.join(' | '));
}
process.exitCode = bad ? 1 : 0;
