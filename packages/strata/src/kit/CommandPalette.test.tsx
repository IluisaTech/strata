// @vitest-environment jsdom
/**
 * CommandPalette shell: a modal combobox over a grouped listbox, with async
 * sources that abort, and the keyboard contract from its docs.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CommandPalette, filterItems, useCommandPaletteShortcut, type CommandItem, type CommandSource } from './CommandPalette';
import { doc, keyboard } from './CommandPalette.docs';
import { axeCheck } from './testing';

afterEach(cleanup);

const PAGES: CommandItem[] = [
  { id: 'home', label: 'Home' },
  { id: 'repos', label: 'Repositories', keywords: ['code', 'git'] },
  { id: 'billing', label: 'Billing', sublabel: 'Settings', disabledReason: 'Only owners can open billing' },
  { id: 'runs', label: 'Runs', shortcut: 'g r' },
];

function Harness({ sources, onRun = () => {} }: { sources: CommandSource[]; onRun?: (i: CommandItem, h: { newTab: boolean }) => void }) {
  const [open, setOpen] = useState(false);
  useCommandPaletteShortcut('mod+k', () => setOpen(true));
  return (
    <>
      <main><button type="button">Page button</button></main>
      <CommandPalette open={open} onOpenChange={setOpen} sources={sources} onRun={onRun} />
    </>
  );
}

const pages: CommandSource = { id: 'pages', heading: 'Pages', search: (q) => filterItems(PAGES, q) };
const input = () => screen.getByRole('combobox');
const activeOption = () => {
  const id = input().getAttribute('aria-activedescendant');
  return id ? document.getElementById(id) : null;
};

async function openIt(user: ReturnType<typeof userEvent.setup>) {
  screen.getByRole('button', { name: 'Page button' }).focus();
  await user.keyboard('{Control>}k{/Control}');
  await screen.findByRole('dialog');
}

describe('filterItems', () => {
  it('matches every word in label, sublabel or keywords, label prefix first', () => {
    expect(filterItems(PAGES, 'git').map((i) => i.id)).toEqual(['repos']);
    expect(filterItems(PAGES, 'r').map((i) => i.id)).toEqual(['repos', 'runs']);
    expect(filterItems(PAGES, 'set').map((i) => i.id)).toEqual(['billing']); // the sublabel counts, after label matches
    expect(filterItems([{ id: 'c', label: 'Café' }], 'cafe').map((i) => i.id)).toEqual(['c']);
    expect(filterItems(PAGES, '')).toBe(PAGES);
  });
});

describe('CommandPalette', () => {
  it('opens on Mod+K as a modal dialog with focus in the box; the page behind is inert', async () => {
    const user = userEvent.setup();
    render(<Harness sources={[pages]} />);
    await openIt(user);
    const dialog = screen.getByRole('dialog', { name: 'Command palette' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(document.activeElement).toBe(input());
    expect(document.querySelector('main')!.closest('[inert]')).toBeTruthy();
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(4));
    expect(await axeCheck(document.body)).toEqual([]);
  });
  it('is a combobox over a grouped listbox with the active row as activedescendant', async () => {
    const user = userEvent.setup();
    render(<Harness sources={[pages]} />);
    await openIt(user);
    await waitFor(() => expect(activeOption()?.textContent).toContain('Home'));
    const box = input();
    expect(box.getAttribute('aria-expanded')).toBe('true');
    expect(box.getAttribute('aria-autocomplete')).toBe('list');
    const list = document.getElementById(box.getAttribute('aria-controls')!)!;
    expect(list.getAttribute('role')).toBe('listbox');
    expect(within(list).getByRole('group', { name: 'Pages' })).toBeTruthy();
    expect(activeOption()!.getAttribute('aria-selected')).toBe('true');
    const billing = screen.getByRole('option', { name: 'Billing Settings' });
    expect(billing.getAttribute('aria-disabled')).toBe('true');
    expect(document.getElementById(billing.getAttribute('aria-describedby')!.split(' ')[0])!.textContent).toBe('Only owners can open billing');
  });
  it('runs the active row on Enter and in a new tab on Mod+Enter; a disabled row does not run', async () => {
    const user = userEvent.setup();
    const onRun = vi.fn();
    render(<Harness sources={[pages]} onRun={onRun} />);
    await openIt(user);
    await user.type(input(), 'repo');
    await waitFor(() => expect(activeOption()?.textContent).toContain('Repositories'));
    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(onRun).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'repos' }), { newTab: true, source: 'pages' });
    expect(screen.queryByRole('dialog')).toBeNull();
    await openIt(user);
    await user.type(input(), 'billing');
    await waitFor(() => expect(activeOption()?.textContent).toContain('Billing'));
    await user.keyboard('{Enter}');
    expect(onRun).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
  it('aborts the older search when the text changes, and keeps the active row while results stream', async () => {
    const user = userEvent.setup();
    const signals: AbortSignal[] = [];
    let release: (rows: CommandItem[]) => void = () => {};
    const slow: CommandSource = {
      id: 'repos', heading: 'Repositories',
      search: (_q, signal) => { signals.push(signal); return new Promise((res) => { release = res; }); },
    };
    render(<Harness sources={[pages, slow]} />);
    await openIt(user);
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(4));
    expect(within(screen.getByRole('dialog')).getByRole('status').textContent).toBe('Searching…');
    await user.keyboard('{ArrowDown}');
    expect(activeOption()!.textContent).toContain('Repositories');
    await act(async () => { release([{ id: 'r1', label: 'api-gateway' }]); });
    expect(activeOption()!.textContent).toContain('Repositories'); // the same row, not the first
    expect(within(screen.getByRole('dialog')).getByRole('status').textContent).toBe('5 results');
    await user.type(input(), 'x');
    expect(signals[0].aborted).toBe(true);
    expect(signals[signals.length - 1].aborted).toBe(false);
  });
  it('says when a source fails, and other groups stay', async () => {
    const user = userEvent.setup();
    const broken: CommandSource = { id: 'b', heading: 'Issues', search: () => Promise.reject(new Error('503')) };
    render(<Harness sources={[pages, broken]} />);
    await openIt(user);
    expect(await screen.findByText('Issues could not be searched.')).toBeTruthy();
    expect(screen.getAllByRole('option')).toHaveLength(4);
  });
  it('ignores Enter while an input method composes', async () => {
    const user = userEvent.setup();
    const onRun = vi.fn();
    render(<Harness sources={[pages]} onRun={onRun} />);
    await openIt(user);
    await waitFor(() => expect(activeOption()).toBeTruthy());
    fireEvent.keyDown(input(), { key: 'Enter', isComposing: true });
    expect(onRun).not.toHaveBeenCalled();
  });
  it('returns focus to where it was on close', async () => {
    const user = userEvent.setup();
    render(<Harness sources={[pages]} />);
    await openIt(user);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Page button' })));
  });
});

describe('keyboard contract (CommandPalette.docs keyboard)', () => {
  it('walks every key in the map', async () => {
    const user = userEvent.setup();
    const onRun = vi.fn();
    render(<Harness sources={[pages]} onRun={onRun} />);
    const label = () => activeOption()?.textContent ?? '';
    for (const { keys } of keyboard) {
      switch (keys) {
        case 'mod+k':
          await openIt(user);
          await waitFor(() => expect(label()).toContain('Home'));
          break;
        case 'down':
          await user.keyboard('{ArrowDown}');
          expect(label()).toContain('Repositories');
          break;
        case 'up':
          await user.keyboard('{ArrowUp}{ArrowUp}');
          expect(label()).toContain('Runs'); // wrapped
          break;
        case 'home':
          await user.keyboard('{Home}');
          expect(label()).toContain('Home');
          break;
        case 'end':
          await user.keyboard('{End}');
          expect(label()).toContain('Runs');
          break;
        case 'enter':
          await user.keyboard('{Enter}');
          expect(onRun).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'runs' }), { newTab: false, source: 'pages' });
          await openIt(user);
          await waitFor(() => expect(label()).toContain('Home'));
          break;
        case 'mod+enter':
          await user.keyboard('{Control>}{Enter}{/Control}');
          expect(onRun).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'home' }), { newTab: true, source: 'pages' });
          await openIt(user);
          break;
        case 'esc':
          await user.type(input(), 'run');
          await user.keyboard('{Escape}');
          expect((input() as HTMLInputElement).value).toBe('');
          expect(screen.getByRole('dialog')).toBeTruthy();
          break;
        case 'tab':
          await user.tab();
          expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
          await user.tab({ shift: true });
          expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
          await user.keyboard('{Escape}');
          expect(screen.queryByRole('dialog')).toBeNull();
          break;
        default:
          throw new Error(`unwalked key ${keys}`);
      }
    }
  });
});

describe('planted regressions', () => {
  /** The checks: the box names its active row; the page behind is inert. */
  const pointsAtRow = () => { const o = activeOption(); return !!o && o.getAttribute('role') === 'option'; };
  const pageInert = () => !!document.querySelector('main')?.closest('[inert]');

  it('a box that loses aria-activedescendant is caught', async () => {
    const user = userEvent.setup();
    render(<Harness sources={[pages]} />);
    await openIt(user);
    await waitFor(() => expect(pointsAtRow()).toBe(true));
    input().removeAttribute('aria-activedescendant');
    expect(pointsAtRow()).toBe(false);
  });
  it('a page left live behind the palette is caught', async () => {
    const user = userEvent.setup();
    render(<Harness sources={[pages]} />);
    await openIt(user);
    expect(pageInert()).toBe(true);
    document.querySelector('main')!.closest('[inert]')!.removeAttribute('inert');
    expect(pageInert()).toBe(false);
  });
});

