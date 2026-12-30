/**
 * The editor's document as a shared Yjs document, without an editor: seeding, reading it back as ProseMirror or
 * Markdown, applying a Markdown edit as the smallest change, and checking that a document (or an update to one)
 * is one the editor can hold. The fragment layout is `y-prosemirror`'s, the one the editor binds, so a server that
 * uses these and a browser that edits see the same nodes.
 *
 * No DOM: a document server, a worker or a test runs these in Node.
 */
import * as Y from 'yjs';
import { prosemirrorToYXmlFragment, updateYFragment, yXmlFragmentToProseMirrorRootNode } from 'y-prosemirror';
import { Node as PMNode } from 'prosemirror-model';
import { lineBreaks } from '../markdown-editor/format';
import { parseMarkdown, writeMarkdown } from '../markdown-editor/rich/markdown';
import { schema, scriptUrl } from '../markdown-editor/rich/schema';
import { assignBlockIds, carryBlockIds, seededBlockIds } from './blockIds';

/** The shared fragment's name when the app names none. */
export const DEFAULT_FIELD = 'markdown';

/** A stable client id from the text (FNV-1a): two people seeding the same text write the same update. */
function seedClient(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) || 1;
}

/** The editor's document for Markdown (any line breaks), every block given an id (random unless `mint`). */
export function markdownToDoc(markdown: string, mint?: () => string): PMNode {
  return assignBlockIds(parseMarkdown(lineBreaks(markdown).lf).doc, mint);
}

/**
 * Seeds an empty shared document with Markdown, once. Call it after the first exchange with the relay
 * (`whenSynced`); it does nothing when the document already has text. Deterministic: the seed is written as a
 * client whose id comes from the text, with block ids that come from the text too, so two people who both find
 * the document empty and seed it with the same stored text write the same update, and Yjs keeps one copy. (Two
 * different texts would both land: seed from the one stored snapshot.) Returns whether it seeded.
 */
export function seedIfEmpty(doc: Y.Doc, field: string, markdown: string): boolean {
  const fragment = doc.getXmlFragment(field);
  if (fragment.length > 0 || !markdown.trim()) return false;
  const key = `${field}\n${markdown}`;
  const seed = new Y.Doc();
  // Not the client an earlier, id-less seed of the same text used: one client id never writes two contents.
  seed.clientID = seedClient(`ids\n${key}`);
  prosemirrorToYXmlFragment(markdownToDoc(markdown, seededBlockIds(key)), seed.getXmlFragment(field));
  Y.applyUpdate(doc, Y.encodeStateAsUpdate(seed));
  seed.destroy();
  return true;
}

/** A copy of the document to read from: turning a fragment into nodes can repair it, which must not touch `doc`. */
function copyOf(doc: Y.Doc): Y.Doc {
  const c = new Y.Doc({ gc: false });
  Y.applyUpdate(c, Y.encodeStateAsUpdate(doc));
  return c;
}

/**
 * The shared document's text as the editor's document. Read from a copy: a fragment the editor could not draw
 * (only a buggy or hostile client writes one) comes back as the editor would draw it, `doc` untouched. To refuse
 * such a document instead, use `validateYDoc`.
 */
export function yDocToDoc(doc: Y.Doc, field: string = DEFAULT_FIELD): PMNode {
  const c = copyOf(doc);
  try {
    const node = yXmlFragmentToProseMirrorRootNode(c.getXmlFragment(field), schema);
    // An empty fragment is an empty document, as the editor draws it: one empty paragraph.
    return node.childCount ? node : schema.topNodeType.createAndFill()!;
  } finally { c.destroy(); }
}

/**
 * The shared document's text as Markdown. With `base` (the Markdown it was last stored as), every block unchanged
 * since then is written byte for byte as it was, and only the changed blocks in the canonical style, as the
 * editor's own mirror does; without it, the whole text in the canonical style. Line breaks follow `base`.
 */
export function yDocToMarkdown(doc: Y.Doc, field: string = DEFAULT_FIELD, base = ''): string {
  return docToMarkdown(yDocToDoc(doc, field), base);
}

/** The editor's document as Markdown, unchanged blocks as they were in `base` (see `yDocToMarkdown`). */
export function docToMarkdown(node: PMNode, base = ''): string {
  const { lf, out } = lineBreaks(base);
  return out(writeMarkdown(node, parseMarkdown(lf)));
}

export interface ApplyMarkdownOptions {
  /** The Yjs transaction origin (who made the change: an agent's run, a sync). */
  origin?: unknown;
  /** Fresh block ids (default: random). */
  mint?: () => string;
}

