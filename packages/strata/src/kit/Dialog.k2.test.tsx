// @vitest-environment jsdom
/**
 * A destructive confirm opens with focus on Cancel, however it was opened (a
 * pointer, the keyboard, a row menu, the declarative `Dialog`, a confirm queued
 * behind another), so Enter on open keeps what the person has. A notice's one
 * button takes focus. The check is run once against a planted confirm that
 * starts on its action, to show it can fail.
 */
import { useState } from 'react';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Dialog, DialogHost, confirmDialog, noticeDialog, type ConfirmOptions } from './Dialog';
import { Menu } from './Menu';
import { __resetDialogsForTests } from './testing';

afterEach(() => { cleanup(); __resetDialogsForTests(); vi.restoreAllMocks(); });

const REVOKE: ConfirmOptions = { title: 'Revoke invitation?', body: 'The link stops working.', confirmLabel: 'Revoke invitation', tone: 'danger' };

/** Focus is on the dialog's Cancel once it has settled. */
const startsOnCancel = () => waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' })));

describe('a danger confirm starts on Cancel', () => {
  it('opened by a pointer', async () => {
    render(<><button type="button" onClick={() => { void confirmDialog(REVOKE); }}>Revoke</button><DialogHost /></>);
    await userEvent.click(screen.getByRole('button', { name: 'Revoke' }));
    await screen.findByRole('dialog', { name: 'Revoke invitation?' });
    await startsOnCancel();
  });

  it('opened from the keyboard, and Enter at once cancels', async () => {
    let result: boolean | undefined;
    render(<><button type="button" onClick={() => { void confirmDialog(REVOKE).then((r) => { result = r; }); }}>Revoke</button><DialogHost /></>);
    screen.getByRole('button', { name: 'Revoke' }).focus();
    await userEvent.keyboard('{Enter}');
    await screen.findByRole('dialog', { name: 'Revoke invitation?' });
    await startsOnCancel();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(result).toBe(false));
  });

  it('opened from a row menu ("Stop run")', async () => {
    render(
      <>
        <Menu aria-label="Actions for run 41" items={[{ label: 'Stop run…', tone: 'danger', onSelect: () => { void confirmDialog({ title: 'Stop run 41?', confirmLabel: 'Stop run', tone: 'danger' }); } }]} />
        <DialogHost />
      </>,
    );
    screen.getByRole('button', { name: 'Actions for run 41' }).focus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard('{Enter}');
    await screen.findByRole('dialog', { name: 'Stop run 41?' });
    await startsOnCancel();
  });

  it('drawn with the declarative Dialog', async () => {
    function Page() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>Delete</button>
          <Dialog open={open} kind="confirm" tone="danger" title="Delete payments?" confirmLabel="Delete" onConfirm={() => setOpen(false)} onClose={() => setOpen(false)} />
        </>
      );
    }
    render(<Page />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await screen.findByRole('dialog', { name: 'Delete payments?' });
    await startsOnCancel();
  });

  it('queued behind another confirm, once it comes up', async () => {
    render(<DialogHost />);
    act(() => { void confirmDialog({ title: 'Restart payments?', confirmLabel: 'Restart' }); void confirmDialog(REVOKE); });
    await screen.findByRole('dialog', { name: 'Restart payments?' });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Restart' })));
    await userEvent.click(screen.getByRole('button', { name: 'Restart' }));
    await screen.findByRole('dialog', { name: 'Revoke invitation?' });
    await startsOnCancel();
  });

  it('the check fails on a planted confirm that starts on its action', async () => {
    render(<><button type="button" onClick={() => { void confirmDialog({ ...REVOKE, focusCancel: false }); }}>Revoke</button><DialogHost /></>);
    await userEvent.click(screen.getByRole('button', { name: 'Revoke' }));
    await screen.findByRole('dialog', { name: 'Revoke invitation?' });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Revoke invitation' })));
    await expect(waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' })), { timeout: 100 })).rejects.toThrow();
  });
});

describe('noticeDialog', () => {
  it('starts on its one button, named by dismissLabel', async () => {
    let result: boolean | undefined;
    render(<DialogHost />);
    act(() => { void noticeDialog({ title: 'Export finished', tone: 'danger', dismissLabel: 'Got it' }).then((r) => { result = r; }); });
    await screen.findByRole('dialog', { name: 'Export finished' });
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Got it' })));
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(result).toBe(true));
  });

  it('confirmLabel wins over dismissLabel; neither gives OK', async () => {
    render(<DialogHost />);
    act(() => { void noticeDialog({ title: 'One', confirmLabel: 'Close', dismissLabel: 'Got it' }); });
    await screen.findByRole('button', { name: 'Close' });
    await userEvent.keyboard('{Escape}');
    act(() => { void noticeDialog({ title: 'Two' }); });
    await screen.findByRole('button', { name: 'OK' });
  });
});

describe('a confirm with no host', () => {
  it('warns in development and opens once a host mounts', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    let result: boolean | undefined;
    act(() => { void confirmDialog({ title: 'Delete payments?', confirmLabel: 'Delete', tone: 'danger' }).then((r) => { result = r; }); });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toMatch(/no DialogHost is mounted/);
    render(<DialogHost />);
    await screen.findByRole('dialog', { name: 'Delete payments?' });
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(result).toBe(true));
  });

  it('does not warn with a host mounted', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<DialogHost />);
    act(() => { void confirmDialog({ title: 'Restart?' }); });
    expect(warn).not.toHaveBeenCalled();
  });
});
