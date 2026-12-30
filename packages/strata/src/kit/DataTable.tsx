/**
 * Aligned record comparison. Choose the layout for the task: an activity
 * list, a set of destinations or a delivery's progress need not be a table;
 * use one when aligned comparisons help.
 *
 * How it draws:
 *  - **36 px rows** (32 compact, 44 comfortable), one padding, a hairline
 *    under each row, no zebra and a plain header unless asked (`rules`,
 *    `striped`, `header`: the kit's one table look, `table.css`).
 *  - **Sentence-case headers** in the label step: a column called
 *    "Environment" is easier to read than one called "ENVIRONMENT" and does
 *    not compete with the data under it.
 *  - **The first column is the name and it is the link.** Row click opens the
 *    detail; there is no separate "View" button. `onRowClick` makes the row a
 *    `<tr>` with `role="button"`, `tabIndex` and Enter/Space; with `rowHref`
 *    the first cell is a real link and the keyboard target instead.
 *  - **Columns are sized to their content**, with one flexible column
 *    (`flex: true`) taking the slack, so a short id never wraps onto two
 *    lines beside blank margin.
 */
import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type MutableRefObject, type ReactNode, type Ref } from 'react';
import { Skeleton } from './Surfaces';
import { EmptyStateBody } from './internal/EmptyStateBody';
import { ErrorState } from './ErrorState';
import { Progress } from './Progress';
import { StateMessage } from './StateMessage';
import { BACKGROUND_SENTENCE, PlaceholderPart, RefreshLine, RegionStatus, SkeletonBar, busyProps, useRegionState, type KitState } from './state';
import { useScrollEdges } from './useScrollEdges';
import { FOCUSABLE } from './useDialogFocus';
import { TableScrollRail } from './TableScrollRail';
import { usePhone } from './usePhone';
import { DotFacts } from './DotFacts';
import { useBoundedRoom, useFillHeight, type TableHeight } from './useTableHeight';
import { tableStyleAttrs, type TableDensity, type TableHeader, type TableRules } from './tableStyle';

/** A quantity — right-aligned unless the caller says otherwise, so digits line up. */
export const QUANTITY_HEADER = /^(count|total|amount|bytes|size|requests|tokens|cost|price|instances|members|runs)\b/i;

function alignOf<T>(c: Column<T>, i = 1): 'left' | 'right' {
  // The first column names the row and starts on the page
  // title's x, whatever it holds — so it is never right-aligned.
  if (i === 0) return 'left';
  if (c.align) return c.align;
  return typeof c.header === 'string' && QUANTITY_HEADER.test(c.header.trim()) ? 'right' : 'left';
}


/**
 * Arrow-key row selection: focus the next or previous row's keyboard
 * target (the first-cell link, or the row itself) and click it, so selection
 * follows focus.
 */
/**
 * An event a row leaves to its target: one from a control inside the row
 * (`ROW_CONTROLS`, the row itself excepted) or from outside the row's DOM (a
 * portaled menu or dialog opened from a cell).
 */
function ownEvent(e: { target: EventTarget; currentTarget: HTMLElement }): boolean {
  const t = e.target as HTMLElement;
  if (!e.currentTarget.contains(t)) return true;
  const control = t.closest(ROW_CONTROLS);
  return !!control && control !== e.currentTarget;
}

function moveRow(e: KeyboardEvent<HTMLTableRowElement>, step: 1 | -1) {
  // Rows that cannot be opened (no button, no row link) are passed over, not landed on.
  const opens = (r: Element) => r.getAttribute('role') === 'button' || !!r.querySelector('a.row-link');
  let next = (step === 1 ? e.currentTarget.nextElementSibling : e.currentTarget.previousElementSibling) as HTMLTableRowElement | null;
  while (next && !opens(next)) next = (step === 1 ? next.nextElementSibling : next.previousElementSibling) as HTMLTableRowElement | null;
  if (!next) return;
  e.preventDefault();
  const target = (next.getAttribute('role') === 'button' ? next : next.querySelector<HTMLElement>('a.row-link')) ?? next;
  target.focus();
  next.click();
}

