# DataTable

> Records in rows and columns: sort, select, open, with loading, empty and error built in.

Import: `import { DataTable, type Column, NameCell, formatUsd } from '@iluisa/strata/kit';` · Core component. · Category: Data display.

## When to use it
- A set of records a person compares across the same fields: services, invoices, runs.
- Lead each row with NameCell (the name, then one muted line); put states in a StatusTag column.
- Let a row open its record (onRowClick); mark the open one with selectedKey.
- Pass state (loading, empty, error) to the table itself, so the frame stays put while the data changes; give empty the next step, or an empty-filtered message when a filter emptied it.
- Put row actions in a last ghost Menu column, and a Pager under a long list.

## Use something else when
- For facts about one record. → `KeyValues` ([card](key-values.md))
- For the few records that need someone now. → `List` ([card](list.md))
- For records as cards a person picks from. → `Surface` ([card](surface.md))

## It replaces
- Hand-built `<table>` markup: sorting, every state and row focus come with DataTable.
- `TableFrame`: folded in 0.2.0.
- loading ? `<Skeleton/>` : `<DataTable/>`: pass state; the table draws its header and placeholder rows (codemod-states).

## Variants
- `sort + onSortChange (controlled)`: A server-sorted table. The table draws the arrow and `aria-sort` from `sort`, calls `onSortChange` on a header press and keeps the rows in the order given; a column with `sortable` (no compare) gets the header button.
- `valign="top" (table or Column)`: One-line cells line up with the first line of a two-line name instead of floating mid-row.
- `onRowDoubleClick`: A double-click opens the row, Finder and Drive style, while a click selects; fields, menus and buttons other than the name keep their own.
- `selectedKey`: The selected row takes the selected fill (an ink wash, visible on any surface in both themes); the first column is at the body weight.
- `headless`: No visible header row for a short list whose cells say what they are; the headers stay for assistive technology.
- `Column.sort + defaultSort`: The header becomes a sort button with `aria-sort` and ↑ or ↓; `sortFirst: 'desc'` for a number you rank by.
- `rowHref + onRowClick`: The first cell becomes a real link (new tab, copy link); a plain click still calls `onRowClick` so the router navigates.
- `onRowClick alone`: The row itself is the target, for a route with no URL of its own.
- `Column.flex / width`: One flexible column takes the slack; give every other column a width.
- `Column.align / mono / muted`: Right-align a quantity (headers like "Count" or "Size" are right-aligned automatically); tabular figures; a quieter meta column.
- `footer`: A total row keyed by column, in a `<tfoot>`.
- `rules="grid"`: A line between columns as well as rows, for a sheet of figures read across and down (a price list, a capacity plan). `rules="none"` keeps only the header's line, for a short list that reads as text. Default `rows`.
- `striped`: A quiet fill on every other row, for a wide row the eye must follow across. Off by default: on a short table the stripes are noise.
- `density`: `compact` (32 px rows) for a long list read at a glance, `comfortable` (44 px) for a short table of wrapping cells; `default` 36 px. `dense` is the deprecated name for `compact`.
- `header="tinted"`: The header row on a faint band, for a long or `grid` table whose header must read as apart from the rows.
- `arrowKeys`: ArrowUp and ArrowDown move to the next clickable row and choose it, so a readout beside the table can be walked.
- `editedKeys`: Rows with changes not applied yet get the violet edge and say "Edited" to assistive technology; pair with `PendingChangesBar`.
- `height="fill"`: The page's main table, where the list is the page (a members or tokens list). The frame takes what is left of the page's viewport after the content above and below it, so the page does not scroll past it; the rows scroll inside under a pinned header. Never below about six rows: a short window scrolls the page instead.
- `height="bounded" (default)`: Any other table: at most `--table-max-h` (`min(30rem, 60vh)`, the header and about twelve rows), then the rows scroll inside under a pinned header. A shorter table is its content height, no empty box. A bounded table that starts on the first screen also stops above the fold (`--table-room`, never under six rows): 24 px, or the page padding or pager below it when that is short, so the page itself does not scroll a few px: its bottom edge stays in sight, so the wheel never scrolls rows inside a box whose end the reader cannot see. Long lists page rather than nest a scroller; a page with one list may fill the viewport with it. A secondary table here is short enough to sit whole on a screen.
- `height="auto"`: No cap, for a table inside a container that already sizes or scrolls it: a dashboard tile or a fixed-height widget.
- `boxed={false}`: Boxed is the default. Opt out only where the table sits in a container the CSS cannot see: a hand-built bordered card, a chat bubble, a dashboard tile. Better, make that container a bordered `Surface`.
- `a row-actions column`: The last column, about `3rem`, right-aligned: a ghost `Menu` with `size="icon-sm"`, named "Actions for <row name>", its header visually hidden (`header: <span className="sr-only">Actions</span>`, `align: 'right'`). A destructive item goes last, after a separator. With `onRowClick` the menu's clicks and keys stay its own; give the rows a `rowHref` (or `rowTarget="inner"`) too, so the row is not a button with a button inside it.
- `Pager under the table`: A long list pages: `Pager` right under the table, shown only when there is more than one page and the rows are ready.
- `NameCell sub`: An id, an owner or an address under the name, so it never needs its own column. A two-line row is about 50 px (the pair keeps 6 px above and below it); a one-line row stays 36 px.

