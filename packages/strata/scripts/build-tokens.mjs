#!/usr/bin/env node
/**
 * The Strata token generator; no dependencies.
 *
 * Source: three DTCG 2025.10 files in `tokens/`:
 *
 *   primitive.tokens.json   tier 1 — every opaque colour once, by OKLCH family/lightness
 *   semantic.tokens.json    tier 2 — the roles a component names (`--bg-canvas`, `--fg-muted`)
 *   component.tokens.json   tier 3 — only where a role belongs to one component family
 *
 * A semantic or component `$value` (and its dark value in
 * `$extensions["dev.iluisa"].dark`) may be an alias, `{color.neutral.98}`,
 * resolved here. Primitives are never emitted: the CSS carries roles only.
 *
 * Outputs (all committed, all checked):
 *
 *   css/strata.css        the token layer between the @tokens markers (light `:root`, `.dark`)
 *   src/tokens/tokens.ts  values as data, `TokenName`, `TOKEN_META`
 *   tailwind/preset.cjs   the Tailwind 3 preset (`@iluisa/strata/tailwind`)
 *   css/theme.css         the Tailwind 4 theme (`@theme inline`), for the later v4 switch
 *
 *   node scripts/build-tokens.mjs --write   regenerate every output in place
 *   node scripts/build-tokens.mjs --check   exit 1 if any output is stale (CI)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const PATHS = {
  primitive: join(ROOT, 'tokens/primitive.tokens.json'),
  semantic: join(ROOT, 'tokens/semantic.tokens.json'),
  component: join(ROOT, 'tokens/component.tokens.json'),
  css: join(ROOT, 'css/strata.css'),
  ts: join(ROOT, 'src/tokens/tokens.ts'),
  preset: join(ROOT, 'tailwind/preset.cjs'),
  theme: join(ROOT, 'css/theme.css'),
};
export const BEGIN = '/* @tokens:begin — generated from tokens/*.tokens.json by scripts/build-tokens.mjs; edit the JSON, not this block. */';
export const END = '/* @tokens:end */';
const EXT = 'dev.iluisa';

/** Generic and platform families are keywords; a named face is quoted. */
const UNQUOTED_FAMILIES = new Set(['system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif', 'serif', 'monospace', 'ui-monospace', 'ui-sans-serif', 'SFMono-Regular', 'Menlo']);

function num(n) {
  // `.75rem`, not `0.75rem`: the spelling the rest of `css/strata.css` uses.
  const s = String(n);
  return s.startsWith('0.') ? s.slice(1) : s.startsWith('-0.') ? `-${s.slice(2)}` : s;
}

function dimension(v, zeroless = false) {
  if (typeof v === 'string') return v;
  // A zero length needs no unit (`0 12px …`); a zero duration keeps its unit.
  if (zeroless && v.value === 0) return '0';
  return `${num(v.value)}${v.unit}`;
}

/** A DTCG 2025.10 colour object as CSS: its hex, with the alpha as a fourth byte. */
export function colorCss(value) {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object' || !value.hex) throw new Error(`tokens: colour ${JSON.stringify(value)} has no hex`);
  if (value.alpha === undefined || value.alpha === 1) return value.hex;
  const a = Math.round(value.alpha * 255).toString(16).padStart(2, '0');
  return `${value.hex}${a}`;
}

/** One DTCG value as CSS, by `$type`. */
export function cssValue(type, value) {
  switch (type) {
    case 'color':
      return colorCss(value);
    case 'dimension':
      return dimension(value, true);
    case 'duration':
      return dimension(value);
    case 'fontFamily':
      return (Array.isArray(value) ? value : [value])
        .map((f) => (UNQUOTED_FAMILIES.has(f) ? f : `'${f}'`))
        .join(', ');
    case 'cubicBezier':
      return `cubic-bezier(${value.map(num).join(', ')})`;
    case 'shadow':
      return (Array.isArray(value) ? value : [value])
        .map((s) => [s.offsetX, s.offsetY, s.blur, s.spread].map((d) => dimension(d, true)).join(' ') + ` ${colorCss(s.color)}`)
        .join(', ');
    default:
      throw new Error(`tokens: no CSS rendering for $type ${type}`);
  }
}

