/**
 * The compiled stylesheet (`@iluisa/strata/styles.css`) and its class manifest
 * (`@iluisa/strata/css/classes.json`), written into `dist/css` by the build.
 *
 * A consumer imports one file and runs no Tailwind and no content scan. The
 * sheet is what a 0.2.x consumer's Tailwind 3.4 produced for the kit's
 * classes, built here once, over the same input (`dist/kit`, the shipped
 * modules, and the shipped `strata.css`), with three differences:
 *
 *   1. It is wrapped in cascade layers, so anything an app writes unlayered
 *      outranks the kit (the caller wins):
 *
 *        @layer strata.reset, strata.tokens, strata.base, strata.components, strata.utilities;
 *
 *      reset      the reset the kit assumes (Tailwind's preflight)
 *      tokens     the token block and the role aliases (custom properties)
 *      base       the `--tw-*` defaults the utilities read, and the kit's element rules
 *      components the recipes (`.page-content-read`, `.toast-region`, …)
 *      utilities  the utilities the kit draws, in Tailwind's order, after two
 *                 kinds of kit rule that win or lose against a utility by
 *                 specificity in 0.2.x, so they sit in the same layer, first:
 *                 the rules 0.2.x placed before the utilities unlayered (links,
 *                 chart marks, the DotFacts separator, the progress
 *                 animations), and the recipes that outrank a utility
 *                 (`.dark [data-skeleton-bar]` over `bg-neutral-bg`): every
 *                 recipe selector more specific than one class, or with an
 *                 `!important`. A recipe of one class stays in `components`;
 *                 a utility beat it in 0.2.x too.
 *   2. Every recipe in `strata.css` is emitted, named in a consumer's source or
 *      not (Tailwind 3 purged a recipe no scanned file named).
 *   3. Comments are dropped, but a header.
 *
 * Kept in a module of its own so the guard tests can build a sheet from a
 * planted input and see the guard fail.
 */
import { createRequire } from 'node:module';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

export const LAYERS = ['strata.reset', 'strata.tokens', 'strata.base', 'strata.components', 'strata.utilities'];

const require = createRequire(import.meta.url);

/**
 * Where the component sheets start in `strata.css` (a comment `cleanCss` keeps). `compileStyles` routes
 * everything after it into `strata.components`, as written: no Tailwind purge, no split by specificity, so
 * a caller's utility always wins. In the shipped `strata.css` (the adapter path) the same rules are
 * unlayered, after the recipes, so a Tailwind app gets them whole as well.
 */
export const KIT_SHEETS_MARK = '!strata:kit-sheets';

/**
 * The component sheets born in plain CSS beside their component: every `src/kit/**\/*.css` but the map's
 * (`css/geomap.css`, its own export, loaded with the lazy map entry), in path order, each with a top-level
 * `@layer` block unwrapped (one rule for every sheet: the layer is the build's to choose). Returns the text
 * `build.mjs` appends to `strata.css`, marker first; '' when there is none.
 */
export function kitSheets(root) {
  const kit = join(root, 'src', 'kit');
  const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
  const files = walk(kit).filter((f) => f.endsWith('.css') && relative(kit, f).split(sep).join('/') !== 'map/geomap.css').sort();
  if (!files.length) return '';
  const postcss = require('postcss');
  const sheets = files.map((f) => {
    const css = postcss.parse(readFileSync(f, 'utf8'));
    css.each((node) => { if (node.type === 'atrule' && node.name === 'layer' && node.nodes) node.replaceWith(node.nodes); });
    return css.toString().trim();
  });
  return `/*${KIT_SHEETS_MARK}*/\n${sheets.join('\n')}\n`;
}

/** One class token in a selector, escapes included (the form `tailwindCascade.ts` reads). */
const CLASS = /\.((?:\\[0-9a-fA-F]{1,6}\s?|\\[^0-9a-fA-F]|[\w-])+)/g;