/**
 * Makes the shared document's text `markdown`, as the smallest change: blocks that did not change are not
 * touched (their Yjs items, and so anyone's caret and comment anchors in them, stay), changed blocks keep their
 * ids where they stand, and new blocks get fresh ones. One Yjs transaction. Returns whether anything changed.
 */
export function applyMarkdown(doc: Y.Doc, field: string, markdown: string, o: ApplyMarkdownOptions = {}): boolean {
  const before = yDocToDoc(doc, field);
  const next = assignBlockIds(carryBlockIds(before, parseMarkdown(lineBreaks(markdown).lf).doc), o.mint);
  if (next.eq(before)) return false;
  const fragment = doc.getXmlFragment(field);
  doc.transact(() => {
    updateYFragment(doc, fragment, next, { mapping: new Map(), isOMark: new Map() } as never);
  }, o.origin);
  return true;
}

/**
 * Why a document is not one the editor can hold.
 *  - `invalid_json`: a ProseMirror JSON document that does not parse against the schema;
 *  - `invalid_content`: a node holding content it may not hold;
 *  - `invalid_update`: a Yjs update that cannot be applied (undecodable, or building on missing changes);
 *  - `unknown_node`: a shared-document element (or embed / hook) whose name is not a node in the schema;
 *  - `unknown_mark`: text formatted with a name that is not a mark in the schema;
 *  - `unknown_attribute`: an element or mark carrying an attribute its type does not declare (`onclick`, `style`);
 *  - `invalid_attribute`: a declared attribute with a value the editor would not write (not a string, number,
 *    boolean or null; a heading level outside 1–6; a link or picture address with a script scheme).
 */
export type InvalidReason =
  | 'invalid_json' | 'invalid_content' | 'invalid_update'
  | 'unknown_node' | 'unknown_mark' | 'unknown_attribute' | 'invalid_attribute';
export type Validation = { ok: true; doc: PMNode } | { ok: false; reason: InvalidReason; message: string };

/**
 * Whether a ProseMirror document (a node, or its JSON) fits the editor's schema: every node and mark known, every
 * attribute and every node's content allowed.
 */
export function validateDoc(input: PMNode | unknown): Validation {
  let node: PMNode;
  try {
    node = input instanceof PMNode ? input : PMNode.fromJSON(schema, input as never);
  } catch (e) {
    return { ok: false, reason: 'invalid_json', message: (e as Error).message };
  }
  if (node.type !== schema.topNodeType) return { ok: false, reason: 'invalid_content', message: `the top node is ${node.type.name}, not ${schema.topNodeType.name}` };
  try {
    node.check();
  } catch (e) {
    return { ok: false, reason: 'invalid_content', message: (e as Error).message };
  }
  return { ok: true, doc: node };
}

/** y-prosemirror's key for one of several overlapping marks of a type: `link--<8-char hash>`. */
const HASHED_MARK = /^(.*)--[a-zA-Z0-9+/=]{8}$/;
/** The attributes that hold an address, by node or mark type. */
const URL_ATTRS: Record<string, readonly string[]> = { link: ['href'], image: ['src', 'preview'] };

/** Whether `v` is an address the editor must not draw: a script scheme (`javascript:`, `vbscript:`, `data:`). */
export const isScriptUrl = scriptUrl;

type Bad = { ok: false; reason: InvalidReason; message: string };

/** One element's or mark's attributes against its type's declared ones; `what` names it in the message. */
function checkAttrs(type: string, declared: Record<string, unknown> | undefined, attrs: Record<string, unknown>, what: string): Bad | null {
  for (const [k, v] of Object.entries(attrs)) {
    if (!declared || !Object.prototype.hasOwnProperty.call(declared, k)) {
      return { ok: false, reason: 'unknown_attribute', message: `${what} carries the attribute "${k}", which ${type} does not declare` };
    }
    if (v !== null && v !== undefined && typeof v !== 'string' && typeof v !== 'number' && typeof v !== 'boolean') {
      return { ok: false, reason: 'invalid_attribute', message: `${what}'s attribute "${k}" is not a string, number, boolean or null` };
    }
    if (URL_ATTRS[type]?.includes(k) && isScriptUrl(v)) {
      return { ok: false, reason: 'invalid_attribute', message: `${what}'s attribute "${k}" is an address with a script scheme` };
    }
  }
  if (type === 'heading' && attrs.level !== undefined && !(Number.isInteger(attrs.level) && (attrs.level as number) >= 1 && (attrs.level as number) <= 6)) {
    return { ok: false, reason: 'invalid_attribute', message: `${what}'s level is not a whole number from 1 to 6` };
  }
  return null;
}

