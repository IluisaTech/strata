// @vitest-environment jsdom
/**
 * The comment rail (the default `commentsView`) and the outline, through the
 * DOM a person uses: cards beside the text in reading order, the composer as
 * a card, "Show resolved", the hover link between words and card, a card
 * taking the focus becoming the active thread; the outline's headings, going
 * to one, hiding it (remembered with `persistKey`); both folding below the
 * pane rule's 720px; F6 through toolbar, outline, text and rail. Where the
 * cards sit (pixels) is `rail.ts` (`stackRail`) and the 1280 shots.
 */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CommentThread, MarkdownComments } from './MarkdownEditor';
import { press, READY, RichHarness } from '../testutil/richShell';
import { richViewOf } from './rich/engine';
import { makeAnchor } from './rich/anchor';
import { stackRail } from './rail';
import { currentSection, Outline, sectionBand } from './Outline';
import { documentColumns } from './documentColumns';

const ME = { id: 'u1', name: 'Ana Ruiz' };
const DOC = '# Launch\n\nThe quick brown fox.\n\n## Plan\n\nShip on Friday after the soak.\n\n## Rollback\n\nThe batch job comes back on.';
const READ = 'Launch\nThe quick brown fox.\nPlan\nShip on Friday after the soak.\nRollback\nThe batch job comes back on.';
const thread = (id: string, exact: string, resolved = false): CommentThread => {
  const start = READ.indexOf(exact);
  return { id, anchor: makeAnchor(READ, start, start + exact.length), resolved, comments: [{ id: `${id}c`, author: { id: 'u2', name: 'Ben Okafor' }, createdAt: 0, body: `On ${exact}` }] };
};
const SEED = () => [thread('t2', 'the soak'), thread('t1', 'quick'), thread('t3', 'batch job', true)];

function Notes(p: { initial?: string; threads?: CommentThread[]; persistKey?: string; outline?: boolean | 'auto'; view?: 'rail' | 'markers' | 'panel'; variant?: 'field' | 'document' }) {
  const [threads, setThreads] = useState<CommentThread[]>(p.threads ?? SEED());
  const c: MarkdownComments = {
    threads,
    currentUser: ME,
    onCreate: (anchor, body) => setThreads((t) => [...t, { id: `n${t.length}`, anchor, resolved: false, comments: [{ id: `nc${t.length}`, author: ME, createdAt: 0, body }] }]),
    onReply: () => {},
    onResolve: (id) => setThreads((t) => t.map((x) => (x.id === id ? { ...x, resolved: true } : x))),
    onReopen: (id) => setThreads((t) => t.map((x) => (x.id === id ? { ...x, resolved: false } : x))),
    onEdit: () => {},
    onDelete: () => {},
  };
  return <RichHarness initial={p.initial ?? DOC} comments={c} persistKey={p.persistKey} outline={p.outline} commentsView={p.view} variant={p.variant} />;
}
async function mount(p: Parameters<typeof Notes>[0] = {}) {
  const r = render(<Notes {...p} />);
  const content = await waitFor(() => {
    const c = r.container.querySelector<HTMLElement>(READY);
    if (!c) throw new Error('engine not mounted');
    return c;
  });
  const view = richViewOf(content)!;
  const selectText = (text: string) => {
    let at = -1;
    view.state.doc.descendants((n, pos) => {
      if (at >= 0) return false;
      if (n.isText && n.text!.includes(text)) at = pos + n.text!.indexOf(text);
      return true;
    });
    act(() => { view.dispatch(view.state.tr.setSelection((view.state.selection.constructor as typeof import('prosemirror-state').TextSelection).create(view.state.doc, at, at + text.length))); });
  };
  const root = r.container.querySelector<HTMLElement>('.strata-md-editor')!;
  return { ...r, content, view, selectText, root };
}
/** The rail once its chunk is in (its placeholder is a different element). */
const rail = () => waitFor(() => {
  const el = screen.getByRole('complementary', { name: 'Comments' });
  if (!el.querySelector('[data-rail-card]')) throw new Error('rail not loaded');
  return el;
}, { timeout: 15000 });
const cards = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLElement>('[data-rail-card]')).map((c) => c.dataset.railCard);
const span = (m: { content: HTMLElement }, id: string) => m.content.querySelector<HTMLElement>(`.strata-md-rich-comment[data-thread="${id}"]`)!;
/** A narrow container (jsdom has no layout): the collapse rule reads it on resize. */
function narrow(root: HTMLElement, width = 600) {
  root.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, bottom: 400, right: width, width, height: 400, toJSON: () => ({}) }) as DOMRect;
  act(() => { window.dispatchEvent(new Event('resize')); });
}

