// Walks through the menus and into a match, taking pictures: OUT=dir/ node dev/look.cjs
const { open, run, freeze } = require('./lib.cjs');
(async () => {
  const { b, p, shot } = await open(); await freeze(p); await p.waitForTimeout(1500); await run(p, 0.5); await shot('1home');
  await p.click('text=Quick match'); await p.waitForTimeout(400); await run(p, 1); await shot('2pick'); await p.click('.btn.go'); await p.waitForTimeout(300); await run(p, 0.6); await shot('3setup');
  await p.click('.btn.go'); await p.waitForFunction(() => window.__game.mode === 'match' && !window.__game.loading, null, { timeout: 40000 }); await run(p, 1); await shot('4intro'); await run(p, 2); await shot('5intro'); await run(p, 1.5); await shot('6line'); await run(p, 3.5); await shot('7go');
  await p.evaluate(() => { const g = window.__game, B = g.bout, T = g.brains; g.auto = m => T.cmd(m); }); for (let i = 0; i < 7; i++) { await run(p, 2.5); await shot('8play' + i); } console.log(await p.evaluate(() => JSON.stringify({ phase: __game.bout.phase, me: __game.me.where, errs: __errs, fps: __game.fps | 0 }))); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
