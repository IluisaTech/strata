// @vitest-environment jsdom
/**
 * DataGrid: a DOM grid, virtualized, with the keyboard map, staged edits behind
 * one "Save N changes" bar, conflicts kept staged, paste, the filter bar, saved
 * views and the column menu. Driven with real user events through to what is
 * drawn.
 */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DataGrid, type DataGridProps } from './DataGrid';
import type { GridColumn, GridEdits, GridSaveResult, GridView } from './gridModel';
import { announcerText, axeCheck } from './testing';

afterEach(cleanup);

interface Row { id: string; name: string; amount: number | null; paid: boolean; source: string }
const make = (n: number): Row[] => Array.from({ length: n }, (_, i) => ({
  id: `r${i}`, name: `Item ${i}`, amount: i * 10, paid: i % 2 === 0, source: `msg-${i}`,
}));
const COLS: GridColumn<Row>[] = [
  { key: 'name', header: 'Name' },
  { key: 'amount', header: 'Amount', kind: 'number' },
  { key: 'paid', header: 'Paid', kind: 'boolean' },
  { key: 'source', header: 'Message id', readOnly: 'Synced from Outlook', mono: true },
];

function Grid(props: Partial<DataGridProps<Row>> & { rows?: Row[] }) {
  return <DataGrid label="Invoices" rows={props.rows ?? make(5)} rowKey={(r) => r.id} columns={COLS} {...props} />;
}
const cell = (r: number, c: number) => document.querySelector<HTMLElement>(`[data-cell="${r}:${c}"]`)!;
const ok = (keys: string[]): GridSaveResult => ({ saved: keys, conflicts: [], failed: [] });

describe('DataGrid: shape and virtualization', () => {
  it('is a grid over the whole set but draws only the visible rows', async () => {
    const { container } = render(<Grid rows={make(2000)} height={400} />);
    const grid = screen.getByRole('grid', { name: 'Invoices' });
    expect(grid.getAttribute('aria-rowcount')).toBe('2001');
    expect(grid.getAttribute('aria-colcount')).toBe('4');
    const drawn = within(grid).getAllByRole('row');
    expect(drawn.length).toBeLessThan(30);
    expect(drawn[1].getAttribute('aria-rowindex')).toBe('2');
    expect(screen.getByText('2,000 rows')).toBeTruthy();
    // One tab stop.
    expect(container.querySelectorAll('[data-cell][tabindex="0"]')).toHaveLength(1);
    expect(await axeCheck(container)).toEqual([]);
  });

  it('draws rows further down when scrolled', () => {
    render(<Grid rows={make(2000)} height={400} />);
    const grid = screen.getByRole('grid');
    grid.scrollTop = 36 * 1000;
    fireEvent.scroll(grid);
    expect(screen.getByText('Item 1000')).toBeTruthy();
    // The first window is gone (the active row, row 0, stays drawn so focus has a home).
    expect(screen.queryByText('Item 10')).toBeNull();
  });
});

