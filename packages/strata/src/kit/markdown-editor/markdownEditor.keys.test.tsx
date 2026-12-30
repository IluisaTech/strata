// @vitest-environment jsdom
/**
 * The rich editor's keyboard contract, walked from `richKeyboard`: every key
 * the map lists has a check here, and a key added to the map without one
 * fails. Keys go through ProseMirror's own keydown handling (jsdom is not an
 * Apple platform, so Mod is Ctrl). Layout-dependent halves (the popover's
 * place, real focus rings) are in the 1280 shots.
 */
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { keyboard as richKeyboard } from './MarkdownEditor.docs';
import { richSelectEnd } from './rich/engine';
import { mountRich, press } from '../testutil/richShell';

const START = 'make this loud';
type M = Awaited<ReturnType<typeof mountRich>>;
const mark = (m: M, key: string, out: string) => { m.selectText('this'); press(m.content, key); expect(m.value()).toBe(out); };

// The keys that need a directory or comments mount with them.
const ME = { id: 'u1', name: 'Ana Ruiz' };
const at = (exact: string) => { const start = START.indexOf(exact); return { exact, prefix: START.slice(0, start), suffix: START.slice(start + exact.length), start, end: start + exact.length }; };
const COMMENTS = {
  threads: [
    { id: 'a', anchor: at('make'), resolved: false, comments: [{ id: 'c1', author: ME, createdAt: 0, body: 'One' }] },
    { id: 'b', anchor: at('loud'), resolved: false, comments: [{ id: 'c2', author: ME, createdAt: 0, body: 'Two' }] },
  ],
  currentUser: ME, onCreate: () => {}, onReply: () => {}, onResolve: () => {}, onReopen: () => {},
};
const PROPS: Record<string, Partial<Parameters<typeof mountRich>[0]>> = {
  '@': { mentions: { search: async (q: string) => [{ kind: 'person' as const, id: 'u1', label: 'Ana Ruiz' }].filter((p) => p.label.toLowerCase().includes(q)) } },
  'Mod-Alt-m': { comments: COMMENTS },
  'Mod-Alt-.': { comments: COMMENTS },
  'Mod-Alt-,': { comments: COMMENTS },
  // The rail (the default): F6 cycles the toolbar, the text and the rail (no outline: one heading or none).
  F6: { comments: COMMENTS },
  'Mod-f': { variant: 'document' },
  'Mod-Shift-Space': { dictation: true },
};

