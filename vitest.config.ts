import { defineConfig } from 'vitest/config';

// The kit's tests (`pnpm test`; CI: .github/workflows/ci.yml). The kit is
// screen code, so every test runs in jsdom, with `describe`/`it`/`vi` as
// globals and the jest-dom matchers.
export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    exclude: ['**/node_modules/**', 'dist/**'],
  },
});
