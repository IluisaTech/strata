/**
 * The engine stays out of every other entry: the main barrel and `kit/maps`
 * (`WorldMap`) reach neither `maplibre-gl`, `pmtiles` nor any file of this
 * folder through a value import, and the GeoMap shell reaches the canvas only
 * through `import()`, so the engine is a chunk of its own.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const KIT = resolve(__dirname, '..');
const ENGINE = ['maplibre-gl', 'pmtiles'];

interface Edges { values: string[]; dynamic: string[] }

/** The specifiers a module imports as values (type-only imports are erased) and through `import()`. */
function edges(file: string): Edges {
  const src = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const out: Edges = { values: [], dynamic: [] };
  const visit = (n: ts.Node) => {
    if (ts.isImportDeclaration(n) && !n.importClause?.isTypeOnly) {
      const named = n.importClause?.namedBindings;
      const allTypes = !n.importClause?.name && named && ts.isNamedImports(named) && named.elements.length > 0 && named.elements.every((e) => e.isTypeOnly);
      if (!allTypes) out.values.push((n.moduleSpecifier as ts.StringLiteral).text);
    } else if (ts.isExportDeclaration(n) && n.moduleSpecifier && !n.isTypeOnly) {
      out.values.push((n.moduleSpecifier as ts.StringLiteral).text);
    } else if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword && ts.isStringLiteral(n.arguments[0])) {
      out.dynamic.push(n.arguments[0].text);
    }
    ts.forEachChild(n, visit);
  };
  visit(src);
  return out;
}

function resolveLocal(from: string, spec: string): string | null {
  if (!spec.startsWith('.')) return null;
  const base = resolve(dirname(from), spec.replace(/\.js$/, ''));
  for (const c of [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts'), join(base, 'index.tsx')]) {
    if (existsSync(c) && /\.tsx?$/.test(c)) return c;
  }
  return null;
}

/** Every file and bare package reachable by value imports (not `import()`) from `entry`. */
function staticGraph(entry: string): { files: Set<string>; packages: Set<string> } {
  const files = new Set<string>();
  const packages = new Set<string>();
  const stack = [entry];
  while (stack.length) {
    const f = stack.pop()!;
    if (files.has(f)) continue;
    files.add(f);
    for (const spec of edges(f).values) {
      const local = resolveLocal(f, spec);
      if (local) stack.push(local);
      else if (!spec.startsWith('.')) packages.add(spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]);
    }
  }
  return { files, packages };
}

const inMapFolder = (files: Set<string>) => [...files].filter((f) => f.startsWith(`${__dirname}/`));

describe('the engine stays in its own chunk', () => {
  it.each([['the main barrel', 'index.ts'], ['kit/maps (WorldMap)', 'WorldMap.tsx']])('%s reaches no engine and no GeoMap file', (_, entry) => {
    const g = staticGraph(join(KIT, entry));
    expect(g.files.size).toBeGreaterThan(1);
    expect([...g.packages].filter((p) => ENGINE.includes(p))).toEqual([]);
    expect(inMapFolder(g.files)).toEqual([]);
  });

  it('the GeoMap entry reaches the engine only through import()', () => {
    const g = staticGraph(join(__dirname, 'index.ts'));
    expect([...g.packages].filter((p) => ENGINE.includes(p))).toEqual([]);
    expect(inMapFolder(g.files).map((f) => f.slice(__dirname.length + 1)).sort()).toEqual(['GeoMap.tsx', 'MapCard.tsx', 'MapFind.tsx', 'MapMenu.ts', 'TimeBar.tsx', 'TrackEstimate.tsx', 'facts.ts', 'geodesy.ts', 'index.ts', 'model.ts', 'setup.ts', 'source-store.ts', 'timeline.ts']);
    expect(edges(join(__dirname, 'GeoMap.tsx')).dynamic).toEqual(['./GeoMapCanvas']);
  });

  it('the canvas imports the engine (so the guard above means something)', () => {
    const g = staticGraph(join(__dirname, 'GeoMapCanvas.tsx'));
    expect([...g.packages].sort()).toEqual(['maplibre-gl', 'pmtiles', 'react']);
  });
});
