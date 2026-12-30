/**
 * Pasted HTML, made into what the document can hold.
 *
 * Kept: headings, paragraphs, bold, italic, strikethrough, code, links,
 * lists (nested, numbered, checklists), quotes, tables and pictures.
 * Dropped: fonts, colours, sizes, classes, inline styles, ids, scripts,
 * Office markup. Each source has a known shape:
 *
 * - Word and Outlook (`mso-` styles): a list item is a `<p>` with
 *   `mso-list: lN levelM` and a marker in a `mso-list: Ignore` span; they
 *   become real nested lists, numbered when the marker is a number or letter.
 * - Google Docs: the copy is wrapped in `<b style="font-weight:normal"
 *   id="docs-internal-guid-…">` (not bold); bold, italic and strikethrough
 *   are `<span style>`s; nested lists are `<ul>` directly inside `<ul>`;
 *   checklists are `<li role="checkbox" aria-checked>`.
 * - Quip and web pages: ordinary HTML; a checklist is an `<li>` holding a
 *   checkbox `<input>` or a `checked` class.
 *
 * Table cells hold one line: a cell's paragraphs, headings and list items
 * join with a space (list markers drop), and the first row is the header.
 * Pictures keep their address only when it is on this site (fail closed);
 * one from elsewhere is replaced by its description, if it has one.
 */
import { mentionOf, safeHref } from '../../markdownSafe';

const DROP = 'style, script, noscript, template, meta, link, title, head, xml, object, embed, iframe, frame, svg, math, button, select, textarea, form';
const KEEP_ATTRS: Record<string, string[]> = {
  a: ['href', 'title'],
  img: ['src', 'alt', 'title'],
  ol: ['start'],
  li: ['data-checked'],
  th: ['data-align'],
  td: ['data-align'],
  // The editor draws a heading one level down and keeps its level here (schema.ts): its own copy and paste round-trips.
  // A mention chip from the editor's own copy (rebuilt by `mentionChips`): its kind/id and name.
  span: ['data-mention', 'data-label'],
  h2: ['data-level'], h3: ['data-level'], h4: ['data-level'], h5: ['data-level'], h6: ['data-level'],
};

const styleOf = (el: Element) => (el.getAttribute('style') ?? '').toLowerCase();
const isEl = (n: Node | null): n is HTMLElement => !!n && n.nodeType === 1;

/** Turns styled spans into the elements they look like, before styles go. */
function stylesToTags(root: HTMLElement) {
  const doc = root.ownerDocument;
  for (const el of Array.from(root.querySelectorAll<HTMLElement>('span, font'))) {
    const s = styleOf(el);
    const wrap: string[] = [];
    const w = /font-weight:\s*(\d+|bold(?:er)?)/.exec(s)?.[1];
    if (w && (w.startsWith('bold') || Number(w) >= 600)) wrap.push('strong');
    if (/font-style:\s*italic/.test(s)) wrap.push('em');
    if (/text-decoration[^;]*line-through/.test(s)) wrap.push('s');
    if (/vertical-align:\s*(super|sub)/.test(s)) { /* kept as text */ }
    let inner: HTMLElement = el;
    for (const tag of wrap) {
      const m = doc.createElement(tag);
      while (inner.firstChild) m.appendChild(inner.firstChild);
      inner.appendChild(m);
      inner = m;
    }
  }
}

