/**
 * Stable block ids: each block of a document (a heading, a paragraph, a list and its items, a table, a quote, a
 * code block, a divider, a kept-as-written block) carries a `blockId`, so a link to a section (`#b=<id>`) and an
 * agent's "replace this section" keep pointing at the same block through typing, moves and other people's edits.
 *
 * The rules:
 *  - **Kept in the document, never in the Markdown.** An id is a node attribute (in a shared Yjs document it
 *    travels with the node); the Markdown has no trace of it, so the stored text stays what people wrote.
 *  - **Given once.** A new block gets a fresh id; a block keeps its id through edits to its words, a change of kind
 *    (a paragraph made a heading), being wrapped or lifted (into a quote or a list), and a move (a drag, a
 *    reorder). Joining two blocks keeps the first one's id.
 *  - **Unique.** When a step leaves two blocks with one id (splitting a block, a copy made by dragging, two
 *    people's concurrent edits), the block that was there before keeps it and the other gets a fresh one. A paste
 *    never brings an id in (the schema reads none from the clipboard), so a pasted block is a new block.
 *  - **Through Markdown.** Text that went out as Markdown and came back (an export, an agent's edit, "Edit as
 *    Markdown") is matched block by block against the document it came from (`carryBlockIds`): an unchanged block,
 *    and a changed block standing where one of its kind stood, keep their ids.
 *  - **Remote changes are carried, not re-stamped.** The editor gives ids for its own person's changes only; what
 *    arrives from others already carries theirs.
 *
 * No DOM and no Yjs: this runs in the editor's engine, in Node, and in a worker alike.
 */
import { Fragment, type Node as PMNode } from 'prosemirror-model';
import { Plugin, PluginKey, type Transaction } from 'prosemirror-state';
import { AttrStep, Mapping, ReplaceAroundStep, ReplaceStep, type Step } from 'prosemirror-transform';

/** The attribute that holds a block's id. */
export const BLOCK_ID = 'blockId';
/** What an id looks like: ten characters of `[0-9a-z]`. */
export const BLOCK_ID_PATTERN = /^[0-9a-z]{10}$/;

const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';

/** A fresh, random block id. */
export function newBlockId(): string {
  const bytes = new Uint8Array(10);
  const c = (globalThis as { crypto?: { getRandomValues?(a: Uint8Array): Uint8Array } }).crypto;
  if (c?.getRandomValues) c.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  let out = '';
  for (const b of bytes) out += ALPHABET[b % 36];
  return out;
}

