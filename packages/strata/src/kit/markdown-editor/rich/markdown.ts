/**
 * Markdown in, Markdown out, for the rich editor.
 *
 * Parsing splits the text into its top-level blocks and remembers each
 * block's exact source. Writing puts that source back for every block the
 * edit did not touch, and writes only the touched blocks in the canonical
 * style below: an edit changes the lines it changed and no others.
 *
 * Canonical style (touched blocks): `-` bullets, `1.` numbers, `- [ ]` /
 * `- [x]` checklist items, `**bold**`, `_italic_` (`*italic*` inside a
 * word), `~~strike~~`, `` `code` ``, ATX headings (`#`), ``` fences, `---`
 * dividers, GFM pipe tables with a header row.
 *
 * Blocks the editor cannot draw become a `source_block` and are written back
 * as they were: raw HTML (a block, or a block holding inline HTML), footnotes
 * (`[^1]`), link reference definitions and front matter. An unparseable
 * block falls back to the same.
 */
import MarkdownIt from 'markdown-it';
import { MarkdownParser, MarkdownSerializer, MarkdownSerializerState } from 'prosemirror-markdown';
import type { Mark, Node as PMNode } from 'prosemirror-model';
import { mentionOf } from '../../markdownSafe';
import { mentionAddress, schema } from './schema';
import { eqIgnoringIds } from '../../markdown-core/blockIds';

type Token = ReturnType<MarkdownIt['parse']>[number];
type CoreState = { tokens: Token[]; Token: new (type: string, tag: string, nesting: number) => Token };

/** GFM's tasks: `- [ ] ` / `- [x] ` at the start of an item. */
const TASK = /^\[([ xX])\](?:[ \t]+|$)/;
function tasks(state: CoreState) {
  const t = state.tokens;
  for (let i = 0; i + 2 < t.length; i++) {
    if (t[i].type !== 'list_item_open' || t[i + 1].type !== 'paragraph_open' || t[i + 2].type !== 'inline') continue;
    const inline = t[i + 2];
    const m = TASK.exec(inline.content);
    const first = inline.children?.[0];
    if (!m || !first || first.type !== 'text' || !first.content.startsWith(m[0].trimEnd())) continue;
    first.content = first.content.slice(Math.min(m[0].length, first.content.length));
    if (!first.content) inline.children!.shift();
    inline.content = inline.content.slice(m[0].length);
    t[i].attrSet('data-checked', m[1] === ' ' ? 'false' : 'true');
  }
}

/**
 * `[@Ada](iluisa:person/<id>)`: a link to the platform's scheme whose words are plain text becomes one
 * `mention` token (a chip). Any other `iluisa:` link (an unknown kind, an invalid date, formatted words) stays a
 * link, written back as it was.
 */
function mentions(state: CoreState) {
  for (const t of state.tokens) {
    const c = t.children;
    if (t.type !== 'inline' || !c) continue;
    for (let i = 0; i + 2 < c.length; i++) {
      if (c[i].type !== 'link_open' || c[i + 1].type !== 'text' || c[i + 2].type !== 'link_close') continue;
      const ref = mentionOf(c[i].attrGet('href'), { anchors: true });
      if (!ref || c[i].attrGet('title')) continue;
      const tok = new state.Token('mention', '', 0) as Token;
      tok.attrSet('kind', ref.kind);
      tok.attrSet('id', ref.id);
      if (ref.anchor) tok.attrSet('anchor', ref.anchor);
      tok.content = c[i + 1].content.replace(/^@/, '');
      c.splice(i, 3, tok);
    }
  }
}

export const tokenizer = new MarkdownIt('commonmark', { html: true }).enable(['table', 'strikethrough']);
tokenizer.core.ruler.push('strata_tasks', tasks as never);
tokenizer.core.ruler.push('strata_mentions', mentions as never);

