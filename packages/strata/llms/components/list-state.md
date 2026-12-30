# useListState

> One shape for a list's search, filters, sort, page and selection, taken by DataTable in one prop, with SelectionBar for "Select all" and bulk actions.

Import: `import { useListState, SelectionBar } from '@iluisa/strata/kit/state';` · Specialist component: reach for the core set first. · Category: Data display.

## When to use it
- A list with a search, filters, paging or bulk actions.
- Pass list.table to DataTable, list.pager(total) to Pager, and act on list.target(): picked keys, or the search and filters when every matching row is selected.
- url: true keeps the search, filters, sort and page in the address; the selection never is.

## Use something else when
- For one value in the address; use useUrlState. → `useUrlState` ([card](url-state.md))

## It replaces
- a selection Set beside the table and a hand-drawn select-all: it keeps rows selected after a filter hides them, and "select all" means a different thing on every page.

## Variants
- `url: true | { prefix }`: The search, filters and sort replace the entry; the page pushes. The selection is never in the address.
- `selectable`: A box column first in the table: Shift-click sets a range, the header box selects the page.
- `list.apply(rows, { columns, match })`: Filters, sorts and pages rows held in memory. A server-side list passes its own page and total instead.
- `SelectionBar`: "3 selected", "Select all 120 runs" once the page is selected, Clear selection, and the bulk actions.

## States
- nothing selected
- some rows
- this page
- every matching row
- filtered to none

## Do
- Act on `list.target()`: hand-picked keys, or the search and filters for "every matching row", so a bulk action never needs keys it was not shown.
- Name rows for their boxes with `rowLabel` ("Select api-gateway").

## Don't
- Keep a selection across a change of search, filter, sort or page: the hook clears it so it never covers rows the person cannot see.
- Draw your own select-all: the header box and `SelectionBar` are the one path.

## Accessibility
- Every box is a native checkbox with a name; the header box is mixed while some of the page is selected.
- Shift+Space on a focused box extends the range like Shift-click.
- The selection count is said politely as it changes ("3 selected", "Selection cleared").

## Functions
- `useListState(options?: ListStateOptions<T>): ListState<T>`: A list's search, filters, sort, page and selection, in one shape (optionally in the address).

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| useListState() | `query` | `string` |  |  |
| useListState() | `setQuery` | `(q: string) => void` |  |  |
| useListState() | `filters` | `Filters` |  |  |
| useListState() | `setFilter` | `(key: string, values: string[]) => void` |  |  |
| useListState() | `clearFilters` | `() => void` |  |  |
| useListState() | `sort` | `TableSort \| null` |  |  |
| useListState() | `setSort` | `(next: TableSort \| null) => void` |  |  |
| useListState() | `page` | `number` |  |  |
| useListState() | `setPage` | `(page: number) => void` |  |  |
| useListState() | `pageSize` | `number` |  |  |
| useListState() | `apply` | `(rows: T[], opts?: ListApplyOptions<T> \| undefined) => ListView<T>` |  | Filters, sorts and pages rows held in memory. A server-side list passes its own page instead. |
| useListState() | `pager` | `(total: number) => { page: number; totalPages: number; onChange: (page: number) => void; }` |  | The `Pager` props for `total` matching rows. |
| useListState() | `selection` | `{ keys: ReadonlySet<string>; mode: SelectionMode; }` |  |  |
| useListState() | `isSelected` | `(key: string) => boolean` |  |  |
| useListState() | `toggle` | `(key: string, opts?: { shift?: boolean \| undefined; order?: readonly string[] \| undefined; } \| undefined) => void` |  | Toggles one row; `shift` with the page's keys in `order` sets the range from the last box pressed. |
| useListState() | `selectPage` | `(keys: readonly string[]) => void` |  |  |
| useListState() | `selectAllMatching` | `() => void` |  |  |
| useListState() | `clearSelection` | `() => void` |  |  |
| useListState() | `selectedCount` | `(total: number) => number` |  | How many rows the selection covers, given the matching `total`. |
| useListState() | `target` | `() => ListTarget` |  | What a bulk action acts on. |
| useListState() | `table` | `TableListBinding<T>` |  | The one prop `DataTable` takes. |
| SelectionBar | `list` (required) | `ListState<T>` |  | The list's state, from `useListState`. |
| SelectionBar | `total` (required) | `number` |  | How many rows match the search and filters, across every page. |
| SelectionBar | `noun` | `readonly [string, string]` | `['row', 'rows']` | The rows' noun, singular and plural. Default `['row', 'rows']`. |
| SelectionBar | `children` | `ReactNode` |  | The bulk actions. They read what to act on from `list.target()`. |
| SelectionBar | `className` | `string` | `''` |  |

