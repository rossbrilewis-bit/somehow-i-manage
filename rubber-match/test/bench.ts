// How do sets between computer teams go? npx vite-node test/bench.ts [matches]
import { Bout, type Entry } from '../src/play/bout'; import { Brains } from '../src/play/bot'; import { even } from '../src/play/skills';
export const team = (n: number, wits: number, tag = 'a'): Entry[] => Array.from({ length: 8 }, (_, i) => ({ name: tag + i, num: i, skills: even(n), look: 'leo', wits }));
if (process.argv[1]?.includes("bench") || process.argv.some(a => a.includes("bench.ts"))) {}
const N = +(process.argv[2] ?? 6);
for (const [a, wa, b, wb] of [[3, 0.25, 3, 0.25], [6, 0.6, 6, 0.6], [9, 0.95, 9, 0.95], [6, 0.6, 3, 0.25], [6, 0.7, 6, 0.4]]) {
  const T: number[] = [], sum: Record<string, number> = {}; let w = 0, sets = 0, close = 0; const t0 = Date.now(); for (let i = 0; i < N; i++) { const B = new Bout([team(a, wa), team(b, wb, 'b')], { sets: 1, clock: 180, balls: 8 }, 7 + i * 977), Q = new Brains(B); let t = 0; B.tell = e => { const k = e.k === 'hit' && e.a ? 'caughtout' : e.k; sum[k] = (sum[k] ?? 0) + 1; }; while (B.phase !== 'set' && t++ < 60 * 400) B.step(m => Q.cmd(m)); sets++; w += +(B.won[0] > 0); T.push(B.log[0]?.time); close += Math.abs(B.log[0]?.left[0] - B.log[0]?.left[1]); }
  T.sort((x, y) => x - y); console.log(`${a}/${wa} v ${b}/${wb}: won ${w}/${sets}, secs ${T.map(x => Math.round(x)).join(' ')}, margin ${(close / sets).toFixed(1)}, per set: ${['throw', 'hit', 'caughtout', 'catch', 'block', 'near', 'fake', 'dash', 'duck', 'jump', 'in', 'late'].map(k => k + ' ' + ((sum[k] ?? 0) / sets).toFixed(1)).join(', ')}; ${Date.now() - t0} ms`);
}
