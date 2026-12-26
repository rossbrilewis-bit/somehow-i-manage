import { createHash } from 'node:crypto';
import fs from 'node:fs';
import preact from '@preact/preset-vite';
import { defineConfig, type Plugin } from 'vite';
/** writes sw.js with a fresh version whenever the code or the big files change */
const offline = (): Plugin => ({ name: 'offline', apply: 'build', closeBundle() { const sum = (d: string) => { const h = createHash('sha1'); for (const f of fs.readdirSync(d).sort()) h.update(f).update(fs.readFileSync(`${d}/${f}`)); return h.digest('hex').slice(0, 10); }; if (!fs.existsSync('dist/assets')) return; const app = createHash('sha1').update(fs.readdirSync('dist/assets').sort().join()).update(fs.readFileSync('dist/index.html')).digest('hex').slice(0, 10); fs.writeFileSync('dist/sw.js', fs.readFileSync('tools/sw.js', 'utf8').replace('__APP__', app).replace('__FILES__', sum('public/a'))); } });
export default defineConfig({ plugins: [preact(), offline()], base: './', build: { target: 'es2021', outDir: 'dist', chunkSizeWarningLimit: 5000, assetsInlineLimit: 0, rollupOptions: { output: { manualChunks: { three: ['three'], rapier: ['@dimforge/rapier3d-compat'] } } } }, server: { host: '127.0.0.1' } });
