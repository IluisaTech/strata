/**
 * The Strata class set, and the class tokens a file spells, for the two class
 * rules in `taste.cjs`: `strata/known-classes` (T-49) and its counted-baseline
 * `strata/no-new-raw-utilities`. `src/rails/drift.ts` (`scanRawUtilities`)
 * reads the same tokens with the TypeScript AST; a test keeps the two equal.
 *
 * The set is the union of:
 *   - the shipped manifest, `@iluisa/strata/css/classes.json` (every class
 *     `styles.css` defines), or the `manifest` option (a path or a list);
 *   - `classes`: names the project declares by hand;
 *   - `css`: CSS files of the project, read for every `.class` they define;
 *   - `prefixes`: a project prefix such as `app-` (any class that starts with it).
 *
 * A token is one whitespace-separated word of a string under a `className`
 * attribute. A word glued to a `${…}` in a template (`bg-${tone}`) is not
 * whole, so it is skipped; so is a string compared with `===` / `!==` (a
 * condition, not a class).
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

/** The manifest next to this module: `dist/css/classes.json` in the package, built from a checkout. */
function defaultManifest() {
  for (const p of [path.join(__dirname, '..', 'css', 'classes.json'), path.join(__dirname, '..', 'dist', 'css', 'classes.json')]) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('strata: no css/classes.json next to the rails; build the package (npm run build) or pass `manifest`');
}

/** Every class a CSS text defines (comments dropped; escapes decoded). */
function cssClasses(css) {
  const out = new Set();
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  // Selectors only: skip declaration blocks.
  const selectors = text.replace(/\{[^{}]*\}/g, '{}');
  // A class starts with a letter, `_`, `-` + letter, or an escape (never a digit: `40.5rem` is no class).
  const re = /\.(-?(?:[_a-zA-Z]|\\[0-9a-fA-F]{1,6}\s?|\\[^0-9a-fA-F])(?:[\w-]|\\[0-9a-fA-F]{1,6}\s?|\\[^0-9a-fA-F])*)/g;
  let m;
  while ((m = re.exec(selectors))) {
    out.add(m[1].replace(/\\([0-9a-fA-F]{1,6})\s?/g, (_x, h) => String.fromCodePoint(parseInt(h, 16))).replace(/\\(.)/g, '$1'));
  }
  return out;
}

const cache = new Map();

/**
 * The Strata set for a rule's options: `{ has(token) }`.
 * Options: `manifest` (path or list), `classes`, `css` (paths), `prefixes`, `cwd` (for relative paths).
 */
function strataSet(opts = {}) {
  const key = JSON.stringify(opts);
  if (cache.has(key)) return cache.get(key);
  const cwd = opts.cwd || process.cwd();
  const names = new Set();
  const manifest = opts.manifest == null ? defaultManifest() : opts.manifest;
  const list = Array.isArray(manifest) ? manifest : JSON.parse(fs.readFileSync(path.resolve(cwd, manifest), 'utf8')).classes;
  for (const c of list) names.add(c);
  for (const c of opts.classes || []) names.add(c);
  for (const f of opts.css || []) for (const c of cssClasses(fs.readFileSync(path.resolve(cwd, f), 'utf8'))) names.add(c);
  const prefixes = opts.prefixes || [];
  const set = { has: (t) => names.has(t) || prefixes.some((p) => t.startsWith(p)), size: names.size };
  cache.set(key, set);
  return set;
}

/** The whole words of one string fragment; a word glued to a template expression at either end is left out. */
function tokensOf(text, glueStart = false, glueEnd = false) {
  const words = text.split(/\s+/);
  if (glueStart) words[0] = '';
  if (glueEnd) words[words.length - 1] = '';
  return words.filter(Boolean);
}

const COMPARE = new Set(['===', '!==', '==', '!=']);

/** The class strings under an ESTree node (a `className` value): `{ text, node, glueStart, glueEnd }`. */
function classStrings(node) {
  const out = [];
  const seen = new Set();
  const walk = (n) => {
    if (!n || typeof n !== 'object' || seen.has(n)) return;
    seen.add(n);
    if (n.type === 'BinaryExpression' && COMPARE.has(n.operator)) return;
    if (n.type === 'Literal' && typeof n.value === 'string') { out.push({ text: n.value, node: n, glueStart: false, glueEnd: false }); return; }
    if (n.type === 'TemplateLiteral') {
      n.quasis.forEach((q, i) => {
        const t = q.value.cooked || '';
        out.push({ text: t, node: q, glueStart: i > 0 && !/^\s/.test(t), glueEnd: !q.tail && !/\s$/.test(t) });
      });
      n.expressions.forEach(walk);
      return;
    }
    for (const k of Object.keys(n)) {
      if (k === 'parent' || k === 'loc' || k === 'range') continue;
      const c = n[k];
      if (Array.isArray(c)) c.forEach(walk);
      else if (c && typeof c.type === 'string') walk(c);
    }
  };
  walk(node);
  return out;
}

/** The tokens outside the set under one `className` value: `[{ token, node }]`. */
function rawTokens(value, set) {
  const out = [];
  for (const s of classStrings(value)) {
    for (const token of tokensOf(s.text, s.glueStart, s.glueEnd)) if (!set.has(token)) out.push({ token, node: s.node });
  }
  return out;
}

module.exports = { strataSet, cssClasses, tokensOf, classStrings, rawTokens, defaultManifest };
