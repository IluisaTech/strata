/**
 * The preset's `content` scans the built `dist/kit` modules. These must yield
 * the same Tailwind classes as the kit's sources, non-ASCII class text
 * included (`before:content-['·']`), or a consumer's build purges a class
 * the kit draws.
 */
import { createRequire } from 'node:module';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..');
const require = createRequire(import.meta.url);

/** Every rule selector Tailwind generates for `content`. */
async function selectors(content: (string | { raw: string; extension: string })[]): Promise<Set<string>> {
  const postcss = require('postcss');
  const tailwind = require('tailwindcss');
  const preset = require(join(ROOT, 'dist', 'tailwind', 'preset.cjs'));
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

/** The kit's sources as code: comments name classes the kit does not draw (and the build drops them). */
const sourcesAsCode = () => walk(join(ROOT, 'src', 'kit'))
  .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$|\.d\.ts$/.test(f))
  .map((f) => ({ raw: readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''), extension: 'tsx' }));

describe('the Tailwind preset content', () => {
  it('points at dist/kit in the package', () => {
    if (!existsSync(join(ROOT, 'dist', 'kit', 'index.js'))) throw new Error('build first: npm run build');
    const preset = require(join(ROOT, 'dist', 'tailwind', 'preset.cjs'));
    expect(preset.content).toEqual([join(ROOT, 'dist', 'kit', '**', '*.js')]);
  });

  it('yields every class the kit sources yield, the non-ASCII ones included', async () => {
    const fromDist = await selectors([join(ROOT, 'dist', 'kit', '**', '*.js')]);
    const fromSrc = await selectors(sourcesAsCode());
    const missing = [...fromSrc].filter((s) => !fromDist.has(s));
    expect(missing).toEqual([]);
    expect([...fromDist].some((s) => s.includes(String.raw`\'\B7\'`))).toBe(true);
  }, 60_000);

  /**
   * Classes a source names only in prose: a wrong example, an approximation, a
   * caller's class the kit reads. Each is drawn by no kit component, so the
   * build may drop it with the comment. Anything else a comment names must also
   * be spelled in code, or a consumer's CSS loses it.
   */
  const PROSE_ONLY = [
    '.z-\\[N\\]', // layers.ts: the shape of a z class, as a pattern
    '.order-1', // Surfaces.tsx: the code draws sm:order-1
    '.-ml-1', // SectionDisclosure.tsx: the code draws -ml-[min(0.3077em,0.25rem)]
    '.h-auto', // Button.tsx: a caller's class the button reads
    '.bg-red-600', // Button.tsx: a wrong example
    '.text-red-600', // InlineError.tsx: a wrong example
    '.p-8', // the app frame in a doc example, the app's class
  ];

  it('yields every class the kit sources name, comments included, but prose-only names', async () => {
    const fromDist = await selectors([join(ROOT, 'dist', 'kit', '**', '*.js')]);
    const raw = walk(join(ROOT, 'src', 'kit'))
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$|\.d\.ts$/.test(f))
      .map((f) => ({ raw: readFileSync(f, 'utf8'), extension: 'tsx' }));
    const fromSrc = await selectors(raw);
    const missing = [...fromSrc].filter((s) => !fromDist.has(s) && !PROSE_ONLY.includes(s));
    expect(missing).toEqual([]);
    // The rewritten disabled look and the menu's minimum widths are in the dist CSS.
    for (const s of ['.aria-disabled\\:cursor-not-allowed[aria-disabled="true"]', '.min-w-56']) expect([...fromDist], s).toContain(s);
  }, 60_000);
});
