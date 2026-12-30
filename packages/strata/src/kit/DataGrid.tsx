/**
 * `DataGrid`: rows a person reads, filters and edits in place, like a sheet.
 *
 *   <DataGrid label="Invoices" rows={rows} rowKey={(r) => r.id} columns={columns}
 *     onSave={(edits) => api.saveAll(edits)} views={views} onSaveView={saveView} />
 *
 * Where `DataTable` lists records to open, `DataGrid` is the records
 * themselves: every cell is a stop on the keyboard, a cell edits where it is,
 * and edits are **staged**: the edited cell is tinted with a corner mark, one bar
 * under the grid says how many are waiting and "Save N changes" writes them.
 * A row changed by someone else since it was read comes back as a conflict:
 * it stays staged, is marked, and the conflict bar offers to reload it (your
 * edits are kept) or to drop your edits to it. Nothing is written per cell.
 *
 * It is a DOM grid (WAI-ARIA `grid`), not a canvas, so a screen reader reads
 * it; rows are virtualized at a fixed height (the density's), so ten thousand
 * rows draw like forty.
 *
 * Keyboard: arrows move between cells, Home/End to the row's
 * ends, Ctrl+Home/End to the grid's corners, Page Up/Down by a screen. Enter
 * or F2 edits, typing starts an edit with that character, Enter in the editor
 * saves the cell and moves down, Tab moves across, Escape leaves the cell as it
 * was. Delete clears a cell. Copy copies the cell; paste fills a block from
 * the focused cell (tab-separated, what a spreadsheet copies), skipping
 * read-only cells. On a header, Enter opens the column menu (sort, filter,
 * hide, the app's own actions).
 *
 * Above the grid: the filter bar (one chip per filter, joined by "and"), the
 * saved views and the Columns menu. With `filterMode="server"` the grid draws
 * the view state and the app applies it (`onViewChange`), with the same
 * grammar (`filterRows`, `sortRows`).
 *
 * The styles are plain CSS (`DataGrid.css`, classes `strata-grid*`).
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ClipboardEvent, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { AlertCircle, AlertTriangle, ChevronDown, Columns3, ListFilter, Lock, PanelRightOpen, X } from 'lucide-react';
import { Button } from './Button';
import { Field, Input, Select } from './Field';
import { Menu, ContextMenu, type MenuEntry } from './Menu';
import { Popover } from './Popover';
import { PendingChangesBar } from './PendingChangesBar';
import { StateMessage } from './StateMessage';
import { announce } from './announce';
import type { TableDensity } from './tableStyle';
import {
  EMPTY_VIEW, cellText, cellValue, dropRows, editCount, editorText, filterLabel, filterRows, opLabel, opTakesValue, opsFor,
  parseCell, parseClipboard, sameView, sortRows, stageCell, toClipboard,
  type GridColumn, type GridEdits, type GridFilter, type GridFilterOp, type GridSaveResult, type GridSort, type GridView, type GridViewState,
} from './gridModel';

export interface DataGridProps<T> {
  /** The grid's name ("Invoices"): read when focus enters it. */
  label: string;
  /** The rows, as read. Staged edits are drawn over them, never written into them. */
  rows: readonly T[];
  /** A stable, unique key for each row: the key of staged edits, conflicts and `onReloadRows`. */
  rowKey: (row: T) => string;
  /** The columns, in order (`GridColumn`: kind, width, read-only reason, sort/filter/hide switches). */
  columns: readonly GridColumn<T>[];
  /** `loading` draws the grid's shape with placeholder rows; `error` the failure in the body, with Retry. Default `ready`. */
  status?: 'ready' | 'loading' | 'error';
  /** `status="error"`: the thrown value. */
  error?: unknown;
  /** `status="error"`: Retry. */
  onRetry?: () => void;
  /** The empty grid's sentence. Default "No rows yet." */
  empty?: ReactNode;
  /** The empty grid's one action (an "Add data" button). */
  emptyAction?: ReactNode;
  /**
   * The whole grid is read-only, and why ("Rows in an app database change through its migrations"). The
   * reason is drawn above the grid and read when someone tries to edit.
   */
  readOnly?: string;
  /**
   * Writes the staged edits; resolve with what happened to each row. Rows in `conflicts` and `failed` stay
   * staged. Without it the grid is read-only.
   */
  onSave?: (edits: GridEdits) => Promise<GridSaveResult>;
  /** Re-reads rows that came back as conflicts. The edits to them stay staged, to be saved against the new version. */
  onReloadRows?: (keys: string[]) => void | Promise<void>;
  /** The staged edits, for an app that holds them (to warn before leaving). With `onEditsChange`. */
  edits?: GridEdits;
  /** Called with the staged edits after every change. */
  onEditsChange?: (edits: GridEdits) => void;
  /** The filters, sort and hidden columns, for an app that holds them. With `onViewChange`. */
  view?: GridViewState;
  /** The first view state when the grid holds its own. */
  defaultView?: GridViewState;
  /** Called with the view state after every change (a filter, a sort, a column hidden, a view picked). */
  onViewChange?: (view: GridViewState) => void;
  /** Saved views, listed in the views menu. */
  views?: readonly GridView[];
  /** The saved view shown, `null` for all rows. */
  activeViewId?: string | null;
  /** A view was picked (`null`: all rows). The grid loads its state. */
  onSelectView?: (id: string | null) => void;
  /** Saves the current state as a new view. */
  onSaveView?: (name: string, state: GridViewState) => void;
  /** Saves the current state over the active view. */
  onUpdateView?: (id: string, state: GridViewState) => void;
  /** Deletes the active view. */
  onDeleteView?: (id: string) => void;
  /** `client` (default): the grid filters and sorts `rows`. `server`: `rows` are already the view's; the grid only draws it. */
  filterMode?: 'client' | 'server';
  /** Every row there is, when `rows` is a page of them (`filterMode="server"`): the count line reads "40 of 1,204 rows". */
  total?: number;
  /** The app's own column-menu rows after the kit's ("Distribution", "Edit field"). */
  columnActions?: (column: GridColumn<T>) => MenuEntry[];
  /** Draws an open button at the start of each row (the row panel: history, links). */
  onRowOpen?: (row: T) => void;
  /** The row's name, for its open button ("Open INV-204"). Default: the first column's text. */
  rowLabel?: (row: T) => string;
  /** More controls at the end of the toolbar (Export, Add row). */
  actions?: ReactNode;
  /** Row height: `compact` 32 px, `default` 36 px, `comfortable` 44 px. */
  density?: TableDensity;
  /** Lines: `grid` (default, a line between columns too) or `rows`. */
  rules?: 'grid' | 'rows';
  /** The grid's height in px, header included. Default 480. */
  height?: number;
  /** Rows drawn beyond the visible ones, each way. Default 6. */
  overscan?: number;
  /** The row noun for the count line: `['row', 'rows']`, `['message', 'messages']`. */
  noun?: [string, string];
  /** Layout only, on the outer wrapper. */
  className?: string;
}