const CHECKS: Record<string, (m: M) => Promise<void> | void> = {
  tab: async (m) => {
    const user = userEvent.setup();
    m.content.focus();
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'After' }));
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(m.content);
    await user.tab({ shift: true });
    expect(screen.getByRole('toolbar', { name: 'Notes formatting' }).contains(document.activeElement)).toBe(true);
  },
  arrows: async () => {
    const user = userEvent.setup();
    const bar = screen.getByRole('toolbar', { name: 'Notes formatting' });
    // Undo and Redo have nothing to do yet: off, and passed over.
    const buttons = Array.from(bar.querySelectorAll('button')).filter((b) => !b.disabled);
    expect(buttons.filter((b) => b.tabIndex === 0)).toHaveLength(1);
    buttons[0].focus();
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(buttons[1]);
    await user.keyboard('{End}');
    expect(document.activeElement).toBe(buttons[buttons.length - 1]);
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(buttons[0]);
    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(buttons[0]);
    expect(buttons.filter((b) => b.tabIndex === 0)).toEqual([buttons[0]]);
  },
  'Alt-F10': (m) => {
    m.content.focus();
    press(m.content, 'Alt-F10');
    expect(screen.getByRole('toolbar', { name: 'Notes formatting' }).contains(document.activeElement)).toBe(true);
    press(document.activeElement as HTMLElement, 'Escape');
    expect(document.activeElement).toBe(m.content);
  },
  'Mod-b': (m) => mark(m, 'Mod-b', 'make **this** loud'),
  'Mod-i': (m) => mark(m, 'Mod-i', 'make _this_ loud'),
  'Mod-Shift-x': (m) => mark(m, 'Mod-Shift-x', 'make ~~this~~ loud'),
  'Mod-e': (m) => mark(m, 'Mod-e', 'make `this` loud'),
  'Mod-u': (m) => {
    m.selectText('this');
    expect(press(m.content, 'Mod-u')).toBe(false); // handled (default prevented): no browser underline
    expect(m.value()).toBe(START);
    const u = screen.getByRole('button', { name: 'Underline' });
    expect(u.getAttribute('aria-disabled')).toBe('true');
    expect(m.container.querySelector('[role="status"]')!.textContent).toBe('Underline isn’t available here. Use bold or italic.');
  },
  'Mod-k': async (m) => {
    m.selectText('this');
    m.content.focus();
    press(m.content, 'Mod-k');
    const form = await screen.findByRole('dialog', { name: 'Add link' });
    expect((screen.getByRole('textbox', { name: 'Text' }) as HTMLInputElement).value).toBe('this');
    const href = screen.getByRole('textbox', { name: 'Link' });
    expect(document.activeElement).toBe(href);
    await userEvent.type(href, 'example.com/x{Enter}');
    await waitFor(() => expect(form.isConnected).toBe(false));
    expect(m.value()).toBe('make [this](https://example.com/x) loud');
    expect(document.activeElement).toBe(m.content);
  },
  'Mod-Alt-0': (m) => { m.select(1); press(m.content, 'Mod-Alt-1'); press(m.content, 'Mod-Alt-0'); expect(m.value()).toBe(START); },
  'Mod-Alt-1': (m) => {
    m.select(1);
    press(m.content, 'Mod-Alt-1'); expect(m.value()).toBe(`# ${START}`);
    press(m.content, 'Mod-Alt-2'); expect(m.value()).toBe(`## ${START}`);
    press(m.content, 'Mod-Alt-3'); expect(m.value()).toBe(`### ${START}`);
  },
  'Mod-Shift-7': (m) => { m.select(1); press(m.content, 'Mod-Shift-7'); expect(m.value()).toBe(`1. ${START}`); },
  'Mod-Shift-8': (m) => { m.select(1); press(m.content, 'Mod-Shift-8'); expect(m.value()).toBe(`- ${START}`); },
  'Mod-Shift-9': (m) => { m.select(1); press(m.content, 'Mod-Shift-9'); expect(m.value()).toBe(`- [ ] ${START}`); },
  'Mod-Alt-Enter': (m) => {
    m.select(1); press(m.content, 'Mod-Shift-9');
    press(m.content, 'Mod-Alt-Enter'); expect(m.value()).toBe(`- [x] ${START}`);
    expect(screen.getByRole('checkbox', { name: START }).getAttribute('aria-checked')).toBe('true');
  },
  'Mod-]': (m) => {
    m.select(1); press(m.content, 'Mod-Shift-8');
    act(() => { richSelectEnd(m.view); });
    press(m.content, 'Enter');
    m.type('two');
    press(m.content, 'Mod-]');
    expect(m.value()).toMatch(/^- make this loud\n {2}- two$/m);
  },
  'Mod-[': (m) => {
    m.select(1); press(m.content, 'Mod-Shift-8');
    press(m.content, 'Mod-[');
    expect(m.value()).toBe(START);
  },
  'Mod-z': (m) => {
    m.select(1);
    m.type('# ');
    expect(m.value()).toBe(`# ${START}`);
    press(m.content, 'Mod-z');
    // Only the autoformat: the typed "# " is back as text (escaped in the Markdown).
    expect(m.view.state.doc.firstChild!.type.name).toBe('paragraph');
    expect(m.view.state.doc.textContent).toBe(`# ${START}`);
  },
  'Mod-Shift-z': (m) => {
    mark(m, 'Mod-b', 'make **this** loud');
    press(m.content, 'Mod-z'); expect(m.value()).toBe(START);
    press(m.content, 'Mod-Shift-z'); expect(m.value()).toBe('make **this** loud');
    press(m.content, 'Mod-z'); press(m.content, 'Mod-y'); expect(m.value()).toBe('make **this** loud');
  },
  'Shift-Enter': (m) => { m.select(5); press(m.content, 'Shift-Enter'); expect(m.value()).toBe('make\\\n this loud'); },
  'Alt-Enter': async (m) => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    act(() => { m.view.dispatch(m.view.state.tr.addMark(6, 10, m.view.state.schema.marks.link.create({ href: 'https://example.com/a' }))); });
    m.select(7);
    press(m.content, 'Alt-Enter');
    expect(open).toHaveBeenCalledWith('https://example.com/a', '_blank', 'noopener,noreferrer');
  },
  'Mod-Shift-v': (m) => {
    m.select(m.view.state.doc.content.size - 1);
    press(m.content, 'Mod-Shift-v');
    act(() => {
      m.view.pasteHTML('<b>bold</b>', { clipboardData: { getData: (t: string) => (t === 'text/plain' ? ' **x**' : '<b>bold</b>'), types: ['text/html', 'text/plain'], files: [] } } as unknown as ClipboardEvent);
    });
    expect(m.value()).toBe(`${START} \\*\\*x\\*\\*`);
  },
  'Mod-Enter': (m) => {
    // No submit here: in a checklist item it ticks (submitting is walked below).
    m.select(1); press(m.content, 'Mod-Shift-9');
    press(m.content, 'Mod-Enter'); expect(m.value()).toBe(`- [x] ${START}`);
    const box = screen.getByRole('checkbox', { name: START });
    expect(box.getAttribute('aria-keyshortcuts')).toBe('Control+Alt+Enter');
    press(m.content, 'Mod-Enter'); expect(m.value()).toBe(`- [ ] ${START}`);
  },
  '@': async (m) => {
    m.select(m.view.state.doc.content.size - 1);
    m.type(' @an');
    await waitFor(() => expect(screen.getByRole('listbox', { name: 'Mention' })).toBeTruthy(), { timeout: 3000 });
    press(m.content, 'Tab');
    expect(m.value()).toBe(`${START} [@Ana Ruiz](iluisa:person/u1) `);
  },
  '/': async (m) => {
    m.select(m.view.state.doc.content.size - 1);
    press(m.content, 'Enter');
    m.type('/div');
    expect(screen.getByRole('listbox', { name: 'Insert' })).toBeTruthy();
    press(m.content, 'Enter');
    expect(m.value()).toBe(`${START}\n\n---`);
  },
  'Shift-F10': (m) => {
    m.selectText('this');
    press(m.content, 'Shift-F10');
    expect(screen.getByRole('menu', { name: 'Text' })).toBeTruthy();
  },
  'Mod-Alt-m': async (m) => {
    m.selectText('this');
    press(m.content, 'Mod-Alt-m');
    expect(await screen.findByRole('group', { name: 'New comment' })).toBeTruthy();
  },
  'Mod-Alt-.': (m) => {
    m.select(7);
    press(m.content, 'Mod-Alt-.');
    expect(m.content.querySelector('[data-active]')?.textContent).toBe('make');
    press(m.content, 'Mod-Alt-.');
    expect(m.content.querySelector('[data-active]')?.textContent).toBe('loud');
  },
  'Mod-Alt-,': (m) => {
    m.select(7);
    press(m.content, 'Mod-Alt-,');
    expect(m.content.querySelector('[data-active]')?.textContent).toBe('loud');
  },
  F6: async (m) => {
    // The rail's chunk replaces its placeholder: read it once the cards are in.
    const rail = await waitFor(() => {
      const el = screen.getByRole('complementary', { name: 'Comments' });
      if (!el.querySelector('[data-rail-card]')) throw new Error('rail not loaded');
      return el;
    }, { timeout: 6000 });
    act(() => { m.content.focus(); });
    press(m.content, 'F6');
    expect(rail.contains(document.activeElement)).toBe(true);
    press(document.activeElement as HTMLElement, 'F6');
    expect(screen.getByRole('toolbar').contains(document.activeElement)).toBe(true);
    press(document.activeElement as HTMLElement, 'F6');
    expect(document.activeElement).toBe(m.content);
    // Back: the toolbar, then round to the rail.
    press(m.content, 'Shift-F6');
    expect(screen.getByRole('toolbar').contains(document.activeElement)).toBe(true);
    press(document.activeElement as HTMLElement, 'Shift-F6');
    expect(rail.contains(document.activeElement)).toBe(true);
  },
  'Mod-Shift-h': (m) => {
    press(m.content, 'Mod-Shift-h');
    expect(screen.getByRole('search', { name: 'Find and replace' })).toBeTruthy();
  },
  'Mod-f': (m) => {
    press(m.content, 'Mod-f');
    expect(screen.getByRole('search', { name: 'Find and replace' })).toBeTruthy();
  },
  Enter: (m) => {
    // A code block: Enter on its empty last line leaves it, the empty line gone.
    m.select(m.view.state.doc.content.size - 1);
    press(m.content, 'Enter');
    m.type('```');
    expect(m.view.state.selection.$from.parent.type.name).toBe('code_block');
    m.type('x');
    press(m.content, 'Enter');
    expect(m.view.state.selection.$from.parent.type.name).toBe('code_block');
    press(m.content, 'Enter');
    expect(m.view.state.selection.$from.parent.type.name).toBe('paragraph');
    m.type('after');
    expect(m.value()).toBe(`${START}\n\n\`\`\`\nx\n\`\`\`\n\nafter`);
  },
  'Mod-Shift-Space': async (m) => {
    // The editor neither takes nor stops the key: it reaches the app's listener on the document.
    const seen = vi.fn();
    document.addEventListener('keydown', seen);
    const passed = press(m.content, 'Mod-Shift-Space');
    document.removeEventListener('keydown', seen);
    expect(seen).toHaveBeenCalledTimes(1);
    expect(passed).toBe(true);
    expect(m.value()).toBe(START);
    press(m.content, 'Mod-/');
    const help = await screen.findByRole('dialog', { name: 'Keyboard shortcuts' });
    expect(help.textContent).toContain('Dictate');
  },
  'Mod-/': async (m) => {
    press(m.content, 'Mod-/');
    expect(await screen.findByRole('dialog', { name: 'Keyboard shortcuts' })).toBeTruthy();
  },
  esc: async (m) => {
    m.selectText('this');
    m.content.focus();
    press(m.content, 'Mod-k');
    await screen.findByRole('dialog', { name: 'Add link' });
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(m.value()).toBe(START);
    expect(document.activeElement).toBe(m.content);
  },
};

