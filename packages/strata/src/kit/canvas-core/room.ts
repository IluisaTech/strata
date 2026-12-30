/**
 * An in-memory room: several Y.Docs kept in sync with a little latency each way, for demos and tests (an app
 * connects the docs-engine through its realtime gateway instead). Mirrors markdown's `createLocalCollab`.
 */
import * as Y from 'yjs';

export interface LocalCanvasPeer {
  doc: Y.Doc;
  /** Go offline (edits queue) or back online (queued edits flow both ways). */
  setOnline(on: boolean): void;
  online(): boolean;
}
export interface LocalCanvasRoom { join(): LocalCanvasPeer; destroy(): void }

export function createLocalCanvasRoom(o: { latency?: number } = {}): LocalCanvasRoom {
  const latency = o.latency ?? 0;
  const peers: { doc: Y.Doc; on: boolean; off: () => void }[] = [];
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const REMOTE = Symbol('room');
  const deliver = (fn: () => void) => {
    if (!latency) { fn(); return; }
    const t = setTimeout(() => { timers.delete(t); fn(); }, latency);
    timers.add(t);
  };
  const syncPair = (a: Y.Doc, b: Y.Doc) => {
    Y.applyUpdate(b, Y.encodeStateAsUpdate(a, Y.encodeStateVector(b)), REMOTE);
    Y.applyUpdate(a, Y.encodeStateAsUpdate(b, Y.encodeStateVector(a)), REMOTE);
  };
  return {
    join() {
      const doc = new Y.Doc();
      const me = { doc, on: true, off: () => {} };
      for (const p of peers) if (p.on) syncPair(p.doc, doc);
      const onUpdate = (u: Uint8Array, origin: unknown) => {
        if (origin === REMOTE || !me.on) return;
        for (const p of peers) if (p !== me && p.on) deliver(() => { if (p.on && me.on) Y.applyUpdate(p.doc, u, REMOTE); });
      };
      doc.on('update', onUpdate);
      me.off = () => doc.off('update', onUpdate);
      peers.push(me);
      return {
        doc,
        online: () => me.on,
        setOnline(on: boolean) {
          if (on === me.on) return;
          me.on = on;
          if (on) for (const p of peers) if (p !== me && p.on) syncPair(p.doc, doc);
        },
      };
    },
    destroy() {
      for (const t of timers) clearTimeout(t);
      timers.clear();
      for (const p of peers) { p.off(); p.doc.destroy(); }
      peers.length = 0;
    },
  };
}