function listIsTight(tokens: Token[], i: number) {
  while (++i < tokens.length) if (tokens[i].type !== 'list_item_open') return tokens[i].hidden;
  return false;
}
const align = (tok: Token) => {
  const m = /text-align:\s*(left|center|right)/.exec(tok.attrGet('style') ?? '');
  return { align: m ? m[1] : null };
};

const parser = new MarkdownParser(schema, tokenizer, {
  blockquote: { block: 'blockquote' },
  paragraph: { block: 'paragraph' },
  list_item: {
    block: 'list_item',
    getAttrs: (tok) => {
      const c = tok.attrGet('data-checked');
      return { checked: c === 'true' ? true : c === 'false' ? false : null };
    },
  },
  bullet_list: { block: 'bullet_list', getAttrs: (_t, toks, i) => ({ tight: listIsTight(toks as Token[], i) }) },
  ordered_list: { block: 'ordered_list', getAttrs: (tok, toks, i) => ({ order: +(tok.attrGet('start') ?? 1) || 1, tight: listIsTight(toks as Token[], i) }) },
  heading: { block: 'heading', getAttrs: (tok) => ({ level: +tok.tag.slice(1) }) },
  code_block: { block: 'code_block', noCloseToken: true },
  fence: { block: 'code_block', getAttrs: (tok) => ({ params: tok.info || '' }), noCloseToken: true },
  hr: { node: 'horizontal_rule' },
  image: { node: 'image', getAttrs: (tok) => ({ src: tok.attrGet('src') ?? '', title: tok.attrGet('title') || null, alt: tok.content || '' }) },
  hardbreak: { node: 'hard_break' },
  mention: { node: 'mention', noCloseToken: true, getAttrs: (tok) => ({ kind: tok.attrGet('kind'), id: tok.attrGet('id'), anchor: tok.attrGet('anchor') ?? '', label: tok.content }) },
  em: { mark: 'em' },
  strong: { mark: 'strong' },
  s: { mark: 'strike' },
  link: { mark: 'link', getAttrs: (tok) => ({ href: tok.attrGet('href'), title: tok.attrGet('title') || null }) },
  code_inline: { mark: 'code', noCloseToken: true },
  table: { block: 'table' },
  thead: { ignore: true },
  tbody: { ignore: true },
  tr: { block: 'table_row' },
  th: { block: 'table_header', getAttrs: (tok) => align(tok) },
  td: { block: 'table_cell', getAttrs: (tok) => align(tok) },
  html_block: { node: 'source_block', getAttrs: (tok) => ({ source: tok.content.replace(/\n$/, '') }) },
});
// Inline HTML only reaches here from a paste: it stays as the text it was typed as.
(parser as unknown as { tokenHandlers: Record<string, (s: { addText(t: string): void }, t: Token) => void> })
  .tokenHandlers.html_inline = (state, tok) => state.addText(tok.content);

// ---------------------------------------------------------------- writing --

/** `_` unless the run touches a letter on either side (then `*`, which works inside a word). */
type Out = { out: string };
const outOf = (s: MarkdownSerializerState) => (s as unknown as Out).out;
const SubState = MarkdownSerializerState as unknown as new (nodes: unknown, marks: unknown, options: unknown) => MarkdownSerializerState;

function emDelim(state: MarkdownSerializerState, mark: Mark, parent: PMNode, index: number): string {
  const before = outOf(state).slice(-1);
  let j = index;
  while (j < parent.childCount && mark.isInSet(parent.child(j).marks)) j++;
  const next = j < parent.childCount ? parent.child(j) : null;
  const after = next?.isText ? next.text!.charAt(0) : '';
  return /\w/.test(before) || /\w/.test(after) ? '*' : '_';
}
const EM = new WeakMap<MarkdownSerializerState, string[]>();

/** Pictures still uploading, failed, or waiting for words are not written. */
export const pictureWritten = (n: PMNode) => !!n.attrs.src && !n.attrs.status;

