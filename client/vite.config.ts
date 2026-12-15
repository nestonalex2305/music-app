import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { cpSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const documents = fileURLToPath(new URL('../documents/', import.meta.url));
const dist = fileURLToPath(new URL('./dist/status/', import.meta.url));

/** Publishes the status page in documents/ at /status/, so there is only one copy to edit. */
const statusPage = (): Plugin => ({
  name: 'softwave-status-page',
  apply: 'build',
  closeBundle() {
    cpSync(`${documents}softwave-status.html`, `${dist}index.html`);
    cpSync(`${documents}softwave-status.js`, `${dist}softwave-status.js`);
    cpSync(`${documents}screenshots`, `${dist}screenshots`, { recursive: true });
  },
});

export default defineConfig({
  // GitHub Pages serves under /music-app/; a deployment on its own domain sets BASE_PATH=/.
  base: process.env.BASE_PATH ?? '/music-app/',
  plugins: [react(), statusPage()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:4000' },
  },
});