## States
- failed (`state="error"`: the header kept, the thrown message and Retry in its first row, and nothing else)
- loading (`state="loading"`: the header kept, placeholder rows the shape of the rows to come)
- empty (`state="empty"`: the header kept, one compact empty-state row)
- rows
- row hover (an ink wash)
- selected row (a stronger wash, aria-current)
- rules (rows, grid, none), striped, density, tinted header
- scrolling (data-overflow: a visible rail under the table, the first column sticky with a hairline once scrolled, the cut end faded)
- capped (data-table-height bounded or fill: past the cap the rows scroll inside, the header row pinned with its rule)
- boxed (the default at the top level; not inside a bordered Surface, open readout, dialog, sheet, flyout, popover or menu)

## Do
- Drive every state through `state` (`loading`, `empty`, `error`): pass the thrown value to `error` and a retry to `onRetry`, so a failed read never says "there are none"; give `empty` what the list holds and the next step, and a `StateMessage kind="empty-filtered"` when a filter emptied it.
- Make the first column the name, and give rows an `rowHref` when the detail has a URL.
- Give the table a `caption`; it names the table and its scroll region.
- Give the page's one main table `height="fill"`; leave every other table on the bounded default.
- On a page of bordered `Surface`s, put a table in its own bordered `Surface` so its heading matches its siblings.

## Don't
- Write a raw `<table>` in a screen; `count` in `@iluisa/strata/rails` counts them.
- Draw the first (name) column in mono.
- Add a separate "View" button per row; the row opens the detail.
- Use a table for activity, destinations or delivery progress; those use layouts that follow the task.
- Wrap a table in a bordered div of your own, or a bordered `Surface` inside another box; the kit boxes it once.
- Let a wide table widen the page; it scrolls inside its frame.
- Wrap a table in your own `max-h-*` scroll box; use `height`, so the header stays pinned and there is one scroll region.

## Accessibility
- A real `<table>` with `scope="col"` headers and an optional visually hidden `<caption>`; a footer's first cell is a row header.
- The scroll frame is a `role="region"` named by `caption` (or "Data table"). It is a tab stop only while it scrolls, so a wide or tall table can be scrolled from the keyboard and a table that fits adds no empty stop; its ring is drawn inside the frame. The visible rail under it is `aria-hidden` and pointer-only.
- When the row that held focus is removed (a delete confirmed from its row menu), focus moves to the row now in its place, or the new last row, or the table; never to `<body>`.
- With `rowHref`, the first-cell link is the keyboard target; with only `onRowClick`, the row is `role="button"`, `tabIndex={0}`, and activates on Enter and Space pressed on the row itself. A click, Enter or Space on a control inside the row stays with that control.
- The selected row carries `aria-current="true"` as well as the tint.

## Functions
- `formatUsd(n: number | null | undefined, opts?: { whole?: boolean; small?: 4 | 2; empty?: string; }): string`: A dollar amount, grouped: "$3,200.43 of $6,000.00". One formatter: - grouped thousands at every size ("$12,480.00"); - cents by default; `whole` for an estimate where cents add nothing ("$2,884"); - below $1, four decimals by default (usage is metered in fractions of a cent: "$0.0042"); `small: 2` for a plain price; - exactly 0 is "$0.00", or "$0" with `whole`, so a column of whole dollars stays whole; no number (`null`, NaN) is `empty` ("—").