afterEach(() => { cleanup(); try { window.localStorage.clear(); } catch { /* no storage */ } });

describe('rail layout (stackRail)', () => {
  it('each card at its words when they do not meet; reading order kept', () => {
    const t = stackRail([{ id: 'a', want: 0, height: 50 }, { id: 'b', want: 100, height: 50 }], null, 8);
    expect([...t]).toEqual([['a', 0], ['b', 100]]);
  });
  it('overlapping cards push down from the first', () => {
    const t = stackRail([{ id: 'a', want: 0, height: 50 }, { id: 'b', want: 20, height: 50 }, { id: 'c', want: 30, height: 10 }], null, 8);
    expect([...t]).toEqual([['a', 0], ['b', 58], ['c', 116]]);
  });
  it('the current card sits at its words: those above go up, those below go down', () => {
    const t = stackRail([{ id: 'a', want: 0, height: 50 }, { id: 'b', want: 20, height: 50 }, { id: 'c', want: 30, height: 10 }], 'b', 8);
    expect(t.get('b')).toBe(20);
    expect(t.get('a')).toBe(20 - 8 - 50);
    expect(t.get('c')).toBe(20 + 50 + 8);
  });
  it('an unknown current card is the first', () => {
    expect([...stackRail([{ id: 'a', want: 5, height: 1 }], 'zz')]).toEqual([['a', 5]]);
    expect(stackRail([], 'a').size).toBe(0);
  });
});

describe('outline section (currentSection)', () => {
  it('the last heading at or above the top (a line of grace); -1 above the first', () => {
    expect(currentSection([100, 300, 600], 0)).toBe(-1);
    expect(currentSection([100, 300, 600], 90)).toBe(0);
    expect(currentSection([100, 300, 600], 310)).toBe(1);
    expect(currentSection([100, null, 600], 700)).toBe(2);
  });
  it('scrolled to the end, the last heading in view is current', () => {
    expect(currentSection([100, 300, 600], 250, 16, 800)).toBe(2);
    // None in view: the one above.
    expect(currentSection([100, 300], 400, 16, 800)).toBe(1);
  });
  it('a heading starting just below the top (within the band) is the one being read, not the one long above', () => {
    // The review's case: a page scrolled so "Rollout" sits 54px under the sticky toolbar (bottom at 92);
    // "Why we are doing this" is far above. Rollout, not Why, nor "Week one" further down.
    const tops = [-800, -400, 146, 190, 298, 567];
    expect(currentSection(tops, 92, 16, undefined, 160)).toBe(2);
    // Nothing in the band: the last one above stays current.
    expect(currentSection([-800, -400, 400], 92, 16, undefined, 160)).toBe(1);
    expect(sectionBand(1000)).toBe(160);
    expect(sectionBand(200)).toBe(50);
  });
});

describe('the outline against the page (a document scrolling with the page under a sticky toolbar)', () => {
  it('marks the heading nearest the top below the toolbar, and follows the page as it scrolls', () => {
    const tops = new Map<number, number>([[0, -800], [10, -400], [20, 146], [30, 190], [40, 298]]);
    const scroller = document.createElement('div');
    // The text's box began far above the window: the page has scrolled.
    scroller.getBoundingClientRect = () => ({ top: -900, bottom: 2000, left: 0, right: 700, width: 700, height: 2900, x: 0, y: -900, toJSON: () => ({}) });
    const heads = [['Plan', 1], ['Why we are doing this', 2], ['Rollout', 2], ['Week one', 3], ['Rollback', 2]].map(([text, level], i) => ({ pos: i * 10, level: level as 1 | 2 | 3, text: text as string }));
    render(<Outline headings={heads} top={(p) => tops.get(p) ?? null} scroller={scroller} coveredTo={() => 92} onGo={() => {}} />);
    const current = () => screen.getByRole('navigation', { name: 'Outline' }).querySelector('[aria-current="location"]')?.textContent;
    expect(current()).toBe('Rollout');
    // Scrolled on: Rollout gone under the toolbar, Week one just below it.
    tops.set(20, -60); tops.set(30, 120); tops.set(40, 500);
    act(() => { document.dispatchEvent(new Event('scroll')); });
    expect(current()).toBe('Week one');
    // Gone to from the outline: Rollout just under the toolbar, its subheading close below; Rollout is read.
    tops.set(20, 112); tops.set(30, 160); tops.set(40, 400);
    act(() => { document.dispatchEvent(new Event('scroll')); });
    expect(current()).toBe('Rollout');
    // A heading hidden under the toolbar is read past: the next one, below the toolbar, is nearest the top.
    tops.set(20, 60); tops.set(30, 240);
    act(() => { document.dispatchEvent(new Event('scroll')); });
    expect(current()).toBe('Week one');
    // Rollout's heading gone under the toolbar, nothing new near the top: still Rollout's section.
    tops.set(20, 70); tops.set(30, 300);
    act(() => { document.dispatchEvent(new Event('scroll')); });
    expect(current()).toBe('Rollout');
  });
});

