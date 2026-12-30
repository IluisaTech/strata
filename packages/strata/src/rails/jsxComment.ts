/**
 * A `//` (or `/*`) line among JSX children is a JSX child, so React renders it
 * as page text. Comments there must
 * be `{/* … *\/}`. Call this from a guard test with your source root.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';

/** Every non-test `.tsx` file under `dir`, recursively (skips node_modules). */
export function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return n === 'node_modules' ? [] : tsxFiles(p);
    return p.endsWith('.tsx') && !p.includes('.test.') ? [p] : [];
  });
}

/** `file:line` of every JSX text line that is a source comment. */
export function jsxTextComments(file: string, src: string): string[] {
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out: string[] = [];
  const visit = (n: ts.Node) => {
    if (ts.isJsxText(n) && !n.containsOnlyTriviaWhiteSpaces) {
      const start = n.getStart(sf);
      n.getText(sf).split('\n').forEach((line, i) => {
        if (/^\s*(\/\/|\/\*)/.test(line)) out.push(`${file}:${sf.getLineAndCharacterOfPosition(start).line + 1 + i}`);
      });
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

/** Every JSX-text comment under `root`, as `relative/path.tsx:line`. */
export function jsxCommentsUnder(root: string): string[] {
  return tsxFiles(root).flatMap((f) => jsxTextComments(relative(root, f), readFileSync(f, 'utf8')));
}
