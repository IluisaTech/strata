// @vitest-environment jsdom
/**
 * A row deleted from its own row menu takes focus with it; the table moves
 * focus to the row now in its place (or the table), never to `<body>`.
 */
import { useState } from 'react';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { DataTable, DialogHost, NameCell, confirmDialog } from './index';
import { Menu } from './Menu';

type Row = { id: string; name: string };
const START: Row[] = [{ id: 'a', name: 'payments' }, { id: 'b', name: 'search' }, { id: 'c', name: 'billing' }];

function Services({ href }: { href: boolean }) {
  const [rows, setRows] = useState(START);
  const remove = async (r: Row) => {
    if (await confirmDialog({ title: `Delete ${r.name}?`, confirmLabel: 'Delete', tone: 'danger' })) setRows((all) => all.filter((x) => x.id !== r.id));
  };
  return (
    <>
      <button type="button">Elsewhere</button>
      <DataTable
        caption="Services"
        rows={rows}
        rowKey={(r) => r.id}
        empty="No services yet."
        onRowClick={() => {}}
        rowHref={href ? (r) => `#/services/${r.id}` : undefined}
        columns={[
          { key: 'name', header: 'Service', flex: true, render: (r: Row) => <NameCell name={r.name} /> },
          { key: 'actions', header: <span className="sr-only">Actions</span>, width: '3rem', align: 'right',
            render: (r: Row) => <Menu variant="ghost" size="icon-sm" aria-label={`Actions for ${r.name}`} items={[{ label: 'Delete…', tone: 'danger', onSelect: () => { void remove(r); } }]} /> },
        ]}
      />
      <DialogHost />
    </>
  );
}

afterEach(cleanup);

async function deleteVia(name: string) {
  screen.getByRole('button', { name: `Actions for ${name}` }).focus();
  await userEvent.keyboard('{Enter}');
  await userEvent.keyboard('{Enter}');
  await screen.findByRole('dialog', { name: `Delete ${name}?` });
  await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(screen.queryByText(name)).toBeNull());
}

describe('focus after a confirmed row delete', () => {
  it('rowHref: lands on the next row\'s link, then on the new last row', async () => {
    render(<Services href />);
    await deleteVia('search');
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('link', { name: 'billing' })));
    await deleteVia('billing');
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('link', { name: 'payments' })));
  });

  it('onRowClick alone: lands on the next row (the row is the button)', async () => {
    render(<Services href={false} />);
    await deleteVia('payments');
    await waitFor(() => expect((document.activeElement as HTMLElement).getAttribute('data-row-key')).toBe('b'));
  });

  it('the last row gone: lands on the empty message, which says what the table holds now', async () => {
    render(<Services href />);
    for (const n of ['payments', 'search', 'billing']) await deleteVia(n);
    await waitFor(() => expect(document.activeElement?.textContent).toContain('No services yet.'));
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement?.classList.contains('dt')).toBe(false);
  });

  it('does not take focus back from elsewhere on the page', async () => {
    const { rerender } = render(<Services href />);
    screen.getByRole('link', { name: 'payments' }).focus();
    screen.getByRole('button', { name: 'Elsewhere' }).focus();
    act(() => { rerender(<Services href />); });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Elsewhere' }));
  });
});
