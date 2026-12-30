// @vitest-environment jsdom
/**
 * The controlled `ContextMenu` opened in code at a point, the one-level submenu
 * (`MenuAction.items`) and the checkbox row (`MenuAction.checked`), for surfaces
 * that read their own right-clicks (the Markdown editor).
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import { useState } from 'react';
import axe from 'axe-core';
import { ContextMenu, type MenuEntry } from './Menu';

afterEach(cleanup);

function Host({ items, at: start = { x: 40, y: 50 } }: { items: MenuEntry[]; at?: { x: number; y: number } | null }) {
  const [at, setAt] = useState(start);
  return (
    <>
      <button type="button" onClick={() => setAt({ x: 40, y: 50 })}>Surface</button>
      <ContextMenu at={at} items={items} onClose={() => setAt(null)} aria-label="Text options" />
    </>
  );
}

const items = (fn = vi.fn()): MenuEntry[] => [
  { label: 'Cut', onSelect: () => fn('cut'), shortcut: 'mod+x' },
  { label: 'Style', onSelect: () => fn('style-row'), items: [
    { label: 'Text', onSelect: () => fn('text'), checked: true },
    { label: 'Heading 1', onSelect: () => fn('h1'), checked: false },
  ] },
  'separator',
  { label: 'Bold', onSelect: () => fn('bold'), checked: false },
];

it('opens at the point, focuses its first row, is named, and closes with null', async () => {
  const { rerender } = render(<ContextMenu at={{ x: 40, y: 50 }} items={items()} onClose={() => {}} aria-label="Text options" />);
  const menu = screen.getByRole('menu', { name: 'Text options' });
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: /Cut/ })));
  const panel = menu.closest('[data-context-menu]') as HTMLElement;
  expect(panel.style.left).toBe('40px');
  expect(panel.style.top).toBe('50px');
  rerender(<ContextMenu at={null} items={items()} onClose={() => {}} />);
  expect(screen.queryByRole('menu')).toBeNull();
});

it('clamps to the viewport near the right and bottom edges', () => {
  const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 200, height: 120, left: 0, top: 0, right: 200, bottom: 120, x: 0, y: 0, toJSON() {} } as DOMRect);
  render(<ContextMenu at={{ x: window.innerWidth - 10, y: window.innerHeight - 10 }} items={items()} onClose={() => {}} />);
  const panel = document.querySelector('[data-context-menu]') as HTMLElement;
  expect(panel.style.left).toBe(`${window.innerWidth - 208}px`);
  expect(panel.style.top).toBe(`${window.innerHeight - 128}px`);
  rect.mockRestore();
});

it('a pick closes the menu before the action runs; Escape and a press outside close it', async () => {
  const fn = vi.fn();
  const onClose = vi.fn();
  const { rerender } = render(<ContextMenu at={{ x: 1, y: 1 }} items={items(fn)} onClose={onClose} />);
  await userEvent.click(screen.getByRole('menuitem', { name: /Cut/ }));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(fn).toHaveBeenCalledWith('cut');
  rerender(<ContextMenu at={{ x: 2, y: 2 }} items={items(fn)} onClose={onClose} />);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(onClose).toHaveBeenCalledTimes(2);
  fireEvent.pointerDown(document.body);
  expect(onClose).toHaveBeenCalledTimes(3);
});

it('a submenu row opens with → onto its first row; ← closes it back onto the row and the menu stays open', async () => {
  const fn = vi.fn();
  render(<Host items={items(fn)} />);
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: /Cut/ })));
  await userEvent.keyboard('{ArrowDown}');
  const row = screen.getByRole('menuitem', { name: 'Style' });
  expect(document.activeElement).toBe(row);
  expect(row).toHaveAttribute('aria-haspopup', 'menu');
  expect(row).toHaveAttribute('aria-expanded', 'false');
  await userEvent.keyboard('{ArrowRight}');
  expect(row).toHaveAttribute('aria-expanded', 'true');
  const sub = screen.getByRole('menu', { name: 'Style' });
  expect(row).toHaveAttribute('aria-controls', sub.closest('[data-submenu]')!.id);
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('menuitemcheckbox', { name: 'Text' })));
  expect(screen.getByRole('menuitemcheckbox', { name: 'Text' })).toHaveAttribute('aria-checked', 'true');
  // The arrows stay in the submenu, wrapping there.
  await userEvent.keyboard('{ArrowDown}');
  expect(document.activeElement).toBe(screen.getByRole('menuitemcheckbox', { name: 'Heading 1' }));
  await userEvent.keyboard('{ArrowDown}');
  expect(document.activeElement).toBe(screen.getByRole('menuitemcheckbox', { name: 'Text' }));
  await userEvent.keyboard('{ArrowLeft}');
  expect(screen.queryByRole('menu', { name: 'Style' })).toBeNull();
  expect(document.activeElement).toBe(row);
  expect(screen.getByRole('menu', { name: 'Text options' })).toBeInTheDocument();
  // Escape in the submenu closes the submenu only.
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('menuitemcheckbox', { name: 'Text' })));
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('menu', { name: 'Style' })).toBeNull();
  expect(screen.getByRole('menu', { name: 'Text options' })).toBeInTheDocument();
  expect(document.activeElement).toBe(row);
  expect(fn).not.toHaveBeenCalled();
});

it('a pick in the submenu runs it and closes the whole menu; a press in the submenu is not a press outside', async () => {
  const fn = vi.fn();
  render(<Host items={items(fn)} />);
  await userEvent.click(screen.getByRole('menuitem', { name: 'Style' }));
  const h1 = screen.getByRole('menuitemcheckbox', { name: 'Heading 1' });
  fireEvent.pointerDown(h1);
  expect(screen.getByRole('menu', { name: 'Text options' })).toBeInTheDocument();
  await userEvent.click(h1);
  expect(fn).toHaveBeenCalledWith('h1');
  expect(screen.queryByRole('menu')).toBeNull();
});

it('a checkbox row in the menu itself reads its state and runs on a pick', async () => {
  const fn = vi.fn();
  render(<Host items={items(fn)} />);
  const bold = screen.getByRole('menuitemcheckbox', { name: 'Bold' });
  expect(bold).toHaveAttribute('aria-checked', 'false');
  await userEvent.click(bold);
  expect(fn).toHaveBeenCalledWith('bold');
});

it('the pointer resting on a submenu row opens it without taking focus; → then moves focus in; leaving for another row closes it', async () => {
  const fn = vi.fn();
  render(<Host items={items(fn)} />);
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: /Cut/ })));
  const row = screen.getByRole('menuitem', { name: 'Style' });
  await userEvent.hover(row);
  await waitFor(() => expect(row).toHaveAttribute('aria-expanded', 'true'));
  expect(screen.getByRole('menu', { name: 'Style' })).toBeInTheDocument();
  // Focus stayed where it was (Cut): hover shows, it does not move the keyboard.
  expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: /Cut/ }));
  // A click on the row the pointer already opened keeps it open.
  await userEvent.click(row);
  expect(row).toHaveAttribute('aria-expanded', 'true');
  // Keyboard parity: → on the row moves focus onto the submenu's first row.
  row.focus();
  await userEvent.keyboard('{ArrowRight}');
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('menuitemcheckbox', { name: 'Text' })));
  // Into the submenu and a pick there.
  await userEvent.hover(screen.getByRole('menuitemcheckbox', { name: 'Heading 1' }));
  expect(row).toHaveAttribute('aria-expanded', 'true');
  await userEvent.unhover(screen.getByRole('menuitemcheckbox', { name: 'Heading 1' }));
  await userEvent.hover(screen.getByRole('menuitemcheckbox', { name: 'Bold' }));
  await waitFor(() => expect(screen.queryByRole('menu', { name: 'Style' })).toBeNull());
  expect(screen.getByRole('menu', { name: 'Text options' })).toBeInTheDocument();
  expect(fn).not.toHaveBeenCalled();
});

it('a touch on a submenu row does not open it by hover; its tap toggles it', async () => {
  render(<Host items={items()} />);
  const row = screen.getByRole('menuitem', { name: 'Style' });
  fireEvent.pointerOver(row, { pointerType: 'touch' });
  await new Promise((r) => setTimeout(r, 200));
  expect(row).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(row);
  expect(row).toHaveAttribute('aria-expanded', 'true');
  fireEvent.click(row);
  expect(row).toHaveAttribute('aria-expanded', 'false');
});

it('has no axe violations with the submenu open', async () => {
  render(<Host items={items()} />);
  await userEvent.click(screen.getByRole('menuitem', { name: 'Style' }));
  const res = await axe.run(document.body, { rules: { region: { enabled: false }, 'color-contrast': { enabled: false } } });
  expect(res.violations.map(v => v.id)).toEqual([]);
});
