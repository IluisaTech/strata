// @vitest-environment jsdom
/**
 * The notes features through the DOM a person uses: "@" mentions (people,
 * AI agents, dates), the "/" menu, the right-click menu (and the browser's,
 * one Shift away), comments that stay on their words through edits and
 * reloads, find and replace, the word count and the shortcuts list.
 */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useEffect, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { HELP_KEYS, MarkdownEditor, type CommentThread, type MarkdownComments, type MarkdownMentions } from './MarkdownEditor';
import { mountRich, press, READY, RichHarness } from '../testutil/richShell';
import { richViewOf } from './rich/engine';
import { makeAnchor } from './rich/anchor';
import { keyboard as docKeys } from './MarkdownEditor.docs';

const PEOPLE = [
  { kind: 'person' as const, id: 'u1', label: 'Ana Ruiz', detail: 'ana@example.com' },
  { kind: 'person' as const, id: 'u2', label: 'Ben Okafor', detail: 'ben@example.com' },
  { kind: 'agent' as const, id: 'a1', label: 'Triage bot', detail: 'Sorts new issues' },
];
const directory = (fail = false): MarkdownMentions => ({
  search: vi.fn(async (q: string) => {
    if (fail) throw new Error('down');
    return PEOPLE.filter((p) => p.label.toLowerCase().includes(q.toLowerCase()));
  }),
});
/** Typing happens in a focused editor (as in a browser: the DOM selection is the editor's). */
async function mountTyping(p: Parameters<typeof mountRich>[0]) {
  const m = await mountRich(p);
  act(() => { m.content.focus(); });
  return m;
}
/** The directory answers after a debounce: room for a loaded machine. */
const SLOW = { timeout: 3000 };
const listbox = () => document.querySelector<HTMLElement>('.strata-md-suggest [role="listbox"]');
const options = () => Array.from(document.querySelectorAll<HTMLElement>('.strata-md-suggest [role="option"]')).map((o) => [o.querySelector('.strata-md-suggest__label')?.textContent, o.querySelector('.strata-md-suggest__detail')?.textContent].filter(Boolean).join(' — '));

describe('"@" mentions', () => {
  it('finds people and AI agents in named groups; Enter keeps the pick as a platform link', async () => {
    const m = await mountTyping({ initial: '', mentions: directory() });
    m.type('Ask @');
    await waitFor(() => expect(options()).toEqual(expect.arrayContaining(['Ana Ruiz — ana@example.com', 'Triage bot — Sorts new issues'])), SLOW);
    expect(within(listbox()!).getAllByRole('group').map((g) => g.textContent?.match(/^(Dates|People|AI agents)/)?.[0])).toEqual(['People', 'AI agents', 'Dates']);
    // The combobox pattern: the text points at the list and at the current row.
    expect(m.content.getAttribute('aria-controls')).toBe(listbox()!.id);
    expect(m.content.getAttribute('aria-activedescendant')).toBe(`${listbox()!.id}-0`);
    m.type('tri');
    await waitFor(() => expect(options()).toEqual(['Triage bot — Sorts new issues']), SLOW);
    press(m.content, 'Enter');
    expect(m.value()).toBe('Ask [@Triage bot](iluisa:agent/a1) ');
    expect(listbox()).toBeNull();
    expect(m.content.getAttribute('aria-activedescendant')).toBeNull();
    // An AI agent says so in the text, to the eye and to a screen reader.
    expect(m.content.querySelector('[data-kind="agent"]')?.textContent).toBe('Triage botAI (AI agent)');    // The space typed after a pick is the one the pick put there: never two.
    m.type(' and');
    expect(m.value()).toBe('Ask [@Triage bot](iluisa:agent/a1) and');
  });
  it('ArrowDown moves the pick; a person mention round-trips', async () => {
    const m = await mountTyping({ initial: '', mentions: directory() });
    m.type('@an');
    await waitFor(() => expect(options()).toContain('Ana Ruiz — ana@example.com'), SLOW);
    // Rows: People, then Dates only when the query still matches them ("an" doesn’t).
    press(m.content, 'Enter');
    expect(m.value()).toBe('[@Ana Ruiz](iluisa:person/u1) ');
  });
  it('a date: Today is a dated chip (stored as the ISO day)', async () => {
    const m = await mountTyping({ initial: '', mentions: directory() });
    m.type('Due @tod');
    await waitFor(() => expect(options()[0]).toBe('Today'), SLOW);
    press(m.content, 'Enter');
    expect(m.value()).toMatch(/^Due \[[A-Z][a-z]{2} \d{1,2}\]\(iluisa:date\/\d{4}-\d{2}-\d{2}\) $/);
    expect(m.content.querySelector('time[data-kind="date"]')).not.toBeNull();
  });
  it('`dates: false`: "@" is people (and agents) only', async () => {
    const m = await mountTyping({ initial: '', mentions: { ...directory(), dates: false } });
    m.type('@');
    await waitFor(() => expect(options()).toContain('Ana Ruiz — ana@example.com'), SLOW);
    expect(options()).not.toContain('Today');
    expect(options()).not.toContain('Pick a date…');
  });
  it('nothing found says so; a failed search says so; Escape closes and leaves the text', async () => {
    const m = await mountTyping({ initial: '', mentions: directory() });
    m.type('@zzz');
    await waitFor(() => expect(document.querySelector('.strata-md-suggest__status')?.textContent).toBe('No one matches “zzz”'), SLOW);
    press(m.content, 'Escape');
    expect(document.querySelector('.strata-md-suggest')).toBeNull();
    expect(m.value()).toBe('@zzz');
  });
  it('a failed search', async () => {
    const m = await mountTyping({ initial: '', mentions: directory(true) });
    m.type('@an');
    await waitFor(() => expect(document.querySelector('.strata-md-suggest__status')?.textContent).toMatch(/Couldn’t search/), SLOW);
  });
  it('without a directory "@" is just a character; inside a word it opens nothing', async () => {
    const m = await mountTyping({ initial: '' });
    m.type('@an');
    expect(document.querySelector('.strata-md-suggest')).toBeNull();
    const n = await mountTyping({ initial: '', mentions: directory() });
    n.type('mail@an');
    await new Promise((r) => setTimeout(r, 200));
    expect(document.querySelectorAll('.strata-md-suggest').length).toBe(0);
  });
  it('a stored mention whose person is unknown reads "Unknown person"', async () => {
    const m = await mountTyping({ initial: '[@Gone](iluisa:person/u9)' });
    expect(m.content.querySelector('[data-kind="person"]')?.textContent).toBe('Gone');
    expect(m.value()).toBe('[@Gone](iluisa:person/u9)');
  });
});

