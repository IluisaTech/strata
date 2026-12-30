# DataGrid

> A sheet of cells over a whole dataset: drawn a window at a time, edited in place, saved together.

Import: `import { DataGrid } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Data display.

## When to use it
- Rows a person reads and edits cell by cell: a dataset, a table, a synced mailbox.
- Edits stage until one Save; pass onSave and return which rows saved, conflicted or failed. Conflicted rows stay staged.
- Give every read-only column, or the whole grid, its reason (readOnly), so an edit attempt says why.
- Pass views and the view handlers for saved filters; filterMode="server" when the rows are a server page.

## Use something else when
- For records a person opens, sorts and picks from, not edits. → `DataTable` ([card](data-table.md))
- For facts about one record. → `KeyValues` ([card](key-values.md))

## It replaces
- A spreadsheet library on a canvas: cells here are DOM, so screen readers, find in page and browser zoom work.
- DataTable with inputs in its cells: one tab stop per input and no staged save; DataGrid has one tab stop and the edit bar.

## Variants
- `DataGrid onSave`: An editable dataset: cells edit in place and stage; the bar under the grid saves them all at once.
- `DataGrid readOnly="…"`: Rows that change elsewhere (an app database, a synced source): the reason is drawn above the grid and read when someone tries to edit.
- `column readOnly="…"`: One column that cannot change here ("Synced from Outlook") while the rest stay editable: a lock on the header, the reason on hover and focus.
- `DataGrid views onSaveView`: Saved views: a named set of filters, sort and hidden columns, in the views menu.
- `DataGrid filterMode="server"`: The rows are a page of a larger set: the grid draws the view state and the app applies it with the same filterRows/sortRows grammar.
- `DataGrid onRowOpen`: An open button at the start of each row, for the row panel (history, links).

## States
- Loading (the grid's shape with placeholder rows)
- Empty (with the one action)
- Empty, filtered (Clear filters)
- Error (with Retry)
- Read-only (the reason above the grid)
- Editing (an editor in the cell; an invalid value stays with its error)
- Staged (a violet tint and corner mark on each edited cell, the edit bar)
- Saving (the bar is busy, cells stop editing)
- Conflict (the row is marked, the conflict bar offers Reload or Discard)
- Failed (the row is marked; the bar says why)

## Do
- Stage edits and save them together: one undo point, and conflicts surface before anything is overwritten.
- Resolve a save with conflicts and failed rows; the grid keeps them staged and says so.
- Give a read-only column its reason, so a person knows why the cell does not change.
- Use the same filterRows grammar on the server when the rows are a page of a larger set.

## Don't
- Write each cell as it is edited: there is no undo point and a concurrent change is lost.
- Put buttons or links inside cells: the cell is the keyboard stop; use onRowOpen or columnActions.
- Use it for a list of records to open: that is a DataTable.

## Accessibility
- Role grid with aria-rowcount and aria-colcount over the whole set, aria-rowindex on every drawn row, so a virtualized grid reads as the full table.
- One tab stop (roving tabindex); arrows, Home/End, Ctrl+Home/End and Page Up/Down move; Enter or F2 edits, Escape cancels, typing starts an edit.
- Column headers carry aria-sort; Enter, Alt+Down, Shift+F10 or the context-menu key opens the column menu, and focus returns to the header.
- Edited, empty, conflicted and failed cells say so in words, not only with the bar; read-only cells carry aria-readonly and their reason.
- Saves, pastes and conflicts are announced through the kit announcer; the edit bar's count is a polite live region.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| DataGrid | `label` (required) | `string` |  | The grid's name ("Invoices"): read when focus enters it. |
| DataGrid | `rows` (required) | `readonly T[]` |  | The rows, as read. Staged edits are drawn over them, never written into them. |
| DataGrid | `rowKey` (required) | `(row: T) => string` |  | A stable, unique key for each row: the key of staged edits, conflicts and `onReloadRows`. |
| DataGrid | `columns` (required) | `readonly GridColumn<T>[]` |  | The columns, in order (`GridColumn`: kind, width, read-only reason, sort/filter/hide switches). |
| DataGrid | `status` | `'ready' \| 'loading' \| 'error'` | `'ready'` | `loading` draws the grid's shape with placeholder rows; `error` the failure in the body, with Retry. Default `ready`. |
| DataGrid | `error` | `unknown` |  | `status="error"`: the thrown value. |
| DataGrid | `onRetry` | `(() => void)` |  | `status="error"`: Retry. |
| DataGrid | `empty` | `ReactNode` |  | The empty grid's sentence. Default "No rows yet." |
| DataGrid | `emptyAction` | `ReactNode` |  | The empty grid's one action (an "Add data" button). |
| DataGrid | `readOnly` | `string` |  | The whole grid is read-only, and why ("Rows in an app database change through its migrations"). The reason is drawn above the grid and read when someone tries to edit. |
| DataGrid | `onSave` | `((edits: GridEdits) => Promise<GridSaveResult>)` |  | Writes the staged edits; resolve with what happened to each row. Rows in `conflicts` and `failed` stay staged. Without it the grid is read-only. |
| DataGrid | `onReloadRows` | `((keys: string[]) => void \| Promise<void>)` |  | Re-reads rows that came back as conflicts. The edits to them stay staged, to be saved against the new version. |
| DataGrid | `edits` | `GridEdits` |  | The staged edits, for an app that holds them (to warn before leaving). With `onEditsChange`. |
| DataGrid | `onEditsChange` | `((edits: GridEdits) => void)` |  | Called with the staged edits after every change. |
| DataGrid | `view` | `GridViewState` |  | The filters, sort and hidden columns, for an app that holds them. With `onViewChange`. |
| DataGrid | `defaultView` | `GridViewState` |  | The first view state when the grid holds its own. |
| DataGrid | `onViewChange` | `((view: GridViewState) => void)` |  | Called with the view state after every change (a filter, a sort, a column hidden, a view picked). |
| DataGrid | `views` | `readonly GridView[]` |  | Saved views, listed in the views menu. |
| DataGrid | `activeViewId` | `string \| null` | `null` | The saved view shown, `null` for all rows. |
| DataGrid | `onSelectView` | `((id: string \| null) => void)` |  | A view was picked (`null`: all rows). The grid loads its state. |
| DataGrid | `onSaveView` | `((name: string, state: GridViewState) => void)` |  | Saves the current state as a new view. |
| DataGrid | `onUpdateView` | `((id: string, state: GridViewState) => void)` |  | Saves the current state over the active view. |
| DataGrid | `onDeleteView` | `((id: string) => void)` |  | Deletes the active view. |
| DataGrid | `filterMode` | `'client' \| 'server'` | `'client'` | `client` (default): the grid filters and sorts `rows`. `server`: `rows` are already the view's; the grid only draws it. |
| DataGrid | `total` | `number` |  | Every row there is, when `rows` is a page of them (`filterMode="server"`): the count line reads "40 of 1,204 rows". |
| DataGrid | `columnActions` | `((column: GridColumn<T>) => MenuEntry[])` |  | The app's own column-menu rows after the kit's ("Distribution", "Edit field"). |
| DataGrid | `onRowOpen` | `((row: T) => void)` |  | Draws an open button at the start of each row (the row panel: history, links). |
| DataGrid | `rowLabel` | `((row: T) => string)` |  | The row's name, for its open button ("Open INV-204"). Default: the first column's text. |
| DataGrid | `actions` | `ReactNode` |  | More controls at the end of the toolbar (Export, Add row). |
| DataGrid | `density` | `'compact' \| 'default' \| 'comfortable'` | `'default'` | Row height: `compact` 32 px, `default` 36 px, `comfortable` 44 px. |
| DataGrid | `rules` | `'grid' \| 'rows'` | `'grid'` | Lines: `grid` (default, a line between columns too) or `rows`. |
| DataGrid | `height` | `number` | `480` | The grid's height in px, header included. Default 480. |
| DataGrid | `overscan` | `number` | `6` | Rows drawn beyond the visible ones, each way. Default 6. |
| DataGrid | `noun` | `[string, string]` | `['row', 'rows']` | The row noun for the count line: `['row', 'rows']`, `['message', 'messages']`. |
| DataGrid | `className` | `string` | `''` | Layout only, on the outer wrapper. |

## Example

The code the site runs on its DataGrid page (`#/data-grid`), which has 2 more.

