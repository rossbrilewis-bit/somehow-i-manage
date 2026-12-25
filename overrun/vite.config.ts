import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
export default defineConfig({ plugins: [preact()], base: './', build: { target: 'es2021', outDir: 'dist', chunkSizeWarningLimit: 5000, assetsInlineLimit: 0, rollupOptions: { output: { manualChunks: { three: ['three'], rapier: ['@dimforge/rapier3d-compat'] } } } }, server: { host: '127.0.0.1' } });
