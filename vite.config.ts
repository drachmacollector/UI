import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      input: {
        index: resolve(__dirname, 'index.html'),
        brain: resolve(__dirname, 'brain-swarm/index.html'),
        discovery: resolve(__dirname, 'discovery-torus/index.html'),
        mirofish: resolve(__dirname, 'mirofish-trader/index.html'),
        kronos: resolve(__dirname, 'kronos-forecast/index.html'),
      },
    },
  },
  server: { host: true, port: 5173 },
});
