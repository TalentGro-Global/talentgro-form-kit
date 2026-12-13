import { defineConfig } from 'vitest/config';

// The grid's tests (`pnpm --filter @talentgro/data-grid test`; CI:
// .github/workflows/ci.yml). Screen code, so every test runs in jsdom with
// `describe`/`it`/`vi` as globals and the jest-dom matchers.
export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    include: ['test/**/*.test.{ts,tsx}'],
    exclude: ['**/node_modules/**', 'dist/**', 'demo/**'],
  },
});
