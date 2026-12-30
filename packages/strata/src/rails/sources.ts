/** One tree walker for the rails: every `.ts`/`.tsx` file under `dir`, as absolute and root-relative paths. */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

export interface SourceFile { abs: string; path: string; source: string }

/** Every `.ts`/`.tsx` under `dir` (tests included unless `tests: false`), with its path relative to `root`. */
export function sourceFiles(dir: string, root: string, opts: { tests?: boolean } = {}): SourceFile[] {
  const out: SourceFile[] = [];
  const walk = (d: string) => {
    for (const name of readdirSync(d)) {
      if (name === 'node_modules' || name.startsWith('.')) continue;
      const abs = join(d, name);
      if (statSync(abs).isDirectory()) walk(abs);
      else if (/\.(ts|tsx)$/.test(name) && (opts.tests !== false || !/\.test\.tsx?$/.test(name))) {
        out.push({ abs, path: relative(root, abs).split('\\').join('/'), source: readFileSync(abs, 'utf8') });
      }
    }
  };
  walk(dir);
  return out;
}
