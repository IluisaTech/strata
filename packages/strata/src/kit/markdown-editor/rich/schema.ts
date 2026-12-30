/**
 * The rich editor's document: what GitHub-flavoured Markdown can hold, and
 * nothing it cannot. Every node and mark here has a Markdown form, so the
 * stored value is always Markdown.
 *
 * - Blocks: paragraph, heading (1–6), quote, code block, divider, bulleted and
 *   numbered lists (an item with `checked` set is a checklist item), table
 *   (cells hold one line of text), and `source_block`: Markdown the editor
 *   cannot draw (raw HTML, footnotes), kept byte for byte as an opaque chip.
 * - Inline: text, hard break, picture, mention (a person, group, AI agent,
 *   resource or date, by id: `[@Ada](iluisa:person/<id>)`).
 * - Marks: bold, italic, strikethrough, code, link. No underline: Markdown
 *   has none and the kit's renderer draws no raw HTML.
 */
import { Schema, type DOMOutputSpec, type Node as PMNode } from 'prosemirror-model';
import { tableNodes } from 'prosemirror-tables';
import { mentionDateLabel, mentionOf } from '../../markdownSafe';

/** A mention's address after `iluisa:`: `kind/id`, and `#anchor` for a resource that points inside itself. */
export function mentionAddress(n: PMNode): string {
  return `${n.attrs.kind}/${n.attrs.id}${n.attrs.anchor ? `#${n.attrs.anchor}` : ''}`;
}

/** What a mention reads as in the text: a date from its id, anything else by its label. */
export function mentionText(n: PMNode): string {
  return n.attrs.kind === 'date' ? mentionDateLabel(n.attrs.id) : String(n.attrs.label || n.attrs.id);
}

const table = tableNodes({
  tableGroup: 'block',
  cellContent: 'inline*',
  cellAttributes: {
    align: {
      default: null,
      getFromDOM: (dom) => {
        const a = (dom as HTMLElement).getAttribute('data-align') ?? (dom as HTMLElement).style?.textAlign;
        return a === 'left' || a === 'center' || a === 'right' ? a : null;
      },
      setDOMAttr: (value, attrs) => { if (value) attrs.style = `text-align: ${value}`; },
    },
  },
});

/**
 * An address the editor never draws as one: a scheme the browser would run (`javascript:`, `vbscript:`, `data:`),
 * read as the browser reads it, with whitespace and control characters stripped. Defense in depth: the validators
 * (`markdown-core`) refuse such a value before it is stored, and the drawing drops it if one arrives anyway.
 */
export function scriptUrl(v: unknown): boolean {
  // eslint-disable-next-line no-control-regex
  return typeof v === 'string' && /^(javascript|vbscript|data):/i.test(v.replace(/[\u0000-\u0020\u007f-\u009f]/g, ''));
}
const drawnUrl = (v: unknown): string => (scriptUrl(v) ? '' : String(v ?? ''));

/** Only these survive a paste or a parse: everything else about a picture or link is dropped. */
const textOf = (n: PMNode) => n.textContent;

/**
 * A block's stable id (`blockId`): a link's `#b=<id>` and an agent's "this section" keep pointing at the block
 * through edits, moves and other people's changes. Kept in the document (and so in a shared Yjs document, where
 * each node's attributes travel with it) and drawn as `data-block-id`; never written to Markdown and never read
 * from a paste (a pasted block is a new block). `markdown-core/blockIds` gives, keeps and de-duplicates them.
 */
const blockId = { blockId: { default: null as string | null } };
/** `data-block-id` when the block has an id. */
const idAttrs = (n: PMNode): Record<string, string> => (n.attrs.blockId ? { 'data-block-id': String(n.attrs.blockId) } : {});

