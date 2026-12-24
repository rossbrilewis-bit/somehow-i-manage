// Is every random endless wall climbable? vite-node dev/tides.ts from to [pause] : robots up many walls, and where each got to
import { tide } from '../src/play/routes';
import { climb } from '../test/sim';
import { S } from '../src/move/body';
const [, , a, z, p] = process.argv; const out: string[] = []; let low = 0;
for (let i = +a; i < +z; i++) { const seed = Math.imul(i + 1, 0x9e3779b1) >>> 0, r = climb(tide(seed), { water: -7, secs: 110, nerve: { pause: +(p ?? 0), doubt: 0 } }); const h = r.c.b.y, bad = r.c.high < 60 || r.c.falls > 2; if (bad) { low++; out.push(`${i}:${seed} high ${r.c.high.toFixed(0)} at ${h.toFixed(1)} ${S[r.c.b.s]} falls ${r.c.falls} done ${r.bot.done} slips ${r.count.slip ?? 0}`); } else out.push(`${i} ${r.c.high.toFixed(0)}m f${r.c.falls}`); }
console.log(out.join('\n'), '\nbad', low);