describe('keyboard contract (richKeyboard)', () => {
  it('every key in the map has a check', () => {
    expect(richKeyboard.map((k) => k.keys).filter((k) => !CHECKS[k])).toEqual([]);
  });
  for (const k of richKeyboard) {
    it(`${k.keys}: ${k.does}`, async () => {
      const m = await mountRich({ initial: START, ...PROPS[k.keys] });
      await CHECKS[k.keys](m);
    });
  }
  it('Mod-f in a field is the browser\'s: no find bar', async () => {
    const m = await mountRich({ initial: START });
    press(m.content, 'Mod-f');
    expect(screen.queryByRole('search')).toBeNull();
  });
  it('Mod-Enter and ArrowDown leave a code block the document ends with', async () => {
    const m = await mountRich({ initial: '```\ncode\n```' });
    m.select(m.view.state.doc.content.size - 1);
    press(m.content, 'ArrowDown');
    expect(m.view.state.selection.$from.parent.type.name).toBe('paragraph');
    m.select(2);
    press(m.content, 'Mod-Enter');
    expect(m.view.state.selection.$from.parent.type.name).toBe('paragraph');
  });
  it('Mod-Enter outside a checklist, with no submit, does nothing', async () => {
    const m = await mountRich({ initial: START });
    m.select(1);
    press(m.content, 'Mod-Enter');
    expect(m.value()).toBe(START);
  });
  it('Mod-Enter submits when onSubmit is given', async () => {
    const onSubmit = vi.fn();
    const m = await mountRich({ initial: START, onSubmit });
    press(m.content, 'Mod-Enter');
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(m.value()).toBe(START);
  });
  it('the link card is reached by Tab from the link, Escape returns', async () => {
    const m = await mountRich({ initial: 'see [the docs](https://example.com/d) now' });
    m.content.focus();
    m.selectText('docs');
    act(() => { m.content.dispatchEvent(new FocusEvent('focus')); });
    const card = await screen.findByRole('group', { name: 'Link' });
    expect(card.textContent).toContain('https://example.com/d');
    press(m.content, 'Tab');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open link' }));
    press(document.activeElement as HTMLElement, 'Tab');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit link' }));
    press(document.activeElement as HTMLElement, 'Escape');
    expect(document.activeElement).toBe(m.content);
  });
});
