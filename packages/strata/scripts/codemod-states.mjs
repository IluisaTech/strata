#!/usr/bin/env node
/**
 * The states codemod: run it over your tree before switching on the state
 * and fold rules.
 *
 * It rewrites the loading branch that sits beside a kit component into the
 * component's own `state`, so the component draws its placeholder inside its
 * frame on the kit clock:
 *
 *   {loading ? <Skeleton rows={4} /> : <DataTable rows={rows} … />}
 *     → {<DataTable rows={rows} … state={loading ? 'loading' : undefined} />}
 *
 * `undefined` (not `'ready'`) when not loading keeps the 0.1.0 path for an
 * `error` prop the call already passes. The same for `List`, `KeyValues`,
 * `Section`, `Surface` and `StatTile`. It **never guesses**:
 *
 *  - a ternary whose other branch is not one of those components, or that
 *    already passes `state` or `loading`, is reported, not rewritten (wrap the
 *    read in `AsyncRegion placeholder`, by hand);
 *  - `{loading && <Skeleton/>}` beside a sibling is reported, not rewritten;
 *  - a `Skeleton` import left with no use is removed, nothing else.
 *
 *   node node_modules/@iluisa/strata/dist/scripts/codemod-states.mjs <file|dir>…          dry run
 *   node node_modules/@iluisa/strata/dist/scripts/codemod-states.mjs --write <file|dir>…  write
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';

/** Kit components that draw their own `state`. */
export const STATEFUL = new Set(['DataTable', 'List', 'KeyValues', 'Section', 'Surface', 'StatTile']);
const LOADING_TAG = /^(?:Skeleton\w*|Spinner|Loader\w*|Loading\w*|\w*Placeholder)$/;
const LOADING_COND = /\b(?:\w*[lL]oading\w*|\w*[pP]ending|\w*[fF]etching\w*)\b/;

function unwrap(n) {
  let x = n;
  while (ts.isParenthesizedExpression(x)) x = x.expression;
  return x;
}
function jsxOpening(n) {
  const x = unwrap(n);
  if (ts.isJsxSelfClosingElement(x)) return x;
  if (ts.isJsxElement(x)) return x.openingElement;
  return undefined;
}
function hasAttr(opening, name) {
  return opening.attributes.properties.some((p) => ts.isJsxAttribute(p) && p.name.getText() === name);
}

/**
 * Rewrite one source. Returns the new text, the rewrites made and the
 * reports (line + reason) it left for a person.
 */
export function mapStates(src, fileName = 'x.tsx') {
  const sf = ts.createSourceFile(fileName, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const edits = [];
  const reports = [];
  const line = (n) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
  const visit = (n) => {
    if (ts.isConditionalExpression(n) && LOADING_COND.test(n.condition.getText(sf))) {
      const loadingSide = jsxOpening(n.whenTrue);
      if (loadingSide && LOADING_TAG.test(loadingSide.tagName.getText(sf))) {
        const target = jsxOpening(n.whenFalse);
        const tag = target?.tagName.getText(sf);
        if (!target || !STATEFUL.has(tag)) {
          reports.push({ line: line(n), reason: `the other branch is ${tag ? `<${tag}>` : 'not a kit component'}: wrap the read in AsyncRegion placeholder by hand` });
        } else if (hasAttr(target, 'state') || hasAttr(target, 'loading')) {
          reports.push({ line: line(n), reason: `<${tag}> already passes state or loading: merge by hand` });
        } else {
          const bare = unwrap(n.condition);
          const cond = bare.getText(sf);
          const condText = ts.isIdentifier(bare) || ts.isPropertyAccessExpression(bare) ? cond : `(${cond})`;
          const whenFalse = unwrap(n.whenFalse);
          const elText = whenFalse.getText(sf);
          const insertAt = target.attributes.getEnd() - target.getStart(sf);
          const attr = ` state={${condText} ? 'loading' : undefined}`;
          const next = elText.slice(0, insertAt) + attr + elText.slice(insertAt);
          edits.push({ start: n.getStart(sf), end: n.getEnd(), text: next });
          return; // do not descend into a node being replaced
        }
      }
    } else if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken && LOADING_COND.test(n.left.getText(sf))) {
      const o = jsxOpening(n.right);
      if (o && LOADING_TAG.test(o.tagName.getText(sf))) reports.push({ line: line(n), reason: `\`${n.left.getText(sf)} && <${o.tagName.getText(sf)}>\` beside its content: pass the content component state, by hand` });
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  let out = src;
  for (const e of [...edits].sort((a, b) => b.start - a.start)) out = out.slice(0, e.start) + e.text + out.slice(e.end);
  if (edits.length) out = dropUnusedSkeleton(out, fileName);
  return { out, changed: edits.length, reports };
}

/** Remove a `Skeleton` named import that nothing uses after the rewrite. */
export function dropUnusedSkeleton(src, fileName = 'x.tsx') {
  const sf = ts.createSourceFile(fileName, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let used = false;
  let spec;
  const visit = (n) => {
    if (ts.isImportSpecifier(n) && n.name.text === 'Skeleton') { spec = n; return; }
    if (ts.isIdentifier(n) && n.text === 'Skeleton' && !(n.parent && ts.isImportSpecifier(n.parent))) used = true;
    ts.forEachChild(n, visit);
  };
  visit(sf);
  if (used || !spec) return src;
  const named = spec.parent;
  if (named.elements.length === 1) {
    const decl = named.parent.parent; // ImportClause → ImportDeclaration
    if (named.parent.name) return src; // a default import too: leave it
    let end = decl.getEnd();
    if (src[end] === '\n') end += 1;
    return src.slice(0, decl.getStart(sf)) + src.slice(end);
  }
  const i = named.elements.indexOf(spec);
  const start = i === 0 ? spec.getStart(sf) : named.elements[i - 1].getEnd();
  const end = i === 0 ? named.elements[1].getStart(sf) : spec.getEnd();
  return src.slice(0, start) + src.slice(end);
}

function walk(p, out = []) {
  const s = statSync(p);
  if (s.isDirectory()) {
    for (const f of readdirSync(p)) if (f !== 'node_modules' && !f.startsWith('.')) walk(join(p, f), out);
  } else if (/\.tsx$/.test(p) && !/\.(test|spec)\.tsx$/.test(p)) out.push(p);
  return out;
}

export function runCli(argv = process.argv.slice(2), root = process.cwd()) {
  const write = argv.includes('--write');
  const targets = argv.filter((a) => !a.startsWith('--'));
  if (!targets.length) {
    console.error('usage: codemod-states.mjs [--write] <file|dir>…');
    return 2;
  }
  let files = 0;
  let rewrites = 0;
  let reported = 0;
  for (const f of targets.flatMap((t) => walk(join(root, t)))) {
    const src = readFileSync(f, 'utf8');
    const { out, changed, reports } = mapStates(src, f);
    const rel = relative(root, f);
    for (const r of reports) console.log(`${rel}:${r.line}: left: ${r.reason}`);
    reported += reports.length;
    if (!changed) continue;
    files += 1;
    rewrites += changed;
    console.log(`${rel}: ${changed} rewrite${changed === 1 ? '' : 's'}${write ? '' : ' (dry run)'}`);
    if (write) writeFileSync(f, out);
  }
  console.log(`states codemod: ${rewrites} rewrites in ${files} files, ${reported} left for a person${write ? '' : ' (dry run; --write to apply)'}`);
  return 0;
}

const isMain = process.argv[1] && import.meta.url === `file://${process.argv[1]}`;
if (isMain) process.exitCode = runCli();