const ALIAS = /^\{([^{}]+)\}$/;

/** Look up `a.b.c` in a tree and return the token node there. */
function lookup(tree, path) {
  let node = tree;
  for (const k of path.split('.')) {
    node = node?.[k];
    if (node === undefined) return undefined;
  }
  return node && typeof node === 'object' && '$value' in node ? node : undefined;
}

/** Resolve an alias chain (`{color.neutral.98}`) to a literal DTCG value. */
export function resolve(value, trees, seen = []) {
  if (typeof value !== 'string') return value;
  const m = value.match(ALIAS);
  if (!m) return value;
  if (seen.includes(m[1])) throw new Error(`tokens: alias cycle ${[...seen, m[1]].join(' → ')}`);
  for (const tree of trees) {
    const node = lookup(tree, m[1]);
    if (node) return resolve(node.$value, trees, [...seen, m[1]]);
  }
  throw new Error(`tokens: alias {${m[1]}} names no token`);
}

/**
 * Flatten a tier into an ordered token list.
 * `$type` inherits from the nearest group, as the format specifies.
 */
export function flatten(tree, trees, path = [], inheritedType) {
  const out = [];
  const type = tree.$type ?? inheritedType;
  for (const [key, node] of Object.entries(tree)) {
    if (key.startsWith('$')) continue;
    if (node && typeof node === 'object' && '$value' in node) {
      const id = [...path, key].join('.');
      const ext = node.$extensions?.[EXT];
      if (!ext?.css) throw new Error(`tokens: ${id} names no CSS property`);
      const t = node.$type ?? type;
      if (!t) throw new Error(`tokens: ${id} has no $type`);
      out.push({
        id,
        group: path[0],
        css: ext.css,
        type: t,
        description: node.$description ?? '',
        light: cssValue(t, resolve(node.$value, trees)),
        dark: ext.dark === undefined ? undefined : cssValue(t, resolve(ext.dark, trees)),
        alias: typeof node.$value === 'string' && ALIAS.test(node.$value) ? node.$value.slice(1, -1) : undefined,
      });
    } else if (node && typeof node === 'object') {
      out.push(...flatten(node, trees, [...path, key], type));
    }
  }
  return out;
}

/**
 * Read the three tiers. `tree` is the semantic and component groups merged in
 * the semantic file's declared group order, so group descriptions and token
 * ids keep a stable shape.
 */
export function readTokens(sources = {}) {
  const read = (k) => JSON.parse(sources[k] ?? readFileSync(PATHS[k], 'utf8'));
  const primitive = read('primitive');
  const semantic = read('semantic');
  const component = read('component');
  const order = semantic.$extensions?.[EXT]?.order;
  if (!Array.isArray(order)) throw new Error('tokens: semantic.tokens.json declares no group order');
  const tree = {};
  for (const g of order) {
    const node = semantic[g] ?? component[g];
    if (!node) throw new Error(`tokens: group ${g} is in the order but in neither tier`);
    if (semantic[g] && component[g]) throw new Error(`tokens: group ${g} is in two tiers`);
    tree[g] = node;
  }
  for (const g of [...Object.keys(semantic), ...Object.keys(component)]) {
    if (!g.startsWith('$') && !order.includes(g)) throw new Error(`tokens: group ${g} is missing from the order`);
  }
  const trees = [primitive, tree];
  const tokens = flatten(tree, trees);
  const seen = new Set();
  for (const t of tokens) {
    if (seen.has(t.css)) throw new Error(`tokens: ${t.css} is declared twice`);
    seen.add(t.css);
  }
  return { tree, tokens, primitive, tailwind: semantic.$extensions?.[EXT]?.tailwind ?? {} };
}

function wrap(text, indent, width = 78) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length > width - indent.length - 3) { lines.push(line.trim()); line = w; } else line += ` ${w}`;
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