const ROW_H: Record<TableDensity, number> = { compact: 32, default: 36, comfortable: 44 };
const width = <T,>(c: GridColumn<T>) => c.width ?? (c.kind === 'boolean' ? 96 : c.kind === 'number' ? 120 : 160);
const alignOf = <T,>(c: GridColumn<T>) => c.align ?? (c.kind === 'number' ? 'right' : 'left');
const plural = (n: number, [one, many]: [string, string]) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

/** A value an app may hold or leave to the component. */
function useHeld<V>(given: V | undefined, initial: V, onChange?: (v: V) => void): [V, (v: V) => void] {
  const [own, setOwn] = useState<V>(initial);
  const held = given !== undefined;
  const value = held ? given : own;
  const set = useCallback((v: V) => { if (!held) setOwn(v); onChange?.(v); }, [held, onChange]);
  return [value, set];
}

interface Active { r: number; c: number }
interface Editing { r: number; c: number; text: string; error?: string }

export function DataGrid<T>({
  label, rows, rowKey, columns, status = 'ready', error, onRetry, empty, emptyAction, readOnly, onSave, onReloadRows,
  edits: editsGiven, onEditsChange, view: viewGiven, defaultView, onViewChange, views, activeViewId = null, onSelectView,
  onSaveView, onUpdateView, onDeleteView, filterMode = 'client', total, columnActions, onRowOpen, rowLabel, actions,
  density = 'default', rules = 'grid', height = 480, overscan = 6, noun = ['row', 'rows'], className = '',
}: DataGridProps<T>) {
  const [view, setView] = useHeld<GridViewState>(viewGiven, defaultView ?? EMPTY_VIEW, onViewChange);
  const [edits, setEdits] = useHeld<GridEdits>(editsGiven, {}, onEditsChange);
  const [active, setActive] = useState<Active>({ r: 0, c: 0 });
  const [editing, setEditing] = useState<Editing | null>(null);
  const [saving, setSaving] = useState(false);
  const [conflicts, setConflicts] = useState<string[]>([]);
  const [failed, setFailed] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [reloading, setReloading] = useState(false);
  const [scrollTop, setScrollTop] = useState(0);
  const [headerMenu, setHeaderMenu] = useState<{ c: number; at: { x: number; y: number } } | null>(null);
  const [filterDraft, setFilterDraft] = useState<{ index: number | null; filter: GridFilter } | null>(null);
  const [naming, setNaming] = useState<string | null>(null);
  const saveNamed = () => { if (naming && naming.trim()) { onSaveView?.(naming.trim(), view); setNaming(null); } };
  const scroller = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef(false);
  const filterOpen = useRef(false);

  const rowH = ROW_H[density];
  const bodyH = Math.max(rowH, height - rowH);
  const cols = useMemo(() => columns.filter((c) => !view.hidden.includes(c.key)), [columns, view.hidden]);
  const lead = onRowOpen ? 1 : 0;
  const nCols = cols.length + lead;
  const shown = useMemo(
    () => (filterMode === 'client' ? sortRows(filterRows(rows, columns, view.filters), columns, view.sort) : rows.slice()),
    [rows, columns, view.filters, view.sort, filterMode],
  );
  const allRows = total ?? rows.length;
  const filtered = view.filters.length > 0;
  const message: 'loading' | 'error' | 'empty' | 'empty-filtered' | null =
    status === 'loading' ? 'loading' : status === 'error' ? 'error' : shown.length ? null : rows.length && filtered ? 'empty-filtered' : filtered && filterMode === 'server' ? 'empty-filtered' : 'empty';
  const count = editCount(edits);
  const canEdit = !readOnly && !!onSave;
  const minRow = -1;
  const maxRow = message ? -1 : shown.length - 1;
  const at: Active = { r: Math.min(active.r, maxRow), c: Math.min(active.c, Math.max(0, nCols - 1)) };

  const colAt = (c: number): GridColumn<T> | undefined => cols[c - lead];
  const reasonFor = (col: GridColumn<T> | undefined): string | null => {
    if (readOnly) return readOnly;
    if (!onSave) return 'Read-only';
    if (col && col.readOnly) return typeof col.readOnly === 'string' ? col.readOnly : 'This column is read-only';
    return null;
  };
  const editable = (r: number, c: number) => r >= 0 && !saving && canEdit && !!colAt(c) && !colAt(c)!.readOnly;
  const original = (row: T, col: GridColumn<T>) => cellValue(row, col);
  const current = (row: T, col: GridColumn<T>) => {
    const staged = edits[rowKey(row)];
    return staged && col.key in staged ? staged[col.key] : original(row, col);
  };

  // --- moving -------------------------------------------------------------------------------------------
  const reveal = (r: number) => {
    const el = scroller.current;
    if (!el || r < 0) return;
    const top = r * rowH;
    let next = el.scrollTop;
    if (top < next) next = top;
    else if (top + rowH > next + bodyH) next = top + rowH - bodyH;
    if (next !== el.scrollTop) { el.scrollTop = next; setScrollTop(next); }
  };
  const move = (r: number, c: number) => {
    const nr = Math.max(minRow, Math.min(maxRow, r));
    const nc = Math.max(0, Math.min(nCols - 1, c));
    setActive({ r: nr, c: nc });
    reveal(nr);
    pendingFocus.current = true;
  };
  useLayoutEffect(() => {
    if (!pendingFocus.current) return;
    pendingFocus.current = false;
    const el = scroller.current?.querySelector<HTMLElement>(`[data-cell="${at.r}:${at.c}"]`);
    // The header is sticky: focusing it must not scroll the rows back to the top.
    el?.focus(at.r < 0 ? { preventScroll: true } : undefined);
  });

  // --- edits --------------------------------------------------------------------------------------------
  const startEdit = (r: number, c: number, text?: string) => {
    const col = colAt(c);
    if (!col || r < 0) return;
    if (!editable(r, c)) { announce(saving ? 'Saving. Wait for it to finish.' : `Read-only. ${reasonFor(col) ?? ''}`.trim()); return; }
    setEditing({ r, c, text: text ?? editorText(current(shown[r], col), col.kind) });
  };
  const stage = (r: number, col: GridColumn<T>, value: unknown, base: GridEdits = edits) => {
    const row = shown[r];
    return stageCell(base, rowKey(row), col.key, value, original(row, col));
  };
  const commit = (text: string, then: 'down' | 'right' | 'left' | 'stay') => {
    if (!editing) return;
    const col = colAt(editing.c);
    if (!col) return;
    const parsed = parseCell(text, col.kind, col.options);
    if (parsed.error) { setEditing({ ...editing, text, error: parsed.error }); return; }
    setEdits(stage(editing.r, col, parsed.value));
    const { r, c } = editing;
    setEditing(null);
    if (then === 'down') move(Math.min(r + 1, maxRow), c);
    else if (then === 'right') move(r, c + 1 < nCols ? c + 1 : c);
    else if (then === 'left') move(r, c - 1 >= lead ? c - 1 : c);
    else move(r, c);
  };
  const cancelEdit = () => { if (!editing) return; const { r, c } = editing; setEditing(null); move(r, c); };
  const discard = () => { setEdits({}); setConflicts([]); setFailed({}); setSaveError(null); announce('Changes discarded'); };
  const save = async () => {
    if (!onSave || !count || saving) return;
    setSaving(true); setSaveError(null); setEditing(null);
    try {
      const res = await onSave(edits);
      const kept = new Set([...res.conflicts, ...res.failed.map((f) => f.key)]);
      const savedCells = res.saved.reduce((n, k) => n + Object.keys(edits[k] ?? {}).length, 0);
      setEdits(dropRows(edits, res.saved.filter((k) => !kept.has(k))));
      setConflicts(res.conflicts);
      setFailed(Object.fromEntries(res.failed.map((f) => [f.key, f.error])));
      const said = [savedCells ? `Saved ${plural(savedCells, ['change', 'changes'])}.` : ''];
      if (res.conflicts.length) said.push(`${plural(res.conflicts.length, ['row was', 'rows were'])} changed by someone else; your changes are kept.`);
      if (res.failed.length) said.push(`${plural(res.failed.length, ['row', 'rows'])} could not be saved.`);
      announce(said.filter(Boolean).join(' '), res.conflicts.length || res.failed.length ? 'assertive' : 'polite');
    } catch (e) {
      setSaveError(e instanceof Error && e.message ? e.message : 'The changes could not be saved. They are kept; try again.');
    } finally {
      setSaving(false);
    }
  };
  const reload = async () => {
    if (!onReloadRows || reloading) return;
    setReloading(true);
    try { await onReloadRows(conflicts); setConflicts([]); announce('Rows reloaded. Your changes are kept.'); } finally { setReloading(false); }
  };
  const dropConflicted = () => { setEdits(dropRows(edits, conflicts)); setConflicts([]); announce('Your changes to those rows were discarded'); };

  // --- keyboard -----------------------------------------------------------------------------------------
  const page = Math.max(1, Math.floor(bodyH / rowH) - 1);
  const openHeaderMenu = (c: number) => {
    const el = scroller.current?.querySelector<HTMLElement>(`[data-cell="-1:${c}"]`);
    const r = el?.getBoundingClientRect();
    setHeaderMenu({ c, at: { x: r?.left ?? 0, y: r?.bottom ?? 0 } });
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (editing || headerMenu) return;
    const target = e.target as HTMLElement;
    if (!target.closest('[data-cell]')) return;
    const { r, c } = at;
    const mod = e.ctrlKey || e.metaKey;
    const go = (nr: number, nc: number) => { e.preventDefault(); move(nr, nc); };
    switch (e.key) {
      case 'ArrowDown': if (r === -1 && e.altKey) { e.preventDefault(); if (colAt(c)) openHeaderMenu(c); return; } return go(r + 1, c);
      case 'ArrowUp': return go(r - 1, c);
      case 'ArrowRight': return go(r, c + 1);
      case 'ArrowLeft': return go(r, c - 1);
      case 'Home': return mod ? go(message ? -1 : 0, 0) : go(r, 0);
      case 'End': return mod ? go(maxRow, nCols - 1) : go(r, nCols - 1);
      case 'PageDown': return go(r < 0 ? Math.min(page - 1, maxRow) : r + page, c);
      case 'PageUp': return go(r - page, c);
      case 'F10': if (e.shiftKey && r === -1 && colAt(c)) { e.preventDefault(); openHeaderMenu(c); } return;
      case 'ContextMenu': if (r === -1 && colAt(c)) { e.preventDefault(); openHeaderMenu(c); } return;
      default: break;
    }
    if (r === -1) {
      if ((e.key === 'Enter' || e.key === ' ') && colAt(c)) { e.preventDefault(); openHeaderMenu(c); }
      return;
    }
    if (c < lead) return; // the open button takes Enter and Space itself
    if (e.key === 'Enter' || e.key === 'F2') { e.preventDefault(); startEdit(r, c); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      const col = colAt(c);
      if (!col) return;
      if (!editable(r, c)) { announce(`Read-only. ${reasonFor(col) ?? ''}`.trim()); return; }
      setEdits(stage(r, col, null));
      announce('Cleared');
      return;
    }
    if (e.key.length === 1 && !mod && !e.altKey) { e.preventDefault(); startEdit(r, c, e.key); }
  };
  const onCopy = (e: ClipboardEvent<HTMLDivElement>) => {
    if (editing || at.r < 0) return;
    const col = colAt(at.c);
    if (!col) return;
    e.preventDefault();
    e.clipboardData.setData('text/plain', toClipboard([[cellText(current(shown[at.r], col), col.kind)]]));
  };
  const onPaste = (e: ClipboardEvent<HTMLDivElement>) => {
    if (editing || at.r < 0 || at.c < lead) return;
    e.preventDefault();
    if (!canEdit || saving) { announce(`Read-only. ${reasonFor(undefined) ?? ''}`.trim()); return; }
    const block = parseClipboard(e.clipboardData.getData('text/plain'));
    let next = edits; let put = 0; let skipped = 0;
    block.forEach((line, dr) => {
      const r = at.r + dr;
      if (r > maxRow) { skipped += line.length; return; }
      line.forEach((text, dc) => {
        const c = at.c + dc;
        const col = colAt(c);
        if (!col || !editable(r, c)) { skipped += 1; return; }
        const parsed = parseCell(text, col.kind, col.options);
        if (parsed.error) { skipped += 1; return; }
        next = stage(r, col, parsed.value, next); put += 1;
      });
    });
    setEdits(next);
    announce(`Pasted ${plural(put, ['cell', 'cells'])}${skipped ? `; ${plural(skipped, ['cell was', 'cells were'])} read-only, invalid or outside the grid` : ''}.`);
  };

  // --- view ---------------------------------------------------------------------------------------------
  const activeView = views?.find((v) => v.id === activeViewId) ?? null;
  const modified = activeView ? !sameView(activeView, view) : false;
  const setSort = (s: GridSort | null) => setView({ ...view, sort: s });
  const hide = (key: string) => setView({ ...view, hidden: [...view.hidden, key] });
  const toggleHidden = (key: string) => {
    if (view.hidden.includes(key)) setView({ ...view, hidden: view.hidden.filter((h) => h !== key) });
    else if (cols.length > 1) hide(key);
  };
  const putFilter = (index: number | null, f: GridFilter) => {
    const filters = view.filters.slice();
    if (index === null) filters.push(f); else filters[index] = f;
    setView({ ...view, filters });
  };
  const removeFilter = (i: number) => setView({ ...view, filters: view.filters.filter((_, j) => j !== i) });
  const pickView = (v: GridView | null) => {
    onSelectView?.(v?.id ?? null);
    setView(v ? { filters: v.filters, sort: v.sort, hidden: v.hidden } : EMPTY_VIEW);
  };
  const newFilter = (key?: string): GridFilter => {
    const col = columns.find((c) => c.key === key) ?? columns.find((c) => c.filterable !== false) ?? columns[0];
    return { column: col.key, op: opsFor(col.kind)[0], value: '' };
  };

  // Keep the active cell inside the grid when columns or rows shrink.
  useEffect(() => {
    if (active.r > maxRow || active.c > nCols - 1) setActive({ r: Math.min(active.r, maxRow), c: Math.min(active.c, Math.max(0, nCols - 1)) });
  }, [maxRow, nCols, active.r, active.c]);

  // --- drawing ------------------------------------------------------------------------------------------
  const template = [...(lead ? ['40px'] : []), ...cols.map((c, i) => (i === cols.length - 1 ? `minmax(${width(c)}px, 1fr)` : `${width(c)}px`))].join(' ');
  const innerW = (lead ? 40 : 0) + cols.reduce((n, c) => n + width(c), 0);
  const style = { '--strata-grid-cols': template, '--strata-grid-row': `${rowH}px`, '--strata-grid-w': `${innerW}px` } as CSSProperties;
  const first = Math.max(0, Math.floor(scrollTop / rowH) - overscan);
  const last = Math.min(shown.length, Math.ceil((scrollTop + bodyH) / rowH) + overscan);
  const drawn: number[] = [];
  for (let i = first; i < last; i += 1) drawn.push(i);
  if (!message && at.r >= 0 && (at.r < first || at.r >= last)) drawn.push(at.r);
  const tab = (r: number, c: number) => (r === at.r && c === at.c ? 0 : -1);
  const labelOf = (row: T) => rowLabel?.(row) ?? (cols[0] ? cellText(cellValue(row, cols[0]), cols[0].kind) : rowKey(row));

  const header = (
    <div role="row" aria-rowindex={1} className="strata-grid__row strata-grid__head">
      {lead > 0 && (
        <div role="columnheader" aria-colindex={1} className="strata-grid__cell strata-grid__lead" data-cell="-1:0" tabIndex={tab(-1, 0)} onFocus={() => setActive({ r: -1, c: 0 })}>
          <span className="strata-grid__sr">Open</span>
        </div>
      )}
      {cols.map((col, i) => {
        const c = i + lead;
        const sorted = view.sort?.key === col.key ? view.sort.dir : null;
        const reason = canEdit && col.readOnly ? reasonFor(col) : null;
        return (
          <div
            key={col.key}
            role="columnheader"
            aria-colindex={c + 1}
            aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
            data-cell={`-1:${c}`}
            data-align={alignOf(col)}
            tabIndex={tab(-1, c)}
            className="strata-grid__cell strata-grid__header"
            onFocus={() => setActive({ r: -1, c })}
            onContextMenu={(e) => { e.preventDefault(); setActive({ r: -1, c }); setHeaderMenu({ c, at: { x: e.clientX, y: e.clientY } }); }}
            title={reason ?? undefined}
          >
            <span className="strata-grid__header-text">{col.header}</span>
            {reason && <Lock aria-hidden="true" className="strata-grid__lock" />}
            {reason && <span className="strata-grid__sr">(read-only: {reason})</span>}
            {sorted && <span aria-hidden="true" className="strata-grid__sort">{sorted === 'asc' ? '↑' : '↓'}</span>}
            <span aria-hidden="true" className="strata-grid__menu-glyph" onClick={(e) => { e.stopPropagation(); setActive({ r: -1, c }); openHeaderMenu(c); }}>
              <ChevronDown />
            </span>
          </div>
        );
      })}
    </div>
  );

  const cell = (row: T, r: number, col: GridColumn<T>, c: number, note?: string, flag?: ReactNode) => {
    const key = rowKey(row);
    const staged = edits[key];
    const isEdited = !!staged && col.key in staged;
    const value = current(row, col);
    const isEditing = editing && editing.r === r && editing.c === c;
    const ro = !editable(r, c);
    const reason = canEdit && col.readOnly ? reasonFor(col) : null;
    return (
      <div
        key={col.key}
        role="gridcell"
        aria-colindex={c + 1}
        aria-readonly={canEdit && ro ? true : undefined}
        data-cell={`${r}:${c}`}
        data-align={alignOf(col)}
        data-mono={col.mono || undefined}
        data-edited={isEdited || undefined}
        data-editing={isEditing || undefined}
        tabIndex={isEditing ? -1 : tab(r, c)}
        title={reason ?? undefined}
        className="strata-grid__cell"
        onFocus={(e) => { if (e.target === e.currentTarget) setActive({ r, c }); }}
        onDoubleClick={() => startEdit(r, c)}
      >
        {isEditing ? (
          <CellEditor
            col={col}
            text={editing.text}
            error={editing.error}
            onChange={(text) => setEditing({ ...editing, text, error: undefined })}
            onCommit={commit}
            onCancel={cancelEdit}
          />
        ) : (
          <>
            {value === null || value === undefined || value === '' ? (
              <><span aria-hidden="true" className="strata-grid__empty">—</span><span className="strata-grid__sr">Empty</span></>
            ) : col.render ? col.render(value, row) : <span className="strata-grid__text">{cellText(value, col.kind)}</span>}
            {isEdited && <span className="strata-grid__sr"> (edited)</span>}
            {note && <span className="strata-grid__sr"> {note}</span>}
            {flag}
          </>
        )}
      </div>
    );
  };

  const body = message ? (
    <div role="row" aria-rowindex={2} className="strata-grid__message-row">
      <div role="gridcell" aria-colindex={1} aria-colspan={nCols} className="strata-grid__message">
        {message === 'loading' && (
          <>
            <span className="strata-grid__sr">Loading {noun[1]}…</span>
            <div aria-hidden="true" className="strata-grid__placeholder">
              {Array.from({ length: Math.min(8, Math.floor(bodyH / rowH)) }, (_, i) => (
                <div key={i} className="strata-grid__row" style={{ height: rowH }}>
                  {lead > 0 && <div className="strata-grid__cell strata-grid__lead" />}
                  {cols.map((col) => <div key={col.key} className="strata-grid__cell"><span className="strata-grid__bar" /></div>)}
                </div>
              ))}
            </div>
          </>
        )}
        {message === 'error' && <StateMessage kind="error" error={error} onRetry={onRetry} compact />}
        {message === 'empty' && <StateMessage kind="empty" what={empty ?? `No ${noun[1]} yet.`} action={emptyAction} compact />}
        {message === 'empty-filtered' && <StateMessage kind="empty-filtered" what={`No ${noun[1]} match these filters.`} onClear={() => setView({ ...view, filters: [] })} compact />}
      </div>
    </div>
  ) : (
    <div className="strata-grid__body" style={{ height: shown.length * rowH }}>
      {drawn.map((r) => {
        const row = shown[r];
        const key = rowKey(row);
        const conflict = conflicts.includes(key);
        const fail = failed[key];
        const note = conflict ? 'Changed by someone else.' : fail ? `Not saved: ${fail}` : undefined;
        // A shape as well as a tint: the row's words are in `note`, so the icon is hidden from a screen reader.
        const Flag = conflict ? AlertTriangle : fail ? AlertCircle : null;
        const flag = Flag ? <Flag aria-hidden="true" className="strata-grid__flag" /> : null;
        return (
          <div
            key={key}
            role="row"
            aria-rowindex={r + 2}
            data-row-key={key}
            data-edited={edits[key] ? '' : undefined}
            data-conflict={conflict || undefined}
            data-failed={fail ? '' : undefined}
            data-active-row={r === at.r || undefined}
            className="strata-grid__row"
            style={{ top: r * rowH }}
          >
            {lead > 0 && (
              <div role="gridcell" aria-colindex={1} className="strata-grid__cell strata-grid__lead">
                <button
                  type="button"
                  data-cell={`${r}:0`}
                  tabIndex={tab(r, 0)}
                  className="strata-grid__open"
                  aria-label={`Open ${labelOf(row)}`}
                  onFocus={() => setActive({ r, c: 0 })}
                  onClick={() => onRowOpen?.(row)}
                >
                  <PanelRightOpen aria-hidden="true" />
                </button>
                {note && <span className="strata-grid__sr">{note}</span>}
                {flag}
              </div>
            )}
            {cols.map((col, i) => cell(row, r, col, i + lead, lead === 0 && i === 0 ? note : undefined, lead === 0 && i === 0 ? flag : null))}
          </div>
        );
      })}
    </div>
  );

  filterOpen.current = filterDraft !== null;
  const menuCol = headerMenu ? colAt(headerMenu.c) : undefined;
  const menuItems: MenuEntry[] = menuCol ? [
    ...(menuCol.sortable === false ? [] : [
      { label: 'Sort ascending', checked: view.sort?.key === menuCol.key && view.sort.dir === 'asc', onSelect: () => setSort({ key: menuCol.key, dir: 'asc' }) },
      { label: 'Sort descending', checked: view.sort?.key === menuCol.key && view.sort.dir === 'desc', onSelect: () => setSort({ key: menuCol.key, dir: 'desc' }) },
      ...(view.sort?.key === menuCol.key ? [{ label: 'Clear sort', onSelect: () => setSort(null) }] : []),
    ] as MenuEntry[]),
    ...(menuCol.filterable === false ? [] : [{ label: 'Filter by this column…', onSelect: () => setFilterDraft({ index: null, filter: newFilter(menuCol.key) }) }]),
    ...(menuCol.hideable === false ? [] : [{
      label: 'Hide column', onSelect: () => hide(menuCol.key),
      disabled: cols.length <= 1, reason: cols.length <= 1 ? 'The last column stays shown' : undefined,
    }]),
    ...(columnActions ? (() => { const extra = columnActions(menuCol); return extra.length ? ['separator' as const, ...extra] : []; })() : []),
  ] : [];
  const closeHeaderMenu = () => {
    const c = headerMenu?.c ?? at.c;
    setHeaderMenu(null);
    // Back to the header, unless the pick opened the filter popover (it takes focus itself).
    requestAnimationFrame(() => {
      if (filterOpen.current) return;
      const cells = scroller.current?.querySelectorAll<HTMLElement>('[data-cell^="-1:"]');
      if (!cells?.length) return;
      const to = Math.min(c, cells.length - 1);
      setActive({ r: -1, c: to });
      cells[to].focus({ preventScroll: true });
    });
  };

  const viewEntries: MenuEntry[] = [
    { label: 'All rows', checked: activeViewId === null, onSelect: () => pickView(null) },
    ...(views ?? []).map((v) => ({ label: v.name, checked: v.id === activeViewId, onSelect: () => pickView(v) })),
    ...((onSaveView || (activeView && (onUpdateView || onDeleteView))) ? ['separator' as const] : []),
    ...(activeView && onUpdateView ? [{
      label: `Save changes to “${activeView.name}”`, onSelect: () => onUpdateView(activeView.id, view),
      disabled: !modified, reason: modified ? undefined : 'No changes to this view',
    }] : []),
    ...(onSaveView ? [{ label: 'Save as new view…', onSelect: () => setNaming('') }] : []),
    ...(activeView && onDeleteView ? [{ label: `Delete “${activeView.name}”`, tone: 'danger' as const, onSelect: () => onDeleteView(activeView.id) }] : []),
  ];
  const hasViews = !!(views?.length || onSaveView);

  const failedKeys = Object.keys(failed);
  const barError = saveError ?? (failedKeys.length
    ? `${plural(failedKeys.length, ['row', 'rows'])} could not be saved: ${failed[failedKeys[0]]}`
    : null);

  return (
    <div className={`strata-grid ${className}`.trim()} data-grid-state={message ?? (saving ? 'saving' : conflicts.length ? 'conflict' : editing ? 'editing' : count ? 'staged' : 'ready')} data-rules={rules} style={style}>
      <div className="strata-grid__toolbar">
        <div className="strata-grid__filters" role="group" aria-label="Filters">
          {view.filters.map((f, i) => (
            <span key={`${f.column}-${i}`} className="strata-grid__chip">
              <button type="button" className="strata-grid__chip-label" onClick={() => setFilterDraft({ index: i, filter: f })} aria-label={`Filter: ${filterLabel(f, columns)}. Edit`}>
                {filterLabel(f, columns)}
              </button>
              <button type="button" className="strata-grid__chip-remove" aria-label={`Remove filter ${filterLabel(f, columns)}`} onClick={() => removeFilter(i)}>
                <X aria-hidden="true" />
              </button>
            </span>
          ))}
          <Popover
            label="Filter"
            icon={<ListFilter aria-hidden="true" />}
            variant="ghost"
            size="sm"
            title={filterDraft?.index != null ? 'Edit filter' : 'Add filter'}
            panelClassName="w-72"
            open={filterDraft !== null}
            onOpenChange={(open) => setFilterDraft(open ? (filterDraft ?? { index: null, filter: newFilter() }) : null)}
          >
            {(close) => filterDraft && (
              <FilterForm
                columns={columns}
                draft={filterDraft.filter}
                editing={filterDraft.index !== null}
                onChange={(filter) => setFilterDraft({ ...filterDraft, filter })}
                onApply={() => { putFilter(filterDraft.index, filterDraft.filter); close(); }}
              />
            )}
          </Popover>
          {view.filters.length > 1 && (
            <Button variant="link" size="sm" onClick={() => setView({ ...view, filters: [] })}>Clear all</Button>
          )}
        </div>
        <div className="strata-grid__tools">
          <span className="strata-grid__count" aria-live="polite">
            {message === 'loading' ? '' : shown.length === allRows && !filtered ? plural(allRows, noun) : `${shown.length.toLocaleString()} of ${plural(allRows, noun)}`}
          </span>
          {naming !== null ? (
            <div className="strata-grid__name-view" role="group" aria-label="Save view" onKeyDown={(e) => { if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') { e.preventDefault(); saveNamed(); } }}>
              <Field label="View name" hideLabel>
                <Input compact autoFocus value={naming} placeholder="View name" onChange={(e) => setNaming(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); setNaming(null); } }} />
              </Field>
              <Button size="sm" variant="primary" type="button" disabled={!naming.trim()} onClick={saveNamed}>Save view</Button>
              <Button size="sm" variant="ghost" type="button" onClick={() => setNaming(null)}>Cancel</Button>
            </div>
          ) : hasViews && (
            <Menu
              label={<>{activeView?.name ?? 'All rows'}{modified && <span className="strata-grid__modified"> · edited</span>}</>}
              aria-label={`View: ${activeView?.name ?? 'All rows'}${modified ? ' · edited' : ''}`}
              variant="ghost"
              size="sm"
              align="end"
              items={viewEntries}
            />
          )}
          <Menu
            label="Columns"
            icon={<Columns3 aria-hidden="true" />}
            variant="ghost"
            size="sm"
            align="end"
            items={columns.map((col) => {
              const shownCol = !view.hidden.includes(col.key);
              const locked = col.hideable === false || (shownCol && cols.length <= 1);
              return {
                label: col.header, checked: shownCol, box: true, keepOpen: true, onSelect: () => toggleHidden(col.key),
                disabled: locked, reason: locked ? (col.hideable === false ? 'Always shown' : 'The last column stays shown') : undefined,
              };
            })}
          />
          {actions}
        </div>
      </div>
      {readOnly && (
        <p className="strata-grid__readonly"><Lock aria-hidden="true" /> <span>Read-only: {readOnly}</span></p>
      )}
      {conflicts.length > 0 && (
        <div role="region" aria-label="Conflicts" className="strata-grid__conflict">
          <p>
            {plural(conflicts.length, ['row was', 'rows were'])} changed by someone else since you read {conflicts.length === 1 ? 'it' : 'them'}. Your changes are kept.
          </p>
          <div className="strata-grid__conflict-actions">
            <Button size="sm" variant="ghost" onClick={dropConflicted}>Discard my changes to {conflicts.length === 1 ? 'it' : 'them'}</Button>
            {onReloadRows && (
              <Button size="sm" variant="secondary" onClick={reload} busy={reloading} disabled={reloading}>
                Reload {conflicts.length === 1 ? 'row' : 'rows'}
              </Button>
            )}
          </div>
        </div>
      )}
      <div
        ref={scroller}
        role="grid"
        aria-label={label}
        aria-rowcount={message === 'loading' ? -1 : (message ? 1 : shown.length) + 1}
        aria-colcount={nCols}
        aria-busy={message === 'loading' || saving || undefined}
        aria-readonly={!canEdit || undefined}
        className="strata-grid__scroller"
        style={{ height }}
        onScroll={(e) => setScrollTop((e.target as HTMLDivElement).scrollTop)}
        onKeyDown={onKeyDown}
        onCopy={onCopy}
        onPaste={onPaste}
      >
        <div role="rowgroup" className="strata-grid__headgroup">{header}</div>
        <div role="rowgroup" className="strata-grid__bodygroup">{body}</div>
      </div>
      <ContextMenu
        at={headerMenu?.at ?? null}
        items={menuItems}
        aria-label={menuCol ? `${menuCol.header} column` : 'Column'}
        onClose={closeHeaderMenu}
      />
      {canEdit && (
        <PendingChangesBar
          className="strata-grid__bar"
          count={count}
          primaryLabel={`Save ${plural(count, ['change', 'changes'])}`}
          onPrimary={save}
          onDiscard={discard}
          busy={saving}
          error={barError}
        />
      )}
    </div>
  );
}

