import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The demo page (not published): `pnpm demo`, `pnpm demo:build`.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: { outDir: 'dist', emptyOutDir: true },
});
