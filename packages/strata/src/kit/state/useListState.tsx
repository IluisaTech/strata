/**
 * One shape for a list's state: the search text, the filters, the sort, the
 * page and the selection. `DataTable` takes it as one prop (`list.table`),
 * `SelectionBar` draws the selection's count and its widening, and a bulk
 * action reads what to act on from `list.target()`.
 *
 *   const list = useListState({ url: true, selectable: true, filters: { status: [] } });
 *   const view = list.apply(runs, { columns, match });
 *   <SelectionBar list={list} total={view.total} noun={['run', 'runs']}>…</SelectionBar>
 *   <DataTable columns={columns} rows={view.rows} rowKey={(r) => r.id} list={list.table} />
 *   <Pager {...list.pager(view.total)} />
 *
 * The rules it holds for every list:
 *
 *  - Changing the search, a filter or the sort goes back to page 1 and clears
 *    the selection. A selection never silently covers rows the person can no
 *    longer see.
 *  - Shift-click (or Shift+Space) on a row's box sets every row between it and
 *    the last box pressed to the same state.
 *  - The header box selects this page. Selecting the page offers "Select all
 *    N" (`SelectionBar`); after that the selection is "every row matching",
 *    which a bulk action receives as the query and filters, not as keys it was
 *    never shown.
 *  - With `url`, the search, filters, sort and page are in the address
 *    (search, filters and sort replace the entry; the page pushes). The
 *    selection never is: a link opens a list, not a half-finished bulk action.
 */
import { useCallback, useMemo, useRef, useState } from 'react';
import { Checkbox } from '../Field';
import type { Column, TableListBinding, TableSort } from '../DataTable';
import { url, type UrlCodec } from './codecs';
import { useUrlStates, type UrlField } from './useUrlState';

export type Filters = Record<string, string[]>;

export interface ListStateOptions<T> {
  /** Rows per page. Default 25. */
  pageSize?: number;
  /** The order a list opens in. */
  defaultSort?: TableSort | null;
  /** The filters and their empty values: `{ status: [] }`. Only these keys are read from the address. */
  filters?: Filters;
  /** Keep the search, filters, sort and page in the address. `prefix` namespaces the keys for two lists on one page. */
  url?: boolean | { prefix?: string };
  /** Column keys the address may sort by; others in a link are ignored. Default: any plain word. */
  sortKeys?: readonly string[];
  /** Draw a selection column (`list.table`). Default false. */
  selectable?: boolean;
  /** A row's name for its box ("Select api-gateway"). Default: its key. */
  rowLabel?: (row: T) => string;
}

/** What a selection covers: `some` hand-picked rows, this `page`, or every row `matching` the search and filters. */
export type SelectionMode = 'some' | 'page' | 'matching';

/** What a bulk action acts on. */
export type ListTarget =
  | { kind: 'keys'; keys: string[] }
  | { kind: 'matching'; query: string; filters: Filters };

export interface ListApplyOptions<T> {
  /** The table's columns: the sort uses the chosen column's `sort` compare. */
  columns?: Column<T>[];
  /** Whether a row matches the search and filters. Without it every row matches. */
  match?: (row: T, state: { query: string; filters: Filters }) => boolean;
}

export interface ListView<T> {
  /** The rows of the current page, sorted. */
  rows: T[];
  /** Every matching row, sorted (the count `SelectionBar` and `Pager` use). */
  matching: T[];
  total: number;
  totalPages: number;
  /** The page shown: the asked page, held to the last one when the list shrank. */
  page: number;
}

export interface ListState<T> {
  query: string;
  setQuery: (q: string) => void;
  filters: Filters;
  setFilter: (key: string, values: string[]) => void;
  clearFilters: () => void;
  sort: TableSort | null;
  setSort: (next: TableSort | null) => void;
  page: number;
  setPage: (page: number) => void;
  pageSize: number;
  /** Filters, sorts and pages rows held in memory. A server-side list passes its own page instead. */
  apply: (rows: T[], opts?: ListApplyOptions<T>) => ListView<T>;
  /** The `Pager` props for `total` matching rows. */
  pager: (total: number) => { page: number; totalPages: number; onChange: (page: number) => void };
  selection: { keys: ReadonlySet<string>; mode: SelectionMode };
  isSelected: (key: string) => boolean;
  /** Toggles one row; `shift` with the page's keys in `order` sets the range from the last box pressed. */
  toggle: (key: string, opts?: { shift?: boolean; order?: readonly string[] }) => void;
  selectPage: (keys: readonly string[]) => void;
  selectAllMatching: () => void;
  clearSelection: () => void;
  /** How many rows the selection covers, given the matching `total`. */
  selectedCount: (total: number) => number;
  /** What a bulk action acts on. */
  target: () => ListTarget;
  /** The one prop `DataTable` takes. */
  table: TableListBinding<T>;
}

