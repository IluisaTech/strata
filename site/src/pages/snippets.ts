/**
 * Setup and lint snippets the site shows verbatim. They live here, not in the
 * pages, so the tests run the exact text a reader copies: the lint config
 * through ESLint, the setup steps through a fresh Vite app.
 */
import { APP_FRAME } from '../../../packages/strata/scripts/setup-snippets.mjs';

/**
 * Step 1's create-vite pin, its command, the providers and the app frame are
 * the package's (`packages/strata/scripts/setup-snippets.mjs`), the same text
 * llms.txt, AGENTS.md and the skill print. `scripts/verify-get-started.mjs`
 * runs the steps against the pinned template.
 */
export { APP_FRAME, APP_MAIN, CREATE, CREATE_VITE, CREATE_WHY, CSS_REPLACE, MAIN_TSX } from '../../../packages/strata/scripts/setup-snippets.mjs';

/**
 * The KitProvider paragraph, the page patterns and "Your product's words": the
 * same text and code the agent docs print (`pages.test.tsx` holds the two alike).
 */
export {
  PAGE_PATTERN_CODE, PAGE_PATTERN_ITEMS, PRODUCT_NAMES_JSON, PRODUCT_WORDS_INTRO, PRODUCT_WORDS_ITEMS, PRODUCT_WORDS_LINT, PRODUCT_WORDS_MAIN, SETTINGS_PAGE, kitProvider,
  A11Y_HOSTS, A11Y_HOSTS_TEST, A11Y_TEST_INSTALL,
} from '../../../packages/strata/scripts/setup-snippets.mjs';

/** Get started, step 8: follow the system's light or dark setting (the preset's darkMode is 'class'). */
export const DARK_MODE = [
  '// src/main.tsx, before createRoot: dark when the system is dark',
  "const dark = window.matchMedia('(prefers-color-scheme: dark)');",
  "const applyTheme = () => document.documentElement.classList.toggle('dark', dark.matches);",
  'applyTheme();',
  "dark.addEventListener('change', applyTheme);",
].join('\n');

/** The rails in any project: ESLint 8.57 or 9 with a flat config. */
export const LINT_CONFIG = [
  '// eslint.config.js (ESLint 8.57 or 9, flat config, "type": "module")',
  "import { tasteConfig } from '@iluisa/strata/rails/eslint'",
  '',
  '// tasteConfig() is one flat-config block: the parser, the plugin and the rules.',
  'export default [tasteConfig()]',
].join('\n');

/** The type-check line, text for text with `TYPE_CHECK` in the package's `scripts/build-llms.mjs`. */
export const TYPE_CHECK = "Your project's type-check passes: `npm run build`. In a Vite app (project references) that is `tsc -b && vite build`, or run `npx tsc -b`; `npx tsc --noEmit` checks nothing there, because the root `tsconfig.json` only references the others. In a project with one `tsconfig.json` and its own `include`, `npx tsc --noEmit` is the check.";

export const LINT_INSTALL = 'npm install -D eslint@9 @typescript-eslint/parser@8\nnpx eslint src';

/**
 * The existing-config case, text for text with `MERGE_INTRO` / `MERGE_CONFIG`
 * in the package's `scripts/build-llms.mjs` (llms.txt, AGENTS.md, the skill).
 * Its two code lines are `GS_ESLINT_ADDED`.
 */
export const MERGE_INTRO = "If the project already has an `eslint.config.js` (a Vite react-ts app does), keep it whole and add two lines: the import, and `tasteConfig({ files: ['src/**/*.{ts,tsx}'] })` as the last entry of its `tseslint.config(…)` call or its exported array. Replacing the file drops the project's own rules, such as react-hooks.";
export const MERGE_CONFIG = [
  '// Your eslint.config.js: keep every line, add the two below',
  "import { tasteConfig } from '@iluisa/strata/rails/eslint'",
  '// …your existing imports',
  '',
  'export default tseslint.config(',
  '  // …your existing blocks, unchanged',
  "  tasteConfig({ files: ['src/**/*.{ts,tsx}'] }),",
  ')',
].join('\n');

/**
 * Step 7's instruction applied to an existing eslint.config.js: the import
 * after its last import, the block as the last entry of its default export.
 */