/** The editor drawn in a cell: a text field, or a list for a boolean or a select. Keys stay in it. */
function CellEditor<T>({ col, text, error, onChange, onCommit, onCancel }: {
  col: GridColumn<T>;
  text: string;
  error?: string;
  onChange: (text: string) => void;
  onCommit: (text: string, then: 'down' | 'right' | 'left' | 'stay') => void;
  onCancel: () => void;
}) {
  const done = useRef(false);
  const ref = useRef<HTMLInputElement & HTMLSelectElement>(null);
  const errId = `strata-grid-err-${col.key}`;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    // Typing into a cell replaces it: the caret goes to the end of the one typed character.
    if (el instanceof HTMLInputElement) el.setSelectionRange(el.value.length, el.value.length);
  }, []);
  const finish = (then: 'down' | 'right' | 'left' | 'stay') => { done.current = true; onCommit(text, then); done.current = false; };
  const keys = (e: KeyboardEvent<HTMLElement>) => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); finish('down'); }
    else if (e.key === 'Tab') { e.preventDefault(); finish(e.shiftKey ? 'left' : 'right'); }
    else if (e.key === 'Escape') { e.preventDefault(); done.current = true; onCancel(); }
  };
  const common = {
    'aria-label': `${col.header}, editing`,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? errId : undefined,
    onKeyDown: keys,
    onBlur: () => { if (!done.current) onCommit(text, 'stay'); },
    onCopy: (e: ClipboardEvent) => e.stopPropagation(),
    onPaste: (e: ClipboardEvent) => e.stopPropagation(),
  };
  const choices = col.kind === 'boolean' ? [['true', 'Yes'], ['false', 'No']] : col.kind === 'select' ? (col.options ?? []).map((o) => [o, o]) : null;
  return (
    <span className="strata-grid__editor">
      {choices ? (
        <Select {...common} ref={ref} native compact containerClassName="w-full" value={text} onChange={(e) => onChange(e.target.value)}>
          <option value="">—</option>
          {choices.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
      ) : (
        <Input
          {...common}
          ref={ref}
          compact
          inputMode={col.kind === 'number' ? 'decimal' : undefined}
          className={col.mono || col.kind === 'json' ? 'font-mono' : undefined}
          value={text}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {error && <span id={errId} role="alert" className="strata-grid__cell-error">{error}</span>}
    </span>
  );
}

/** The filter popover's form: column, operator, value. */
function FilterForm<T>({ columns, draft, editing, onChange, onApply }: {
  columns: readonly GridColumn<T>[];
  draft: GridFilter;
  editing: boolean;
  onChange: (f: GridFilter) => void;
  onApply: () => void;
}) {
  const filterable = columns.filter((c) => c.filterable !== false);
  const col = filterable.find((c) => c.key === draft.column) ?? filterable[0];
  const ops = opsFor(col?.kind);
  const needsValue = opTakesValue(draft.op);
  const ready = !needsValue || (draft.value ?? '').trim() !== '';
  return (
    <div className="strata-grid__filter-form" role="group" aria-label="Filter" onKeyDown={(e) => { if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') { e.preventDefault(); if (ready) onApply(); } }}>
      <Field label="Column">
        <Select native compact value={col?.key ?? ''} onChange={(e) => {
          const next = filterable.find((c) => c.key === e.target.value);
          onChange({ column: e.target.value, op: opsFor(next?.kind)[0], value: '' });
        }}>
          {filterable.map((c) => <option key={c.key} value={c.key}>{c.header}</option>)}
        </Select>
      </Field>
      <Field label="Condition">
        <Select native compact value={draft.op} onChange={(e) => onChange({ ...draft, op: e.target.value as GridFilterOp })}>
          {ops.map((op) => <option key={op} value={op}>{opLabel(op)}</option>)}
        </Select>
      </Field>
      {needsValue && (
        <Field label="Value">
          {col?.kind === 'select' && col.options?.length ? (
            <Select native compact value={draft.value ?? ''} onChange={(e) => onChange({ ...draft, value: e.target.value })}>
              <option value="">Pick one</option>
              {col.options.map((o) => <option key={o} value={o}>{o}</option>)}
            </Select>
          ) : (
            <Input
              compact
              type={col?.kind === 'date' ? 'date' : 'text'}
              inputMode={col?.kind === 'number' ? 'decimal' : undefined}
              value={draft.value ?? ''}
              onChange={(e) => onChange({ ...draft, value: e.target.value })}
            />
          )}
        </Field>
      )}
      <div className="strata-grid__filter-actions">
        <Button size="sm" variant="primary" type="button" disabled={!ready} onClick={onApply}>{editing ? 'Update filter' : 'Add filter'}</Button>
      </div>
    </div>
  );
}
