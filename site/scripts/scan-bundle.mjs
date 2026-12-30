#!/usr/bin/env node
/**
 * The leak gate over the built site: every string, template and comment in the
 * bundled scripts, and every line of the built HTML and CSS, must pass the
 * package's `findLeak`. The scripts are minified, so the scan reads what a
 * reader can see (text), not the names the minifier made up.
 *
 * `node scripts/scan-bundle.mjs [dir]` (default `dist`) exits 1 on a hit.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import { findLeak } from '../../packages/strata/scripts/public-comments.mjs';

/** The text a reader can see in a script: its strings, templates and comments. */
export function scriptText(code) {
  const sf = ts.createSourceFile('bundle.js', code, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS);
  const out = [];
  const seen = new Set();
  const comments = (pos, end) => {
    for (const r of [...(ts.getLeadingCommentRanges(code, pos) ?? []), ...(ts.getTrailingCommentRanges(code, end) ?? [])]) {
      if (!seen.has(r.pos)) { seen.add(r.pos); out.push(code.slice(r.pos, r.end)); }
    }
  };
  const visit = (node) => {
    comments(node.pos, node.end);
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node)
      || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) out.push(node.text);
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out.join('\n');
}

/** Every leak in the built site under `dir`, as "file:line word". */
export function scanBundle(dir) {
  const walk = (d) => readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
  const hits = [];
  for (const f of walk(dir)) {
    if (!/\.(js|css|html)$/.test(f)) continue;
    const raw = readFileSync(f, 'utf8');
    const text = f.endsWith('.js') ? scriptText(raw) : raw;
    text.split('\n').forEach((line, i) => {
      const m = findLeak(line);
      if (m) hits.push(`${relative(dir, f)}:${i + 1} ${m}`);
    });
  }
  return hits;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const dir = resolve(process.argv[2] ?? join(fileURLToPath(new URL('..', import.meta.url)), 'dist'));
  const hits = scanBundle(dir);
  for (const h of hits) console.error(h);
  console.log(`site bundle leak scan: ${hits.length} hits`);
  process.exit(hits.length ? 1 : 0);
}
