// Whole races with eight cars, no pictures: does everybody get round, and how close is it? npx vite-node dev/field.ts course level car
import { EASY } from '../src/sim/car';
import { course } from '../src/sim/courses';
import { Race, rivals } from '../src/sim/race';
import { spec } from '../src/sim/specs';
import { Track } from '../src/sim/track';
import { wake } from '../src/sim/world';
await wake(); const [, , co = 'cedar', lv = '2', car = 'falke', laps = '2', rev = '', wet = '0'] = process.argv, T = new Track(course(co), rev === '1'), R = new Race({ course: co, rev: rev === '1', laps: +laps, mode: 'race', sky: 'noon', hurt: 2, help: { ...EASY }, seed: 5, wet: +wet, entries: [...rivals(T, spec(car), +lv, 7, 5, +wet), { id: 'me', name: 'Me', car, paint: 0, level: +lv }] }, [], T);
let resets = 0, big = 0, wall = 0; const t0 = performance.now(); while (R.t < 420 && R.done.some(d => !d)) { R.step(); for (const c of R.cars) for (const h of c.hits) { if (h.v > 5) big++; if (h.what === 'wall') wall++; } for (const n of R.news) if (n.what === 'reset') { resets++; console.log('reset', n.i, 'at', R.cars[n.i].spot.s.toFixed(0), 't', R.t.toFixed(0)); } R.news.length = 0; }
console.log(co, lv, car, 'resets', resets, 'hard knocks', big, 'wall touches', wall, 'worked', ((performance.now() - t0) / R.t / 10).toFixed(1) + '% of real time'); for (const r of R.rows()) console.log('  ', r.name.padEnd(12), r.car.padEnd(9), r.time.toFixed(1), 'best', r.best.toFixed(1), 'form', (R.S.entries[r.i].form ?? 1).toFixed(3), 'harm', R.cars[r.i].harm.map(h => h.toFixed(1)).join(' '));
