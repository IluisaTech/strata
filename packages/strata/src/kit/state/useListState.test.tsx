// @vitest-environment jsdom
/**
 * useListState with DataTable's `list` prop: Shift-click ranges, the header
 * box, "select all matching", the selection cleared by any change of view,
 * the URL-backed query/sort/page (never the selection), and the target a
 * bulk action receives.
 */
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DataTable, type Column } from '../DataTable';
import { Pager } from '../Pager';
import { announcerText } from '../announce';
import { SelectionBar } from './SelectionBar';
import { useListState, type ListState, type ListStateOptions } from './useListState';

type Run = { id: string; name: string; status: string };
const RUNS: Run[] = Array.from({ length: 12 }, (_, i) => ({ id: `r${i + 1}`, name: `run-${String(i + 1).padStart(2, '0')}`, status: i % 3 === 0 ? 'failed' : 'ok' }));
const COLUMNS: Column<Run>[] = [
  { key: 'name', header: 'Name', flex: true, render: (r) => r.name, sort: (a, b) => a.name.localeCompare(b.name) },
  { key: 'status', header: 'Status', width: '6rem', render: (r) => r.status },
];

let handle: ListState<Run> | null = null;
function Runs(props: { opts?: ListStateOptions<Run> }) {
  const list = useListState<Run>({ pageSize: 5, selectable: true, rowLabel: (r) => r.name, filters: { status: [] }, ...props.opts });
  handle = list;
  const view = list.apply(RUNS, {
    columns: COLUMNS,
    match: (r, s) => r.name.includes(s.query) && (s.filters.status.length === 0 || s.filters.status.includes(r.status)),
  });
  return (
    <>
      <input aria-label="Search" value={list.query} onChange={(e) => list.setQuery(e.target.value)} />
      <button type="button" onClick={() => list.setFilter('status', ['failed'])}>Failed only</button>
      <SelectionBar list={list} total={view.total} noun={['run', 'runs']}>
        <button type="button">Delete</button>
      </SelectionBar>
      <DataTable caption="Runs" columns={COLUMNS} rows={view.rows} rowKey={(r) => r.id} list={list.table} />
      <Pager {...list.pager(view.total)} />
    </>
  );
}

const box = (name: string) => screen.getByRole('checkbox', { name: `Select ${name}` }) as HTMLInputElement;
const headerBox = () => screen.getByRole('checkbox', { name: 'Select every row on this page' }) as HTMLInputElement;

beforeEach(() => { window.history.replaceState(null, '', '/runs'); handle = null; });
afterEach(() => { cleanup(); window.history.replaceState(null, '', '/'); });

describe('useListState', () => {
  it('draws a named box per row and a header box', () => {
    render(<Runs />);
    expect(screen.getAllByRole('checkbox')).toHaveLength(6);
    expect(box('run-01')).toBeTruthy();
  });

  it('Shift-click selects the range from the last box pressed', async () => {
    render(<Runs />);
    await userEvent.click(box('run-01'));
    const user = userEvent.setup();
    await user.keyboard('{Shift>}');
    await user.click(box('run-04'));
    await user.keyboard('{/Shift}');
    expect(['run-01', 'run-02', 'run-03', 'run-04'].map((n) => box(n).checked)).toEqual([true, true, true, true]);
    expect(box('run-05').checked).toBe(false);
    expect(headerBox().indeterminate).toBe(true);
    expect(screen.getByRole('region', { name: 'Selection' }).textContent).toContain('4 runs selected');
  });

  it('Shift+Space on a focused box extends the range too', async () => {
    render(<Runs />);
    await userEvent.click(box('run-02'));
    box('run-03').focus();
    const user = userEvent.setup();
    await user.keyboard('{Shift>}{ArrowDown}');
    box('run-04').focus();
    await user.keyboard(' {/Shift}');
    expect(['run-02', 'run-03', 'run-04'].map((n) => box(n).checked)).toEqual([true, true, true]);
  });

  it('header box selects the page, then "Select all" widens to every matching row', async () => {
    render(<Runs />);
    await userEvent.click(headerBox());
    const bar = screen.getByRole('region', { name: 'Selection' });
    expect(bar.textContent).toContain('5 runs selected');
    await userEvent.click(within(bar).getByRole('button', { name: 'Select all 12 runs' }));
    expect(screen.getByRole('region', { name: 'Selection' }).textContent).toContain('All 12 runs selected');
    // The pressed button goes; focus moves on to Clear selection, not to the page.
    expect(document.activeElement?.textContent).toBe('Clear selection');
    expect(handle!.target()).toEqual({ kind: 'matching', query: '', filters: { status: [] } });
    // Unticking one row from "every matching" leaves this page less that row.
    await userEvent.click(box('run-02'));
    expect(handle!.target()).toEqual({ kind: 'keys', keys: ['r1', 'r3', 'r4', 'r5'] });
  });

  it('planted regression: a selection never survives a change of search, filter, sort or page', async () => {
    render(<Runs />);
    await userEvent.click(headerBox());
    await userEvent.click(screen.getByRole('button', { name: 'Failed only' }));
    expect(screen.queryByRole('region', { name: 'Selection' })).toBeNull();
    expect(handle!.target()).toEqual({ kind: 'keys', keys: [] });
    // Going back to the first view does not bring the old selection back armed.
    act(() => handle!.setFilter('status', []));
    expect(screen.queryByRole('region', { name: 'Selection' })).toBeNull();
    await userEvent.click(headerBox());
    await userEvent.click(screen.getByRole('button', { name: /Name/ }));
    expect(screen.queryByRole('region', { name: 'Selection' })).toBeNull();
  });

  it('planted regression: two toggles in one tick both land', () => {
    render(<Runs />);
    act(() => { handle!.toggle('r1'); handle!.toggle('r2'); });
    expect(box('run-01').checked).toBe(true);
    expect(box('run-02').checked).toBe(true);
    expect(screen.getByRole('region', { name: 'Selection' }).textContent).toContain('2 runs selected');
  });

  it('a filter goes back to page 1', async () => {
    render(<Runs />);
    await userEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(handle!.page).toBe(2);
    await userEvent.type(screen.getByRole('textbox', { name: 'Search' }), 'run');
    expect(handle!.page).toBe(1);
  });

  it('url: query, filter, sort and page in the address; the selection never is', async () => {
    render(<Runs opts={{ url: true, sortKeys: ['name'] }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Failed only' }));
    await userEvent.click(screen.getByRole('button', { name: /Name/ }));
    await userEvent.click(headerBox());
    expect(window.location.search).toBe('?f.status=failed&sort=name');
    expect(screen.getAllByRole('checkbox').filter((c) => (c as HTMLInputElement).checked)).toHaveLength(5);
  });

  it('url: a shared link opens the same view', () => {
    window.history.replaceState(null, '', '/runs?q=run-1&sort=-name&page=1');
    render(<Runs opts={{ url: true, sortKeys: ['name'] }} />);
    const names = screen.getAllByRole('checkbox').slice(1).map((c) => c.getAttribute('aria-label'));
    expect(names).toEqual(['Select run-12', 'Select run-11', 'Select run-10']);
  });

  it('the count is announced politely', async () => {
    render(<Runs />);
    await userEvent.click(box('run-01'));
    await act(async () => { await new Promise((r) => setTimeout(r, 80)); });
    expect(announcerText('polite')).toContain('1 run selected');
  });

  it('without selectable the table draws no box column', () => {
    render(<Runs opts={{ selectable: false }} />);
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  });
});
