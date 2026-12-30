/**
 * Everything the site renders, examples and configs included, passes the same
 * leak gate as the package's tarball: no internal names, no work history, no
 * people, no product paths. The examples are copied as written, so they are
 * held to the published standard, comments and sample data alike.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { findLeak } from '../../packages/strata/scripts/public-comments.mjs';

const SITE = resolve(__dirname, '..');
const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

describe('the site ships no internal language', () => {
  it('finds no leak in any rendered source', () => {
    const files = [...walk(join(SITE, 'src')), join(SITE, 'index.html')]
      .filter((f) => /\.(tsx?|css|html|md|json)$/.test(f) && !/\.test\.tsx?$/.test(f));
    expect(files.length).toBeGreaterThan(100);
    const hits: string[] = [];
    for (const f of files) {
      readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
        const hit = findLeak(line);
        if (hit) hits.push(`${relative(SITE, f)}:${i + 1} ${hit}`);
      });
    }
    expect(hits).toEqual([]);
  });
});
