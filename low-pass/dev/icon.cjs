// node dev/icon.cjs OUT.png '"plane","paint",[yaw,pitch,roll],[camera],fov'
const { page } = require('./lib.cjs'), fs = require('fs'); (async () => { const { b, p } = await page('icon.html', 1024, 1024), d = await p.evaluate(a => window.icon(...a), JSON.parse(`[${process.argv[3]}]`)); fs.writeFileSync(process.argv[2], Buffer.from(d.split(',')[1], 'base64')); await b.close(); })();
