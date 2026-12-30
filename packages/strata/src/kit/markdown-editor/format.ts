/**
 * The editor's formatting commands as plain text edits: the same function runs
 * against CodeMirror and against the fallback `<textarea>`, so the two engines
 * never disagree about what Bold or a list does to the source.
 *
 * Inline marks (bold, italic, code) toggle: a selection already wrapped is
 * unwrapped. Line marks (heading, quote, lists, task) toggle per line over every
 * line the selection touches. A multi-line selection made code becomes a fence.
 */

export type FormatId =
  | 'heading' | 'bold' | 'italic' | 'code' | 'link' | 'quote'
  | 'bullet' | 'numbered' | 'task' | 'indent' | 'outdent';

export interface TextEdit { from: number; to: number; insert: string }
export interface Selection { from: number; to: number }
export interface FormatResult { changes: TextEdit[]; selection: { anchor: number; head: number } }

const INLINE: Partial<Record<FormatId, string>> = { bold: '**', italic: '_', code: '`' };
const INDENT = '  ';

/** The edits applied to `doc`, in order of position (non-overlapping). */
/** The document's line break: CRLF when that is what it uses (all, or most), otherwise LF. */
export function lineBreakOf(s: string): '\n' | '\r\n' {
  const crlf = s.split('\r\n').length - 1;
  const lf = s.split('\n').length - 1 - crlf;
  return crlf > 0 && crlf >= lf ? '\r\n' : '\n';
}

/** The text with CRLF read as LF (the offsets an editor shows), and back with the document's own breaks. */
export function lineBreaks(value: string): { eol: '\n' | '\r\n'; lf: string; out: (s: string) => string } {
  const eol = lineBreakOf(value);
  if (eol === '\n') return { eol, lf: value, out: (s) => s };
  return { eol, lf: value.replace(/\r\n/g, '\n'), out: (s) => s.replace(/\r?\n/g, '\r\n') };
}

export function applyEdits(doc: string, changes: readonly TextEdit[]): string {
  let out = '';
  let at = 0;
  for (const c of [...changes].sort((a, b) => a.from - b.from)) {
    out += doc.slice(at, c.from) + c.insert;
    at = c.to;
  }
  return out + doc.slice(at);
}

function lineStart(doc: string, pos: number): number {
  return doc.lastIndexOf('\n', pos - 1) + 1;
}

function lineEnd(doc: string, pos: number): number {
  const i = doc.indexOf('\n', pos);
  return i < 0 ? doc.length : i;
}

/** Start offsets of every line the selection touches (a selection ending at a line's start leaves that line out). */
function linesOf(doc: string, sel: Selection): number[] {
  const to = sel.to > sel.from && doc[sel.to - 1] === '\n' ? sel.to - 1 : sel.to;
  const out: number[] = [];
  let s = lineStart(doc, sel.from);
  for (;;) {
    out.push(s);
    const e = lineEnd(doc, s);
    if (e >= to || e >= doc.length) break;
    s = e + 1;
  }
  return out;
}

function inline(doc: string, sel: Selection, mark: string): FormatResult {
  const n = mark.length;
  const before = doc.slice(Math.max(0, sel.from - n), sel.from);
  const after = doc.slice(sel.to, sel.to + n);
  // Already wrapped just outside the selection: unwrap.
  if (before === mark && after === mark && !(mark === '_' && doc[sel.from - n - 1] === '_')) {
    return {
      changes: [{ from: sel.from - n, to: sel.from, insert: '' }, { from: sel.to, to: sel.to + n, insert: '' }],
      selection: { anchor: sel.from - n, head: sel.to - n },
    };
  }
  // The selection includes its own marks: unwrap inside.
  const text = doc.slice(sel.from, sel.to);
  if (text.length >= 2 * n && text.startsWith(mark) && text.endsWith(mark)) {
    return {
      changes: [{ from: sel.from, to: sel.to, insert: text.slice(n, text.length - n) }],
      selection: { anchor: sel.from, head: sel.to - 2 * n },
    };
  }
  return {
    changes: [{ from: sel.from, to: sel.to, insert: `${mark}${text}${mark}` }],
    selection: { anchor: sel.from + n, head: sel.to + n },
  };
}

