#!/usr/bin/env node
/**
 * The comments that ship. The build rewrites every comment in `dist/` to its
 * reader text: `@history` tags and bare dates go. Code is never touched: the
 * comment ranges come from the TypeScript parser, not from a pattern over the
 * text.
 */
import ts from 'typescript';

/** Words that mark history rather than behaviour. */
export const INTERNAL = new RegExp([
  String.raw`@history`,
  String.raw`(?<![\\w\\`"'T:-])20\\d\\d-\\d\\d-\\d\\d(?![\\dT])`,
].join('|'));

/**
 * What must never reach the published package or the docs site, in any file.
 */
export const LEAKS = new RegExp([
  // Paths on one person's computer.
  String.raw`/Users/[a-z]|/home/[a-z]+/`,
  // Private network addresses and cluster-local names.
  String.raw`\b192\.168\.\d+\.\d+\b|\.svc\.cluster\.local\b`,
].join('|'), 'i');

/** Leaks that only their upper-case spelling marks. */
export const LEAKS_CASED = /(?!)/;

/** The legitimate uses of a gated word, blanked before the gate looks. */
export const LEAK_ALLOW = /(?!)/g;

/** The first leak in `text`, or null. */
export function findLeak(text) {
  const t = text.replace(LEAK_ALLOW, ' ');
  return t.match(LEAKS)?.[0] ?? t.match(LEAKS_CASED)?.[0] ?? null;
}

/** The leak gate as one pattern, for callers that test a line (`NO_LEAKS.test(line)`); `findLeak` also applies `LEAK_ALLOW`. */
export const NO_LEAKS = LEAKS;

const has = (s) => INTERNAL.test(s) || findLeak(s) !== null;

