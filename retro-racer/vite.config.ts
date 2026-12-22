import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The whole game (code, fonts, art) builds to one offline HTML file; the Android app is a thin shell around it.
export default defineConfig({
  plugins: [preact(), viteSingleFile()],
  base: './',
  build: { target: 'es2020', outDir: 'dist', assetsInlineLimit: 100000000, chunkSizeWarningLimit: 100000 },
});
