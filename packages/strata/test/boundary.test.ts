/**
 * The package's own rails. The kit imports only its peers and itself — never a
 * consumer's module — and draws no JSX-text comment.
 */
import { readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { jsxCommentsUnder, sourceFiles } from '../src/rails';

const ROOT = join(__dirname, '..');
const KIT = join(ROOT, 'src', 'kit');
/** The package's contract with its consumer, read from `package.json`, never restated here. */
const PKG = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
  peerDependencies?: Record<string, string>;
  peerDependenciesMeta?: Record<string, { optional?: boolean }>;
  dependencies?: Record<string, string>;
};
const PEERS = Object.keys(PKG.peerDependencies ?? {});
const OPTIONAL = new Set(PEERS.filter((p) => PKG.peerDependenciesMeta?.[p]?.optional));
/** Peers every consumer installs: the kit may load them anywhere. */
const REQUIRED = new Set(PEERS.filter((p) => !OPTIONAL.has(p)));
const DEPENDENCIES = new Set(Object.keys(PKG.dependencies ?? {}));
const DECLARED = new Set([...PEERS, ...DEPENDENCIES]);

/**
 * Where an optional peer (or a dependency only a lazy entry needs) may load: a file, or a directory ending in `/`.
 * Each is a chunk an app reaches only by asking for it (an `exports` subpath or an `import()`), so a consumer
 * without that peer installed never loads it.
 */
const DATETIME = 'src/kit/datetime/';
/** CodeMirror loads only in the editor's engine, the chunk `MarkdownEditor` reaches through `import()`. */
const EDITOR_ENGINE = 'src/kit/markdown-editor/engine.ts';
/** ProseMirror and markdown-it load only under the rich editor's engine directory, reached through `import()`. */
const RICH_ENGINE = 'src/kit/markdown-editor/rich/';
/** Editing with others (Yjs) loads only in its own chunk, `loadCollab()`'s `import('./collab')`; it binds ProseMirror. */
const COLLAB = 'src/kit/markdown-editor/collab.ts';
/** The editor's document without the editor (`kit/markdown-core`): an entry an app imports only by asking for it. */
const MARKDOWN_CORE = 'src/kit/markdown-core/';
const CANVAS_CORE = 'src/kit/canvas-core/';
const CANVAS = 'src/kit/canvas/';
const WHERE: Record<string, string[]> = {
  'axe-core': ['src/kit/testing.ts'],
  'd3-geo': ['src/kit/worldMapFrame.ts'],
  'maplibre-gl': ['src/kit/map/GeoMapCanvas.tsx'],
  pmtiles: ['src/kit/map/GeoMapCanvas.tsx'],
  '@internationalized/number': ['src/kit/NumberInput.tsx'],
  'react-markdown': ['src/kit/markdown.tsx'],
  'remark-gfm': ['src/kit/markdown.tsx'],
  /** The blocks build plugin (`blocks/vite`): an entry a site's Vite config imports only by asking for it. */
  vite: ['src/blocks/vite.ts'],
  /** The rails run in a consumer's lint and tests, never in the browser. */
  typescript: ['src/rails/'],
  postcss: ['src/rails/'],
  tailwindcss: ['src/rails/'],
  yjs: [COLLAB],
  'y-protocols': [COLLAB],
  'y-prosemirror': [COLLAB],
};
for (const p of ['@internationalized/date', '@react-aria/calendar', '@react-aria/datepicker', '@react-aria/i18n', '@react-stately/calendar', '@react-stately/datepicker']) WHERE[p] = [DATETIME];
for (const p of ['@codemirror/state', '@codemirror/view', '@codemirror/commands', '@codemirror/language', '@codemirror/lang-markdown', '@lezer/highlight']) WHERE[p] = [EDITOR_ENGINE];
for (const p of [
  'prosemirror-commands', 'prosemirror-dropcursor', 'prosemirror-gapcursor', 'prosemirror-history', 'prosemirror-inputrules',
  'prosemirror-keymap', 'prosemirror-markdown', 'prosemirror-model', 'prosemirror-schema-list', 'prosemirror-state',
  'prosemirror-tables', 'prosemirror-transform', 'prosemirror-view', 'markdown-it',
]) WHERE[p] = [RICH_ENGINE];
for (const p of ['prosemirror-state', 'prosemirror-model', 'prosemirror-view']) WHERE[p].push(COLLAB);
for (const p of ['yjs', 'y-protocols', 'y-prosemirror', 'prosemirror-model', 'prosemirror-state', 'prosemirror-transform']) WHERE[p].push(MARKDOWN_CORE);
/** The diagram scene (`kit/canvas-core`) and its canvas (`kit/canvas`): entries an app imports only by asking for them. */
WHERE.yjs.push(CANVAS_CORE, CANVAS);