function fence(doc: string, sel: Selection): FormatResult {
  const from = lineStart(doc, sel.from);
  const to = lineEnd(doc, sel.to > sel.from && doc[sel.to - 1] === '\n' ? sel.to - 1 : sel.to);
  const body = doc.slice(from, to);
  const m = /^```[^\n]*\n([\s\S]*)\n```$/.exec(body);
  if (m) return { changes: [{ from, to, insert: m[1] }], selection: { anchor: from, head: from + m[1].length } };
  const insert = `\`\`\`\n${body}\n\`\`\``;
  return { changes: [{ from, to, insert }], selection: { anchor: from + 4, head: from + 4 + body.length } };
}

const PREFIX: Partial<Record<FormatId, { re: RegExp; add: (i: number) => string }>> = {
  heading: { re: /^#{1,6} /, add: () => '### ' },
  quote: { re: /^> ?/, add: () => '> ' },
  bullet: { re: /^[-*+] (?!\[[ xX]\] )/, add: () => '- ' },
  numbered: { re: /^\d+[.)] /, add: (i) => `${i + 1}. ` },
  task: { re: /^[-*+] \[[ xX]\] /, add: () => '- [ ] ' },
};

/** Any list or quote marker a line already carries, replaced when it becomes another kind of line. */
const ANY_MARK = /^(?:[-*+] \[[ xX]\] |[-*+] |\d+[.)] |> ?|#{1,6} )/;

function linePrefix(doc: string, sel: Selection, id: FormatId): FormatResult {
  const rule = PREFIX[id]!;
  const starts = linesOf(doc, sel);
  const lines = starts.map((s) => doc.slice(s, lineEnd(doc, s)));
  // Toggle off only when every non-blank line already has this mark.
  const all = lines.filter((l) => l.trim()).every((l) => rule.re.test(l.replace(/^\s*/, '')));
  const changes: TextEdit[] = [];
  let shiftFrom = 0;
  let shiftTo = 0;
  let k = 0;
  starts.forEach((s, i) => {
    const line = lines[i];
    const lead = /^\s*/.exec(line)![0].length;
    const rest = line.slice(lead);
    if (!rest.trim() && starts.length > 1) return;
    const old = all ? (rule.re.exec(rest)?.[0] ?? '') : (ANY_MARK.exec(rest)?.[0] ?? '');
    const add = all ? '' : rule.add(k++);
    changes.push({ from: s + lead, to: s + lead + old.length, insert: add });
    const delta = add.length - old.length;
    if (s + lead <= sel.from) shiftFrom += delta;
    shiftTo += delta;
  });
  const anchor = Math.max(lineStart(doc, sel.from), sel.from + shiftFrom);
  return { changes, selection: { anchor, head: Math.max(anchor, sel.to + shiftTo) } };
}

function indent(doc: string, sel: Selection, more: boolean): FormatResult {
  const starts = linesOf(doc, sel);
  const changes: TextEdit[] = [];
  let shiftFrom = 0;
  let shiftTo = 0;
  for (const s of starts) {
    if (more) {
      changes.push({ from: s, to: s, insert: INDENT });
      if (s <= sel.from) shiftFrom += INDENT.length;
      shiftTo += INDENT.length;
    } else {
      const n = /^ {0,2}/.exec(doc.slice(s, s + 2))![0].length || (doc[s] === '\t' ? 1 : 0);
      if (!n) continue;
      changes.push({ from: s, to: s + n, insert: '' });
      if (s < sel.from) shiftFrom -= Math.min(n, sel.from - s);
      shiftTo -= n;
    }
  }
  const anchor = Math.max(0, sel.from + shiftFrom);
  return { changes, selection: { anchor, head: Math.max(anchor, sel.to + shiftTo) } };
}

/**
 * The edit a command makes. `link` takes the address (already checked by the
 * caller) and, optionally, the words; without words the selection, else the
 * address, is the link text.
 */
