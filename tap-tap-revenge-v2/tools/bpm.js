// Measures the tempo of every track in music/ with the game's own analyser and stores it in js/songs.js.
const { execFile } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os'), { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const root = path.join(__dirname, '..');
if (!isMainThread) {
  const Core = require('../js/core.js');
  (async () => { for (const s of workerData) { const buf = await new Promise((ok, no) => execFile('ffmpeg', ['-v', 'error', '-i', path.join(root, s.src), '-f', 'f32le', '-ac', '1', '-ar', '44100', '-'], { encoding: 'buffer', maxBuffer: 1 << 28 }, (e, o) => e ? no(e) : ok(o)));
    const A = Core.analyse(new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + (buf.length & ~3))), 44100); parentPort.postMessage({ id: s.id, bpm: A.bpm, steady: A.steady, n: Object.keys(Core.DIFFS).map(d => Core.autoChart(A, d, Core.hash(s.id)).notes.length) }); } })();
} else {
  const file = path.join(root, 'js/songs.js'); global.window = {}; require(file); const list = window.SONGS, n = Math.min(4, os.cpus().length); let left = n;
  for (let k = 0; k < n; k++) new Worker(__filename, { workerData: list.filter((_, i) => i % n === k) }).on('message', m => { const s = list.find(x => x.id === m.id); s.bpm = m.bpm; console.log(s.title.slice(0, 34).padEnd(35), String(m.bpm).padEnd(8), m.steady ? '' : 'drifts', m.n.join(' ')); }).on('error', e => { console.error(e); process.exitCode = 1; }).on('exit', () => { if (--left || process.exitCode) return; fs.writeFileSync(file, fs.readFileSync(file, 'utf8').split('window.SONGS')[0] + 'window.SONGS = [\n' + list.map(s => JSON.stringify(s)).join(',\n') + '\n];\n'); });
}
