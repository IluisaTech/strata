// @vitest-environment jsdom
/**
 * Held places (`track.ts`): a dictation's anchor survives the person typing on and the others editing, the text
 * lands where it started (replacing a selection), the inserted span can be swapped and removed, a deleted block
 * maps to the nearest point (text is never dropped), and a placeholder is never document text, not even for the
 * others.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { destroyAll, mk } from '../../testutil/richEngine';
import { bindCollab, createLocalCollab, seedIfEmpty, type LocalCollab, type LocalCollabPeer } from '../collab';
import { tintOf } from '../../Avatar';
import { richSelect } from './engine';

const relays: LocalCollab[] = [];
afterEach(() => { destroyAll(); while (relays.length) relays.pop()!.destroy(); });

function posAfter(m: { view: ReturnType<typeof mk>['view'] }, text: string) {
  let at = -1;
  m.view.state.doc.descendants((n, pos) => {
    if (at >= 0) return false;
    if (n.isText && n.text!.includes(text)) at = pos + n.text!.indexOf(text) + text.length;
    return true;
  });
  if (at < 0) throw new Error(`no "${text}"`);
  return at;
}
const caretAfter = (m: ReturnType<typeof mk>, text: string) => richSelect(m.view, posAfter(m, text));

async function open(p: LocalCollabPeer, md: string) {
  await p.whenSynced;
  seedIfEmpty(p.doc, p.field, md);
  const binding = bindCollab({ doc: p.doc, field: p.field, awareness: p.awareness, user: p.user, tintOf });
  return mk(md, { collab: binding });
}

describe('a held place', () => {
  it('keeps where dictation started while the person types on, and their caret stays theirs', () => {
    const m = mk('Ship the beta.');
    caretAfter(m, 'Ship');
    const id = m.e.track();
    m.type(' soon');
    expect(m.md()).toBe('Ship soon the beta.');
    const span = m.e.insertTracked(id, ' now')!;
    expect(m.md()).toBe('Ship now soon the beta.');
    expect(m.e.trackedText(span)).toBe(' now');
    // The caret was at the end of " soon", not at the place: it stays there.
    expect(m.view.state.selection.from).toBe(posAfter(m, 'soon'));
    expect(m.e.tracked(id)).toBeNull();
  });

  it('tints the inserted words while they are held, and only them', () => {
    const m = mk('Hello');
    caretAfter(m, 'Hello');
    const span = m.e.insertTracked(m.e.track(), ' world')!;
    expect(m.view.dom.querySelector('.strata-md-rich-inserted')?.textContent).toBe('world');
    expect(m.view.dom.querySelector('.strata-md-rich-held')).toBeNull();
    m.e.untrack(span);
    expect(m.view.dom.querySelector('.strata-md-rich-inserted')).toBeNull();
    expect(m.md()).toBe('Hello world');
  });

  it('puts the caret after the words when the person had not moved on', () => {
    const m = mk('Hello');
    caretAfter(m, 'Hello');
    const id = m.e.track();
    m.e.insertTracked(id, ' world');
    expect(m.md()).toBe('Hello world');
    expect(m.view.state.selection.from).toBe(posAfter(m, 'world'));
  });

  it('replaces a selection held at the start, as typing would', () => {
    const m = mk('Meet on Tuesday at noon.');
    const from = posAfter(m, 'Meet on ');
    richSelect(m.view, from, from + 'Tuesday'.length);
    const id = m.e.track();
    m.e.insertTracked(id, 'Wednesday');
    expect(m.md()).toBe('Meet on Wednesday at noon.');
  });

  it('swaps the inserted span (As said ⇄ Clean up) and removes it (Undo)', () => {
    const m = mk('Notes:');
    m.caretAtEnd();
    const id = m.e.track();
    const clean = m.e.insertTracked(id, ' We ship Wednesday.')!;
    expect(m.md()).toBe('Notes: We ship Wednesday.');
    const raw = m.e.insertTracked(clean, ' um we ship tuesday no wednesday')!;
    expect(m.md()).toBe('Notes: um we ship tuesday no wednesday');
    expect(m.e.trackedText(raw)).toBe(' um we ship tuesday no wednesday');
    m.e.insertTracked(raw, '');
    expect(m.md()).toBe('Notes:');
  });

  it('typing at a span’s edges stays outside it', () => {
    const m = mk('A B');
    caretAfter(m, 'A');
    const id = m.e.track();
    const span = m.e.insertTracked(id, ' mid')!;
    // The caret follows the span's end; typing there is not part of it.
    m.type('!');
    expect(m.e.trackedText(span)).toBe(' mid');
  });

  it('inserts Markdown blocks (a list) and holds the whole insertion', () => {
    const m = mk('Plan\n\nEnd.');
    caretAfter(m, 'Plan');
    m.key('Enter');
    const id = m.e.track();
    const span = m.e.insertTracked(id, '- one\n- two')!;
    expect(m.md()).toContain('- one\n- two');
    expect(m.e.trackedText(span)).toContain('one');
    m.e.insertTracked(span, '');
    expect(m.md()).not.toContain('one');
  });

  it('a placeholder is a widget, never in the value', () => {
    const m = mk('Write here');
    m.caretAtEnd();
    const id = m.e.track();
    m.e.labelTracked(id, 'Listening…');
    expect(m.view.dom.querySelector('.strata-md-rich-placeholder')?.textContent).toBe('Listening…');
    expect(m.md()).toBe('Write here');
    m.e.labelTracked(id, 'Transcribing…');
    expect(m.view.dom.querySelector('.strata-md-rich-placeholder')?.textContent).toBe('Transcribing…');
    m.e.untrack(id);
    expect(m.view.dom.querySelector('.strata-md-rich-placeholder')).toBeNull();
    expect(m.e.insertTracked(id, 'x')).toBeNull();
  });

  it('draws live dictated words: settled in ink, provisional quiet, a hint only alone; never in the value', () => {
    const m = mk('Write here');
    m.caretAtEnd();
    const id = m.e.track();
    m.e.labelTracked(id, { hint: 'Listening…' });
    const el = () => m.view.dom.querySelector('.strata-md-rich-live')!;
    expect(el().textContent).toBe('Listening…');
    m.e.labelTracked(id, { text: 'Move the review', provisional: 'to Wednesday' });
    expect(el().querySelector('.strata-md-rich-live__text')?.textContent).toBe('Move the review');
    expect(el().querySelector('.strata-md-rich-live__provisional')?.textContent).toBe(' to Wednesday');
    expect(el().querySelector('.strata-md-rich-live__hint')).toBeNull();
    m.e.labelTracked(id, { text: 'Move the review to Wednesday.', hint: 'Finishing…' });
    expect(el().textContent).toBe('Move the review to Wednesday. Finishing…');
    expect(el().getAttribute('aria-hidden')).toBe('true');
    expect(m.md()).toBe('Write here');
    m.e.untrack(id);
    expect(m.view.dom.querySelector('.strata-md-rich-live')).toBeNull();
  });

  it('gives the text before the place, for the cleanup’s context', () => {
    const m = mk('First line.\n\nSecond');
    m.caretAtEnd();
    const id = m.e.track();
    expect(m.e.trackedText(id, 400)).toBe('First line.\nSecond');
    expect(m.e.trackedText(id, 6)).toBe('Second');
  });

  it('is kept out of the undo history; the insertion is one undo step', () => {
    const m = mk('One');
    m.caretAtEnd();
    const id = m.e.track();
    m.e.labelTracked(id, 'Listening…');
    m.e.insertTracked(id, ' two three');
    expect(m.md()).toBe('One two three');
    m.e.run('undo');
    expect(m.md()).toBe('One');
  });

  it('refuses to insert into a read-only text', () => {
    const m = mk('Fixed', { editable: false, readOnly: true });
    m.caretAtEnd();
    const id = m.e.track();
    expect(m.e.insertTracked(id, ' more')).toBeNull();
    expect(m.md()).toBe('Fixed');
  });
});

describe('a held place with others editing', () => {
  it('survives a collaborator inserting above it, and lands where dictation started', async () => {
    const r = createLocalCollab();
    relays.push(r);
    const md = 'Intro.\n\nPlan: ship.';
    const a = await open(r.join({ id: 'ana', name: 'Ana' }), md);
    const b = await open(r.join({ id: 'sam', name: 'Sam' }), md);
    caretAfter(a, 'Plan:');
    const id = a.e.track();
    a.e.labelTracked(id, 'Listening…');
    // Sam types in the paragraph above and in the same paragraph, before the place.
    caretAfter(b, 'Intro');
    b.type(' and context');
    caretAfter(b, 'Plan');
    b.type(' B');
    // The placeholder is Ana's alone: Sam's text has no trace of it.
    expect(b.md()).not.toContain('Listening');
    expect(b.view.dom.querySelector('.strata-md-rich-placeholder')).toBeNull();
    a.e.insertTracked(id, ' we go Wednesday');
    expect(a.md()).toBe('Intro and context.\n\nPlan B: we go Wednesday ship.');
    expect(b.md()).toBe(a.md());
  });

  it('maps to the nearest point when a collaborator deletes the paragraph, and never drops the text', async () => {
    const r = createLocalCollab();
    relays.push(r);
    const md = 'Keep.\n\nGone soon.\n\nAfter.';
    const a = await open(r.join({ id: 'ana', name: 'Ana' }), md);
    const b = await open(r.join({ id: 'sam', name: 'Sam' }), md);
    caretAfter(a, 'Gone');
    const id = a.e.track();
    const from = posAfter(b, 'Keep.');
    const to = posAfter(b, 'Gone soon.') + 1;
    b.view.dispatch(b.view.state.tr.delete(from + 1, to + 1));
    expect(b.md()).not.toContain('Gone');
    const span = a.e.insertTracked(id, 'Dictated.');
    expect(span).not.toBeNull();
    expect(a.md()).toContain('Dictated.');
    expect(b.md()).toContain('Dictated.');
  });
});
