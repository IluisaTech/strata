/**
 * The site is the rails' first consumer: the taste rules at `strict` (every rule
 * an error) over the chrome, the foundations, the registry and the examples.
 */
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { tasteConfig } = require('@iluisa/strata/rails/eslint');

/**
 * The pages of the names folded in 0.2.0 keep documenting those names until they
 * are removed, so their examples and "Try it" configs must use them. Only T-16
 * (folded names) and T-17 (Skeleton beside a list is what the Skeleton page
 * shows) are off there; every other rule still holds.
 */
const FOLDED_PAGES = [
  'attention-list', 'check-list', 'clickable-card', 'empty-state', 'menu-button', 'modal',
  'not-available', 'panel', 'section-title', 'side-panel', 'skeleton', 'transfer-progress',
];

export default [
  { ignores: ['dist/**', 'public/**', '.shots/**', 'node_modules/**'] },
  tasteConfig({ files: ['src/**/*.{ts,tsx}'], level: 'strict' }),
  {
    files: FOLDED_PAGES.flatMap((s) => [`src/examples/${s}/**`, `src/configs/${s}.tsx`]),
    rules: { 'strata/no-folded': 'off', 'strata/state-prop': 'off' },
  },
];
