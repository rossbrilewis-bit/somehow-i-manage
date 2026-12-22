import { TRACKS } from '../src/sim/trackdefs'; import { Track } from '../src/sim/track'; import { SPECS, stdMods, noInput } from '../src/sim/car';
import { DriftSim, driftBot } from '../src/sim/drift'; import { DerbySim, ARENAS } from '../src/sim/derby';
const e = (i: number, player = false) => ({ name: 'D' + i, livery: { a: '', b: '', c: '', num: i }, mods: stdMods(), skill: 0.5, aggr: 0.5, player });
for (const d of TRACKS.filter(t => t.kind === 'drift' || t.kind === 'kart')) for (const sp of d.kind === 'kart' ? ['dkart'] as const : ['dstreet', 'dmax'] as const) for (const q of [0.2, 0.9]) {
  const s = new DriftSim({ track: new Track(d), spec: SPECS[sp], player: e(0, true), rival: e(1), rivalScore: 5000, seed: 1 });
  while (!s.over && s.time < 240) { s.step(driftBot(s, q), 0.01); s.ev.length = 0; if (s.player.stuckT > 3) s.reset(s.player); }
  console.log(d.id, sp, q, 't', s.time.toFixed(0), 'score', s.score, 'par', s.par.toFixed(0), 'clips', s.clipsHit + '/' + s.clips.length, 'drift%', (s.driftT / s.time * 100).toFixed(0), 'avg ang', (s.angleSum / s.driftT * 57).toFixed(0), 'walls', s.walls, s.time < 240 ? '' : (process.exitCode = 1, 'FAIL'));
}
for (const a of ARENAS) for (const diff of [0.1, 0.9]) { const s = new DerbySim({ arena: a, spec: SPECS.bbanger, grid: Array.from({ length: 12 }, (_, i) => e(i)), seed: 3, difficulty: diff }); s.player.isPlayer = false; (s as any).player = { out: false, spec: SPECS.bbanger, mods: stdMods(), zones: [1, 1, 1, 1], hp: 1 }; let h = 0; while (!s.over && s.time < 200) { s.idleT = 0; s.step(noInput(), 0.01); h += s.ev.filter(x => x.t === 'hit').length; s.ev.length = 0; } console.log(a.id, diff, 'time', s.time.toFixed(0), 'alive', s.alive, 'hits', h, 'wrecks', s.cars.map(c => c.wrecks).join()); }
