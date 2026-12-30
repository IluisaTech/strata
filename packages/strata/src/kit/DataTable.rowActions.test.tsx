// @vitest-environment jsdom
/**
 * A row that opens on click, with a row-actions `Menu` in its last column:
 * the menu's trigger, its items and the keys pressed on them belong to the
 * menu, never to the row.
 */
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DataTable, NameCell } from './index';
import { Menu } from './Menu';

type Row = { id: string; name: string };
const ROWS: Row[] = [{ id: 'env-dev', name: 'dev' }, { id: 'env-prod', name: 'prod' }];

function table(onRowClick: (r: Row) => void, onRename: (r: Row) => void, href?: boolean) {
  return (
    <DataTable
      caption="Environments"
      rows={ROWS}
      rowKey={(r) => r.id}
      onRowClick={onRowClick}
      rowHref={href ? (r) => `#/environments/${r.id}` : undefined}
      columns={[
        { key: 'name', header: 'Environment', flex: true, render: (r: Row) => <NameCell name={r.name} sub={r.id} /> },
        {
          key: 'actions', header: <span className="sr-only">Actions</span>, width: '3rem', align: 'right',
          render: (r: Row) => (
            <Menu variant="ghost" size="icon-sm" aria-label={`Actions for ${r.name}`} items={[{ label: 'Rename', onSelect: () => onRename(r) }]} />
          ),
        },
      ]}
    />
  );
}

afterEach(cleanup);

describe('DataTable with onRowClick and a row-actions Menu', () => {
  for (const href of [false, true]) {
    const mode = href ? 'rowHref + onRowClick' : 'onRowClick alone';

    it(`${mode}: a click on the trigger and on an item opens the menu, not the row`, async () => {
      const onRowClick = vi.fn();
      const onRename = vi.fn();
      render(table(onRowClick, onRename, href));
      await userEvent.click(screen.getByRole('button', { name: 'Actions for prod' }));
      expect(screen.getByRole('menuitem', { name: 'Rename' })).toBeTruthy();
      await userEvent.click(screen.getByRole('menuitem', { name: 'Rename' }));
      expect(onRename).toHaveBeenCalledWith(ROWS[1]);
      expect(onRowClick).not.toHaveBeenCalled();
      // The row itself still opens.
      await userEvent.click(screen.getByText('dev'));
      expect(onRowClick).toHaveBeenCalledWith(ROWS[0]);
    });

    it(`${mode}: Enter and Space on the focused trigger and items open the menu, not the row`, async () => {
      const onRowClick = vi.fn();
      const onRename = vi.fn();
      render(table(onRowClick, onRename, href));
      screen.getByRole('button', { name: 'Actions for prod' }).focus();
      await userEvent.keyboard('{Enter}');
      expect(screen.getByRole('menuitem', { name: 'Rename' })).toBeTruthy();
      await userEvent.keyboard('{Escape}');
      screen.getByRole('button', { name: 'Actions for prod' }).focus();
      await userEvent.keyboard(' ');
      const item = screen.getByRole('menuitem', { name: 'Rename' });
      item.focus();
      await userEvent.keyboard('{Enter}');
      expect(onRename).toHaveBeenCalledWith(ROWS[1]);
      expect(onRowClick).not.toHaveBeenCalled();
    });
  }

  it('with rowHref the row is not a button, so the menu is not nested in one', () => {
    render(table(vi.fn(), vi.fn(), true));
    const trigger = screen.getByRole('button', { name: 'Actions for prod' });
    expect(trigger.closest('tr')!.getAttribute('role')).toBeNull();
    expect(screen.getByRole('link', { name: /prod/ })).toBeTruthy();
  });
});
