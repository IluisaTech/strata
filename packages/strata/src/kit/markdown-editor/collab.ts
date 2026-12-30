/**
 * Editing with others: the MarkdownEditor's text bound to a shared Yjs document (`y-prosemirror`), each person's
 * caret and selection drawn for the others, and each person's own undo. Loaded only through `import()`, and only
 * when an editor has a `collab` (the shell) or a page asks for the in-memory relay (`loadCollab()`), so Yjs never
 * reaches the main barrel, `kit/markdown` or an editor that edits alone.
 *
 * The kit ships no network provider. What an app connects is a relay that passes opaque Yjs updates between the
 * people in a document and stores them (the platform's "connections"): `y-websocket`, or its own. Its contract is
 * the one `createLocalCollab()` keeps here, in memory, for demos and tests:
 *  - each person has a `Y.Doc` and an `Awareness` (who is here, and where their caret is);
 *  - a document's update goes to the relay, which stores it (merged: `Y.mergeUpdates`) and passes it on;
 *  - joining, or coming back online, sends what the relay is missing and takes what this side is missing
 *    (`Y.encodeStateVector` / `Y.diffUpdate`); `whenSynced` settles after that first exchange;
 *  - a stored snapshot is `Y.encodeStateAsUpdate(doc)`, opaque to the server.
 */
import * as Y from 'yjs';
import { Awareness, applyAwarenessUpdate, encodeAwarenessUpdate, removeAwarenessStates } from 'y-protocols/awareness';
import {
  redoCommand, relativePositionToAbsolutePosition, undoCommand,
  yCursorPlugin, yCursorPluginKey, ySyncPlugin, ySyncPluginKey, yUndoPlugin, yUndoPluginKey,
} from 'y-prosemirror';
import { Plugin, Selection, type EditorState, type Transaction } from 'prosemirror-state';
import { Mark, type Node as PMNode } from 'prosemirror-model';
import type { EditorView } from 'prosemirror-view';
import type { EngineCollab } from './rich/engine';
import { tintOf } from '../Avatar';
import type { CollabSession, CollabStatus, CollabUser } from './collabTypes';
import { DEFAULT_FIELD } from '../markdown-core/yjs';

export type {
  CollabLinkState, CollabProvider, CollabProviderOptions, CollabSession, CollabStatus, CollabTransport, CollabUser,
} from './collabTypes';

/** A caret that has not moved for this long fades (ms). */
export const IDLE_AFTER = 60_000;
/** The Markdown mirror's pause before `onChange` (ms). */
export const MIRROR_DELAY = 300;

// ---- seeding (the headless core's, so a server seeds the same bytes) ----------------------------------------

export { DEFAULT_FIELD, seedIfEmpty } from '../markdown-core/yjs';
export { createCollabProvider, decodeCollabMessage, encodeCollabMessage, type CollabMessage } from '../markdown-core/provider';

// ---- the binding -----------------------------------------------------------------------------------------

export interface CollabPeerAt {
  clientId: number;
  user: CollabUser;
  /** The kit tint (0–5, the Avatar's): the caret, the flag and the selection are drawn in it. */
  tint: number;
  /** The caret's place in the text, or null when it has none (not in the text, or not yet placed). */
  pos: number | null;
  /** The caret has not moved for `IDLE_AFTER`. */
  idle: boolean;
}

export interface CollabBinding extends EngineCollab {
  /** The others in the document (not this person), in the order they joined. */
  peers(state: EditorState): CollabPeerAt[];
  destroy(): void;
}

export interface BindOptions {
  doc: Y.Doc;
  field?: string;
  awareness?: Awareness;
  user: CollabUser;
  /** The kit tint for a person (the shell passes the Avatar's `tintOf`). */
  tintOf: (id: string) => number;
  /** Someone joined, left, moved or went idle: the shell redraws who is where. */
  onPeers?: () => void;
  /** For tests: the clock idleness is read on. */
  now?: () => number;
}

