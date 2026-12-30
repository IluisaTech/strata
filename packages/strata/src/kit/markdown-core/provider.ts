/**
 * Editing with others over the app's own connection. The kit speaks the Yjs sync protocol (the framing
 * `y-websocket` and `y-protocols` use, so any relay that speaks it works); the app brings the pipe: a
 * `CollabTransport` that sends and receives opaque binary messages and says whether it is open. A WebSocket, a
 * channel on a shared socket (one document's frames among many), a worker port or a test relay all fit.
 *
 * The exchange:
 *  - when the link opens: this side sends its state vector (sync step 1) and who it is (awareness);
 *  - a step 1 from the relay is answered with what the relay is missing (sync step 2);
 *  - the relay's step 2 brings what this side is missing; `whenSynced` settles after the first one;
 *  - each local change goes out as an update, each awareness change as an awareness update;
 *  - when the link drops, the others' carets are cleared (they come back with the next exchange) and edits keep
 *    working here, to be sent when it opens again.
 *
 * Messages: a varint type (0 sync, 1 awareness, 2 auth, 3 awareness query), then for sync a varint step (0 state
 * vector, 1 missing changes, 2 update) and a length-prefixed payload; for awareness a length-prefixed
 * `y-protocols` awareness update. A relay must also send its own step 1, so this side can send what it has that
 * the relay has not.
 */
import * as Y from 'yjs';
import { Awareness, applyAwarenessUpdate, encodeAwarenessUpdate, removeAwarenessStates } from 'y-protocols/awareness';
import type {
  CollabLinkState, CollabProvider, CollabProviderOptions, CollabStatus,
} from '../markdown-editor/collabTypes';
import { DEFAULT_FIELD } from './yjs';

export type {
  CollabLinkState, CollabProvider, CollabProviderOptions, CollabSession, CollabTransport,
} from '../markdown-editor/collabTypes';

// ---- the wire format --------------------------------------------------------------------------------------

/** One message of the sync protocol, decoded. */
export type CollabMessage =
  | { type: 'sync-step-1'; stateVector: Uint8Array }
  | { type: 'sync-step-2'; update: Uint8Array }
  | { type: 'update'; update: Uint8Array }
  | { type: 'awareness'; update: Uint8Array }
  | { type: 'query-awareness' }
  | { type: 'auth-denied'; reason: string };

const MESSAGE_SYNC = 0;
const MESSAGE_AWARENESS = 1;
const MESSAGE_AUTH = 2;
const MESSAGE_QUERY_AWARENESS = 3;
const SYNC_STEP_1 = 0;
const SYNC_STEP_2 = 1;
const SYNC_UPDATE = 2;

class Writer {
  private out: number[] = [];
  uint(n: number) {
    while (n > 127) { this.out.push(128 | (n & 127)); n = Math.floor(n / 128); }
    this.out.push(n);
    return this;
  }
  bytes(b: Uint8Array) {
    this.uint(b.length);
    for (let i = 0; i < b.length; i++) this.out.push(b[i]);
    return this;
  }
  done(): Uint8Array { return Uint8Array.from(this.out); }
}

class Reader {
  private at = 0;
  constructor(private readonly buf: Uint8Array) {}
  uint(): number {
    let n = 0;
    let mult = 1;
    for (;;) {
      if (this.at >= this.buf.length) throw new Error('the message ended early');
      const r = this.buf[this.at++];
      n += (r & 127) * mult;
      if (r < 128) return n;
      mult *= 128;
      if (mult > 2 ** 53) throw new Error('a number in the message is too large');
    }
  }
  bytes(): Uint8Array {
    const len = this.uint();
    if (this.at + len > this.buf.length) throw new Error('the message ended early');
    const b = this.buf.subarray(this.at, this.at + len);
    this.at += len;
    return b;
  }
}

/** A message as bytes on the wire. */
export function encodeCollabMessage(m: CollabMessage): Uint8Array {
  const w = new Writer();
  switch (m.type) {
    case 'sync-step-1': return w.uint(MESSAGE_SYNC).uint(SYNC_STEP_1).bytes(m.stateVector).done();
    case 'sync-step-2': return w.uint(MESSAGE_SYNC).uint(SYNC_STEP_2).bytes(m.update).done();
    case 'update': return w.uint(MESSAGE_SYNC).uint(SYNC_UPDATE).bytes(m.update).done();
    case 'awareness': return w.uint(MESSAGE_AWARENESS).bytes(m.update).done();
    case 'query-awareness': return w.uint(MESSAGE_QUERY_AWARENESS).done();
    case 'auth-denied': return w.uint(MESSAGE_AUTH).uint(0).bytes(new TextEncoder().encode(m.reason)).done();
  }
}

/** Bytes from the wire as a message, or null when they are not one this protocol knows. */
export function decodeCollabMessage(bytes: Uint8Array): CollabMessage | null {
  try {
    const r = new Reader(bytes);
    switch (r.uint()) {
      case MESSAGE_SYNC:
        switch (r.uint()) {
          case SYNC_STEP_1: return { type: 'sync-step-1', stateVector: r.bytes() };
          case SYNC_STEP_2: return { type: 'sync-step-2', update: r.bytes() };
          case SYNC_UPDATE: return { type: 'update', update: r.bytes() };
          default: return null;
        }
      case MESSAGE_AWARENESS: return { type: 'awareness', update: r.bytes() };
      case MESSAGE_QUERY_AWARENESS: return { type: 'query-awareness' };
      case MESSAGE_AUTH: return r.uint() === 0 ? { type: 'auth-denied', reason: new TextDecoder().decode(r.bytes()) } : null;
      default: return null;
    }
  } catch {
    return null;
  }
}

