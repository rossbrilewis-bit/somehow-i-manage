importScripts('core.js', 'synth.js');
onmessage = e => {
  const { id, song, mono, sr, hint } = e.data;
  try {
    let L, R, rate = sr, m = mono;
    if (song) { ({ L, R, sr: rate } = Synth.render(song)); m = new Float32Array(L.length); for (let i = 0; i < m.length; i++) m[i] = (L[i] + R[i]) / 2; }
    const A = Core.analyse(m, rate, hint);
    postMessage({ id, L, R, sr: rate, A }, L ? [L.buffer, R.buffer] : []);
  } catch (err) { postMessage({ id, error: String(err && err.message || err) }); }
};