describe('DataGrid: keyboard', () => {
  it('moves with arrows, Home/End, Ctrl+End and Page Down, and focus follows', async () => {
    const user = userEvent.setup();
    render(<Grid rows={make(200)} height={400} />);
    act(() => cell(0, 0).focus());
    await user.keyboard('{ArrowRight}{ArrowDown}');
    expect(document.activeElement).toBe(cell(1, 1));
    await user.keyboard('{End}');
    expect(document.activeElement).toBe(cell(1, 3));
    await user.keyboard('{Home}{ArrowUp}{ArrowUp}');
    expect(document.activeElement).toBe(cell(-1, 0));
    expect(document.activeElement?.getAttribute('role')).toBe('columnheader');
    await user.keyboard('{Control>}{End}{/Control}');
    // The last row is drawn and focused, far past the first window.
    expect(document.activeElement).toBe(cell(199, 3));
    await user.keyboard('{Control>}{Home}{/Control}{PageDown}');
    expect(Number(document.activeElement?.getAttribute('data-cell')?.split(':')[0])).toBeGreaterThan(5);
  });

  it('Enter edits; Enter again stages the value, moves down and shows the edit bar', async () => {
    const user = userEvent.setup();
    render(<Grid onSave={async (e) => ok(Object.keys(e))} />);
    act(() => cell(0, 0).focus());
    await user.keyboard('{Enter}');
    const editor = screen.getByRole('textbox', { name: 'Name, editing' });
    await user.clear(editor);
    await user.type(editor, 'Steel beams{Enter}');
    expect(document.activeElement).toBe(cell(1, 0));
    expect(cell(0, 0).textContent).toContain('Steel beams');
    expect(cell(0, 0).hasAttribute('data-edited')).toBe(true);
    expect(cell(0, 0).textContent).toContain('(edited)');
    expect(screen.getByRole('button', { name: 'Save 1 change' })).toBeTruthy();
  });

  it('typing starts an edit with that character; Tab stages and moves across', async () => {
    const user = userEvent.setup();
    render(<Grid onSave={async (e) => ok(Object.keys(e))} />);
    act(() => cell(2, 1).focus());
    await user.keyboard('7');
    const editor = screen.getByRole('textbox', { name: 'Amount, editing' }) as HTMLInputElement;
    expect(editor.value).toBe('7');
    await user.keyboard('5{Tab}');
    expect(cell(2, 1).textContent).toContain('75');
    expect(document.activeElement).toBe(cell(2, 2));
  });

  it('Escape leaves the cell as it was; an invalid value keeps the editor with its error', async () => {
    const user = userEvent.setup();
    render(<Grid onSave={async (e) => ok(Object.keys(e))} />);
    act(() => cell(1, 1).focus());
    await user.keyboard('{F2}');
    await user.keyboard('{Control>}a{/Control}abc{Enter}');
    expect(screen.getByRole('alert').textContent).toBe('Enter a number.');
    expect(screen.getByRole('textbox', { name: 'Amount, editing' }).getAttribute('aria-invalid')).toBe('true');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(cell(1, 1).textContent).toBe('10');
    expect(document.activeElement).toBe(cell(1, 1));
    expect(screen.queryByRole('button', { name: /^Save/ })).toBeNull();
  });

  it('Delete clears a cell; a boolean edits in a list', async () => {
    const user = userEvent.setup();
    render(<Grid onSave={async (e) => ok(Object.keys(e))} />);
    act(() => cell(1, 0).focus());
    await user.keyboard('{Delete}');
    expect(cell(1, 0).textContent).toContain('Empty');
    act(() => cell(1, 2).focus());
    await user.keyboard('{Enter}');
    const list = screen.getByRole('combobox', { name: 'Paid, editing' });
    await user.selectOptions(list, 'true');
    await user.keyboard('{Enter}');
    expect(cell(1, 2).textContent).toContain('Yes');
    expect(screen.getByRole('button', { name: 'Save 2 changes' })).toBeTruthy();
  });
});

describe('DataGrid: read-only', () => {
  it('a read-only grid says why above it and when someone tries to edit', async () => {
    const user = userEvent.setup();
    const { container } = render(<Grid readOnly="Rows in an app database change through its migrations" />);
    expect(screen.getByText(/Read-only: Rows in an app database/)).toBeTruthy();
    expect(screen.getByRole('grid').getAttribute('aria-readonly')).toBe('true');
    act(() => cell(0, 0).focus());
    await user.keyboard('{Enter}x');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(announcerText()).toContain('Rows in an app database change through its migrations');
    expect(screen.queryByRole('region', { name: 'Changes not applied' })).toBeNull();
    expect(await axeCheck(container)).toEqual([]);
  });

  it('a read-only column keeps its reason while the rest edit', async () => {
    const user = userEvent.setup();
    render(<Grid onSave={async (e) => ok(Object.keys(e))} />);
    expect(screen.getByRole('columnheader', { name: /Message id \(read-only: Synced from Outlook\)/ })).toBeTruthy();
    expect(cell(0, 3).getAttribute('aria-readonly')).toBe('true');
    expect(cell(0, 3).getAttribute('title')).toBe('Synced from Outlook');
    act(() => cell(0, 3).focus());
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(announcerText()).toContain('Synced from Outlook');
  });
});

