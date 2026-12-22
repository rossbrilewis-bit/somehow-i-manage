import { TRACKS } from '../src/sim/trackdefs'; import { Track } from '../src/sim/track';
import { SPECS, stdMods, noInput, type SpecId } from '../src/sim/car'; import { RaceSim } from '../src/sim/race';
const by: Record<string, SpecId[]> = { circuit: ['f1', 'f4'], kart: ['kart', 'ekart'], oval: ['bbanger'], drift: [] };
const only = process.argv.slice(2); for (const d of TRACKS) if (!only.length || only.includes(d.id)) for (const sp of by[d.kind]) for (const diff of [0.2, 0.8]) {
  const n = d.kind === 'circuit' ? 20 : 12, tr = new Track(d);
  const s = new RaceSim({ track: tr, spec: SPECS[sp], laps: 3, seed: 5, difficulty: diff, mode: 'race', damage: 1, banger: d.kind === 'oval',
    grid: Array.from({ length: n }, (_, i) => ({ name: 'D' + i, livery: { a: '', b: '', c: '', num: i }, mods: stdMods(), skill: 1 - i / n, aggr: 0.5 })) });
  let hits = 0, big = 0, resets = 0, offT = 0; const rs = s.reset.bind(s); s.reset = c => { resets++; rs(c); };
  const t0 = performance.now(); let st = 0;
  while (s.cars.some(c => !c.finished && !c.out) && s.time < 500) { s.step(noInput(), 1 / 100); st++; for (const e of s.ev) if (e.t === 'hit') { hits++; if (e.f > 8) big++; } s.ev.length = 0; for (const c of s.cars) if (Math.abs(c.loc.d) > tr.hw + 0.5) offT += 0.01; }
  const best = Math.min(...s.cars.map(c => c.best)), f = s.results();
  console.log(d.id, sp, diff, 'ideal', s.ideal.toFixed(1), 'best', best.toFixed(1), 'spread', (f.filter(x => !x.out).at(-1)?.time! - f[0].time).toFixed(1), 'hits', hits, 'big', big, 'resets', resets, 'off s/car', (offT / n).toFixed(1), 'out', s.cars.filter(c => c.out).length, 'us/step', ((performance.now() - t0) / st * 1000).toFixed(0), s.time >= 500 ? 'TIMEOUT' : '', s.time < 500 && resets < n * (d.kind === "oval" ? 3 : 1) ? 'ok' : (process.exitCode = 1, 'FAIL'));
}
