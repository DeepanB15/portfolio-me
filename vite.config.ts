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
        kura: resolve(__dirname, 'work/kura/index.html'),
        withings: resolve(__dirname, 'work/withings/index.html'),
        cgl: resolve(__dirname, 'work/cgl/index.html'),
        neomind: resolve(__dirname, 'work/neomind/index.html'),
      },
    },
  },
});
