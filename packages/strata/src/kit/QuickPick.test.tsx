// @vitest-environment jsdom
/**
 * QuickPick (STRATA_GAPS L3-8): one source on the command palette's engine, no group heading, the current value
 * marked and active on open, Enter picks and closes.
 */
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QuickPick } from './CommandPalette';
import type { CommandItem } from './CommandPalette';
import { axeCheck } from './testing';

afterEach(cleanup);

const PEOPLE: CommandItem[] = [
  { id: 'lee', label: 'Lee Wong' },
  { id: 'ana', label: 'Ana Ruiz' },
  { id: 'sam', label: 'Sam Patel', disabledReason: 'Not on this board' },
];

function Harness({ onPick }: { onPick: (i: CommandItem) => void }) {
  const [open, setOpen] = useState(false);
  const [who, setWho] = useState('ana');
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Assignee: {who}</button>
      <QuickPick open={open} onOpenChange={setOpen} label="Assignee" items={PEOPLE} value={who} onPick={(p) => { setWho(p.id); onPick(p); }} />
    </>
  );
}

describe('QuickPick', () => {
  it('opens on the current value, marked, with no group heading', async () => {
    const user = userEvent.setup();
    render(<Harness onPick={() => {}} />);
    await user.click(screen.getByRole('button', { name: 'Assignee: ana' }));
    const dialog = await screen.findByRole('dialog', { name: 'Assignee' });
    const current = await screen.findByRole('option', { name: 'Ana Ruiz' });
    expect(current.getAttribute('aria-current')).toBe('true');
    expect(current.getAttribute('aria-selected')).toBe('true');
    expect(current.textContent).toContain('Current');
    expect(screen.getByRole('option', { name: 'Lee Wong' }).getAttribute('aria-current')).toBeNull();
    expect(dialog.querySelector('.strata-palette__heading')).toBeNull();
    expect(await axeCheck(dialog)).toEqual([]);
  });

  it('filters as you type and picks with Enter, closing back to the opener', async () => {
    const user = userEvent.setup();
    const onPick = vi.fn();
    render(<Harness onPick={onPick} />);
    const opener = screen.getByRole('button', { name: 'Assignee: ana' });
    await user.click(opener);
    await screen.findByRole('option', { name: 'Ana Ruiz' });
    await user.keyboard('lee');
    await waitFor(() => expect(screen.queryByRole('option', { name: 'Ana Ruiz' })).toBeNull());
    await user.keyboard('{Enter}');
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ id: 'lee' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Assignee: lee' })).toBeTruthy();
  });

  it('skips a row that cannot be picked', async () => {
    const user = userEvent.setup();
    const onPick = vi.fn();
    render(<Harness onPick={onPick} />);
    await user.click(screen.getByRole('button', { name: 'Assignee: ana' }));
    await user.click(await screen.findByRole('option', { name: 'Sam Patel' }));
    expect(onPick).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Assignee' })).toBeTruthy();
  });

  it('takes a search of its own', async () => {
    const user = userEvent.setup();
    const search = vi.fn(async (q: string) => PEOPLE.filter((p) => p.label.toLowerCase().includes(q.toLowerCase())));
    const onPick = vi.fn();
    render(<QuickPick open onOpenChange={() => {}} label="Board" items={search} onPick={onPick} />);
    await user.keyboard('sam');
    await screen.findByRole('option', { name: 'Sam Patel' });
    expect(search).toHaveBeenLastCalledWith('sam', expect.any(AbortSignal));
  });
});
