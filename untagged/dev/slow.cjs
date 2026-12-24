// What does the picture quality do on a slow machine?
const L = require('./lib.cjs'); (async () => { const { b, p } = await L.open(); for (let i = 0; i < 6; i++) { await p.waitForTimeout(3000); console.log(await p.evaluate(() => [window.__game.fps.toFixed(0) + ' fps', 'quality ' + window.__game.quality.toFixed(2), document.querySelector('canvas').width].join(', '))); } await b.close(); })();
