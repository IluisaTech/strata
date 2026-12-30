/**
 * Every code span on a `Right` line of TASTE.md type-checks against the kit's
 * exports, strictly. An agent told to read TASTE.md first copies these.
 *
 *  - A whole JSX element must compile as written: a prop that does not exist,
 *    a component that does not ship, or a **required prop left out** fails.
 *    A bare `…` among the props (`<DataTable state="loading" … />`) says
 *    "and the rest", and only then may required props be missing.
 *  - An opening tag (`<Surface>`) or a bare name (`OptionCards`) must name a
 *    kit export.
 *  - Any other code (a call, a statement, an object) compiles inside an async
 *    function. A free lower-case name (`t`, `rows`, `go`) is the reader's
 *    own value; a free name that is called (`statusOff(x)`) is an error.
 *  - Words in backticks that are not code (`Open in GitHub`) and a lone prop
 *    or class string (`className="bg-surface"`) are values, not statements.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import * as KIT from '../src/kit/index';

const KIT_EXPORTS = () => KIT as Record<string, unknown>;

const ROOT = join(__dirname, '..');
const VIRTUAL = join(ROOT, 'test', '__taste_right__.tsx');

export type Kind = 'element' | 'name' | 'code' | 'value';

/** Every code span of every Right line, with its rule id and how it is checked. */
export function rightExamples(md: string): { id: string; code: string; kind: Kind }[] {
  const out: { id: string; code: string; kind: Kind }[] = [];
  let id = '';
  for (const line of md.split('\n')) {
    const h = /^### (T-\d{2}) /.exec(line);
    if (h) id = h[1];
    if (!line.startsWith('- **Right:**')) continue;
    for (const [, code] of line.matchAll(/`([^`]+)`/g)) out.push({ id, code: code.trim(), kind: kindOf(code.trim()) });
  }
  return out;
}

export function kindOf(t: string): Kind {
  const tag = /^<([A-Za-z][\w.]*)/.exec(t)?.[1];
  if (tag && (t.endsWith('/>') || t.endsWith(`</${tag}>`))) return 'element';
  if (/^<[A-Z]\w*(\s[^<>]*)?>$/.test(t) || /^[A-Z]\w*$/.test(t)) return 'name';
  // An HTML opening tag shown for its class (`<p className="text-ink-muted">`).
  if (/^<[a-z]\w*(\s[^<>]*)?>$/.test(t)) return 'value';
  // A prop or class string on its own: `className="…"`, `width="read"`.
  if (/^[a-zA-Z-]+=("[^"]*"|\{[^}]*\})$/.test(t)) return 'value';
  // A JSX comment, the rule's own subject.
  if (/^\{\/\*.*\*\/\}$/.test(t)) return 'value';
  // Words, a class list or a path: nothing to call or build.
  if (!/[({=<;]/.test(t)) return 'value';
  return 'code';
}

/** `…` as a placeholder: any value, any children, any further props. */
function fill(code: string): string {
  return code
    // The reader's rows, of the reader's own type.
    .replace(/rows=\{…\}/g, 'rows={readerRows}')
    .replace(/\{…\}/g, '{x}')
    .replace(/=> …\}/g, '=> null}')
    .replace(/>…</g, '><')
    .replace(/\s…\s*(?=\/?>)/g, ' ');
}

/** `<X a … />`: the example names some props and elides the rest. */
const elides = (code: string) => /\s…\s*\/?>/.test(code);

describe('TASTE.md Right examples compile', () => {
  const md = readFileSync(join(ROOT, 'TASTE.md'), 'utf8');
  const examples = rightExamples(md);

  it('finds the examples', () => {
    expect(examples.filter((e) => e.kind !== 'value').length).toBeGreaterThan(30);
  });

  it('every one type-checks against the kit, strictly', () => {
    const kit = Object.keys(KIT_EXPORTS());
    const names = new Set<string>();
    for (const e of examples) for (const [, n] of e.code.matchAll(/\b([A-Za-z_]\w*)\b/g)) if (kit.includes(n)) names.add(n);
    const lines = [
      "import * as React from 'react';",
      "import { useState } from 'react';",
      `import { ${[...names].sort().join(', ')} } from '../src/kit/index';`,
      'void React; void useState;',
      'declare const x: any;',
      'declare const readerRows: { id: string; name: string }[];',
    ];
    const at: { line: number; id: string; code: string; elided: boolean }[] = [];
    const missing: string[] = [];
    examples.forEach((e, i) => {
      if (e.kind === 'value') return;
      if (e.kind === 'name') {
        const n = /^<?([A-Z]\w*)/.exec(e.code)![1];
        if (!kit.includes(n)) missing.push(`${e.id} ${e.code}: not a kit export`);
        return;
      }
      at.push({ line: lines.length, id: e.id, code: e.code, elided: e.kind === 'element' && elides(e.code) });
      const body = e.kind === 'element' ? `return (${fill(e.code)});` : `${e.code.replace(/^(if \(.*\))$/, '$1 {}')}`;
      const fn = `export async function E${i}(open?: boolean) { ${body} }`;
      // Each example parses on its own first, so one broken span cannot hide the rest.
      const alone = ts.createSourceFile('x.tsx', fn, ts.ScriptTarget.Latest, false, ts.ScriptKind.TSX) as unknown as { parseDiagnostics: ts.Diagnostic[] };
      if (alone.parseDiagnostics.length) { missing.push(`${e.id} ${e.code}: does not parse (${ts.flattenDiagnosticMessageText(alone.parseDiagnostics[0].messageText, ' ')})`); at.pop(); return; }
      lines.push(fn);
    });
    const text = lines.join('\n');
    const cfg = ts.getParsedCommandLineOfConfigFile(join(ROOT, 'tsconfig.test.json'), {}, { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => {} })!;
    const host = ts.createCompilerHost(cfg.options);
    const getSourceFile = host.getSourceFile.bind(host);
    host.getSourceFile = (f, v, ...rest) => (f === VIRTUAL ? ts.createSourceFile(f, text, v, true, ts.ScriptKind.TSX) : getSourceFile(f, v, ...rest));
    const fileExists = host.fileExists.bind(host);
    host.fileExists = (f) => f === VIRTUAL || fileExists(f);
    const program = ts.createProgram([VIRTUAL], { ...cfg.options, noEmit: true, skipLibCheck: true, noUnusedLocals: false, noUnusedParameters: false }, host);
    const file = program.getSourceFile(VIRTUAL)!;
    const exampleAt = (d: ts.Diagnostic) => {
      const line = d.start === undefined ? 0 : file.getLineAndCharacterOfPosition(d.start).line;
      return [...at].reverse().find((a) => a.line <= line);
    };
    const errors = [...program.getSyntacticDiagnostics(file), ...program.getSemanticDiagnostics(file)]
      .filter((d) => {
        const ex = exampleAt(d);
        const msg = ts.flattenDiagnosticMessageText(d.messageText, '\n');
        // The reader's own values: a free lower-case name that is not called.
        if ((d.code === 2304 || d.code === 2552) && /Cannot find name '[a-z]/.test(msg) && d.start !== undefined && text[d.start + (d.length ?? 0)] !== '(') return false;
        // Implicit any on the reader's own callback parameters.
        if (d.code === 7006 || d.code === 7031) return false;
        // Required props, excused only where the example elides them with `…`.
        if (ex?.elided && ([2741, 2739, 2740].includes(d.code) || (d.code === 2322 && /is missing in type/.test(msg) && !/does not exist/.test(msg)))) return false;
        return true;
      })
      .map((d) => {
        const ex = exampleAt(d);
        return `${ex?.id ?? '?'} ${ex?.code ?? ''}\n  TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`;
      });
    expect([...missing, ...errors]).toEqual([]);
  }, 60_000);

  it('a missing required prop fails, unless the example elides it', () => {
    expect(kindOf('<DataTable rows={…} columns={…} />')).toBe('element');
    expect(elides('<DataTable rows={…} columns={…} />')).toBe(false);
    expect(elides('<DataTable state="loading" … />')).toBe(true);
    expect(kindOf('useSectionBandDrill({ title })')).toBe('code');
    expect(kindOf('OptionCards')).toBe('name');
    expect(kindOf('className="bg-surface"')).toBe('value');
    expect(kindOf('Open in GitHub')).toBe('value');
  });

  it('names a planned component only as planned', () => {
    const planned = JSON.parse(readFileSync(join(ROOT, 'src/kit/docs/core-set.json'), 'utf8')).components
      .map((c: { name: string }) => c.name)
      .filter((n: string) => !new RegExp(`export \\{[^}]*\\b${n}\\b`).test(readFileSync(join(ROOT, 'src/kit/index.ts'), 'utf8')));
    // Anywhere in the rules, a planned name is marked as such.
    const named = planned.filter((n: string) => md.split('\n').some((l) => new RegExp(`\\b${n}\\b(?! \\(planned)`).test(l)));
    expect(named).toEqual([]);
  });
});