function taskPrefix(item: PMNode) {
  return item.attrs.checked == null ? '' : item.attrs.checked ? '[x] ' : '[ ] ';
}

/**
 * Two lists of one kind side by side would read back as one list: the second
 * takes the other marker (`*`, or `1)`), which is what starts a new list.
 */
const LAST = new WeakMap<MarkdownSerializerState, string>();
function touching(state: MarkdownSerializerState, node: PMNode, usual: string, other: string): string {
  const st = state as unknown as { closed: PMNode | null; flushClose(size: number): void };
  const closed = st.closed;
  const adjacent = !!closed && closed.type === node.type;
  const mark = adjacent && LAST.get(state) === usual ? other : usual;
  LAST.set(state, mark);
  // The other marker already starts a new list: one blank line, not the library's two.
  if (adjacent) st.flushClose(2);
  return mark;
}

function cellText(state: MarkdownSerializerState, cell: PMNode): string {
  const sub = new SubState(serializer.nodes, serializer.marks, { ...state.options });
  sub.renderInline(cell);
  const s = outOf(sub).replace(/\\\n/g, ' ').replace(/\n/g, ' ').replace(/(^|[^\\])\|/g, '$1\\|').replace(/(^|[^\\])\|/g, '$1\\|').trim();
  return s || ' ';
}

const DELIM_ROW: Record<string, string> = { left: ':---', center: ':---:', right: '---:' };

