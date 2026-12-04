import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // GitHub Pages serves under /music-app/; a deployment on its own domain sets BASE_PATH=/.
  base: process.env.BASE_PATH ?? '/music-app/',
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:4000' },
  },
});