function fnv(text: string, basis: number): number {
  let h = basis;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/**
 * Ids that follow from `seed`: the same seed gives the same ids in the same order. Seeding a shared document uses
 * it, so two people who seed the same text at once write the same ids (and Yjs keeps one copy).
 */
export function seededBlockIds(seed: string): () => string {
  let n = 0;
  return () => {
    const k = `${seed}\n${n++}`;
    const a = (fnv(k, 2166136261) % 2176782336).toString(36).padStart(6, '0');
    const b = (fnv(k, 3735928559) % 1679616).toString(36).padStart(4, '0');
    return a + b;
  };
}

/** Whether this kind of node carries an id. */
export const hasBlockId = (n: PMNode): boolean => !!n.type.spec.attrs && BLOCK_ID in n.type.spec.attrs;
/** The block's id, or null. */
export const blockIdOf = (n: PMNode): string | null => (hasBlockId(n) && typeof n.attrs[BLOCK_ID] === 'string' && n.attrs[BLOCK_ID] ? n.attrs[BLOCK_ID] as string : null);

/**
 * The node rebuilt with each id-carrying block's id as `decide` says (`undefined`: unchanged), in document order
 * (a block before its children). Untouched subtrees are shared, so this is one pass however many ids change.
 */
function rebuild(node: PMNode, decide: (n: PMNode) => string | null | undefined): PMNode {
  const walk = (n: PMNode): PMNode => {
    let attrs = n.attrs;
    if (hasBlockId(n)) {
      const id = decide(n);
      if (id !== undefined && id !== (n.attrs[BLOCK_ID] ?? null)) attrs = { ...n.attrs, [BLOCK_ID]: id };
    }
    let content = n.content;
    if (!n.isTextblock && !n.isAtom && n.childCount) {
      let changed = false;
      const list: PMNode[] = [];
      n.forEach((c) => { const w = walk(c); if (w !== c) changed = true; list.push(w); });
      if (changed) content = Fragment.fromArray(list);
    }
    return attrs === n.attrs && content === n.content ? n : n.type.create(attrs, content, n.marks);
  };
  return walk(node);
}

/** Every block with an id, in document order (inline content is not walked). */
function blocks(doc: PMNode, each: (n: PMNode, pos: number) => void) {
  doc.descendants((n, pos) => {
    if (hasBlockId(n)) each(n, pos);
    return !n.isTextblock && !n.isAtom;
  });
}

/**
 * The document with every block given an id, and no id held twice (the first in document order keeps it). Blocks
 * that already have a unique id keep it. `mint` gives the fresh ones (default: random).
 */
export function assignBlockIds(doc: PMNode, mint: () => string = newBlockId): PMNode {
  const seen = new Set<string>();
  // Ids already held further on stay with their holders; a fresh one never repeats any of them.
  blocks(doc, (n) => { const id = blockIdOf(n); if (id) seen.add(id); });
  const kept = new Set<string>();
  return rebuild(doc, (n) => {
    const id = blockIdOf(n);
    if (id && !kept.has(id)) { kept.add(id); return undefined; }
    let fresh = mint();
    while (seen.has(fresh)) fresh = mint();
    seen.add(fresh);
    kept.add(fresh);
    return fresh;
  });
}

/** The same node, every block id left out (for comparing or exporting a document as its content only). */
export function withoutBlockIds(node: PMNode): PMNode {
  return rebuild(node, () => null);
}

/** Whether two nodes are the same content, their block ids aside. */
export function eqIgnoringIds(a: PMNode, b: PMNode): boolean {
  if (a === b) return true;
  if (a.type !== b.type || a.childCount !== b.childCount || a.isText !== b.isText) return false;
  if (a.isText && a.text !== b.text) return false;
  if (a.marks.length !== b.marks.length || a.marks.some((m, i) => !m.eq(b.marks[i]))) return false;
  for (const k of Object.keys(a.attrs)) {
    if (k === BLOCK_ID) continue;
    const x = a.attrs[k];
    const y = b.attrs[k];
    if (x !== y && JSON.stringify(x) !== JSON.stringify(y)) return false;
  }
  for (let i = 0; i < a.childCount; i++) if (!eqIgnoringIds(a.child(i), b.child(i))) return false;
  return true;
}

/** Where a block with this id is, or null. */
export function findBlock(doc: PMNode, id: string): { node: PMNode; pos: number } | null {
  let hit: { node: PMNode; pos: number } | null = null;
  doc.descendants((n, pos) => {
    if (hit) return false;
    if (hasBlockId(n) && n.attrs[BLOCK_ID] === id) { hit = { node: n, pos }; return false; }
    return !n.isTextblock && !n.isAtom;
  });
  return hit;
}

export interface OutlineEntry {
  blockId: string | null;
  level: number;
  text: string;
  /** The headings above this one, outermost first, then this one's own text. */
  path: string[];
  pos: number;
}

/** The document's headings, in order, with their ids and heading paths. */
export function outline(doc: PMNode): OutlineEntry[] {
  const out: OutlineEntry[] = [];
  const stack: { level: number; text: string }[] = [];
  doc.descendants((n, pos) => {
    if (n.type.name === 'heading') {
      const level = Number(n.attrs.level) || 1;
      const text = n.textContent.trim();
      while (stack.length && stack[stack.length - 1].level >= level) stack.pop();
      stack.push({ level, text });
      out.push({ blockId: blockIdOf(n), level, text, path: stack.map((s) => s.text), pos });
      return false;
    }
    return !n.isTextblock && !n.isAtom;
  });
  return out;
}

/**
 * The span a top-level heading's section covers: from the heading to the next top-level heading of its level or
 * higher (or the end). For any other top-level block, that block alone. Null when the id is not a top-level block.
 */
export function sectionRange(doc: PMNode, id: string): { from: number; to: number } | null {
  let pos = 0;
  for (let i = 0; i < doc.childCount; i++) {
    const n = doc.child(i);
    if (n.attrs[BLOCK_ID] === id && hasBlockId(n)) {
      let to = pos + n.nodeSize;
      if (n.type.name === 'heading') {
        for (let j = i + 1; j < doc.childCount; j++) {
          const m = doc.child(j);
          if (m.type.name === 'heading' && Number(m.attrs.level) <= Number(n.attrs.level)) break;
          to += m.nodeSize;
        }
      }
      return { from: pos, to };
    }
    pos += n.nodeSize;
  }
  return null;
}

// ---- carrying ids through Markdown --------------------------------------------------------------------------

const KEYS = new WeakMap<PMNode, string>();
/** A block's content as a string, its ids aside (memoised per node). */
function keyOf(n: PMNode): string {
  let k = KEYS.get(n);
  if (k == null) {
    k = JSON.stringify(n.toJSON(), (key, v) => (key === BLOCK_ID ? undefined : v));
    KEYS.set(n, k);
  }
  return k;
}

const withId = (n: PMNode, id: string | null, content: Fragment = n.content): PMNode => (
  id === (n.attrs[BLOCK_ID] ?? null) && content === n.content ? n : n.type.create({ ...n.attrs, [BLOCK_ID]: id }, content, n.marks)
);

/** Whether a node holds blocks that carry ids (a quote, a list, an item), so its children are matched too. */
const holdsBlocks = (n: PMNode) => !n.isTextblock && !n.isAtom && n.childCount > 0 && n.firstChild != null && hasBlockId(n.firstChild);

function carryList(prev: readonly PMNode[], next: readonly PMNode[]): PMNode[] {
  const out: (PMNode | null)[] = next.map(() => null);
  const pair: number[] = next.map(() => -1);
  // 1. Unchanged blocks, in order: the common start, the common end, then the same content found further along.
  let a = 0;
  while (a < prev.length && a < next.length && keyOf(prev[a]) === keyOf(next[a])) { pair[a] = a; a++; }
  let pe = prev.length - 1;
  let ne = next.length - 1;
  while (pe >= a && ne >= a && keyOf(prev[pe]) === keyOf(next[ne])) { pair[ne] = pe; pe--; ne--; }
  const byKey = new Map<string, number[]>();
  for (let i = a; i <= pe; i++) {
    const k = keyOf(prev[i]);
    const list = byKey.get(k);
    if (list) list.push(i); else byKey.set(k, [i]);
  }
  let floor = a - 1;
  for (let j = a; j <= ne; j++) {
    const list = byKey.get(keyOf(next[j]));
    if (!list) continue;
    while (list.length && list[0] <= floor) list.shift();
    if (!list.length) continue;
    pair[j] = list.shift()!;
    floor = pair[j];
  }
  // A block moved elsewhere, unchanged, is the same block: it keeps its id wherever it went.
  const taken = new Set(pair.filter((p) => p >= 0));
  const unused = new Map<string, number[]>();
  for (let i = 0; i < prev.length; i++) {
    if (taken.has(i)) continue;
    const k = keyOf(prev[i]);
    const list = unused.get(k);
    if (list) list.push(i); else unused.set(k, [i]);
  }
  for (let t = 0; t < next.length; t++) {
    if (pair[t] >= 0) continue;
    const list = unused.get(keyOf(next[t]));
    if (list?.length) pair[t] = list.shift()!;
  }
  // 2. A changed block standing where a block of its kind stood (between the same unchanged neighbours) is that
  //    block, edited: it keeps its id. Taken in order within each gap.
  const used = new Set(pair.filter((p) => p >= 0));
  let j = 0;
  let lastPrev = -1;
  while (j < next.length) {
    if (pair[j] >= 0) { lastPrev = pair[j]; j++; continue; }
    let k = j;
    while (k < next.length && pair[k] < 0) k++;
    const bound = k < next.length ? pair[k] : prev.length;
    const free: number[] = [];
    for (let i = lastPrev + 1; i < bound; i++) if (!used.has(i)) free.push(i);
    for (let t = j; t < k; t++) {
      const at = free.findIndex((i) => prev[i].type === next[t].type);
      if (at < 0) continue;
      pair[t] = free[at];
      used.add(free[at]);
      free.splice(0, at + 1);
    }
    j = k;
  }
  // 3. Build: an unchanged block is the old block itself; an edited one takes the old id, its children matched.
  for (let t = 0; t < next.length; t++) {
    const n = next[t];
    const p = pair[t] >= 0 ? prev[pair[t]] : null;
    if (!p || !hasBlockId(n)) { out[t] = n; continue; }
    if (keyOf(p) === keyOf(n)) { out[t] = p; continue; }
    const content = holdsBlocks(n) && holdsBlocks(p) ? Fragment.fromArray(carryList(kids(p), kids(n))) : n.content;
    out[t] = withId(n, blockIdOf(p), content);
  }
  return out as PMNode[];
}

const kids = (n: PMNode) => { const l: PMNode[] = []; n.forEach((c) => l.push(c)); return l; };

/**
 * `next` (typically a document parsed back from Markdown) with the ids of `prev` carried over: unchanged blocks
 * keep theirs, and a changed block standing where one of its kind stood keeps that one's. New blocks are left
 * without an id (`assignBlockIds` gives them one). Never gives one id twice.
 */
export function carryBlockIds(prev: PMNode, next: PMNode): PMNode {
  const carried = carryList(kids(prev), kids(next));
  const doc = next.type.create(next.attrs, Fragment.fromArray(carried), next.marks);
  // A block reused whole can bring an id `next` also gave elsewhere: one holder only.
  const seen = new Set<string>();
  return rebuild(doc, (n) => {
    const id = blockIdOf(n);
    if (!id) return undefined;
    if (seen.has(id)) return null;
    seen.add(id);
    return undefined;
  });
}

// ---- the editor plugin --------------------------------------------------------------------------------------

export interface BlockIdsOptions {
  /** A transaction that came from other people (their ids are theirs; nothing is given for it). */
  isRemote?: (tr: Transaction) => boolean;
  /** Fresh ids (default: random). */
  mint?: () => string;
}

export const blockIdsKey = new PluginKey('strata-block-ids');

/** Whether a step can bring a block without an id, or a second copy of one (anything else needs no look). */
function bringsBlocks(step: Step): boolean {
  if (step instanceof AttrStep) return step.attr === BLOCK_ID;
  if (!(step instanceof ReplaceStep) && !(step instanceof ReplaceAroundStep)) return false;
  const slice = (step as unknown as { slice: { content: Fragment } }).slice;
  let found = false;
  slice.content.descendants((n) => {
    if (found) return false;
    if (hasBlockId(n)) { found = true; return false; }
    return !n.isTextblock;
  });
  return found;
}

/**
 * Gives ids as the person edits (`BlockIdsOptions` for the rules): after each of this person's changes that could
 * bring a block, a block without an id gets one (the id of the block it replaced, when that one is gone: a
 * paragraph made a heading keeps its id), and a second holder of an id gets a fresh one (the block that was there
 * before keeps it).
 */
export function blockIdsPlugin(o: BlockIdsOptions = {}): Plugin {
  const mint = o.mint ?? newBlockId;
  return new Plugin({
    key: blockIdsKey,
    appendTransaction(trs, oldState, newState) {
      const local = trs.filter((tr) => tr.docChanged && !tr.getMeta(blockIdsKey) && !o.isRemote?.(tr));
      if (!local.some((tr) => tr.steps.some(bringsBlocks))) return null;
      const mapping = new Mapping();
      for (const tr of trs) mapping.appendMapping(tr.mapping);
      const back = mapping.invert();
      const old = oldState.doc;
      const oldAt = new Map<string, number>();
      blocks(old, (n, pos) => { const id = blockIdOf(n); if (id && !oldAt.has(id)) oldAt.set(id, pos); });
      const holders = new Map<string, number[]>();
      const bare: number[] = [];
      blocks(newState.doc, (n, pos) => {
        const id = blockIdOf(n);
        if (!id) { bare.push(pos); return; }
        const l = holders.get(id);
        if (l) l.push(pos); else holders.set(id, [pos]);
      });
      const fresh: number[] = [...bare];
      for (const [id, list] of holders) {
        if (list.length < 2) continue;
        const was = oldAt.get(id);
        let keep = was == null ? -1 : list.findIndex((p) => back.map(p, -1) === was);
        if (keep < 0) keep = 0;
        list.forEach((p, i) => { if (i !== keep) fresh.push(p); });
      }
      if (!fresh.length) return null;
      const reused = new Set<string>();
      const tr = newState.tr;
      for (const pos of fresh.sort((x, y) => x - y)) {
        // The block it took the place of, when that block's id is gone from the document (a change of kind).
        let id: string | null = null;
        const q = back.map(pos, -1);
        const before = q >= 0 && q < old.content.size ? old.nodeAt(q) : null;
        const prevId = before && hasBlockId(before) ? blockIdOf(before) : null;
        if (prevId && !holders.has(prevId) && !reused.has(prevId)) { id = prevId; reused.add(prevId); }
        if (!id) { id = mint(); while (holders.has(id) || reused.has(id)) id = mint(); reused.add(id); }
        tr.step(new AttrStep(pos, BLOCK_ID, id));
      }
      // An input rule's change stays undoable as one (Backspace or Mod-z right after it): the ids ride along.
      for (const plugin of newState.plugins) {
        if (!(plugin.spec as { isInputRules?: boolean }).isInputRules) continue;
        const undoable = plugin.getState(newState);
        if (undoable && trs.some((t) => t.getMeta(plugin))) tr.setMeta(plugin, undoable);
      }
      return tr.setMeta(blockIdsKey, true);
    },
  });
}
