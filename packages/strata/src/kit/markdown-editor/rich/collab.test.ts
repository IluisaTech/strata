// @vitest-environment jsdom
/**
 * Editing with others, engine to engine through the in-memory relay: two people converge on the same paragraph,
 * offline edits merge on reconnect, each person's undo is their own, comment anchors and recognised words hold
 * through a change from the other side, seeding happens once, the Markdown mirror matches the text, pictures
 * travel as addresses, and presence reports who is where.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { destroyAll, mk } from '../../testutil/richEngine';
import { bindCollab, createLocalCollab, IDLE_AFTER, MIRROR_DELAY, narrow, seedIfEmpty, type LocalCollab, type LocalCollabPeer } from '../collab';
import { tintOf } from '../../Avatar';
import { recognizerContext, recognizers, runRecognizer } from '../recognizers';
import type { EngineRecognizer } from './recognize';
import { richSelect } from './engine';

const relays: LocalCollab[] = [];
afterEach(() => {
  destroyAll();
  while (relays.length) relays.pop()!.destroy();
  vi.useRealTimers();
});

const ctx = recognizerContext({ now: new Date('2026-11-04T15:00:00Z'), timeZone: 'Europe/London', locale: 'en-GB' });
const dates: EngineRecognizer[] = [{ id: 'date', scan: (t) => runRecognizer(recognizers.date, t, ctx), speak: (v) => v }];

function relay(o: Parameters<typeof createLocalCollab>[0] = {}) {
  const r = createLocalCollab(o);
  relays.push(r);
  return r;
}

/** One person's editor on the shared document (seeded from `md` once, as the shell does). */
async function open(p: LocalCollabPeer, md: string, extra: Parameters<typeof mk>[1] = {}, onPeers?: () => void) {
  await p.whenSynced;
  seedIfEmpty(p.doc, p.field, md);
  const binding = bindCollab({ doc: p.doc, field: p.field, awareness: p.awareness, user: p.user, tintOf, onPeers });
  const m = mk(md, { collab: binding, ...extra });
  return { ...m, p, binding };
}

/** Puts the caret just after the first `text`. */
function caretAfter(m: { view: ReturnType<typeof mk>['view'] }, text: string) {
  let at = -1;
  m.view.state.doc.descendants((n, pos) => {
    if (at >= 0) return false;
    if (n.isText && n.text!.includes(text)) at = pos + n.text!.indexOf(text) + text.length;
    return true;
  });
  if (at < 0) throw new Error(`no "${text}"`);
  const S = m.view.state.selection.constructor as unknown as { near(p: unknown): typeof m.view.state.selection };
  m.view.dispatch(m.view.state.tr.setSelection(S.near(m.view.state.doc.resolve(at))));
}

const text = (m: { view: ReturnType<typeof mk>['view'] }) => m.view.state.doc.textContent;

