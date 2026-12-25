// node dev/still.cjs PLACE "s,up,lat,yaw,pitch" ...   or: node dev/still.cjs jets
const { page } = require('./lib.cjs'), [, , at, ...v] = process.argv;
(async () => { if (at === 'jets') { const { b, p, shot } = await page('still.html?at=fjord', 1400, 640); for (const [i, a] of [[Math.PI + 0.5, 0.35], [0.6, -0.25]].entries()) { await p.evaluate(a => window.jets(...a), a); await shot('jets' + i); } await b.close(); return; }
  const { b, p, shot } = await page('still.html?at=' + at); for (const [i, s] of v.entries()) { const r = await p.evaluate(a => window.look(...a), s.split(',').map(Number)); await shot(`${at.split('&')[0]}_${i}`); if (!i) console.log(at, 'draws, triangles', r, 'ms to make', (await p.evaluate(() => window.ms)).map(Math.round)); } await b.close(); })();