describe('DataGrid: clipboard', () => {
  it('pastes a block from the focused cell, skipping read-only and invalid cells', () => {
    render(<Grid onSave={async (e) => ok(Object.keys(e))} />);
    act(() => cell(1, 1).focus());
    fireEvent.paste(cell(1, 1), { clipboardData: { getData: () => '11\tyes\tnope\nabc\tno\n' } });
    expect(cell(1, 1).textContent).toContain('11');
    expect(cell(1, 2).textContent).toContain('Yes');
    expect(cell(2, 1).textContent).toBe('20'); // "abc" is not a number
    expect(cell(2, 2).textContent).toContain('No');
    expect(screen.getByRole('button', { name: 'Save 3 changes' })).toBeTruthy();
    expect(announcerText()).toMatch(/Pasted 3 cells; 2 cells were read-only, invalid or outside the grid/);
  });

  it('copies the focused cell as text', () => {
    render(<Grid />);
    act(() => cell(3, 0).focus());
    const setData = vi.fn();
    fireEvent.copy(cell(3, 0), { clipboardData: { setData } });
    expect(setData).toHaveBeenCalledWith('text/plain', 'Item 3');
  });
});

describe('DataGrid: saving', () => {
  it('saves every staged row at once and clears the bar', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn(async (e: GridEdits) => ok(Object.keys(e)));
    render(<Grid onSave={onSave} />);
    act(() => cell(0, 1).focus());
    await user.keyboard('5{Enter}');
    await user.keyboard('6{Enter}');
    await user.click(screen.getByRole('button', { name: 'Save 2 changes' }));
    expect(onSave).toHaveBeenCalledWith({ r0: { amount: 5 }, r1: { amount: 6 } });
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Save/ })).toBeNull());
    expect(announcerText()).toContain('Saved 2 changes.');
  });

  it('is busy while saving: the bar waits and cells stop editing', async () => {
    const user = userEvent.setup();
    let finish: (r: GridSaveResult) => void = () => {};
    render(<Grid onSave={() => new Promise((res) => { finish = res; })} />);
    act(() => cell(0, 1).focus());
    await user.keyboard('5{Enter}');
    await user.click(screen.getByRole('button', { name: 'Save 1 change' }));
    expect(screen.getByRole('grid').getAttribute('aria-busy')).toBe('true');
    expect(screen.getByRole('button', { name: /Discard/ })).toHaveProperty('disabled', true);
    act(() => cell(2, 1).focus());
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('textbox')).toBeNull();
    await act(async () => finish(ok(['r0'])));
    expect(screen.getByRole('grid').getAttribute('aria-busy')).toBeNull();
  });

  it('keeps a conflicted row staged and marked; Reload keeps the edits, Discard drops them', async () => {
    const user = userEvent.setup();
    const onReloadRows = vi.fn(async () => {});
    render(<Grid onSave={async () => ({ saved: ['r0'], conflicts: ['r1'], failed: [] })} onReloadRows={onReloadRows} />);
    act(() => cell(0, 1).focus());
    await user.keyboard('5{Enter}6{Enter}');
    await user.click(screen.getByRole('button', { name: 'Save 2 changes' }));
    const bar = await screen.findByRole('region', { name: 'Conflicts' });
    expect(bar.textContent).toContain('1 row was changed by someone else since you read it. Your changes are kept.');
    const row = document.querySelector('[data-row-key="r1"]')!;
    expect(row.hasAttribute('data-conflict')).toBe(true);
    expect(row.textContent).toContain('Changed by someone else.');
    expect(cell(0, 1).hasAttribute('data-edited')).toBe(false);
    expect(cell(1, 1).hasAttribute('data-edited')).toBe(true);
    expect(screen.getByRole('button', { name: 'Save 1 change' })).toBeTruthy();
    await user.click(within(bar).getByRole('button', { name: 'Reload row' }));
    expect(onReloadRows).toHaveBeenCalledWith(['r1']);
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Conflicts' })).toBeNull());
    expect(cell(1, 1).hasAttribute('data-edited')).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Save 1 change' }));
    const again = await screen.findByRole('region', { name: 'Conflicts' });
    await user.click(within(again).getByRole('button', { name: 'Discard my changes to it' }));
    expect(screen.queryByRole('button', { name: /^Save/ })).toBeNull();
  });

  it('keeps a failed row staged and says why in the bar; a thrown save keeps everything', async () => {
    const user = userEvent.setup();
    let mode: 'fail' | 'throw' = 'fail';
    render(<Grid onSave={async () => {
      if (mode === 'throw') throw new Error('The service did not answer. Your changes are kept.');
      return { saved: [], conflicts: [], failed: [{ key: 'r0', error: 'Amount must be positive.' }] };
    }} />);
    act(() => cell(0, 1).focus());
    await user.keyboard('5{Enter}');
    await user.click(screen.getByRole('button', { name: 'Save 1 change' }));
    expect(await screen.findByText('1 row could not be saved: Amount must be positive.')).toBeTruthy();
    expect(document.querySelector('[data-row-key="r0"]')!.hasAttribute('data-failed')).toBe(true);
    mode = 'throw';
    await user.click(screen.getByRole('button', { name: 'Save 1 change' }));
    expect(await screen.findByText('The service did not answer. Your changes are kept.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save 1 change' })).toBeTruthy();
  });

  it('holds edits for an app that holds them', async () => {
    const user = userEvent.setup();
    const seen: GridEdits[] = [];
    function Held() {
      const [edits, setEdits] = useState<GridEdits>({ r2: { name: 'Held' } });
      return <Grid edits={edits} onEditsChange={(e) => { seen.push(e); setEdits(e); }} onSave={async (e) => ok(Object.keys(e))} />;
    }
    render(<Held />);
    expect(cell(2, 0).textContent).toContain('Held');
    await user.click(screen.getByRole('button', { name: 'Discard' }));
    expect(seen.at(-1)).toEqual({});
    expect(cell(2, 0).textContent).toContain('Item 2');
  });
});