describe('two people', () => {
  it('converge on the same paragraph, and each value is the other’s', async () => {
    const r = relay();
    const md = '# Plan\n\nShip the beta.';
    const a = await open(r.join({ id: 'ana', name: 'Ana Ruiz' }), md);
    const b = await open(r.join({ id: 'sam', name: 'Sam Lee' }), md);
    expect(text(a)).toBe('PlanShip the beta.');
    expect(text(b)).toBe(text(a));
    caretAfter(a, 'Ship');
    caretAfter(b, 'beta');
    a.type(' now');
    b.type(' to everyone');
    expect(a.md()).toBe('# Plan\n\nShip now the beta to everyone.');
    expect(b.md()).toBe(a.md());
  });

  it('offline edits merge on reconnect', async () => {
    const r = relay();
    const md = 'One.\n\nTwo.';
    const a = await open(r.join({ id: 'ana', name: 'Ana' }), md);
    const b = await open(r.join({ id: 'sam', name: 'Sam' }), md);
    const statuses: string[] = [];
    b.p.onStatus((s) => statuses.push(s));
    b.p.setOnline(false);
    caretAfter(a, 'One');
    a.type(' (Ana)');
    caretAfter(b, 'Two');
    b.type(' (Sam)');
    expect(a.md()).toBe('One (Ana).\n\nTwo.');
    expect(b.md()).toBe('One.\n\nTwo (Sam).');
    b.p.setOnline(true);
    expect(statuses).toEqual(['offline', 'reconnecting', 'connected']);
    expect(a.md()).toBe('One (Ana).\n\nTwo (Sam).');
    expect(b.md()).toBe(a.md());
    // What the relay stored is the merged document, opaque to it.
    const d = new Y.Doc();
    Y.applyUpdate(d, r.snapshot());
    expect(d.getXmlFragment('markdown').toString()).toContain('(Sam)');
  });

  it('undo is each person’s own', async () => {
    const r = relay();
    const md = 'Alpha beta.';
    const a = await open(r.join({ id: 'ana', name: 'Ana' }), md);
    const b = await open(r.join({ id: 'sam', name: 'Sam' }), md);
    caretAfter(a, 'Alpha');
    a.type(' one');
    caretAfter(b, 'beta');
    b.type(' two');
    expect(a.e.can('undo')).toBe(true);
    expect(a.e.run('undo')).toBe(true);
    expect(a.md()).toBe('Alpha beta two.');
    expect(b.md()).toBe('Alpha beta two.');
    expect(a.e.can('redo')).toBe(true);
    expect(b.e.run('undo')).toBe(true);
    expect(a.md()).toBe('Alpha beta.');
    // A change from the other side is not in this person's undo.
    expect(b.e.can('undo')).toBe(false);
    a.e.run('redo');
    expect(b.md()).toBe('Alpha one beta.');
  });

  it('a comment anchor holds through an insert before it from the other side', async () => {
    const r = relay();
    const md = 'Intro.\n\nThe budget needs sign-off by Friday.';
    const a = await open(r.join({ id: 'ana', name: 'Ana' }), md);
    const b = await open(r.join({ id: 'sam', name: 'Sam' }), md);
    caretAfter(a, 'The ');
    const from = a.view.state.selection.from;
    richSelect(a.view, from, from + 'budget'.length);
    const sel = a.e.selectionAnchor()!;
    expect(sel).not.toBeNull();
    a.e.setComments([{ id: 't1', anchor: sel.anchor }]);
    const span = () => { const s = a.e.commentSpans()[0]; return a.view.state.doc.textBetween(s.from, s.to); };
    expect(span()).toBe('budget');
    caretAfter(b, 'Intro');
    b.type(' (a longer one, with a budget of its own)');
    caretAfter(b, 'The');
    b.type(' revised');
    expect(a.md()).toBe('Intro (a longer one, with a budget of its own).\n\nThe revised budget needs sign-off by Friday.');
    expect(span()).toBe('budget');
    const at = a.e.commentSpans()[0].from;
    expect(a.view.state.doc.textBetween(at - 8, at)).toBe('revised ');
  });

  it('recognised words keep their ids through the other side’s edits', async () => {
    const r = relay();
    const md = 'Ship Friday.\n\nReview next Tuesday.';
    const a = await open(r.join({ id: 'ana', name: 'Ana' }), md, { recognize: () => ({ recognizers: dates, on: true }) });
    const b = await open(r.join({ id: 'sam', name: 'Sam' }), md);
    const ids = () => a.e.entities().map((e) => [e.id, e.text]);
    const before = ids();
    expect(before.map((x) => x[1])).toEqual(['Friday', 'next Tuesday']);
    caretAfter(b, 'Ship');
    b.type(' it');
    caretAfter(b, 'Review');
    b.type(' the docs');
    expect(a.md()).toBe('Ship it Friday.\n\nReview the docs next Tuesday.');
    expect(ids()).toEqual(before);
  });

  it('seeds once when two people open an empty document at the same moment', async () => {
    const r = relay();
    const p = r.join({ id: 'ana', name: 'Ana' });
    const q = r.join({ id: 'sam', name: 'Sam' });
    await Promise.all([p.whenSynced, q.whenSynced]);
    // Both found it empty (offline from each other), both seed from the same stored text.
    p.setOnline(false);
    q.setOnline(false);
    expect(seedIfEmpty(p.doc, p.field, '# Notes\n\nFirst line.')).toBe(true);
    expect(seedIfEmpty(q.doc, q.field, '# Notes\n\nFirst line.')).toBe(true);
    p.setOnline(true);
    q.setOnline(true);
    const a = mk('', { collab: bindCollab({ doc: p.doc, field: p.field, user: p.user, tintOf }) });
    const b = mk('', { collab: bindCollab({ doc: q.doc, field: q.field, user: q.user, tintOf }) });
    expect(a.md()).toBe('# Notes\n\nFirst line.');
    expect(b.md()).toBe(a.md());
    // Once a document has text, no one seeds it again.
    expect(seedIfEmpty(p.doc, p.field, 'Something else')).toBe(false);
  });

  it('a document with text is never seeded over', async () => {
    const r = relay();
    const a = await open(r.join({ id: 'ana', name: 'Ana' }), 'Kept.');
    const q = r.join({ id: 'sam', name: 'Sam' });
    await q.whenSynced;
    expect(seedIfEmpty(q.doc, q.field, 'Stale copy.')).toBe(false);
    const b = mk('Stale copy.', { collab: bindCollab({ doc: q.doc, field: q.field, user: q.user, tintOf }) });
    expect(b.md()).toBe('Kept.');
    expect(a.md()).toBe('Kept.');
  });
});