## Types
- `Column<T>`: One column of a `DataTable`: its header, how it draws a cell, and how it sizes and sorts. Give every column a `width` except the one `flex` column. Its fields are in the props table.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| DataTable | `columns` (required) | `Column<T>[]` |  | The columns, in display order: each one's header, how it renders a cell, and whether it sorts. |
| DataTable | `rows` (required) | `T[]` |  | The rows to draw, in display order. The table sorts them only when a column with `sort` is chosen and `sort` is uncontrolled. |
| DataTable | `rowKey` (required) | `(row: T) => string` |  | A stable, unique key for each row. It also matches `selectedKey` and `editedKeys`. |
| DataTable | `list` | `TableListBinding<T>` |  | A list's state from `useListState` (`list.table`): sets `sort` and `onSortChange` and draws the selection column first. The rows are given already filtered, sorted and paged (`list.apply`). |
| DataTable | `onRowClick` | `((row: T) => void)` |  | Called when a row is clicked, or activated with Enter or Space. With it the row is a button (a tab stop with a hover), unless `rowHref` or `rowTarget="inner"` makes an inner control the keyboard target. A click or a key on a control inside the row (a row-actions `Menu`, a checkbox) stays with that control in every mode. With a row-actions column, give `rowHref` (or `rowTarget="inner"`), so the menu is not a button inside a button. |
| DataTable | `onRowDoubleClick` | `((row: T) => void)` |  | Called on a double-click on a row, to open it while a single click selects. Pointer only; the keyboard opens through the row's link or button. A double-click on a control inside the row is left to it. |
| DataTable | `valign` | `'top' \| 'middle'` | `'middle'` | Where body cells sit in a taller row, for every column that does not set `Column.valign`. `top` lines one-line cells up with the first line of a two-line name. |
| DataTable | `rowClickable` | `((row: T) => boolean)` |  | Which rows `onRowClick` and `onRowDoubleClick` apply to. A row it returns false for gets no click handler, role, tab stop, cursor or hover (a file row in a folder browser). Default: every row. |
| DataTable | `rowTarget` | `'row' \| 'inner'` | `'row'` | What the keyboard targets when a row is clickable. (1) `'row'` (default): the row is the button. With `rowHref`, the link in the first cell is the target instead. (2) `'inner'`: the row widens the pointer target only, as in a file list. The row is not focusable and has no `role="button"`; the control you render in the row (a Name button or link that calls the same action) is the one tab stop. In both, a click or a key on a control inside the row (`a`, `button`, `input`, `select`, `textarea`, `[role="button"]`, …) is left to that control. |
| DataTable | `rowHref` | `((row: T) => string)` |  | The row's address. The first cell's content becomes a real link (open in a new tab, copy the link), and a plain click still calls `onRowClick`, so your router keeps owning navigation. With an href the row is not `role="button"`: the link is the keyboard target, since a button containing a link would nest two targets. |
| DataTable | `error` | `unknown` |  | The read failed. The table renders the failure with Retry **and nothing else**, never the empty state, which would say "there are none" about a list that could not be read. |
| DataTable | `onRetry` | `(() => void)` |  | Called by the Retry button shown with `error` or `state="error"`. Without it there is no Retry. |
| DataTable | `selectedKey` | `string \| null` |  | The key of the selected row. It gets the selected fill and `aria-current`. |
| DataTable | `density` | `'compact' \| 'default' \| 'comfortable'` |  | Row height: `compact` 32 px (a long list read at a glance), `default` 36 px, `comfortable` 44 px (a short table of prose-like cells). |
| DataTable | `rules` | `'rows' \| 'grid' \| 'none'` | `'rows'` | The lines between cells. `rows` (default): a hairline under each row. `grid`: column lines too, for figures read across and down. `none`: only the header's line, for a short list that reads as text. |
| DataTable | `striped` | `boolean` | `false` | A quiet fill on every other row, for a wide row the eye follows across. Default `false`. |
| DataTable | `header` | `'plain' \| 'tinted'` | `'plain'` | `tinted`: the header row on a faint band, for a long table whose header must read as apart. Default `plain`. |
| DataTable | `state` | `KitState` |  | The region's state, drawn inside the table's frame: (1) `loading`: the header and `placeholderRows` placeholder rows, after the loading delay. (2) `refreshing`: a line under the header, over the current rows. (3) `empty`: the `empty` message. (4) `error`: `error`, with Retry when `onRetry` is set. (5) `denied`: the access message (or an `empty` element), `stale`. Inside an `AsyncRegion` the region's state is used when this is not set. |
| DataTable | `placeholderRows` | `number` | `5` | How many placeholder rows `state="loading"` draws. Default 5. |
| DataTable | `staleNote` | `ReactNode` |  | The sentence `state="stale"` draws over the rows. A default sentence is used when unset. |
| DataTable | `empty` | `ReactNode` |  | What to say when there are no rows. A bare string is fine. With `state="denied"`, an element passed here replaces the default access message, so pass the empty message only while the state is `empty`. |
| DataTable | `caption` | `string` |  | Names the table for assistive technology. Visually hidden. |
| DataTable | `headless` | `boolean` | `false` | No visible header row (a short list whose cells say what they are); the headers stay for assistive technology. Sorting needs the header, so a headless table keeps `defaultSort` only. |
| DataTable | `footer` | `Partial<Record<string, ReactNode>>` |  | A total row under the rows, keyed by column. Rendered in a `<tfoot>` so it is announced as a summary and never sorted with the data; the first column's cell is its row header. |
| DataTable | `defaultSort` | `TableSort` |  | The order the table opens in, by a column that has `sort`. |
| DataTable | `sort` | `TableSort \| null` |  | The sort order, controlled. When set (`null` means unsorted) the table draws the arrow and `aria-sort` from it, calls `onSortChange` on a header press and leaves the rows in the order given, for a server that sorts. Columns with `sort` or `sortable` get the header button. |
| DataTable | `onSortChange` | `((next: TableSort) => void)` |  | Called with the next order when a sortable header is pressed: the same column flips direction, a new column starts at its `sortFirst` (default ascending). Required to change the order when `sort` is controlled. |
| DataTable | `arrowKeys` | `boolean` | `false` | ↑ and ↓ move focus to the next clickable row and select it (`onRowClick`), so a readout beside the table follows the keyboard. Default `false`. |
| DataTable | `editedKeys` | `string[]` |  | Keys of rows with a staged edit. Each row is tinted, with a corner mark, and says "edited" to assistive technology. |
| DataTable | `height` | `'auto' \| 'fill' \| 'bounded'` | `'bounded'` | How tall the table may grow before its rows scroll inside the frame, under a pinned header row. (1) `'bounded'` (default): at most `--table-max-h` (about 12 rows; 60 % of a short window), and never past the fold when it starts on the first screen (`--table-room`). (2) `'fill'`: the page's main table (a list page). It takes what is left of the page's viewport, so the page does not scroll past it. (3) `'auto'`: no cap, for a table inside a container that already scrolls or sizes it (a dashboard tile, a fixed-height widget). A shorter table keeps its content height in every mode. |
| DataTable | `dense` | `boolean` | `false` | Shorter rows, for a long list read at a glance. Default `false`. |
| DataTable | `loading` | `boolean` | `false` | Draws five generic placeholder rows (three bars each, no header) in place of the table, at once. Use `state="loading"` instead. Default `false`. |
| DataTable | `boxed` | `boolean` |  |  |
| Column<T> | `key` (required) | `string` |  | Unique within the table; the sort key the table reports. |
| Column<T> | `header` (required) | `ReactNode` |  | The column's heading. A row-actions column still names itself for a screen reader: `<span className="sr-only">Actions</span>`. |
| Column<T> | `render` (required) | `(row: T) => ReactNode` |  | Draws one row's cell. |
| Column<T> | `align` | `'left' \| 'right'` |  | `right` for numbers and a row-actions column. |
| Column<T> | `valign` | `'top' \| 'middle'` |  | Where a cell's content sits in a taller row. `top` lines a one-line cell up with the first line of a two-line neighbour (a name over its meta line). Unset, the table's `valign`, else `middle`. |
| Column<T> | `width` | `string` |  | Explicit width (`'8rem'`). Give every column one except the flexible one. |
| Column<T> | `flex` | `boolean` |  | The column that absorbs the slack. Exactly one per table. |
| Column<T> | `mono` | `boolean` |  | Tabular figures for ids, versions and counts, in the sans face (monospace is for code only). |
| Column<T> | `muted` | `boolean` |  | Quieter rank: meta, not data. |
| Column<T> | `sort` | `((a: T, b: T) => number)` |  | Makes the header a sort button. Compares two rows ascending; the table reverses it for descending and marks the header with `aria-sort`. |
| Column<T> | `sortFirst` | `'asc' \| 'desc'` |  | The direction of the first click: `desc` for a number you rank by (score, cost). |
| Column<T> | `sortable` | `boolean` |  | A header sort button with no compare, for a table the server sorts (`sort` / `onSortChange` on the table). |
| Column<T> | `phone` | `'title' \| 'status' \| 'fact' \| 'action' \| 'hide'` |  | The column's place in the **phone row**. When one column is `'title'`, a phone (`usePhone()`) draws each row as one stacked cell instead of a scrolled table: (1) `'title'`: the row's name, first on the first line; (2) `'status'`: beside the title on the same line (a `StatusTag`; it wraps under a long title, never onto the facts line); (3) `'fact'` (the default for any other column): one `DotFacts` line under the title, in the columns' order, empty cells dropped; (4) `'action'`: kept as its own trailing column (a menu, a button); (5) `'hide'`: not on a phone. Without a `'title'` column the table is unchanged on a phone. |
| NameCell | `name` (required) | `ReactNode` |  | The row's name, in medium ink on one line; truncated when too long. |
| NameCell | `sub` | `ReactNode` |  | What identifies it under the name (an id, an owner, an address), muted and truncated. Omitted when empty. |

