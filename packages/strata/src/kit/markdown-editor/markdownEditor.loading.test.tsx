// @vitest-environment jsdom
/**
 * The toolbar is drawn from the first paint, while the rich engine is still
 * loading: the same row before and after (so nothing below it moves when the
 * engine arrives), each control that will work once it is in focusable and
 * saying why it waits, the ones a fresh document switches off anyway (Undo)
 * off as they will be. A gate holds the engine's import until the test opens it.
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axeCheck } from '../testing';
import { MarkdownEditor, type MarkdownEditorProps } from './MarkdownEditor';

const gate = vi.hoisted(() => {
  let open!: () => void;
  const opened = new Promise<void>((r) => { open = r; });
  return { opened, open };
});
vi.mock('./rich/engine', async (real) => { await gate.opened; return real(); });

afterEach(() => { cleanup(); });

const rects = () => Object.assign([] as DOMRect[], { item: () => null }) as unknown as DOMRectList;
for (const P of [Element.prototype, Range.prototype] as { getClientRects?: unknown; getBoundingClientRect?: unknown }[]) {
  if (!P.getClientRects) P.getClientRects = rects;
  if (!P.getBoundingClientRect) P.getBoundingClientRect = () => new DOMRect();
}

function Harness(p: Partial<MarkdownEditorProps> & { initial?: string }) {
  const [value, setValue] = useState(p.initial ?? '');
  return (
    <main>
      <MarkdownEditor label="Notes" {...p} value={value} onChange={setValue} />
      <output data-testid="value">{value}</output>
    </main>
  );
}

const READY = '.strata-md-editor__engine:not([hidden]) .ProseMirror';
/** What a keyboard walk over the row presses: the plain buttons that are not toggles, menus or switched off. */
const WALKED = 'button:not(:disabled):not([aria-haspopup]):not([role]):not([aria-pressed]):not([aria-expanded])';
const row = (bar: HTMLElement) => Array.from(bar.querySelectorAll<HTMLButtonElement>('button')).map((b) => ({
  name: b.getAttribute('aria-label') ?? b.textContent,
  off: b.disabled,
  waits: b.getAttribute('aria-disabled') === 'true',
}));
const walked = (bar: HTMLElement) => Array.from(bar.querySelectorAll<HTMLElement>(WALKED)).map((b) => b.getAttribute('aria-label') ?? b.textContent);

describe('the toolbar while the engine loads', () => {
  it('is there from the first paint, waits with a reason, and is the same row once the engine is in', async () => {
    const { container } = render(<Harness initial="read the docs" sourceView />);
    const bar = screen.getByRole('toolbar', { name: 'Notes formatting' });
    expect(container.querySelector(READY)).toBeNull();

    const before = row(bar);
    const bold = screen.getByRole<HTMLButtonElement>('button', { name: 'Bold' });
    expect(bold.disabled).toBe(false);
    expect(bold.getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Undo' }).disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Edit as Markdown' }).getAttribute('aria-disabled')).toBe('true');
    // The reason reaches a screen reader (the tooltip describes the button).
    fireEvent.focus(bold);
    await waitFor(() => expect(document.body.textContent).toContain('Loading the editor'));
    // A press while it waits does nothing.
    fireEvent.click(bold);
    expect(screen.getByTestId('value').textContent).toBe('read the docs');
    const link = screen.getByRole('button', { name: 'Link' });
    expect(link.getAttribute('aria-haspopup')).toBe('dialog');
    expect(link.getAttribute('aria-expanded')).toBe('false');
    const walkedBefore = walked(bar);
    expect(await axeCheck(document.body)).toEqual([]);

    gate.open();
    await waitFor(() => expect(container.querySelector(READY)).not.toBeNull());
    // The same toolbar element, the same controls in the same order; what a walk presses is the same set.
    expect(screen.getByRole('toolbar', { name: 'Notes formatting' })).toBe(bar);
    expect(row(bar).map((r) => r.name)).toEqual(before.map((r) => r.name));
    expect(row(bar).filter((r) => r.waits && r.name !== 'Underline')).toEqual([]);
    expect(walked(bar)).toEqual(walkedBefore);
    expect(walkedBefore.length).toBeGreaterThan(0);
  });
});
