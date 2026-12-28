import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The bridge CSP allows fonts from the same origin only.
  build: { assetsInlineLimit: file => /\.woff2?$/.test(file) ? false : undefined },
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:47343',
    },
  },
});