interface PeerUser { id?: string; name?: string; tint?: number }

/** Draws another person's caret: a line in their tint and a flag with their name (hidden from screen readers). */
function caret(user: PeerUser, idle: boolean): HTMLElement {
  const el = document.createElement('span');
  el.className = 'strata-md-caret';
  el.dataset.tint = String(user.tint ?? 0);
  if (idle) el.dataset.idle = '';
  // The text's words stay the text's: a caret is not read out in the middle of a sentence.
  el.setAttribute('aria-hidden', 'true');
  const flag = document.createElement('span');
  flag.className = 'strata-md-caret__flag';
  flag.textContent = user.name ?? 'Someone';
  el.append('⁠', flag, '⁠');
  return el;
}

export function bindCollab(o: BindOptions): CollabBinding {
  const field = o.field ?? DEFAULT_FIELD;
  const fragment = o.doc.getXmlFragment(field);
  const awareness = o.awareness;
  const now = o.now ?? Date.now;
  const tint = o.user.color != null && /^[0-5]$/.test(String(o.user.color)) ? Number(o.user.color) : o.tintOf(o.user.id);
  awareness?.setLocalStateField('user', { id: o.user.id, name: o.user.name, tint });

  // When each other person's caret last moved (their awareness carries the caret, not the time).
  const moved = new Map<number, { at: number; key: string }>();
  const idleOf = (clientId: number) => now() - (moved.get(clientId)?.at ?? now()) > IDLE_AFTER;
  const onAwareness = ({ added, updated, removed }: { added: number[]; updated: number[]; removed: number[] }) => {
    const states = awareness!.getStates();
    for (const id of [...added, ...updated]) {
      const key = JSON.stringify(states.get(id)?.cursor ?? null);
      if (moved.get(id)?.key !== key) moved.set(id, { at: now(), key });
    }
    for (const id of removed) moved.delete(id);
    if (added.length || removed.length || updated.some((id) => id !== o.doc.clientID)) o.onPeers?.();
  };
  awareness?.on('change', onAwareness);

  // Fades a caret that has gone still: a redraw of the carets now and then (the plugin draws only on change).
  const presence = new Plugin({
    view: (view: EditorView) => {
      const timer = awareness ? setInterval(() => {
        if (!view.isDestroyed) view.dispatch(view.state.tr.setMeta(yCursorPluginKey, { awarenessUpdated: true }));
        o.onPeers?.();
      }, IDLE_AFTER / 4) : null;
      return { destroy: () => { if (timer) clearInterval(timer); } };
    },
  });

  const plugins: Plugin[] = [
    ySyncPlugin(fragment),
    ...(awareness ? [yCursorPlugin(awareness, {
      cursorBuilder: (u: PeerUser, clientId: number) => caret(u, idleOf(clientId)),
      selectionBuilder: (u: PeerUser) => ({ class: 'strata-md-peer-selection', 'data-tint': String(u.tint ?? 0) }),
    }), presence] : []),
    yUndoPlugin(),
  ];

  const depth = (s: EditorState, which: 'undoStack' | 'redoStack') => yUndoPluginKey.getState(s)?.undoManager?.[which].length ?? 0;

  return {
    plugins,
    undo: undoCommand,
    redo: redoCommand,
    undoDepth: (s) => depth(s, 'undoStack'),
    redoDepth: (s) => depth(s, 'redoStack'),
    narrow,
    isRemote: (tr) => !!(tr.getMeta(ySyncPluginKey) as { isChangeOrigin?: boolean } | undefined)?.isChangeOrigin,
    mirrorDelay: MIRROR_DELAY,
    peers(state) {
      if (!awareness) return [];
      const sync = ySyncPluginKey.getState(state) as { binding?: { mapping: Map<unknown, unknown> } } | undefined;
      const out: CollabPeerAt[] = [];
      awareness.getStates().forEach((aw, clientId) => {
        if (clientId === o.doc.clientID || !aw.user) return;
        const u = aw.user as PeerUser;
        let pos: number | null = null;
        if (aw.cursor?.head && sync?.binding && sync.binding.mapping.size > 0) {
          try {
            pos = relativePositionToAbsolutePosition(o.doc, fragment, Y.createRelativePositionFromJSON(aw.cursor.head), sync.binding.mapping as never);
          } catch { pos = null; }
        }
        out.push({ clientId, user: { id: String(u.id ?? clientId), name: String(u.name ?? 'Someone') }, tint: Number(u.tint ?? 0), pos, idle: idleOf(clientId) });
      });
      return out;
    },
    destroy() {
      awareness?.off('change', onAwareness);
      // Leaving: the others stop drawing this person's caret.
      awareness?.setLocalStateField('cursor', null);
    },
  };
}

