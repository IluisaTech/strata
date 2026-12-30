/**
 * The editor's engines stay in chunks of their own: the main barrel and
 * `kit/markdown` reach no `@codemirror/*`, `@lezer/*`, `prosemirror-*` or
 * `markdown-it` package and no file of this folder through a value import;
 * the MarkdownEditor shell reaches ProseMirror (the editor) and CodeMirror
 * (its "Edit as Markdown" view) only through `import()`. The source engine's
 * chunk is measured (minified, gzipped) against a budget, and carries no HTML
 * language; the rich engine's chunk is reported.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const KIT = resolve(__dirname, '..');
const isEngine = (p: string) => p.startsWith('@codemirror/') || p.startsWith('@lezer/');
/** The rich editor's engine: ProseMirror and the Markdown parser it reads with. */
const isRich = (p: string) => p.startsWith('prosemirror-') || p === 'markdown-it' || p === 'orderedmap' || p === 'rope-sequence' || p === 'w3c-keyname';
/**
 * Minified + gzipped bytes the source engine chunk may take. It only falls from
 * here.
 */
const ENGINE_GZ_BUDGET = 109_000;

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

const inFolder = (files: Set<string>) => [...files].filter((f) => f.startsWith(`${__dirname}/`));

describe('CodeMirror stays in its own chunk', () => {
  it.each([['the main barrel', 'index.ts'], ['kit/markdown', 'markdown.tsx']])('%s reaches no CodeMirror and no editor file', (_, entry) => {
    const g = staticGraph(join(KIT, entry));
    expect(g.files.size).toBeGreaterThan(1);
    expect([...g.packages].filter(isEngine)).toEqual([]);
    expect(inFolder(g.files)).toEqual([]);
  });

  it('the editor entry reaches the engine only through import()', () => {
    const g = staticGraph(join(__dirname, 'index.ts'));
    expect([...g.packages].filter(isEngine)).toEqual([]);
    expect(inFolder(g.files).map((f) => f.slice(__dirname.length + 1)).sort()).toEqual(['FindBar.tsx', 'FormatBar.tsx', 'MarkdownEditor.tsx', 'Outline.tsx', 'Presence.tsx', 'Suggest.tsx', 'documentColumns.ts', 'format.ts', 'index.ts', 'recognizers.ts', 'richHandle.ts', 'richText.ts']);
    // The comments pane and margin layer (they bring the Markdown renderer) and the date picker's calendar are chunks of their own too.
    expect([...new Set(edges(join(__dirname, 'MarkdownEditor.tsx')).dynamic)].sort()).toEqual(['../datetime/Calendar', './Comments', './collab', './engine', './rich/engine']);
  });

  it('the engine imports CodeMirror (so the guard above means something)', () => {
    const g = staticGraph(join(__dirname, 'engine.ts'));
    expect([...g.packages].filter(isEngine).length).toBeGreaterThan(3);
  });
});

describe('engine bytes', () => {
  it(`the engine chunk is under ${ENGINE_GZ_BUDGET} bytes gzipped and has no HTML language`, async () => {
    const r = await build({
      entryPoints: [join(__dirname, 'engine.ts')], bundle: true, minify: true, format: 'esm', write: false,
      platform: 'browser', metafile: true, logLevel: 'silent',
    });
    const gz = gzipSync(r.outputFiles[0].contents).length;
    // Inputs esbuild parsed but shook out entirely carry no bytes: only what reaches the chunk counts.
    const inputs = Object.entries(Object.values(r.metafile.outputs)[0].inputs).filter(([, v]) => v.bytesInOutput > 0).map(([f]) => f);
    expect(inputs.filter((f) => /@codemirror\/lang-html|@lezer\/html|@codemirror\/lang-(css|javascript)/.test(f))).toEqual([]);
    expect(gz).toBeLessThan(ENGINE_GZ_BUDGET);
  }, 30_000);
  it('planted: `markdown()` (which nests the HTML language) would be caught', async () => {
    const r = await build({
      stdin: { contents: "import { markdown } from '@codemirror/lang-markdown'; console.log(markdown());", resolveDir: __dirname },
      bundle: true, minify: true, format: 'esm', write: false, platform: 'browser', metafile: true, logLevel: 'silent',
    });
    const inputs = Object.entries(Object.values(r.metafile.outputs)[0].inputs).filter(([, v]) => v.bytesInOutput > 0).map(([f]) => f);
    expect(inputs.some((f) => /@codemirror\/lang-html|@lezer\/html/.test(f))).toBe(true);
  }, 30_000);
});