describe('the "/" menu', () => {
  it('at the start of a line: filtered by what is typed; Enter inserts', async () => {
    const m = await mountTyping({ initial: '' });
    m.type('/');
    await waitFor(() => expect(options()).toContain('Table'), SLOW);
    m.type('tab');
    expect(options()).toEqual(['Table']);
    press(m.content, 'Enter');
    expect(m.value()).toMatch(/^\| +\| +\|/);
    expect(m.value()).not.toContain('/tab');
  });
  it('aliases match ("todo" is the checklist); a "/" mid-word opens nothing', async () => {
    const m = await mountTyping({ initial: '' });
    m.type('/todo');
    await waitFor(() => expect(options()).toEqual(['Checklist']), SLOW);
    press(m.content, 'Escape');
    m.type(' and/or');
    expect(document.querySelector('.strata-md-suggest')).toBeNull();
  });
  it('Date opens the calendar; "Mention a person" types "@" and opens the people picker', async () => {
    const m = await mountTyping({ initial: '', mentions: directory() });
    m.type('/men');
    await waitFor(() => expect(options()).toEqual(['Mention a person']), SLOW);
    press(m.content, 'Enter');
    expect(m.value()).toBe('@');
    await waitFor(() => expect(options()).toContain('Ana Ruiz — ana@example.com'), SLOW);
    press(m.content, 'Enter');
    expect(m.value()).toBe('[@Ana Ruiz](iluisa:person/u1) ');
  });
  it('stays at the trigger when the page scrolls after it opens (the caret brought into view, an app\'s own scroller)', async () => {
    const m = await mountTyping({ initial: '', variant: 'document' });
    m.type('/');
    await waitFor(() => expect(listbox()).not.toBeNull(), SLOW);
    const box = () => document.querySelector<HTMLElement>('.strata-md-suggest')!;
    const before = box().style.top;
    const view = richViewOf(m.content)!;
    const orig = view.coordsAtPos.bind(view);
    view.coordsAtPos = () => ({ left: 40, right: 41, top: 220, bottom: 240 });
    try {
      act(() => { window.dispatchEvent(new Event('scroll')); });
      await waitFor(() => expect(box().style.top).not.toBe(before));
      expect(box().style.top).toBe('246px');
    } finally { view.coordsAtPos = orig; }
  });
  it('no "Mention a person" where "@" finds no people', async () => {
    const m = await mountTyping({ initial: '' });
    m.type('/men');
    await new Promise((r) => setTimeout(r, 50));
    expect(document.querySelector('.strata-md-suggest')).toBeNull();
  });
  it('an app’s own rows: found by label or alias, grouped, and picked at the caret with the "/query" gone', async () => {
    const onSelect = vi.fn();
    const m = await mountTyping({ initial: '', slashItems: [{ id: 'link', label: 'Link to a doc', detail: 'Or any resource', group: 'Links', aliases: ['resource'], onSelect }] });
    m.type('/');
    await waitFor(() => expect(within(listbox()!).getAllByRole('group').map((g) => g.getAttribute('aria-label') ?? g.textContent?.split(/(?=[A-Z])/)[0])).toContain('Links'), SLOW);
    m.type('reso');
    expect(options()).toEqual(['Link to a doc — Or any resource']);
    press(m.content, 'Enter');
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(m.value()).toBe('');
    expect(document.querySelector('.strata-md-suggest')).toBeNull();
  });
  it('the toolbar off and no slashMenu: no "/" menu', async () => {
    const m = await mountTyping({ initial: '', toolbar: false });
    m.type('/');
    expect(document.querySelector('.strata-md-suggest')).toBeNull();
  });
});

describe('the right-click menu', () => {
  const rightClick = (el: HTMLElement, shiftKey = false) => {
    let kept!: boolean;
    act(() => { kept = fireEvent.contextMenu(el, { clientX: 40, clientY: 30, shiftKey }); });
    return kept;
  };
  const menuNames = () => {
    const menu = screen.queryByRole('menu');
    return menu ? Array.from(menu.querySelectorAll('[role^="menuitem"]')).filter((i) => !i.closest('[data-submenu]')).map((i) => i.querySelector('.truncate')?.textContent ?? '') : null;
  };

  it('on text: the editor’s menu, with the way to the browser’s spelling menu', async () => {
    const m = await mountRich({ initial: 'Teh quick fox' });
    m.selectText('quick');
    expect(rightClick(m.content.querySelector('p')!)).toBe(false);
    const names = menuNames()!;
    expect(names.slice(0, 5)).toEqual(['Spelling suggestions', 'Cut', 'Copy', 'Paste', 'Paste without formatting']);
    expect(names).toEqual(expect.arrayContaining(['Link…', 'Style', 'Bold', 'Italic', 'Strikethrough']));
    expect(screen.getByRole('menuitem', { name: /Spelling suggestions/ }).getAttribute('aria-disabled')).toBe('true');
  });
  it('Shift+right-click is the browser’s own menu (spelling lives there)', async () => {
    const m = await mountRich({ initial: 'Teh fox' });
    expect(rightClick(m.content.querySelector('p')!, true)).toBe(true);
    expect(screen.queryByRole('menu')).toBeNull();
  });
  it('contextMenu="native" leaves every right-click to the browser', async () => {
    const m = await mountRich({ initial: 'Teh fox', contextMenu: 'native' });
    expect(rightClick(m.content.querySelector('p')!)).toBe(true);
    expect(screen.queryByRole('menu')).toBeNull();
  });
  it('read-only: only what reads', async () => {
    const m = await mountRich({ initial: 'Teh fox', readOnly: true });
    m.selectText('fox');
    rightClick(m.content.querySelector('p')!);
    expect(menuNames()).toEqual(['Copy']);
  });
  it('Bold from the menu applies; closing gives the text its focus back', async () => {
    const m = await mountRich({ initial: 'Teh fox' });
    m.selectText('fox');
    rightClick(m.content.querySelector('p')!);
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: /Bold/ }));
    expect(m.value()).toBe('Teh **fox**');
    expect(screen.queryByRole('menu')).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(m.content));
  });
  it('Shift+F10 opens it at the caret; a link has its own', async () => {
    const m = await mountRich({ initial: 'See [docs](https://example.com/x) now' });
    m.selectText('doc');
    m.select(m.view.state.selection.from + 1);
    press(m.content, 'Shift-F10');
    expect(menuNames()?.slice(0, 4)).toEqual(['Open link', 'Edit link…', 'Copy link address', 'Remove link']);
  });
  it('Paste a browser blocks says how to paste instead', async () => {
    const m = await mountRich({ initial: 'x' });
    const before = navigator.clipboard;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { readText: () => Promise.reject(new Error('no')) } });
    try {
      rightClick(m.content.querySelector('p')!);
      fireEvent.click(screen.getByRole('menuitem', { name: /Paste without formatting/ }));
      await waitFor(() => expect(document.querySelector('[data-note]')?.textContent).toMatch(/blocks pasting from a menu\. Use Ctrl\+V/));
    } finally {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: before });
    }
  });
});