/**
 * The shared fragment's raw elements, text formatting and attributes against the schema, before anything is
 * turned into nodes: turning a fragment into nodes drops what the schema does not declare, so an `onclick` on a
 * paragraph would pass the content check and stay in the stored Yjs state for any client that draws attributes.
 * Reads only (`getAttributes`, `toDelta`); linear in the fragment it is given.
 */
export function checkYFragmentAttrs(fragment: Y.XmlFragment | Y.XmlElement, path = 'the document'): Bad | null {
  let i = 0;
  for (const child of fragment.toArray()) {
    const at = `${path} › ${i++}`;
    if (child instanceof Y.XmlElement) {
      const name = child.nodeName;
      const type = Object.prototype.hasOwnProperty.call(schema.nodes, name) ? schema.nodes[name] : undefined;
      if (!type || type.isText || type === schema.topNodeType) {
        return { ok: false, reason: 'unknown_node', message: `${at} is a <${name}>, which is not a node in the schema` };
      }
      const bad = checkAttrs(name, type.spec.attrs as Record<string, unknown> | undefined, child.getAttributes() as Record<string, unknown>, `${at} (${name})`)
        ?? checkYFragmentAttrs(child, `${at} (${name})`);
      if (bad) return bad;
    } else if (child instanceof Y.XmlText) {
      for (const op of child.toDelta() as { insert: unknown; attributes?: Record<string, unknown> }[]) {
        if (typeof op.insert !== 'string') return { ok: false, reason: 'unknown_node', message: `${at} embeds something that is not text` };
        for (const [key, value] of Object.entries(op.attributes ?? {})) {
          const markName = HASHED_MARK.exec(key)?.[1] ?? key;
          const mark = Object.prototype.hasOwnProperty.call(schema.marks, markName) ? schema.marks[markName] : undefined;
          if (!mark) return { ok: false, reason: 'unknown_mark', message: `${at} is formatted "${markName}", which is not a mark in the schema` };
          if (value === null || value === undefined || value === true) continue;
          if (typeof value !== 'object' || Array.isArray(value)) {
            return { ok: false, reason: 'invalid_attribute', message: `${at}'s ${markName} mark carries a value that is not its attributes` };
          }
          const bad = checkAttrs(markName, mark.spec.attrs as Record<string, unknown> | undefined, value as Record<string, unknown>, `${at}'s ${markName} mark`);
          if (bad) return bad;
        }
      }
    } else {
      return { ok: false, reason: 'unknown_node', message: `${at} is not an element or text` };
    }
  }
  return null;
}

/**
 * Whether the shared document's text is one the editor can hold, read without repair: a node or mark the schema
 * does not know, an attribute its type does not declare (or a script address in one it does), or content a node
 * may not hold, makes it invalid. `doc` is never changed.
 */
export function validateYDoc(doc: Y.Doc, field: string = DEFAULT_FIELD): Validation {
  const raw = checkYFragmentAttrs(doc.getXmlFragment(field));
  if (raw) return raw;
  const c = copyOf(doc);
  let repaired = false;
  const onUpdate = () => { repaired = true; };
  c.on('update', onUpdate);
  try {
    const node = yXmlFragmentToProseMirrorRootNode(c.getXmlFragment(field), schema);
    if (repaired) return { ok: false, reason: 'invalid_content', message: 'the fragment holds a node the schema does not know or allow' };
    return validateDoc(node);
  } catch (e) {
    return { ok: false, reason: 'invalid_content', message: (e as Error).message };
  } finally {
    c.off('update', onUpdate);
    c.destroy();
  }
}

/**
 * Whether `update` (a Yjs update from a client), applied to the document `state` (the stored state, as an update
 * or a document), leaves a text the editor can hold. Nothing is applied to `state`: a server checks each update
 * this way before it takes it.
 */
export function validateUpdate(state: Y.Doc | Uint8Array, update: Uint8Array, field: string = DEFAULT_FIELD): Validation {
  const c = new Y.Doc({ gc: false });
  try {
    Y.applyUpdate(c, state instanceof Uint8Array ? state : Y.encodeStateAsUpdate(state));
    try {
      Y.applyUpdate(c, update);
    } catch (e) {
      return { ok: false, reason: 'invalid_update', message: (e as Error).message };
    }
    // An update that builds on changes `state` does not have waits in Yjs, unapplied: not one to take yet.
    const store = c.store as unknown as { pendingStructs: unknown; pendingDs: unknown };
    if (store.pendingStructs || store.pendingDs) return { ok: false, reason: 'invalid_update', message: 'the update builds on changes the stored state does not have' };
    return validateYDoc(c, field);
  } finally {
    c.destroy();
  }
}
