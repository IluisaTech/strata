// @vitest-environment jsdom
/**
 * PersonFilter (STRATA_GAPS L4-3): a "From: anyone" chip that opens a people search; a pick narrows, the
 * clear button and "Anyone" widen again, and focus comes back to the chip.
 */
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PersonFilter, type PersonFilterPerson } from './PersonFilter';
import { axeCheck } from './testing';

afterEach(cleanup);

const PEOPLE: PersonFilterPerson[] = [
  { id: 'u1', name: 'Lee Wong', sublabel: 'lee@example.com' },
  { id: 'u2', name: 'Ana Ruiz' },
];

function Harness({ search, onChange }: { search?: (q: string, s: AbortSignal) => PersonFilterPerson[] | Promise<PersonFilterPerson[]>; onChange?: (p: PersonFilterPerson | null) => void }) {
  const [from, setFrom] = useState<PersonFilterPerson | null>(null);
  return (
    <div>
      <PersonFilter label="From" value={from} onChange={(p) => { setFrom(p); onChange?.(p); }}
        search={search ?? ((q) => PEOPLE.filter((p) => p.name.toLowerCase().includes(q.toLowerCase())))} />
      <p>Showing {from ? from.name : 'everyone'}</p>
    </div>
  );
}

describe('PersonFilter', () => {
  it('reads its state, searches, and narrows on Enter', async () => {
    const user = userEvent.setup();
    const { container } = render(<Harness />);
    const chip = screen.getByRole('button', { name: 'From: anyone' });
    expect(await axeCheck(container)).toEqual([]);
    await user.click(chip);
    const box = await screen.findByRole('combobox', { name: 'From: Search people' });
    await waitFor(() => expect(document.activeElement).toBe(box));
    expect(screen.getByRole('option', { name: /Anyone/ }).getAttribute('aria-current')).toBe('true');
    await user.keyboard('ana');
    await screen.findByRole('option', { name: /Ana Ruiz/ });
    await waitFor(() => expect(screen.queryByRole('option', { name: /Lee Wong/ })).toBeNull());
    await user.keyboard('{Enter}');
    expect(screen.getByText('Showing Ana Ruiz')).toBeTruthy();
    expect(screen.queryByRole('combobox')).toBeNull();
    const chosen = screen.getByRole('button', { name: 'From: Ana Ruiz' });
    await waitFor(() => expect(document.activeElement).toBe(chosen));
    expect(await axeCheck(container)).toEqual([]);
  });

  it('clears from its own button and from Anyone', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'From: anyone' }));
    await user.click(await screen.findByRole('option', { name: /Lee Wong/ }));
    expect(screen.getByText('Showing Lee Wong')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Clear From' }));
    expect(screen.getByText('Showing everyone')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Clear From' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'From: anyone' }));
    await user.click(await screen.findByRole('option', { name: /Ana Ruiz/ }));
    await user.click(screen.getByRole('button', { name: 'From: Ana Ruiz' }));
    const ana = await screen.findByRole('option', { name: /Ana Ruiz/ });
    expect(ana.getAttribute('aria-current')).toBe('true');
    await user.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}');
    await user.click(screen.getByRole('option', { name: /Anyone/ }));
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(screen.getByText('Showing everyone')).toBeTruthy();
  });

  it('aborts an older search and says when nobody matches', async () => {
    const user = userEvent.setup();
    const signals: AbortSignal[] = [];
    const search = vi.fn(async (q: string, signal: AbortSignal) => { signals.push(signal); return PEOPLE.filter((p) => p.name.includes(q)); });
    render(<Harness search={search} />);
    await user.click(screen.getByRole('button', { name: 'From: anyone' }));
    await screen.findByRole('combobox');
    await user.keyboard('zz');
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('No people found'));
    expect(search).toHaveBeenCalledWith('', expect.any(AbortSignal));
    expect(signals.slice(0, -1).every((s) => s.aborted)).toBe(true);
  });
});
