/**
 * The dictation parts are plain CSS on the tokens:
 *
 *  - every `strata-dict*` class their markup names has a rule in `Dictation.css`,
 *    and every rule there is for a class the markup draws;
 *  - the CSS reads only tokens the kit defines, and no green (green is status);
 *  - their sources (comments included) generate no Tailwind class the rest of
 *    the kit does not already generate.
 */
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..', '..', '..');
const KIT = join(ROOT, 'src', 'kit');
const HERE = join(KIT, 'dictation');
const require = createRequire(import.meta.url);
const SOURCES = readdirSync(HERE).filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f));
const read = (f: string) => readFileSync(join(HERE, f), 'utf8');
const CSS = read('Dictation.css');
const classesIn = (text: string) => new Set(text.match(/(?<![\w-])strata-dict(?:-[a-z0-9]+)*(?:__[a-z0-9-]+)?/g) ?? []);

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

const restOfKit = () => walk(KIT)
  .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$|\.d\.ts$/.test(f) && !f.startsWith(`${HERE}/`))
  .map((f) => ({ raw: readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''), extension: 'tsx' }));

async function added(extra: string[] = []): Promise<string[]> {
  const base = await selectors(restOfKit());
  const ours = await selectors([...SOURCES.map((f) => ({ raw: read(f), extension: 'tsx' })), ...extra.map((raw) => ({ raw, extension: 'tsx' }))]);
  return [...ours].filter((s) => !base.has(s));
}

describe('the dictation parts are plain CSS', () => {
  it('every strata-dict class in the markup has a rule', () => {
    const css = classesIn(CSS);
    const missing = SOURCES.flatMap((f) => [...classesIn(read(f))].filter((c) => !css.has(c)).map((c) => `${f}: ${c}`));
    expect(missing).toEqual([]);
  });

  it('every rule is for a class the markup draws (no dead CSS)', () => {
    const tsx = new Set(SOURCES.flatMap((f) => [...classesIn(read(f))]));
    expect([...classesIn(CSS)].filter((c) => !tsx.has(c))).toEqual([]);
  });

  it('reads only kit tokens, never a green, and no Tailwind directives', () => {
    const kitCss = readFileSync(join(ROOT, 'css', 'strata.css'), 'utf8');
    const defined = new Set([...kitCss.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
    const bad: string[] = [];
    for (const [, v] of CSS.matchAll(/var\((--[a-z0-9-]+)/g)) if (!v.startsWith('--strata-') && !defined.has(v)) bad.push(`${v} is not a kit token`);
    for (const g of ['--chart-3', '--chart-8', '--tone-success', '--success']) if (CSS.includes(g)) bad.push(`${g} (green is status)`);
    if (/@apply|@tailwind|@layer/.test(CSS)) bad.push('a Tailwind directive');
    expect(bad).toEqual([]);
  });

  it('the sources (comments included) add no Tailwind class to a consumer\'s build', async () => {
    expect(await added()).toEqual([]);
  }, 60_000);

  it('planted regression: a utility class in a doc comment is caught', async () => {
    const planted = ['row', 'span', 'full'].join('-');
    expect((await added([`/** Draw it with \`${planted}\`. */`])).length).toBeGreaterThan(0);
  }, 60_000);
});
