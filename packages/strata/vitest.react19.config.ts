import { createRequire } from 'node:module';
import { join } from 'node:path';
import { defineConfig, mergeConfig } from 'vitest/config';
import base from './vitest.config';

/**
 * The package's suite on React 19 (`npm run test:react19`, or the whole
 * matrix with `npm run test:matrix`). React, react-dom and Testing Library
 * come from `test/react19` (installed on its own by `scripts/react-matrix.mjs`);
 * lucide-react is taken from its ES module build and inlined, so its own
 * `react` import goes through the same alias (its CommonJS `main` would
 * `require` the workspace's React 18), and there is one React in the run.
 */
const R19 = join(__dirname, 'test', 'react19', 'node_modules');
const LUCIDE = createRequire(__filename).resolve('lucide-react').replace(/dist[\\/]cjs[\\/]lucide-react\.js$/, 'dist/esm/lucide-react.js');

export default mergeConfig(base, defineConfig({
  resolve: {
    alias: [
      { find: /^lucide-react$/, replacement: LUCIDE },
      { find: /^(react|react-dom|@testing-library\/react)(\/.*)?$/, replacement: `${R19}/$1$2` },
    ],
  },
  test: {
    // The date family's React Aria packages and react-markdown import React too: inlined, so they take the alias (one React in the run).
    server: { deps: { inline: [/lucide-react/, /react-aria/, /react-stately/, /@internationalized\//, /react-markdown/] } },
  },
}));
