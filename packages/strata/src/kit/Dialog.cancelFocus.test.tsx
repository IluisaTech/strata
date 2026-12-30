// @vitest-environment jsdom
/**
 * Backing out of a confirm returns focus to what opened it, never `<body>`:
 * by Escape, by Cancel and by a click on the scrim, with and without a typed name,
 * from a plain button and from a row menu. A typed confirm's field takes focus
 * on open, so this is the case where the opener is easiest to lose.
 */
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { DialogHost, confirmDialog } from './Dialog';
import { __resetDialogsForTests } from './testing';
import { Menu } from './Menu';
import { Modal } from './Modal';
import { TextField } from './Field';

afterEach(() => { cleanup(); __resetDialogsForTests(); });

const cancels = {
  Escape: async () => { await userEvent.keyboard('{Escape}'); },
  Cancel: async () => { await userEvent.click(screen.getByRole('button', { name: 'Cancel' })); },
  scrim: async () => { fireEvent.click(screen.getByRole('dialog').parentElement!); },
} as const;

describe('cancelling a confirm returns focus to the opener', () => {
  for (const typed of [false, true]) {
    for (const [how, cancel] of Object.entries(cancels)) {
      it(`${typed ? 'typed' : 'plain'} confirm, ${how}, from a button`, async () => {
        let result: boolean | undefined;
        render(
          <>
            <button type="button" onClick={() => { void confirmDialog({ title: 'Delete rack-07?', confirmLabel: 'Delete', tone: 'danger', requireText: typed ? 'rack-07' : undefined }).then((r) => { result = r; }); }}>Delete</button>
            <DialogHost />
          </>,
        );
        const opener = screen.getByRole('button', { name: 'Delete' });
        opener.focus();
        await userEvent.keyboard('{Enter}');
        await screen.findByRole('dialog', { name: 'Delete rack-07?' });
        if (typed) expect(document.activeElement?.tagName).toBe('INPUT');
        await cancel();
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
        await waitFor(() => expect(document.activeElement).toBe(opener));
        expect(result).toBe(false);
      });
    }
    it(`${typed ? 'typed' : 'plain'} confirm, Escape, from a row menu`, async () => {
      render(
        <>
          <Menu aria-label="Actions for search" items={[{ label: 'Delete…', tone: 'danger', onSelect: () => { void confirmDialog({ title: 'Delete search?', confirmLabel: 'Delete', tone: 'danger', requireText: typed ? 'search' : undefined }); } }]} />
          <DialogHost />
        </>,
      );
      const trigger = screen.getByRole('button', { name: 'Actions for search' });
      trigger.focus();
      await userEvent.keyboard('{Enter}');
      await userEvent.keyboard('{Enter}');
      await screen.findByRole('dialog', { name: 'Delete search?' });
      await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      await waitFor(() => expect(document.activeElement).toBe(trigger));
    });
  }

  it('a modal born open with an autoFocus field still returns focus to its opener', async () => {
    function Host() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>Rename</button>
          {open && (
            <Modal open onClose={() => setOpen(false)} title="Rename">
              <TextField label="Name" value="" onChange={() => {}} autoFocus />
            </Modal>
          )}
        </>
      );
    }
    render(<Host />);
    const opener = screen.getByRole('button', { name: 'Rename' });
    opener.focus();
    await userEvent.keyboard('{Enter}');
    await screen.findByRole('dialog');
    expect(document.activeElement?.tagName).toBe('INPUT');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });
});

describe('where a confirm starts, and what it reads', () => {
  const open = async (options: Parameters<typeof confirmDialog>[0]) => {
    render(<><button type="button" onClick={() => { void confirmDialog(options); }}>Open</button><DialogHost /></>);
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    return screen.findByRole('dialog', { name: options.title });
  };

  it('a danger confirm starts on Cancel, the least destructive action, and is described by its body', async () => {
    const dialog = await open({ title: 'Revoke this token?', body: 'Jobs that use it stop at their next call.', confirmLabel: 'Revoke', tone: 'danger' });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' })));
    const desc = document.getElementById(dialog.getAttribute('aria-describedby') ?? '');
    expect(desc?.textContent).toBe('Jobs that use it stop at their next call.');
  });

  it('focusCancel: false puts a danger confirm on its action', async () => {
    await open({ title: 'Revoke this token?', confirmLabel: 'Revoke', tone: 'danger', focusCancel: false });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Revoke' })));
  });

  it('any other confirm starts on its action; with no body it has no description', async () => {
    const dialog = await open({ title: 'Restart payments?', confirmLabel: 'Restart' });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Restart' })));
    expect(dialog.hasAttribute('aria-describedby')).toBe(false);
  });

  it('a typed confirm starts in its field, with its action off until the name matches', async () => {
    await open({ title: 'Delete rack-07?', body: 'Its nodes are released.', confirmLabel: 'Delete', tone: 'danger', requireText: 'rack-07' });
    await waitFor(() => expect(document.activeElement?.tagName).toBe('INPUT'));
    const off = () => { const b = screen.getByRole('button', { name: 'Delete' }); return b.hasAttribute('disabled') || b.getAttribute('aria-disabled') === 'true'; };
    expect(off()).toBe(true);
    await userEvent.keyboard('rack-07');
    expect(off()).toBe(false);
    // Still in the field: typing the name never moves focus onto the action.
    expect(document.activeElement?.tagName).toBe('INPUT');
  });
});