## Example

The code the site runs on its useListState page (`#/list-state`).

```tsx
import { Search } from 'lucide-react';
import { Button, DataTable, Field, Input, Pager, SegmentedControl, StatusTag, type Column } from '@iluisa/strata/kit';
import { SelectionBar, useListState } from '@iluisa/strata/kit/state';

type Run = { id: string; name: string; status: 'succeeded' | 'failed' | 'running'; minutes: number };

const RUNS: Run[] = Array.from({ length: 34 }, (_, i) => ({
  id: `run-${1240 - i}`,
  name: ['payments', 'search', 'billing', 'gateway', 'notifier'][i % 5] + ` #${1240 - i}`,
  status: i % 7 === 2 ? 'failed' : i === 0 ? 'running' : 'succeeded',
  minutes: 3 + ((i * 7) % 11),
}));

const COLUMNS: Column<Run>[] = [
  { key: 'name', header: 'Run', flex: true, render: (r) => r.name, sort: (a, b) => a.name.localeCompare(b.name) },
  { key: 'status', header: 'Status', width: '8rem', render: (r) => <StatusTag state={r.status} /> },
  { key: 'minutes', header: 'Minutes', width: '6rem', align: 'right', mono: true, render: (r) => r.minutes, sort: (a, b) => a.minutes - b.minutes, sortFirst: 'desc' },
];

// The search, the status filter, the sort and the page live in the address
// (`url: { prefix }`), so the link in the address bar opens this exact view
// and Back steps through pages. Typing and filtering replace the entry; a
// page pushes one. The selection stays on this screen: a link never carries
// a half-finished bulk action. Changing the view clears it.
export default function AFilteredListInTheAddress() {
  const list = useListState<Run>({
    url: { prefix: 'runs.' },
    pageSize: 8,
    filters: { status: [] },
    sortKeys: ['name', 'minutes'],
    selectable: true,
    rowLabel: (r) => r.name,
  });
  const view = list.apply(RUNS, {
    columns: COLUMNS,
    match: (r, { query, filters }) =>
      r.name.includes(query.trim().toLowerCase()) && (filters.status.length === 0 || filters.status.includes(r.status)),
  });
  const status = list.filters.status[0] ?? 'all';
  return (
    <div className="page-content-read space-y-3">
      <div className="flex flex-wrap items-end gap-4">
        <Field label="Search runs">
          <Input type="search" value={list.query} onChange={(e) => list.setQuery(e.target.value)} prefix={<Search aria-hidden className="h-4 w-4" />} />
        </Field>
        <SegmentedControl
          label="Status"
          value={status}
          onChange={(v) => list.setFilter('status', v === 'all' ? [] : [v])}
          segments={[{ value: 'all', label: 'All' }, { value: 'failed', label: 'Failed' }, { value: 'succeeded', label: 'Succeeded' }]}
        />
      </div>
      <SelectionBar list={list} total={view.total} noun={['run', 'runs']}>
        <Button size="sm" variant="secondary">Re-run</Button>
      </SelectionBar>
      <DataTable caption="Runs" columns={COLUMNS} rows={view.rows} rowKey={(r) => r.id} list={list.table} empty="No runs match." />
      <Pager {...list.pager(view.total)} />
    </div>
  );
}
```
