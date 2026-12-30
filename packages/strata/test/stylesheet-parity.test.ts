// @vitest-environment jsdom
/**
 * The layered sheet draws what 0.2.x drew. For every specimen in the gallery,
 * every element, every property a rule sets on it, at 1280 and 390 wide, in
 * light and dark, the value that wins in `styles.css` (cascade layers ranked
 * before specificity) is the value that won in the single unlayered sheet a
 * 0.2.x consumer's Tailwind built (the preset over `dist/kit`, the recipes
 * safelisted). A rule moved into a layer where it loses what it used to win
 * shows up here (a `.dark` recipe under a utility, say).
 *
 * The plant moves one such recipe into `strata.components` and must fail.
 */
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { ENTRIES } from '../src/kit/gallery';
import { rulesFromCss } from '../src/rails/strataCascade';
import { decodeClass, mediaMatches, resolvedValue, safeMatches, type Rule } from '../src/rails/tailwindCascade';

const ROOT = join(__dirname, '..');
const DIST = join(ROOT, 'dist');
const require = createRequire(import.meta.url);

/** The classes of a selector's last compound (outside `:not()`/`:is()`/`:where()`/`:has()`): an element must carry them all. */
function lastClasses(sel: string): string[] {
  let depth = 0;
  let cut = 0;
  for (let i = 0; i < sel.length; i++) {
    const c = sel[i];
    if (c === '\\') { i++; continue; }
    if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (depth === 0 && (c === ' ' || c === '>' || c === '+' || c === '~')) cut = i + 1;
  }
  let last = sel.slice(cut);
  for (let prev = ''; prev !== last;) { prev = last; last = last.replace(/:(?:not|is|where|has)\((?:[^()\\]|\\.)*\)/g, ' '); }
  return [...last.matchAll(/\.((?:\\[0-9a-fA-F]{1,6}\s?|\\[^0-9a-fA-F]|[\w-])+)/g)].map((m) => decodeClass(m[1]));
}

type Keyed = { r: Rule; need: string[] }[];
const keyed = (rules: Rule[]): Keyed => rules.map((r) => ({ r, need: lastClasses(r.selector) }));
const candidates = (ks: Keyed, el: Element) => ks.filter(({ r, need }) => need.every((c) => el.classList.contains(c)) && safeMatches(el, r.selector)).map((k) => k.r);
const norm = (v: string | null) => v?.replace(/\s+/g, ' ') ?? null;

/** Every difference between the two sheets over the elements under `scope`, one example per distinct difference. */
function differences(oldK: Keyed, newK: Keyed, scope: Element): string[] {
  const out = new Map<string, string>();
  const els = [document.documentElement, document.body, ...scope.querySelectorAll('*')];
  for (const theme of ['', 'dark']) {
    document.documentElement.className = theme;
    for (const el of els) {
      const o = candidates(oldK, el);
      const n = candidates(newK, el);
      for (const width of [1280, 390]) {
        const props = new Set<string>();
        for (const r of [...o, ...n]) if (mediaMatches(r.media, width)) for (const d of r.decls) props.add(d.prop);
        for (const p of props) {
          const a = norm(resolvedValue(o, el, p, width));
          const b = norm(resolvedValue(n, el, p, width));
          if (a === b) continue;
          const key = `${p}|${a}|${b}`;
          if (!out.has(key)) out.set(key, `${p}: ${a} -> ${b} on <${el.tagName.toLowerCase()} class="${el.getAttribute('class') ?? ''}"> [${el.closest('[data-entry]')?.getAttribute('data-entry')}, ${width}, ${theme || 'light'}]`);
        }
      }
    }
  }
  document.documentElement.className = '';
  return [...out.values()];
}

let oldK: Keyed;
let layered: string;

beforeAll(async () => {
  if (!existsSync(join(DIST, 'css', 'styles.css'))) throw new Error('build first: npm run build');
  layered = readFileSync(join(DIST, 'css', 'styles.css'), 'utf8');
  const { recipes } = JSON.parse(readFileSync(join(DIST, 'css', 'classes.json'), 'utf8'));
  // The 0.2.x consumer's sheet: one unlayered Tailwind 3 build, preflight on.
  const postcss = require('postcss');
  const tailwind = require('tailwindcss');
  const preset = require(join(DIST, 'tailwind', 'preset.cjs'));
  const strataCss = readFileSync(join(DIST, 'css', 'strata.css'), 'utf8');
  const old = await postcss([tailwind({ presets: [preset], content: [join(DIST, 'kit', '**', '*.js')], safelist: recipes })])
    .process(`${strataCss}\n@tailwind base;\n@tailwind components;\n@tailwind utilities;\n`, { from: undefined });
  oldK = keyed(await rulesFromCss(old.css));
  const html: string[] = [];
  for (const e of ENTRIES) {
    for (const s of e.specimens) {
      html.push(`<section data-entry="${e.name} / ${s.label}">${renderToStaticMarkup(s.node as never)}</section>`);
    }
  }
  document.body.innerHTML = html.join('');
}, 60_000);

describe('styles.css and the 0.2.x sheet', () => {
  it('resolve the same value for every property on every gallery element, light and dark, wide and narrow', async () => {
    expect(document.body.querySelectorAll('*').length).toBeGreaterThan(1000);
    expect(differences(oldK, keyed(await rulesFromCss(layered)), document.body)).toEqual([]);
  }, 120_000);

  it('the plant: a recipe that outranks a utility, moved into strata.components, is caught', async () => {
    const rule = '.dark [data-skeleton-bar] { background-color: var(--fill-open); }';
    expect(layered).toContain(rule);
    const plant = layered.replace(rule, '').replace('@layer strata.components {', `@layer strata.components {\n  ${rule}`);
    const scope = [...document.querySelectorAll('[data-entry]')].find((s) => s.querySelector('[data-skeleton-bar].bg-neutral-bg'));
    expect(scope, 'a gallery specimen draws a skeleton bar').toBeTruthy();
    const found = differences(oldK, keyed(await rulesFromCss(plant)), scope!);
    expect(found.some((d) => d.startsWith('background-color: var(--fill-open) ->'))).toBe(true);
  }, 60_000);
});
