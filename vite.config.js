// vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig(() => {
  const workerBuild = process.env.ISLE_CLOUDFLARE_BUILD === '1';

  return {
    plugins: [react()],
    optimizeDeps: { entries: ['index.html'] },
    test: {
      exclude: ['tests/e2e/**', 'preserved/**', '**/node_modules/**', '**/.git/**'],
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
        ...(workerBuild ? { '@huggingface/transformers': path.resolve(__dirname, './src/transformersWorkerStub.js') } : {}),
      },
      dedupe: ['react', 'react-dom', '@supabase/supabase-js'],
    },
    server: {
      port: 5174,
      proxy: {
      // Proxy /auth/* requests to Express backend
      '/auth': {
        target: 'http://localhost:3000', // Your Express server port
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path, // Keep /auth prefix
      },
      // Optional: Proxy API calls
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
      },
      // The chat endpoint is intentionally outside /api. Keep voice and chat
      // on the identical backend path while developing locally.
      '/ask': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
      },
      },
    },
  };
});