/** Word's list paragraphs → nested `<ul>` / `<ol>`. */
function wordLists(root: HTMLElement) {
  const doc = root.ownerDocument;
  const paras = Array.from(root.querySelectorAll<HTMLElement>('p, h1, h2, h3, h4, h5, h6')).filter((p) => /mso-list:\s*l\d+\s+level\d+/.test(styleOf(p)) || /MsoListParagraph/.test(p.className));
  let stack: { list: HTMLElement; level: number }[] = [];
  let last: HTMLElement | null = null;
  for (const p of paras) {
    const level = Number(/level(\d+)/.exec(styleOf(p))?.[1] ?? 1);
    const marker = Array.from(p.querySelectorAll<HTMLElement>('span')).find((s) => /mso-list:\s*ignore/.test(styleOf(s)));
    const markText = (marker?.textContent ?? '').replace(/ /g, ' ').trim();
    const ordered = /^[(]?([0-9]+|[a-z]{1,3}|[ivxlc]+)[.)]$/i.test(markText);
    // Word puts the marker inside a conditional comment block; the span is what is left of it.
    marker?.remove();
    const li = doc.createElement('li');
    while (p.firstChild) li.appendChild(p.firstChild);
    const contiguous = last && p.previousElementSibling === last;
    if (!contiguous) stack = [];
    while (stack.length && stack[stack.length - 1].level > level) stack.pop();
    let top = stack[stack.length - 1];
    if (!top || top.level < level) {
      const list = doc.createElement(ordered ? 'ol' : 'ul');
      if (top) {
        const parentLi = top.list.lastElementChild ?? top.list.appendChild(doc.createElement('li'));
        parentLi.appendChild(list);
      } else {
        p.before(list);
      }
      top = { list, level };
      stack.push(top);
    }
    top.list.appendChild(li);
    const anchor = stack[0].list;
    p.remove();
    // Keep the next paragraph's "previous sibling" test true: a stand-in after the outer list.
    last = anchor;
  }
}

/** Google Docs nests a list as a sibling `<ul>` inside `<ul>`: move it into the item before it. */
function nestStrayLists(root: HTMLElement) {
  for (const list of Array.from(root.querySelectorAll<HTMLElement>('ul > ul, ul > ol, ol > ul, ol > ol'))) {
    const prev = list.previousElementSibling;
    if (prev && prev.tagName === 'LI') prev.appendChild(list);
    else {
      const li = root.ownerDocument.createElement('li');
      list.before(li);
      li.appendChild(list);
    }
  }
}

function checklists(root: HTMLElement) {
  for (const li of Array.from(root.querySelectorAll<HTMLElement>('li'))) {
    let checked: boolean | null = null;
    const role = li.getAttribute('role');
    if (role === 'checkbox') checked = li.getAttribute('aria-checked') === 'true';
    const box = li.querySelector<HTMLInputElement>(':scope > input[type="checkbox"], :scope > p > input[type="checkbox"], :scope > label > input[type="checkbox"]');
    if (box) { checked = box.checked || box.hasAttribute('checked'); box.remove(); }
    if (checked == null && /(^|\s)(checked|done|complete)(\s|$)/.test(li.className) && /checklist|task/i.test(li.parentElement?.className ?? '')) checked = true;
    if (checked == null && /checklist|task-list|contains-task-list/i.test(li.parentElement?.className ?? '')) checked = /(^|\s)checked(\s|$)/.test(li.className);
    if (checked != null) li.setAttribute('data-checked', String(checked));
    // Google Docs and Quip strike a ticked item through to draw it as done: the tick says that already.
    if (checked) {
      for (const s of Array.from(li.querySelectorAll<HTMLElement>('s, strike, del'))) {
        if (s.closest('li') !== li) continue;
        s.replaceWith(...Array.from(s.childNodes));
      }
    }
  }
}

const BLOCKS = 'p, div, h1, h2, h3, h4, h5, h6, li, blockquote, pre, ul, ol, table, tr, section, article, header, footer';

