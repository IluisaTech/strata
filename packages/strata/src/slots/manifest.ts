/**
 * The slot manifest: `/.iluisa/slots.json`, written into
 * the build by the Vite plugin (`@iluisa/strata/slots/vite`).
 *
 *   {version:1, slots:[{id, kind, default, options?, sections?, maxLength?, source:{file,line}}]}
 *
 * The manifest is read from the source, not from a render, so every slot is
 * found whether or not a route renders it, and `source` points at the line a
 * "Promote winner" pull request changes. That makes one rule: a slot's ID,
 * kind, default, options and sections are literals in the source. A slot that
 * cannot be read that way fails the build with its file and line.
 */
import { SLOT_ID, SLOT_KEY, SLOT_KINDS, type SlotKind } from './core';

export interface ManifestSlot {
  id: string;
  kind: SlotKind;
  default: unknown;
  options?: string[];
  sections?: string[];
  maxLength?: number;
  source: { file: string; line: number };
}

export interface SlotManifest {
  version: 1;
  slots: ManifestSlot[];
}

export interface ScanProblem {
  file: string;
  line: number;
  message: string;
}

export interface ScanResult {
  slots: ManifestSlot[];
  problems: ScanProblem[];
}

/**
 * Blank out comments, keeping every newline so line numbers hold. Strings and
 * template literals are kept as written. `//` after a `:` is a URL in JSX
 * text, not a comment.
 */
