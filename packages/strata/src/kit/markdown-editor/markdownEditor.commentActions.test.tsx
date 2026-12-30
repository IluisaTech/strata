// @vitest-environment jsdom
/**
 * Every comment action in a document, as a person does it: real pointer and key events (user-event) on the rail's
 * cards, a host that keeps its threads in state as an app does. Reply, edit (the caret after the words already
 * there), delete, resolve, reopen, and a new comment on selected words. How the composer is laid out inside a
 * document (its own columns, not the document's) is measured in Chromium: `markdownEditor.layout.test.ts`.
 */
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { CommentThread, MarkdownComments } from './MarkdownEditor';
import { READY, RichHarness } from '../testutil/richShell';
import { richSelect, richViewOf } from './rich/engine';
import { makeAnchor } from './rich/anchor';

const ME = { id: 'u1', name: 'Ana Ruiz' };
const DOC = '# Launch\n\nThe quick brown fox.\n\n## Plan\n\nShip on Friday after the soak.';
const READ = 'Launch\nThe quick brown fox.\nPlan\nShip on Friday after the soak.';
const at = (exact: string) => makeAnchor(READ, READ.indexOf(exact), READ.indexOf(exact) + exact.length);
const SEED: CommentThread[] = [
  { id: 't1', anchor: at('the soak'), resolved: false, comments: [
    { id: 'c1', author: { id: 'u2', name: 'Ben Okafor' }, createdAt: 0, body: 'Two alerts are open.' },
    { id: 'c2', author: ME, createdAt: 0, body: 'Hold the call' },
  ] },
];

/** The host as an app writes it (the demo's handlers). */
function Host({ unavailable, seed = SEED }: { unavailable?: string; seed?: CommentThread[] } = {}) {
  const [threads, setThreads] = useState<CommentThread[]>(seed);
  const edit = (id: string, f: (t: CommentThread) => CommentThread | null) =>
    setThreads((all) => all.flatMap((t) => (t.id === id ? (f(t) ? [f(t)!] : []) : [t])));
  const c: MarkdownComments = {
    threads,
    currentUser: ME,
    onCreate: (anchor, body) => setThreads((all) => [...all, { id: `n${all.length}`, anchor, resolved: false, comments: [{ id: `nc${all.length}`, author: ME, createdAt: 0, body }] }]),
    onReply: (id, body) => edit(id, (t) => ({ ...t, comments: [...t.comments, { id: `r${t.comments.length}`, author: ME, createdAt: 0, body }] })),
    onResolve: (id) => edit(id, (t) => ({ ...t, resolved: true })),
    onReopen: (id) => edit(id, (t) => ({ ...t, resolved: false })),
    onEdit: (id, cid, body) => edit(id, (t) => ({ ...t, comments: t.comments.map((x) => (x.id === cid ? { ...x, body, editedAt: 1 } : x)) })),
    onDelete: (id, cid) => edit(id, (t) => (cid ? { ...t, comments: t.comments.filter((x) => x.id !== cid) } : null)),
    unavailable,
  };
  return <RichHarness initial={DOC} comments={c} variant="document" />;
}

afterEach(() => cleanup());

async function mount() {
  const r = render(<Host />);
  const content = await waitFor(() => {
    const el = r.container.querySelector<HTMLElement>(READY);
    if (!el) throw new Error('engine not mounted');
    return el;
  });
  const card = () => waitFor(() => {
    const el = screen.getByRole('complementary', { name: 'Comments' }).querySelector<HTMLElement>('[data-rail-card]');
    if (!el) throw new Error('rail not loaded');
    return el;
  }, { timeout: 15000 });
  return { content, view: richViewOf(content)!, card };
}
/** The composer open in a card: its text, once its engine is in. */
const composerIn = (card: HTMLElement) => waitFor(() => {
  const el = card.querySelector<HTMLElement>('.strata-md-editor .ProseMirror');
  if (!el) throw new Error('composer not mounted');
  return el;
}, { timeout: 15000 });