/** A cell holds one line of text: blocks inside join with a space. */
function flattenCells(root: HTMLElement) {
  const doc = root.ownerDocument;
  for (const cell of Array.from(root.querySelectorAll<HTMLElement>('td, th')).reverse()) {
    const align = (cell.getAttribute('align') ?? cell.style?.textAlign ?? '').toLowerCase();
    if (align === 'left' || align === 'center' || align === 'right') cell.setAttribute('data-align', align);
    if (!cell.querySelector(BLOCKS) && !cell.querySelector('br')) continue;
    const out = doc.createDocumentFragment();
    let pendingSpace = false;
    const walk = (n: Node) => {
      if (n.nodeType === 3) {
        const t = (n.textContent ?? '').replace(/\s+/g, ' ');
        if (!t.trim()) { if (out.childNodes.length) pendingSpace = true; return; }
        if (pendingSpace && out.childNodes.length) out.appendChild(doc.createTextNode(' '));
        pendingSpace = false;
        out.appendChild(doc.createTextNode(t));
        return;
      }
      if (!isEl(n)) return;
      if (n.matches(BLOCKS) || n.tagName === 'BR') {
        if (out.childNodes.length) pendingSpace = true;
        n.childNodes.forEach(walk);
        if (out.childNodes.length) pendingSpace = true;
        return;
      }
      // An inline element (a link, bold, a picture) is kept whole, its inside flattened too.
      if (pendingSpace && out.childNodes.length) out.appendChild(doc.createTextNode(' '));
      pendingSpace = false;
      if (n.querySelector(BLOCKS)) {
        const shell = n.cloneNode(false) as HTMLElement;
        const inner = doc.createElement('span');
        inner.innerHTML = n.innerHTML;
        flattenCells(wrapAsCell(inner));
        shell.append(...Array.from(inner.childNodes));
        out.appendChild(shell);
      } else {
        out.appendChild(n.cloneNode(true));
      }
    };
    cell.childNodes.forEach(walk);
    cell.replaceChildren(out);
  }
  // GFM tables have a header row: the first row's cells become header cells.
  for (const table of Array.from(root.querySelectorAll<HTMLElement>('table'))) {
    const first = table.querySelector('tr');
    if (!first) continue;
    for (const td of Array.from(first.querySelectorAll<HTMLElement>(':scope > td'))) {
      const th = doc.createElement('th');
      for (const a of Array.from(td.attributes)) th.setAttribute(a.name, a.value);
      th.append(...Array.from(td.childNodes));
      td.replaceWith(th);
    }
    // Merged cells cannot be written: a merge across columns keeps its width as empty cells; one across rows is dropped.
    // A cell spanning N columns becomes itself plus N-1 empty cells.
    for (const c of Array.from(table.querySelectorAll('[colspan], [rowspan]'))) {
      const span = Math.min(Number(c.getAttribute('colspan')) || 1, 64);
      for (let k = 1; k < span; k++) c.after(doc.createElement(c.tagName.toLowerCase()));
      c.removeAttribute('colspan');
      c.removeAttribute('rowspan');
    }
  }
}
function wrapAsCell(el: HTMLElement): HTMLElement {
  const td = el.ownerDocument.createElement('td');
  td.appendChild(el);
  const holder = el.ownerDocument.createElement('div');
  holder.appendChild(td);
  return holder;
}

function pictures(root: HTMLElement, allowed: (src: string) => boolean) {
  for (const img of Array.from(root.querySelectorAll('img'))) {
    const src = img.getAttribute('src') ?? '';
    // Inline bytes and local blobs would swell the text or die with the page; another site's picture tells it who looked.
    const ok = src && !/^(data|blob|file|cid):/i.test(src.trim()) && allowed(src);
    if (ok) continue;
    const alt = (img.getAttribute('alt') ?? '').trim();
    img.replaceWith(root.ownerDocument.createTextNode(alt));
  }
}

/** A link this site would not open (`javascript:`, `http:`, another host's `//`) keeps its words, not its address. */
function links(root: HTMLElement) {
  for (const a of Array.from(root.querySelectorAll('a'))) {
    if (!safeHref(a.getAttribute('href'))) a.replaceWith(...Array.from(a.childNodes));
  }
}

/**
 * The editor's own chips (copied, then pasted) stay chips: a valid `kind/id` becomes a bare
 * `<span data-mention data-label>` with the name only (the "AI (AI agent)" marks are drawing, not
 * words); anything else keeps its words.
 */