interface Selection { scope: string; keys: Set<string>; mode: SelectionMode; anchor: string | null }

const EMPTY: Filters = {};

/** A list's search, filters, sort, page and selection, in one shape (optionally in the address). */
export function useListState<T>(options: ListStateOptions<T> = {}): ListState<T> {
  const pageSize = Math.max(1, options.pageSize ?? 25);
  const filterDefaults = options.filters ?? EMPTY;
  const filterKeys = Object.keys(filterDefaults);
  const useUrl = !!options.url;
  const prefix = typeof options.url === 'object' ? options.url.prefix ?? '' : '';

  // The address is read whether or not this list keeps its state there (a hook
  // is never called conditionally); without `url` its values are ignored.
  const schema = useMemo(() => {
    const s: Record<string, UrlField<unknown>> = {
      q: { codec: url.string as UrlCodec<unknown>, default: '' },
      sort: { codec: url.sort(options.sortKeys) as UrlCodec<unknown>, default: options.defaultSort ?? null },
      page: { codec: url.page as UrlCodec<unknown>, default: 1, history: 'push' },
    };
    for (const k of filterKeys) s[`f.${k}`] = { codec: url.array(url.string) as UrlCodec<unknown>, default: filterDefaults[k] };
    return s;
  }, [filterKeys.join('\u0001'), (options.sortKeys ?? []).join('\u0001')]); // eslint-disable-line react-hooks/exhaustive-deps
  const [fromUrl, setUrl] = useUrlStates(schema, { prefix });

  const [local, setLocal] = useState(() => ({
    q: '', sort: options.defaultSort ?? null, page: 1, filters: filterDefaults,
  }));

  const query = useUrl ? (fromUrl.q as string) : local.q;
  const sort = useUrl ? (fromUrl.sort as TableSort | null) : local.sort;
  const page = useUrl ? (fromUrl.page as number) : local.page;
  const urlFilters = useMemo(() => {
    const out: Filters = {};
    for (const k of filterKeys) out[k] = fromUrl[`f.${k}`] as string[];
    return out;
  }, [fromUrl]); // eslint-disable-line react-hooks/exhaustive-deps
  const filters = useUrl ? urlFilters : local.filters;

  /** One change: the given fields, and page 1 unless the page is what changed. */
  const change = useCallback((c: { q?: string; sort?: TableSort | null; page?: number; filters?: Filters }) => {
    const nextPage = c.page ?? 1;
    if (useUrl) {
      const u: Record<string, unknown> = { page: nextPage };
      if (c.q !== undefined) u.q = c.q;
      if (c.sort !== undefined) u.sort = c.sort;
      if (c.filters) for (const [k, v] of Object.entries(c.filters)) u[`f.${k}`] = v;
      setUrl(u, { history: c.page !== undefined ? 'push' : 'replace' });
    } else {
      setLocal((s) => ({
        q: c.q ?? s.q,
        sort: c.sort !== undefined ? c.sort : s.sort,
        page: nextPage,
        filters: c.filters ? { ...s.filters, ...c.filters } : s.filters,
      }));
    }
  }, [useUrl, setUrl]);

  // The selection belongs to one view: a change of search, filter, sort or
  // page makes a new scope, and a selection from an older scope reads empty.
  const scope = JSON.stringify([query, filters, sort, page]);
  const [sel, setSel] = useState<Selection>({ scope, keys: new Set(), mode: 'some', anchor: null });
  const current: Selection = sel.scope === scope ? sel : { scope, keys: new Set(), mode: 'some', anchor: null };
  // Dropped, not just hidden: going back to the old view does not bring it back armed.
  if (sel.scope !== scope && (sel.keys.size > 0 || sel.mode !== 'some')) setSel(current);
  const live = useRef({ current, scope, query, filters });
  live.current = { current, scope, query, filters };

  const toggle = useCallback((key: string, opts: { shift?: boolean; order?: readonly string[] } = {}) => {
    setSel((prev) => {
      // From the pending state, so toggles in one tick compose.
      const sc = live.current.scope;
      const s: Selection = prev.scope === sc ? prev : { scope: sc, keys: new Set(), mode: 'some', anchor: null };
      const order = opts.order ?? [];
      // From "every row matching", unticking one row leaves this page less that row.
      const base = s.mode === 'matching' ? new Set(order) : new Set(s.keys);
      const on = !(s.mode === 'matching' || s.keys.has(key));
      const a = opts.shift && s.anchor ? order.indexOf(s.anchor) : -1;
      const b = order.indexOf(key);
      if (a >= 0 && b >= 0) {
        const [lo, hi] = a < b ? [a, b] : [b, a];
        for (let i = lo; i <= hi; i++) { if (on) base.add(order[i]); else base.delete(order[i]); }
      } else if (on) base.add(key); else base.delete(key);
      return { scope: sc, keys: base, mode: 'some', anchor: key };
    });
  }, []);

  const selectPage = useCallback((keys: readonly string[]) => {
    setSel({ scope: live.current.scope, keys: new Set(keys), mode: 'page', anchor: null });
  }, []);
  const selectAllMatching = useCallback(() => {
    setSel((s) => ({ scope: live.current.scope, keys: new Set(live.current.current.keys), mode: 'matching', anchor: s.anchor }));
  }, []);
  const clearSelection = useCallback(() => {
    setSel({ scope: live.current.scope, keys: new Set(), mode: 'some', anchor: null });
  }, []);

  const isSelected = useCallback((key: string) => {
    const s = live.current.current;
    return s.mode === 'matching' || s.keys.has(key);
  }, []);

  const setSort = useCallback((next: TableSort | null) => change({ sort: next }), [change]);

  const rowLabel = options.rowLabel;
  const selectable = !!options.selectable;
  const column = useMemo(() => (selectable
    ? (rows: T[], rowKey: (row: T) => string) => selectColumn(rows, rowKey, rowLabel, {
      current, toggle, selectPage, clearSelection,
    })
    : undefined), [selectable, rowLabel, current, toggle, selectPage, clearSelection]);

  return {
    query,
    setQuery: (q) => change({ q, filters: undefined }),
    filters,
    setFilter: (key, values) => change({ filters: { [key]: values } }),
    clearFilters: () => change({ filters: filterDefaults }),
    sort,
    setSort,
    page,
    setPage: (p) => change({ page: Math.max(1, Math.floor(p)) }),
    pageSize,
    apply: (rows, opts = {}) => {
      const st = { query, filters };
      const matching = opts.match ? rows.filter((r) => opts.match!(r, st)) : [...rows];
      const by = sort && opts.columns?.find((c) => c.key === sort.key)?.sort;
      if (by) matching.sort((a, b) => (sort!.dir === 'asc' ? by(a, b) : by(b, a)));
      const total = matching.length;
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const shown = Math.min(page, totalPages);
      return { rows: matching.slice((shown - 1) * pageSize, shown * pageSize), matching, total, totalPages, page: shown };
    },
    pager: (total) => ({
      page: Math.min(page, Math.max(1, Math.ceil(total / pageSize))),
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      onChange: (p: number) => change({ page: p }),
    }),
    selection: { keys: current.keys, mode: current.mode },
    isSelected,
    toggle,
    selectPage,
    selectAllMatching,
    clearSelection,
    selectedCount: (total) => (current.mode === 'matching' ? total : current.keys.size),
    target: () => {
      const l = live.current;
      return l.current.mode === 'matching'
        ? { kind: 'matching', query: l.query, filters: l.filters }
        : { kind: 'keys', keys: [...l.current.keys] };
    },
    table: { sort, onSortChange: setSort, column },
  };
}

