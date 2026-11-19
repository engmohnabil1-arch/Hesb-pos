import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

/**
 * The standalone build.
 *
 * One HTML file, one JavaScript chunk, no server. The result is the file
 * that is handed to a customer on a USB stick and the file the owner can
 * double click to try the system.
 *
 * `inlineDynamicImports` puts every chunk into one file, because a module
 * script that imports another file cannot load from `file://`.
 */
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './',
  build: {
    outDir: 'dist-standalone',
    emptyOutDir: true,
    cssCodeSplit: false,
    assetsInlineLimit: 100 * 1024 * 1024,
    target: 'es2020',
    rollupOptions: {
      input: path.resolve(__dirname, 'standalone-pos.html'),
      output: {
        inlineDynamicImports: true,
        entryFileNames: 'app.js',
        assetFileNames: 'app.[ext]',
      },
    },
  },
});