export function blankComments(code: string): string {
  let out = '';
  let i = 0;
  while (i < code.length) {
    const c = code[i];
    const n = code[i + 1];
    if (c === '/' && n === '*') {
      const end = code.indexOf('*/', i + 2);
      const stop = end < 0 ? code.length : end + 2;
      out += code.slice(i, stop).replace(/[^\n]/g, ' ');
      i = stop;
      continue;
    }
    if (c === '/' && n === '/' && code[i - 1] !== ':') {
      const end = code.indexOf('\n', i);
      const stop = end < 0 ? code.length : end;
      out += ' '.repeat(stop - i);
      i = stop;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      const start = i;
      i++;
      while (i < code.length && code[i] !== c) {
        if (code[i] === '\\') i++;
        // A JSX text apostrophe ("it’s" typed as it's) must not swallow the file: a quote run ends at a newline unless it is a template.
        if (c !== '`' && code[i] === '\n') break;
        i++;
      }
      out += code.slice(start, i + 1);
      i++;
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

function lineAt(code: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < code.length; i++) if (code[i] === '\n') line++;
  return line;
}

interface Tag {
  attrs: Map<string, string>;
  /** Index just past the `>`. */
  end: number;
  selfClosing: boolean;
}

/** Read a JSX opening tag's attributes from just after its name. Values keep their quotes or braces. */
function readTag(code: string, from: number): Tag | null {
  const attrs = new Map<string, string>();
  let i = from;
  const skipSpace = () => { while (i < code.length && /\s/.test(code[i])) i++; };
  while (i < code.length) {
    skipSpace();
    if (code[i] === '/' && code[i + 1] === '>') return { attrs, end: i + 2, selfClosing: true };
    if (code[i] === '>') return { attrs, end: i + 1, selfClosing: false };
    if (code[i] === '{') {
      // A spread: {...props}
      const close = matchBrace(code, i);
      if (close < 0) return null;
      i = close + 1;
      continue;
    }
    const name = /^[A-Za-z_][\w:.-]*/.exec(code.slice(i, i + 200));
    if (!name) return null;
    i += name[0].length;
    skipSpace();
    if (code[i] !== '=') { attrs.set(name[0], '{true}'); continue; }
    i++;
    skipSpace();
    const q = code[i];
    if (q === '"' || q === "'") {
      const close = code.indexOf(q, i + 1);
      if (close < 0) return null;
      attrs.set(name[0], code.slice(i, close + 1));
      i = close + 1;
    } else if (q === '{') {
      const close = matchBrace(code, i);
      if (close < 0) return null;
      attrs.set(name[0], code.slice(i, close + 1));
      i = close + 1;
    } else return null;
  }
  return null;
}

/** Index of the `}` matching the `{` at `open`, skipping strings. */
function matchBrace(code: string, open: number): number {
  let depth = 0;
  for (let i = open; i < code.length; i++) {
    const c = code[i];
    if (c === '"' || c === "'" || c === '`') {
      i++;
      while (i < code.length && code[i] !== c) { if (code[i] === '\\') i++; i++; }
      continue;
    }
    if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return i;
  }
  return -1;
}

const OPEN = (name: string) => new RegExp(`<${name}(?=[\\s/>])`, 'g');

/** Where `<Name …>` at `start` closes: the index of its `</Name>` (nested same-name tags counted). */
function matchClose(code: string, name: string, from: number): number {
  const re = new RegExp(`<${name}(?=[\\s/>])|</${name}\\s*>`, 'g');
  re.lastIndex = from;
  let depth = 1;
  let m: RegExpExecArray | null;
  while ((m = re.exec(code))) {
    if (m[0].startsWith('</')) {
      if (--depth === 0) return m.index;
    } else {
      const tag = readTag(code, m.index + m[0].length);
      if (tag && !tag.selfClosing) depth++;
    }
  }
  return -1;
}

/** A JS literal (string, number, boolean, array of strings) from an attribute or expression, or `undefined`. */
export function literal(raw: string | undefined): unknown {
  if (raw === undefined) return undefined;
  let s = raw.trim();
  if (s.startsWith('{') && s.endsWith('}')) s = s.slice(1, -1).trim();
  if (/^(['"]).*\1$/s.test(s)) {
    const body = s.slice(1, -1);
    if (s[0] === '"') { try { return JSON.parse(s); } catch { return undefined; } }
    if (/(^|[^\\])"/.test(body)) return JSON.parse(`"${body.replace(/"/g, '\\"').replace(/\\'/g, "'")}"`);
    try { return JSON.parse(`"${body.replace(/\\'/g, "'")}"`); } catch { return undefined; }
  }
  if (/^`[^`$]*`$/.test(s)) return s.slice(1, -1);
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  if (s.startsWith('[') && s.endsWith(']')) {
    const inner = s.slice(1, -1).trim();
    if (!inner) return [];
    const parts = inner.split(',').map((p) => p.trim()).filter(Boolean);
    const values = parts.map((p) => literal(p));
    return values.every((v) => typeof v === 'string') ? values : undefined;
  }
  return undefined;
}

/** JSX text as React renders it: lines trimmed, blank lines dropped, joined by a space. */
function jsxText(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('{') && trimmed.endsWith('}') && matchBrace(trimmed, 0) === trimmed.length - 1) {
    const v = literal(trimmed);
    return typeof v === 'string' ? v : undefined;
  }
  if (/[<{}]/.test(trimmed)) return undefined;
  return raw.split('\n').map((l) => l.trim()).filter(Boolean).join(' ')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ');
}

/** Names given to `<Child name="…">` directly inside `body` (not inside a nested `<Slot>`). */
function childNames(body: string, child: string): { names: string[]; dynamic: boolean } {
  // Hide nested slots so their options are not counted as this slot's.
  let flat = body;
  const nested = OPEN('Slot');
  let m: RegExpExecArray | null;
  while ((m = nested.exec(flat))) {
    const tag = readTag(flat, m.index + m[0].length);
    if (!tag) continue;
    const stop = tag.selfClosing ? tag.end : matchClose(flat, 'Slot', tag.end);
    if (stop < 0) break;
    flat = flat.slice(0, m.index) + ' '.repeat(stop - m.index) + flat.slice(stop);
    nested.lastIndex = m.index + 1;
  }
  const names: string[] = [];
  let dynamic = false;
  const re = OPEN(child);
  while ((m = re.exec(flat))) {
    const tag = readTag(flat, m.index + m[0].length);
    const name = literal(tag?.attrs.get('name'));
    if (typeof name === 'string') names.push(name);
    else dynamic = true;
  }
  return { names, dynamic };
}

/**
 * Every slot declared in one source file: `<Slot …>` elements and, in any
 * markup, elements carrying `data-iluisa-slot="…"` (text slots).
 */
export function scanSource(code: string, file: string): ScanResult {
  const src = blankComments(code);
  const slots: ManifestSlot[] = [];
  const problems: ScanProblem[] = [];
  const fail = (index: number, message: string) => problems.push({ file, line: lineAt(src, index), message });

  const re = OPEN('Slot');
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    const at = m.index;
    const tag = readTag(src, at + m[0].length);
    if (!tag) { fail(at, 'Slot: the opening tag could not be read.'); continue; }
    const id = literal(tag.attrs.get('id'));
    if (typeof id !== 'string') { fail(at, 'Slot: `id` must be a string literal, so the manifest can name it.'); continue; }
    if (!SLOT_ID.test(id)) { fail(at, `Slot "${id}": the ID must match ${SLOT_ID} (a dotted lower-case label, up to four parts).`); continue; }
    const kindRaw = tag.attrs.has('kind') ? literal(tag.attrs.get('kind')) : 'text';
    if (typeof kindRaw !== 'string' || !SLOT_KINDS.includes(kindRaw as SlotKind)) { fail(at, `Slot "${id}": \`kind\` must be one of ${SLOT_KINDS.join(', ')}, as a literal.`); continue; }
    const kind = kindRaw as SlotKind;
    const close = tag.selfClosing ? tag.end : matchClose(src, 'Slot', tag.end);
    if (close < 0) { fail(at, `Slot "${id}": no closing </Slot>.`); continue; }
    const body = tag.selfClosing ? '' : src.slice(tag.end, close);
    const explicit = literal(tag.attrs.get('default'));
    const slot: ManifestSlot = { id, kind, default: undefined, source: { file, line: lineAt(src, at) } };
    const maxLength = literal(tag.attrs.get('maxLength'));
    if (typeof maxLength === 'number') slot.maxLength = maxLength;

    if (kind === 'text') {
      const value = typeof explicit === 'string' ? explicit : jsxText(body);
      if (typeof value !== 'string') { fail(at, `Slot "${id}": a text slot's default is its children as plain text, or a \`default\` string literal.`); continue; }
      slot.default = value;
    } else if (kind === 'rich') {
      if (typeof explicit !== 'string') { fail(at, `Slot "${id}": a rich slot needs \`default\`, the Markdown source of its children, as a string literal.`); continue; }
      slot.default = explicit;
    } else if (kind === 'link') {
      const href = literal(tag.attrs.get('href'));
      const label = jsxText(body);
      if (typeof href !== 'string' || typeof label !== 'string') { fail(at, `Slot "${id}": a link slot needs an \`href\` literal and plain-text children.`); continue; }
      slot.default = { label, href };
    } else if (kind === 'image') {
      const src0 = literal(tag.attrs.get('src'));
      const alt = literal(tag.attrs.get('alt'));
      if (typeof alt !== 'string' || !alt.trim()) { fail(at, `Slot "${id}": an image slot needs a non-empty \`alt\` literal.`); continue; }
      slot.default = { src: typeof src0 === 'string' ? src0 : null, alt };
    } else if (kind === 'choice') {
      const { names, dynamic } = childNames(body, 'SlotOption');
      if (dynamic || names.length < 2) { fail(at, `Slot "${id}": a choice slot needs two or more <SlotOption name="…"> children with literal names.`); continue; }
      const bad = names.find((n) => !SLOT_KEY.test(n));
      if (bad) { fail(at, `Slot "${id}": option "${bad}" must match ${SLOT_KEY}.`); continue; }
      if (new Set(names).size !== names.length) { fail(at, `Slot "${id}": an option name is used twice.`); continue; }
      const def = typeof explicit === 'string' ? explicit : names[0];
      if (!names.includes(def)) { fail(at, `Slot "${id}": the default "${def}" is not an option.`); continue; }
      slot.options = names;
      slot.default = def;
    } else if (kind === 'visible') {
      slot.default = typeof explicit === 'boolean' ? explicit : true;
    } else if (kind === 'order') {
      const declared = literal(tag.attrs.get('sections'));
      const fromChildren = childNames(body, 'SlotSection');
      const names = Array.isArray(declared) ? declared as string[] : fromChildren.dynamic ? null : fromChildren.names;
      if (!names || names.length < 2) { fail(at, `Slot "${id}": an order slot needs a \`sections\` array literal, or two or more <SlotSection name="…"> children with literal names.`); continue; }
      const bad = names.find((n) => !SLOT_KEY.test(n));
      if (bad) { fail(at, `Slot "${id}": section "${bad}" must match ${SLOT_KEY}.`); continue; }
      if (new Set(names).size !== names.length) { fail(at, `Slot "${id}": a section key is used twice.`); continue; }
      slot.sections = names;
      slot.default = names;
    }
    slots.push(slot);
  }

  // The data-attribute form: <h1 data-iluisa-slot="hero.title">Ship it today</h1>.
  const attr = /<([A-Za-z][\w-]*)\b[^<>]*?\sdata-iluisa-slot=(["'])([^"']*)\2[^<>]*>/g;
  while ((m = attr.exec(src))) {
    const [whole, tagName, , id] = m;
    if (!SLOT_ID.test(id)) { fail(m.index, `data-iluisa-slot "${id}": the ID must match ${SLOT_ID}.`); continue; }
    const end = src.indexOf(`</${tagName}`, m.index + whole.length);
    const text = end < 0 ? undefined : jsxText(src.slice(m.index + whole.length, end));
    if (typeof text !== 'string') { fail(m.index, `data-iluisa-slot "${id}": a data-attribute slot is a text slot; its content must be plain text.`); continue; }
    slots.push({ id, kind: 'text', default: text, source: { file, line: lineAt(src, m.index) } });
  }
  return { slots, problems };
}

/** One manifest from every file's slots. A duplicate ID is a problem (the build fails). */
export function buildManifest(perFile: Iterable<ManifestSlot[]>): { manifest: SlotManifest; problems: ScanProblem[] } {
  const byId = new Map<string, ManifestSlot>();
  const problems: ScanProblem[] = [];
  for (const slots of perFile) {
    for (const slot of slots) {
      const seen = byId.get(slot.id);
      if (seen) {
        problems.push({ ...slot.source, message: `Slot "${slot.id}" is declared twice: here and at ${seen.source.file}:${seen.source.line}. Slot IDs are unique per app.` });
        continue;
      }
      byId.set(slot.id, slot);
    }
  }
  const slots = [...byId.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { manifest: { version: 1, slots }, problems };
}

export function formatProblems(problems: ScanProblem[]): string {
  return problems.map((p) => `${p.file}:${p.line}: ${p.message}`).join('\n');
}
