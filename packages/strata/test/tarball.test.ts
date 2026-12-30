/**
 * The published package, scanned as the tarball a consumer installs: `npm
 * pack` (no prepack; the gate has just built `dist/`), extracted to a temp
 * directory, and every text file in it read line by line with `findLeak`.
 * The other leak tests read the sources the build cleans; this one reads what
 * the build and `files` actually ship, so a new directory in `files`, a
 * generated file or an uncleaned copy cannot slip through.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findLeak } from '../scripts/public-comments.mjs';
import { kitSheets } from '../scripts/build-styles.mjs';

const ROOT = join(__dirname, '..');
const walk = (d: string): string[] => readdirSync(d).flatMap((n) => {
  const p = join(d, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

let work = '';
let pkg = '';

beforeAll(() => {
  if (!existsSync(join(ROOT, 'dist', 'kit', 'index.js'))) throw new Error('build first: npm run build (the tarball test packs dist/)');
  work = mkdtempSync(join(tmpdir(), 'strata-pack-'));
  const out = execFileSync('npm', ['pack', '--ignore-scripts', '--json', '--pack-destination', work], { cwd: ROOT, encoding: 'utf8' });
  const [{ filename }] = JSON.parse(out) as { filename: string }[];
  execFileSync('tar', ['-xzf', join(work, filename), '-C', work]);
  pkg = join(work, 'package');
}, 120_000);

afterAll(() => { if (work) rmSync(work, { recursive: true, force: true }); });

describe('the packed tarball', () => {
  it('has no internal words in any file (findLeak)', () => {
    const hits: string[] = [];
    for (const f of walk(pkg)) {
      if (/\.(png|jpe?g|gif|webp|woff2?|ttf|ico|pmtiles)$/.test(f)) continue;
      readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
        const m = findLeak(line);
        if (m) hits.push(`${f.slice(pkg.length + 1)}:${i + 1}: [${m}] ${line.trim().slice(0, 100)}`);
      });
    }
    expect(hits).toEqual([]);
  });

  it('ships nothing outside dist/ but the docs, and every export resolves inside it', () => {
    const top = readdirSync(pkg).sort();
    expect(top.filter((n) => !['dist', 'assets', 'llms', 'skills', 'package.json', 'LICENSE', 'NOTICE'].includes(n) && !/\.(md|txt)$/.test(n))).toEqual([]);
    // assets/ carries the world basemap and nothing else.
    expect(readdirSync(join(pkg, 'assets'))).toEqual(['basemap-world.pmtiles']);
    const { exports } = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8')) as { exports: Record<string, string | Record<string, string> | null> };
    const missing: string[] = [];
    for (const [key, target] of Object.entries(exports)) {
      if (target === null) continue; // a closed path (`./kit/internal/*`): nothing to resolve
      for (const t of typeof target === 'string' ? [target] : Object.values(target)) {
        if (t.includes('*')) {
          const dir = join(pkg, t.slice(0, t.indexOf('*')));
          if (!existsSync(dir)) missing.push(`${key} → ${t}`);
        } else if (!existsSync(join(pkg, t))) missing.push(`${key} → ${t}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('cleans comments only: the shipped stylesheets and rails are the sources\' code', () => {
    const strip = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/[^\n]*/g, '$1').replace(/\s+/g, ' ').trim();
    for (const f of ['css/strata.css', 'css/theme.css', 'rails/eslint.cjs', 'rails/taste.cjs', 'rails/taste-copy.cjs', 'scripts/build-tokens.mjs', 'scripts/codemod-tokens.mjs', 'scripts/codemod-states.mjs']) {
      // `strata.css` ships with the component sheets born beside their component appended (`kitSheets`, as build.mjs does).
      const source = [readFileSync(join(ROOT, f), 'utf8'), ...(f === 'css/strata.css' ? [kitSheets(ROOT)] : [])].join('\n');
      expect(strip(readFileSync(join(pkg, 'dist', f), 'utf8')), f).toBe(strip(source));
    }
  });

  it('ships the kit sources and README, and the preset scans the built kit', () => {
    expect(existsSync(join(pkg, 'dist', 'src', 'kit', 'Button.tsx'))).toBe(true);
    expect(existsSync(join(pkg, 'dist', 'src', 'kit', 'README.md'))).toBe(true);
    expect(walk(join(pkg, 'dist', 'src')).filter((f) => /\.test\.tsx?$/.test(f))).toEqual([]);
    expect(readFileSync(join(pkg, 'dist', 'tailwind', 'preset.cjs'), 'utf8')).toContain("const kit = path.join(__dirname, '..', 'kit');");
  });
});