// ---- the provider -----------------------------------------------------------------------------------------

/**
 * Connects a shared document to a relay through the app's transport. Give the result to the editor's `collab`
 * (`doc`, `awareness`, `user`, `field`, `whenSynced`, and `status()` for the chip, refreshed on `onStatus`).
 * The provider creates the `Y.Doc` and `Awareness` unless given them, and destroys only the ones it created.
 */
export function createCollabProvider(o: CollabProviderOptions): CollabProvider {
  const { transport, user } = o;
  const field = o.field ?? DEFAULT_FIELD;
  const ownDoc = !o.doc;
  const doc = o.doc ?? new Y.Doc();
  const ownAwareness = !o.awareness;
  const awareness = o.awareness ?? new Awareness(doc);
  /** This provider's origin: what it applies from the relay is not sent back. */
  const origin = { provider: 'strata-collab' };

  let synced = false;
  let destroyed = false;
  let denied = false;
  let resolveSynced!: () => void;
  const whenSynced = new Promise<void>((r) => { resolveSynced = r; });
  const listeners = new Set<(s: CollabStatus) => void>();
  const statusNow = (): CollabStatus => {
    if (denied || transport.state === 'offline') return 'offline';
    return transport.state === 'open' && synced ? 'connected' : 'reconnecting';
  };
  let last = statusNow();
  const emit = () => {
    const s = statusNow();
    if (s === last) return;
    last = s;
    for (const f of [...listeners]) f(s);
  };

  const send = (m: CollabMessage) => {
    if (destroyed || denied || transport.state !== 'open') return;
    try { transport.send(encodeCollabMessage(m)); } catch { /* the link reports its own drop */ }
  };
  const others = () => [...awareness.getStates().keys()].filter((c) => c !== doc.clientID);

  const onDocUpdate = (update: Uint8Array, from: unknown) => {
    if (from !== origin) send({ type: 'update', update });
  };
  const onAwarenessUpdate = ({ added, updated, removed }: { added: number[]; updated: number[]; removed: number[] }, from: unknown) => {
    if (from === origin) return;
    const changed = [...added, ...updated, ...removed];
    if (changed.length) send({ type: 'awareness', update: encodeAwarenessUpdate(awareness, changed) });
  };

  /** The first exchange of a link (and of each reopening). */
  const begin = () => {
    send({ type: 'sync-step-1', stateVector: Y.encodeStateVector(doc) });
    if (awareness.getLocalState() === null) return;
    // The relay cleared this person when the link dropped, a step past their last clock: two steps on, so it
    // takes them back now rather than at the next renewal. (Setting the state sends it, through onAwarenessUpdate.)
    const meta = awareness.meta.get(doc.clientID);
    if (meta) meta.clock += 1;
    awareness.setLocalState(awareness.getLocalState());
  };

  const onMessage = (bytes: Uint8Array) => {
    if (destroyed) return;
    const m = decodeCollabMessage(bytes);
    if (!m) return;
    try {
      switch (m.type) {
        case 'sync-step-1':
          send({ type: 'sync-step-2', update: Y.encodeStateAsUpdate(doc, m.stateVector) });
          break;
        case 'sync-step-2':
          Y.applyUpdate(doc, m.update, origin);
          if (!synced) { synced = true; resolveSynced(); emit(); }
          break;
        case 'update':
          Y.applyUpdate(doc, m.update, origin);
          break;
        case 'awareness':
          applyAwarenessUpdate(awareness, m.update, origin);
          break;
        case 'query-awareness':
          send({ type: 'awareness', update: encodeAwarenessUpdate(awareness, [...awareness.getStates().keys()]) });
          break;
        case 'auth-denied':
          denied = true;
          emit();
          break;
      }
    } catch {
      // A malformed update changes nothing here; the next exchange brings the document back in step.
    }
  };

  const onLink = (state: CollabLinkState) => {
    if (destroyed) return;
    if (state === 'open') {
      begin();
    } else {
      synced = false;
      const gone = others();
      if (gone.length) removeAwarenessStates(awareness, gone, origin);
      // Forget their clocks too: the next exchange brings them back at whatever clock the relay holds.
      for (const id of gone) awareness.meta.delete(id);
    }
    emit();
  };

  doc.on('update', onDocUpdate);
  awareness.on('update', onAwarenessUpdate);
  const offMessage = transport.onMessage(onMessage);
  const offState = transport.onState(onLink);
  if (transport.state === 'open') begin();

  return {
    doc, awareness, user, field, whenSynced,
    status: () => statusNow(),
    onStatus: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
    resync() {
      if (!destroyed && transport.state === 'open') begin();
    },
    destroy() {
      if (destroyed) return;
      // Leaving: the others stop drawing this person (sent while the link is still held).
      if (awareness.getLocalState() !== null) removeAwarenessStates(awareness, [doc.clientID], 'leave');
      destroyed = true;
      doc.off('update', onDocUpdate);
      awareness.off('update', onAwarenessUpdate);
      offMessage();
      offState();
      listeners.clear();
      transport.close?.();
      if (ownAwareness) awareness.destroy();
      if (ownDoc) doc.destroy();
    },
  };
}
