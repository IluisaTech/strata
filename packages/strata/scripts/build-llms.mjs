#!/usr/bin/env node
/**
 * The LLM docs, generated.
 *
 * Writes `llms.txt` (the index, llmstxt.org shape), `llms-full.txt` (everything
 * in one file: how to pick, the taste rules, every card) and one card per
 * component under `llms/components/<slug>.md`. Inputs, none of them hand-copied:
 *
 *   - `src/kit/docs/catalog.generated.json`: summary, variants, states, do,
 *     don't, a11y and props, from every `*.docs.ts` and `api.generated.json`;
 *   - The lead example (not a states demo), verbatim (the code the site runs);
 *   - `TASTE.md`: the rules, and which of them name each component;
 *   - `src/kit/deprecations.ts`: the folded names.
 *
 * The same files are copied to `site/public/` so the site serves them at
 * `/llms.txt`, `/llms-full.txt`, `/llms/components/<slug>.md` and `/TASTE.md`.
 *
 *   node scripts/build-llms.mjs --write   (re)write both copies
 *   node scripts/build-llms.mjs --check   exit 1 when any file is stale or extra
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import {
  APP_FRAME, CREATE, CREATE_VITE, CREATE_WHY, CSS_REPLACE, MAIN_TSX, PRODUCT_NAMES_JSON, PRODUCT_WORDS_LINT, PRODUCT_WORDS_MAIN,
  PAGE_PATTERN_CODE, PAGE_PATTERN_ITEMS, PRODUCT_WORDS_INTRO, PRODUCT_WORDS_ITEMS, kitProvider, A11Y_HOSTS, A11Y_HOSTS_TEST,
} from './setup-snippets.mjs';

/** Components outside the root barrel, by source file: the lazy entries the package exports. */
const LAZY_FROM = [[/^src\/kit\/datetime\//, 'kit/datetime'], [/^src\/kit\/map\//, 'kit/map'], [/^src\/kit\/markdown-editor\//, 'kit/markdown-editor'], [/^src\/kit\/markdown\.tsx$/, 'kit/markdown'], [/^src\/kit\/state\//, 'kit/state']];
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = join(ROOT, '..', '..', 'site');
const PKG = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
/** The generated API: a function entry carries its `kind` and `signature` (`scripts/kit-api.mjs`). */
const API = JSON.parse(readFileSync(join(ROOT, 'src', 'kit', 'docs', 'api.generated.json'), 'utf8'));

/**
 * The core set (`src/kit/docs/core-set.json`, shipped as
 * `@iluisa/strata/kit/docs/core-set.json` so the site counts the same set).
 * `today` is the export to use while the core name is not built yet; `note`
 * says what to do where no export stands in.
 */
export const CORE = JSON.parse(readFileSync(join(ROOT, 'src', 'kit', 'docs', 'core-set.json'), 'utf8')).components
  .map(({ name, today, note }) => ({ name, today, note }));

const OUT = {
  index: 'llms.txt',
  full: 'llms-full.txt',
  card: (slug) => `llms/components/${slug}.md`,
  agents: 'AGENTS.md',
  skill: 'skills/strata-ui/SKILL.md',
};

// --- inputs -----------------------------------------------------------------

/** Bundle a TS/TSX module with React and the kit stubbed, and import it. */
async function load(file) {
  const stub = {
    name: 'stub',
    setup(b) {
      b.onResolve({ filter: /^(react|react\/jsx-runtime|react-dom|lucide-react|@iluisa\/strata(\/.*)?|maplibre-gl(\/.*)?|pmtiles)$|\.css$|\?url$/ }, (a) => ({ path: a.path, namespace: 'stub' }));
      b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
        // CommonJS so any named import (lazy entries: Markdown, GeoMap, ...) resolves to a null component.
        contents: 'const f = () => null; module.exports = new Proxy({ Fragment: null, default: {} }, { get: (t, k) => (k in t ? t[k] : f) });',
        loader: 'js',
      }));
    },
  };
  const r = await build({ entryPoints: [file], bundle: true, write: false, format: 'esm', platform: 'node', jsx: 'automatic', plugins: [stub], logLevel: 'silent' });
  return import(`data:text/javascript;base64,${Buffer.from(r.outputFiles[0].text).toString('base64')}`);
}

async function inputs() {
  const catalog = JSON.parse(readFileSync(join(ROOT, 'src/kit/docs/catalog.generated.json'), 'utf8')).components;
  const taste = readFileSync(join(ROOT, 'TASTE.md'), 'utf8');
  const { DEPRECATIONS } = await load(join(ROOT, 'src/kit/deprecations.ts'));
  const regDir = join(SITE, 'src/registry');
  const entries = [];
  for (const f of readdirSync(regDir).filter((n) => /^cat-.*\.tsx$/.test(n)).sort()) entries.push(...(await load(join(regDir, f))).entries);
  return { catalog, taste, DEPRECATIONS, entries };
}

