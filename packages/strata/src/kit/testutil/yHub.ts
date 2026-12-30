/**
 * A reference relay for the provider's tests (not shipped: `testutil` is outside the build), written with the
 * Yjs project's own protocol modules (`y-protocols/sync`, `y-protocols/awareness`, `lib0`), the way a
 * `y-websocket` server handles a document: so a provider that syncs through it speaks the protocol, not just
 * agrees with itself. Every message is delivered on a later microtask, as a socket would; `settle()` waits until
 * all are through.
 */
import * as Y from 'yjs';
import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';
import * as syncProtocol from 'y-protocols/sync';
import { Awareness, applyAwarenessUpdate, encodeAwarenessUpdate, removeAwarenessStates } from 'y-protocols/awareness';
import type { CollabLinkState, CollabTransport } from '../markdown-editor/collabTypes';

const MESSAGE_SYNC = 0;
const MESSAGE_AWARENESS = 1;

/** One person's end of the pipe, with a switch to drop and restore the link. */
export interface TestLink extends CollabTransport {
  setOnline(on: boolean): void;
  /** Messages sent on this link, as bytes (for wire checks). */
  readonly sent: Uint8Array[];
}

export interface YHub {
  readonly doc: Y.Doc;
  readonly awareness: Awareness;
  /** A new link to the hub, open (or opening when `open` is false). */
  link(open?: boolean): TestLink;
  destroy(): void;
}

/** Waits until every message in flight has been delivered (each hop is a microtask, all drained before a timer). */
export const settle = () => new Promise<void>((r) => { setTimeout(r, 0); });

export function createYHub(): YHub {
  const doc = new Y.Doc();
  const awareness = new Awareness(doc);
  awareness.setLocalState(null);
  interface Conn { deliver(m: Uint8Array): void; clients: Set<number>; open: boolean }
  const conns = new Set<Conn>();
  const broadcast = (m: Uint8Array, except?: Conn) => { for (const c of conns) if (c !== except && c.open) c.deliver(m); };

  doc.on('update', (update: Uint8Array, origin: unknown) => {
    const e = encoding.createEncoder();
    encoding.writeVarUint(e, MESSAGE_SYNC);
    syncProtocol.writeUpdate(e, update);
    broadcast(encoding.toUint8Array(e), origin as Conn);
  });
  awareness.on('update', ({ added, updated, removed }: { added: number[]; updated: number[]; removed: number[] }, origin: unknown) => {
    const changed = [...added, ...updated, ...removed];
    const conn = origin as Conn | undefined;
    if (conn && conns.has(conn)) {
      for (const id of [...added, ...updated]) conn.clients.add(id);
      for (const id of removed) conn.clients.delete(id);
    }
    const e = encoding.createEncoder();
    encoding.writeVarUint(e, MESSAGE_AWARENESS);
    encoding.writeVarUint8Array(e, encodeAwarenessUpdate(awareness, changed));
    broadcast(encoding.toUint8Array(e));
  });

  return {
    doc,
    awareness,
    link(startOpen = true) {
      let state: CollabLinkState = startOpen ? 'open' : 'connecting';
      const onMsg = new Set<(m: Uint8Array) => void>();
      const onSt = new Set<(s: CollabLinkState) => void>();
      const sent: Uint8Array[] = [];
      const conn: Conn = {
        clients: new Set(),
        open: false,
        deliver: (m) => queueMicrotask(() => { if (conn.open && state === 'open') for (const f of [...onMsg]) f(m); }),
      };
      const hear = (m: Uint8Array) => {
        const d = decoding.createDecoder(m);
        const e = encoding.createEncoder();
        const type = decoding.readVarUint(d);
        if (type === MESSAGE_SYNC) {
          encoding.writeVarUint(e, MESSAGE_SYNC);
          syncProtocol.readSyncMessage(d, e, doc, conn);
          if (encoding.length(e) > 1) conn.deliver(encoding.toUint8Array(e));
        } else if (type === MESSAGE_AWARENESS) {
          applyAwarenessUpdate(awareness, decoding.readVarUint8Array(d), conn);
        }
      };
      const greet = () => {
        conn.open = true;
        conns.add(conn);
        const e = encoding.createEncoder();
        encoding.writeVarUint(e, MESSAGE_SYNC);
        syncProtocol.writeSyncStep1(e, doc);
        conn.deliver(encoding.toUint8Array(e));
        const states = [...awareness.getStates().keys()];
        if (states.length) {
          const a = encoding.createEncoder();
          encoding.writeVarUint(a, MESSAGE_AWARENESS);
          encoding.writeVarUint8Array(a, encodeAwarenessUpdate(awareness, states));
          conn.deliver(encoding.toUint8Array(a));
        }
      };
      const drop = () => {
        conn.open = false;
        conns.delete(conn);
        if (conn.clients.size) removeAwarenessStates(awareness, [...conn.clients], null);
        conn.clients.clear();
      };
      const setState = (s: CollabLinkState) => {
        if (s === state) return;
        state = s;
        for (const f of [...onSt]) f(s);
      };
      if (startOpen) greet();
      const link: TestLink = {
        sent,
        get state() { return state; },
        send(m) {
          if (state !== 'open') throw new Error('the link is not open');
          sent.push(m);
          queueMicrotask(() => { if (conn.open) hear(m); });
        },
        onMessage(l) { onMsg.add(l); return () => { onMsg.delete(l); }; },
        onState(l) { onSt.add(l); return () => { onSt.delete(l); }; },
        close() { drop(); setState('offline'); },
        setOnline(on) {
          if (on) {
            if (state === 'open') return;
            setState('connecting');
            greet();
            setState('open');
          } else {
            if (state === 'offline') return;
            drop();
            setState('offline');
          }
        },
      };
      return link;
    },
    destroy() {
      for (const c of [...conns]) c.open = false;
      conns.clear();
      awareness.destroy();
      doc.destroy();
    },
  };
}
