/**
 * The collab contract, held by both the in-memory relay (`createLocalCollab`) and the provider over a transport
 * talking to a reference relay built from the Yjs project's own protocol modules: people converge, edits made
 * offline merge on return, the status runs offline, reconnecting, connected, `whenSynced` settles after the first
 * exchange, presence comes and goes, and two people seeding the same empty document keep one copy. Then the
 * provider's own: the wire format matches `y-protocols`, malformed frames are ignored, and leaving clears presence
 * and closes the transport.
 */
import { afterEach, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import * as encoding from 'lib0/encoding';
import * as syncProtocol from 'y-protocols/sync';
import { createLocalCollab, type LocalCollab } from '../markdown-editor/collab';
import type { CollabSession, CollabTransport, CollabUser } from '../markdown-editor/collabTypes';
import { createYHub, settle, type TestLink, type YHub } from '../testutil/yHub';
import { applyMarkdown, createCollabProvider, decodeCollabMessage, encodeCollabMessage, seedIfEmpty, yDocToMarkdown } from './index';

interface Person extends CollabSession { setOnline(on: boolean): void; leave(): void }
interface Harness { join(user: CollabUser): Person; destroy(): void }

function local(): Harness {
  const r: LocalCollab = createLocalCollab();
  return { join: (u) => r.join(u), destroy: () => r.destroy() };
}

function overProvider(): Harness & { hub: YHub; links: TestLink[] } {
  const hub = createYHub();
  const links: TestLink[] = [];
  return {
    hub,
    links,
    join(user) {
      const link = hub.link();
      links.push(link);
      const p = createCollabProvider({ transport: link, user });
      return Object.assign(p, { setOnline: (on: boolean) => link.setOnline(on), leave: () => p.destroy() }) as unknown as Person;
    },
    destroy: () => hub.destroy(),
  };
}

const live: Harness[] = [];
afterEach(() => { while (live.length) live.pop()!.destroy(); });

const md = (p: Person) => yDocToMarkdown(p.doc, p.field);

describe.each([
  ['the in-memory relay', local],
  ['the provider over a y-protocols relay', overProvider],
] as const)('the collab contract: %s', (_name, make) => {
  const harness = () => { const h = make(); live.push(h); return h; };

  it('settles whenSynced after the first exchange, and two people converge', async () => {
    const h = harness();
    const a = h.join({ id: 'ana', name: 'Ana' });
    await a.whenSynced;
    expect(a.status()).toBe('connected');
    seedIfEmpty(a.doc, a.field, '# Plan\n\nShip it.');
    const b = h.join({ id: 'sam', name: 'Sam' });
    await b.whenSynced;
    await settle();
    expect(md(b)).toBe('# Plan\n\nShip it.');
    applyMarkdown(b.doc, b.field, '# Plan\n\nShip it now.');
    await settle();
    expect(md(a)).toBe('# Plan\n\nShip it now.');
  });

  it('edits made offline merge on return, and the status says where things are', async () => {
    const h = harness();
    const a = h.join({ id: 'ana', name: 'Ana' });
    await a.whenSynced;
    seedIfEmpty(a.doc, a.field, 'One.\n\nTwo.');
    const b = h.join({ id: 'sam', name: 'Sam' });
    await b.whenSynced;
    await settle();
    const statuses: string[] = [];
    b.onStatus((s) => statuses.push(s));
    b.setOnline(false);
    expect(b.status()).toBe('offline');
    applyMarkdown(a.doc, a.field, 'One (Ana).\n\nTwo.');
    applyMarkdown(b.doc, b.field, 'One.\n\nTwo (Sam).');
    await settle();
    expect(md(a)).toBe('One (Ana).\n\nTwo.');
    b.setOnline(true);
    await settle();
    expect(statuses).toEqual(['offline', 'reconnecting', 'connected']);
    expect(md(a)).toBe('One (Ana).\n\nTwo (Sam).');
    expect(md(b)).toBe(md(a));
  });

  it('presence: each sees the other, and not while offline or after leaving', async () => {
    const h = harness();
    const a = h.join({ id: 'ana', name: 'Ana' });
    const b = h.join({ id: 'sam', name: 'Sam' });
    await Promise.all([a.whenSynced, b.whenSynced]);
    a.awareness.setLocalStateField('user', { id: 'ana', name: 'Ana' });
    b.awareness.setLocalStateField('user', { id: 'sam', name: 'Sam' });
    await settle();
    expect(a.awareness.getStates().get(b.doc.clientID)?.user?.name).toBe('Sam');
    expect(b.awareness.getStates().get(a.doc.clientID)?.user?.name).toBe('Ana');
    b.setOnline(false);
    await settle();
    expect(a.awareness.getStates().has(b.doc.clientID)).toBe(false);
    expect(b.awareness.getStates().has(a.doc.clientID)).toBe(false);
    b.setOnline(true);
    await settle();
    expect(a.awareness.getStates().get(b.doc.clientID)?.user?.name).toBe('Sam');
    expect(b.awareness.getStates().get(a.doc.clientID)?.user?.name).toBe('Ana');
    const bId = b.doc.clientID;
    b.leave();
    await settle();
    expect(a.awareness.getStates().has(bId)).toBe(false);
  });

  it('two people seeding the same empty document keep one copy', async () => {
    const h = harness();
    const a = h.join({ id: 'ana', name: 'Ana' });
    const b = h.join({ id: 'sam', name: 'Sam' });
    await Promise.all([a.whenSynced, b.whenSynced]);
    expect(seedIfEmpty(a.doc, a.field, '# Notes\n\nHello.')).toBe(true);
    // The in-memory relay can deliver the first seed before the second person looks; either way, one copy.
    seedIfEmpty(b.doc, b.field, '# Notes\n\nHello.');
    await settle();
    expect(md(a)).toBe('# Notes\n\nHello.');
    expect(md(b)).toBe('# Notes\n\nHello.');
  });
});

describe('the provider', () => {
  it('speaks the y-protocols wire format, both ways', () => {
    const doc = new Y.Doc();
    doc.getText('t').insert(0, 'hi');
    const e = encoding.createEncoder();
    encoding.writeVarUint(e, 0);
    syncProtocol.writeSyncStep1(e, doc);
    const theirs = encoding.toUint8Array(e);
    expect(encodeCollabMessage({ type: 'sync-step-1', stateVector: Y.encodeStateVector(doc) })).toEqual(theirs);
    const m = decodeCollabMessage(theirs);
    expect(m).toMatchObject({ type: 'sync-step-1' });
    const big = new Uint8Array(300).fill(7);
    for (const msg of [
      { type: 'sync-step-2', update: big }, { type: 'update', update: big }, { type: 'awareness', update: big },
      { type: 'query-awareness' }, { type: 'auth-denied', reason: 'no access' },
    ] as const) expect(decodeCollabMessage(encodeCollabMessage(msg))).toEqual(msg);
    expect(decodeCollabMessage(new Uint8Array([0, 9, 1, 1]))).toBeNull();
    expect(decodeCollabMessage(new Uint8Array([0, 1, 5, 1]))).toBeNull();
    expect(decodeCollabMessage(new Uint8Array([]))).toBeNull();
  });

  it('ignores malformed frames, and keeps working', async () => {
    const hub = createYHub();
    const link = hub.link();
    const listeners = new Set<(m: Uint8Array) => void>();
    // The hub's link, with a way in for frames of our own.
    const t: CollabTransport = {
      get state() { return link.state; },
      send: (m) => link.send(m),
      onMessage: (l) => { listeners.add(l); const off = link.onMessage(l); return () => { listeners.delete(l); off(); }; },
      onState: (l) => link.onState(l),
    };
    const p = createCollabProvider({ transport: t, user: { id: 'ana', name: 'Ana' } });
    await p.whenSynced;
    for (const l of listeners) {
      l(new Uint8Array([0, 1, 3, 255, 255, 255]));
      l(new Uint8Array([0, 2, 2, 1, 1]));
      l(new Uint8Array([1, 4, 9, 9, 9, 9]));
      l(new Uint8Array([200]));
    }
    seedIfEmpty(hub.doc, 'markdown', 'From the relay.');
    await settle();
    expect(yDocToMarkdown(p.doc)).toBe('From the relay.');
    expect(p.status()).toBe('connected');
    p.destroy();
    hub.destroy();
  });

  it('starts on a link that opens later, and leaving closes the transport and clears presence', async () => {
    const hub = createYHub();
    const link = hub.link(false);
    const p = createCollabProvider({ transport: link, user: { id: 'ana', name: 'Ana' } });
    expect(p.status()).toBe('reconnecting');
    let synced = false;
    void p.whenSynced.then(() => { synced = true; });
    await settle();
    expect(synced).toBe(false);
    link.setOnline(true);
    await settle();
    expect(synced).toBe(true);
    expect(p.status()).toBe('connected');
    expect(hub.awareness.getStates().has(p.doc.clientID)).toBe(true);
    const id = p.doc.clientID;
    p.destroy();
    await settle();
    expect(hub.awareness.getStates().has(id)).toBe(false);
    expect(link.state).toBe('offline');
    hub.destroy();
  });

  it('an auth refusal from the relay reads as offline', () => {
    const listeners: ((m: Uint8Array) => void)[] = [];
    const t: CollabTransport = {
      state: 'open',
      send() {},
      onMessage(l) { listeners.push(l); return () => {}; },
      onState() { return () => {}; },
    };
    const q = createCollabProvider({ transport: t, user: { id: 'sam', name: 'Sam' } });
    const statuses: string[] = [];
    q.onStatus((s) => statuses.push(s));
    expect(q.status()).toBe('reconnecting');
    listeners.forEach((l) => l(encodeCollabMessage({ type: 'auth-denied', reason: 'no access' })));
    expect(q.status()).toBe('offline');
    expect(statuses).toEqual(['offline']);
    q.destroy();
  });
});
