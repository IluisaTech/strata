// @vitest-environment jsdom
/**
 * The shell with a `collab`: the shared document seeded from `value` once, the value as its mirror, "Edit as
 * Markdown" off, the connection chip with the toolbar when not connected, and who is where in the outline and
 * through `onPresence`.
 */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RichHarness } from '../testutil/richShell';
import { richSelect, richViewOf } from './rich/engine';
import * as Y from 'yjs';
import { createLocalCollab, type LocalCollab, type LocalCollabPeer } from './collab';
import type { CollabPeer, CollabStatus } from './collabTypes';

const relays: LocalCollab[] = [];
afterEach(() => { while (relays.length) relays.pop()!.destroy(); });

const DOC = '# Plan\n\nIntro.\n\n## Rollout\n\nWeek one.\n\n## Risks\n\nNone yet.';

/** One person: a harness whose `collab` follows the peer's status. */
function Person({ peer, initial, onPresence, testId, outlinePresence }: { peer: LocalCollabPeer; initial: string; onPresence?: (p: CollabPeer[]) => void; testId: string; outlinePresence?: boolean }) {
  const [status, setStatus] = useState<CollabStatus>(peer.status());
  useState(() => peer.onStatus(setStatus));
  return (
    <section data-testid={testId}>
      <RichHarness
        initial={initial}
        variant="document"
        outline
        collab={{ doc: peer.doc, field: peer.field, awareness: peer.awareness, user: peer.user, whenSynced: peer.whenSynced, status, onPresence, outlinePresence }}
      />
    </section>
  );
}

async function viewIn(id: string) {
  const el = await waitFor(() => {
    const c = screen.getByTestId(id).querySelector<HTMLElement>('.strata-md-editor__engine:not([hidden]) .ProseMirror');
    if (!c) throw new Error('engine not mounted');
    return c;
  });
  return richViewOf(el)!;
}

function at(view: NonNullable<ReturnType<typeof richViewOf>>, text: string) {
  let pos = -1;
  view.state.doc.descendants((n, p) => {
    if (pos >= 0) return false;
    if (n.isText && n.text!.includes(text)) pos = p + n.text!.indexOf(text) + text.length;
    return true;
  });
  return pos;
}