describe('comment actions in a document, by pointer and keys', () => {
  it('reply: Reply, type, Reply posts it and closes the composer', async () => {
    const user = userEvent.setup();
    const m = await mount();
    await user.click(within(await m.card()).getByRole('button', { name: 'Reply' }));
    const box = await composerIn(await m.card());
    await waitFor(() => expect(box.contains(document.activeElement) || document.activeElement === box).toBe(true));
    await user.keyboard('Thanks, noted.');
    expect(box.textContent).toBe('Thanks, noted.');
    await user.click(within(await m.card()).getAllByRole('button', { name: 'Reply' }).at(-1)!);
    await waitFor(() => expect(screen.getByRole('complementary', { name: 'Comments' }).textContent).toContain('Thanks, noted.'));
    expect((await m.card()).querySelector('.strata-md-editor')).toBeNull();
    // The words went to the thread, not the document.
    expect(m.content.textContent).not.toContain('Thanks, noted.');
  });

  it('reply by keyboard: Enter on Reply, type, Mod+Enter', async () => {
    const user = userEvent.setup();
    const m = await mount();
    within(await m.card()).getByRole('button', { name: 'Reply' }).focus();
    await user.keyboard('{Enter}');
    await composerIn(await m.card());
    await user.keyboard('By keyboard.');
    await user.keyboard(/Mac/.test(navigator.platform) ? '{Meta>}{Enter}{/Meta}' : '{Control>}{Enter}{/Control}');
    await waitFor(() => expect((screen.getByRole('complementary', { name: 'Comments' })).textContent).toContain('By keyboard.'));
  });

  it('edit: ··· → Edit puts the caret after the words; Save keeps the change and says "edited"', async () => {
    const user = userEvent.setup();
    const m = await mount();
    await user.click(within(await m.card()).getByRole('button', { name: /More actions for Ana Ruiz/ }));
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    const box = await composerIn(await m.card());
    await waitFor(() => expect(box.contains(document.activeElement) || document.activeElement === box).toBe(true));
    await user.keyboard(' if either is open.');
    expect(box.textContent).toBe('Hold the call if either is open.');
    await user.click(within(await m.card()).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect((screen.getByRole('complementary', { name: 'Comments' })).textContent).toContain('Hold the call if either is open.'));
    expect((await m.card()).textContent).toMatch(/edited/);
  });

  it('delete (confirmed), resolve and reopen', async () => {
    const user = userEvent.setup();
    const m = await mount();
    await user.click(within(await m.card()).getByRole('button', { name: /More actions for Ana Ruiz/ }));
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog').catch(() => screen.findByRole('dialog'));
    await user.click(within(dialog).getByRole('button', { name: /^Delete/ }));
    await waitFor(() => expect((screen.getByRole('complementary', { name: 'Comments' })).textContent).not.toContain('Hold the call'));
    await user.click(within(await m.card()).getByRole('button', { name: 'Resolve' }));
    // Its only open thread resolved, the rail folds away.
    await waitFor(() => expect(screen.queryByRole('complementary', { name: 'Comments' })?.querySelector('[data-rail-card]') ?? null).toBeNull());
    await user.click(await screen.findByRole('button', { name: /Show resolved/ }));
    await user.click(await screen.findByRole('button', { name: /Reopen/ }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Resolve' })).toBeTruthy());
  });

  it('a new comment on selected words: Comment, type, Comment posts a thread', async () => {
    const user = userEvent.setup();
    const m = await mount();
    let from = -1;
    m.view.state.doc.descendants((n, p) => { if (from < 0 && n.isText && n.text!.includes('quick')) from = p + n.text!.indexOf('quick'); return from < 0; });
    m.content.focus();
    richSelect(m.view, from, from + 'quick'.length);
    await user.keyboard(/Mac/.test(navigator.platform) ? '{Meta>}{Alt>}m{/Alt}{/Meta}' : '{Control>}{Alt>}m{/Alt}{/Control}');
    const rail = screen.getByRole('complementary', { name: 'Comments' });
    const box = await composerIn(rail);
    await waitFor(() => expect(box.contains(document.activeElement) || document.activeElement === box).toBe(true));
    await user.keyboard('Which fox?');
    await user.click(within(rail).getAllByRole('button', { name: 'Comment' }).at(-1)!);
    await waitFor(() => expect(rail.querySelectorAll('[data-rail-card]').length).toBe(2));
    expect(rail.textContent).toContain('Which fox?');
  });

  it('beside the rail, the Comment action sits in the margin as a glyph named Comment, not over the words', async () => {
    const r = render(<Host seed={[]} />);
    const content = await waitFor(() => {
      const el = r.container.querySelector<HTMLElement>(READY);
      if (!el) throw new Error('engine not mounted');
      return el;
    });
    const view = richViewOf(content)!;
    let from = -1;
    view.state.doc.descendants((n, p) => { if (from < 0 && n.isText && n.text!.includes('quick')) from = p + n.text!.indexOf('quick'); return from < 0; });
    content.focus();
    richSelect(view, from, from + 'quick'.length);
    const bubble = await waitFor(() => {
      const b = document.querySelector<HTMLElement>('.strata-md-bubble--margin button');
      if (!b) throw new Error('no margin bubble');
      return b;
    }, { timeout: 15000 });
    expect(bubble.getAttribute('aria-label')).toBe('Comment');
    expect(bubble.textContent).toBe('');
  });

  it('unavailable: the Comment action stays, disabled with the reason; Mod+Alt+M says why and opens nothing', async () => {
    const WHY = 'Comments aren’t available yet';
    const r = render(<Host unavailable={WHY} seed={[]} />);
    const content = await waitFor(() => {
      const el = r.container.querySelector<HTMLElement>(READY);
      if (!el) throw new Error('engine not mounted');
      return el;
    });
    const view = richViewOf(content)!;
    let from = -1;
    view.state.doc.descendants((n, p) => { if (from < 0 && n.isText && n.text!.includes('quick')) from = p + n.text!.indexOf('quick'); return from < 0; });
    content.focus();
    richSelect(view, from, from + 'quick'.length);
    const bubble = await waitFor(() => {
      const b = r.container.querySelector<HTMLElement>('.strata-md-bubble button') ?? document.querySelector<HTMLElement>('.strata-md-bubble button');
      if (!b) throw new Error('no bubble');
      return b;
    }, { timeout: 15000 });
    expect(bubble.getAttribute('aria-disabled') === 'true' || (bubble as HTMLButtonElement).disabled).toBe(true);
    expect(document.body.textContent).toContain(WHY);
    const user = userEvent.setup();
    await user.keyboard(/Mac/.test(navigator.platform) ? '{Meta>}{Alt>}m{/Alt}{/Meta}' : '{Control>}{Alt>}m{/Alt}{/Control}');
    expect(document.querySelector('.strata-md-pop .strata-md-editor')).toBeNull();
    expect(screen.queryByRole('complementary', { name: 'Comments' })?.querySelector('.strata-md-editor') ?? null).toBeNull();
  });
});