describe('the comment rail (the default)', () => {
  it('cards beside the text in reading order; resolved hidden; no margin markers and no Comments (N)', async () => {
    const m = await mount();
    const r = await rail();
    expect(cards(r)).toEqual(['t1', 't2']);
    expect(m.root.querySelector('.strata-md-marker')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Comments/ })).toBeNull();
    expect(within(r).getByRole('article', { name: /quick/ })).toBeTruthy();
  });

  it('"Show resolved" brings resolved threads back, marked, and takes them away', async () => {
    await mount();
    const r = await rail();
    const toggle = screen.getByRole('button', { name: /Show resolved/ });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    await waitFor(() => expect(cards(r)).toEqual(['t1', 't2', 't3']));
    expect(r.querySelector('[data-rail-card="t3"]')!.hasAttribute('data-resolved')).toBe(true);
    fireEvent.click(toggle);
    await waitFor(() => expect(cards(r)).toEqual(['t1', 't2']));
  });

  it('no open threads: no rail; Comment opens the composer as a card in the rail with the focus; Escape puts it away', async () => {
    const m = await mount({ threads: [] });
    expect(screen.queryByRole('complementary', { name: 'Comments' })).toBeNull();
    act(() => { m.content.focus(); });
    m.selectText('brown');
    press(m.content, 'Mod-Alt-m');
    const group = await screen.findByRole('group', { name: 'New comment' });
    expect(screen.getByRole('complementary', { name: 'Comments' }).contains(group)).toBe(true);
    await waitFor(() => expect(group.contains(document.activeElement)).toBe(true), { timeout: 6000 });
    expect(group.closest('[data-rail-card]')!.hasAttribute('data-current')).toBe(true);
    press(document.activeElement as HTMLElement, 'Escape');
    await waitFor(() => expect(screen.queryByRole('complementary', { name: 'Comments' })).toBeNull());
    expect(document.activeElement).toBe(m.content);
  });

  it('hovering the words marks the card, and hovering the card marks the words', async () => {
    const m = await mount();
    const r = await rail();
    fireEvent.mouseOver(span(m, 't2'));
    await waitFor(() => expect(r.querySelector('[data-rail-card="t2"]')!.hasAttribute('data-hover')).toBe(true));
    expect(span(m, 't2').hasAttribute('data-hover')).toBe(true);
    fireEvent.mouseLeave(m.content.parentElement!.closest('[data-rail]') ?? m.content);
    await waitFor(() => expect(r.querySelector('[data-hover]')).toBeNull());
    fireEvent.mouseEnter(r.querySelector('[data-rail-card="t1"]')!);
    await waitFor(() => expect(span(m, 't1').hasAttribute('data-hover')).toBe(true));
    expect(r.querySelector('[data-rail-card="t1"]')!.hasAttribute('data-hover')).toBe(true);
  });

  it('a card taking the focus becomes the active thread (its words marked); Escape goes back to the text', async () => {
    const m = await mount();
    const r = await rail();
    const card = r.querySelector<HTMLElement>('[data-rail-card="t2"]')!;
    act(() => { within(card).getByRole('button', { name: 'Reply' }).focus(); });
    await waitFor(() => expect(card.hasAttribute('data-current')).toBe(true));
    expect(span(m, 't2').hasAttribute('data-active')).toBe(true);
    press(document.activeElement as HTMLElement, 'Escape');
    await waitFor(() => expect(document.activeElement).toBe(m.content));
    // Back in line: no card stays drawn out.
    await waitFor(() => expect(card.hasAttribute('data-current')).toBe(false));
  });

  it('a card made current by a press on it closes on Escape (the focus is on the page)', async () => {
    await mount();
    const r = await rail();
    const card = r.querySelector<HTMLElement>('[data-rail-card="t2"]')!;
    fireEvent.click(card.querySelector('blockquote') ?? card.querySelector('article')!);
    await waitFor(() => expect(card.hasAttribute('data-current')).toBe(true));
    act(() => { (document.activeElement as HTMLElement | null)?.blur(); });
    fireEvent.keyDown(document.body, { key: 'Escape' });
    await waitFor(() => expect(card.hasAttribute('data-current')).toBe(false));
  });

  it('Resolve takes the card out of the rail', async () => {
    await mount();
    const r = await rail();
    fireEvent.click(within(r.querySelector<HTMLElement>('[data-rail-card="t1"]')!).getByRole('button', { name: 'Resolve' }));
    await waitFor(() => expect(cards(r)).toEqual(['t2']));
  });

  it('below 720px of container the rail folds to the margin markers', async () => {
    const m = await mount();
    await rail();
    narrow(m.root);
    await waitFor(() => expect(screen.queryByRole('complementary', { name: 'Comments' })).toBeNull());
    expect(await screen.findByRole('button', { name: '1 comment on “quick”' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Comments/ })).toBeTruthy();
  });

  it('commentsView="markers" keeps the margin at any width', async () => {
    await mount({ view: 'markers' });
    expect(await screen.findByRole('button', { name: '1 comment on “quick”' })).toBeTruthy();
    expect(screen.queryByRole('complementary', { name: 'Comments' })).toBeNull();
  });
});

