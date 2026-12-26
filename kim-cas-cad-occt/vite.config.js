import { defineConfig } from 'vite';

export default defineConfig({
  // GitHub Pages serves this app below /home/kim-cas-cad/
  base: '/home/kim-cas-cad/',
  assetsInclude: ['**/*.wasm'],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    assetsInlineLimit: 0,
    rollupOptions: { output: { manualChunks: { three: ['three'] } } }
  }
});
