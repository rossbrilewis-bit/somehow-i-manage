// Opens the game in a phone-sized page. Helpers for looking at it and driving it. Start `npx vite --port 5399` first.
const { chromium } = require('playwright'), fs = require('fs'), ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'];
exports.OUT = process.env.OUT || require('os').tmpdir() + '/lu-shots/'; fs.mkdirSync(exports.OUT, { recursive: true }); const URL = process.env.URL || 'http://127.0.0.1:5399/';
/** the owner's phone: a POCO F7, 2772 x 1280 at 3 pixels to the point, 120 pictures a second. HZ=60 tries an ordinary one. */
const HZ = +(process.env.HZ || 120); exports.PHONE = { w: 924, h: 427 };
exports.launch = () => chromium.launch({ args: ARGS });
const watch = p => { p.errs = []; p.on('pageerror', e => { p.errs.push(e.message); console.log('ERR', e.stack?.split('\n').slice(0, 4).join(' | ')); }); p.on('console', m => ['error', 'warning'].includes(m.type()) && !/GPU stall|GroupMarker/.test(m.text()) && console.log(m.type(), m.text().slice(0, 600))); };
exports.open = async (o = {}) => {
  const b = o.browser ?? await exports.launch(), c = await b.newContext({ viewport: { width: o.w ?? 924, height: o.h ?? 427 }, hasTouch: true, isMobile: true, deviceScaleFactor: o.dpr ?? 1 }), p = await c.newPage(); watch(p);
  await p.addInitScript(s => { if (!localStorage.getItem('last-ups-1')) localStorage.setItem('last-ups-1', s); }, JSON.stringify(o.save ?? { v: 1, learned: true })); if (o.init) await o.init(p); p.setDefaultTimeout(40000); await p.goto(o.url ?? URL); await p.waitForSelector('.home');
  return { b, p, shot: n => p.screenshot({ path: exports.OUT + n + '.png' }) };
};
/** a page from dev/, with window.ready set when it is */
exports.page = async (name, w = 1280, h = 640) => { const b = await exports.launch(), p = await b.newPage({ viewport: { width: w, height: h } }); watch(p); await p.goto(`${URL}dev/${name}.html`); await p.waitForFunction('window.ready', null, { timeout: 20000 }); return { b, p, save: (f, u) => fs.writeFileSync(exports.OUT + f + '.png', Buffer.from(u.split(',')[1], 'base64')) }; };
/** run the game by hand: n seconds, a screen refresh at a time, drawing only the last frame */
exports.run = (p, secs) => p.evaluate(([secs, HZ]) => { const g = window.__game, d = g.view.draw; g.view.draw = () => {}; for (let i = 0; i < secs * HZ; i++) g.step(1 / HZ); g.view.draw = d; g.step(1 / HZ); }, [secs, HZ]);
/** stop the clock so only run() moves it */
exports.freeze = p => p.evaluate(() => { window.__game.frozen = true; });
