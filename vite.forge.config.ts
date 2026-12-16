import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'forge-rename-index-html',
      apply: 'build',
      closeBundle() {
        const outDir = path.resolve(__dirname, 'build/frontend');
        const forgeHtml = path.join(outDir, 'forge.html');
        const indexHtml = path.join(outDir, 'index.html');
        if (fs.existsSync(forgeHtml)) {
          fs.renameSync(forgeHtml, indexHtml);
        }
      },
    },
  ],
  publicDir: false,
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  build: {
    outDir: 'build/frontend',
    emptyOutDir: true,
    rollupOptions: {
      input: path.resolve(__dirname, 'forge.html'),
    },
  },
});