/**
 * A change from the others, as the binding makes it, replaces the whole text (`y-prosemirror` redraws the
 * fragment). Rewritten as the smallest replace in each block that changed (or one span when blocks came or went),
 * so positions outside the change map to where they were: comment highlights, recognised words, find matches,
 * pickers and this person's caret all stay put. Anything that does not come out equal falls back to the change
 * as made.
 */
export function narrow(tr: Transaction, before: EditorState): Transaction {
  const meta = tr.getMeta(ySyncPluginKey) as { isChangeOrigin?: boolean } | undefined;
  if (!meta?.isChangeOrigin || !tr.docChanged) return tr;
  const a = before.doc;
  const b = tr.doc;
  const t = before.tr;
  try {
    if (a.childCount === b.childCount) {
      const changed: { pos: number; from: PMNode; to: PMNode }[] = [];
      let pos = 0;
      for (let i = 0; i < a.childCount; i++) {
        const x = a.child(i);
        const y = b.child(i);
        if (x !== y && !x.eq(y)) changed.push({ pos, from: x, to: y });
        pos += x.nodeSize;
      }
      // From the end, so the places of the earlier blocks hold.
      for (const c of changed.reverse()) replaceInside(t, c.pos, c.from, c.to);
    } else {
      const start = a.content.findDiffStart(b.content);
      const end = a.content.findDiffEnd(b.content);
      if (start != null && end) {
        let { a: endA, b: endB } = end;
        const overlap = start - Math.min(endA, endB);
        if (overlap > 0) { endA += overlap; endB += overlap; }
        t.replace(start, endA, b.slice(start, endB));
      }
    }
    if (!t.doc.eq(b)) return tr;
    t.setSelection(Selection.fromJSON(t.doc, tr.selection.toJSON()));
    if (tr.storedMarks) t.setStoredMarks(tr.storedMarks);
  } catch {
    return tr;
  }
  t.setMeta(ySyncPluginKey, meta);
  t.setMeta('addToHistory', tr.getMeta('addToHistory'));
  if (tr.scrolledIntoView) t.scrollIntoView();
  return t;
}

/** The smallest replace turning block `from` (at `pos`) into `to`: inside it when its kind and attributes hold. */
function replaceInside(t: Transaction, pos: number, from: PMNode, to: PMNode) {
  if (from.type !== to.type || !Mark.sameSet(from.marks, to.marks) || from.isLeaf) { t.replaceWith(pos, pos + from.nodeSize, to); return; }
  // Only its attributes changed (a block id given, a heading's level): the attributes, then the content inside.
  if (!from.sameMarkup(to)) t.setNodeMarkup(pos, undefined, to.attrs, to.marks);
  const start = from.content.findDiffStart(to.content);
  const end = from.content.findDiffEnd(to.content);
  if (start == null || !end) return;
  let { a: endA, b: endB } = end;
  const overlap = start - Math.min(endA, endB);
  if (overlap > 0) { endA += overlap; endB += overlap; }
  t.replace(pos + 1 + start, pos + 1 + endA, to.slice(start, endB));
}

// ---- the in-memory relay ---------------------------------------------------------------------------------

