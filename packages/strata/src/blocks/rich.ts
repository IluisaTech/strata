/**
 * `renderRich`: a block's rich prop (Markdown) as HTML, for the server render,
 * the client and the editor alike, so all three agree byte for byte.
 *
 * Only a small subset is read, and only what the prop allows: paragraphs;
 * bullet and numbered lists; headings 3 and 4; bold, italic, code and links.
 * Everything else is text: every character is escaped, raw HTML is shown as
 * written, and a link whose address is not `https`, `http`, `mailto` or a path
 * on this site keeps its words and loses the link. There is no way to emit an
 * attribute but `href`, or an element outside the list above.
 */
import { isSafeHref } from '../slots/core';
import type { RichBlock, RichMark } from './contract';

export interface RichOptions {
  marks?: readonly RichMark[];
  blocks?: readonly RichBlock[];
}

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c]);

const PUNCT = /[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]/;
const WORD = /[\p{L}\p{N}]/u;

function findClose(s: string, from: number, delim: string): number {
  for (let i = from; i <= s.length - delim.length; i++) {
    if (s[i] === '\\') { i++; continue; }
    if (s.startsWith(delim, i)) {
      // A closer follows something that isn't a space, and (for one character) isn't part of a longer run.
      if (i === from || /\s/.test(s[i - 1])) continue;
      if (delim.length === 1 && (s[i + 1] === delim || s[i - 1] === delim)) continue;
      if (delim[0] === '_' && WORD.test(s[i + delim.length] ?? '')) continue;
      return i;
    }
  }
  return -1;
}

/** The `]` that ends a link label starting after `from`, skipping escapes and nested brackets. */
function findLabelEnd(s: string, from: number): number {
  let depth = 0;
  for (let i = from; i < s.length; i++) {
    if (s[i] === '\\') { i++; continue; }
    if (s[i] === '[') depth++;
    else if (s[i] === ']') { if (depth === 0) return i; depth--; }
  }
  return -1;
}

/** The `)` that ends a link destination starting at `from`, with balanced parentheses inside. */
function findParenEnd(s: string, from: number): number {
  let depth = 0;
  for (let i = from; i < s.length; i++) {
    if (s[i] === '\\') { i++; continue; }
    if (s[i] === '\n') return -1;
    if (s[i] === '(') depth++;
    else if (s[i] === ')') { if (depth === 0) return i; depth--; }
  }
  return -1;
}

export function renderInline(s: string, marks: ReadonlySet<RichMark>): string {
  let out = '';
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '\\' && i + 1 < s.length && PUNCT.test(s[i + 1])) { out += escapeHtml(s[i + 1]); i += 2; continue; }
    if (c === '\\' && s[i + 1] === '\n') { out += ' '; i += 2; continue; }
    if (c === '`') {
      let n = 1;
      while (s[i + n] === '`') n++;
      const fence = '`'.repeat(n);
      const end = s.indexOf(fence, i + n);
      if (end > 0) {
        const code = s.slice(i + n, end).replace(/\n/g, ' ');
        const inner = escapeHtml(code.length > 2 && code.startsWith(' ') && code.endsWith(' ') ? code.slice(1, -1) : code);
        out += marks.has('code') ? `<code>${inner}</code>` : inner;
        i = end + n;
        continue;
      }
      out += escapeHtml(fence); i += n; continue;
    }
    if (c === '[') {
      const close = findLabelEnd(s, i + 1);
      if (close > 0 && s[close + 1] === '(') {
        const end = findParenEnd(s, close + 2);
        if (end > 0) {
          let target = s.slice(close + 2, end).trim();
          const title = /^(\S+)\s+"[^"]*"$/.exec(target);
          if (title) target = title[1];
          if (target.startsWith('<') && target.endsWith('>')) target = target.slice(1, -1);
          target = target.replace(/\\([!-/:-@[-`{-~])/g, '$1');
          const label = renderInline(s.slice(i + 1, close), marks);
          out += marks.has('link') && isSafeHref(target) ? `<a href="${escapeHtml(target)}">${label}</a>` : label;
          i = end + 1;
          continue;
        }
      }
    }
    if (c === '*' || c === '_') {
      const leftWord = WORD.test(s[i - 1] ?? '');
      const strong = s[i + 1] === c;
      const delim = strong ? c + c : c;
      const next = s[i + delim.length] ?? '';
      if (next && !/\s/.test(next) && !(c === '_' && leftWord)) {
        const end = findClose(s, i + delim.length, delim);
        if (end > 0) {
          const inner = renderInline(s.slice(i + delim.length, end), marks);
          const tag = strong ? 'strong' : 'em';
          const allowed = strong ? marks.has('bold') : marks.has('italic');
          out += allowed ? `<${tag}>${inner}</${tag}>` : inner;
          i = end + delim.length;
          continue;
        }
      }
    }
    out += escapeHtml(c);
    i++;
  }
  return out;
}

const BULLET = /^\s{0,3}[-*+]\s+(.*)$/;
const ORDERED = /^\s{0,3}(\d{1,9})[.)]\s+(.*)$/;
const HEADING = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/;

/**
 * Renders a rich prop's Markdown to HTML with only what the prop allows.
 * Defaults: bold, italic and link; paragraphs only.
 */
export function renderRich(markdown: string, options: RichOptions = {}): string {
  const marks = new Set<RichMark>(options.marks ?? ['bold', 'italic', 'link']);
  const blocks = new Set<RichBlock>(options.blocks ?? ['paragraph']);
  const lines = String(markdown ?? '').replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  let para: string[] = [];
  let list: { ordered: boolean; start: number; items: string[] } | null = null;

  const flushPara = () => {
    if (para.length) out.push(`<p>${renderInline(para.join('\n').trim(), marks).replace(/\n/g, ' ')}</p>`);
    para = [];
  };
  const flushList = () => {
    if (!list) return;
    const items = list.items.map((t) => `<li>${renderInline(t.trim(), marks).replace(/\n/g, ' ')}</li>`).join('');
    out.push(list.ordered ? `<ol${list.start !== 1 ? ` start="${list.start}"` : ''}>${items}</ol>` : `<ul>${items}</ul>`);
    list = null;
  };

  for (const line of lines) {
    if (!line.trim()) { flushPara(); flushList(); continue; }
    const h = HEADING.exec(line);
    if (h && (h[1].length === 3 || h[1].length === 4) && blocks.has(h[1].length === 3 ? 'heading3' : 'heading4')) {
      flushPara(); flushList();
      const tag = `h${h[1].length}`;
      out.push(`<${tag}>${renderInline(h[2], marks)}</${tag}>`);
      continue;
    }
    if (blocks.has('list')) {
      const b = BULLET.exec(line);
      const o = b ? null : ORDERED.exec(line);
      if (b || o) {
        flushPara();
        const ordered = !!o;
        if (!list || list.ordered !== ordered) { flushList(); list = { ordered, start: o ? Number(o[1]) : 1, items: [] }; }
        list.items.push(b ? b[1] : o![2]);
        continue;
      }
      if (list && /^\s{2,}\S/.test(line)) { list.items[list.items.length - 1] += `\n${line.trim()}`; continue; }
    }
    flushList();
    para.push(line);
  }
  flushPara();
  flushList();
  return out.join('');
}

/** The words of a rich prop with no markup (a Layers label, a summary). */
export function richText(markdown: string): string {
  return renderRich(markdown, { marks: [], blocks: ['paragraph', 'list', 'heading3', 'heading4'] })
    .replace(/<\/(p|li|h3|h4)>/g, ' ').replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();
}
