const test = require('node:test'), assert = require('node:assert');
const Core = require('../js/core.js'); globalThis.Core = Core; const Synth = require('../js/synth.js');
const mono = r => r.L.map((v, i) => (v + r.R[i]) / 2);

test('there are 100 distinct built-in tracks', () => {
  assert.equal(Synth.songs.length, 100); assert.equal(new Set(Synth.songs.map(s => s.title)).size, 100);
});
test('charts get denser with difficulty, stay in range and never overlap a hold', () => {
  for (const s of [Synth.songs[0], Synth.songs[60], Synth.songs[90]]) {
    const A = Core.analyse(mono(Synth.render(s)), 44100, s); let last = 0;
    for (const d in Core.DIFFS) {
      const c = Core.autoChart(A, d, s.seed), n = c.notes; console.log(s.style, d, n.length, 'holds', n.filter(x => x.d).length);
      assert.ok(n.length > last, d); last = n.length; assert.ok(n.some(x => x.d));
      const end = {}; for (const x of n) { assert.ok(x.l >= 0 && x.l < c.lanes); assert.ok(!(end[x.l] >= x.t), 'overlap'); end[x.l] = x.t + x.d; }
    }
  }
});
test('scoring: accuracy, multipliers, holds, misses', () => {
  const notes = [...Array(120)].map((_, i) => ({ t: 1 + i, l: 0, d: 0 }));
  const r = new Core.Run({ notes }, true), at = {};
  notes.forEach((n, i) => { r.update(n.t); r.press(0, n.t); at[i + 1] = r.mult; });
  assert.deepEqual([at[9], at[10], at[25], at[50], at[100]], [1, 2, 4, 8, 16]); assert.equal(r.accuracy, 1); assert.equal(r.grade, 'S+');
  const p = new Core.Run({ notes }, true); p.press(0, 1.1); assert.ok(p.score < 100 && p.score > 40);
  p.press(0, 1.5); assert.equal(p.streak, 0); p.update(2.5); assert.equal(p.count.miss, 1);
  const h = new Core.Run({ notes: [{ t: 1, l: 1, d: 2 }] }); h.press(1, 1); h.update(2); h.update(3.1); assert.equal(Math.round(h.score), 300); assert.equal(h.accuracy, 1);
  const q = new Core.Run({ notes: [{ t: 1, l: 1, d: 2 }] }); q.press(1, 1); q.release(1, 2); assert.equal(q.accuracy, 0.75); assert.equal(Math.round(q.score), 200);
});
test('perfect play is possible on every automatic chart', () => {
  const s = Synth.songs[3], A = Core.analyse(mono(Synth.render(s)), 44100, s);
  for (const d in Core.DIFFS) {
    const c = Core.autoChart(A, d, 1), r = new Core.Run(c, true), ev = [];
    for (const n of c.notes) { ev.push([n.t, 1, n.l]); ev.push([n.t + (n.d || 0.03), 0, n.l]); }
    ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]); for (const [t, k, l] of ev) { r.update(t); k ? r.press(l, t) : r.release(l, t); } r.update(999);
    assert.equal(r.accuracy, 1, d); assert.equal(r.best, c.notes.length);
  }
});
test('chart codes survive a round trip and bad ones are refused', () => {
  const c = { song: 'x', title: 'T', name: 'N', lanes: 4, notes: [{ t: 1.234, l: 3, d: 0.5 }] };
  assert.deepEqual(Core.decode(Core.encode(c)), c);
  assert.throws(() => Core.decode('hello')); assert.throws(() => Core.decode('TTR2:{"lanes":4'));
  assert.equal(Core.decode('TTR2:{"lanes":3,"notes":[[1,9,0],["a",1,0],[5,2,0]]}').notes.length, 1);
});