describe('the Markdown mirror', () => {
  it('follows the text after a pause, local or remote, and matches it', async () => {
    vi.useFakeTimers();
    const r = relay();
    const md = 'Draft.';
    const a = await open(r.join({ id: 'ana', name: 'Ana' }), md);
    const b = await open(r.join({ id: 'sam', name: 'Sam' }), md);
    expect(a.onChange).not.toHaveBeenCalled();
    expect(b.onChange).not.toHaveBeenCalled();
    caretAfter(b, 'Draft');
    b.type(' two');
    expect(a.onChange).not.toHaveBeenCalled();
    vi.advanceTimersByTime(MIRROR_DELAY);
    expect(a.onChange).toHaveBeenCalledTimes(1);
    expect(a.onChange).toHaveBeenLastCalledWith('Draft two.');
    expect(b.onChange).toHaveBeenLastCalledWith('Draft two.');
    // setValue does not write over the shared text.
    a.e.setValue('Overwritten');
    expect(a.md()).toBe('Draft two.');
    // Leaving flushes what is pending.
    caretAfter(a, 'two');
    a.type('!');
    a.e.destroy();
    expect(a.onChange).toHaveBeenLastCalledWith('Draft two!.');
  });
});

describe('pictures', () => {
  it('travel as their address: no file and no preview in the shared document', async () => {
    let finish!: (v: { src: string }) => void;
    const onUploadImage = vi.fn(() => new Promise<{ src: string }>((res) => { finish = res; }));
    const createURL = vi.fn(() => 'blob:local-preview');
    const revoke = vi.fn();
    Object.assign(URL, { createObjectURL: createURL, revokeObjectURL: revoke });
    const r = relay();
    const md = 'Look:';
    const a = await open(r.join({ id: 'ana', name: 'Ana' }), md, { onUploadImage });
    const b = await open(r.join({ id: 'sam', name: 'Sam' }), md);
    a.caretAtEnd();
    a.e.insertPictures([new File(['x'], 'chart.png', { type: 'image/png' })]);
    const shared = () => a.p.doc.getXmlFragment('markdown').toString();
    expect(shared()).not.toContain('blob:');
    finish({ src: '/media/chart.png' });
    await vi.waitFor(() => expect(shared()).toContain('/media/chart.png'));
    expect(shared()).toContain('/media/chart.png');
    expect(shared()).not.toContain('blob:');
    // Written once described (as alone); the other side has it from then.
    let at = -1;
    a.view.state.doc.descendants((n, pos) => { if (n.type.name === 'image') at = pos; });
    a.e.describePicture(at, 'Q3 chart', null);
    expect(b.md()).toBe('Look:![Q3 chart](/media/chart.png)');
    expect(shared()).not.toContain('blob:');
  });
});