describe('ProseMirror stays in its own chunk (the rich editor)', () => {
  it.each([['the main barrel', 'index.ts'], ['kit/markdown', 'markdown.tsx']])('%s reaches no ProseMirror and no markdown-it', (_, entry) => {
    const g = staticGraph(join(KIT, entry));
    expect([...g.packages].filter(isRich)).toEqual([]);
  });
  it('the shell reaches either engine only through import()', () => {
    const g = staticGraph(join(__dirname, 'MarkdownEditor.tsx'));
    expect([...g.packages].filter((p) => isRich(p) || isEngine(p))).toEqual([]);
    expect(inFolder(g.files).map((f) => f.slice(__dirname.length + 1)).sort()).toEqual(['FindBar.tsx', 'MarkdownEditor.tsx', 'Outline.tsx', 'Presence.tsx', 'Suggest.tsx', 'documentColumns.ts', 'format.ts', 'recognizers.ts']);
  });
  it('the rich engine imports ProseMirror and no CodeMirror (so the guards mean something)', () => {
    const g = staticGraph(join(__dirname, 'rich', 'engine.ts'));
    expect([...g.packages].filter(isRich).length).toBeGreaterThan(5);
    expect([...g.packages].filter(isEngine)).toEqual([]);
  });
  it('planted: a value import of the rich engine from the shell would be caught', () => {
    const planted = [...edges(join(__dirname, 'MarkdownEditor.tsx')).values, './rich/engine'];
    expect(planted.map((s) => resolveLocal(join(__dirname, 'MarkdownEditor.tsx'), s)).filter((f) => f?.includes('/rich/'))).toHaveLength(1);
    const g = staticGraph(join(__dirname, 'rich', 'engine.ts'));
    expect([...g.packages].some(isRich)).toBe(true);
  });
  it('reports the rich engine chunk (minified, gzipped)', async () => {
    const r = await build({
      entryPoints: [join(__dirname, 'rich', 'engine.ts')], bundle: true, minify: true, format: 'esm', write: false,
      platform: 'browser', metafile: true, logLevel: 'silent',
    });
    const gz = gzipSync(r.outputFiles[0].contents).length;
    const inputs = Object.entries(Object.values(r.metafile.outputs)[0].inputs).filter(([, v]) => v.bytesInOutput > 0).map(([f]) => f);
    expect(inputs.filter((f) => /@codemirror|@lezer/.test(f))).toEqual([]);
    // No React bytes and no kit component: the shell hands in what the engine draws with (the source chip's button classes).
    expect(inputs.filter((f) => /node_modules\/(react|react-dom|scheduler)\/|src\/kit\/Button\.tsx/.test(f))).toEqual([]);
    console.info(`rich engine chunk: ${r.outputFiles[0].contents.length} bytes minified, ${gz} gzipped`);
    expect(gz).toBeGreaterThan(0);
  }, 30_000);
});

const isYjs = (p: string) => /^(yjs|y-prosemirror|y-protocols|lib0)(\/|$)/.test(p);

describe('Yjs stays in its own chunk (editing with others)', () => {
  it.each([
    ['the main barrel', join(KIT, 'index.ts')], ['kit/markdown', join(KIT, 'markdown.tsx')],
    ['the editor entry', join(__dirname, 'index.ts')], ['the shell', join(__dirname, 'MarkdownEditor.tsx')],
    ['the rich engine', join(__dirname, 'rich', 'engine.ts')],
  ])('%s reaches no Yjs', (_, entry) => {
    const g = staticGraph(entry);
    expect([...g.packages].filter(isYjs)).toEqual([]);
    expect([...g.files].filter((f) => f.endsWith('/markdown-editor/collab.ts'))).toEqual([]);
  });
  it('the collaboration chunk imports Yjs (so the guard means something)', () => {
    const g = staticGraph(join(__dirname, 'collab.ts'));
    expect([...g.packages].filter(isYjs).length).toBeGreaterThanOrEqual(3);
  });
  it('planted: a value import of the collaboration chunk from the shell would be caught', () => {
    const planted = [...edges(join(__dirname, 'MarkdownEditor.tsx')).values, './collab'];
    expect(planted.map((s) => resolveLocal(join(__dirname, 'MarkdownEditor.tsx'), s)).filter((f) => f?.endsWith('/collab.ts'))).toHaveLength(1);
  });
  // Report-only: what collaborating adds on top of the rich engine (the two chunks share ProseMirror).
  it('reports the collaboration chunk (gzipped, over the rich engine)', async () => {
    const gz = async (contents: string) => {
      const r = await build({ stdin: { contents, resolveDir: __dirname, loader: 'ts' }, bundle: true, minify: true, format: 'esm', write: false, platform: 'browser', logLevel: 'silent' });
      return gzipSync(r.outputFiles[0].contents).length;
    };
    const rich = await gz("export * from './rich/engine';");
    const both = await gz("export * from './rich/engine'; export * from './collab';");
    console.info(`collaboration chunk: +${both - rich} bytes gzipped over the rich engine (${rich} -> ${both})`);
    expect(both).toBeGreaterThan(rich);
  }, 30_000);
});
