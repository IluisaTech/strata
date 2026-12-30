/**
 * The lane SC components (batch 1: Timestamp, NumberInput, Kbd, Avatar,
 * Breadcrumbs, CommandPalette; batch 2: Image, AppFrame, Markdown; then
 * MarkdownEditor) are born in plain CSS:
 *
 *  - Every `strata-*` class their markup names has a rule in their CSS;
 *  - Their CSS reads only tokens the kit defines, and no green (green is
 *    status);
 *  - Their sources generate no Tailwind class that the rest of the kit does not
 *    already generate, so shipping them adds no utility CSS to a consumer's
 *    build.
 *
 * A planted utility class, assembled at run time so this file names none, must
 * be caught.
 */
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..', '..');
const KIT = join(ROOT, 'src', 'kit');
const require = createRequire(import.meta.url);
const NAMES = ['Timestamp', 'NumberInput', 'Kbd', 'Avatar', 'Breadcrumbs', 'CommandPalette', 'Image', 'AppFrame', 'markdown', 'markdown-editor/MarkdownEditor'];
/** Tokens requested from the kit owner and not yet defined, read with a fallback until they land. None today. */
const REQUESTED = new Set<string>();
const read = (f: string) => readFileSync(join(KIT, f), 'utf8');
const mine = NAMES.flatMap((n) => [`${n}.tsx`, `${n}.css`, `${n}.docs.ts`]);

const classesIn = (text: string) => new Set(text.match(/strata-[a-z0-9]+(?:__[a-z0-9-]+|--[a-z0-9-]+)*/g) ?? []);

/** Every rule selector Tailwind generates for `content`. */
async function selectors(content: { raw: string; extension: string }[]): Promise<Set<string>> {
  const postcss = require('postcss');
  const tailwind = require('tailwindcss');
  const preset = require(join(ROOT, 'tailwind', 'preset.cjs'));
  const out = await postcss([tailwind({ presets: [preset], content, corePlugins: { preflight: false } })])
    .process('@tailwind components; @tailwind utilities;', { from: undefined });
  const found = new Set<string>();
  out.root.walkRules((r: { selector: string }) => { found.add(r.selector); });
  return found;
}

const walk = (d: string): string[] => readdirSync(d).flatMap((n) => {
  const p = join(d, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

/** What the rest of the kit already generates (its sources as code, as the preset-content test reads them). */
const restOfKit = () => walk(KIT)
  .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$|\.d\.ts$/.test(f) && !NAMES.some((n) => f.endsWith(`/${n}.tsx`) || f.endsWith(`/${n}.docs.ts`)))
  .map((f) => ({ raw: readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''), extension: 'tsx' }));

/** Selectors these sources add over the rest of the kit (raw text: comments count). */
async function added(extra: string[] = []): Promise<string[]> {
  const base = await selectors(restOfKit());
  const ours = await selectors([...NAMES.flatMap((n) => [`${n}.tsx`, `${n}.docs.ts`]).map((f) => ({ raw: read(f), extension: 'tsx' })), ...extra.map((raw) => ({ raw, extension: 'tsx' }))]);
  return [...ours].filter((s) => !base.has(s));
}

describe('batch-1 components are plain CSS', () => {
  it('every strata-* class in the markup has a rule in the CSS', () => {
    const css = new Set(NAMES.flatMap((n) => [...classesIn(read(`${n}.css`))]));
    const missing = NAMES.flatMap((n) => [...classesIn(read(`${n}.tsx`))].filter((c) => !css.has(c)).map((c) => `${n}.tsx: ${c}`));
    expect(missing).toEqual([]);
  });

  it('every rule in the CSS is for a class the markup draws (no dead CSS)', () => {
    const tsx = new Set(NAMES.flatMap((n) => [...classesIn(read(`${n}.tsx`))]));
    const dead = NAMES.flatMap((n) => [...classesIn(read(`${n}.css`))].filter((c) => !tsx.has(c)).map((c) => `${n}.css: ${c}`));
    expect(dead).toEqual([]);
  });

  it('the CSS reads only kit tokens (its own --strata-* aside), never a green, and no Tailwind directives', () => {
    const kitCss = readFileSync(join(ROOT, 'css', 'strata.css'), 'utf8');
    const defined = new Set([...kitCss.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
    const bad: string[] = [];
    for (const n of NAMES) {
      const css = read(`${n}.css`);
      for (const [, v] of css.matchAll(/var\((--[a-z0-9-]+)/g)) if (!v.startsWith('--strata-') && !defined.has(v) && !REQUESTED.has(v)) bad.push(`${n}.css: ${v} is not a kit token`);
      for (const g of ['--chart-3', '--chart-8', '--tone-success', '--success']) if (css.includes(g)) bad.push(`${n}.css: ${g} (green is status)`);
      if (/@apply|@tailwind|@layer/.test(css)) bad.push(`${n}.css: a Tailwind directive`);
    }
    expect(bad).toEqual([]);
  });

  it('the sources (comments included) add no Tailwind class to a consumer\'s build', async () => {
    expect(await added()).toEqual([]);
  }, 60_000);

  it('planted regression: a utility class in a doc comment is caught', async () => {
    // Assembled at run time, so this file never names it.
    const planted = ['row', 'span', 'full'].join('-');
    const found = await added([`/** Draw it with \`${planted}\`. */`]);
    expect(found.length).toBeGreaterThan(0);
  }, 60_000);

  it('these files exist', () => {
    for (const f of mine) expect(read(f).length).toBeGreaterThan(0);
  });
});
