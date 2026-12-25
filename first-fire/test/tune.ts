// Balances the ages one after another for a casual player: each new building should end its age earning a fair share, and each age's boost should bring the next age on the wanted day.
// Paste the answers into BASE and BOOST in econ.ts.
import * as E from '../src/play/econ'; import { fresh } from '../src/play/state'; import { live } from './life'; import { LINES } from '../src/play/ages';
const WANT = [0.2, 0.7, 1.5, 2.6, 4.2, 6.2, 8.4, 10.6, 13], SHARE = 0.42, r2 = (x: number) => +x.toPrecision(2);
const go = (n: number) => { const s = fresh(0), m = live(s, { on: 10, off: 4.5, tps: 3, fights: 1 }, WANT[n] * 1.5 + 0.6, () => {}, n); return { s, day: m.find(x => x.age === n + 1)?.day ?? 99 }; };
for (let a = 1; a < 9; a++) {
  const mine = LINES.map((l, i) => (l.from === a ? i : -1)).filter(i => i >= 0); mine.forEach((i, k) => { E.BASE[i].cost = r2(E.HALL[a - 1] * (k ? 0.6 : 0.12)); E.BASE[i].earn = E.BASE[i].cost * 1e-6; });
  const N = 2; for (let round = 0; round < N; round++) {
    let lo = Math.log(1.5), hi = Math.log(40); for (let k = 0; k < 6; k++) { const m = (lo + hi) / 2; for (let j = a; j < 9; j++) E.BOOST[j] = E.BOOST[a - 1] * Math.exp(m); if (go(a).day > WANT[a]) lo = m; else hi = m; } for (let j = a; j < 9; j++) E.BOOST[j] = r2(E.BOOST[a - 1] * Math.exp((lo + hi) / 2));
    if (mine.length && round < N - 1) for (let k = 0; k < 4; k++) { const { s } = go(a), all = E.perSec(s); for (const i of mine) { const now = E.lineEarn(s, i) / all, want = SHARE / mine.length; if (now > 0) E.BASE[i].earn *= Math.min(300, Math.max(0.003, (want / (1 - want)) / (now / (1 - now)))) ** 0.8; } }
  }
  for (const i of mine) E.BASE[i].earn = r2(E.BASE[i].earn); const { s, day } = go(a); console.log(a, 'day', day.toFixed(2), 'boost', E.BOOST[a], 'x' + (E.BOOST[a] / E.BOOST[a - 1]).toFixed(1), mine.map(i => `{ cost: ${E.BASE[i].cost.toExponential()}, earn: ${E.BASE[i].earn.toExponential()} }`).join(', '), 'shares', LINES.map((_, i) => (100 * E.lineEarn(s, i) / E.perSec(s)).toFixed(0)).join(' '), 'need levels', s.lv.join(' '));
}