describe('presence', () => {
  it('reports the others with their tint and their place, fades the still, and drops the offline', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    const r = relay();
    const md = '# Plan\n\nIntro.\n\n## Rollout\n\nWeek one.';
    const onPeers = vi.fn();
    const a = await open(r.join({ id: 'ana', name: 'Ana' }), md, {}, onPeers);
    const b = await open(r.join({ id: 'sam', name: 'Sam Lee', color: 3 }), md);
    expect(onPeers).toHaveBeenCalled();
    // Sam's caret reaches Ana through the awareness: the cursor plugin sends it while Sam's editor has focus.
    b.e.focus();
    caretAfter(b, 'Week');
    const [peer] = a.binding.peers(a.view.state);
    expect(peer.user).toEqual({ id: 'sam', name: 'Sam Lee' });
    expect(peer.tint).toBe(3);
    expect(peer.idle).toBe(false);
    expect(a.view.state.doc.textBetween(0, peer.pos!, '\n')).toMatch(/Week$/);
    vi.advanceTimersByTime(IDLE_AFTER * 2);
    expect(a.binding.peers(a.view.state)[0].idle).toBe(true);
    // A move wakes them.
    caretAfter(b, 'Intro');
    expect(a.binding.peers(a.view.state)[0].idle).toBe(false);
    // Going offline: the others stop seeing them.
    b.p.setOnline(false);
    expect(a.binding.peers(a.view.state)).toEqual([]);
  });

  it('draws the other person’s caret, hidden from screen readers, in a kit tint', async () => {
    const r = relay();
    const md = 'Shared text.';
    const a = await open(r.join({ id: 'ana', name: 'Ana' }), md);
    const b = await open(r.join({ id: 'sam', name: 'Sam' }), md);
    b.e.focus();
    caretAfter(b, 'Shared');
    await vi.waitFor(() => expect(a.view.dom.querySelector('.strata-md-caret')).not.toBeNull());
    const caret = a.view.dom.querySelector<HTMLElement>('.strata-md-caret')!;
    expect(caret.getAttribute('aria-hidden')).toBe('true');
    expect(caret.dataset.tint).toBe(String(tintOf('sam')));
    expect(caret.textContent).toContain('Sam');
    // The caret is not the text's: the value and the text are unchanged.
    expect(a.md()).toBe(md);
    expect(a.onChange).not.toHaveBeenCalled();
  });
});

describe('the in-memory relay’s scripted person', () => {
  it('types after the words, a character at a time, with their caret', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const r = relay();
    const md = 'Ship the beta.';
    const a = await open(r.join({ id: 'ana', name: 'Ana' }), md);
    const lin = r.join({ id: 'lin', name: 'Lin Park' });
    await lin.whenSynced;
    expect(lin.typeAfter('nowhere', 'x')).toBeTypeOf('function');
    lin.typeAfter('beta', ' today', 50);
    vi.advanceTimersByTime(150);
    expect(a.md()).toBe('Ship the beta to.');
    vi.advanceTimersByTime(1000);
    expect(a.md()).toBe('Ship the beta today.');
    const [peer] = a.binding.peers(a.view.state);
    expect(peer.user.name).toBe('Lin Park');
    expect(a.view.state.doc.textBetween(0, peer.pos!)).toBe('Ship the beta today');
  });
});

describe('narrow', () => {
  it('turns the binding’s whole-text replace into the smallest one, and keeps the caret', async () => {
    const r = relay();
    const md = 'First paragraph here.\n\nSecond one.\n\nThird.';
    const a = await open(r.join({ id: 'ana', name: 'Ana' }), md);
    const b = await open(r.join({ id: 'sam', name: 'Sam' }), md);
    caretAfter(a, 'Third');
    const before = a.view.state.selection.from;
    const seen: number[] = [];
    const orig = a.binding.narrow;
    a.binding.narrow = (tr, st) => { const t = orig(tr, st); if (t !== tr) seen.push(t.steps.length); return t; };
    caretAfter(b, 'First');
    b.type('!');
    // The engine took the narrowed change (one small step), and Ana's caret moved by the one character.
    expect(seen).toEqual([1]);
    expect(a.view.state.selection.from).toBe(before + 1);
    expect(a.md()).toBe('First! paragraph here.\n\nSecond one.\n\nThird.');
  });

  it('leaves a local change alone and falls back to the change as made when it cannot narrow', () => {
    const tr = { getMeta: () => undefined, docChanged: true } as unknown as Parameters<typeof narrow>[0];
    expect(narrow(tr, {} as never)).toBe(tr);
  });
});