describe('a disabled row', () => {
  /** The reason is set apart from the sublabel: its own ink, a glyph, its own line. */
  const apart = (css: string) => {
    const rule = (sel: string) => {
      const at = css.indexOf(`\n${sel} {`);
      return at < 0 ? '' : css.slice(at, css.indexOf('}', at));
    };
    const reason = rule('.strata-palette__reason');
    const sub = rule('.strata-palette__option[aria-disabled="true"] .strata-palette__sublabel');
    const colour = (r: string) => /color: ([^;]+);/.exec(r)?.[1];
    return !!colour(reason) && !!colour(sub) && colour(reason) !== colour(sub) && /display: flex/.test(reason);
  };
  const css = readFileSync(join(__dirname, 'CommandPalette.css'), 'utf8');

  it('draws its reason behind a lock, apart from the sublabel, and reads only the words', async () => {
    const user = userEvent.setup();
    render(<Harness sources={[pages]} />);
    await openIt(user);
    const billing = await screen.findByRole('option', { name: 'Billing Settings' });
    const reason = document.getElementById(billing.getAttribute('aria-describedby')!.split(' ')[0])!;
    expect(reason.className).toBe('strata-palette__reason');
    expect(reason.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
    expect(reason.textContent).toBe('Only owners can open billing');
    expect(apart(css)).toBe(true);
  });
  it('a reason drawn like a subtitle is caught', () => {
    expect(apart(css.replace('margin-top: .125rem; color: var(--fg);', 'margin-top: .125rem; color: var(--fg-faint);'))).toBe(false);
  });
});

describe('CommandPalette docs', () => {
  it('covers the export', () => { expect(doc.components).toEqual(['CommandPalette', 'filterItems']); });
});