function comment(text, indent) {
  const lines = wrap(text, indent);
  if (lines.length === 1) return `${indent}/* ${lines[0]} */`;
  return [`${indent}/* ${lines[0]}`, ...lines.slice(1, -1).map((l) => `${indent}   ${l}`), `${indent}   ${lines[lines.length - 1]} */`].join('\n');
}

/** The `:root` and `.dark` blocks, as CSS. */
export function renderCss({ tree, tokens }) {
  const lines = [BEGIN, ':root {'];
  let group;
  for (const t of tokens) {
    if (t.group !== group) {
      if (group !== undefined) lines.push('');
      group = t.group;
      const d = tree[group]?.$description;
      if (d) lines.push(comment(d, '  '));
    }
    lines.push(`  ${t.css}: ${t.light};`);
  }
  lines.push('}', '', '.dark {');
  group = undefined;
  for (const t of tokens.filter((x) => x.dark !== undefined)) {
    if (t.group !== group) {
      if (group !== undefined) lines.push('');
      group = t.group;
    }
    lines.push(`  ${t.css}: ${t.dark};`);
  }
  lines.push('}', END);
  return lines.join('\n');
}

/** The TypeScript mirror: values as data, names as a type. */
export function renderTs({ tokens }) {
  const q = (s) => JSON.stringify(s);
  const rows = (pick) => tokens.map((t) => `    ${q(t.css)}: ${q(pick(t))},`).join('\n');
  return `/* eslint-disable */
// Generated from tokens/*.tokens.json by scripts/build-tokens.mjs — do not edit.
// \`npm run tokens\` regenerates it; test/tokens.test.ts fails when it is stale.

/** Every token's CSS custom property, in source order. */
export type TokenName =
${tokens.map((t) => `  | ${q(t.css)}`).join('\n')};

export type TokenType = ${[...new Set(tokens.map((t) => q(t.type)))].join(' | ')};

export interface TokenMeta {
  /** The token's path in the semantic or component tier, e.g. \`surface.canvas\`. */
  id: string;
  /** Its top-level group. */
  group: string;
  type: TokenType;
  description: string;
  /** False for a token that is the same in both themes (the terminal surface, radii, space). */
  themed: boolean;
}

export const TOKEN_META: Record<TokenName, TokenMeta> = {
${tokens.map((t) => `  ${q(t.css)}: { id: ${q(t.id)}, group: ${q(t.group)}, type: ${q(t.type)}, description: ${q(t.description)}, themed: ${t.dark !== undefined} },`).join('\n')}
};

/** Resolved values per theme. A theme-invariant token has the same value in both. */
export const TOKENS: Record<'light' | 'dark', Record<TokenName, string>> = {
  light: {
${rows((t) => t.light)}
  },
  dark: {
${rows((t) => t.dark ?? t.light)}
  },
};
`;
}

/**
 * The Tailwind 3 preset's colour layer. Each role goes through a `color-mix`
 * with Tailwind's `<alpha-value>`, so an opacity modifier (`bg-canvas/95`)
 * works; without a modifier the alpha is 1 and the colour is the token's.
 */
function presetColors(spec, names) {
  const out = {};
  for (const [key, v] of Object.entries(spec)) {
    if (typeof v === 'string') {
      if (!names.has(v)) throw new Error(`tailwind preset: colour ${key} names ${v}, which is not a token`);
      out[key] = `__A__${v}`;
    } else out[key] = presetColors(v, names);
  }
  return out;
}

function jsLiteral(value, indent = '  ') {
  const json = JSON.stringify(value, null, 2).split('\n').map((l, i) => (i ? indent + l : l)).join('\n');
  // `__A__--bg-canvas` → a(`--bg-canvas`)
  return json.replace(/"__A__(--[a-z0-9-]+)"/g, "a('$1')");
}

