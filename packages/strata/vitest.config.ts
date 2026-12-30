import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

/**
 * The package's own suite: the kit's behaviour tests, the docs and
 * catalog checks, the rails' unit tests and the token value-identity test.
 * Environment `node` by default; DOM tests declare `// @vitest-environment jsdom`
 * (a per-file pragma, so each test file states its own environment).
 */
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.{test,spec}.{ts,tsx}', 'test/**/*.test.{ts,mjs}'],
    setupFiles: ['test/setup.ts'],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    poolOptions: { threads: { maxThreads: 4, minThreads: 1 } },
  },
});