/** A plain left click — anything else (a new tab, a download) is the browser's. */
function isPlainClick(e: MouseEvent): boolean {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

/**
 * One column of a `DataTable`: its header, how it draws a cell, and how it
 * sizes and sorts. Give every column a `width` except the one `flex` column.
 */
export interface Column<T> {
  /** Unique within the table; the sort key the table reports. */
  key: string;
  /**
   * The column's heading. A row-actions column still names itself for a
   * screen reader: `<span className="sr-only">Actions</span>`.
   */
  header: ReactNode;
  /** `right` for numbers and a row-actions column. */
  align?: 'left' | 'right';
  /**
   * Where a cell's content sits in a taller row. `top` lines a one-line cell
   * up with the first line of a two-line neighbour (a name over its meta
   * line). Unset, the table's `valign`, else `middle`.
   */
  valign?: 'top' | 'middle';
  /** Explicit width (`'8rem'`). Give every column one except the flexible one. */
  width?: string;
  /** The column that absorbs the slack. Exactly one per table. */
  flex?: boolean;
  /** Tabular figures for ids, versions and counts, in the sans face (monospace is for code only). */
  mono?: boolean;
  /** Quieter rank: meta, not data. */
  muted?: boolean;
  /** Draws one row's cell. */
  render: (row: T) => ReactNode;
  /**
   * Makes the header a sort button. Compares two rows ascending; the table
   * reverses it for descending and marks the header with `aria-sort`.
   */
  sort?: (a: T, b: T) => number;
  /** The direction of the first click: `desc` for a number you rank by (score, cost). */
  sortFirst?: 'asc' | 'desc';
  /** A header sort button with no compare, for a table the server sorts (`sort` / `onSortChange` on the table). */
  sortable?: boolean;
  /**
   * The column's place in the **phone row**. When one column is `'title'`, a
   * phone (`usePhone()`) draws each row as one stacked cell instead of a
   * scrolled table:
   *
   *  - `'title'`: the row's name, first on the first line;
   *  - `'status'`: beside the title on the same line (a `StatusTag`; it wraps
   *    under a long title, never onto the facts line);
   *  - `'fact'` (the default for any other column): one `DotFacts` line under
   *    the title, in the columns' order, empty cells dropped;
   *  - `'action'`: kept as its own trailing column (a menu, a button);
   *  - `'hide'`: not on a phone.
   *
   * Without a `'title'` column the table is unchanged on a phone.
   */
  phone?: 'title' | 'status' | 'fact' | 'action' | 'hide';
}

/**
 * The phone row: the title column becomes one stacked cell — title
 * and status on one wrapping line, the facts under it — and the action
 * columns stay. `null` when the table has no `'title'` column.
 */
export function phoneColumns<T>(columns: Column<T>[]): Column<T>[] | null {
  const title = columns.find((c) => c.phone === 'title');
  if (!title) return null;
  const status = columns.filter((c) => c.phone === 'status');
  const facts = columns.filter((c) => c !== title && (c.phone === undefined || c.phone === 'fact'));
  const actions = columns.filter((c) => c.phone === 'action');
  const stacked: Column<T> = {
    key: title.key,
    header: title.header,
    flex: true,
    sort: title.sort,
    sortFirst: title.sortFirst,
    render: (row) => {
      const line = facts.map((c) => c.render(row));
      return (
        <span className="flex min-w-0 flex-col gap-0.5" data-phone-row>
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5" data-phone-title-line>
            <span className="min-w-0 break-words" data-phone-title>{title.render(row)}</span>
            {status.map((c) => <span key={c.key} className="flex shrink-0 items-center" data-phone-status>{c.render(row)}</span>)}
          </span>
          {line.some((x) => x != null && x !== false && x !== '') && (
            <DotFacts className="text-small text-ink-muted" items={line} data-phone-facts />
          )}
        </span>
      );
    },
  };
  return [stacked, ...actions];
}

export interface TableSort { key: string; dir: 'asc' | 'desc' }

/**
 * A list's state handed to the table in one prop (`list.table` from
 * `useListState` in `@iluisa/strata/kit/state`): the sort, controlled, and
 * the selection column drawn first.
 */
export interface TableListBinding<T> {
  sort: TableSort | null;
  onSortChange: (next: TableSort) => void;
  /** The selection column, built for the rows on screen. */
  column?: (rows: T[], rowKey: (row: T) => string) => Column<T>;
}

/** Controls inside a row that keep their own click (an inner-target row ignores them). */
/** Controls that keep their own double-click (`onRowDoubleClick`). */
const DOUBLE_CLICK_OWN = 'input,select,textarea,label,summary,[role="menuitem"],[role="checkbox"],[role="switch"],[contenteditable="true"]';
const ROW_CONTROLS = 'a,button,input,select,textarea,label,summary,[role="button"],[role="checkbox"],[role="switch"],[role="menuitem"],[contenteditable="true"]';

/** The development warning for a `role="button"` row that holds a control. Exported for the test. */
export function nestedRowWarning(control: Element): string {
  const what = `<${control.tagName.toLowerCase()}>${(control.textContent ?? '').trim().slice(0, 30) ? ` "${(control.textContent ?? '').trim().slice(0, 30)}"` : ''}`;
  return `DataTable: a clickable row contains a control (${what}), so the row (role="button") nests one target in another. `
    + 'Pass rowHref (the first cell becomes the row\'s link, the keyboard target), or rowTarget="inner" and render the row\'s own link or button in a cell.';
}

export function DataTable<T>({
  columns: given, list, rows, rowKey, onRowClick, onRowDoubleClick, rowClickable, rowTarget = 'row', rowHref, selectedKey, dense = false, density: densityAsked, rules = 'rows', striped = false, header = 'plain',
  loading = false, error, onRetry, empty, caption, footer, defaultSort, sort: sortAsked, onSortChange: onSortAsked, arrowKeys = false, editedKeys, headless = false,
  valign = 'middle', height = 'bounded', state: stateProp, placeholderRows = 5, staleNote,
}: {
  /** The columns, in display order: each one's header, how it renders a cell, and whether it sorts. */
  columns: Column<T>[];
  /**
   * A list's state from `useListState` (`list.table`): sets `sort` and
   * `onSortChange` and draws the selection column first. The rows are given
   * already filtered, sorted and paged (`list.apply`).
   */
  list?: TableListBinding<T>;
  /**
   * The rows to draw, in display order. The table sorts them only when a
   * column with `sort` is chosen and `sort` is uncontrolled.
   */
  rows: T[];
  /** A stable, unique key for each row. It also matches `selectedKey` and `editedKeys`. */
  rowKey: (row: T) => string;
  /**
   * Called when a row is clicked, or activated with Enter or Space. With it
   * the row is a button (a tab stop with a hover), unless `rowHref` or
   * `rowTarget="inner"` makes an inner control the keyboard target. A click
   * or a key on a control inside the row (a row-actions `Menu`, a checkbox)
   * stays with that control in every mode. With a row-actions column, give
   * `rowHref` (or `rowTarget="inner"`), so the menu is not a button inside a
   * button.
   */
  onRowClick?: (row: T) => void;
  /**
   * Called on a double-click on a row, to open it while a single click
   * selects. Pointer only; the keyboard opens through the row's link or
   * button. A double-click on a control inside the row is left to it.
   */
  onRowDoubleClick?: (row: T) => void;
  /**
   * Where body cells sit in a taller row, for every column that does not set
   * `Column.valign`. `top` lines one-line cells up with the first line of a
   * two-line name.
   */
  valign?: 'top' | 'middle';
  /**
   * Which rows `onRowClick` and `onRowDoubleClick` apply to. A row it
   * returns false for gets no click handler, role, tab stop, cursor or hover
   * (a file row in a folder browser). Default: every row.
   */
  rowClickable?: (row: T) => boolean;
  /**
   * What the keyboard targets when a row is clickable.
   *
   * - `'row'` (default): the row is the button. With `rowHref`, the link in
   *   the first cell is the target instead.
   * - `'inner'`: the row widens the pointer target only, as in a file list.
   *   The row is not focusable and has no `role="button"`; the control you
   *   render in the row (a Name button or link that calls the same action)
   *   is the one tab stop.
   *
   * In both, a click or a key on a control inside the row (`a`, `button`,
   * `input`, `select`, `textarea`, `[role="button"]`, …) is left to that
   * control.
   */
  rowTarget?: 'row' | 'inner';
  /**
   * The row's address. The first cell's content becomes a real link (open in
   * a new tab, copy the link), and a plain click still calls `onRowClick`, so
   * your router keeps owning navigation. With an href the row is not
   * `role="button"`: the link is the keyboard target, since a button
   * containing a link would nest two targets.
   */
  rowHref?: (row: T) => string;
  /**
   * The read failed. The table renders the failure with Retry **and nothing
   * else**, never the empty state, which would say "there are none" about a
   * list that could not be read.
   */
  error?: unknown;
  /** Called by the Retry button shown with `error` or `state="error"`. Without it there is no Retry. */
  onRetry?: () => void;
  /** The key of the selected row. It gets the selected fill and `aria-current`. */
  selectedKey?: string | null;
  /**
   * Shorter rows, for a long list read at a glance. Default `false`.
   * @deprecated Since 0.3.0: use `density="compact"`. `dense` still draws compact rows when `density` is unset.
   */
  dense?: boolean;
  /**
   * Row height: `compact` 32 px (a long list read at a glance), `default`
   * 36 px, `comfortable` 44 px (a short table of prose-like cells).
   */
  density?: TableDensity;
  /**
   * The lines between cells. `rows` (default): a hairline under each row.
   * `grid`: column lines too, for figures read across and down. `none`:
   * only the header's line, for a short list that reads as text.
   */
  rules?: TableRules;
  /** A quiet fill on every other row, for a wide row the eye follows across. Default `false`. */
  striped?: boolean;
  /** `tinted`: the header row on a faint band, for a long table whose header must read as apart. Default `plain`. */
  header?: TableHeader;
  /**
   * Draws five generic placeholder rows (three bars each, no header) in
   * place of the table, at once. Use `state="loading"` instead. Default `false`.
   * @deprecated Since 0.2.0: use `state="loading"` (timed, drawn as the
   * table's own header and placeholder rows). `loading` keeps the 0.1.0
   * rendering.
   */
  loading?: boolean;
  /**
   * The region's state, drawn inside the table's frame:
   *
   * - `loading`: the header and `placeholderRows` placeholder rows, after the
   *   loading delay.
   * - `refreshing`: a line under the header, over the current rows.
   * - `empty`: the `empty` message.
   * - `error`: `error`, with Retry when `onRetry` is set.
   * - `denied`: the access message (or an `empty` element), `stale`.
   *
   * Inside an `AsyncRegion` the region's state is used when this is not set.
   */
  state?: KitState;
  /** How many placeholder rows `state="loading"` draws. Default 5. */
  placeholderRows?: number;
  /** The sentence `state="stale"` draws over the rows. A default sentence is used when unset. */
  staleNote?: ReactNode;
  /**
   * What to say when there are no rows. A bare string is fine. With
   * `state="denied"`, an element passed here replaces the default access
   * message, so pass the empty message only while the state is `empty`.
   */
  empty?: ReactNode;
  /** Names the table for assistive technology. Visually hidden. */
  caption?: string;
  /**
   * No visible header row (a short list whose cells say what they are); the
   * headers stay for assistive technology. Sorting needs the header, so a
   * headless table keeps `defaultSort` only.
   */
  headless?: boolean;
  /**
   * A total row under the rows, keyed by column. Rendered in a `<tfoot>` so
   * it is announced as a summary and never sorted with the data; the first
   * column's cell is its row header.
   */
  footer?: Partial<Record<string, ReactNode>>;
  /** The order the table opens in, by a column that has `sort`. */
  defaultSort?: TableSort;
  /**
   * The sort order, controlled. When set (`null` means unsorted) the table
   * draws the arrow and `aria-sort` from it, calls `onSortChange` on a header
   * press and leaves the rows in the order given, for a server that sorts.
   * Columns with `sort` or `sortable` get the header button.
   */
  sort?: TableSort | null;
  /**
   * Called with the next order when a sortable header is pressed: the same
   * column flips direction, a new column starts at its `sortFirst` (default
   * ascending). Required to change the order when `sort` is controlled.
   */
  onSortChange?: (next: TableSort) => void;
  /**
   * ↑ and ↓ move focus to the next clickable row and select it (`onRowClick`),
   * so a readout beside the table follows the keyboard. Default `false`.
   */
  arrowKeys?: boolean;
  /**
   * Keys of rows with a staged edit. Each row is tinted, with a corner
   * mark, and says "edited" to assistive technology.
   */
  editedKeys?: string[];
  /** @deprecated Ignored: a table draws no box. */
  boxed?: boolean;
  /**
   * How tall the table may grow before its rows scroll inside the frame,
   * under a pinned header row.
   *
   *  - `'bounded'` (default): at most `--table-max-h` (about 12 rows; 60 % of
   *    a short window), and never past the fold when it starts on the first
   *    screen (`--table-room`).
   *  - `'fill'`: the page's main table (a list page). It takes what is left
   *    of the page's viewport, so the page does not scroll past it.
   *  - `'auto'`: no cap, for a table inside a container that already scrolls
   *    or sizes it (a dashboard tile, a fixed-height widget).
   *
   * A shorter table keeps its content height in every mode.
   */
  height?: TableHeight;
}) {
  const [ownSort, setOwnSort] = useState<TableSort | undefined>(defaultSort);
  const sortProp = list ? list.sort : sortAsked;
  const onSortChange = list ? list.onSortChange : onSortAsked;
  const asked = list?.column ? [list.column(rows, rowKey), ...given] : given;
  const controlled = sortProp !== undefined;
  const sort = controlled ? sortProp ?? undefined : ownSort;
  const setSort = (next: TableSort) => { if (controlled) onSortChange?.(next); else { setOwnSort(next); onSortChange?.(next); } };
  // The cut side of a table wider than its frame fades out
  // (`data-overflow`, see `useScrollEdges`). Before any early return.
  const [scrollerRef, edges] = useScrollEdges<HTMLDivElement>();
  // The scroller element, for the visible rail
  // drawn under a table wider than its frame.
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const scrollerRefs = useCallback((el: HTMLDivElement | null) => { scrollerRef(el); setScroller(el); }, [scrollerRef]);
  // The frame, for the `fill` cap (measured; see `useTableHeight`).
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);
  useFillHeight(frame, scroller, height === 'fill' && !error && !loading && rows.length > 0);
  // A bounded table under six rows never reaches the floor: nothing to measure.
  useBoundedRoom(frame, scroller, height === 'bounded' && !error && !loading && rows.length > 6);
  const phone = usePhone();
  const phoneCols = phone ? phoneColumns(asked) : null;
  const columns = phoneCols ?? asked;
  // 36 px rows (32 dense). Horizontal padding is the `.dt` rule — interior
  // cells .75rem, the first and last the gutter — so the table can run full
  // bleed across its pane while its text lines up with the page title. Boxed,
  // the box's padding is the gutter. While the table overflows its frame the
  // first column is sticky (`.dt` CSS).
  const density: TableDensity = densityAsked ?? (dense ? 'compact' : 'default');
  const cell = density === 'compact' ? 'h-8' : 'h-9';
  // The table style (`table.css`), on every frame the table draws: rows, loading and messages alike.
  const look = tableStyleAttrs({ rules, striped, density, header });
  // The state vocabulary. The 0.1.0 props (`error`, `loading`)
  // keep their rendering when no `state` is given and no region provides one.
  const view = useRegionState(stateProp, { error, onRetry });
  const legacy = stateProp === undefined && (loading || (!!error && view.state === 'ready'));
  const st: KitState = legacy ? 'ready' : view.state;
  // The frame stays put: the column widths the rows last laid out, as shares
  // of the table, held for loading, empty, error and denied. With auto layout
  // those states would size the columns by their headers alone, and every
  // header would jump sideways when a filter empties the table or a refresh
  // starts. Before the first rows, the columns' own `width`s hold.
  const laidOut = useRef<Record<string, number> | null>(null);
  const shownRows = st === 'ready' || st === 'refreshing' || st === 'stale';
  useLayoutEffect(() => {
    if (!shownRows || !scroller) return;
    const table = scroller.querySelector('table');
    const heads = table ? [...table.querySelectorAll<HTMLElement>(':scope > thead > tr > th')] : [];
    const total = table?.getBoundingClientRect().width ?? 0;
    if (!total || heads.length !== columns.length) return;
    laidOut.current = Object.fromEntries(columns.map((c, i) => [c.key, heads[i].getBoundingClientRect().width / total]));
  });

  // A row that is a button cannot hold another control: the link or button inside it is a second
  // target nested in the first, and the row stops being a table row for assistive technology. In
  // development, say so once and name the supported shapes.
  const nestedWarned = useRef(false);
  useLayoutEffect(() => {
    if (nestedWarned.current || !import.meta.env?.DEV || !scroller) return;
    const row = Array.from(scroller.querySelectorAll('tbody > tr[role="button"]')).find((r) => r.querySelector(ROW_CONTROLS));
    if (!row) return;
    nestedWarned.current = true;
    console.warn(nestedRowWarning(row.querySelector(ROW_CONTROLS)!));
  });

  // A row removed while focus was in it (a delete confirmed from its row menu) would drop focus on
  // `<body>`. The table remembers the row focus was last in, and when that row is gone and focus is
  // lost, moves it to the row now at that place (the next one; the last when it was the last), else
  // to the table. Focus that left for another part of the page is not taken back.
  const lastFocus = useRef<{ key: string; index: number } | null>(null);
  const trackFocus = (e: { target: EventTarget }) => {
    const tr = (e.target as HTMLElement).closest<HTMLTableRowElement>('tr[data-row-key]');
    const body = tr?.parentElement;
    if (!tr || !body) return;
    lastFocus.current = { key: tr.dataset.rowKey ?? '', index: Array.prototype.indexOf.call(body.children, tr) };
  };
  const forgetFocus = (e: { relatedTarget: EventTarget | null; currentTarget: HTMLElement }) => {
    const to = e.relatedTarget as HTMLElement | null;
    // A menu or a dialog opened from the row keeps the memory; so does a node removed from under focus (no target).
    if (!to || e.currentTarget.contains(to) || to.closest('[role="dialog"], [role="alertdialog"], [data-popover-layer]')) return;
    lastFocus.current = null;
  };
  useLayoutEffect(() => {
    const was = lastFocus.current;
    if (!was || !frame) return;
    const active = document.activeElement;
    if (active && active !== document.body && active.isConnected) return;
    const rowEls = Array.from(frame.querySelectorAll<HTMLTableRowElement>('tbody > tr[data-row-key]'));
    if (rowEls.some((r) => r.dataset.rowKey === was.key)) return;
    lastFocus.current = null;
    const row = rowEls[Math.min(was.index, rowEls.length - 1)];
    const inRow = row && (row.getAttribute('role') === 'button' ? row : row.querySelector<HTMLElement>('a.row-link') ?? row.querySelector<HTMLElement>(FOCUSABLE));
    // No rows left: the empty message where the rows were, so the reader hears what the table says now.
    const message = row ? null : frame.querySelector<HTMLElement>('tbody td > *') ?? frame.querySelector<HTMLElement>('tbody td');
    const land = inRow || message || frame.querySelector<HTMLElement>('[data-table-scroller]') || frame;
    if (land !== inRow && !land.hasAttribute('tabindex')) land.setAttribute('tabindex', '-1');
    // A bare frame is named by the table's caption, so focus on it is never anonymous.
    if (land === frame && !frame.hasAttribute('aria-label')) { frame.setAttribute('role', 'region'); frame.setAttribute('aria-label', caption ?? 'Table'); }
    land.focus({ preventScroll: true });
  });

  if (legacy && error) {
    return <ErrorState error={error} onRetry={onRetry} />;
  }
  if (legacy && loading) {
    return (
      <div data-table-frame className="dt overflow-hidden py-2">
        <Skeleton rows={5} />
      </div>
    );
  }
  const held = laidOut.current && columns.every((c) => laidOut.current![c.key] != null) ? laidOut.current : null;
  const heldCols = (
    <colgroup>
      {columns.map((c) => (
        <col key={c.key} style={held ? { width: `${(held[c.key] * 100).toFixed(3)}%` } : c.flex ? undefined : c.width ? { width: c.width } : undefined} />
      ))}
    </colgroup>
  );
  const heldLayout: CSSProperties | undefined = held ? { tableLayout: 'fixed' } : undefined;
  const headRow = (
    <thead className={headless ? 'sr-only' : undefined}>
      <tr className="border-b">
        {columns.map((c, ci) => (
          <th key={c.key} scope="col" className={`${cell} align-middle text-xs font-medium text-ink-muted ${alignOf(c, ci) === 'right' ? 'text-right' : 'text-left'}`}>
            {c.header}
          </th>
        ))}
      </tr>
    </thead>
  );
  // Every frame is `relative`: the containing block of its `sr-only` caption
  // and head, so they never position against the page. Inside a scrolling
  // pane, an unanchored caption sits far below the pane and grows the
  // document with blank space.
  const messageFrame = (body: ReactNode, kind: string) => (
    // An empty table keeps its header, so the reader sees what will be listed
    // here, and says so in one left-aligned row where the first row would have
    // been. A failed or refused read does the same.
    <div ref={setFrame} data-table-frame data-table-state={kind} {...look} className="dt relative overflow-x-auto" {...busyProps(view)}>
      <RegionStatus view={view} label={caption} />
      <table className="w-full border-collapse text-left" style={heldLayout}>
        {caption && <caption className="sr-only">{caption}</caption>}
        {heldCols}
        {headRow}
        <tbody>
          <tr>
            <td colSpan={columns.length} className="p-0">{body}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
  if (st === 'loading') {
    // The table's own shape — its header, and placeholder rows
    // whose bars sit in the columns' places (inert, hidden from assistive
    // technology; the one status says "Loading…").
    return (
      <div data-table-frame data-table-state="loading" {...look} className="dt relative overflow-x-auto" {...busyProps(view)}>
        <RegionStatus view={view} label={caption} />
        <table className="w-full border-collapse text-left" style={heldLayout}>
          {caption && <caption className="sr-only">{caption}</caption>}
          {heldCols}
          {headRow}
          <PlaceholderPart as="tbody" phase={view.phase}>
            {Array.from({ length: placeholderRows }).map((_, ri) => (
              <tr key={ri} className="border-b last:border-b-0">
                {columns.map((c, ci) => (
                  <td key={c.key} className={`${cell} align-middle`}>
                    <SkeletonBar className={`${alignOf(c, ci) === 'right' ? 'ml-auto w-12' : ci === 0 ? (ri % 2 ? 'w-3/5' : 'w-2/5') : 'w-1/2'}`} />
                  </td>
                ))}
              </tr>
            ))}
          </PlaceholderPart>
        </table>
        {(view.phase === 'slow' || view.phase === 'background') && <Progress className="mt-2" label="Loading" hideLabel />}
        {view.phase === 'background' && <p className="mt-1.5 text-small text-ink-muted">{BACKGROUND_SENTENCE}</p>}
      </div>
    );
  }
  if (st === 'error') {
    return messageFrame(<StateMessage kind="error" compact error={view.error} onRetry={view.onRetry} />, 'error');
  }
  if (st === 'denied') {
    return messageFrame(typeof empty === 'object' && empty && stateProp === 'denied' ? empty : <StateMessage kind="denied" compact />, 'denied');
  }
  if (rows.length === 0 || st === 'empty') {
    return messageFrame(
      typeof empty === 'string' || empty == null
        ? <EmptyStateBody compact message={(empty as string) ?? 'Nothing here yet.'} />
        : empty,
      'empty',
    );
  }

  const by = !controlled && sort && columns.find((c) => c.key === sort.key)?.sort;
  const shown = by ? [...rows].sort((a, b) => (sort!.dir === 'asc' ? by(a, b) : by(b, a))) : rows;

  return (
    // Below `md` a six-column table scrolls inside its frame: `data-overflow`
    // names the side with more to scroll to and CSS fades that side of the
    // content (`useScrollEdges`), the cue that it scrolls.
    //
    // A table draws no box and never bleeds: it fills the content column, so
    // its lines start and end where the page title does (`strata.css`).
    // Two elements: the frame (`.dt`) carries the bleed and the box — border,
    // radius and fill; the scroller inside it carries the edge-fade mask. On
    // one element the mask would fade the box's own border and fill away.
    <div ref={setFrame} data-table-frame data-table-height={height} data-overflow={edges || undefined} data-table-state={st === 'ready' ? undefined : st} {...look} className="dt relative" {...busyProps(view)}>
    <RegionStatus view={view} label={caption} />
    {st === 'refreshing' && <RefreshLine className="mb-1" />}
    {st === 'stale' && <p data-stale-note className={`flex items-baseline gap-1.5 pb-1.5 text-small text-ink-muted`}><span aria-hidden className="h-1.5 w-1.5 shrink-0 -translate-y-px self-center rounded-full bg-ink-faint" />{staleNote ?? 'This may be out of date. The last read failed; these are the rows from before.'}</p>}
    <div ref={scrollerRefs} data-table-scroller data-overflow={edges || undefined} className="table-scroll overflow-x-auto" role="region" aria-label={caption || 'Data table'}>
      <table className="w-full border-collapse text-left">
        {caption && <caption className="sr-only">{caption}</caption>}
        <colgroup>
          {columns.map((c) => (
            <col key={c.key} style={c.flex ? undefined : c.width ? { width: c.width } : undefined} />
          ))}
        </colgroup>
        <thead className={headless ? 'sr-only' : undefined}>
          <tr className="border-b">
            {columns.map((c, ci) => (
              <th
                key={c.key}
                scope="col"
                aria-sort={sort?.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                className={`${cell} align-middle text-xs font-medium text-ink-muted ${
                  alignOf(c, ci) === 'right' ? 'text-right' : 'text-left'
                }`}
              >
                {c.sort || (controlled && c.sortable) ? (
                  <button
                    type="button"
                    onClick={() => setSort(sort?.key === c.key
                      ? { key: c.key, dir: sort.dir === 'asc' ? 'desc' : 'asc' }
                      : { key: c.key, dir: c.sortFirst ?? 'asc' })}
                    className={`inline-flex items-center gap-1 rounded-sm font-medium hover:text-ink ${sort?.key === c.key ? 'text-ink' : ''}`}
                  >
                    {c.header}
                    {sort?.key === c.key && <span aria-hidden>{sort.dir === 'asc' ? '↑' : '↓'}</span>}
                  </button>
                ) : c.header}
              </th>
            ))}
          </tr>
        </thead>
        {/* With the header hidden, the first row gets the rule a header
            would have drawn, so it is bounded like rows 2+; and a cell that
            wraps (a stacked phone list) keeps 8 px above and below its text. */}
        <tbody data-headless={headless || undefined} onFocus={trackFocus} onBlur={forgetFocus}>
          {shown.map((row) => {
            const key = rowKey(row);
            const selected = selectedKey != null && key === selectedKey;
            const clickable = !!onRowClick && (rowClickable ? rowClickable(row) : true);
            const openable = !!onRowDoubleClick && (rowClickable ? rowClickable(row) : true);
            const href = rowHref?.(row);
            // With an href (or `rowTarget="inner"`) an inner control is the
            // keyboard target and the row only widens the pointer target;
            // otherwise the row is the button.
            const innerTarget = !!href || rowTarget === 'inner';
            const rowIsButton = clickable && !innerTarget;
            const edited = !!editedKeys?.includes(key);
            return (
              <tr
                key={key}
                onClick={clickable ? (e) => {
                  // A control in the row (a row-actions Menu, a checkbox) keeps its
                  // own click, in every row mode; so does a portaled menu, whose
                  // events bubble here through React but sit outside the row.
                  if (ownEvent(e)) return;
                  onRowClick!(row);
                } : undefined}
                onDoubleClick={openable ? (e) => {
                  const t = e.target as HTMLElement;
                  // A field or a menu keeps its own double-click; so does a
                  // button, unless it is the row's name (in the first cell).
                  if (t.closest(DOUBLE_CLICK_OWN)) return;
                  const btn = t.closest('button, [role="button"]');
                  if (btn && btn !== e.currentTarget && btn.closest('td') !== e.currentTarget.querySelector('td')) return;
                  onRowDoubleClick!(row);
                } : undefined}
                data-row-key={key}
                onKeyDown={rowIsButton || (arrowKeys && clickable) ? (e) => {
                  // Keys pressed in a control in the row (Enter on its Menu trigger) are the
                  // control's; the row link is the row's own keyboard target, so ↑ ↓ still move from it.
                  if (e.target !== e.currentTarget && ownEvent(e) && !(e.target as HTMLElement).closest('a.row-link')) return;
                  if (arrowKeys && clickable && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
                    moveRow(e, e.key === 'ArrowDown' ? 1 : -1);
                    return;
                  }
                  if (rowIsButton && e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onRowClick!(row); }
                } : undefined}
                tabIndex={rowIsButton ? 0 : undefined}
                role={rowIsButton ? 'button' : undefined}
                aria-current={selected ? 'true' : undefined}
                data-edited={edited || undefined}
                // Hairlines between rows, none after the last. Selected: the
                // sunken fill, a neutral selection, not the accent.
                // The fills are `table.css` washes, read on any surface in both themes.
                data-row-clickable={clickable || undefined}
                data-row-selected={selected || undefined}
                className={`border-b last:border-b-0 ${clickable ? 'cursor-pointer' : ''}`}
              >
                {columns.map((c, i) => (
                  <td
                    key={c.key}
                    // A right-aligned column is a number, in tabular figures
                    // so the digits line up. The first column is at the body
                    // weight; a name that needs a second rank uses `NameCell`.
                    data-valign={(c.valign ?? valign) === 'top' ? 'top' : undefined}
                    className={`${cell} ${headless || phoneCols || (c.valign ?? valign) === 'top' ? 'py-2' : ''} ${(c.valign ?? valign) === 'top' ? 'align-top' : 'align-middle'} text-sm ${
                      alignOf(c, i) === 'right' ? 'text-right tabular-nums' : 'text-left'
                    } ${c.mono ? 'tabular-nums' : ''} ${
                      c.muted ? 'text-ink-muted' : 'text-ink'
                    }`}
                  >
                    {i === 0 && edited && <span className="sr-only">Edited: </span>}
                    {i === 0 && href ? (
                      <a
                        href={href}
                        onClick={(e) => {
                          if (!isPlainClick(e) || !onRowClick) return;
                          e.preventDefault();
                          onRowClick(row);
                        }}
                        // The hover underline is the name's only. An underline
                        // on the anchor propagates to every in-flow inline
                        // descendant except atomic inlines (CSS Text Decoration
                        // 3 §2.1), so it would rule the plain spaces between a
                        // `DotFacts` line's runs (stray rules under each "·").
                        // The facts host is an atomic inline (inline-block,
                        // capped at the cell), so nothing in it takes the
                        // anchor's underline; its runs still wrap.
                        className="row-link block min-w-0 -mx-1 px-1 rounded-sm text-ink no-underline hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-accent [&_[data-dot-facts]]:inline-block [&_[data-dot-facts]]:max-w-full"
                      >
                        {c.render(row)}
                      </a>
                    ) : c.render(row)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
        {footer && (
          <tfoot>
            <tr className="border-t">
              {columns.map((c, i) => {
                const cls = `${cell} align-middle text-sm font-medium text-ink ${
                  alignOf(c, i) === 'right' ? 'text-right tabular-nums' : 'text-left'
                } ${c.mono ? 'tabular-nums' : ''}`;
                return i === 0
                  ? <th key={c.key} scope="row" className={cls}>{footer[c.key]}</th>
                  : <td key={c.key} className={cls}>{footer[c.key]}</td>;
              })}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
    {/* A wide table scrolls inside its own frame with a visible
        rail under it (the native bar is hidden; see `TableScrollRail`). */}
    {edges && <TableScrollRail scroller={scroller} />}
    </div>
  );
}

/**
 * The `DataTable` frame around a
 * hand-built `<table>` whose features `DataTable` does not have (editable
 * cells, a grid of inputs, a server-shaped result). The same `.dt` frame —
 * boxed at the top level (`boxed={false}` opts out), never inside a box —
 * and the same scroller: a `role="region"` (a tab stop while it scrolls) with the edge fade, the
 * visible `TableScrollRail` and the sticky first column while it overflows.
 * The child must be the `<table>` itself (the sticky rule is
 * `.table-scroll > table`).
 *
 * @deprecated Since 0.2.0: use `DataTable`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function TableFrame({ label, height = 'bounded', className = '', scrollerClassName = '', scrollerRef: outerRef, children, ...rest }: {
  /** Names the scroll region for assistive technology. */
  label: string;
  /** @deprecated Ignored: a table draws no box. */
  boxed?: boolean;
  /**
   * As on `DataTable`: `'bounded'` (default) caps the scroller
   * at `--table-max-h` under a pinned header, `'fill'` fills the page's
   * viewport, `'auto'` leaves the height to the caller (a `max-h-*` or a flex
   * chain in `scrollerClassName`).
   */
  height?: TableHeight;
  className?: string;
  /**
   * Extra classes on the scroller, e.g. a `max-h-*` so a long result scrolls
   * both ways in one region and a `sticky top-0` header stays in view.
   */
  scrollerClassName?: string;
  /** The scroller element, e.g. the root of an infinite-scroll observer. */
  scrollerRef?: Ref<HTMLDivElement>;
  /** The `<table>` element itself, as the only child; the sticky first column depends on it. */
  children: ReactNode;
} & Record<`data-${string}`, string | boolean | undefined>) {
  const [scrollerRef, edges] = useScrollEdges<HTMLDivElement>();
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const refs = useCallback((el: HTMLDivElement | null) => {
    scrollerRef(el);
    setScroller(el);
    if (typeof outerRef === 'function') outerRef(el);
    else if (outerRef) (outerRef as MutableRefObject<HTMLDivElement | null>).current = el;
  }, [scrollerRef, outerRef]);
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);
  useFillHeight(frame, scroller, height === 'fill');
  useBoundedRoom(frame, scroller, height === 'bounded');
  return (
    <div ref={setFrame} data-table-frame data-table-height={height} data-overflow={edges || undefined} className={`dt ${className}`} {...rest}>
      <div ref={refs} data-table-scroller data-overflow={edges || undefined} className={`table-scroll overflow-x-auto ${scrollerClassName}`} role="region" aria-label={label}>
        {children}
      </div>
      {edges && <TableScrollRail scroller={scroller} />}
    </div>
  );
}

/**
 * The first cell of a row: the name, and under it whatever identifies it —
 * an id, an owner, an address. Two ranks in one cell is what stops the id
 * becoming a column narrow enough to wrap `env-prod` onto two lines.
 */
export function NameCell({ name, sub }: {
  /** The row's name, in medium ink on one line; truncated when too long. */
  name: ReactNode;
  /** What identifies it under the name (an id, an owner, an address), muted and truncated. Omitted when empty. */
  sub?: ReactNode;
}) {
  // Two lines take the comfortable row: 6 px above and below the pair, so the row is 48 px, not a 36 px row stretched.
  return (
    <span className={`flex flex-col min-w-0 ${sub ? 'py-1.5' : ''}`} data-name-cell={sub ? 'two-line' : undefined}>
      <span className="truncate font-medium text-ink">{name}</span>
      {sub && <span className="truncate text-meta text-ink-muted">{sub}</span>}
    </span>
  );
}

export default DataTable;