/** The Tailwind 3 preset, as a CommonJS module (loaded by Tailwind's config loader and by Node). */
export function renderPreset({ tokens, tailwind }) {
  const names = new Set(tokens.map((t) => t.css));
  const colors = presetColors(tailwind.colors ?? {}, names);
  const extend = { ...(tailwind.extend ?? {}), colors };
  for (const [k, v] of Object.entries(tailwind.extend ?? {})) {
    // Every `var(--x)` the preset names must be a token.
    for (const m of JSON.stringify(v).matchAll(/var\((--[a-z0-9-]+)\)/g)) {
      if (!names.has(m[1])) throw new Error(`tailwind preset: ${k} names ${m[1]}, which is not a token`);
    }
  }
  return `/* eslint-disable */
// Generated from tokens/*.tokens.json by scripts/build-tokens.mjs — do not edit.
// The Strata Tailwind 3 preset: \`presets: [require('@iluisa/strata/tailwind')]\`.
'use strict';
const fs = require('node:fs');
const path = require('node:path');

/** A themed token with opacity-modifier support. */
const a = (v) => \`color-mix(in srgb, var(\${v}) calc(<alpha-value> * 100%), transparent)\`;

/**
 * Deprecated since 0.3.0: import \`@iluisa/strata/styles.css\` (the kit's
 * compiled sheet) and drop this from \`content\`; it stays for 0.2.x apps
 * until 1.0.
 *
 * The kit's compiled modules. Tailwind does not merge a preset's \`content\`
 * into the consumer's, so a consumer spreads this into its own:
 * \`content: [...require('@iluisa/strata/tailwind').content, ...yourOwnGlobs]\`.
 * Without it every class only the kit spells is purged. In the package that is
 * \`dist/kit\`, built with non-ASCII class text kept as written
 * (\`before:content-['·']\`); in a checkout of the kit, its sources.
 */
const kit = path.join(__dirname, '..', 'kit');
const content = fs.existsSync(kit)
  ? [path.join(kit, '**', '*.js')]
  : [path.join(__dirname, '..', 'src', 'kit', '**', '*.{ts,tsx}')];

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ${JSON.stringify(tailwind.darkMode ?? 'class')},
  content,
  theme: {
    extend: ${jsLiteral(extend, '    ')},
  },
};
module.exports.content = content;
`;
}

/** The Tailwind 4 theme: the same roles as `@theme inline` variables. */
export function renderTheme({ tokens, tailwind }) {
  const names = new Set(tokens.map((t) => t.css));
  const lines = [
    '/* Generated from tokens/*.tokens.json by scripts/build-tokens.mjs — do not edit.',
    '   The Strata Tailwind 4 theme. A Tailwind 3.4 project uses the preset instead;',
    '   the v4 move is a consumer switch: `@import "tailwindcss"; @import',
    '   "@iluisa/strata/css"; @import "@iluisa/strata/css/theme.css";`. `inline` keeps each',
    '   utility pointing at the role variable, so `.dark` switches it, and v4 derives the',
    '   opacity modifier itself. */',
    '@theme inline {',
    '  --color-*: initial;',
    '  --color-transparent: transparent;',
    '  --color-current: currentColor;',
    '  --color-inherit: inherit;',
    // The kit draws `text-white` / `bg-white` (on the accent, on the scrim); v3 kept them from its defaults.
    '  --color-white: #fff;',
    '  --color-black: #000;',
  ];
  const walk = (spec, prefix) => {
    for (const [k, v] of Object.entries(spec)) {
      const name = k === 'DEFAULT' ? prefix : prefix ? `${prefix}-${k}` : k;
      if (typeof v === 'string') {
        if (!names.has(v)) throw new Error(`theme: ${name} names ${v}`);
        lines.push(`  --color-${name}: var(${v});`);
      } else walk(v, name);
    }
  };
  walk(tailwind.colors ?? {}, '');
  const ext = tailwind.extend ?? {};
  for (const [k, v] of Object.entries(ext.fontFamily ?? {})) lines.push(`  --font-${k}: ${v.join(', ')};`);
  for (const [k, v] of Object.entries(ext.fontSize ?? {})) {
    const [size, opts] = Array.isArray(v) ? v : [v, {}];
    lines.push(`  --text-${k}: ${size};`);
    if (opts.lineHeight) lines.push(`  --text-${k}--line-height: ${opts.lineHeight};`);
    if (opts.letterSpacing) lines.push(`  --text-${k}--letter-spacing: ${opts.letterSpacing};`);
  }
  for (const [k, v] of Object.entries(ext.borderRadius ?? {})) lines.push(k === 'DEFAULT' ? `  --radius: ${v};` : `  --radius-${k}: ${v};`);
  for (const [k, v] of Object.entries(ext.boxShadow ?? {})) lines.push(`  --shadow-${k}: ${v};`);
  for (const [k, v] of Object.entries(ext.spacing ?? {})) lines.push(`  --spacing-${k}: ${v};`);
  for (const [k, v] of Object.entries(ext.transitionTimingFunction ?? {})) lines.push(k === 'DEFAULT' ? `  --default-transition-timing-function: ${v};` : `  --ease-${k}: ${v};`);
  // v4 has no named-duration namespace: only the default (`transition` with no duration) is a theme variable.
  if (ext.transitionDuration?.DEFAULT) lines.push(`  --default-transition-duration: ${ext.transitionDuration.DEFAULT};`);
  for (const [k, v] of Object.entries(ext.animation ?? {})) lines.push(`  --animate-${k}: ${v};`);
  lines.push('');
  for (const [k, frames] of Object.entries(ext.keyframes ?? {})) {
    lines.push(`  @keyframes ${k} {`);
    for (const [at, decl] of Object.entries(frames)) {
      lines.push(`    ${at} { ${Object.entries(decl).map(([p, val]) => `${p.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}: ${val};`).join(' ')} }`);
    }
    lines.push('  }');
  }
  lines.push('}', '');
  return lines.join('\n');
}

