import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
export default defineConfig({ plugins: [preact()], base: './', build: { target: 'es2021', outDir: 'dist', chunkSizeWarningLimit: 4000, assetsInlineLimit: 0 }, optimizeDeps: { include: ['preact', 'preact/hooks', 'preact/jsx-runtime', 'preact/jsx-dev-runtime', 'three', 'three-mesh-bvh', 'three/examples/jsm/loaders/GLTFLoader.js', 'three/examples/jsm/utils/SkeletonUtils.js'] }, resolve: { dedupe: ['preact'] }, server: { host: '127.0.0.1' } });