describe('an editor with others', () => {
  it('seeds the shared document once from the value, and mirrors it back', async () => {
    const r = createLocalCollab();
    relays.push(r);
    const ana = r.join({ id: 'ana', name: 'Ana Ruiz' });
    const sam = r.join({ id: 'sam', name: 'Sam Lee' });
    render(<><Person peer={ana} initial={DOC} testId="a" /><Person peer={sam} initial={DOC} testId="b" /></>);
    const a = await viewIn('a');
    const b = await viewIn('b');
    expect(a.state.doc.textContent).toBe(b.state.doc.textContent);
    // Six blocks, once (both editors were given the value; the concurrent case is in rich/collab.test.ts).
    expect(ana.doc.getXmlFragment('markdown').length).toBe(6);
    expect(a.state.doc.textContent.match(/Rollout/g)).toHaveLength(1);
    act(() => { richSelect(b, at(b, 'Week one'), at(b, 'Week one')); b.dispatch(b.state.tr.insertText(' and two')); });
    expect(a.state.doc.textContent).toContain('Week one and two');
    await waitFor(() => expect(within(screen.getByTestId('a')).getByTestId('value').textContent).toBe(DOC.replace('Week one', 'Week one and two')));
    // "Edit as Markdown" would write past the shared document.
    expect(within(screen.getByTestId('a')).queryByRole('button', { name: /edit as markdown/i })).toBeNull();
  });

  it('outlinePresence: false keeps the outline to the headings; onPresence still reports who is where', async () => {
    const r = createLocalCollab();
    relays.push(r);
    const ana = r.join({ id: 'ana', name: 'Ana Ruiz' });
    const sam = r.join({ id: 'sam', name: 'Sam Lee' });
    const onPresence = vi.fn();
    render(<><Person peer={ana} initial={DOC} testId="a" onPresence={onPresence} outlinePresence={false} /><Person peer={sam} initial={DOC} testId="b" /></>);
    await viewIn('a');
    const b = await viewIn('b');
    act(() => { b.focus(); richSelect(b, at(b, 'Week'), at(b, 'Week')); });
    await waitFor(() => expect(onPresence).toHaveBeenLastCalledWith([expect.objectContaining({ section: 'Rollout' })]));
    const outline = within(screen.getByTestId('a')).getByRole('navigation');
    expect(outline.textContent).not.toContain('is editing');
    expect(outline.querySelector('.strata-md-outline__who')).toBeNull();
  });

  it('shows who is editing which section, in the outline and through onPresence', async () => {
    const r = createLocalCollab();
    relays.push(r);
    const ana = r.join({ id: 'ana', name: 'Ana Ruiz' });
    const sam = r.join({ id: 'sam', name: 'Sam Lee' });
    const onPresence = vi.fn();
    render(<><Person peer={ana} initial={DOC} testId="a" onPresence={onPresence} /><Person peer={sam} initial={DOC} testId="b" /></>);
    await viewIn('a');
    const b = await viewIn('b');
    act(() => { b.focus(); richSelect(b, at(b, 'Week'), at(b, 'Week')); });
    await waitFor(() => expect(onPresence).toHaveBeenLastCalledWith([expect.objectContaining({ user: { id: 'sam', name: 'Sam Lee' }, section: 'Rollout', idle: false })]));
    const outline = within(screen.getByTestId('a')).getByRole('navigation');
    expect(outline.textContent).toContain('Sam is editing');
    const who = outline.querySelector('.strata-md-outline__who')!;
    expect(who.closest('li')!.textContent).toContain('Rollout');
    // Sam goes offline: gone from Ana's outline, and Sam's own toolbar says so.
    act(() => sam.setOnline(false));
    await waitFor(() => expect(onPresence).toHaveBeenLastCalledWith([]));
    expect(outline.querySelector('.strata-md-outline__who')).toBeNull();
    const chip = within(screen.getByTestId('b')).getByText('Offline · edits are kept here').closest('[role="status"]');
    expect(chip).not.toBeNull();
    expect(screen.getByTestId('b').querySelector('.strata-md-editor')!.hasAttribute('data-bar-pinned')).toBe(true);
    act(() => sam.setOnline(true));
    await waitFor(() => expect(within(screen.getByTestId('b')).queryByText('Offline · edits are kept here')).toBeNull());
  });
  it('says who is editing in the outline drawer too, when the pane is narrow', async () => {
    const r = createLocalCollab();
    relays.push(r);
    const ana = r.join({ id: 'ana', name: 'Ana Ruiz' });
    const sam = r.join({ id: 'sam', name: 'Sam Lee' });
    render(<><Person peer={ana} initial={DOC} testId="a" /><Person peer={sam} initial={DOC} testId="b" /></>);
    await viewIn('a');
    const b = await viewIn('b');
    // jsdom has no layout: Ana's pane reads as narrow, so her outline folds into a drawer.
    const root = screen.getByTestId('a').querySelector<HTMLElement>('.strata-md-editor')!;
    root.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, bottom: 400, right: 600, width: 600, height: 400, toJSON: () => ({}) }) as DOMRect;
    act(() => { window.dispatchEvent(new Event('resize')); });
    expect(b.state.doc.textContent).toContain('None yet.');
    fireEvent.click(await within(screen.getByTestId('a')).findByRole('button', { name: 'Outline' }));
    const sheet = await screen.findByRole('dialog', { name: 'Outline' });
    // The drawer holds the focus (an editor without it sends no caret), so a third person with no editor of
    // their own places a caret through the awareness, as the cursor plugin does.
    const lin = r.join({ id: 'lin', name: 'Lin Park' });
    await lin.whenSynced;
    const para = lin.doc.getXmlFragment('markdown').get(5) as Y.XmlElement;
    const pos = Y.relativePositionToJSON(Y.createRelativePositionFromTypeIndex(para.get(0) as Y.XmlText, 2));
    act(() => { lin.awareness.setLocalStateField('user', { id: 'lin', name: 'Lin Park', tint: 2 }); lin.awareness.setLocalStateField('cursor', { anchor: pos, head: pos }); });
    await waitFor(() => expect(sheet.textContent).toContain('Lin is editing'));
    const who = Array.from(sheet.querySelectorAll('li')).filter((li) => li.textContent!.includes('is editing'));
    expect(who.map((li) => li.textContent)).toEqual([expect.stringContaining('Risks')]);
  });
});