export const serializer = new MarkdownSerializer({
  blockquote(state, node) { state.wrapBlock('> ', null, node, () => state.renderContent(node)); },
  code_block(state, node) {
    const backticks = node.textContent.match(/`{3,}/gm);
    const fence = backticks ? `${backticks.sort().slice(-1)[0]}\`` : '```';
    state.write(`${fence}${node.attrs.params || ''}\n`);
    state.text(node.textContent, false);
    state.write('\n');
    state.write(fence);
    state.closeBlock(node);
  },
  heading(state, node) {
    state.write(`${state.repeat('#', node.attrs.level)} `);
    state.renderInline(node, false);
    state.closeBlock(node);
  },
  horizontal_rule(state, node) { state.write('---'); state.closeBlock(node); },
  bullet_list(state, node) {
    const b = touching(state, node, '-', '*');
    state.renderList(node, '  ', (i) => `${b} ${taskPrefix(node.child(i))}`);
  },
  ordered_list(state, node) {
    const d = touching(state, node, '.', ')');
    const start = node.attrs.order ?? 1;
    const maxW = String(start + node.childCount - 1).length;
    const space = state.repeat(' ', maxW + 2);
    state.renderList(node, space, (i) => {
      const n = String(start + i);
      return `${state.repeat(' ', maxW - n.length)}${n}${d} ${taskPrefix(node.child(i))}`;
    });
  },
  list_item(state, node) { state.renderContent(node); },
  paragraph(state, node, parent) {
    // An empty paragraph between blocks writes nothing, and leaves the block before it "closed"
    // (so two lists around it still read back as two lists).
    if (parent.type.name === 'doc' && !node.content.content.some((c) => c.type.name !== 'hard_break')) return;
    state.renderInline(node);
    state.closeBlock(node);
  },
  image(state, node) {
    if (!pictureWritten(node)) return;
    state.write(`![${state.esc(node.attrs.alt || '')}](${String(node.attrs.src).replace(/[()\s]/g, (c) => (c === ' ' ? '%20' : `\\${c}`))}${
      node.attrs.title ? ` "${String(node.attrs.title).replace(/"/g, '\\"')}"` : ''})`);
  },
  mention(state, node) {
    // The label as picked, a `@` before a name (how a plain reader knows it is one); a date's words from its id.
    // A reference into a resource (a pull request, a card, a message) is a pasted address, not a picked name: no `@`.
    const words = node.attrs.kind === 'date' ? String(node.attrs.label || node.attrs.id)
      : node.attrs.anchor ? String(node.attrs.label || node.attrs.id) : `@${node.attrs.label || node.attrs.id}`;
    state.write(`[${state.esc(words)}](iluisa:${mentionAddress(node)})`);
  },
  hard_break(state, node, parent, index) {
    for (let i = index + 1; i < parent.childCount; i++) {
      if (parent.child(i).type !== node.type) { state.write('\\\n'); return; }
    }
  },
  text(state, node) { state.text(node.text!, !(state as unknown as { inAutolink?: boolean }).inAutolink); },
  table(state, node) {
    const rows: string[][] = [];
    const aligns: (string | null)[] = [];
    node.forEach((row, _o, r) => {
      const cells: string[] = [];
      row.forEach((cell) => { cells.push(cellText(state, cell)); if (r === 0) aligns.push(cell.attrs.align); });
      rows.push(cells);
    });
    const width = Math.max(1, ...rows.map((r) => r.length));
    const line = (cells: string[]) => `| ${Array.from({ length: width }, (_x, i) => cells[i] ?? ' ').join(' | ')} |`;
    const out = [line(rows[0] ?? []), `| ${Array.from({ length: width }, (_x, i) => DELIM_ROW[aligns[i] ?? ''] ?? '---').join(' | ')} |`, ...rows.slice(1).map(line)];
    state.text(out.join('\n'), false);
    state.closeBlock(node);
  },
  table_row() { /* written by `table` */ },
  table_cell() { /* written by `table` */ },
  table_header() { /* written by `table` */ },
  source_block(state, node) { state.text(node.attrs.source, false); state.closeBlock(node); },
}, {
  em: {
    open: (state, mark, parent, index) => {
      const d = emDelim(state, mark, parent, index);
      const stack = EM.get(state) ?? [];
      stack.push(d);
      EM.set(state, stack);
      return d;
    },
    close: (state) => EM.get(state)?.pop() ?? '_',
    mixable: true,
    expelEnclosingWhitespace: true,
  },
  strong: { open: '**', close: '**', mixable: true, expelEnclosingWhitespace: true },
  strike: { open: '~~', close: '~~', mixable: true, expelEnclosingWhitespace: true },
  link: {
    open(state, mark, parent, index) {
      const auto = isPlainURL(mark, parent, index);
      (state as unknown as { inAutolink?: boolean }).inAutolink = auto;
      return auto ? '<' : '[';
    },
    close(state, mark) {
      const s = state as unknown as { inAutolink?: boolean };
      const auto = s.inAutolink;
      s.inAutolink = undefined;
      return auto ? '>' : `](${String(mark.attrs.href).replace(/[()"\s]/g, (c) => (c === ' ' ? '%20' : `\\${c}`))}${mark.attrs.title ? ` "${String(mark.attrs.title).replace(/"/g, '\\"')}"` : ''})`;
    },
    mixable: true,
  },
  code: {
    open: (_s, _m, parent, index) => backticksFor(parent.child(index), -1),
    close: (_s, _m, parent, index) => backticksFor(parent.child(index - 1), 1),
    escape: false,
  },
}, {
  // Typed `<b>` or `&amp;` stays text; `1)` at a line start stays a sentence.
  escapeExtraCharacters: /<(?=[A-Za-z/!?])|&(?=#?[A-Za-z0-9]+;)|^(?=\d+\)\s)/g,
});

function backticksFor(node: PMNode, side: number) {
  const ticks = /`+/g;
  let m: RegExpExecArray | null;
  let len = 0;
  if (node.isText) while ((m = ticks.exec(node.text!))) len = Math.max(len, m[0].length);
  let result = len > 0 && side > 0 ? ' `' : '`';
  for (let i = 0; i < len; i++) result += '`';
  if (len > 0 && side < 0) result += ' ';
  return result;
}

function isPlainURL(link: Mark, parent: PMNode, index: number) {
  if (link.attrs.title || !/^(https?|mailto):/i.test(link.attrs.href)) return false;
  const content = parent.child(index);
  if (!content.isText || content.text !== link.attrs.href || content.marks[content.marks.length - 1] !== link) return false;
  return index === parent.childCount - 1 || !link.isInSet(parent.child(index + 1).marks);
}