export function addRails(config: string, [importLine, blockLine]: readonly string[] = GS_ESLINT_ADDED): string {
  const lines = config.replace(/\n+$/, '').split('\n');
  const lastImport = lines.reduce((at, l, i) => (/^import\b/.test(l) ? i : at), -1);
  lines.splice(lastImport + 1, 0, importLine);
  const close = lines.reduce((at, l, i) => (/^[)\]];?$/.test(l.trim()) ? i : at), -1);
  if (close < 0) throw new Error('no closing ) or ] for the default export');
  lines.splice(close, 0, blockLine);
  return lines.join('\n') + '\n';
}

/** Get started, step 7: the template's own eslint.config.js with the rails as one more block. */
export const GS_ESLINT_CONFIG = [
  "import js from '@eslint/js'",
  "import globals from 'globals'",
  "import reactHooks from 'eslint-plugin-react-hooks'",
  "import reactRefresh from 'eslint-plugin-react-refresh'",
  "import tseslint from 'typescript-eslint'",
  "import { tasteConfig } from '@iluisa/strata/rails/eslint'",
  '',
  'export default tseslint.config(',
  "  { ignores: ['dist'] },",
  '  {',
  '    extends: [js.configs.recommended, ...tseslint.configs.recommended],',
  "    files: ['**/*.{ts,tsx}'],",
  '    languageOptions: {',
  '      ecmaVersion: 2020,',
  '      globals: globals.browser,',
  '    },',
  '    plugins: {',
  "      'react-hooks': reactHooks,",
  "      'react-refresh': reactRefresh,",
  '    },',
  '    rules: {',
  '      ...reactHooks.configs.recommended.rules,',
  "      'react-refresh/only-export-components': [",
  "        'warn',",
  '        { allowConstantExport: true },',
  '      ],',
  '    },',
  '  },',
  "  // The rails: one more block, after the template's.",
  "  tasteConfig({ files: ['src/**/*.{ts,tsx}'] }),",
  ')',
].join('\n');

/** The two lines step 7 adds to the template's file. */
export const GS_ESLINT_ADDED: readonly string[] = [
  "import { tasteConfig } from '@iluisa/strata/rails/eslint'",
  "  tasteConfig({ files: ['src/**/*.{ts,tsx}'] }),",
];

export const GS_LINT = 'npx eslint src';

/**
 * Where `npm install` gets Strata, text for text with `STRATA_PKG` /
 * `STRATA_SOURCE_NOTE` in the package's `scripts/build-llms.mjs`.
 */
export const STRATA_PKG: string = '@iluisa/strata';
export const STRATA_SOURCE_NOTE: string = '';

export const INSTALL = `npm install ${STRATA_PKG} lucide-react\nnpm install -D tailwindcss@3 postcss`;

export const TAILWIND_CONFIG = [
  "const strata = require('@iluisa/strata/tailwind');",
  '',
  'module.exports = {',
  '  presets: [strata],',
  "  // A preset's content is not merged into yours: spread it, or Tailwind never sees the kit's classes.",
  "  content: [...strata.content, './index.html', './src/**/*.{ts,tsx}'],",
  '};',
].join('\n');

/**
 * The setup without Tailwind (from 0.3.0): the kit's compiled stylesheet, imported once; no Tailwind, no PostCSS
 * config and no content scan. `verify:get-started --no-tailwind` scaffolds with these. The page still shows the
 * Tailwind setup until the package's docs move to this one.
 */
export const INSTALL_NO_TAILWIND = `npm install ${STRATA_PKG} lucide-react`;
export const APP_CSS_NO_TAILWIND = "@import '@iluisa/strata/styles.css';";

export const POSTCSS_CONFIG = [
  'module.exports = { plugins: { tailwindcss: {} } };',
].join('\n');

export const APP_CSS = [
  "@import '@iluisa/strata/css';",
  '',
  '@tailwind base;',
  '@tailwind components;',
  '@tailwind utilities;',
].join('\n');

/** Step 6: the same app frame llms.txt prints. */
export const APP_TSX = APP_FRAME;

export const STARTER_PROMPT = [
  'Build this UI with @iluisa/strata.',
  'Before writing code, read node_modules/@iluisa/strata/llms.txt, then TASTE.md,',
  'then the card in llms/components/ for every component you use.',
  'Use a kit component wherever one covers the job; never use a folded name.',
  'Give loading, empty and error to the component through its state prop.',
  'When done, run npx eslint src and fix every strata/ error, then the type-check:',
  'npm run build (npx tsc -b in a Vite app; npx tsc --noEmit checks nothing there).',
  '',
  'Task: a Buckets page that lists buckets in a table, with a filter and a confirmed delete.',
].join('\n');