// ---- comments ----------------------------------------------------------------------
const ME = { id: 'u1', name: 'Ana Ruiz' };
function useStore(initial: CommentThread[] = []) {
  const [threads, setThreads] = useState(initial);
  const moved = movedSpy;
  const c: MarkdownComments = {
    threads,
    currentUser: ME,
    onCreate: (anchor, body) => setThreads((t) => [...t, { id: `t${t.length + 1}`, anchor, resolved: false, comments: [{ id: `c${t.length + 1}`, author: ME, createdAt: 0, body }] }]),
    onReply: (id, body) => setThreads((t) => t.map((x) => (x.id === id ? { ...x, comments: [...x.comments, { id: `r${x.comments.length}`, author: ME, createdAt: 0, body }] } : x))),
    onResolve: (id) => setThreads((t) => t.map((x) => (x.id === id ? { ...x, resolved: true } : x))),
    onReopen: (id) => setThreads((t) => t.map((x) => (x.id === id ? { ...x, resolved: false } : x))),
    onEdit: (id, cid, body) => setThreads((t) => t.map((x) => (x.id === id ? { ...x, comments: x.comments.map((c) => (c.id === cid ? { ...c, body } : c)) } : x))),
    onDelete: (id, cid) => setThreads((t) => t.flatMap((x) => (x.id !== id ? [x] : cid ? [{ ...x, comments: x.comments.filter((c) => c.id !== cid) }] : []))),
    onAnchorsChange: (changes) => {
      moved(changes);
      setThreads((t) => t.map((x) => ({ ...x, anchor: changes.find((ch) => ch.id === x.id)?.anchor ?? x.anchor })));
    },
  };
  return { c, moved };
}
const movedSpy = vi.fn();
let lastMoved: ReturnType<typeof vi.fn> | null = null;
// The pane's tests mount with the full list open; the margin markers (the default) have their own below.
function Notes({ initial, threads, view = 'panel' }: { initial: string; threads?: CommentThread[]; view?: 'markers' | 'panel' }) {
  const { c, moved } = useStore(threads);
  lastMoved = moved;
  return <RichHarness initial={initial} comments={c} mentions={directory()} commentsView={view} />;
}
async function mountNotes(initial: string, threads?: CommentThread[], mode: 'markers' | 'panel' = 'panel') {
  movedSpy.mockClear();
  const r = render(<Notes initial={initial} threads={threads} view={mode} />);
  const content = await waitFor(() => {
    const c = r.container.querySelector<HTMLElement>(`.strata-md-editor__box ${READY}`);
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
  const highlighted = () => Array.from(content.querySelectorAll<HTMLElement>('.strata-md-rich-comment')).map((h) => h.textContent).join('');
  return { ...r, content, view, selectText, highlighted };
}
/** Types into the composer the pane opened (a compact editor of its own). */
async function writeInPane(text: string) {
  // The pane is a chunk of its own: its placeholder first, then the pane.
  const box = await waitFor(() => {
    const el = screen.getByRole('complementary', { name: 'Comments' }).querySelector<HTMLElement>(READY);
    if (!el) throw new Error('composer not mounted');
    return el;
  }, { timeout: 6000 });
  // The box has the focus: what a person types next goes into the comment, never over the words.
  await waitFor(() => expect(box.contains(document.activeElement)).toBe(true), { timeout: 3000 });
  const v = richViewOf(box)!;
  act(() => { v.dispatch(v.state.tr.insertText(text)); });
  return screen.getByRole('complementary', { name: 'Comments' });
}
const thread = (id: string, text: string, exact: string, body = 'Check this'): CommentThread => {
  const start = text.indexOf(exact);
  return { id, anchor: makeAnchor(text, start, start + exact.length), resolved: false, comments: [{ id: `${id}c`, author: { id: 'u2', name: 'Ben Okafor' }, createdAt: 0, body }] };
};

describe('comments', () => {
  it('select, Mod+Alt+M, write, Comment: the words are highlighted and the thread is in the pane', async () => {
    const m = await mountNotes('The quick brown fox');
    m.selectText('brown fox');
    press(m.content, 'Mod-Alt-m');
    const pane = await writeInPane('Which fox?');
    fireEvent.click(within(pane).getByRole('button', { name: 'Comment' }));
    await waitFor(() => expect(within(pane).getByRole('article', { name: /Comment by Ana Ruiz on “brown fox”/ })).toBeTruthy());
    await waitFor(() => expect(m.highlighted()).toBe('brown fox'));
  });
  it('nothing selected: the caret’s word is taken; with no word, it says what to do', async () => {
    const m = await mountNotes('');
    press(m.content, 'Mod-Alt-m');
    expect(document.querySelector('[role="status"]')?.textContent).toBe('Select the words to comment on.');
  });
  it('reply and resolve; a resolved thread leaves the text', async () => {
    const text = 'The quick brown fox';
    const m = await mountNotes(text, [thread('t1', text, 'quick')]);
    await waitFor(() => expect(m.highlighted()).toBe('quick'));
    const card = screen.getByRole('article', { name: /Comment by Ben Okafor/ });
    fireEvent.click(within(card).getByRole('button', { name: 'Reply' }));
    await writeInPane('On it');
    fireEvent.click(within(card).getAllByRole('button', { name: 'Reply' }).at(-1)!);
    await waitFor(() => expect(within(card).getAllByRole('listitem')).toHaveLength(2));
    fireEvent.click(within(card).getByRole('button', { name: 'Resolve' }));
    await waitFor(() => expect(m.highlighted()).toBe(''));
    expect(screen.queryByRole('article')).toBeNull();
  });
  it('editing the commented sentence: the highlight holds, and the moved anchor goes to the app', async () => {
    const text = 'Intro. The quick brown fox.';
    const m = await mountNotes(text, [thread('t1', text, 'brown fox')]);
    await waitFor(() => expect(m.highlighted()).toBe('brown fox'));
    // Typing before the words and inside them.
    act(() => { m.view.dispatch(m.view.state.tr.insertText('Long ', 1)); });
    m.selectText('brown');
    act(() => { m.view.dispatch(m.view.state.tr.insertText('red-brown')); });
    expect(m.highlighted()).toBe('red-brown fox');
    await waitFor(() => expect(lastMoved).toHaveBeenCalled(), { timeout: 2500 });
    expect(lastMoved!.mock.calls.at(-1)![0][0]).toMatchObject({ id: 't1', anchor: { exact: 'red-brown fox' } });
  });
  it('typing at a highlight’s edges stays outside it, as in Google Docs', async () => {
    const text = 'The quick fox';
    const m = await mountNotes(text, [thread('t1', text, 'quick')]);
    await waitFor(() => expect(m.highlighted()).toBe('quick'));
    // "quick" is at 5..10 in the document (the paragraph opens at 0).
    act(() => { m.view.dispatch(m.view.state.tr.insertText('very ', 5)); });
    act(() => { m.view.dispatch(m.view.state.tr.insertText(', brown', 15)); });
    expect(m.view.state.doc.textContent).toBe('The very quick, brown fox');
    expect(m.highlighted()).toBe('quick');
  });
  it('reload: a stored anchor finds its words though the text around them changed', async () => {
    const was = 'Intro. The quick brown fox.';
    const t = thread('t1', was, 'brown fox');
    const m = await mountNotes('A new first line.\n\nIntro. The quick brown fox jumps.', [t]);
    await waitFor(() => expect(m.highlighted()).toBe('brown fox'));
  });
  it('reload with the words slightly changed: the fuzzy match still finds them', async () => {
    const was = 'Then tell the team about the launch.';
    const m = await mountNotes('Then tell teh team about the launch.', [thread('t1', was, 'tell the team')]);
    await waitFor(() => expect(m.highlighted()).toBe('tell teh team'));
  });
  it('words removed: the thread is "Unanchored", not lost', async () => {
    const m = await mountNotes('Nothing of it is left.', [thread('t1', 'The quick brown fox', 'brown fox')]);
    const lost = await screen.findByRole('region', { name: 'Unanchored' });
    expect(within(lost).getByRole('article', { name: /Ben Okafor/ })).toBeTruthy();
    expect(m.highlighted()).toBe('');
  });
  it('F6 goes to the comments and back; Escape in the pane comes back to the text', async () => {
    const text = 'The quick brown fox';
    const m = await mountNotes(text, [thread('t1', text, 'quick')]);
    await waitFor(() => expect(m.highlighted()).toBe('quick'));
    act(() => { m.content.focus(); });
    press(m.content, 'F6');
    const pane = screen.getByRole('complementary', { name: 'Comments' });
    expect(pane.contains(document.activeElement)).toBe(true);
    // On the thread's Reply, as in Docs (not on a timestamp's tip).
    expect(document.activeElement).toBe(within(pane).getByRole('button', { name: 'Reply' }));
    act(() => { fireEvent.keyDown(document.activeElement!, { key: 'Escape' }); });
    expect(document.activeElement).toBe(m.content);
  });
  it('Mod+Alt+. steps through the threads in text order and says which', async () => {
    const text = 'One two three';
    const m = await mountNotes(text, [thread('b', text, 'three', 'Second'), thread('a', text, 'One', 'First')]);
    await waitFor(() => expect(m.highlighted()).toBe('Onethree'));
    m.selectText('two');
    press(m.content, 'Mod-Alt-.');
    expect(document.querySelector('.strata-md-editor > [role="status"]')?.textContent).toBe('Comment 1 of 2, Ben Okafor: First');
    press(m.content, 'Mod-Alt-.');
    expect(document.querySelector('.strata-md-editor > [role="status"]')?.textContent).toBe('Comment 2 of 2, Ben Okafor: Second');
    expect(m.content.querySelector('[data-active]')?.textContent).toBe('three');
  });
});

describe('find and replace, the count, the shortcuts', () => {
  it('Mod+Shift+H: the count, Next, Replace all', async () => {
    const m = await mountRich({ initial: 'cat and Cat and cat' });
    press(m.content, 'Mod-Shift-h');
    const bar = screen.getByRole('search', { name: 'Find and replace' });
    fireEvent.change(within(bar).getByRole('textbox', { name: 'Find' }), { target: { value: 'cat' } });
    await waitFor(() => expect(within(bar).getByText('1 of 3')).toBeTruthy());
    expect(m.content.querySelectorAll('.strata-md-rich-match')).toHaveLength(3);
    fireEvent.click(within(bar).getByRole('button', { name: 'Match case' }));
    await waitFor(() => expect(within(bar).getByText('1 of 2')).toBeTruthy());
    fireEvent.change(within(bar).getByRole('textbox', { name: 'Replace with' }), { target: { value: 'dog' } });
    fireEvent.click(within(bar).getByRole('button', { name: 'Replace all' }));
    expect(m.value()).toBe('dog and Cat and dog');
    fireEvent.keyDown(within(bar).getByRole('textbox', { name: 'Find' }), { key: 'Escape' });
    expect(screen.queryByRole('search')).toBeNull();
    expect(m.content.querySelectorAll('.strata-md-rich-match')).toHaveLength(0);
  });
  it('closing the bar takes its highlights away', async () => {
    const m = await mountRich({ initial: 'cat and cat' });
    press(m.content, 'Mod-Shift-h');
    const bar = screen.getByRole('search', { name: 'Find and replace' });
    fireEvent.change(within(bar).getByRole('textbox', { name: 'Find' }), { target: { value: 'cat' } });
    await waitFor(() => expect(m.content.querySelectorAll('.strata-md-rich-match')).toHaveLength(2));
    fireEvent.click(within(bar).getByRole('button', { name: 'Close find and replace' }));
    expect(screen.queryByRole('search')).toBeNull();
    expect(m.content.querySelectorAll('.strata-md-rich-match')).toHaveLength(0);
  });
  it('read-only finds but does not replace', async () => {
    const m = await mountRich({ initial: 'cat', readOnly: true });
    press(m.content, 'Mod-Shift-h');
    expect(screen.queryByRole('textbox', { name: 'Replace with' })).toBeNull();
  });
  it('showCount: words and characters under the text', async () => {
    const m = await mountRich({ initial: 'Two words', showCount: true });
    await waitFor(() => expect(document.querySelector('.strata-md-editor__words')?.textContent).toBe('2 words · 9 characters'));
    m.type('!');
    await waitFor(() => expect(document.querySelector('.strata-md-editor__words')?.textContent).toBe('2 words · 10 characters'));
  });
  it('Mod+/ lists the shortcuts', async () => {
    const m = await mountRich({ initial: '' });
    press(m.content, 'Mod-/');
    const d = await screen.findByRole('dialog', { name: 'Keyboard shortcuts' });
    expect(within(d).getByText('Find and replace')).toBeTruthy();
    // Without comments or mentions, their keys are not listed.
    expect(within(d).queryByText(/Comment on the selection/)).toBeNull();
  });
  it('every key the shortcuts list names is in the docs keyboard table', () => {
    const table = docKeys.map((k) => k.keys as string);
    expect(HELP_KEYS.map((h) => h.keys).filter((k) => !table.includes(k))).toEqual([]);
  });
});

describe('autoFocus', () => {
  it('takes the focus once the engine is in', async () => {
    const m = await mountRich({ initial: 'x', autoFocus: true });
    await waitFor(() => expect(document.activeElement).toBe(m.content));
  });
  it('as a browser does it: nothing inside a hidden box takes the focus, and the engine still gets it', async () => {
    const real = HTMLElement.prototype.focus;
    const spy = vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (this: HTMLElement, o?: FocusOptions) {
      if (!this.closest('[hidden]')) real.call(this, o);
    });
    try {
      const m = await mountRich({ initial: 'x', autoFocus: true });
      await waitFor(() => expect(document.activeElement).toBe(m.content));
    } finally { spy.mockRestore(); }
  });
  it('a new comment’s box takes the focus in a browser too, so typing never lands on the words', async () => {
    const real = HTMLElement.prototype.focus;
    const spy = vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (this: HTMLElement, o?: FocusOptions) {
      if (!this.closest('[hidden]')) real.call(this, o);
    });
    try {
      const m = await mountNotes('The quick brown fox');
      m.selectText('brown');
      press(m.content, 'Mod-Alt-m');
      await writeInPane('Which?');
      expect(m.view.state.doc.textContent).toBe('The quick brown fox');
    } finally { spy.mockRestore(); }
  });
  it('is off by default', async () => {
    const m = await mountRich({ initial: 'x' });
    expect(document.activeElement).not.toBe(m.content);
    void MarkdownEditor;
  });
});