describe('the outline', () => {
  const items = () => within(screen.getByRole('navigation', { name: 'Outline' })).getAllByRole('button').filter((b) => b.getAttribute('aria-label') !== 'Hide outline').map((b) => b.textContent);

  it('auto: the headings (1 to 3) with two or more; not with one; outline={false} never', async () => {
    await mount({ initial: '# A\n\n## B\n\n### C\n\n#### D\n\nText.' });
    await screen.findByRole('navigation', { name: 'Outline' });
    expect(items()).toEqual(['A', 'B', 'C']);
    cleanup();
    await mount({ initial: '# Only\n\nText.' });
    expect(screen.queryByRole('navigation', { name: 'Outline' })).toBeNull();
    cleanup();
    await mount({ outline: false });
    expect(screen.queryByRole('navigation', { name: 'Outline' })).toBeNull();
    cleanup();
    await mount({ initial: 'No headings at all.', outline: true });
    expect(within(await screen.findByRole('navigation', { name: 'Outline' })).getByText('No headings')).toBeTruthy();
  });

  it('a press on a heading puts the caret in it and the focus in the text', async () => {
    const m = await mount();
    fireEvent.click(within(await screen.findByRole('navigation', { name: 'Outline' })).getByRole('button', { name: 'Rollback' }));
    expect(document.activeElement).toBe(m.content);
    expect(m.view.state.selection.$from.parent.textContent).toBe('Rollback');
  });

  it('Hide hands the focus to the Outline button and back; persistKey remembers it', async () => {
    await mount({ persistKey: 'test.notes' });
    fireEvent.click(await screen.findByRole('button', { name: 'Hide outline' }));
    await waitFor(() => expect(screen.queryByRole('navigation', { name: 'Outline' })).toBeNull());
    const show = screen.getByRole('button', { name: 'Outline' });
    expect(show.getAttribute('aria-expanded')).toBe('false');
    await waitFor(() => expect(document.activeElement).toBe(show));
    cleanup();
    await mount({ persistKey: 'test.notes' });
    // The headings arrive with the engine's first state: the Outline button says the outline stayed hidden.
    const again = await screen.findByRole('button', { name: 'Outline' });
    expect(screen.queryByRole('navigation', { name: 'Outline' })).toBeNull();
    fireEvent.click(again);
    await screen.findByRole('navigation', { name: 'Outline' });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Hide outline' })));
  });

  it('in a narrow container the Outline button opens it in a drawer; a heading there goes to the text', async () => {
    const m = await mount();
    narrow(m.root);
    await waitFor(() => expect(m.root.querySelector('.strata-md-editor__panes > nav')).toBeNull());
    const open = await screen.findByRole('button', { name: 'Outline' });
    expect(open.getAttribute('aria-haspopup')).toBe('dialog');
    fireEvent.click(open);
    const sheet = await screen.findByRole('dialog', { name: 'Outline' });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Plan' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Outline' })).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(m.content));
    expect(m.view.state.selection.$from.parent.textContent).toBe('Plan');
  });
});