## Taste rules that name it
- T-14 Use the kit component when one covers the job: Never hand-roll markup the kit already covers. Pick from the 58-component core first (`llms.txt`); a specialist only when the core has nothing. These raw elements have kit components (see TASTE.md).
- T-17 One component, all its states: Every data-bearing component takes `state`, one of `ready`, `loading`, `refreshing`, `stale`, `empty`, `error` or `denied`. It can also inherit the state from `AsyncRegion`. The component draws that state inside its own frame. A page never writes `loading ? <Skeleton/> : <X/>` beside it.
- T-25 The plane rule: most content sits on the canvas: Five things may draw a bordered plane (see TASTE.md).
- T-26 A top-level table is boxed: A table at the top level of a page is boxed: border, 8px radius and surface fill, scrolling inside the box. Inside a `Surface`, a split, a dialog, a drawer, a popover or a menu, it runs to that container's edges. `DataTable` and `List` do this for you.
- T-39 The kit draws loading, on the kit clock: Nothing is shown for the first second of a load. A placeholder, once shown, is held for at least 400 ms. After 3 s, progress appears. After 10 s, the load moves to the background. A refetch never shows skeletons. Never write a hand spinner or `animate-pulse`; use `Progress`, `Button busy` or the component's `state`.

## Example

The code the site runs on its DataTable page (`#/data-table`), which has 7 more.

```tsx
import { DataTable, NameCell, StatusTag } from '@iluisa/strata/kit';

type Service = {
  name: string;
  env: string;
  state: 'ready' | 'pending' | 'failed';
  replicas: number;
};

const rows: Service[] = [
  { name: 'payments', env: 'prod', state: 'ready', replicas: 3 },
  { name: 'invoices', env: 'prod', state: 'pending', replicas: 2 },
  { name: 'notifier', env: 'staging', state: 'failed', replicas: 1 },
];

export default function Default() {
  return (
    <DataTable<Service>
      caption="Services"
      rows={rows}
      rowKey={(r) => r.name}
      columns={[
        {
          key: 'name',
          header: 'Name',
          flex: true,
          render: (r) => <NameCell name={r.name} sub={r.env} />,
        },
        {
          key: 'state',
          header: 'State',
          width: '9rem',
          render: (r) => <StatusTag state={r.state} />,
        },
        {
          key: 'replicas',
          header: 'Replicas',
          width: '6rem',
          align: 'right',
          render: (r) => r.replicas,
        },
      ]}
    />
  );
}
```
