#!/usr/bin/env node
/**
 * Build @iluisa/strata: tsc, per-module ESM +.d.ts into dist/, then make the
 * output loadable by Node as well as by a bundler.
 *
 *   1. `tsc -p tsconfig.json` (no bundler; one .js and one .d.ts per module).
 *   2. Relative specifiers get their extension (`./Button` → `./Button.js`,
 *      `./charts` → `./charts/index.js`): Node's ESM loader does not guess, and
 *      vitest loads a dependency with Node.
 *   3. A JSON import becomes a `.json.js` module (`export default …`), so no
 *      runtime needs import attributes. The `.json` itself stays for the
 *      `./kit/docs/*.json` export.
 *   4. A compiled `.js` keeps no comments but bundler directives; a `.d.ts`
 *      keeps its doc comments for hovers, each put through the reader-text
 *      cleaner as a backstop.
 *   5. The files that are not compiled ship from `dist/` too, cleaned the same
 *      way, at the same relative paths: `css/`, `tokens/` (descriptions),
 *      `tailwind/`, `rails/*.cjs`, the three public scripts and the kit's
 *      sources with its README (`dist/src/kit`; the preset's `content` scans
 *      `dist/kit`, see `unescapeNonAscii`). The stylesheet's token block, the
 *      preset, the v4 theme and `tokens.ts` are rendered again from the cleaned
 *      tokens, so `build-tokens` run from `dist/scripts` finds its outputs
 *      current. The package ships nothing outside `dist/` but its Markdown and
 *      the LLM docs.
 */
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanCss, cleanSource, cleanTokens, stripComments } from './public-comments.mjs';
import { outputs, readTokens } from './build-tokens.mjs';
import { buildStyles, kitSheets } from './build-styles.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');

rmSync(DIST, { recursive: true, force: true });
const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
execFileSync(process.execPath, [tsc, '-p', join(ROOT, 'tsconfig.json')], { stdio: 'inherit' });