export const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: {
      attrs: blockId,
      content: 'inline*',
      group: 'block',
      parseDOM: [{ tag: 'p' }],
      toDOM: (n): DOMOutputSpec => ['p', idAttrs(n), 0],
    },
    heading: {
      attrs: { level: { default: 1 }, ...blockId },
      content: 'inline*',
      group: 'block',
      defining: true,
      // Drawn as the `Markdown` renderer draws it (its default `headingBase`): "#" is an h2, so the
      // text wears the renderer's sizes; `data-level` keeps the level through the editor's own copy and paste.
      parseDOM: [
        { tag: 'h1[data-level],h2[data-level],h3[data-level],h4[data-level],h5[data-level],h6[data-level]', priority: 60, getAttrs: (d) => {
          const level = Number((d as HTMLElement).getAttribute('data-level'));
          return level >= 1 && level <= 6 ? { level } : false;
        } },
        ...[1, 2, 3, 4, 5, 6].map((level) => ({ tag: `h${level}`, attrs: { level } })),
      ],
      toDOM: (n): DOMOutputSpec => [`h${Math.min(6, n.attrs.level + 1)}`, { 'data-level': String(n.attrs.level), ...idAttrs(n) }, 0],
    },
    blockquote: {
      attrs: blockId,
      content: 'block+',
      group: 'block',
      defining: true,
      parseDOM: [{ tag: 'blockquote' }],
      toDOM: (n): DOMOutputSpec => ['blockquote', idAttrs(n), 0],
    },
    code_block: {
      attrs: { params: { default: '' }, ...blockId },
      content: 'text*',
      marks: '',
      group: 'block',
      code: true,
      defining: true,
      parseDOM: [{ tag: 'pre', preserveWhitespace: 'full', getAttrs: () => ({ params: '' }) }],
      // The renderer's code block (`.strata-markdown__code` > `pre`), without its copy button.
      toDOM: (n): DOMOutputSpec => ['div', { class: 'strata-markdown__code', ...idAttrs(n) }, ['pre', { class: 'strata-markdown__pre', spellcheck: 'false' }, ['code', 0]]],
    },
    horizontal_rule: {
      attrs: blockId,
      group: 'block',
      parseDOM: [{ tag: 'hr' }],
      toDOM: (n): DOMOutputSpec => ['hr', idAttrs(n)],
    },
    bullet_list: {
      attrs: { tight: { default: true }, ...blockId },
      content: 'list_item+',
      group: 'block',
      parseDOM: [{ tag: 'ul', getAttrs: (d) => ({ tight: !(d as HTMLElement).querySelector(':scope > li > p + p') }) }],
      toDOM: (n): DOMOutputSpec => ['ul', idAttrs(n), 0],
    },
    ordered_list: {
      attrs: { order: { default: 1 }, tight: { default: true }, ...blockId },
      content: 'list_item+',
      group: 'block',
      parseDOM: [{
        tag: 'ol',
        getAttrs: (d) => {
          const start = Number((d as HTMLElement).getAttribute('start') ?? 1);
          return { order: Number.isInteger(start) && start >= 0 ? start : 1, tight: true };
        },
      }],
      toDOM: (n): DOMOutputSpec => (n.attrs.order === 1 ? ['ol', idAttrs(n), 0] : ['ol', { start: n.attrs.order, ...idAttrs(n) }, 0]),
    },
    list_item: {
      /** `null`: a plain item. `true` / `false`: a checklist item, ticked or not. */
      attrs: { checked: { default: null }, ...blockId },
      content: 'block+',
      defining: true,
      parseDOM: [{
        tag: 'li',
        getAttrs: (d) => {
          const el = d as HTMLElement;
          const v = el.getAttribute('data-checked');
          return { checked: v === 'true' ? true : v === 'false' ? false : null };
        },
      }],
      toDOM: (n): DOMOutputSpec => (n.attrs.checked == null ? ['li', idAttrs(n), 0] : ['li', { 'data-checked': String(n.attrs.checked), ...idAttrs(n) }, 0]),
    },
    ...table,
    // The renderer's table box (`.strata-markdown__table`): a boxed DataTable.
    table: { ...table.table, attrs: { ...table.table.attrs, ...blockId }, toDOM: (n): DOMOutputSpec => ['div', { class: 'strata-markdown__table', ...idAttrs(n) }, ['table', ['tbody', 0]]] },
    // Cells hold inline text (they are textblocks), so a gap cursor would be
    // "valid" between cells: an arrow off the table's edge then left the caret
    // in the row and typing made a new cell. The caret leaves the table instead.
    table_row: { ...table.table_row, allowGapCursor: false },
    image: {
      inline: true,
      group: 'inline',
      draggable: true,
      attrs: {
        src: { default: '' },
        alt: { default: '' },
        title: { default: null },
        /** While a file uploads: its id (never written to Markdown). */
        upload: { default: null },
        /** A local preview (`blob:`) drawn while it uploads or after it failed. */
        preview: { default: null },
        /** `uploading` | `failed` | `describe` (uploaded, waiting for words) | null. */
        status: { default: null },
        /** How far an upload has gone, 0 to 1, when the app reports it (never written to Markdown). */
        progress: { default: null },
      },
      parseDOM: [{
        tag: 'img[src]',
        getAttrs: (d) => {
          const el = d as HTMLElement;
          return { src: el.getAttribute('src') ?? '', alt: el.getAttribute('alt') ?? '', title: el.getAttribute('title') };
        },
      }],
      toDOM: (n): DOMOutputSpec => ['img', { src: drawnUrl(n.attrs.src), alt: n.attrs.alt, title: n.attrs.title }],
    },
    /**
     * A person, group, AI agent, resource or date, by id: one atom the caret steps over and one Backspace
     * removes, as a Google Docs chip. Written `[@label](iluisa:<kind>/<id>)`; the label is the name when it was
     * picked, and a reader shows the current one.
     */
    mention: {
      inline: true,
      group: 'inline',
      atom: true,
      selectable: true,
      // `anchor`: where inside a resource it points (`pr=42`), written after `#`; empty for everything else.
      attrs: { kind: { default: 'person' }, id: { default: '' }, label: { default: '' }, anchor: { default: '' } },
      leafText: (n) => mentionText(n),
      parseDOM: [{
        tag: 'span[data-mention]',
        getAttrs: (d) => {
          const el = d as HTMLElement;
          const written = el.getAttribute('data-mention') ?? '';
          const anchored = mentionOf(`iluisa:${written}`, { anchors: true });
          if (anchored) return { kind: anchored.kind, id: anchored.id, anchor: anchored.anchor ?? '', label: el.getAttribute('data-label') ?? el.textContent ?? '' };
          const [kind, ...id] = written.split('/');
          return kind && id.length ? { kind, id: id.join('/'), label: el.getAttribute('data-label') ?? el.textContent ?? '' } : false;
        },
      }],
      toDOM: (n): DOMOutputSpec => {
        const attrs = { class: 'strata-md-rich-mention', 'data-mention': mentionAddress(n), 'data-kind': n.attrs.kind, 'data-label': n.attrs.label, contenteditable: 'false' };
        if (n.attrs.kind === 'date') return ['time', { ...attrs, datetime: n.attrs.id }, mentionText(n)];
        if (n.attrs.kind === 'agent') return ['span', attrs, mentionText(n), ['span', { class: 'strata-markdown__agent', 'aria-hidden': 'true' }, 'AI'], ['span', { class: 'strata-md-editor__hidden' }, ' (AI agent)']];
        return ['span', attrs, mentionText(n)];
      },
    },
    hard_break: {
      inline: true,
      group: 'inline',
      selectable: false,
      parseDOM: [{ tag: 'br' }],
      toDOM: (): DOMOutputSpec => ['br'],
    },
    /** Markdown the editor cannot draw: kept as written, edited as Markdown. */
    source_block: {
      attrs: { source: { default: '' }, ...blockId },
      group: 'block',
      atom: true,
      selectable: true,
      parseDOM: [{ tag: 'div[data-md-source]', getAttrs: (d) => ({ source: (d as HTMLElement).getAttribute('data-md-source') ?? '' }) }],
      toDOM: (n): DOMOutputSpec => ['div', { 'data-md-source': n.attrs.source, ...idAttrs(n) }, textOf(n)],
    },
    text: { group: 'inline' },
  },
  marks: {
    link: {
      attrs: { href: {}, title: { default: null } },
      inclusive: false,
      parseDOM: [{
        tag: 'a[href]',
        getAttrs: (d) => ({ href: (d as HTMLElement).getAttribute('href'), title: (d as HTMLElement).getAttribute('title') }),
      }],
      toDOM: (m): DOMOutputSpec => ['a', { href: drawnUrl(m.attrs.href), title: m.attrs.title, rel: 'noopener noreferrer nofollow' }, 0],
    },
    em: {
      parseDOM: [
        { tag: 'i' }, { tag: 'em' },
        { style: 'font-style=italic' },
        { style: 'font-style=normal', clearMark: (m) => m.type.name === 'em' },
      ],
      toDOM: (): DOMOutputSpec => ['em', 0],
    },
    strong: {
      parseDOM: [
        { tag: 'strong' },
        // Google Docs wraps a whole copy in `<b style="font-weight:normal">`: that is not bold.
        { tag: 'b', getAttrs: (d) => (d as HTMLElement).style?.fontWeight !== 'normal' && null },
        { style: 'font-weight=400', clearMark: (m) => m.type.name === 'strong' },
        { style: 'font-weight=normal', clearMark: (m) => m.type.name === 'strong' },
        { style: 'font-weight', getAttrs: (v) => /^(bold(er)?|[6-9]\d{2,})$/.test(v as string) && null },
      ],
      toDOM: (): DOMOutputSpec => ['strong', 0],
    },
    strike: {
      parseDOM: [
        { tag: 's' }, { tag: 'del' }, { tag: 'strike' },
        { style: 'text-decoration', getAttrs: (v) => /line-through/.test(v as string) && null },
        { style: 'text-decoration-line', getAttrs: (v) => /line-through/.test(v as string) && null },
      ],
      toDOM: (): DOMOutputSpec => ['s', 0],
    },
    code: {
      excludes: '_',
      code: true,
      parseDOM: [{ tag: 'code' }],
      toDOM: (): DOMOutputSpec => ['code', 0],
    },
  },
});

export type RichNode = PMNode;
