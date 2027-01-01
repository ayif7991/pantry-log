import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

export default defineConfig({
  root: path('..'),
  // This folder has no .env files, so the ones in the project root are not read.
  envDir: path('.'),
  cacheDir: path(`../node_modules/.vite-e2e-${process.env['E2E_NAME']}`),
  resolve: {
    alias: {
      'firebase/app': path('fakes/firebaseApp.ts'),
      'firebase/firestore': path('fakes/firestore.ts'),
      'tesseract.js': path('fakes/tesseract.ts'),
    },
  },
});