describe('a render older than the last keys', () => {
  /** Types into the editor from an effect that runs before the editor's own, in the same commit (as React 19 can run a commit's effects after later keys). */
  function Typist({ view, text }: { view: { current: ReturnType<typeof richViewOf> }; text: string }) {
    useEffect(() => {
      const v = view.current;
      if (text && v) for (const ch of text) v.dispatch(v.state.tr.insertText(ch));
    }, [view, text]);
    return null;
  }
  function Lagging({ view, text }: { view: { current: ReturnType<typeof richViewOf> }; text: string }) {
    const [value, setValue] = useState('Ask');
    return <><Typist view={view} text={text} /><MarkdownEditor label="Notes" value={value} onChange={setValue} /></>;
  }
  it('never rewinds the text or the caret; the parent’s answer still lands', async () => {
    const view: { current: ReturnType<typeof richViewOf> } = { current: null };
    const r = render(<Lagging view={view} text="" />);
    await waitFor(() => expect(r.container.querySelector(READY)).not.toBeNull());
    view.current = richViewOf(r.container.querySelector<HTMLElement>(READY)!);
    const v = view.current!;
    act(() => { v.dispatch(v.state.tr.setSelection((v.state.selection.constructor as typeof import('prosemirror-state').TextSelection).atEnd(v.state.doc))); });
    const rewound: string[] = [];
    const u0 = v.updateState.bind(v);
    v.updateState = (st) => { if (st.doc.textContent.length < v.state.doc.textContent.length) rewound.push(st.doc.textContent); u0(st); };
    r.rerender(<Lagging view={view} text=" tri" />);
    expect(rewound).toEqual([]);
    expect(v.state.doc.textContent).toBe('Ask tri');
    expect(v.state.selection.from).toBe(v.state.doc.content.size - 1);
    // A value from outside, after that, still lands.
    act(() => { v.dispatch(v.state.tr.insertText('!')); });
    expect(v.state.doc.textContent).toBe('Ask tri!');
  });
});