// ------------------------------------------------- blocks and their source --

/** One top-level block as parsed: its nodes and the exact text they came from. */
export interface SourceBlock { nodes: PMNode[]; text: string }
/** A parsed document and what writing it back needs. */
export interface Parsed {
  doc: PMNode;
  blocks: SourceBlock[];
  /** `gaps[k]`: the text between block k-1 and block k (`gaps[0]` unused). */
  gaps: string[];
  lead: string;
  trail: string;
}

const FOOTNOTE = /\[\^[^\]\s]+\]/;
const FRONT_MATTER = /^---[ \t]*\n[\s\S]*?\n(?:---|\.\.\.)[ \t]*(?:\n|$)/;

const sourceBlock = (text: string) => schema.nodes.source_block.create({ source: text });

/** Whether a block's tokens hold something the rich editor cannot draw. */
function opaque(tokens: Token[], text: string) {
  if (FOOTNOTE.test(text)) return true;
  const walk = (ts: Token[]): boolean => ts.some((t) => t.type === 'html_block' || t.type === 'html_inline' || (t.children ? walk(t.children) : false));
  return walk(tokens);
}

/** Parses Markdown (LF line breaks) for the rich editor. */
export function parseMarkdown(src: string): Parsed {
  const env: Record<string, unknown> = {};
  const lineStart = [0];
  for (let i = 0; i < src.length; i++) if (src.charCodeAt(i) === 10) lineStart.push(i + 1);
  const nLines = lineStart.length;
  const startOf = (line: number) => (line < nLines ? lineStart[line] : src.length);
  const endOf = (line: number) => (line < nLines ? lineStart[line] - 1 : src.length);

  const ranges: { a: number; b: number; tokens: Token[] | null }[] = [];
  let from = 0;
  const fm = FRONT_MATTER.exec(src);
  if (fm) {
    const lines = fm[0].replace(/\n$/, '').split('\n').length;
    ranges.push({ a: 0, b: lines, tokens: null });
    from = lines;
  }
  const body = fm ? src.slice(startOf(from)) : src;
  const tokens = tokenizer.parse(body, env);
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.level !== 0 || !t.map || t.nesting === -1) continue;
    let j = i;
    if (t.nesting === 1) {
      let depth = 0;
      for (; j < tokens.length; j++) {
        depth += tokens[j].nesting;
        if (depth === 0) break;
      }
    }
    ranges.push({ a: t.map[0] + from, b: t.map[1] + from, tokens: tokens.slice(i, j + 1) });
    i = j;
  }
  // Lines no block claimed but holding text (link reference definitions): kept as source.
  const claimed = new Array<boolean>(nLines).fill(false);
  for (const r of ranges) for (let l = r.a; l < r.b; l++) claimed[l] = true;
  const lineText = (l: number) => src.slice(startOf(l), endOf(l + 1));
  for (let l = 0; l < nLines; l++) {
    if (claimed[l] || !lineText(l).trim()) continue;
    let b = l + 1;
    while (b < nLines && !claimed[b] && lineText(b).trim()) b++;
    ranges.push({ a: l, b, tokens: null });
    for (let k = l; k < b; k++) claimed[k] = true;
    l = b - 1;
  }
  ranges.sort((x, y) => x.a - y.a);

  const blocks: SourceBlock[] = [];
  const gaps: string[] = [];
  let prevEnd = -1;
  for (const r of ranges) {
    // A block's text ends at its last line with text (a list's map can take the blank lines after it).
    while (r.b > r.a + 1 && !lineText(r.b - 1).trim()) r.b--;
    const a = startOf(r.a);
    const b = Math.max(a, endOf(r.b));
    const text = src.slice(a, b);
    gaps.push(prevEnd < 0 ? '' : src.slice(prevEnd, a));
    prevEnd = b;
    let nodes: PMNode[];
    if (!r.tokens || opaque(r.tokens, text)) nodes = [sourceBlock(text)];
    else {
      try {
        const doc = parser.parse(text, env);
        nodes = [];
        doc.forEach((n) => nodes.push(n));
        if (!nodes.length) nodes = [sourceBlock(text)];
      } catch {
        nodes = [sourceBlock(text)];
      }
    }
    blocks.push({ nodes, text });
  }
  const lead = blocks.length ? src.slice(0, startOf(ranges[0].a)) : '';
  const trail = blocks.length ? src.slice(prevEnd) : src;
  const all = blocks.flatMap((b) => b.nodes);
  const doc = schema.topNodeType.create(null, all.length ? all : [schema.nodes.paragraph.create()]);
  return { doc, blocks, gaps, lead, trail };
}

