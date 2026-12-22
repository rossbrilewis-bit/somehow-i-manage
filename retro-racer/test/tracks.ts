import { TRACKS } from '../src/sim/trackdefs';
import { Track, STEP } from '../src/sim/track';
import fs from 'node:fs';
let svg = '', i = 0;
for (const d of TRACKS) {
  const t0 = performance.now(), t = new Track(d), ms = performance.now() - t0;
  let minGap = 1e9, kmax = 0, bad = 0;
  for (let a = 0; a < t.n; a++) { kmax = Math.max(kmax, Math.abs(t.k[a])); for (let b = a + 1; b < t.n; b++) { const sep = Math.min(b - a, t.n - b + a) * STEP; if (sep > 90) minGap = Math.min(minGap, Math.hypot(t.x[a] - t.x[b], t.z[a] - t.z[b])); } }
  const F1 = { vmax: 94, acc: 19, brake: 38, grip: 22, aero: 22 }, K = { vmax: 31, acc: 7, brake: 14, grip: 15, aero: 0 };
  const p = t.profile(d.kind === 'circuit' ? F1 : K);
  let vmin = 1e9; p.v.forEach(v => vmin = Math.min(vmin, v)); const flat = p.v.filter(v => v > (d.kind === 'circuit' ? 85 : 29)).length / t.n;
  if (minGap < 2 * d.wall + 3) bad = 1; if (1 / kmax < d.wall) bad += 2;
  console.log(d.id.padEnd(8), 'len', t.len, 'gap', minGap.toFixed(0), 'need', 2 * d.wall + 3, 'minR', (1 / kmax).toFixed(0), 'lap', p.lap.toFixed(1), 'vmin', (vmin * 3.6).toFixed(0), 'flat%', (flat * 100).toFixed(0), 'ms', ms.toFixed(0), bad ? '<<< BAD ' + bad : '');
  const xs = [...t.x], zs = [...t.z], mx = Math.min(...xs), mz = Math.min(...zs), sc = 220 / Math.max(Math.max(...xs) - mx, Math.max(...zs) - mz);
  const P = (off: (i: number) => number) => xs.map((x, q) => `${(20 + (x - t.tz[q] * off(q) - mx) * sc).toFixed(1)},${(20 + (zs[q] + t.tx[q] * off(q) - mz) * sc).toFixed(1)}`).join(' ');
  svg += `<g transform="translate(${(i % 5) * 260},${Math.floor(i / 5) * 270})"><polygon points="${P(() => 0)}" fill="none" stroke="#444" stroke-width="${Math.max(3, 2 * d.hw * sc)}"/><polygon points="${P(q => t.line[q])}" fill="none" stroke="red" stroke-width="1"/><circle cx="${20 + (xs[0] - mx) * sc}" cy="${20 + (zs[0] - mz) * sc}" r="4" fill="lime"/><text x="20" y="260">${d.name}</text></g>`; i++;
}
if (process.env.OUT) fs.writeFileSync(process.env.OUT, `<svg xmlns="http://www.w3.org/2000/svg" width="1300" height="1100"><rect width="1300" height="1100" fill="#fff"/>${svg}</svg>`);