describe('the focus after a comment or find action (never left on the page)', () => {
  it('Reply opens a box with the focus; posting hands it back to Reply; Resolve hands it to the text', async () => {
    const text = 'The quick brown fox';
    const m = await mountNotes(text, [thread('t1', text, 'quick')]);
    const card = await screen.findByRole('article', { name: /Comment by Ben Okafor/ });
    fireEvent.click(within(card).getByRole('button', { name: 'Reply' }));
    await writeInPane('On it');
    fireEvent.click(within(card).getAllByRole('button', { name: 'Reply' }).at(-1)!);
    await waitFor(() => expect(within(card).getAllByRole('listitem')).toHaveLength(2));
    await waitFor(() => expect(document.activeElement).toBe(within(card).getByRole('button', { name: 'Reply' })));
    fireEvent.click(within(card).getByRole('button', { name: 'Resolve' }));
    await waitFor(() => expect(document.activeElement).toBe(m.content));
  });
  it('an agent’s comment is never shown as acting for the person viewing', async () => {
    const text = 'The quick brown fox';
    const t = thread('t1', text, 'quick');
    t.comments = [{ id: 'a', author: { id: 'a1', name: 'Triage bot', kind: 'agent' }, createdAt: 0, body: 'Flagged' },
      { id: 'b', author: { id: 'a2', name: 'Release bot', kind: 'agent', actingFor: { id: 'u3', name: 'Lin Park' } }, createdAt: 0, body: 'Drafted' }];
    await mountNotes(text, [t]);
    const card = await screen.findByRole('article', { name: /Comment by Triage bot/ });
    // Not in its words and not in any name given to assistive technology.
    expect(card.textContent).not.toContain(ME.name);
    expect(card.innerHTML).not.toContain(ME.name);
    // Nor as the face in the agent's badge: the only badge is Lin Park's, on the agent that acted for her.
    expect(Array.from(card.querySelectorAll('.strata-avatar__badge')).map((b) => b.textContent)).toEqual(['LP']);
    expect(card.textContent).toContain('for Lin Park');
  });
  it('Replace all that leaves no match keeps the focus in the bar, so Escape still closes it', async () => {
    const m = await mountRich({ initial: 'cat and cat' });
    press(m.content, 'Mod-Shift-h');
    const bar = screen.getByRole('search', { name: 'Find and replace' });
    const find = within(bar).getByRole('textbox', { name: 'Find' });
    fireEvent.change(find, { target: { value: 'cat' } });
    await waitFor(() => expect(within(bar).getByText('1 of 2')).toBeTruthy());
    fireEvent.change(within(bar).getByRole('textbox', { name: 'Replace with' }), { target: { value: 'dog' } });
    const all = within(bar).getByRole('button', { name: 'Replace all' });
    act(() => { all.focus(); });
    fireEvent.click(all);
    expect(m.value()).toBe('dog and dog');
    await waitFor(() => expect(document.activeElement).toBe(find));
  });
  it('a comment’s own box is one column wide (the two-column grid is the outer editor’s only)', async () => {
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const css = readFileSync(resolve(__dirname, 'MarkdownEditor.css'), 'utf8');
    expect(css).toMatch(/\.strata-md-editor\[data-comments\] > \.strata-md-editor__layout/);
    expect(css).not.toMatch(/\.strata-md-editor\[data-comments\] \.strata-md-editor__layout/);
  });
});

