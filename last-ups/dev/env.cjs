// Works out the blurred reflections of each sky once, so that phones need not at every start: node dev/env.cjs  (tools/sky/*.hdr -> public/a/sky/*.env, four sizes of cube one after another, as plain HDR. Run again after updating three.js.)
const L = require('./lib.cjs'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
(async () => { const { b, p } = await L.page('still', 400, 300); for (const f of fs.readdirSync(root + '/tools/sky').filter(f => f.endsWith('.hdr'))) {
  const r = await p.evaluate(u => window.bake(u), fs.readFileSync(`${root}/tools/sky/${f}`).toString('base64')), d = Buffer.from(r.d, 'base64'), px = new Float32Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.length)), o = Buffer.alloc(r.w * r.h * 4); let top = 0;
  for (let i = 0; i < r.w * r.h; i++) { const c = [0, 1, 2].map(k => Math.max(0, px[i * 4 + k])), m = Math.max(...c); top = Math.max(top, m); if (m < 1e-9) continue; const e = Math.floor(Math.log2(m)) + 1, s = 256 / 2 ** e; for (let k = 0; k < 3; k++) o[i * 4 + k] = Math.min(255, Math.round(c[k] * s)); o[i * 4 + 3] = e + 128; }
  fs.writeFileSync(`${root}/public/a/sky/${f.replace('.hdr', '.env')}`, Buffer.concat([Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${r.h} +X ${r.w}\n`), o])); console.log(f, r.w, r.h, 'brightest', top.toFixed(1)); }
  await b.close(); })();