function mentionChips(root: HTMLElement) {
  for (const el of Array.from(root.querySelectorAll<HTMLElement>('[data-mention]'))) {
    const ref = mentionOf(`iluisa:${el.getAttribute('data-mention') ?? ''}`, { anchors: true });
    if (!ref) { el.removeAttribute('data-mention'); continue; }
    const label = el.getAttribute('data-label') || el.firstChild?.textContent || ref.id;
    const chip = root.ownerDocument.createElement('span');
    chip.setAttribute('data-mention', `${ref.kind}/${ref.id}${ref.anchor ? `#${ref.anchor}` : ''}`);
    chip.setAttribute('data-label', label);
    chip.textContent = label;
    el.replaceWith(chip);
  }
}

function stripAttributes(root: HTMLElement) {
  for (const el of Array.from(root.querySelectorAll('*'))) {
    const keep = KEEP_ATTRS[el.tagName.toLowerCase()] ?? [];
    for (const a of Array.from(el.attributes)) if (!keep.includes(a.name)) el.removeAttribute(a.name);
  }
}

/** Removes comments (Word's conditional blocks are comments to an HTML parser). */
function stripComments(root: HTMLElement) {
  const doc = root.ownerDocument;
  const walker = doc.createTreeWalker(root, 128 /* NodeFilter.SHOW_COMMENT */);
  const dead: Node[] = [];
  while (walker.nextNode()) dead.push(walker.currentNode);
  for (const n of dead) n.parentNode?.removeChild(n);
}

/** Pasted HTML → HTML the editor's schema reads without styles. */
/** `allowed`: whether a picture's address may be drawn (the kit Image's same-origin rule, handed in by the shell). */
export function cleanPastedHtml(html: string, allowed: (src: string) => boolean): string {
  if (typeof DOMParser === 'undefined') return html;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const root = doc.body;
  stripComments(root);
  for (const el of Array.from(root.querySelectorAll(DROP))) el.remove();
  // Office namespaced elements (<o:p>, <w:…>): keep their text only.
  for (const el of Array.from(root.querySelectorAll('*')).filter((e) => e.tagName.includes(':'))) el.replaceWith(...Array.from(el.childNodes));
  // A line break that ends a block, or stands between two blocks, draws nothing (Quip ends items with one; Google Docs puts one between lists).
  for (const br of Array.from(root.querySelectorAll('br'))) {
    let next = br.nextSibling;
    while (next && next.nodeType === 3 && !(next.textContent ?? '').trim()) next = next.nextSibling;
    if (!next || (isEl(next) && next.matches(BLOCKS))) br.remove();
  }
  // Google Docs' outer wrapper: not bold.
  for (const b of Array.from(root.querySelectorAll<HTMLElement>('b[id^="docs-internal-guid"], b'))) {
    if (/font-weight:\s*(normal|400)/.test(styleOf(b))) b.replaceWith(...Array.from(b.childNodes));
  }
  mentionChips(root);
  wordLists(root);
  // Word titles are paragraphs with a class.
  for (const p of Array.from(root.querySelectorAll<HTMLElement>('p.MsoTitle'))) {
    const h = doc.createElement('h1');
    h.append(...Array.from(p.childNodes));
    p.replaceWith(h);
  }
  stylesToTags(root);
  nestStrayLists(root);
  checklists(root);
  flattenCells(root);
  pictures(root, allowed);
  links(root);
  // Underline has no Markdown form: the words stay, the line goes.
  for (const u of Array.from(root.querySelectorAll('u, ins'))) u.replaceWith(...Array.from(u.childNodes));
  // Word and Outlook space paragraphs with empty ones (`<o:p>&nbsp;</o:p>`): spacing is the editor's job.
  for (const p of Array.from(root.querySelectorAll('p'))) {
    if (!p.querySelector('img, br') && !(p.textContent ?? '').replace(/[\s\u00a0\u200b]/g, '')) p.remove();
  }
  // Spans and fonts carried only a look (bold and italic are tags by now): their words stay.
  for (const el of Array.from(root.querySelectorAll('span:not([data-mention]), font')).reverse()) el.replaceWith(...Array.from(el.childNodes));
  stripAttributes(root);
  return root.innerHTML;
}

/** A single address on its own, as copied from an address bar. */
export function pastedUrl(text: string): string | null {
  const t = text.trim();
  if (!t || /\s/.test(t)) return null;
  if (/^(https?:\/\/|mailto:)\S+$/i.test(t)) return t;
  if (/^www\.[^\s.]+\.\S+$/i.test(t)) return `https://${t}`;
  return null;
}