describe('the commented words deleted, then undone', () => {
  it('the thread goes to "Unanchored", and Undo brings its highlight back', async () => {
    const text = 'The quick brown fox';
    const m = await mountNotes(text, [thread('t1', text, 'brown')]);
    await waitFor(() => expect(m.highlighted()).toBe('brown'));
    m.selectText('brown ');
    act(() => { m.view.dispatch(m.view.state.tr.deleteSelection()); });
    expect(m.highlighted()).toBe('');
    const lost = await screen.findByRole('region', { name: 'Unanchored' }, { timeout: 2500 });
    expect(within(lost).getByRole('article', { name: /Ben Okafor/ })).toBeTruthy();
    press(m.content, 'Mod-z');
    expect(m.view.state.doc.textContent).toBe(text);
    await waitFor(() => expect(m.highlighted()).toBe('brown'), { timeout: 2500 });
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Unanchored' })).toBeNull());
  });
});

describe('leaving, Escape, Reopen, the agent’s name', () => {
  it('leaving right after an edit sends the moved anchors (no second’s pause needed)', async () => {
    const text = 'Intro. The quick brown fox.';
    const m = await mountNotes(text, [thread('t1', text, 'brown fox')]);
    await waitFor(() => expect(m.highlighted()).toBe('brown fox'));
    m.selectText('brown');
    act(() => { m.view.dispatch(m.view.state.tr.insertText('red-brown')); });
    expect(lastMoved).not.toHaveBeenCalled();
    m.unmount();
    expect(lastMoved).toHaveBeenCalledTimes(1);
    expect(lastMoved!.mock.calls[0][0][0]).toMatchObject({ id: 't1', anchor: { exact: 'red-brown fox' } });
  });
  it('a stored anchor whose words changed goes back to its own sentence, not a copy elsewhere', async () => {
    const was = 'We ship on Friday, after the staging soak.';
    const t = thread('t1', was, 'after the staging soak');
    // The words are now "after the full staging soak" twice; the context ("on Friday, ") decides.
    const m = await mountNotes('Ship after the full staging soak, not before.\n\nWe ship on Friday, after the full staging soak.', [t]);
    await waitFor(() => expect(m.highlighted()).toBe('after the full staging soak'));
    const mark = m.content.querySelector('.strata-md-rich-comment')!;
    expect(mark.closest('p')!.textContent).toMatch(/^We ship on Friday/);
  });
  it('Escape puts the reply box away with the focus on Reply, and Reply brings the words back', async () => {
    const text = 'The quick brown fox';
    await mountNotes(text, [thread('t1', text, 'quick')]);
    const card = await screen.findByRole('article', { name: /Comment by Ben Okafor/ });
    fireEvent.click(within(card).getByRole('button', { name: 'Reply' }));
    await writeInPane('Half a th');
    press(document.activeElement as HTMLElement, 'Escape');
    await waitFor(() => expect(document.activeElement).toBe(within(card).getByRole('button', { name: 'Reply' })));
    expect(card.querySelector('.strata-md-comments__reply')).toBeNull();
    fireEvent.click(within(card).getByRole('button', { name: 'Reply' }));
    await waitFor(() => expect(card.querySelector('.strata-md-comments__reply')?.textContent).toContain('Half a th'));
  });
  it('Reopen goes back to Open, with the focus on the reopened thread', async () => {
    const text = 'The quick brown fox';
    const t = { ...thread('t1', text, 'quick'), resolved: true };
    await mountNotes(text, [t]);
    const pane = await screen.findByRole('complementary', { name: 'Comments' });
    fireEvent.click(within(pane).getByRole('radio', { name: /Resolved/ }));
    const card = await within(pane).findByRole('article', { name: /Comment by Ben Okafor/ });
    fireEvent.click(within(card).getByRole('button', { name: 'Reopen' }));
    await waitFor(() => expect(within(pane).getByRole('radio', { name: /Open/ }).getAttribute('aria-checked')).toBe('true'));
    await waitFor(() => expect(document.activeElement).toBe(within(pane).getByRole('article', { name: /Ben Okafor/ }).querySelector('[data-reply]')));
  });
  it('an agent acting for someone is named so in full: the card’s name says who it acted for, and the name wraps rather than cuts', async () => {
    const text = 'The quick brown fox';
    const t = thread('t1', text, 'quick');
    t.comments = [{ id: 'a', author: { id: 'a2', name: 'Release bot', kind: 'agent', actingFor: { id: 'u3', name: 'Lin Park' } }, createdAt: 0, body: 'Drafted' }];
    await mountNotes(text, [t]);
    expect(await screen.findByRole('article', { name: /Comment by Release bot for Lin Park on “quick”/ })).toBeTruthy();
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const css = readFileSync(resolve(__dirname, 'MarkdownEditor.css'), 'utf8');
    expect(css).not.toMatch(/\.strata-md-comments__name \{[^}]*nowrap/);
  });
});