/** A stylesheet with its token layer replaced by `block`. */
export function spliceCss(css, block) {
  const a = css.indexOf(BEGIN);
  const b = css.indexOf(END);
  if (a < 0 || b < a) throw new Error('css/strata.css has no @tokens:begin / @tokens:end markers');
  return css.slice(0, a) + block + css.slice(b + END.length);
}

/** The token layer currently in a stylesheet (any `@tokens:begin` marker). */
export function currentBlock(css) {
  const a = css.indexOf('/* @tokens:begin');
  const b = css.indexOf(END);
  if (a < 0 || b < a) return null;
  return css.slice(a, b + END.length);
}

/** `name → value` declarations of a token block, per theme, in order. */
export function declarations(block) {
  const take = (sel) => {
    const at = block.indexOf(`${sel} {`);
    if (at < 0) return [];
    const body = block.slice(at, block.indexOf('}', at));
    return [...body.matchAll(/^\s*(--[a-z0-9-]+)\s*:\s*([^;]+);/gm)].map((m) => [m[1], m[2].trim()]);
  };
  return { light: take(':root'), dark: take('.dark') };
}

export function outputs(parsed, css = readFileSync(PATHS.css, 'utf8')) {
  return {
    css: spliceCss(css, renderCss(parsed)),
    ts: renderTs(parsed),
    preset: renderPreset(parsed),
    theme: renderTheme(parsed),
  };
}

function main(argv) {
  const mode = argv.includes('--write') ? 'write' : argv.includes('--check') ? 'check' : null;
  if (!mode) {
    console.error('usage: node scripts/build-tokens.mjs --write | --check');
    return 2;
  }
  const parsed = readTokens();
  const next = outputs(parsed);
  const stale = [];
  for (const [k, text] of Object.entries(next)) {
    let cur = '';
    try { cur = readFileSync(PATHS[k], 'utf8'); } catch { /* first run */ }
    if (cur !== text) {
      stale.push(k);
      if (mode === 'write') writeFileSync(PATHS[k], text);
    }
  }
  if (mode === 'check') {
    if (stale.length) {
      console.error(`stale token outputs: ${stale.join(', ')} — run node scripts/build-tokens.mjs --write`);
      return 1;
    }
    console.log(`tokens: ${parsed.tokens.length} tokens, outputs current`);
    return 0;
  }
  console.log(`tokens: ${parsed.tokens.length} tokens; wrote ${stale.length ? stale.join(', ') : 'nothing (current)'}`);
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  process.exit(main(process.argv.slice(2)));
}