/** The first text run holding `words`, and the index just after them (an embed counts as one, as Yjs counts). */
function findText(node: Y.XmlFragment | Y.XmlElement, words: string): { text: Y.XmlText; index: number } | null {
  for (const child of node.toArray()) {
    if (child instanceof Y.XmlText) {
      const plain = (child.toDelta() as { insert: unknown }[]).map((d) => (typeof d.insert === 'string' ? d.insert : '\uFFFC')).join('');
      const i = plain.indexOf(words);
      if (i >= 0) return { text: child, index: i + words.length };
    } else if (child instanceof Y.XmlElement) {
      const hit = findText(child, words);
      if (hit) return hit;
    }
  }
  return null;
}

/** The relay's own origin: an update it delivers is not sent back to it. */
const RELAY = Symbol('relay');

export interface LocalCollabPeer extends CollabSession {
  /** What the editor's `collab` takes (the status is read from `status()` / `onStatus`). */
  readonly doc: Y.Doc;
  readonly awareness: Awareness;
  readonly user: CollabUser;
  readonly field: string;
  readonly whenSynced: Promise<void>;
  status(): CollabStatus;
  /** Called with each change of status; returns the unsubscribe. */
  onStatus(fn: (s: CollabStatus) => void): () => void;
  /** Off: edits stay here (and keep working); back on: both sides send what the other is missing. */
  setOnline(on: boolean): void;
  /**
   * For demos: this person, with no editor of their own, types `text` just after the first `after` in the shared
   * text, a character every `every` ms, their caret following. Returns a stop; does nothing when `after` is not there.
   */
  typeAfter(after: string, text: string, every?: number): () => void;
  leave(): void;
}

export interface LocalCollab {
  join(user: CollabUser): LocalCollabPeer;
  /** The relay's delay each way (ms); 0 delivers at once. */
  setLatency(ms: number): void;
  /** What the relay has stored, as one update (`Y.encodeStateAsUpdate` of the merged document). */
  snapshot(): Uint8Array;
  destroy(): void;
}

/**
 * An in-memory relay for demos and tests: people in one page sharing a document, with an adjustable delay and a
 * switch to take a person offline. It keeps the contract a network relay keeps (see the top of this file), so a
 * page that works here works over `y-websocket` or the platform's own connection.
 */