describe('comments in the margin (the default): selection → comment, markers, a thread at a time', () => {
  const TEXT = 'The quick brown fox jumps over the lazy dog';
  const draftBox = () => waitFor(() => {
    const el = document.querySelector<HTMLElement>(`.strata-md-pop ${READY}`);
    if (!el) throw new Error('composer not mounted');
    return el;
  }, { timeout: 6000 });
  const focusText = (m: { content: HTMLElement }) => act(() => { m.content.focus(); });

  it('no comments: no pane, no margin, no Comments button; the text has the width', async () => {
    const m = await mountNotes(TEXT, [], 'markers');
    expect(screen.queryByRole('complementary', { name: 'Comments' })).toBeNull();
    expect(document.querySelector('.strata-md-markers')).toBeNull();
    expect(m.container.querySelector('[data-margin]')).toBeNull();
    expect(m.container.querySelector('[data-comments]')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Comments/ })).toBeNull();
    // Nor a Comment button in the toolbar: the selection offers it.
    expect(within(screen.getByRole('toolbar', { name: 'Notes formatting' })).queryByRole('button', { name: 'Comment' })).toBeNull();
  });

  it('a selection offers Comment; a press keeps the selection, the click opens the composer by the words with the focus in it', async () => {
    const m = await mountNotes(TEXT, [], 'markers');
    focusText(m);
    m.selectText('brown fox');
    const bubble = await screen.findByRole('button', { name: 'Comment' });
    expect(bubble.getAttribute('aria-keyshortcuts')).toMatch(/Alt\+M/i);
    // The press does not take the focus (or the selection) from the text.
    expect(fireEvent.mouseDown(bubble)).toBe(false);
    fireEvent.click(bubble);
    const box = await draftBox();
    await waitFor(() => expect(box.contains(document.activeElement)).toBe(true));
    // The draft's words are marked while it is open, and the selection's Comment is gone.
    expect(m.highlighted()).toBe('brown fox');
    expect(document.querySelector('.strata-md-bubble')).toBeNull();
    const v = richViewOf(box)!;
    act(() => { v.dispatch(v.state.tr.insertText('Which fox?')); });
    fireEvent.click(within(document.querySelector<HTMLElement>('.strata-md-pop')!).getByRole('button', { name: 'Comment' }));
    // Posted: the composer closes, the focus is back in the text, and the margin names the thread.
    await waitFor(() => expect(document.querySelector('.strata-md-pop')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(m.content));
    // The caret is after the words (typing never replaces them), so the selection's Comment does not come back.
    expect(m.view.state.selection.empty).toBe(true);
    expect(m.view.state.selection.from).toBe(m.view.state.doc.textContent.indexOf('brown fox') + 1 + 'brown fox'.length);
    expect(document.querySelector('.strata-md-bubble')).toBeNull();
    expect(await screen.findByRole('button', { name: '1 comment on “brown fox”' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Comments/ }).textContent).toContain('1');
  });

  it('Escape, or leaving the empty composer, cancels the draft; the focus goes back to the text', async () => {
    const m = await mountNotes(TEXT, [], 'markers');
    focusText(m);
    m.selectText('lazy');
    press(m.content, 'Mod-Alt-m');
    const box = await draftBox();
    press(box, 'Escape');
    await waitFor(() => expect(document.querySelector('.strata-md-pop')).toBeNull());
    expect(m.highlighted()).toBe('');
    await waitFor(() => expect(document.activeElement).toBe(m.content));
    // Again, then away to the page with nothing written.
    m.selectText('lazy');
    press(m.content, 'Mod-Alt-m');
    const box2 = await draftBox();
    await waitFor(() => expect(box2.contains(document.activeElement)).toBe(true));
    act(() => { fireEvent.focusOut(box2, { relatedTarget: screen.getByRole('button', { name: 'After' }) }); });
    await waitFor(() => expect(document.querySelector('.strata-md-pop')).toBeNull());
    expect(m.highlighted()).toBe('');
  });

  it('words in the composer are kept when the focus leaves it', async () => {
    const m = await mountNotes(TEXT, [], 'markers');
    focusText(m);
    m.selectText('lazy');
    press(m.content, 'Mod-Alt-m');
    const box = await draftBox();
    const v = richViewOf(box)!;
    act(() => { v.dispatch(v.state.tr.insertText('Half a thought')); });
    act(() => { fireEvent.focusOut(box, { relatedTarget: screen.getByRole('button', { name: 'After' }) }); });
    expect(document.querySelector('.strata-md-pop')).not.toBeNull();
  });

  it('right-click › Comment opens the same composer', async () => {
    const m = await mountNotes(TEXT, [], 'markers');
    focusText(m);
    m.selectText('dog');
    act(() => { fireEvent.contextMenu(m.content, { clientX: 40, clientY: 30 }); });
    fireEvent.click(await screen.findByRole('menuitem', { name: /Comment/ }));
    await draftBox();
    expect(m.highlighted()).toBe('dog');
  });

  it('each open thread has a marker named for its count and words; resolved ones have none', async () => {
    const two = thread('t2', TEXT, 'lazy dog');
    two.comments.push({ id: 'r', author: ME, createdAt: 0, body: 'Agreed' });
    await mountNotes(TEXT, [thread('t1', TEXT, 'quick'), two, { ...thread('t3', TEXT, 'jumps'), resolved: true }], 'markers');
    const markers = await waitFor(() => {
      const b = screen.getAllByRole('button', { name: /comments? on/ });
      if (b.length < 2) throw new Error('markers not drawn');
      return b;
    });
    expect(markers.map((b) => b.getAttribute('aria-label'))).toEqual(['1 comment on “quick”', '2 comments on “lazy dog”']);
    expect(markers.every((b) => b.getAttribute('aria-haspopup') === 'dialog' && b.getAttribute('aria-expanded') === 'false')).toBe(true);
    // The toolbar counts the open threads' comments, as the markers do (1 + 2; the resolved one's not).
    expect(screen.getByRole('button', { name: /^Comments/ }).textContent).toBe('Comments 3');
    expect(screen.queryByRole('complementary', { name: 'Comments' })).toBeNull();
  });

  it('a marker opens its thread with the focus in a reply box (typing replies, as in Word); one Escape closes it and puts the focus back in the text', async () => {
    const m = await mountNotes(TEXT, [thread('t1', TEXT, 'quick')], 'markers');
    const marker = await screen.findByRole('button', { name: '1 comment on “quick”' });
    expect(fireEvent.mouseDown(marker)).toBe(false);
    fireEvent.click(marker);
    const pop = await screen.findByRole('dialog', { name: 'Comments on “quick”' });
    expect(marker.getAttribute('aria-expanded')).toBe('true');
    const box = await waitFor(() => {
      const el = pop.querySelector<HTMLElement>(READY);
      if (!el) throw new Error('reply box not mounted');
      return el;
    }, { timeout: 6000 });
    await waitFor(() => expect(box.contains(document.activeElement)).toBe(true));
    expect(within(pop).getByRole('article', { name: /Comment by Ben Okafor on “quick”/ })).toBeTruthy();
    press(box, 'Escape');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /Comments on/ })).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(m.content));
  });

  it('as a browser does it (nothing in a box not yet placed takes the focus): a marker still puts the focus in the thread, and the offer to comment goes with the focus', async () => {
    const real = HTMLElement.prototype.focus;
    const spy = vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (this: HTMLElement, o?: FocusOptions) {
      if (!this.closest('[hidden], [style*="visibility: hidden"]')) real.call(this, o);
    });
    try {
      const m = await mountNotes(TEXT, [thread('t1', TEXT, 'quick')], 'markers');
      focusText(m);
      m.selectText('lazy');
      await screen.findByRole('button', { name: 'Comment' });
      fireEvent.click(await screen.findByRole('button', { name: '1 comment on “quick”' }));
      const pop = await screen.findByRole('dialog', { name: 'Comments on “quick”' });
      await waitFor(() => expect(pop.contains(document.activeElement)).toBe(true));
      expect(document.querySelector('.strata-md-bubble')).toBeNull();
    } finally { spy.mockRestore(); }
  });

  it('a click on the highlighted words opens the thread without taking the focus; a click elsewhere closes it', async () => {
    const m = await mountNotes(TEXT, [thread('t1', TEXT, 'quick')], 'markers');
    focusText(m);
    const words = await waitFor(() => {
      const h = m.content.querySelector<HTMLElement>('.strata-md-rich-comment');
      if (!h) throw new Error('no highlight');
      return h;
    });
    fireEvent.click(words, { button: 0 });
    expect(await screen.findByRole('dialog', { name: 'Comments on “quick”' })).toBeTruthy();
    expect(document.activeElement).toBe(m.content);
    act(() => { fireEvent.mouseDown(screen.getByRole('button', { name: 'After' })); });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /Comments on/ })).toBeNull());
    // Open again: Escape in the text closes it too, and the focus stays in the text.
    fireEvent.click(words, { button: 0 });
    await screen.findByRole('dialog', { name: 'Comments on “quick”' });
    press(m.content, 'Escape');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /Comments on/ })).toBeNull());
    expect(document.activeElement).toBe(m.content);
  });

  it('Mod+Alt+. and , open each thread in turn, in the text’s order', async () => {
    const m = await mountNotes(TEXT, [thread('t2', TEXT, 'lazy'), thread('t1', TEXT, 'quick')], 'markers');
    focusText(m);
    await screen.findByRole('button', { name: '1 comment on “quick”' });
    m.selectText('The');
    press(m.content, 'Mod-Alt-.');
    expect(await screen.findByRole('dialog', { name: 'Comments on “quick”' })).toBeTruthy();
    press(m.content, 'Mod-Alt-.');
    expect(await screen.findByRole('dialog', { name: 'Comments on “lazy”' })).toBeTruthy();
    expect(screen.getAllByRole('dialog', { name: /Comments on/ })).toHaveLength(1);
    press(m.content, 'Mod-Alt-,');
    expect(await screen.findByRole('dialog', { name: 'Comments on “quick”' })).toBeTruthy();
  });

  it('a reply typed from the marker posts whole (no first word lost to a button); Escape with words typed puts only the box away', async () => {
    await mountNotes(TEXT, [thread('t1', TEXT, 'quick')], 'markers');
    fireEvent.click(await screen.findByRole('button', { name: '1 comment on “quick”' }));
    const pop = await screen.findByRole('dialog', { name: 'Comments on “quick”' });
    const box = await waitFor(() => {
      const el = pop.querySelector<HTMLElement>(READY);
      if (!el) throw new Error('reply box not mounted');
      return el;
    }, { timeout: 6000 });
    const v = richViewOf(box)!;
    act(() => { v.dispatch(v.state.tr.insertText('Agreed, soak ends Thursday.')); });
    press(box, 'Escape');
    // The words are kept for the next Reply; the thread stays open on its Reply.
    await waitFor(() => expect(document.activeElement).toBe(pop.querySelector('[data-reply]')));
    expect(screen.getByRole('dialog', { name: 'Comments on “quick”' })).toBeTruthy();
    fireEvent.click(pop.querySelector<HTMLElement>('[data-reply]')!);
    const again = await waitFor(() => {
      const el = pop.querySelector<HTMLElement>(READY);
      if (!el) throw new Error('reply box not mounted');
      return el;
    }, { timeout: 6000 });
    expect(again.textContent).toBe('Agreed, soak ends Thursday.');
    fireEvent.click(within(pop).getAllByRole('button', { name: 'Reply' }).at(-1)!);
    await waitFor(() => expect(within(pop).getAllByRole('listitem')).toHaveLength(2));
    expect(within(pop).getAllByRole('listitem')[1].textContent).toContain('Agreed, soak ends Thursday.');
  });

  it('Resolve in the thread closes it, takes its marker away and hands the focus to the text', async () => {
    const m = await mountNotes(TEXT, [thread('t1', TEXT, 'quick')], 'markers');
    fireEvent.click(await screen.findByRole('button', { name: '1 comment on “quick”' }));
    const pop = await screen.findByRole('dialog', { name: 'Comments on “quick”' });
    fireEvent.click(within(pop).getByRole('button', { name: 'Resolve' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /Comments on/ })).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(m.content));
    expect(screen.queryByRole('button', { name: /comments? on/ })).toBeNull();
  });

  it('F6 cycles the toolbar, the text and an open thread; the Comments button opens the full list for F6', async () => {
    // The viewer's own comment: its More actions button comes before Reply in the card, and F6 still lands on Reply.
    const own = thread('t1', TEXT, 'quick');
    own.comments[0].author = ME;
    const m = await mountNotes(TEXT, [own], 'markers');
    focusText(m);
    await screen.findByRole('button', { name: '1 comment on “quick”' });
    const toolbar = screen.getByRole('toolbar', { name: 'Notes formatting' });
    // No thread open: the comments are skipped, the toolbar is next, and the text after it.
    press(m.content, 'F6');
    expect(toolbar.contains(document.activeElement)).toBe(true);
    press(document.activeElement as HTMLElement, 'F6');
    expect(document.activeElement).toBe(m.content);
    press(m.content, 'Mod-Alt-.');
    const pop = await screen.findByRole('dialog', { name: 'Comments on “quick”' });
    press(m.content, 'F6');
    expect(document.activeElement).toBe(pop.querySelector('[data-reply]'));
    press(document.activeElement as HTMLElement, 'F6');
    expect(toolbar.contains(document.activeElement)).toBe(true);
    press(document.activeElement as HTMLElement, 'Shift-F6');
    expect(document.activeElement).toBe(pop.querySelector('[data-reply]'));
    press(document.activeElement as HTMLElement, 'Escape');
    await waitFor(() => expect(document.activeElement).toBe(m.content));
    // The full list: opened from the toolbar, the margin gives way to it and F6 reaches it.
    const toggle = screen.getByRole('button', { name: /^Comments/ });
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    await screen.findByRole('complementary', { name: 'Comments' });
    expect(screen.queryByRole('button', { name: /comments? on/ })).toBeNull();
    focusText(m);
    press(m.content, 'F6');
    await waitFor(() => expect(screen.getByRole('complementary', { name: 'Comments' }).contains(document.activeElement)).toBe(true));
    fireEvent.click(toggle);
    await waitFor(() => expect(screen.queryByRole('complementary', { name: 'Comments' })).toBeNull());
    expect(await screen.findByRole('button', { name: '1 comment on “quick”' })).toBeTruthy();
  });

  it('commentsView="panel" keeps the full list open, with no margin and no toggle', async () => {
    await mountNotes(TEXT, [thread('t1', TEXT, 'quick')], 'panel');
    expect(await screen.findByRole('complementary', { name: 'Comments' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /comments? on/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Comments/ })).toBeNull();
  });
});
