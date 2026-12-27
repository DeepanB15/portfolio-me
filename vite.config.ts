import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        home: resolve(__dirname, 'index.html'),
        work: resolve(__dirname, 'work/index.html'),
        about: resolve(__dirname, 'about/index.html'),
        kitehut: resolve(__dirname, 'work/kitehut/index.html'),
        tratepra: resolve(__dirname, 'work/tratepra/index.html'),
        leadpilotai: resolve(__dirname, 'work/leadpilotai/index.html'),
        engineVision: resolve(__dirname, 'work/engine-vision/index.html'),
      },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/gsap')) return 'gsap';
          if (id.includes('node_modules/lenis') || id.includes('node_modules/@barba')) return 'vendor';
        },
      },
    },
  },
});
