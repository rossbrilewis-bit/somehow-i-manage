// Tempo checks, split in four so they run side by side.
module.exports = PART => {
const test = require('node:test'), assert = require('node:assert');
const Core = require('../js/core.js'); globalThis.Core = Core; const Synth = require('../js/synth.js');
const mono = r => r.L.map((v, i) => (v + r.R[i]) / 2);

test('tempo and beat position are found without a hint', () => {
  const seen = {}, bad = []; let n = 0;
  for (const s of Synth.songs) {
    seen[s.style] = (seen[s.style] || 0) + 1; if (seen[s.style] > 2 || n++ % 4 !== PART) continue;
    const A = Core.analyse(mono(Synth.render(s)), 44100), P = 60 / s.bpm;
    const oct = [0.5, 1, 2].some(k => Math.abs(A.bpm / s.bpm - k) < 0.002);
    const half = P / 2, e = A.beats.slice(8, 40).map(t => { let d = t % half; return d > half / 2 ? d - half : d; }).sort((a, b) => a - b)[16];
    console.log(s.style.padEnd(7), s.bpm, A.bpm, (e * 1000).toFixed(1) + 'ms');
    if (!oct || Math.abs(e) > 0.02) bad.push(s.title);
  }
  assert.ok(!bad.length, 'wrong: ' + bad.join(', '));
});
if (PART === 3) test('a drifting live tempo is followed', () => {
  const s = Synth.songs[70], x = mono(Synth.render(s)), warp = u => u + 0.4 * Math.sin(u / 11), y = new Float32Array(x.length - 44100 * 3);
  for (let i = 0; i < y.length; i++) y[i] = x[Math.max(0, Math.round(warp(i / 44100) * 44100))];
  const A = Core.analyse(y, 44100), P = 30 / s.bpm, e = A.beats.map(b => { const d = ((warp(b) % P) + P) % P; return Math.min(d, P - d); }).sort((a, b) => a - b);
  console.log('drift', s.bpm, A.bpm, A.steady, e[e.length >> 1], e[Math.floor(e.length * 0.85)]);
  assert.equal(A.steady, false); assert.ok(e[Math.floor(e.length * 0.85)] < 0.04);
});
};