/** `### T-xx Title` blocks of TASTE.md, with the rule line and enforcement. */
export function parseTaste(md) {
  const rules = [];
  const parts = md.split(/\n(?=### T-\d{2} )/).slice(1);
  for (const p of parts) {
    const block = p.split(/\n(?=## )/)[0];
    const [, id, title] = block.match(/^### (T-\d{2}) (.+)/);
    const rule = (block.match(/\*\*Rule:\*\*([\s\S]*?)(?=\n- \*\*)/) || [, ''])[1].trim().replace(/\s+/g, ' ');
    const enforced = (block.match(/\*\*Enforced by:\*\* (.+)/) || [, 'review'])[1].trim();
    rules.push({ id, title, rule, enforced, block: block.trim() });
  }
  return rules;
}

function examplesFor(slug) {
  const dir = join(SITE, 'src/examples', slug);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((n) => n.endsWith('.tsx')).sort().map((file) => ({ file, path: `site/src/examples/${slug}/${file}`, source: readFileSync(join(dir, file), 'utf8') }));
}

// --- render -----------------------------------------------------------------

const bullets = (xs) => xs.map((x) => `- ${x}`).join('\n');
/** A rule's prose up to its first list or table, for a one-line mention. */
const short = (rule) => {
  const cut = rule.search(/ (- |\| [A-Z`]|1\. )/);
  return cut < 0 ? rule : `${rule.slice(0, cut).replace(/:$/, '')} (see TASTE.md).`;
};
const coreNames = new Set(CORE.map((c) => c.name));

/** The names folded in 0.2.0 (the rails' list). A live card never teaches one: it shows only in "It replaces". */
const FOLDED = new Set(createRequire(import.meta.url)('../rails/eslint.cjs').FOLDED_NAMES);
const FOLDED_MENTION = new RegExp(`(?:^|\`|<)(?:${[...FOLDED].join('|')})\\b(?!\\.tsx?)`);
/** A line of a live card that names a folded component as something to use. */
const teachesFolded = (line) => FOLDED_MENTION.test(line);

function rulesNaming(rules, names) {
  return rules.filter((r) => names.some((n) => new RegExp(`\\b${n}\\b`).test(r.block))).sort((a, b) => a.id.localeCompare(b.id));
}

function card(entry, catalog, rules) {
  const cat = catalog[entry.name] || {};
  const family = Object.values(catalog).filter((c) => c.family === (cat.family || entry.name)).map((c) => c.name);
  // A docs module can bundle a folded name with a live one (Pager with EmptyState): the live card leaves it out.
  const live = (p) => p === entry.name || !FOLDED.has(p);
  const own = entry.props.filter(live);
  // A docs module can document several components (StatusBar / Meter / UptimeBar). A card keeps its own lines
  // and the lines that name none of them; a sibling with a card of its own keeps its lines there; a sibling
  // with no card is documented, under its own subheadings, on the first card of the module.
  const siblings = family.filter((n) => !own.includes(n));
  const orphans = siblings.filter((n) => !CARD_NAMES.has(n));
  const host = (cat.family ?? '').split(' / ').find((n) => CARD_NAMES.has(n)) === entry.name;
  const hosted = host ? orphans.filter((n) => !FOLDED.has(n)) : [];
  const names_ = (n) => new RegExp(`\\b${n}\\w*${/Bar$/.test(n) ? `|\\b${n.slice(0, -3)}Segment\\b` : ''}`);
  const ownerOf = (line) => (own.some((n) => names_(n).test(line)) ? null : siblings.find((n) => names_(n).test(line)) ?? null);
  const shown = own;
  const names = [...new Set([entry.name, ...shown, ...family])];
  const ex = examplesFor(entry.slug);
  const taste = rulesNaming(rules, names);
  // A type documented by its fields (`Column<T>`) is a row group of its own, imported as a type.
  const isType = (p) => API[p]?.kind === 'fields';
  const ofName = (p) => (isType(p) ? API[p].signature.replace(/^interface /, '') : API[p]?.kind ? `${p}()` : p);
  const props = shown.flatMap((p) => (catalog[p]?.props || API[p]?.props || []).map((x) => ({ ...x, of: ofName(p), returns: API[p]?.kind === 'returns' })));
  const fns = shown.filter((p) => API[p]?.signature && !isType(p));
  const types = shown.filter(isType);
  const keep = FOLDED.has(entry.name) ? () => true : (line) => !teachesFolded(line);
  // The entry it is imported from: a lazy entry (its own folder or file) or the root barrel.
  const from = LAZY_FROM.find(([re]) => re.test(API[entry.name]?.file ?? ''))?.[1] ?? 'kit';
  const out = [
    `# ${entry.name}`,
    '',
    `> ${entry.summary}`,
    '',
    `Import: \`import { ${shown.map((p) => (isType(p) ? `type ${p}` : p)).join(', ')} } from '@iluisa/strata/${from}';\` · ${coreNames.has(entry.name) ? 'Core component.' : 'Specialist component: reach for the core set first.'} · Category: ${entry.category}.`,
    '',
  ];
  if (entry.usage.when.length) out.push('## When to use it', bullets(entry.usage.when));
  if (entry.usage.whenNot.length) out.push('', '## Use something else when', bullets(entry.usage.whenNot.map((w) => w.to ? `${w.text} → \`${NAME_BY_SLUG.get(w.to) ?? w.to}\` ([card](${w.to}.md))` : w.text)));
  if (entry.usage.useInsteadOf.length) out.push('', '## It replaces', bullets(entry.usage.useInsteadOf.map((u) => `${/\s/.test(u.name) ? u.name.replace(/<[^>]+>/g, (tag) => `\`${tag}\``) : `\`${u.name}\``}: ${u.note}`)));
  const variants = (cat.variants ?? []).filter((v) => keep(`\`${v.name}\` ${v.use}`));
  const states = (cat.states ?? []).filter(keep);
  const dos = (cat.do ?? []).filter(keep);
  const donts = (cat.dont ?? []).filter(keep);
  const a11y = (cat.a11y ?? []).filter(keep);
  const section = (title, lines, text = (l) => l) => {
    const mine = lines.filter((l) => !ownerOf(text(l)));
    const theirs = hosted.map((n) => [n, lines.filter((l) => ownerOf(text(l)) === n)]).filter(([, ls]) => ls.length);
    if (!mine.length && !theirs.length) return;
    if (!theirs.length) { out.push('', title, bullets(mine)); return; }
    out.push('', title);
    if (mine.length) out.push('', `### ${entry.name}`, bullets(mine));
    for (const [n, ls] of theirs) out.push('', `### ${n}`, bullets(ls));
  };
  section('## Variants', variants.map((v) => `\`${v.name}\`: ${v.use}`));
  section('## States', states);
  section('## Do', dos);
  section("## Don't", donts);
  section('## Accessibility', a11y);
  if (fns.length) out.push('', '## Functions', bullets(fns.map((p) => `\`${API[p].signature}\`${API[p].doc ? `: ${API[p].doc.replace(/\n+/g, ' ')}` : ''}`)));
  if (types.length) out.push('', '## Types', bullets(types.map((p) => `\`${ofName(p)}\`${API[p].doc ? `: ${API[p].doc.replace(/\n+/g, ' ')}` : ''} Its fields are in the props table.`)));
  if (props.length) {
    out.push('', '## Props', '', '| Component | Prop | Type | Default | Notes |', '|---|---|---|---|---|');
    for (const p of props) out.push(`| ${p.of} | \`${p.name}\`${p.required && !p.returns ? ' (required)' : ''} | \`${p.type.replace(/\|/g, '\\|')}\` | ${p.default ? `\`${p.default.replace(/\|/g, '\\|')}\`` : ''} | ${cellText(p.doc).replace(/\|/g, '\\|')} |`);
  }
  if (taste.length) out.push('', '## Taste rules that name it', bullets(taste.map((r) => `${r.id} ${r.title}: ${short(r.rule)}`)));
  if (ex.length) {
    // The lead is code to copy: not a states demo that pins the kit's timing for the page (T-39).
    const lead = ex.find((e) => !/states/.test(e.file) && !/\btiming:/.test(e.source)) ?? ex[0];
    const more = ex.length - 1;
    out.push('', '## Example', '', `The code the site runs on its ${entry.name} page (\`#/${entry.slug}\`)${more ? `, which has ${more} more` : ''}.`, '', '```tsx', lead.source.trimEnd(), '```');
  } else {
    out.push('', '## Example', '', 'No example on the site yet.');
  }
  return out.join('\n') + '\n';
}

/**
 * Get started for an existing app: the site's Get started snippets for install,
 * Tailwind, CSS and the providers, and the Agents page's lint snippet, text for
 * text; a site test checks each snippet is here.
 */
const fence = (lang, code) => ['```' + lang, code, '```'].join('\n');

const SECTION_BAND_HOST = 'An app whose own sidebar should draw a `SectionBand`\'s sections provides `SectionBandHost` (a context whose value is `{ adopt(band) => cleanup }`) around the app and passes `adoptable` on the band.';

/**
 * The type-check line, the same in llms.txt, AGENTS.md and on the Agents page.
 */
export const TYPE_CHECK = "Your project's type-check passes: `npm run build`. In a Vite app (project references) that is `tsc -b && vite build`, or run `npx tsc -b`; `npx tsc --noEmit` checks nothing there, because the root `tsconfig.json` only references the others. In a project with one `tsconfig.json` and its own `include`, `npx tsc --noEmit` is the check.";

/** A JSDoc body as one table cell: a list's items become (1), (2)…, so they stay apart on one line. */
/** The accessibility check, the same in llms.txt, AGENTS.md and SKILL.md. */
const A11Y_CHECK = "Your screens' tests run the kit's accessibility checks from `@iluisa/strata/kit/testing` (install `axe-core` as a dev dependency): `expect(await axeCheck(container)).toEqual([])` fails on serious and critical axe findings, `focusableInsideAriaHidden(container)` finds a tab stop a screen reader is told is not there, and `labelInNameMismatches(container)` finds a control whose name does not contain the words it shows. They need a DOM test environment: Vitest or Jest with jsdom or happy-dom (for Vitest, `npm i -D vitest jsdom @testing-library/react`, and `// @vitest-environment jsdom` as the test file's first line or `test: { environment: 'jsdom' }` in `vitest.config.ts`). Under jsdom, `focusableInsideAriaHidden` is the check that catches a tab stop inside `aria-hidden`, which axe can miss there. Colour contrast, target size and reflow need a real browser: run axe there too (the same `axeCheck` with `{ layout: true }`, which does not work under jsdom).";
const A11Y_TEST = `// @vitest-environment jsdom
import { axeCheck, focusableInsideAriaHidden, labelInNameMismatches } from '@iluisa/strata/kit/testing';

it('the settings screen is accessible', async () => {
  const { container } = render(<Settings />);
  expect(await axeCheck(container)).toEqual([]);
  expect(focusableInsideAriaHidden(container)).toEqual([]);
  expect(labelInNameMismatches(container)).toEqual([]);
});`;

function cellText(doc = '') {
  let n = 0;
  return doc.replace(/\n[ \t]*[-*][ \t]+/g, () => ` (${++n}) `).replace(/\s*\n\s*/g, ' ').replace(/\s{2,}/g, ' ').trim();
}

/** The Agents page's lint snippet, text for text. */
const LINT_INSTALL = 'npm install -D eslint@9 @typescript-eslint/parser@8\nnpx eslint src';
export const LINT_CONFIG = [
  '// eslint.config.js (ESLint 8.57 or 9, flat config, "type": "module")',
  "import { tasteConfig } from '@iluisa/strata/rails/eslint'",
  '',
  '// tasteConfig() is one flat-config block: the parser, the plugin and the rules.',
  'export default [tasteConfig()]',
].join('\n');
/**
 * The existing-config case: the project's own eslint.config.js kept whole, with
 * two lines added. Its two code lines are Get started step 7's
 * (`GS_ESLINT_ADDED`).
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
export const STANDALONE_INTRO = 'Only if the project has no `eslint.config.js`, install ESLint and write this file:';
/** Said next to every lint setup: without it T-07 flags the product's own name, and the fix is easy to miss. */
export const PROPER_NOUNS_NOTE = "Your product's names keep their capitals once the rails know them: `tasteConfig({ files: ['src/**/*.{ts,tsx}'], properNouns: ['Acme Cloud'] })`, the same list you give `KitProvider` as `properNouns` (\"Your product's words\"). Until then T-07 (sentence case) reports \"Open Acme Cloud\".";
/**
 * Where `npm install` gets Strata.
 */
export const STRATA_PKG = '@iluisa/strata';
export const STRATA_SOURCE_NOTE = '';
export const INSTALL = `npm install ${STRATA_PKG} lucide-react\nnpm install -D tailwindcss@3 postcss`;
/** Get started, step 8. */
const DARK_MODE = [
  '// src/main.tsx, before createRoot: dark when the system is dark',
  "const dark = window.matchMedia('(prefers-color-scheme: dark)');",
  "const applyTheme = () => document.documentElement.classList.toggle('dark', dark.matches);",
  'applyTheme();',
  "dark.addEventListener('change', applyTheme);",
].join('\n');

/**
 * Page patterns: the rhythm of a page, a settings page, and how a disabled
 * control says why. In llms.txt, AGENTS.md and SKILL.md alike.
 */
export const PAGE_PATTERNS = [
  '## Page patterns',
  '',
  ...PAGE_PATTERN_ITEMS.flatMap((t, i) => (PAGE_PATTERN_CODE[i] ? [`- ${t}`, '', fence('tsx', PAGE_PATTERN_CODE[i][1]), ''] : [`- ${t}`])),
].join('\n');

/** One seam to the product: `KitProvider`, after the step 5 code. */
const KIT_PROVIDER = kitProvider();

/** Product options: codenames, banned words and product names, for the rails and the runtime. */
export const PRODUCT_WORDS = [
  "## Your product's words",
  '',
  PRODUCT_WORDS_INTRO,
  '',
  ...PRODUCT_WORDS_ITEMS.map((t) => `- ${t}`),
  '',
  fence('json', PRODUCT_NAMES_JSON),
  '',
  'In `src/main.tsx`:',
  '',
  fence('tsx', PRODUCT_WORDS_MAIN),
  '',
  'In `eslint.config.js`, the `tasteConfig` entry becomes:',
  '',
  fence('js', PRODUCT_WORDS_LINT),
].join('\n');

const SETUP = [
  '## Get started',
  '',
  'Strata needs React 18 (React 19 is not supported yet) and Tailwind 3. Do all eight steps before writing UI, or the kit renders unstyled and `confirmDialog` opens nothing.',
  '',
  `1. Create a React 18 app. ${CREATE_WHY}`,
  '',
  fence('sh', CREATE),
  '',
  '2. Install.' + (STRATA_SOURCE_NOTE ? ` ${STRATA_SOURCE_NOTE}` : ''),
  '',
  fence('sh', INSTALL),
  '',
  "3. Point Tailwind at the kit. A preset's `content` is not merged into yours: spread it.",
  '',
  '`tailwind.config.cjs`:',
  '',
  fence('js', [
    "const strata = require('@iluisa/strata/tailwind');",
    '',
    'module.exports = {',
    '  presets: [strata],',
    "  // A preset's content is not merged into yours: spread it, or Tailwind never sees the kit's classes.",
    "  content: [...strata.content, './index.html', './src/**/*.{ts,tsx}'],",
    '};',
  ].join('\n')),
  '',
  '`postcss.config.cjs`:',
  '',
  fence('js', 'module.exports = { plugins: { tailwindcss: {} } };'),
  '',
  `4. The kit's CSS comes before the Tailwind layers. ${CSS_REPLACE}`,
  '',
  fence('css', [
    "@import '@iluisa/strata/css';",
    '',
    '@tailwind base;',
    '@tailwind components;',
    '@tailwind utilities;',
  ].join('\n')),
  '',
  '5. Mount `KitProvider`, `DialogHost` and `ToastRegion` once, at the root, in `src/main.tsx`. Examples never mount their own.',
  '',
  fence('tsx', MAIN_TSX),
  '',
  KIT_PROVIDER,
  '',
  '6. Frame the app in `src/App.tsx`: your app renders the one `<main id="main-content">` with the page gutter, and every routed screen is a `PageShell` inside it. The kit ships no app frame of its own.',
  '',
  fence('tsx', APP_FRAME),
  '',
  SECTION_BAND_HOST,
  '',
  `7. Lint with the rails (ESLint 8.57 or 9, flat config). ${MERGE_INTRO}`,
  '',
  fence('js', MERGE_CONFIG),
  '',
  PROPER_NOUNS_NOTE,
  '',
  STANDALONE_INTRO,
  '',
  fence('sh', LINT_INSTALL),
  '',
  fence('js', LINT_CONFIG),
  '',
  `Then check the types. ${TYPE_CHECK}`,
  '',
  `Then check accessibility in your tests. ${A11Y_CHECK}`,
  '',
  fence('tsx', A11Y_TEST),
  '',
  A11Y_HOSTS,
  '',
  fence('tsx', A11Y_HOSTS_TEST),
  '',
  '8. Dark mode: the kit\'s dark theme follows a `dark` class on `<html>` (the preset sets `darkMode: \'class\'`). For dark always, write `<html class="dark">` in `index.html`; to follow the system setting:',
  '',
  fence('ts', DARK_MODE),
].join('\n');

/** The rules an agent most often gets wrong, by id; titles come from TASTE.md. */
const OFTEN = ['T-02', 'T-04', 'T-07', 'T-08', 'T-14', 'T-16', 'T-17', 'T-20', 'T-26', 'T-33', 'T-34', 'T-35', 'T-36', 'T-37'];

/**
 * `AGENTS.md` at the package root: a short orientation for a coding agent that
 * opens `node_modules/@iluisa/strata/`, pointing at llms.txt and TASTE.md. The
 * lint setup is the same text as llms.txt and the site, so the three cannot drift.
 */
function agents(rules) {
  const byId = new Map(rules.map((r) => [r.id, r]));
  return [
    '# AGENTS.md: building UI with @iluisa/strata',
    '',
    `For a coding agent writing React UI with this package (\`@iluisa/strata\` ${PKG.version}). Generated from the package sources; do not edit.`,
    '',
    '## Read first',
    '',
    '1. `llms.txt`: setup, how to pick a component, the core set, the specialists, the rule list and the folded names.',
    '2. `TASTE.md`: the numbered rules (T-xx), each with wrong vs right, scope and how it is enforced. When two rules disagree, the later, narrower one wins inside its scope.',
    '3. `llms/components/<slug>.md`: the card for each component you use, with its props and an example.',
    '',
    '`llms-full.txt` holds all of it in one file. The same guidance as a skill is `skills/strata-ui/SKILL.md`.',
    '',
    '## Requirements',
    '',
    'React 18 (React 19 is not supported yet), Tailwind 3, and the setup in `llms.txt` (Get started): the Tailwind preset with its `content` spread, the kit\'s `src/index.css` in place of the template\'s (whose body styles centre the page), and `KitProvider`, `DialogHost` and `ToastRegion` mounted once at the root. Never mount `DialogHost` or `ToastRegion` in a component.',
    '',
    `New app: \`npm create vite@${CREATE_VITE} my-app -- --template react-ts\`. ${CREATE_WHY}`,
    '',
    `Install: \`${INSTALL.split('\n')[0]}\`.${STRATA_SOURCE_NOTE ? ` ${STRATA_SOURCE_NOTE}` : ''}`,
    '',
    'Your app renders the one `<main id="main-content">` with the page gutter; every routed screen is a `PageShell` inside it (llms.txt Get started step 6).',
    '',
    SECTION_BAND_HOST,
    '',
    '## The rules that most often go wrong',
    '',
    '| Id | Rule |',
    '|---|---|',
    ...OFTEN.map((id) => `| ${id} | ${byId.get(id).title} |`),
    '',
    '## Run the rails',
    '',
    `The rails are one ESLint flat-config block. ${MERGE_INTRO}`,
    '',
    fence('js', MERGE_CONFIG),
    '',
    PROPER_NOUNS_NOTE,
    '',
    STANDALONE_INTRO,
    '',
    fence('sh', LINT_INSTALL),
    '',
    fence('js', LINT_CONFIG),
    '',
    'Every message reads `T-xx: <rule>. Use <right pattern>.`, so the id leads to `TASTE.md`.',
    '',
    "`tasteConfig({ level: 'strict' })` makes every rule an error.",
    '',
    PRODUCT_WORDS,
    '',
    PAGE_PATTERNS,
    '',
    '## Before you call it done',
    '',
    '- `npx eslint src` is clean, or every warning is answered.',
    `- ${TYPE_CHECK}`,
    `- ${A11Y_CHECK}`,
    `- ${A11Y_HOSTS}`,
    '',
    indent(fence('tsx', A11Y_HOSTS_TEST)).replace(/^ {3}/gm, '  '),
    '',
    '- You looked at the rendered screen, light and dark (T-45). Rules marked *review* in `TASTE.md` are only caught there.',
    '',
  ].join('\n');
}

const indent = (text) => text.split('\n').map((l) => (l ? `   ${l}` : l)).join('\n');

/** `skills/strata-ui/SKILL.md`: the same orientation as steps, with skill front matter. */
function skill(rules) {
  const byId = new Map(rules.map((r) => [r.id, r]));
  const t = (id) => `${id} (${byId.get(id).title.replace(/`/g, '')})`;
  return [
    '---',
    'name: strata-ui',
    'description: Build or change React UI with @iluisa/strata. Use when writing screens with the kit, choosing a component, fixing a T-xx lint message from the rails, or reviewing UI against the taste rules in TASTE.md.',
    '---',
    '',
    '# Strata UI',
    '',
    'You are writing UI with `@iluisa/strata`. Generated from the package sources; do not edit. Follow these steps in order.',
    '',
    '1. Read `node_modules/@iluisa/strata/llms.txt` (setup, how to pick, the index) and `node_modules/@iluisa/strata/TASTE.md` (the rules).',
    `2. Check the setup in \`llms.txt\` is done: React 18, the Tailwind preset with its \`content\` spread, the kit's \`src/index.css\` in place of the template's (whose body styles centre the page), and \`KitProvider\`, \`DialogHost\` and \`ToastRegion\` mounted once at the root, and the one \`<main>\` with the page gutter around every \`PageShell\`. New app: \`npm create vite@${CREATE_VITE} my-app -- --template react-ts\` (${CREATE_WHY}) Not installed yet: \`${INSTALL.split('\n')[0]}\`.${STRATA_SOURCE_NOTE ? ` ${STRATA_SOURCE_NOTE}` : ''}`,
    `3. Lay the page out by "Page patterns" below. For each component you use, read \`node_modules/@iluisa/strata/llms/components/<slug>.md\`. Use the core set first: never hand-roll what the kit covers, per ${t('T-14')}, and never use a folded name, per ${t('T-16')}.`,
    `4. Write the copy by ${t('T-07')}, ${t('T-33')} and ${t('T-34')}.`,
    `5. Run the rails and your project's type-check (\`npm run build\`; \`npx tsc -b\` in a Vite app). The rails are one block in \`eslint.config.js\`. ${MERGE_INTRO}`,
    '',
    indent(fence('js', MERGE_CONFIG)),
    '',
    `   ${PROPER_NOUNS_NOTE}`,
    '',
    `   ${STANDALONE_INTRO}`,
    '',
    indent(fence('js', LINT_CONFIG)),
    '',
    indent(fence('sh', 'npx eslint src\nnpx tsc -b')),
    '',
    "   The second line is your project's type-check, written for a Vite app: `npx tsc -b` builds the project references (`npm run build` does too). `npx tsc --noEmit` checks nothing there, because the root `tsconfig.json` has no files of its own. In a project with one `tsconfig.json` and its own `include`, use `npx tsc --noEmit` instead.",
    '   Each message is `T-xx: <rule>. Use <right pattern>.` Apply the "Use" part; do not silence the rule.',
    `6. ${A11Y_CHECK}`,
    '',
    indent(fence('tsx', A11Y_TEST)),
    '',
    indent(A11Y_HOSTS),
    '',
    indent(fence('tsx', A11Y_HOSTS_TEST)),
    '',
    `7. Look at the rendered screen, light and dark, and fix what you see, per ${t('T-45')}.`,
    '',
    PAGE_PATTERNS,
    '',
    PRODUCT_WORDS,
    '',
  ].join('\n');
}

/** Slug to export name, for the cards' links (`drawer` reads as `Drawer`). Set by render(). */
let NAME_BY_SLUG = new Map();
/** The components with a card of their own, set before the cards are written. */
let CARD_NAMES = new Set();

const pick = (shipped) => [
  '## How to pick a component',
  '',
  `1. Start from the core set below: ${CORE.length} names, of which ${shipped} ship today and ${CORE.length - shipped} are planned (each names the export to use until it ships). A specialist is for a job the core does not cover.`,
  '2. Never hand-roll markup a kit component covers (T-14): no raw `<button>`, `<table>`, `<input>`, `<select>`, `<textarea>`, `<details>`, `<dialog>`, `<progress>`; no hand-bordered box (T-15).',
  '3. Never use a folded name (T-16). The table at the end maps each to its replacement.',
  '4. Every data component takes `state` (T-17); errors pass the thrown value (T-18).',
  '5. Apply the taste rules (TASTE.md). When two rules disagree, the later, narrower one wins inside its scope.',
  '6. Run the rails (Get started, step 7): `tasteConfig()` is one flat-config block, not an array, added as the last entry of the project\'s existing `eslint.config.js`; only a project with none writes `export default [tasteConfig()]`. Every message is `T-xx: <rule>. Use <right pattern>.`',
].join('\n');

export async function render() {
  const { catalog, taste, DEPRECATIONS, entries } = await inputs();
  const rules = parseTaste(taste);
  const kebab = (n) => n.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  // A core component the kit exports but the site has no page for yet gets a
  // card from its docs alone (no usage, no example), so the core set is whole.
  const onSite = new Set(entries.map((e) => e.name));
  const docOnly = CORE.filter((c) => !onSite.has(c.name) && catalog[c.name]).map((c) => ({
    slug: kebab(c.name), name: c.name, category: 'Not on the site yet', summary: catalog[c.name].summary,
    usage: { when: [], whenNot: [], useInsteadOf: [] }, props: [c.name],
  }));
  const live = [...entries.filter((e) => !e.deprecated), ...docOnly].sort((a, b) => a.name.localeCompare(b.name));
  const bySlug = new Map(live.map((e) => [e.name, e]));
  NAME_BY_SLUG = new Map(live.map((e) => [e.slug, e.name]));
  CARD_NAMES = new Set(live.map((e) => e.name));
  const files = {};
  for (const e of live) files[OUT.card(e.slug)] = card(e, catalog, rules);

  const coreLines = CORE.map((c) => {
    const e = bySlug.get(c.name);
    if (e) return `- [${c.name}](${OUT.card(e.slug)}): ${e.summary}`;
    if (!c.today) return `- ${c.name}${c.note ? ` (planned): ${c.note}.` : ': not documented yet.'}`;
    const t = c.today.split(/[ ,]/)[0];
    // The export's own card, or the card that documents it beside its parent (`NavItem` on SectionBand's).
    const te = bySlug.get(t) ?? live.find((e) => e.props.includes(t));
    return `- ${c.name} (planned): today use \`${c.today}\`${te ? ` ([card](${OUT.card(te.slug)}))` : ''}.`;
  });
  const specialist = live.filter((e) => !coreNames.has(e.name)).map((e) => `- [${e.name}](${OUT.card(e.slug)}): ${e.summary}`);
  const folded = Object.entries(DEPRECATIONS).sort(([a], [b]) => a.localeCompare(b));
  const foldedTable = ['| Folded name | Use |', '|---|---|', ...folded.map(([n, d]) => `| \`${n}\` | \`${d.use}\`${d.note ? ` (${d.note.replace(/\|/g, '\\|')})` : ''} |`)].join('\n');
  const ruleLines = [...rules].sort((a, b) => a.id.localeCompare(b.id)).map((r) => `- ${r.id} ${r.title}${r.enforced.includes('strata/') ? ` (lint: ${r.enforced.match(/strata\/[a-z-]+/g).join(', ')})` : ' (review)'}`);

  files[OUT.index] = [
    `# Strata`,
    '',
    `> The Iluisa design language as one package (\`@iluisa/strata\` ${PKG.version}): tokens, a React component kit, its CSS, a Tailwind preset, and rails that enforce the taste rules. Use it to build product UI in this design language without being told how.`,
    '',
    'Read TASTE.md before writing UI; read the card of every component you use. Generated from the package sources; do not edit.',
    '',
    SETUP,
    '',
    pick(CORE.filter((c) => bySlug.has(c.name)).length),
    '',
    PAGE_PATTERNS,
    '',
    PRODUCT_WORDS,
    '',
    '## Docs',
    '',
    '- [Taste rules](TASTE.md): the numbered rules (T-xx), wrong vs right, scope, what each refines, and how it is enforced.',
    '- [Everything in one file](llms-full.txt): this index, the rules and every card.',
    '',
    '## Core components',
    '',
    ...coreLines,
    '',
    '## Specialist components',
    '',
    ...specialist,
    '',
    '## Taste rules',
    '',
    ...ruleLines,
    '',
    '## Folded in 0.2.0 (never use)',
    '',
    foldedTable,
    '',
  ].join('\n');

  files[OUT.agents] = agents(rules);
  files[OUT.skill] = skill(rules);

  files[OUT.full] = [
    files[OUT.index].trimEnd(),
    '',
    '---',
    '',
    taste.trimEnd(),
    '',
    ...live.flatMap((e) => ['---', '', files[OUT.card(e.slug)].trimEnd(), '']),
  ].join('\n');
  return files;
}

// --- write / check ------------------------------------------------------------

const TARGETS = [
  { root: ROOT, extra: {} },
  { root: join(SITE, 'public'), extra: { 'TASTE.md': () => readFileSync(join(ROOT, 'TASTE.md'), 'utf8'), 'CHANGELOG.md': () => readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8') } },
];

function existing(root) {
  const dir = join(root, 'llms/components');
  return existsSync(dir) ? readdirSync(dir).map((n) => `llms/components/${n}`) : [];
}

async function main(mode) {
  const files = await render();
  const problems = [];
  for (const t of TARGETS) {
    const all = { ...files, ...Object.fromEntries(Object.entries(t.extra).map(([k, f]) => [k, f()])) };
    const stale = existing(t.root).filter((p) => !(p in all));
    if (mode === '--write') {
      for (const p of stale) rmSync(join(t.root, p));
      for (const [p, text] of Object.entries(all)) {
        mkdirSync(dirname(join(t.root, p)), { recursive: true });
        writeFileSync(join(t.root, p), text);
      }
      console.log(`llms: ${Object.keys(all).length} files in ${relative(process.cwd(), t.root) || '.'}`);
    } else {
      for (const p of stale) problems.push(`extra ${join(t.root, p)}`);
      for (const [p, text] of Object.entries(all)) {
        const f = join(t.root, p);
        if (!existsSync(f) || readFileSync(f, 'utf8') !== text) problems.push(`stale ${f}`);
      }
    }
  }
  if (mode === '--check') {
    if (problems.length) {
      console.error(`llms docs are stale (${problems.length}): node scripts/build-llms.mjs --write\n  ${problems.slice(0, 10).join('\n  ')}`);
      process.exit(1);
    }
    console.log('llms docs: current');
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const mode = process.argv[2];
  if (mode !== '--write' && mode !== '--check') { console.error('usage: build-llms.mjs --write | --check'); process.exit(2); }
  await main(mode);
}
