// How long climbers of different calm take, to set the medals: vite-node dev/medals.ts
import { ROUTES, placeById } from '../src/play/routes';
import { climb } from '../test/sim';
for (const r of ROUTES) console.log(r.id, r.medals.join('/').padEnd(14), [[0, 0], [0.12, 0.05], [0.3, 0.2], [0.55, 0.35], [0.9, 0.5]].map(([pause, doubt]) => { const k = climb(r.plan, { water: placeById(r.place).water, secs: 200, nerve: { pause, doubt } }); return (k.c.topped ? '' : 'x') + k.t.toFixed(1) + (k.c.falls ? 'f' + k.c.falls : ''); }).join('  '));
