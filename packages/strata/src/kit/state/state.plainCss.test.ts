/**
 * The state entry's drawn parts are plain CSS (`state.css`): every
 * `strata-*` class the markup names has a rule, no dead rules, only kit
 * tokens and no green, and its sources (comments included) add no Tailwind
 * utility to a consumer's build. A planted utility, assembled at run time so
 * this file names none, must be caught.
 */
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..', '..', '..');
const KIT = join(ROOT, 'src', 'kit');
const HERE = join(KIT, 'state');
const require = createRequire(import.meta.url);
const sources = readdirSync(HERE).filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f));
const read = (f: string) => readFileSync(join(HERE, f), 'utf8');
const classesIn = (text: string) => new Set(text.match(/strata-[a-z0-9]+(?:__[a-z0-9-]+|--[a-z0-9-]+)*/g) ?? []);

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
  const ours = await selectors([...sources.map((f) => ({ raw: read(f), extension: 'tsx' })), ...extra.map((raw) => ({ raw, extension: 'tsx' }))]);
  return [...ours].filter((s) => !base.has(s));
}

describe('kit/state is plain CSS', () => {
  const markup = new Set(sources.flatMap((f) => [...classesIn(read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''))]));
  const css = classesIn(read('state.css'));

  it('every strata-* class in the markup has a rule, and every rule is drawn', () => {
    expect([...markup].filter((c) => !css.has(c))).toEqual([]);
    expect([...css].filter((c) => !markup.has(c))).toEqual([]);
  });

  it('the CSS reads only kit tokens, never a green, and no Tailwind directives', () => {
    const kitCss = readFileSync(join(ROOT, 'css', 'strata.css'), 'utf8');
    const defined = new Set([...kitCss.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
    const text = read('state.css');
    const bad: string[] = [];
    for (const [, v] of text.matchAll(/var\((--[a-z0-9-]+)/g)) if (!defined.has(v)) bad.push(`${v} is not a kit token`);
    for (const g of ['--chart-3', '--chart-8', '--tone-success', '--success']) if (text.includes(g)) bad.push(`${g} (green is status)`);
    if (/@apply|@tailwind|@layer/.test(text)) bad.push('a Tailwind directive');
    expect(bad).toEqual([]);
  });

  it('the sources (comments included) add no Tailwind class to a consumer\'s build', async () => {
    expect(await added()).toEqual([]);
  }, 60_000);

  it('planted regression: a utility class in a doc comment is caught', async () => {
    const planted = ['col', 'span', 'full'].join('-');
    expect((await added([`/** Draw it with \`${planted}\`. */`])).length).toBeGreaterThan(0);
  }, 60_000);
});
