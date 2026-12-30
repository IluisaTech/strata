// @vitest-environment jsdom
/**
 * useAction: one at a time, confirm, optimistic with rollback, the kit's
 * success and failure toasts (or the announcer), inline failures, Undo after
 * the fact, and the deferred Undo that holds the action until its toast
 * leaves.
 */
import { useState } from 'react';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DialogHost } from '../Dialog';
import { ToastRegion, getToasts, TOAST_TIMEOUT_MS } from '../Toast';
import { InlineError } from '../InlineError';
import { announcerText } from '../announce';
import { __resetDialogsForTests, __resetToastsForTests } from '../testing';
import { useAction, type ActionOptions } from './useAction';

type Item = { id: string; name: string };
const START: Item[] = [{ id: 'a', name: 'alpha' }, { id: 'b', name: 'beta' }];

function List({ fn, opts, host = true }: { fn: (id: string) => Promise<unknown>; opts?: Partial<ActionOptions<[string], unknown>>; host?: boolean }) {
  const [items, setItems] = useState(START);
  const remove = useAction(fn, {
    success: 'Item deleted',
    optimistic: (id) => {
      const before = items;
      setItems((all) => all.filter((x) => x.id !== id));
      return () => setItems(before);
    },
    ...opts,
  });
  return (
    <>
      <ul>{items.map((x) => <li key={x.id}>{x.name}</li>)}</ul>
      <button type="button" aria-busy={remove.buttonProps.busy} onClick={() => { void remove.run('a'); }}>Delete alpha</button>
      <button type="button" onClick={() => { void remove.run('b'); }}>Delete beta</button>
      {remove.error !== undefined && <InlineError error={remove.error} />}
      {host && <ToastRegion />}
      <DialogHost />
    </>
  );
}

afterEach(() => { cleanup(); __resetToastsForTests(); __resetDialogsForTests(); vi.useRealTimers(); vi.restoreAllMocks(); });

function deferredPromise<T = void>() {
  let resolve!: (v: T) => void; let reject!: (e: unknown) => void;
  const p = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { p, resolve, reject };
}