const packageOf = (spec: string) => (spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]);

/**
 * Every module a source names, and whether the build keeps the import: `import type` and `export type` (and a
 * type position's `import('x').T`) are erased, so they load nothing; anything else (a value import, a bare
 * `import 'x'`, an `import()`) loads its module.
 */
function imports(source: string): { spec: string; typeOnly: boolean }[] {
  const out: { spec: string; typeOnly: boolean }[] = [];
  const sf = ts.createSourceFile('x.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const visit = (n: ts.Node) => {
    if (ts.isImportDeclaration(n) && ts.isStringLiteral(n.moduleSpecifier)) out.push({ spec: n.moduleSpecifier.text, typeOnly: !!n.importClause?.isTypeOnly });
    else if (ts.isExportDeclaration(n) && n.moduleSpecifier && ts.isStringLiteral(n.moduleSpecifier)) out.push({ spec: n.moduleSpecifier.text, typeOnly: n.isTypeOnly });
    else if (ts.isImportTypeNode(n) && ts.isLiteralTypeNode(n.argument) && ts.isStringLiteral(n.argument.literal)) out.push({ spec: n.argument.literal.text, typeOnly: true });
    else if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword && n.arguments[0] && ts.isStringLiteral(n.arguments[0])) out.push({ spec: n.arguments[0].text, typeOnly: false });
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

/** Why an import of a package is out of bounds here, or null. */
function outOfBounds(path: string, spec: string, typeOnly: boolean): string | null {
  const pkg = packageOf(spec);
  if (!DECLARED.has(pkg)) return 'not a peer or a dependency in package.json';
  if (typeOnly || REQUIRED.has(pkg)) return null;
  if (WHERE[pkg]?.some((at) => (at.endsWith('/') ? path.startsWith(at) : path === at))) return null;
  return OPTIONAL.has(pkg) ? 'an optional peer, loaded outside the chunk that may load it' : 'loaded outside the chunk that may load it';
}

describe('the kit boundary', () => {
  // `src/kit/testutil/` is test-only (tsconfig.json excludes it from the build), so it may load vitest and Testing Library.
  const files = sourceFiles(join(ROOT, 'src'), ROOT, { tests: false }).filter((f) => !f.path.startsWith('src/rails/') && !f.path.startsWith('src/kit/testutil/'));

  it('imports nothing but its peers and its own modules', () => {
    const bad: string[] = [];
    for (const f of files) {
      for (const { spec, typeOnly } of imports(f.source)) {
        if (spec.startsWith('.')) {
          const target = resolve(dirname(f.abs), spec);
          if (relative(join(ROOT, 'src'), target).startsWith('..')) bad.push(`${f.path}: ${spec}`);
          continue;
        }
        const why = outOfBounds(f.path, spec, typeOnly);
        if (why) bad.push(`${f.path}: ${spec} (${why})`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('says where each optional peer may load, and names only packages package.json declares', () => {
    expect([...OPTIONAL].filter((p) => !WHERE[p])).toEqual([]);
    expect(Object.keys(WHERE).filter((p) => !OPTIONAL.has(p) && !DEPENDENCIES.has(p))).toEqual([]);
  });

  it('reads `import type` as erased and a value import as loaded (planted)', () => {
    const at = 'src/kit/Button.tsx';
    const found = imports("import type { Doc } from 'yjs';\nimport * as Y from 'yjs';\nexport type { Awareness } from 'y-protocols/awareness';\nconst c = () => import('y-prosemirror');\ntype V = import('prosemirror-view').EditorView;\nimport 'left-pad';");
    expect(found).toEqual([
      { spec: 'yjs', typeOnly: true }, { spec: 'yjs', typeOnly: false }, { spec: 'y-protocols/awareness', typeOnly: true },
      { spec: 'y-prosemirror', typeOnly: false }, { spec: 'prosemirror-view', typeOnly: true }, { spec: 'left-pad', typeOnly: false },
    ]);
    expect(found.map(({ spec, typeOnly }) => outOfBounds(at, spec, typeOnly))).toEqual([
      null, expect.stringMatching(/optional peer/), null, expect.stringMatching(/optional peer/), null, expect.stringMatching(/not a peer/),
    ]);
    expect(outOfBounds(COLLAB, 'yjs', false)).toBeNull();
    expect(outOfBounds(at, 'react', false)).toBeNull();
  });

  it('draws no // or /* line among JSX children', () => {
    expect(jsxCommentsUnder(KIT)).toEqual([]);
  });
});