export function format(id: FormatId, doc: string, sel: Selection, link?: { href: string; text?: string }): FormatResult {
  const s = { from: Math.min(sel.from, sel.to), to: Math.max(sel.from, sel.to) };
  if (id === 'code' && doc.slice(s.from, s.to).includes('\n')) return fence(doc, s);
  const mark = INLINE[id];
  if (mark) return inline(doc, s, mark);
  if (id === 'link') {
    const href = link?.href ?? '';
    const text = (link?.text ?? doc.slice(s.from, s.to)) || href;
    const insert = `[${text.replace(/([[\]])/g, '\\$1')}](${href.replace(/[()\s]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`)})`;
    return { changes: [{ from: s.from, to: s.to, insert }], selection: { anchor: s.from + insert.length, head: s.from + insert.length } };
  }
  if (id === 'indent' || id === 'outdent') return indent(doc, s, id === 'indent');
  return linePrefix(doc, s, id);
}

/** What a shortcut does: a format, the link dialog, or submit. */
export type ShortcutAction = FormatId | 'submit';

/**
 * The kit's shortcuts, as CodeMirror key names (`Mod` is Cmd on a Mac, Ctrl
 * elsewhere). Both engines bind this one list, and the docs' keyboard map is
 * generated from it. No single-key shortcuts (WCAG 2.1.4); Tab is not here.
 */
export const SHORTCUTS: ReadonlyArray<{ key: string; action: ShortcutAction; does: string }> = [
  { key: 'Mod-b', action: 'bold', does: 'Bold: wraps the selection in `**`, or unwraps it.' },
  { key: 'Mod-i', action: 'italic', does: 'Italic: wraps the selection in `_`, or unwraps it.' },
  { key: 'Mod-e', action: 'code', does: 'Code: inline code, or a fenced block over several lines.' },
  { key: 'Mod-k', action: 'link', does: 'Opens the link dialog; focus returns to the editor.' },
  { key: 'Mod-Shift-7', action: 'numbered', does: 'Numbered list over the selected lines.' },
  { key: 'Mod-Shift-8', action: 'bullet', does: 'Bulleted list over the selected lines.' },
  { key: 'Mod-]', action: 'indent', does: 'Indents the selected lines.' },
  { key: 'Mod-[', action: 'outdent', does: 'Outdents the selected lines.' },
  { key: 'Mod-Enter', action: 'submit', does: 'Submits, when the editor has a submit action.' },
];

/** Whether this browser is on an Apple platform (Mod is Cmd). */
export function isApple(): boolean {
  if (typeof navigator === 'undefined') return false;
  const n = navigator as Navigator & { userAgentData?: { platform?: string } };
  return /mac|iphone|ipad|ipod/i.test(n.userAgentData?.platform || n.platform || n.userAgent || '');
}

/** The ARIA form of a shortcut (`Control+B`, `Meta+Shift+7`), for `aria-keyshortcuts`. */
export function ariaShortcut(key: string, apple = isApple()): string {
  return key.split('-').map((p) => (p === 'Mod' ? (apple ? 'Meta' : 'Control') : p.length === 1 ? p.toUpperCase() : p)).join('+');
}

/** The printed form (`Ctrl+B`, `⌘B`), for a tooltip or the description. */
export function shortcutLabel(key: string, apple = isApple()): string {
  const parts = key.split('-').map((p) => (p === 'Mod' ? (apple ? '⌘' : 'Ctrl') : p === 'Shift' ? (apple ? '⇧' : 'Shift') : p === 'Alt' ? (apple ? '⌥' : 'Alt') : p.length === 1 ? p.toUpperCase() : p));
  return apple ? parts.join('') : parts.join('+');
}

/** The shortcut a keydown means, for the `<textarea>` fallback (CodeMirror matches its own). */
export function shortcutOf(e: Pick<KeyboardEvent, 'key' | 'code' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'>, apple = isApple()): ShortcutAction | null {
  const mod = apple ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
  if (!mod || e.altKey) return null;
  for (const s of SHORTCUTS) {
    const parts = s.key.split('-');
    const name = parts[parts.length - 1];
    const shift = parts.includes('Shift');
    if (shift !== e.shiftKey) continue;
    const digit = /^\d$/.test(name) && e.code === `Digit${name}`;
    if (digit || e.key.toLowerCase() === name.toLowerCase()) return s.action;
  }
  return null;
}