export function createLocalCollab(o: { latency?: number; field?: string; snapshot?: Uint8Array } = {}): LocalCollab {
  let latency = o.latency ?? 0;
  const field = o.field ?? DEFAULT_FIELD;
  /** The stored document, as opaque updates merged into one (what a server keeps). */
  let stored: Uint8Array = o.snapshot ?? Y.encodeStateAsUpdate(new Y.Doc());
  const people = new Set<Peer>();
  const later = (fn: () => void) => { if (latency > 0) setTimeout(fn, latency); else fn(); };

  interface Peer extends LocalCollabPeer { online: boolean; gone: boolean; deliver(update: Uint8Array): void; hear(update: Uint8Array): void }

  function send(from: Peer, update: Uint8Array) {
    later(() => {
      if (!from.online || from.gone) return;
      stored = Y.mergeUpdates([stored, update]);
      for (const p of people) if (p !== from && p.online && !p.gone) later(() => p.deliver(update));
    });
  }
  function sendAwareness(from: Peer, clients: number[]) {
    if (!clients.length) return;
    const update = encodeAwarenessUpdate(from.awareness, clients);
    later(() => {
      if (!from.online || from.gone) return;
      for (const p of people) if (p !== from && p.online && !p.gone) later(() => p.hear(update));
    });
  }

  return {
    join(user) {
      const doc = new Y.Doc();
      const awareness = new Awareness(doc);
      let status: CollabStatus = 'reconnecting';
      const listeners = new Set<(s: CollabStatus) => void>();
      const setStatus = (s: CollabStatus) => { if (s === status) return; status = s; for (const f of listeners) f(s); };
      let synced!: () => void;
      const whenSynced = new Promise<void>((r) => { synced = r; });
      const peer: Peer = {
        doc, awareness, user, field, whenSynced, online: true, gone: false,
        status: () => status,
        onStatus: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
        deliver: (u) => { if (!peer.gone && peer.online) Y.applyUpdate(doc, u, RELAY); },
        hear: (u) => { if (!peer.gone && peer.online) applyAwarenessUpdate(awareness, u, RELAY); },
        setOnline(on) {
          if (on === peer.online || peer.gone) return;
          peer.online = on;
          if (!on) {
            setStatus('offline');
            // The others stop seeing this person, and this person the others, until they are back.
            for (const p of people) if (p !== peer) {
              removeAwarenessStates(p.awareness, [doc.clientID], RELAY);
              removeAwarenessStates(awareness, [p.doc.clientID], RELAY);
              // Their clocks forgotten both ways, so coming back is seen at once, not at the next renewal.
              p.awareness.meta.delete(doc.clientID);
              awareness.meta.delete(p.doc.clientID);
            }
            return;
          }
          setStatus('reconnecting');
          connect();
        },
        typeAfter(after, text, every = 90) {
          const hit = findText(doc.getXmlFragment(field), after);
          if (!hit || !text) return () => {};
          awareness.setLocalStateField('user', { id: user.id, name: user.name, tint: user.color ?? tintOf(user.id) });
          let i = 0;
          let at = hit.index;
          const step = () => {
            if (peer.gone || i >= text.length) { clearInterval(timer); return; }
            hit.text.insert(at, text[i]);
            at += 1;
            i += 1;
            const here = Y.relativePositionToJSON(Y.createRelativePositionFromTypeIndex(hit.text, at));
            awareness.setLocalStateField('cursor', { anchor: here, head: here });
          };
          const timer = setInterval(step, Math.max(1, every));
          return () => clearInterval(timer);
        },
        leave() {
          if (peer.gone) return;
          for (const p of people) if (p !== peer) removeAwarenessStates(p.awareness, [doc.clientID], RELAY);
          peer.gone = true;
          people.delete(peer);
          doc.off('update', onUpdate);
          awareness.off('update', onAwarenessUpdate);
          awareness.destroy();
          doc.destroy();
        },
      };
      const onUpdate = (u: Uint8Array, origin: unknown) => { if (origin !== RELAY && peer.online) send(peer, u); };
      const onAwarenessUpdate = ({ added, updated, removed }: { added: number[]; updated: number[]; removed: number[] }, origin: unknown) => {
        if (origin !== RELAY && peer.online) sendAwareness(peer, [...added, ...updated, ...removed]);
      };
      doc.on('update', onUpdate);
      awareness.on('update', onAwarenessUpdate);
      /** The first exchange (and each one after coming back): each side takes what it is missing. */
      function connect() {
        later(() => {
          if (peer.gone || !peer.online) return;
          const missing = Y.diffUpdate(stored, Y.encodeStateVector(doc));
          Y.applyUpdate(doc, missing, RELAY);
          // What this side wrote while away (or before it joined) goes to the relay and on to the others.
          const ours = Y.encodeStateAsUpdate(doc, Y.encodeStateVectorFromUpdate(stored));
          stored = Y.mergeUpdates([stored, ours]);
          for (const p of people) if (p !== peer && p.online && !p.gone) {
            later(() => p.deliver(ours));
            // Who is here: both ways.
            const theirs = encodeAwarenessUpdate(p.awareness, [p.doc.clientID]);
            later(() => peer.hear(theirs));
          }
          sendAwareness(peer, [doc.clientID]);
          setStatus('connected');
          synced();
        });
      }
      people.add(peer);
      connect();
      return peer;
    },
    setLatency(ms) { latency = Math.max(0, ms); },
    snapshot: () => {
      const d = new Y.Doc();
      Y.applyUpdate(d, stored);
      const out = Y.encodeStateAsUpdate(d);
      d.destroy();
      return out;
    },
    destroy() { for (const p of [...people]) p.leave(); },
  };
}