function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const SPEC = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])(\.{1,2}\/[^'"]*)\2/g;

function fix(file, spec) {
  const base = resolve(dirname(file), spec);
  if (spec.endsWith('.json')) {
    const json = base;
    if (file.endsWith('.js')) {
      writeFileSync(`${json}.js`, `export default ${readFileSync(json, 'utf8').trim()};\n`);
      return `${spec}.js`;
    }
    return spec; // .d.ts: TypeScript types the JSON itself
  }
  if (/\.(js|mjs|cjs|css)$/.test(spec)) return spec;
  if (existsSync(`${base}.js`) || existsSync(`${base}.d.ts`)) return `${spec}.js`;
  if (existsSync(join(base, 'index.js')) || existsSync(join(base, 'index.d.ts'))) return `${spec}/index.js`;
  throw new Error(`build: cannot resolve ${spec} from ${file}`);
}

// Every JSON beside the kit's docs ships as-is (the `./kit/docs/*.json` export: the catalog for agents).
for (const f of readdirSync(join(ROOT, 'src', 'kit', 'docs')).filter((f) => f.endsWith('.json'))) {
  copyFileSync(join(ROOT, 'src', 'kit', 'docs', f), join(DIST, 'kit', 'docs', f));
}

/**
 * tsc writes a non-ASCII character in a JSX string as an escape
 * (`before:content-['·']` becomes `\u00B7`). The preset's `content` scans
 * `dist/kit`, and Tailwind's scanner reads text, not JavaScript, so the
 * character goes back as written. An escaped backslash, a surrogate, a line
 * separator and anything below U+00A0 stay escaped.
 */
function unescapeNonAscii(src) {
  return src.replace(/(?<!\\)((?:\\\\)*)\\u([0-9A-Fa-f]{4})/g, (m, pre, hex) => {
    const c = parseInt(hex, 16);
    return c < 0xa0 || (c >= 0xd800 && c <= 0xdfff) || c === 0x2028 || c === 0x2029 || c === 0xfeff ? m : pre + String.fromCharCode(c);
  });
}

let n = 0;
for (const file of walk(DIST)) {
  if (!/\.(js|d\.ts)$/.test(file)) continue;
  const read = readFileSync(file, 'utf8');
  const src = file.endsWith('.js') ? unescapeNonAscii(read) : read;
  if (src !== read) writeFileSync(file, src);
  // The shipped comments carry reader text only (scripts/public-comments.mjs).
  const specs = src.replace(SPEC, (_, kw, q, spec) => { n += 1; return `${kw}${q}${fix(file, spec)}${q}`; });
  // The `.js` carries code only; its `.d.ts` keeps the doc comments for hovers.
  const out = file.endsWith('.js') ? stripComments(specs, file) : cleanSource(specs, file);
  if (out !== src) writeFileSync(file, out);
}
// 5. The uncompiled files, cleaned, beside the compiled ones.
const put = (rel, text) => { const to = join(DIST, rel); mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, text); };
const TIERS = ['primitive', 'semantic', 'component'];
const tiers = {};
for (const t of TIERS) {
  tiers[t] = `${JSON.stringify(cleanTokens(JSON.parse(readFileSync(join(ROOT, 'tokens', `${t}.tokens.json`), 'utf8'))), null, 2)}\n`;
  put(`tokens/${t}.tokens.json`, tiers[t]);
}
// The component sheets born in plain CSS beside their component (`src/kit/**/*.css`, the map's aside) follow
// the recipes, after a marker that routes them into `strata.components` in `styles.css` (`kitSheets`).
const rendered = outputs(readTokens(tiers), cleanCss([readFileSync(join(ROOT, 'css', 'strata.css'), 'utf8'), kitSheets(ROOT)].join('\n')));
put('css/strata.css', rendered.css);
put('css/theme.css', cleanCss(rendered.theme));
// GeoMap's own sheet (opt-in, like its optional peers): a file of its own, so styles.css and its parity guards are untouched.
put('css/geomap.css', cleanCss(readFileSync(join(ROOT, 'src', 'kit', 'map', 'geomap.css'), 'utf8')));
put('tailwind/preset.cjs', rendered.preset);
put('src/tokens/tokens.ts', rendered.ts);
for (const f of readdirSync(join(ROOT, 'rails')).filter((f) => f.endsWith('.cjs'))) {
  put(`rails/${f}`, cleanSource(readFileSync(join(ROOT, 'rails', f), 'utf8'), f));
}
for (const f of ['build-tokens', 'codemod-tokens', 'codemod-states']) {
  put(`scripts/${f}.mjs`, cleanSource(readFileSync(join(ROOT, 'scripts', `${f}.mjs`), 'utf8'), `${f}.mjs`));
  put(`scripts/${f}.d.mts`, cleanSource(readFileSync(join(ROOT, 'scripts', `${f}.d.mts`), 'utf8'), `${f}.d.mts`));
}
const KIT = join(ROOT, 'src', 'kit');
for (const file of walk(KIT)) {
  const rel = file.slice(ROOT.length + 1);
  if (/\.test\.tsx?$|\.d\.ts$/.test(file)) continue;
  if (/\.tsx?$/.test(file)) put(rel, cleanSource(readFileSync(file, 'utf8'), file));
  else if (file.endsWith('README.md')) put(rel, readFileSync(file, 'utf8'));
}

// The compiled sheet and its class manifest, from the shipped modules and `strata.css` (build-styles.mjs).
const styles = await buildStyles(DIST);
put('css/styles.css', styles.css);
put('css/classes.json', `${JSON.stringify({ version: styles.version, classes: styles.classes, recipes: styles.recipes }, null, 2)}\n`);
console.log(`strata: built dist/css/styles.css (${(styles.css.length / 1024).toFixed(0)} KB, ${styles.classes.length} classes)`);

console.log(`strata: built dist/ (${walk(DIST).length} files, ${n} relative specifiers resolved)`);