/** Markdown for a list of block nodes, in the canonical style. */
export function toMarkdown(nodes: PMNode | readonly PMNode[]): string {
  const list = Array.isArray(nodes) ? nodes : [];
  if (!Array.isArray(nodes)) (nodes as PMNode).forEach((n) => list.push(n));
  return serializer.serialize(schema.topNodeType.create(null, list)).replace(/\n+$/, '');
}

const sameGroup = (g: SourceBlock, kids: readonly PMNode[], i: number) =>
  g.nodes.length > 0 && i + g.nodes.length <= kids.length && g.nodes.every((n, k) => n === kids[i + k] || eqIgnoringIds(n, kids[i + k]));

/**
 * Writes the document back. Blocks unchanged since `parsed` are their
 * original text (and the space between two such neighbours is too); the rest
 * is written in the canonical style.
 */
export function writeMarkdown(doc: PMNode, parsed: Parsed): string {
  const kids: PMNode[] = [];
  doc.forEach((n) => kids.push(n));
  // A lone empty paragraph is an empty document.
  if (kids.length === 1 && kids[0].type === schema.nodes.paragraph && kids[0].content.size === 0) return parsed.blocks.length ? '' : parsed.trail;
  const parts: string[] = [];
  let pointer = 0;
  let prevOrig = -1;
  let pending: PMNode[] = [];
  const flush = () => {
    if (!pending.length) return;
    const text = toMarkdown(pending);
    pending = [];
    if (!text) return;
    if (parts.length) parts.push('\n\n');
    parts.push(text);
    prevOrig = -1;
  };
  for (let i = 0; i < kids.length;) {
    let match = -1;
    for (let k = pointer; k < parsed.blocks.length && k < pointer + 64; k++) {
      if (sameGroup(parsed.blocks[k], kids, i)) { match = k; break; }
    }
    if (match < 0) { pending.push(kids[i]); i++; continue; }
    flush();
    const g = parsed.blocks[match];
    if (parts.length) parts.push(prevOrig >= 0 && match === prevOrig + 1 ? parsed.gaps[match] : '\n\n');
    parts.push(g.text);
    prevOrig = match;
    pointer = match + 1;
    i += g.nodes.length;
  }
  flush();
  if (!parts.length) return '';
  return parsed.lead + parts.join('') + parsed.trail;
}

/** Markdown that a paste of plain text probably meant as Markdown. */
export function looksLikeMarkdown(text: string): boolean {
  return /^(#{1,6}\s|\s*[-*+]\s|\s*\d+[.)]\s|>\s|```|\|.*\|\s*$|---\s*$)/m.test(text)
    || /\*\*[^*\n]+\*\*|__[^_\n]+__|~~[^~\n]+~~|\[[^\]\n]+\]\([^)\s]+\)|`[^`\n]+`/.test(text);
}

/** Parses Markdown to a document with no source kept (a paste, an insert). */
export function parseFragment(src: string): PMNode {
  return parseMarkdown(src.replace(/\r\n?/g, '\n')).doc;
}