/** One unit of prose with its provenance removed; '' when nothing is left. */
export function cleanProse(text) {
  let s = text;
  // A parenthetical that names provenance: "", "".
  for (let prev; prev !== s;) { prev = s; s = s.replace(/\s*\(([^()]*)\)/g, (m, inner) => (has(inner) ? '' : m)); }
  // A dash clause that does: "A side panel." → "A side panel."
  s = s.replace(/\s*[—–]\s*([^—–.;:]*)(?=[.;:]|\s[—–]|$)/g, (m, inner) => (has(inner) ? '' : m));
  s = s.replace(/^([^.:]{0,80}):\s+(?:[a-z]+\.\s+)?/, (m, label) => (has(label) ? '' : m));
  // Whatever still names it is a sentence about history.
  const sentences = s.split(/(?<=[.!?])\s+(?=[A-Z`"*([_])/);
  s = sentences.filter((x) => !has(x)).join(' ');
  s = s.replace(/[ \t]{2,}/g, ' ').replace(/\s+([.,;:])/g, '$1').replace(/(?<=\s)\(\s*\)/g, '').replace(/^[\s,;:.—–-]+/, '').trim();
  if (!/[A-Za-z0-9`]/.test(s)) return '';
  return s.charAt(0).toUpperCase() === s.charAt(0) || /^[`"'@(]/.test(s) ? s : s.charAt(0).toUpperCase() + s.slice(1);
}

function wrap(text, width, first, rest = first) {
  const out = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const lead = out.length ? rest : first;
    if (line && lead.length + line.length + 1 + word.length > width) { out.push(line); line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  if (line) out.push(line);
  return out.map((l, i) => (i ? rest : first) + l);
}

/**
 * A `/** … *\/` or `/* … *\/` block, cleaned. Returns '' when nothing is left.
 * `indent` is the column the comment starts at.
 */
export function cleanBlock(raw, indent = '', { tags = true } = {}) {
  const doc = raw.startsWith('/**');
  const body = raw.replace(/^\/\*\*?/, '').replace(/\*\/$/, '');
  const lines = body.split('\n').map((l) => l.replace(/^\s*\* ?/, ''));
  if (!has(body)) return raw;
  // Units: paragraphs, list items, tag blocks, preformatted lines; blank lines between.
  const units = [];
  let cur = null;
  for (const line of lines) {
    if (!line.trim()) { cur = null; if (units.length && units[units.length - 1].kind !== 'blank') units.push({ kind: 'blank' }); continue; }
    const item = line.match(/^(\s*)([-*]|\d+\.)\s+/);
    if (tags && /^\s*@\w+/.test(line)) { cur = { kind: 'tag', text: line.trim() }; units.push(cur); continue; }
    if (item) { cur = { kind: 'item', lead: item[1] + item[2] + ' ', text: line.slice(item[0].length) }; units.push(cur); continue; }
    if (/^\s{2,}/.test(line) && (!cur || cur.kind === 'pre')) { cur = { kind: 'pre', text: line }; units.push(cur); cur = { kind: 'pre' }; continue; }
    if (cur && cur.kind !== 'pre') { cur.text += ` ${line.trim()}`; continue; }
    cur = { kind: 'para', text: line.trim() };
    units.push(cur);
  }
  const width = 78 - indent.length;
  const out = [];
  for (const u of units) {
    if (u.kind === 'blank') { if (out.length && out[out.length - 1] !== '') out.push(''); continue; }
    if (u.kind === 'pre') { if (!has(u.text)) out.push(u.text); continue; }
    if (u.kind === 'tag') {
      const [, tag, rest] = u.text.match(/^@(\w+)\s*([\s\S]*)$/);
      if (tag === 'history') continue;
      let text = rest;
      if (tag === 'deprecated') text = text.replace(/^Strata P\d+\s*\((\d+\.\d+\.\d+)\)\s*:/, 'Since $1:').replace(/^Strata P\d+\s*:\s*/, '');
      text = cleanProse(text);
      if (!text && tag !== 'deprecated') continue;
      out.push(...wrap(`@${tag}${text ? ` ${text}` : ''}`, width, ''));
      continue;
    }
    const text = cleanProse(u.text);
    if (!text) continue;
    if (u.kind === 'item') out.push(...wrap(text, width, u.lead, ' '.repeat(u.lead.length)));
    else out.push(...wrap(text, width, ''));
  }
  while (out.length && out[out.length - 1] === '') out.pop();
  while (out.length && out[0] === '') out.shift();
  if (!out.length) return '';
  const open = doc ? '/**' : '/*';
  if (out.length === 1 && indent.length + open.length + out[0].length + 4 <= 80 && !raw.includes('\n')) return `${open} ${out[0]} */`;
  return [open, ...out.map((l) => (l ? `${indent} * ${l}` : `${indent} *`)), `${indent} */`].join('\n');
}

/** A `// …` comment, cleaned; '' when nothing is left. */
export function cleanLine(raw) {
  if (!has(raw)) return raw;
  const text = cleanProse(raw.replace(/^\/\/\s?/, ''));
  return text ? `// ${text}` : '';
}

/** Every comment in one emitted file, cleaned. */
export function cleanSource(src, fileName = 'x.d.ts') {
  if (!has(src)) return src;
  const kind = /\.(?:js|mjs|cjs)$/.test(fileName) ? ts.ScriptKind.JS
    : /\.[jt]sx$/.test(fileName) ? (fileName.endsWith('.jsx') ? ts.ScriptKind.JSX : ts.ScriptKind.TSX)
      : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(fileName, src, ts.ScriptTarget.Latest, true, kind);
  const ranges = new Map();
  const add = (list) => { for (const r of list || []) ranges.set(r.pos, r); };
  const visit = (node) => {
    add(ts.getLeadingCommentRanges(src, node.getFullStart()));
    add(ts.getTrailingCommentRanges(src, node.end));
    for (const child of node.getChildren(sf)) visit(child);
  };
  visit(sf);
  let out = src;
  for (const r of [...ranges.values()].sort((a, b) => b.pos - a.pos)) {
    const raw = src.slice(r.pos, r.end);
    if (!has(raw)) continue;
    const lineStart = src.lastIndexOf('\n', r.pos - 1) + 1;
    const before = src.slice(lineStart, r.pos);
    const indent = /^\s*$/.test(before) ? before : '';
    const next = r.kind === ts.SyntaxKind.SingleLineCommentTrivia ? cleanLine(raw) : cleanBlock(raw, indent);
    if (next) { out = out.slice(0, r.pos) + next + out.slice(r.end); continue; }
    // Nothing left: drop the comment, and its line when it had one to itself.
    const lineEnd = src.indexOf('\n', r.end);
    const after = src.slice(r.end, lineEnd === -1 ? src.length : lineEnd);
    if (indent === before && /^\s*$/.test(after)) out = out.slice(0, lineStart) + out.slice(lineEnd === -1 ? src.length : lineEnd + 1);
    else out = out.slice(0, r.pos).replace(/[ \t]+$/, '') + out.slice(r.end);
  }
  return out;
}

/** Comments a bundler or a tool reads: kept when every other comment goes. */
export const DIRECTIVE = /[@#]__(?:PURE|NO_SIDE_EFFECTS)__|@vite-ignore|webpack[A-Z]\w*:|@license|@preserve|^\/\/[#@] sourceMappingURL=/;

/**
 * A compiled `.js` file with every comment removed but the directives
 * (`DIRECTIVE`). The `.d.ts` beside it carries the doc comments for hovers,
 * so the runtime file carries code only. A comment alone on its line takes
 * its line with it.
 */
export function stripComments(src, fileName = 'x.js') {
  const sf = ts.createSourceFile(fileName, src, ts.ScriptTarget.Latest, true, /\.jsx$/.test(fileName) ? ts.ScriptKind.JSX : ts.ScriptKind.JS);
  const ranges = new Map();
  const add = (list) => { for (const r of list || []) ranges.set(r.pos, r); };
  const visit = (node) => {
    add(ts.getLeadingCommentRanges(src, node.getFullStart()));
    add(ts.getTrailingCommentRanges(src, node.end));
    for (const child of node.getChildren(sf)) visit(child);
  };
  visit(sf);
  let out = src;
  for (const r of [...ranges.values()].sort((a, b) => b.pos - a.pos)) {
    if (DIRECTIVE.test(src.slice(r.pos, r.end))) continue;
    const lineStart = src.lastIndexOf('\n', r.pos - 1) + 1;
    const lineEnd = src.indexOf('\n', r.end);
    const before = src.slice(lineStart, r.pos);
    const after = src.slice(r.end, lineEnd === -1 ? src.length : lineEnd);
    if (/^\s*$/.test(before) && /^\s*$/.test(after)) out = out.slice(0, lineStart) + out.slice(lineEnd === -1 ? src.length : lineEnd + 1);
    else {
      // A comment between tokens is whitespace (a line break, when it spans lines), so one stays where the tokens need it.
      const left = out.slice(0, r.pos).replace(/[ \t]+$/, '');
      const right = out.slice(r.end).replace(/^[ \t]+/, '');
      const a = left.slice(-1);
      const b = right.charAt(0);
      const spaced = left.length < out.slice(0, r.pos).length || right.length < out.slice(r.end).length;
      const gap = src.slice(r.pos, r.end).includes('\n') ? '\n'
        : /[\w$]/.test(a) && /[\w$]/.test(b) ? ' '
          : !spaced || !a || a === '\n' || b === '\n' || !b || '([{'.includes(a) || ')]},;'.includes(b) ? '' : ' ';
      out = left + gap + right;
    }
  }
  return out;
}

/**
 * Every comment in a stylesheet, cleaned. A comment written in the hanging
 * style (`/* text` then indented lines) is read as one paragraph per blank
 * line; a starred one as `cleanBlock` reads it.
 */
export function cleanCss(css) {
  if (!has(css)) return css;
  return css.replace(/^([ \t]*)(\/\*[\s\S]*?\*\/)([ \t]*\n)?/gm, (m, indent, raw, nl = '') => {
    if (!has(raw)) return m;
    const starred = raw.split('\n').slice(1).every((l) => /^\s*\*/.test(l));
    const norm = starred ? raw : `/*\n${raw.replace(/^\/\*\s?/, '').replace(/\s*\*\/$/, '').split('\n').map((l) => ` * ${l.trim()}`).join('\n')}\n */`;
    // A stylesheet has no JSDoc: `@import`, `@tailwind` and `@iluisa/…` are text, not tags.
    const next = cleanBlock(norm, indent, { tags: false });
    return next ? `${indent}${next}${nl}` : '';
  }).replace(/(?<=\S[^\n]*)[ \t]*\/\*[^\n]*?\*\//g, (raw) => (has(raw) ? cleanBlock(raw.trim(), '', { tags: false }) : raw));
}

/** A DTCG token file with every `$description` cleaned (an empty one is dropped). */
export function cleanTokens(json) {
  const walkNode = (node) => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map(walkNode);
    const out = {};
    for (const [k, v] of Object.entries(node)) {
      if (k === '$description' && typeof v === 'string') { const t = cleanProse(v); if (t) out[k] = t; continue; }
      out[k] = walkNode(v);
    }
    return out;
  };
  return walkNode(json);
}