describe('DataGrid: filters, columns and views', () => {
  it('adds a filter from the bar: a chip, the count, and an empty-filtered state that clears', async () => {
    const user = userEvent.setup();
    render(<Grid rows={make(20)} />);
    await user.click(screen.getByRole('button', { name: 'Filter' }));
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByRole('combobox', { name: 'Column' }), 'amount');
    await user.selectOptions(within(dialog).getByRole('combobox', { name: 'Condition' }), 'gte');
    await user.type(within(dialog).getByRole('textbox', { name: 'Value' }), '150');
    await user.click(within(dialog).getByRole('button', { name: 'Add filter' }));
    expect(screen.getByRole('button', { name: 'Filter: Amount ≥ 150. Edit' })).toBeTruthy();
    expect(screen.getByText('5 of 20 rows')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Filter: Amount ≥ 150. Edit' }));
    const edit = await screen.findByRole('dialog');
    const value = within(edit).getByRole('textbox', { name: 'Value' });
    await user.clear(value);
    await user.type(value, '5000');
    await user.click(within(edit).getByRole('button', { name: 'Update filter' }));
    expect(screen.getByText('No rows match these filters.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByText('20 rows')).toBeTruthy();
  });

  it('opens the column menu from a header with Enter: sort, then hide, and focus comes back', async () => {
    const user = userEvent.setup();
    render(<Grid rows={make(6)} />);
    act(() => cell(-1, 1).focus());
    await user.keyboard('{Enter}');
    const menu = await screen.findByRole('menu', { name: 'Amount column' });
    await user.click(within(menu).getByRole('menuitemcheckbox', { name: /Sort descending/ }));
    expect(screen.getByRole('columnheader', { name: /Amount/ }).getAttribute('aria-sort')).toBe('descending');
    expect(cell(0, 1).textContent).toBe('50');
    await waitFor(() => expect(document.activeElement).toBe(cell(-1, 1)));
    await user.keyboard('{Enter}');
    await user.click(within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Hide column' }));
    expect(screen.queryByRole('columnheader', { name: /Amount/ })).toBeNull();
    expect(screen.getByRole('grid').getAttribute('aria-colcount')).toBe('3');
  });

  it('adds the app\'s own column actions after the kit\'s', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<Grid columnActions={(c) => [{ label: `Distribution of ${c.header}`, onSelect }]} />);
    act(() => cell(-1, 0).focus());
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await user.click(within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Distribution of Name' }));
    expect(onSelect).toHaveBeenCalled();
  });

  it('Enter in the filter value applies it; the grid owns no <form> (the caller may wrap it in one)', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());
    const { container } = render(<form onSubmit={onSubmit}><Grid rows={make(20)} /></form>);
    await user.click(screen.getByRole('button', { name: 'Filter' }));
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByRole('combobox', { name: 'Column' }), 'amount');
    await user.selectOptions(within(dialog).getByRole('combobox', { name: 'Condition' }), 'gte');
    await user.type(within(dialog).getByRole('textbox', { name: 'Value' }), '150{Enter}');
    expect(screen.getByRole('button', { name: 'Filter: Amount ≥ 150. Edit' })).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(container.querySelectorAll('form form').length + document.body.querySelectorAll('form form').length).toBe(0);
  });

  it('picks a saved view, marks it edited when changed, and saves a new one', async () => {
    const user = userEvent.setup();
    const views: GridView[] = [{ id: 'big', name: 'Big amounts', filters: [{ column: 'amount', op: 'gt', value: '30' }], sort: null, hidden: ['source'] }];
    const onSaveView = vi.fn();
    function Views() {
      const [active, setActive] = useState<string | null>(null);
      return <Grid rows={make(6)} views={views} activeViewId={active} onSelectView={setActive} onSaveView={onSaveView} onUpdateView={() => {}} />;
    }
    render(<Views />);
    await user.click(screen.getByRole('button', { name: 'View: All rows' }));
    await user.click(within(await screen.findByRole('menu')).getByRole('menuitemcheckbox', { name: /Big amounts/ }));
    expect(screen.getByText('2 of 6 rows')).toBeTruthy();
    expect(screen.queryByRole('columnheader', { name: /Message id/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: /Remove filter Amount > 30/ }));
    expect(screen.getByRole('button', { name: 'View: Big amounts · edited' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'View: Big amounts · edited' }));
    await user.click(within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Save as new view…' }));
    await user.type(screen.getByRole('textbox', { name: 'View name' }), 'Everything wide{Enter}');
    expect(onSaveView).toHaveBeenCalledWith('Everything wide', { filters: [], sort: null, hidden: ['source'] });
  });

  it('hides and shows columns from the Columns menu, never the last one', async () => {
    const user = userEvent.setup();
    render(<Grid columns={COLS.slice(0, 2)} />);
    await user.click(screen.getByRole('button', { name: /Columns/ }));
    const menu = await screen.findByRole('menu');
    await user.click(within(menu).getByRole('menuitemcheckbox', { name: /Amount/ }));
    expect(screen.queryByRole('columnheader', { name: /Amount/ })).toBeNull();
    // The kit Menu draws a disabled item as a plain menuitem with its reason.
    const last = within(menu).getByRole('menuitem', { name: 'Name' });
    expect(last.getAttribute('aria-disabled')).toBe('true');
    expect(last.getAttribute('aria-describedby')).toBeTruthy();
  });
});