```tsx
import { useState } from 'react';
import { DataGrid, type GridColumn, type GridEdits, type GridSaveResult } from '@iluisa/strata/kit';

type Invoice = { id: string; vendor: string; amount: number; paid: boolean; due: string; status: string; source: string };

const start: Invoice[] = [
  { id: 'i1', vendor: 'Northwind steel', amount: 12400, paid: false, due: '2026-12-04', status: 'Open', source: 'AAMkAGI2-01' },
  { id: 'i2', vendor: 'Harbor concrete', amount: 8250, paid: true, due: '2026-11-18', status: 'Closed', source: 'AAMkAGI2-02' },
  { id: 'i3', vendor: 'Ridge electrical', amount: 3100, paid: false, due: '2026-12-11', status: 'Open', source: 'AAMkAGI2-03' },
  { id: 'i4', vendor: 'Summit glazing', amount: 19800, paid: false, due: '2026-12-20', status: 'Open', source: 'AAMkAGI2-04' },
  { id: 'i5', vendor: 'Cedar plumbing', amount: 2240, paid: true, due: '2026-11-02', status: 'Closed', source: 'AAMkAGI2-05' },
];

const columns: GridColumn<Invoice>[] = [
  { key: 'vendor', header: 'Vendor', width: 200 },
  { key: 'amount', header: 'Amount', kind: 'number' },
  { key: 'paid', header: 'Paid', kind: 'boolean' },
  { key: 'due', header: 'Due', kind: 'date' },
  { key: 'status', header: 'Status', kind: 'select', options: ['Open', 'Closed'] },
  { key: 'source', header: 'Message id', readOnly: 'Synced from Outlook', mono: true, width: 140 },
];

/**
 * Edits stage until Save. One edit is already staged on "Summit glazing", which someone else changed since
 * it was read: Save keeps that row staged under the conflict bar.
 */
export default function StagedEdits() {
  const [rows, setRows] = useState(start);
  const [edits, setEdits] = useState<GridEdits>({ i4: { amount: 21000 } });
  const save = async (staged: GridEdits): Promise<GridSaveResult> => {
    await new Promise((done) => setTimeout(done, 600));
    const keys = Object.keys(staged);
    const conflicts: string[] = keys.filter((k) => k === 'i4');
    const saved = keys.filter((k) => !conflicts.includes(k));
    setRows((all) => all.map((r) => (saved.includes(r.id) ? ({ ...r, ...staged[r.id] } as Invoice) : r)));
    return { saved, conflicts, failed: [] };
  };
  return (
    <DataGrid<Invoice>
      label="Invoices"
      rows={rows}
      rowKey={(r) => r.id}
      rowLabel={(r) => r.vendor}
      columns={columns}
      height={240}
      edits={edits}
      onEditsChange={setEdits}
      onSave={save}
      onReloadRows={async () => { await new Promise((done) => setTimeout(done, 300)); }}
    />
  );
}
```
