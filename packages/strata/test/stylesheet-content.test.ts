/**
 * The compiled sheet (`@iluisa/strata/styles.css`) carries every rule the kit
 * draws, so a consumer that imports it and scans nothing loses nothing:
 *
 *   - every class the kit's sources yield (comments stripped), the non-ASCII
 *     ones included (`before:content-['·']`);
 *   - every recipe in `strata.css`, named by a consumer's source or not (F5:
 *     Tailwind 3 purged a recipe that no scanned file named);
 *   - the cascade layers, declared once, in order, and nothing unlayered;
 *   - `classes.json` names exactly the classes of the sheet.
 *
 * Each guard is also run on a sheet built from a planted input and must fail.
 */
import { createRequire } from 'node:module';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..');
const DIST = join(ROOT, 'dist');
const require = createRequire(import.meta.url);

type Styles = { css: string; version: string; classes: string[]; recipes: string[] };
type Content = (string | { raw: string; extension: string })[];

const walk = (d: string): string[] => readdirSync(d).flatMap((n) => {
  const p = join(d, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

/** The kit's sources as code: comments name classes the kit does not draw. */
const sourcesAsCode = (): Content => walk(join(ROOT, 'src', 'kit'))
  .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$|\.d\.ts$/.test(f))
  .map((f) => ({ raw: readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''), extension: 'tsx' }));

/** Every selector Tailwind generates for `content` with the preset (the 0.2.x consumer's build). */
async function selectorsFor(content: Content): Promise<string[]> {
  const postcss = require('postcss');
  const tailwind = require('tailwindcss');
  const preset = require(join(DIST, 'tailwind', 'preset.cjs'));
  const out = await postcss([tailwind({ presets: [preset], content, corePlugins: { preflight: false } })])
    .process('@tailwind components; @tailwind utilities;', { from: undefined });
  const found = new Set<string>();
  out.root.walkRules((r: { selectors: string[]; parent?: { type: string; name?: string } }) => {
    // Keyframe steps are not selectors.
    if (r.parent?.type === 'atrule' && /keyframes$/.test(r.parent.name ?? '')) return;
    for (const s of r.selectors) found.add(normSel(s));
  });
  return [...found];
}

/** One selector, spaced the one way (`a>b` and `a > b` are the same selector). */
const normSel = (s: string) => s.replace(/([^\\\s])\s*([>+~])\s*/g, '$1 $2 ').replace(/\s+/g, ' ').trim();

/** Every selector in a sheet, one per entry of each rule's selector list. */
function selectorsOf(css: string): Set<string> {
  const postcss = require('postcss');
  const found = new Set<string>();
  postcss.parse(css).walkRules((r: { selectors: string[] }) => { for (const s of r.selectors) found.add(normSel(s)); });
  return found;
}

/** The guards, on any built sheet: each returns what is wrong, empty when nothing is. */
async function missingSourceClasses(sheet: string, content: Content): Promise<string[]> {
  const have = selectorsOf(sheet);
  return (await selectorsFor(content)).filter((s) => !have.has(s));
}
function missingRecipes(sheet: string, strataCss: string, recipes: string[]): string[] {
  const have = selectorsOf(sheet);
  const postcss = require('postcss');
  const want = new Set<string>();
  postcss.parse(strataCss).walkAtRules('layer', (at: { params: string; walkRules: (f: (r: { selectors: string[] }) => void) => void }) => {
    if (!/^(components|utilities)$/.test(at.params.trim())) return;
    at.walkRules((r) => { for (const s of r.selectors) if (recipes.some((c) => s.includes(`.${c}`))) want.add(normSel(s)); });
  });
  return [...want].filter((s) => !have.has(s));
}
function layerFaults(sheet: string): string[] {
  const postcss = require('postcss');
  const root = postcss.parse(sheet);
  const faults: string[] = [];
  const statements = root.nodes.filter((n: { type: string; name?: string; nodes?: unknown }) => n.type === 'atrule' && n.name === 'layer' && !n.nodes);
  if (statements.length !== 1 || statements[0].params !== 'strata.reset, strata.tokens, strata.base, strata.components, strata.utilities') {
    faults.push(`layer statement: ${statements.map((s: { params: string }) => s.params).join(' | ') || 'none'}`);
  }
  if (root.nodes.indexOf(statements[0]) !== root.nodes.findIndex((n: { type: string }) => n.type !== 'comment')) faults.push('the layer statement is not first');
  for (const n of root.nodes) {
    if (n.type === 'comment' || n === statements[0]) continue;
    if (n.type !== 'atrule' || n.name !== 'layer' || !/^strata\.(reset|tokens|base|components|utilities)$/.test(n.params)) faults.push(`unlayered: ${n.type === 'rule' ? n.selector : `@${n.name} ${n.params}`}`);
  }
  return faults;
}

let built: Styles;
let strataCss: string;

beforeAll(async () => {
  if (!existsSync(join(DIST, 'css', 'styles.css'))) throw new Error('build first: npm run build');
  const json = JSON.parse(readFileSync(join(DIST, 'css', 'classes.json'), 'utf8'));
  built = { css: readFileSync(join(DIST, 'css', 'styles.css'), 'utf8'), ...json };
  strataCss = readFileSync(join(DIST, 'css', 'strata.css'), 'utf8');
});

describe('styles.css carries every rule the kit draws', () => {
  it('every class the kit sources yield, the non-ASCII ones included', async () => {
    expect(await missingSourceClasses(built.css, sourcesAsCode())).toEqual([]);
    const have = selectorsOf(built.css);
    expect([...have].some((s) => s.includes(String.raw`\'\B7\'`)), 'before:content-[\'·\']').toBe(true);
    for (const s of ['.aria-disabled\\:cursor-not-allowed[aria-disabled="true"]', '.min-w-56']) expect([...have], s).toContain(s);
  }, 60_000);

  it('every recipe in strata.css, named by a consumer or not (F5)', () => {
    expect(built.recipes.length).toBeGreaterThan(20);
    for (const c of ['page-content-read', 'sheet-out']) expect(built.recipes).toContain(c);
    expect(missingRecipes(built.css, strataCss, built.recipes)).toEqual([]);
  });

  it('is in the strata.* layers, declared once and first, and nothing is unlayered', () => {
    expect(layerFaults(built.css)).toEqual([]);
    expect(built.css).toMatch(/^\/\*! @iluisa\/strata \S+ styles\.css/);
  });

  it('classes.json names exactly the classes of the sheet, with the package version', async () => {
    const { classesOf } = await import('../scripts/build-styles.mjs');
    const fromSheet = new Set<string>();
    for (const s of selectorsOf(built.css)) for (const c of classesOf(s)) fromSheet.add(c);
    expect(built.classes).toEqual([...fromSheet].sort());
    expect(built.version).toBe(JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version);
  });
});

describe('Get started draws without Tailwind', () => {
  it('every class the setup snippets print is in styles.css (the app frame\'s gutter included)', async () => {
    const { snippetClasses } = await import('../scripts/build-styles.mjs');
    const used = snippetClasses(readFileSync(join(ROOT, 'scripts', 'setup-snippets.mjs'), 'utf8'));
    expect(used).toContain(['p', '8'].join('-'));
    expect(used.filter((c: string) => !built.classes.includes(c))).toEqual([]);
  });

  it('the plant: a sheet built from the kit alone lacks the gutter', async () => {
    const { snippetClasses } = await import('../scripts/build-styles.mjs');
    const used = snippetClasses(readFileSync(join(ROOT, 'scripts', 'setup-snippets.mjs'), 'utf8'));
    const { compileStyles } = await import('../scripts/build-styles.mjs');
    const preset = require(join(DIST, 'tailwind', 'preset.cjs'));
    const kitOnly = await compileStyles({ css: strataCss, preset, content: [join(DIST, 'kit', '**', '*.js')] });
    expect(used.filter((c: string) => !kitOnly.classes.includes(c))).toEqual([['p', '8'].join('-')]);
  }, 60_000);
});

/** The selectors in one `@layer` block of a compiled sheet. */
function layerSelectors(sheet: string, layer: string): Set<string> {
  const postcss = require('postcss');
  const out = new Set<string>();
  postcss.parse(sheet).walkAtRules('layer', (r: { params: string; nodes?: unknown[]; walkRules: (f: (x: { selectors: string[] }) => void) => void }) => {
    if (r.params === layer && r.nodes) r.walkRules((x) => { for (const sel of x.selectors) out.add(normSel(sel)); });
  });
  return out;
}

/** The selectors of the component sheets beside their component (`src/kit/**` `*.css`, the map's aside). */
async function sheetSelectors(): Promise<string[]> {
  const { kitSheets } = await import('../scripts/build-styles.mjs');
  // A keyframe's `from` / `to` / `50%` is not a selector of the sheet's.
  return [...selectorsOf(kitSheets(ROOT))].filter((s) => !/^(from|to|[\d.]+%)$/.test(s));
}

/** Sheet selectors missing from `strata.components` of a compiled sheet, or found in another layer. */
function sheetFaults(sheet: string, wanted: string[]): string[] {
  const comps = layerSelectors(sheet, 'strata.components');
  const elsewhere = new Set(['strata.reset', 'strata.tokens', 'strata.base', 'strata.utilities'].flatMap((l) => [...layerSelectors(sheet, l)]));
  return wanted.flatMap((s) => [...(comps.has(s) ? [] : [`missing: ${s}`]), ...(elsewhere.has(s) ? [`outside strata.components: ${s}`] : [])]);
}

describe('the component sheets born in plain CSS reach both paths', () => {
  it('every rule of every sheet is in strata.components of styles.css, the map\'s excepted', async () => {
    const wanted = await sheetSelectors();
    expect(wanted.length).toBeGreaterThan(20);
    for (const s of ['.strata-kbd', '.s-date-field']) expect(wanted, s).toContain(s);
    expect(sheetFaults(built.css, wanted)).toEqual([]);
    expect([...selectorsOf(built.css)].some((s) => /maplibregl|\.s-geomap/.test(s)), 'the map sheet ships as css/geomap.css only').toBe(false);
  });

  it('and unlayered in the shipped strata.css (the adapter path), so a Tailwind app keeps every rule', async () => {
    const wanted = await sheetSelectors();
    const postcss = require('postcss');
    const top = new Set<string>();
    const walkTop = (nodes: { type: string; name?: string; selectors?: string[]; nodes?: unknown[] }[]) => {
      for (const n of nodes) {
        if (n.type === 'rule' && n.selectors) for (const sel of n.selectors) top.add(normSel(sel));
        // `@media` and the like are walked; a `@layer` block is not unlayered.
        else if (n.type === 'atrule' && n.name !== 'layer' && n.nodes) walkTop(n.nodes as typeof nodes);
      }
    };
    walkTop(postcss.parse(strataCss).nodes);
    expect(wanted.filter((s) => !top.has(s))).toEqual([]);
  });

  it('the plant: a strata.css without the marker puts the sheets ahead of the utilities, not in components', async () => {
    const { compileStyles, KIT_SHEETS_MARK } = await import('../scripts/build-styles.mjs');
    const preset = require(join(DIST, 'tailwind', 'preset.cjs'));
    const planted = await compileStyles({ css: strataCss.replace(`/*${KIT_SHEETS_MARK}*/`, ''), preset, content: [join(DIST, 'kit', '**', '*.js')] });
    expect(sheetFaults(planted.css, await sheetSelectors()).length).toBeGreaterThan(0);
  }, 60_000);
});

describe('the guards fail on a planted sheet', () => {
  it('a class the sources draw but the sheet lacks', async () => {
    const plant = built.css.replace(/\n\s*\.min-w-56 \{[^}]*\}/, '');
    expect(plant).not.toBe(built.css);
    expect(await missingSourceClasses(plant, sourcesAsCode())).toContain('.min-w-56');
  }, 60_000);

  it('a source class the build did not see (a sheet compiled without one kit module)', async () => {
    const { compileStyles } = await import('../scripts/build-styles.mjs');
    const preset = require(join(DIST, 'tailwind', 'preset.cjs'));
    // The sheet from content that lacks a planted module's class.
    const planted = await compileStyles({ css: strataCss, preset, content: [{ raw: '<div class="flex">', extension: 'html' }] });
    const missing = await missingSourceClasses(planted.css, [{ raw: 'className="flex gap-[13px]"', extension: 'tsx' }]);
    expect(missing).toEqual(['.gap-\\[13px\\]']);
  }, 60_000);

  it('a recipe the sheet lacks', () => {
    const plant = built.css.replace(/\.sheet-out\b/g, '.sheet-outx');
    expect(missingRecipes(plant, strataCss, built.recipes).length).toBeGreaterThan(0);
  });

  it('an unlayered rule, a reordered or missing layer statement', () => {
    expect(layerFaults(`${built.css}\n.planted { color: red }\n`)).toContain('unlayered: .planted');
    expect(layerFaults(built.css.replace('strata.reset, strata.tokens', 'strata.tokens, strata.reset')).length).toBeGreaterThan(0);
    expect(layerFaults(built.css.replace(/^@layer [^{;]+;\n/m, '')).length).toBeGreaterThan(0);
  });
});

/** The colour names the sheet's utilities use (`bg-white`, `hover:text-ink/60` → `white`, `ink`) that the preset resolves as colours. */
function coloursUsed(classes: string[]): string[] {
  const resolveConfig = require('tailwindcss/resolveConfig');
  const preset = require(join(DIST, 'tailwind', 'preset.cjs'));
  const flat = (o: Record<string, unknown>, pre = ''): string[] => Object.entries(o).flatMap(([k, v]) => {
    const name = k === 'DEFAULT' ? pre : pre ? `${pre}-${k}` : k;
    return v && typeof v === 'object' ? flat(v as Record<string, unknown>, name) : [name];
  });
  const colours = new Set(flat(resolveConfig({ presets: [preset], content: ['x'] }).theme.colors));
  const out = new Set<string>();
  const UTIL = /^(?:[^:]+:)*!?-?(?:bg|text|border(?:-[xytrblse])?|fill|stroke|ring-offset|ring|outline|from|via|to|divide|decoration|shadow|accent|caret|placeholder)-(.+?)(?:\/[\d.]+)?$/;
  for (const c of classes) {
    const m = UTIL.exec(c);
    if (m && colours.has(m[1])) out.add(m[1]);
  }
  return [...out].sort();
}
const missingFromTheme = (theme: string, used: string[]) => used.filter((n) => !['transparent', 'current', 'inherit'].includes(n) && !theme.includes(`--color-${n}:`));

describe('the Tailwind 4 theme declares every colour the kit draws (F8)', () => {
  it('white and black included', () => {
    const used = coloursUsed(built.classes);
    expect(used).toEqual(expect.arrayContaining(['white', 'canvas']));
    expect(missingFromTheme(readFileSync(join(DIST, 'css', 'theme.css'), 'utf8'), used)).toEqual([]);
  });
  it('the plant: a theme without --color-white is caught', () => {
    const theme = readFileSync(join(DIST, 'css', 'theme.css'), 'utf8').replace(/^\s*--color-white:.*$/m, '');
    expect(missingFromTheme(theme, coloursUsed(built.classes))).toEqual(['white']);
  });
});