describe('DataGrid: states', () => {
  it('loading keeps the shape and says so', async () => {
    const { container } = render(<Grid status="loading" />);
    const grid = screen.getByRole('grid');
    expect(grid.getAttribute('aria-busy')).toBe('true');
    expect(screen.getAllByRole('columnheader')).toHaveLength(4);
    expect(grid.textContent).toContain('Loading rows…');
    expect(await axeCheck(container)).toEqual([]);
  });

  it('error shows the failure with Retry in the body', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(<Grid status="error" error={new Error('The dataset could not be read.')} onRetry={onRetry} />);
    await user.click(screen.getByRole('button', { name: /Retry/ }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('empty says so with the one action, and the header stays navigable', async () => {
    const user = userEvent.setup();
    render(<Grid rows={[]} empty="No messages yet." emptyAction={<button type="button">Add data</button>} />);
    expect(screen.getByText('No messages yet.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add data' })).toBeTruthy();
    act(() => cell(-1, 0).focus());
    await user.keyboard('{ArrowRight}{ArrowDown}');
    expect(document.activeElement).toBe(cell(-1, 1));
  });

  it('opens a row from its open button, named by the row', async () => {
    const user = userEvent.setup();
    const onRowOpen = vi.fn();
    render(<Grid onRowOpen={onRowOpen} />);
    await user.click(screen.getByRole('button', { name: 'Open Item 2' }));
    expect(onRowOpen).toHaveBeenCalledWith(expect.objectContaining({ id: 'r2' }));
    act(() => cell(0, 0).focus());
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(cell(0, 1));
  });
});