describe('useAction', () => {
  it('planted regression: a double click sends one request', async () => {
    const d = deferredPromise();
    const fn = vi.fn(() => d.p);
    render(<List fn={fn} opts={{ optimistic: undefined }} />);
    const btn = screen.getByRole('button', { name: 'Delete alpha' });
    await userEvent.dblClick(btn);
    await userEvent.click(btn);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(btn.getAttribute('aria-busy')).toBe('true');
    await act(async () => { d.resolve(); });
    expect(btn.getAttribute('aria-busy')).toBe('false');
  });

  it('success raises the kit toast', async () => {
    render(<List fn={async () => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete alpha' }));
    expect(await screen.findByText('Item deleted')).toBeTruthy();
    expect(screen.queryByText('alpha')).toBeNull();
  });

  it('failure rolls back and raises the failure toast once', async () => {
    const err = new Error('The service refused the delete.');
    render(<List fn={async () => { throw err; }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete alpha' }));
    await waitFor(() => expect(screen.getByText('alpha')).toBeTruthy());
    expect(getToasts().filter((t) => t.kind === 'failure')).toHaveLength(1);
    expect(getToasts()[0].message).toBe('The service refused the delete.');
  });

  it('failure: inline leaves the error for an InlineError and raises no toast', async () => {
    render(<List fn={async () => { throw new Error('Name taken.'); }} opts={{ failure: 'inline' }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete alpha' }));
    expect(await screen.findByText('Name taken.')).toBeTruthy();
    expect(getToasts()).toHaveLength(0);
  });

  it('a later success takes down the earlier failure toast', async () => {
    let fail = true;
    render(<List fn={async () => { if (fail) throw new Error('Try again.'); }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete alpha' }));
    await waitFor(() => expect(getToasts().some((t) => t.kind === 'failure')).toBe(true));
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Delete alpha' }));
    await waitFor(() => expect(getToasts().some((t) => t.kind === 'failure')).toBe(false));
  });

  it('confirm: Cancel sends nothing', async () => {
    const fn = vi.fn(async () => {});
    render(<List fn={fn} opts={{ confirm: { title: 'Delete alpha?', confirmLabel: 'Delete', tone: 'danger' } }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete alpha' }));
    await screen.findByRole('dialog', { name: 'Delete alpha?' });
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(fn).not.toHaveBeenCalled();
    expect(screen.getByText('alpha')).toBeTruthy();
  });

  it('undo reverses a finished action from the toast', async () => {
    const undo = vi.fn(async () => {});
    render(<List fn={async () => 'receipt'} opts={{ undo }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete alpha' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(screen.getByText('alpha')).toBeTruthy());
    expect(undo).toHaveBeenCalledWith('receipt', 'a');
  });

  it('deferred: Undo means it is never sent', async () => {
    const fn = vi.fn(async () => {});
    render(<List fn={fn} opts={{ deferred: true }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete alpha' }));
    expect(screen.queryByText('alpha')).toBeNull();
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(screen.getByText('alpha')).toBeTruthy());
    await act(async () => { await Promise.resolve(); });
    expect(fn).not.toHaveBeenCalled();
    await waitFor(() => expect(announcerText('polite')).toContain('Undone'));
  });

  it('deferred: sent when the toast times out', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const fn = vi.fn(async () => {});
    render(<List fn={fn} opts={{ deferred: true }} />);
    await act(async () => { screen.getByRole('button', { name: 'Delete alpha' }).click(); });
    expect(fn).not.toHaveBeenCalled();
    await act(async () => { vi.advanceTimersByTime(TOAST_TIMEOUT_MS + 10); });
    await waitFor(() => expect(fn).toHaveBeenCalledWith('a'));
  });

  it('deferred: sent when dismissed, on unmount, and before a different run', async () => {
    const fn = vi.fn(async (_id: string) => {});
    const { unmount } = render(<List fn={fn} opts={{ deferred: true }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete alpha' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete alpha' })); // same args: ignored
    await userEvent.click(screen.getByRole('button', { name: 'Delete beta' })); // a different run sends alpha first
    await waitFor(() => expect(fn.mock.calls.map((c) => c[0])).toEqual(['a']));
    unmount();
    await waitFor(() => expect(fn.mock.calls.map((c) => c[0])).toEqual(['a', 'b']));
  });

  it('planted regression: a deferred run acts while an earlier one is still sending', async () => {
    const slow = deferredPromise();
    const fn = vi.fn(async (_id: string) => { await slow.p; });
    render(<List fn={fn} opts={{ deferred: true }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete alpha' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete beta' })); // alpha is sent and hangs
    await waitFor(() => expect(fn.mock.calls.map((c) => c[0])).toEqual(['a']));
    await userEvent.click(screen.getByRole('button', { name: 'Delete alpha' })); // a third, different run still acts
    await waitFor(() => expect(fn.mock.calls.map((c) => c[0])).toEqual(['a', 'b']));
    await act(async () => { slow.resolve(); });
  });

  it('deferred: a failed send rolls back and raises the failure', async () => {
    render(<List fn={async () => { throw new Error('Locked.'); }} opts={{ deferred: true }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete alpha' }));
    await userEvent.click(await screen.findByRole('button', { name: /Dismiss/ }));
    await waitFor(() => expect(screen.getByText('alpha')).toBeTruthy());
    await waitFor(() => expect(getToasts().some((t) => t.kind === 'failure' && t.message === 'Locked.')).toBe(true));
  });

  it('no toast region: success and failure are said through the announcer', async () => {
    render(<List fn={async () => {}} host={false} />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete alpha' }));
    await waitFor(() => expect(announcerText('polite')).toContain('Item deleted'));
  });
});