/* ------------------------------------------------------------------------ */
/* The selection column.                                                     */

function selectColumn<T>(
  rows: T[],
  rowKey: (row: T) => string,
  rowLabel: ((row: T) => string) | undefined,
  s: {
    current: Selection;
    toggle: (key: string, opts?: { shift?: boolean; order?: readonly string[] }) => void;
    selectPage: (keys: readonly string[]) => void;
    clearSelection: () => void;
  },
): Column<T> {
  const order = rows.map(rowKey);
  const has = (k: string) => s.current.mode === 'matching' || s.current.keys.has(k);
  const picked = order.filter(has).length;
  const all = order.length > 0 && picked === order.length;
  return {
    key: '__select',
    width: '2.75rem',
    phone: 'action',
    header: (
      <span className="strata-selcell" data-select-all>
        <Checkbox
          aria-label="Select every row on this page"
          checked={all}
          indeterminate={picked > 0 && !all}
          disabled={order.length === 0}
          onChange={() => (all ? s.clearSelection() : s.selectPage(order))}
        />
      </span>
    ),
    render: (row) => {
      const key = rowKey(row);
      return <RowBox name={rowLabel ? rowLabel(row) : key} checked={has(key)} onToggle={(shift) => s.toggle(key, { shift, order })} />;
    },
  };
}

/**
 * A row's box. Shift is read from the click (a pointer, or Space on the
 * focused box, which the browser reports as a click) before `onChange` runs.
 */
function RowBox({ name, checked, onToggle }: { name: string; checked: boolean; onToggle: (shift: boolean) => void }) {
  const shift = useRef(false);
  return (
    <span
      className="strata-selcell"
      data-select-row
      onClickCapture={(e) => { shift.current = e.shiftKey; }}
      onKeyDownCapture={(e) => { if (e.key === ' ') shift.current = e.shiftKey; }}
    >
      <Checkbox
        aria-label={`Select ${name}`}
        checked={checked}
        onChange={() => { onToggle(shift.current); shift.current = false; }}
      />
    </span>
  );
}
