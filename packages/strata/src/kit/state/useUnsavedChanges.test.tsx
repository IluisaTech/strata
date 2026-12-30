// @vitest-environment jsdom
/**
 * useUnsavedChanges: beforeunload only while dirty, the kit's leave question
 * for a link within this document and for `confirmLeave()`, one dialog for two
 * asks, `release()`, and a router adapter's `useBlocker`.
 */
import { useState } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DialogHost } from '../Dialog';
import { KitProvider, KIT_DEFAULTS } from '../KitProvider';
import { __resetDialogsForTests } from '../testing';
import type { KitRouter } from './adapters';
import { leaveQuestion, useUnsavedChanges } from './useUnsavedChanges';

let leave: ReturnType<typeof useUnsavedChanges> | null = null;
function Editor({ initial = 0, onNav }: { initial?: number; onNav?: () => void }) {
  const [count, setCount] = useState(initial);
  leave = useUnsavedChanges(count > 0, { count });
  return (
    <>
      <button type="button" onClick={() => setCount((c) => c + 1)}>Edit</button>
      <button type="button" onClick={() => setCount(0)}>Save</button>
      <a href="#/elsewhere">Elsewhere</a>
      <a href="#/elsewhere" target="_blank">New tab</a>
      {/* A nav item that routes itself, as an app's sidebar does. */}
      <a href="#/routed" onClick={(e) => { e.preventDefault(); onNav?.(); }}>Routed</a>
      <DialogHost />
    </>
  );
}

const unload = () => {
  const e = new Event('beforeunload', { cancelable: true }) as BeforeUnloadEvent;
  window.dispatchEvent(e);
  return e.defaultPrevented;
};

beforeEach(() => { window.history.replaceState(null, '', '/edit'); leave = null; });
afterEach(() => { cleanup(); __resetDialogsForTests(); vi.restoreAllMocks(); window.history.replaceState(null, '', '/'); });

describe('useUnsavedChanges', () => {
  it('the question names the count and puts focus on Stay', () => {
    expect(leaveQuestion(3)).toMatchObject({ title: 'Discard 3 changes?', confirmLabel: 'Discard and leave', cancelLabel: 'Stay', tone: 'danger', focusCancel: true });
    expect(leaveQuestion(1).title).toBe('Discard 1 change?');
    expect(leaveQuestion(1).body).toBe('It is not applied. Leaving discards it.');
  });

  it('planted regression: beforeunload is held only while dirty', async () => {
    render(<Editor />);
    expect(unload()).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(unload()).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(unload()).toBe(false);
  });

  it('a link within this page asks; Stay keeps the page', async () => {
    render(<Editor initial={2} />);
    await userEvent.click(screen.getByRole('link', { name: 'Elsewhere' }));
    const dialog = await screen.findByRole('dialog', { name: 'Discard 2 changes?' });
    await waitFor(() => expect(document.activeElement?.textContent).toBe('Stay'));
    await userEvent.click(screen.getByRole('button', { name: 'Stay' }));
    await waitFor(() => expect(dialog.isConnected).toBe(false));
    expect(window.location.hash).toBe('');
  });

  it('Discard and leave follows the link', async () => {
    render(<Editor initial={2} />);
    await userEvent.click(screen.getByRole('link', { name: 'Elsewhere' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Discard and leave' }));
    await waitFor(() => expect(window.location.hash).toBe('#/elsewhere'));
  });

  it('planted regression: a link with its own router push waits for the answer', async () => {
    const onNav = vi.fn();
    render(<Editor initial={1} onNav={onNav} />);
    await userEvent.click(screen.getByRole('link', { name: 'Routed' }));
    await screen.findByRole('dialog', { name: 'Discard 1 change?' });
    expect(onNav).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Discard and leave' }));
    await waitFor(() => expect(onNav).toHaveBeenCalledTimes(1));
  });

  it('a link to a new tab is not held', async () => {
    render(<Editor initial={2} />);
    const link = screen.getByRole('link', { name: 'New tab' });
    const ev = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
    link.dispatchEvent(ev);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('two asks at once share one dialog', async () => {
    render(<Editor initial={1} />);
    const a = leave!.confirmLeave();
    const b = leave!.confirmLeave();
    await screen.findByRole('dialog', { name: 'Discard 1 change?' });
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Discard and leave' }));
    expect(await a).toBe(true);
    expect(await b).toBe(true);
  });

  it('clean: confirmLeave resolves at once; release lets the next leave through', async () => {
    render(<Editor />);
    expect(await leave!.confirmLeave()).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    leave!.release();
    expect(await leave!.confirmLeave()).toBe(true);
    expect(unload()).toBe(false);
  });

  it('a router adapter\'s useBlocker is called with the hold and the question', async () => {
    const useBlocker = vi.fn();
    const router: KitRouter = { useSearch: () => ({ search: '', setSearch: () => {} }), useBlocker };
    render(<KitProvider value={{ ...KIT_DEFAULTS, router }}><Editor initial={1} /></KitProvider>);
    const [when, ask] = useBlocker.mock.calls.at(-1)!;
    expect(when).toBe(true);
    const answer = ask();
    await userEvent.click(await screen.findByRole('button', { name: 'Stay' }));
    expect(await answer).toBe(false);
  });
});