describe('a read-only document keeps its toolbar', () => {
  it('draws the row with every control off, each saying "View only" in its tooltip; a read-only field has none', async () => {
    const r = render(<RichHarness initial={DOC} variant="document" readOnly />);
    await waitFor(() => { if (!r.container.querySelector(READY)) throw new Error('engine not mounted'); });
    const bar = screen.getByRole('toolbar');
    const bold = within(bar).getByRole('button', { name: 'Bold' });
    expect(bold.getAttribute('aria-disabled') === 'true' || (bold as HTMLButtonElement).disabled).toBe(true);
    // The reason is each control's tooltip (on hover and on keyboard focus), not words beside every glyph.
    expect(bar.querySelectorAll('[data-button-reason]').length).toBe(0);
    act(() => { bold.focus(); });
    await waitFor(() => expect(document.body.textContent).toContain('View only'));
    cleanup();
    const f = render(<RichHarness initial={DOC} readOnly />);
    await waitFor(() => { if (!f.container.querySelector(READY)) throw new Error('engine not mounted'); });
    expect(screen.queryByRole('toolbar')).toBeNull();
  });
});

describe('a document keeps its columns (nothing moves when the first comment or second heading arrives)', () => {
  it('reserves the outline\'s and the rail\'s room with no threads and one heading', async () => {
    const m = await mount({ variant: 'document', threads: [], initial: '# Only a title\n\nSome words.' });
    const panes = m.content.closest('.strata-md-editor')!.querySelector<HTMLElement>('.strata-md-editor__panes')!;
    expect(screen.queryByRole('navigation', { name: 'Outline' })).toBeNull();
    expect(screen.queryByRole('complementary', { name: 'Comments' })).toBeNull();
    expect(panes.style.gridTemplateColumns).toContain('272px');
    expect(panes.style.gridTemplateColumns).toMatch(/^calc\(\d+px/);
  });
});

describe('a document\'s toolbar (variant="document")', () => {
  it('lies over the page (no row of its own), is always shown, and the text leaves its measured height; the outline\'s × sits by its heading', () => {
    const css = readFileSync(join(__dirname, 'MarkdownEditor.css'), 'utf8');
    const rule = (sel: string) => css.match(new RegExp(`${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`))?.[1] ?? '';
    expect(rule('.strata-md-editor[data-variant="document"] .strata-md-editor__bar:not(.strata-md-editor .strata-md-editor *)')).toMatch(/margin-block-end:\s*calc\(-1 \* var\(--strata-md-bar-h/);
    expect(rule('.strata-md-editor[data-variant="document"] .ProseMirror:not(.strata-md-editor .strata-md-editor *)')).toMatch(/padding:\s*calc\(var\(--strata-md-bar-h/);
    expect(rule('.strata-md-editor[data-variant="document"] .strata-md-outline__head')).toMatch(/justify-content:\s*flex-start/);
    // Always there, focused or not: never faded out at rest (nothing structural comes and goes with the focus).
    expect(rule('.strata-md-editor[data-variant="document"] .strata-md-editor__bar:not(.strata-md-editor .strata-md-editor *)')).not.toMatch(/opacity/);
    expect(css).not.toMatch(/\.strata-md-editor\[data-variant="document"\]:focus-within \.strata-md-editor__bar/);
    // On the page's own colour (no strip of another surface), and stuck over scrolled text a hairline, not a float.
    expect(rule('.strata-md-editor[data-variant="document"] .strata-md-editor__bar:not(.strata-md-editor .strata-md-editor *)')).toMatch(/background-color:\s*var\(--strata-md-page, var\(--bg-canvas\)\)/);
    expect(rule('.strata-md-editor[data-variant="document"][data-stuck] .strata-md-editor__bar:not(.strata-md-editor .strata-md-editor *)')).toMatch(/box-shadow:\s*0 1px 0 var\(--border-subtle\)/);
    // The foot (word count, the app's footer) ends the text's own column (one track), the footer its full width.
    expect(rule('.strata-md-editor[data-variant="document"] .strata-md-editor__foot:not(.strata-md-editor .strata-md-editor *)')).toMatch(/grid-template-columns:\s*minmax\(0, 1fr\)/);
    expect(rule('.strata-md-editor[data-variant="document"] .strata-md-editor__foot:not(.strata-md-editor .strata-md-editor *) > *')).toMatch(/grid-column:\s*1/);
    expect(rule('.strata-md-editor[data-variant="document"] .strata-md-editor__foot:not(.strata-md-editor .strata-md-editor *) > .strata-md-editor__actions')).toMatch(/margin-left:\s*0/);
    // The outline in the drawer is not the margin's: no end alignment, no toolbar-height gap above its list.
    expect(rule('.strata-md-editor[data-variant="document"] [role="dialog"] .strata-md-outline')).toMatch(/justify-self:\s*auto;[^}]*padding-block-start:\s*0/);
  });
  it('ends the text\'s column with its foot, so the outline beside it stays in view through the footer; a field keeps it under the box', async () => {
    const r = render(<RichHarness initial={DOC} variant="document" footer={<p>Links in this doc</p>} />);
    await waitFor(() => expect(r.container.querySelector(READY)).not.toBeNull());
    expect(screen.getByText('Links in this doc').closest('.strata-md-editor__write')).not.toBeNull();
    cleanup();
    const f = render(<RichHarness initial={DOC} footer={<p>Save row</p>} />);
    await waitFor(() => expect(f.container.querySelector(READY)).not.toBeNull());
    expect(screen.getByText('Save row').closest('.strata-md-editor__foot')).not.toBeNull();
    expect(screen.getByText('Save row').closest('.strata-md-editor__write')).toBeNull();
  });
  it('stays shown while it holds the only way to the outline: folded to a drawer (narrow), or hidden', async () => {
    const m = await mount({ variant: 'document' });
    await screen.findByRole('navigation', { name: 'Outline' });
    expect(m.root.hasAttribute('data-bar-pinned')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Hide outline' }));
    await waitFor(() => expect(m.root.hasAttribute('data-bar-pinned')).toBe(true));
    fireEvent.click(screen.getByRole('button', { name: 'Outline' }));
    await waitFor(() => expect(m.root.hasAttribute('data-bar-pinned')).toBe(false));
    narrow(m.root);
    await waitFor(() => expect(m.root.hasAttribute('data-bar-pinned')).toBe(true));
    expect(screen.getByRole('button', { name: 'Outline' }).getAttribute('aria-haspopup')).toBe('dialog');
  });
});

describe('a document\'s columns', () => {
  it('keep a gap between the text and a docked side, none beside an empty one (a rail card never touches the text)', () => {
    expect(documentColumns(184, 272)).toMatch(/minmax\(var\(--strata-md-margin-gap, 1\.5rem\), 1fr\) minmax\(0, var\(--strata-md-measure, 44rem\)\) minmax\(var\(--strata-md-margin-gap/);
    expect(documentColumns(null, null)).toBe('0px minmax(0, 1fr) minmax(0, var(--strata-md-measure, 44rem)) minmax(0, 1fr) 0px');
  });
});

describe('F6: toolbar → outline → text → comments', () => {
  it('cycles forward and back (Shift+F6), skipping a region that is not there', async () => {
    const m = await mount();
    const r = await rail();
    const where = () => {
      const a = document.activeElement!;
      if (a === m.content) return 'text';
      if (r.contains(a)) return 'rail';
      if (a.closest('nav')) return 'outline';
      if (a.closest('[role="toolbar"]')) return 'toolbar';
      return a.tagName;
    };
    act(() => { m.content.focus(); });
    const seen = [where()];
    for (let i = 0; i < 4; i += 1) { press(document.activeElement as HTMLElement, 'F6'); seen.push(where()); }
    expect(seen).toEqual(['text', 'rail', 'toolbar', 'outline', 'text']);
    press(m.content, 'Shift-F6');
    expect(where()).toBe('outline');
    fireEvent.click(screen.getByRole('button', { name: 'Hide outline' }));
    act(() => { m.content.focus(); });
    press(m.content, 'Shift-F6');
    expect(where()).toBe('toolbar');
  });
});

describe('right to left', () => {
  it('the rail and the outline are placed with logical sides only, so they change sides', () => {
    const css = readFileSync(join(__dirname, 'MarkdownEditor.css'), 'utf8');
    const rules = css.match(/\.strata-md-(rail|outline)[^{]*\{[^}]*\}/g) ?? [];
    expect(rules.length).toBeGreaterThan(4);
    for (const rule of rules) expect(rule).not.toMatch(/(^|[;{\s])(left|right|margin-left|margin-right|padding-left|padding-right|border-left|border-right)\s*:/);
  });
});