export function decodeClass(name) {
  return name
    .replace(/\\([0-9a-fA-F]{1,6})\s?/g, (_m, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/\\(.)/g, '$1');
}

/** Every class a selector names, decoded (`.sm\:grid` → `sm:grid`). */
export function classesOf(selector) {
  return [...selector.matchAll(CLASS)].map((m) => decodeClass(m[1]));
}

/** The class names `strata.css` defines inside `@layer components` and `@layer utilities` (its recipes). */
export function recipeClasses(css) {
  const postcss = require('postcss');
  const out = new Set();
  postcss.parse(css).walkAtRules('layer', (at) => {
    if (!/^(components|utilities)$/.test(at.params.trim())) return;
    at.walkRules((r) => { for (const c of classesOf(r.selector)) out.add(c); });
  });
  return [...out];
}

/** Split a selector list at its top-level commas. */
function splitTop(s) {
  const out = [];
  let depth = 0;
  let cur = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\\') { cur += s.slice(i, i + 2); i++; continue; }
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    if (ch === ',' && depth === 0) { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur);
  return out;
}

/** [ids, classes + attributes + pseudo-classes, types + pseudo-elements] (Selectors 4; the same count as `tailwindCascade.ts`). */
export function specificity(sel) {
  let a = 0;
  let b = 0;
  let c = 0;
  let rest = '';
  for (let i = 0; i < sel.length;) {
    const ch = sel[i];
    if (ch === '\\') { rest += sel.slice(i, i + 2); i += 2; continue; }
    if (ch === '[') {
      let j = i + 1;
      let q = '';
      for (; j < sel.length; j++) {
        const x = sel[j];
        if (x === '\\') { j++; continue; }
        if (q) { if (x === q) q = ''; } else if (x === '"' || x === "'") q = x;
        else if (x === ']') break;
      }
      b++;
      rest += ' ';
      i = j + 1;
      continue;
    }
    if (ch === ':') {
      const m = /^::?(-?[\w-]+)/.exec(sel.slice(i));
      if (!m) { rest += ch; i++; continue; }
      let j = i + m[0].length;
      let arg = null;
      if (sel[j] === '(') {
        let depth = 0;
        let k = j;
        for (; k < sel.length; k++) {
          const x = sel[k];
          if (x === '\\') { k++; continue; }
          if (x === '(') depth++;
          else if (x === ')') { depth--; if (depth === 0) break; }
        }
        arg = sel.slice(j + 1, k);
        j = k + 1;
      }
      const name = m[1].toLowerCase();
      if (sel[i + 1] === ':') c++;
      else if (name === 'where') { /* zero */ } else if (/^(is|not|has|matches|-webkit-any)$/.test(name) && arg != null) {
        const best = splitTop(arg).map(specificity).reduce((x, y) => (y[0] - x[0] || y[1] - x[1] || y[2] - x[2]) > 0 ? y : x, [0, 0, 0]);
        a += best[0]; b += best[1]; c += best[2];
      } else b++;
      rest += ' ';
      i = j;
      continue;
    }
    rest += ch;
    i++;
  }
  const noClass = rest.replace(CLASS, () => { b++; return ' '; });
  a += (noClass.match(/#[\w-]+/g) ?? []).length;
  c += (noClass.replace(/#[\w-]+/g, ' ').match(/(^|[\s>~+])[a-z][\w-]*/gi) ?? []).length;
  return [a, b, c];
}

/** Whether a recipe selector outranks a one-class utility: more specific than (0,1,0). */
const outranksUtility = (sel) => { const [a, b, c] = specificity(sel); return a > 0 || b > 1 || (b === 1 && c > 0); };

/**
 * A components-section node, split by whether it stays in `strata.components`
 * or must lead `strata.utilities` (it beat a utility in 0.2.x: a selector more
 * specific than one class, or an `!important`). Returns `[stay, lead]`; an
 * at-rule (`@media`) is split rule by rule.
 */
function splitRecipe(node) {
  if (node.type === 'atrule' && node.nodes) {
    const stay = node.clone({ nodes: [] });
    const lead = node.clone({ nodes: [] });
    // A copy: appending a child elsewhere takes it out of `node.nodes`.
    for (const child of [...node.nodes]) {
      const [s, l] = splitRecipe(child);
      if (s) stay.append(s);
      if (l) lead.append(l);
    }
    return [stay.nodes.length ? stay : null, lead.nodes.length ? lead : null];
  }
  if (node.type !== 'rule') return [node, null];
  if (node.some((d) => d.type === 'decl' && d.important)) return [null, node];
  const sels = node.selectors;
  const up = sels.filter(outranksUtility);
  if (!up.length) return [node, null];
  if (up.length === sels.length) return [null, node];
  return [node.clone({ selectors: sels.filter((x) => !outranksUtility(x)) }), node.clone({ selectors: up })];
}

const MARK = '!strata:';
const isMark = (n) => n.type === 'comment' && n.text.startsWith(MARK);
/** A rule that only sets custom properties (and `color-scheme`): the token layer, or the `--tw-*` defaults. */
const onlyVars = (n) => n.type === 'rule' && n.nodes.length > 0
  && n.nodes.every((d) => d.type === 'comment' || (d.type === 'decl' && (d.prop.startsWith('--') || d.prop === 'color-scheme')));

/**
 * Build the layered sheet.
 *
 *   css      the shipped `strata.css` (tokens, recipes, the kit's own rules)
 *   preset   the Tailwind 3 preset object
 *   content  Tailwind `content` entries for the kit (globs or `{ raw, extension }`)
 *
 * Returns `{ css, version, classes, recipes }`.
 */
export async function compileStyles({ css, preset, content, version = '' }) {
  const postcss = require('postcss');
  const tailwind = require('tailwindcss');
  // The names only a recipe defines; a utility a recipe also names (`.dark .x`, `.x.bg-canvas`) is not added.
  const named = recipeClasses(css);
  const probe = await postcss([tailwind({ presets: [preset], content: [{ raw: named.join(' '), extension: 'html' }], corePlugins: { preflight: false } })])
    .process('@tailwind utilities;', { from: undefined });
  const utilities = new Set();
  probe.root.walkRules((r) => { for (const c of classesOf(r.selector)) utilities.add(c); });
  const recipes = named.filter((c) => !utilities.has(c) && c !== 'dark');
  // Mark where the kit's own `@layer base` rules start: Tailwind moves them after its preflight.
  const src = css.replace(/@layer base\s*\{/g, (m) => `${m}\n/*${MARK}kit-base*/`);
  const input = `${src}\n/*${MARK}base*/\n@tailwind base;\n/*${MARK}components*/\n@tailwind components;\n/*${MARK}utilities*/\n@tailwind utilities;\n`;
  const result = await postcss([tailwind({
    presets: [preset],
    content,
    // Every recipe, named by a consumer's source or not.
    safelist: recipes,
  })]).process(input, { from: undefined });

  const buckets = Object.fromEntries(LAYERS.map((l) => [l, []]));
  const early = []; // 0.2.x's unlayered kit rules, then the recipes that outrank a utility: first in strata.utilities
  let seg = 'top';
  const sheetMark = KIT_SHEETS_MARK.slice(MARK.length);
  let banner = '';
  result.root.each((node) => {
    if (isMark(node)) { seg = node.text.slice(MARK.length); return; }
    if (node.type === 'comment') {
      // Tailwind's licence banner (`/*! tailwindcss v3.4.19 | MIT License | … */`) travels in the header.
      if (/^!\s*tailwindcss/.test(node.text)) banner = node.text.slice(1).trim();
      return;
    }
    node.walkComments((c) => { c.remove(); });
    switch (seg) {
      case 'top':
        (onlyVars(node) && /^(:root|\.dark)$/.test(node.selector) ? buckets['strata.tokens'] : early).push(node);
        break;
      case 'base':
        // Tailwind's `--tw-*` defaults (custom properties only) lead; the preflight follows.
        (onlyVars(node) ? buckets['strata.base'] : buckets['strata.reset']).push(node);
        break;
      case 'kit-base':
        buckets['strata.base'].push(node);
        break;
      case sheetMark:
        // The component sheets (`kitSheets`): components, as written.
        buckets['strata.components'].push(node);
        break;
      case 'components': {
        const [stay, lead] = splitRecipe(node);
        if (stay) buckets['strata.components'].push(stay);
        if (lead) early.push(lead);
        break;
      }
      default:
        buckets['strata.utilities'].push(node);
    }
  });
  buckets['strata.utilities'].unshift(...early);

  const body = LAYERS.map((l) => {
    const root = postcss.root();
    for (const n of buckets[l]) root.append(n.clone());
    const text = root.toString().trim().replace(/^/gm, '  ');
    return `@layer ${l} {\n${text}\n}\n`;
  }).join('\n');

  const header = [
    `/*! @iluisa/strata${version ? ` ${version}` : ''} styles.css: the kit's compiled stylesheet. Import it once; no Tailwind and no content scan.`,
    '    Everything is in the strata.* cascade layers, so your own (unlayered) CSS outranks the kit.',
    '    In a Tailwind 3 app set corePlugins.preflight to false (strata.reset replaces it); in a Tailwind 4 app import it',
    '    with layer(components). The reset and the utilities are generated by Tailwind CSS (MIT):',
    `    ${banner || 'tailwindcss | MIT License | https://tailwindcss.com'} */`,
  ].join('\n');
  const out = `${header}\n@layer ${LAYERS.join(', ')};\n\n${body}`;

  const classes = new Set();
  postcss.parse(out).walkRules((r) => { for (const c of classesOf(r.selector)) classes.add(c); });
  return { css: out, version, classes: [...classes].sort(), recipes: [...recipes].sort() };
}

/**
 * The classes the Get started setup prints (`scripts/setup-snippets.mjs`: the app's `<main className="p-8">`,
 * the pages it shows): an app that pastes them with no Tailwind draws them from this sheet. Only the
 * `className="…"` strings, not the prose around them.
 */
export function snippetClasses(text) {
  return [...new Set([...text.matchAll(/className="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/)).filter(Boolean))].sort();
}

/** The build step: `dist/css/styles.css` and `dist/css/classes.json` from the built `dist`. */
export async function buildStyles(dist) {
  const css = readFileSync(join(dist, 'css', 'strata.css'), 'utf8');
  const preset = require(join(dist, 'tailwind', 'preset.cjs'));
  const version = JSON.parse(readFileSync(join(dist, '..', 'package.json'), 'utf8')).version;
  const snippets = snippetClasses(readFileSync(join(dist, '..', 'scripts', 'setup-snippets.mjs'), 'utf8'));
  return compileStyles({ css, preset, content: [join(dist, 'kit', '**', '*.js'), { raw: snippets.join(' '), extension: 'html' }], version });
}
