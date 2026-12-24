import { ROUTES, RACE, SCHOOL, placeById, tide } from '../src/play/routes';
import { climb } from '../test/sim';
import { S } from '../src/move/body';
const only = process.argv[2]; const list: [string, any, number?][] = [...ROUTES.map(r => [r.id, r.plan, placeById(r.place).water] as [string, any, number?]), ['race', RACE[0]], ['school', SCHOOL], ['tide', tide(5), -7]];
for (const [id, p, water] of list) if (!only || only === id) { const r = climb(p, { water, log: !!only, secs: id === 'tide' ? 240 : 150 }); if (only) console.log(r.trail.slice(-+(process.argv[3] ?? 60)).join('\n')); console.log(id.padEnd(7), r.c.topped ? 'TOP ' : 'FAIL', r.t.toFixed(1).padStart(6), 's  height', r.c.b.y.toFixed(1), '/', r.wall.top.toFixed(1), S[r.c.b.s], 'falls', r.c.falls, 'done', r.bot.done, JSON.stringify(Object.fromEntries(Object.entries(r.count).filter(e => !['step', 'reach', 'cut', 'rise'].includes(e[0]))))); }
