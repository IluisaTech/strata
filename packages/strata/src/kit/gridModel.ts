/**
 * The `DataGrid`'s model, as plain functions: columns' kinds, the filter
 * grammar, sorting, staged edits, parsing what a person types or pastes into
 * a cell, and the saved-view state. `DataGrid.tsx` draws it; an app that
 * filters or saves on the server uses the same functions, so the grid and
 * the server never disagree about what a filter or an edit means.
 */
import type { ReactNode } from 'react';

/** What a column holds: how it reads, filters, sorts and edits. */
export type GridKind = 'text' | 'number' | 'boolean' | 'date' | 'select' | 'json';

/** A column of the grid. */
export interface GridColumn<T> {
  /** Stable id: the key of filters, sort, hidden columns and staged edits. */
  key: string;
  /** The header, in sentence case. */
  header: string;
  /** What it holds. Default `text`. */
  kind?: GridKind;
  /** Reads the cell's value. Default `row[key]`. */
  value?: (row: T) => unknown;
  /** Draws the value. Default: the value as text, "—" when empty, Yes/No for a boolean. */
  render?: (value: unknown, row: T) => ReactNode;
  /** `kind="select"`: the choices. */
  options?: readonly string[];
  /** Width in px. Default 160 (96 for a boolean, 120 for a number). */
  width?: number;
  /** Default: right for a number, left otherwise. */
  align?: 'left' | 'right';
  /** Monospace (ids, hashes). */
  mono?: boolean;
  /**
   * Not editable even when the grid is: `true`, or the reason, shown on hover and read on focus
   * ("Synced from Outlook").
   */
  readOnly?: boolean | string;
  /** Default `true`. */
  sortable?: boolean;
  /** Default `true`. */
  filterable?: boolean;
  /** Can be hidden from the Columns menu. Default `true`. */
  hideable?: boolean;
}

/** A filter operator. Which apply depends on the column's kind (`opsFor`). */
export type GridFilterOp =
  | 'contains' | 'not-contains' | 'is' | 'is-not'
  | 'eq' | 'neq' | 'lt' | 'lte' | 'gt' | 'gte'
  | 'before' | 'after'
  | 'true' | 'false'
  | 'empty' | 'not-empty';

/** One filter: a column, an operator and (for most operators) a value, as text. */
export interface GridFilter { column: string; op: GridFilterOp; value?: string }

export interface GridSort { key: string; dir: 'asc' | 'desc' }

/** What a view holds: the filters, the sort and the hidden columns. */
export interface GridViewState { filters: GridFilter[]; sort: GridSort | null; hidden: string[] }

/** A saved view: a name for a view state. */
export interface GridView extends GridViewState { id: string; name: string }

/** Row key → column key → the staged value. */
export type GridEdits = Record<string, Record<string, unknown>>;

/** What a save did, row by row. Rows in `conflicts` and `failed` stay staged. */
export interface GridSaveResult {
  saved: string[];
  /** Changed by someone else since they were read (a 412 `version_mismatch`). */
  conflicts: string[];
  /** Refused for another reason, with one sentence. */
  failed: { key: string; error: string }[];
}

export const EMPTY_VIEW: GridViewState = { filters: [], sort: null, hidden: [] };

const OP_LABEL: Record<GridFilterOp, string> = {
  contains: 'contains', 'not-contains': 'does not contain', is: 'is', 'is-not': 'is not',
  eq: '=', neq: '≠', lt: '<', lte: '≤', gt: '>', gte: '≥',
  before: 'is before', after: 'is after', true: 'is yes', false: 'is no',
  empty: 'is empty', 'not-empty': 'is not empty',
};

/** The operators a kind offers, in menu order. */
export function opsFor(kind: GridKind = 'text'): GridFilterOp[] {
  switch (kind) {
    case 'number': return ['eq', 'neq', 'lt', 'lte', 'gt', 'gte', 'empty', 'not-empty'];
    case 'boolean': return ['true', 'false', 'empty'];
    case 'date': return ['before', 'after', 'is', 'empty', 'not-empty'];
    case 'select': return ['is', 'is-not', 'empty', 'not-empty'];
    case 'json': return ['contains', 'empty', 'not-empty'];
    default: return ['contains', 'not-contains', 'is', 'is-not', 'empty', 'not-empty'];
  }
}

/** The operator's words ("is not empty"). */
export const opLabel = (op: GridFilterOp) => OP_LABEL[op];

/** Whether an operator takes a value. */
export const opTakesValue = (op: GridFilterOp) => !['true', 'false', 'empty', 'not-empty'].includes(op);

/** The cell's value. */
export function cellValue<T>(row: T, col: GridColumn<T>): unknown {
  return col.value ? col.value(row) : (row as Record<string, unknown>)[col.key];
}

const isEmpty = (v: unknown) => v === null || v === undefined || v === '';

/** The value as one line of text: what a cell shows by default, what is copied and what `contains` reads. */
export function cellText(v: unknown, kind: GridKind = 'text'): string {
  if (isEmpty(v)) return '';
  if (kind === 'boolean' || typeof v === 'boolean') return v === true || v === 'true' ? 'Yes' : 'No';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

/** The text a cell editor starts from (a boolean edits as `true`/`false`, JSON as JSON). */
export function editorText(v: unknown, kind: GridKind = 'text'): string {
  if (isEmpty(v)) return '';
  if (kind === 'boolean') return v === true || v === 'true' ? 'true' : 'false';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

/** What typed or pasted text means for a column; `error` (one sentence) when it cannot be stored as that kind. */
export function parseCell(text: string, kind: GridKind = 'text', options?: readonly string[]): { value: unknown; error?: string } {
  const t = text.trim();
  if (kind === 'number') {
    if (t === '') return { value: null };
    const n = Number(t.replace(/,/g, ''));
    return Number.isFinite(n) ? { value: n } : { value: text, error: 'Enter a number.' };
  }
  if (kind === 'boolean') {
    if (t === '') return { value: null };
    if (/^(true|yes|y|1)$/i.test(t)) return { value: true };
    if (/^(false|no|n|0)$/i.test(t)) return { value: false };
    return { value: text, error: 'Enter yes or no.' };
  }
  if (kind === 'json') {
    if (t === '') return { value: null };
    try { return { value: JSON.parse(t) }; } catch { return { value: text, error: 'Enter valid JSON.' }; }
  }
  if (kind === 'date') {
    if (t === '') return { value: null };
    return Number.isNaN(Date.parse(t)) ? { value: text, error: 'Enter a date.' } : { value: t };
  }
  if (kind === 'select') {
    if (t === '') return { value: null };
    if (options && options.length && !options.includes(t)) return { value: text, error: `Pick one of: ${options.join(', ')}.` };
    return { value: t };
  }
  return { value: text };
}

/** The same value, so an edit back to what was read unstages the cell. */
export function sameValue(a: unknown, b: unknown): boolean {
  const x = isEmpty(a) ? null : a;
  const y = isEmpty(b) ? null : b;
  if (x === y) return true;
  if (x === null || y === null) return false;
  if (typeof x === 'object' || typeof y === 'object') return JSON.stringify(x) === JSON.stringify(y);
  return String(x) === String(y);
}

/** Stages one cell, or unstages it when the value is back to the row's. */
export function stageCell(edits: GridEdits, key: string, column: string, value: unknown, original: unknown): GridEdits {
  const row = { ...(edits[key] ?? {}) };
  if (sameValue(value, original)) delete row[column]; else row[column] = value;
  const next = { ...edits };
  if (Object.keys(row).length) next[key] = row; else delete next[key];
  return next;
}

/** How many cells are staged. */
export const editCount = (edits: GridEdits) => Object.values(edits).reduce((n, r) => n + Object.keys(r).length, 0);

/** The edits without these rows. */
export function dropRows(edits: GridEdits, keys: readonly string[]): GridEdits {
  const next = { ...edits };
  for (const k of keys) delete next[k];
  return next;
}

/** Whether one row passes one filter. An unknown column passes (a saved view that outlived a column). */
function passes<T>(row: T, f: GridFilter, col: GridColumn<T> | undefined): boolean {
  if (!col) return true;
  const kind = col.kind ?? 'text';
  const v = cellValue(row, col);
  const want = (f.value ?? '').trim();
  switch (f.op) {
    case 'empty': return isEmpty(v);
    case 'not-empty': return !isEmpty(v);
    case 'true': return v === true || v === 'true';
    case 'false': return v === false || v === 'false';
    case 'contains': return cellText(v, kind).toLowerCase().includes(want.toLowerCase());
    case 'not-contains': return !cellText(v, kind).toLowerCase().includes(want.toLowerCase());
    case 'is':
      if (kind === 'date') return !isEmpty(v) && String(v).slice(0, 10) === want.slice(0, 10);
      return cellText(v, kind).toLowerCase() === want.toLowerCase();
    case 'is-not': return cellText(v, kind).toLowerCase() !== want.toLowerCase();
    case 'before': case 'after': {
      if (isEmpty(v) || want === '') return false;
      const a = Date.parse(String(v)); const b = Date.parse(want);
      if (Number.isNaN(a) || Number.isNaN(b)) return false;
      return f.op === 'before' ? a < b : a > b;
    }
    default: {
      if (isEmpty(v) || want === '') return false;
      const a = Number(v); const b = Number(want);
      if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
      switch (f.op) {
        case 'eq': return a === b;
        case 'neq': return a !== b;
        case 'lt': return a < b;
        case 'lte': return a <= b;
        case 'gt': return a > b;
        case 'gte': return a >= b;
        default: return true;
      }
    }
  }
}

/** The rows every filter passes (filters are joined by "and"). A filter that needs a value and has none is skipped. */
export function filterRows<T>(rows: readonly T[], columns: readonly GridColumn<T>[], filters: readonly GridFilter[]): T[] {
  const live = filters.filter((f) => !opTakesValue(f.op) || (f.value ?? '').trim() !== '');
  if (!live.length) return rows.slice();
  const byKey = new Map(columns.map((c) => [c.key, c]));
  return rows.filter((r) => live.every((f) => passes(r, f, byKey.get(f.column))));
}

/** The rows in the sort's order (stable; empty values last either way). */
export function sortRows<T>(rows: readonly T[], columns: readonly GridColumn<T>[], sort: GridSort | null): T[] {
  const out = rows.slice();
  const col = sort ? columns.find((c) => c.key === sort.key) : undefined;
  if (!sort || !col) return out;
  const kind = col.kind ?? 'text';
  const dir = sort.dir === 'asc' ? 1 : -1;
  const cmp = (a: unknown, b: unknown) => {
    if (kind === 'number') return Number(a) - Number(b);
    if (kind === 'date') return Date.parse(String(a)) - Date.parse(String(b));
    if (kind === 'boolean') return Number(a === true) - Number(b === true);
    return cellText(a, kind).localeCompare(cellText(b, kind), undefined, { numeric: true, sensitivity: 'base' });
  };
  return out
    .map((row, i) => ({ row, i, v: cellValue(row, col) }))
    .sort((x, y) => {
      const ex = isEmpty(x.v); const ey = isEmpty(y.v);
      if (ex || ey) return ex === ey ? x.i - y.i : ex ? 1 : -1;
      return cmp(x.v, y.v) * dir || x.i - y.i;
    })
    .map((x) => x.row);
}

/** A filter in words, for its chip and its name: "Status is Open", "Amount > 100", "Owner is empty". */
export function filterLabel<T>(f: GridFilter, columns: readonly GridColumn<T>[]): string {
  const col = columns.find((c) => c.key === f.column);
  const name = col?.header ?? f.column;
  return opTakesValue(f.op) ? `${name} ${opLabel(f.op)} ${f.value ?? ''}`.trim() : `${name} ${opLabel(f.op)}`;
}

/** Whether two view states are the same (filter order counts; hidden columns do not). */
export function sameView(a: GridViewState, b: GridViewState): boolean {
  const sortEq = (a.sort?.key ?? null) === (b.sort?.key ?? null) && (a.sort?.dir ?? null) === (b.sort?.dir ?? null);
  const hiddenEq = a.hidden.length === b.hidden.length && a.hidden.every((h) => b.hidden.includes(h));
  const filtersEq = a.filters.length === b.filters.length
    && a.filters.every((f, i) => f.column === b.filters[i].column && f.op === b.filters[i].op && (f.value ?? '') === (b.filters[i].value ?? ''));
  return sortEq && hiddenEq && filtersEq;
}

/**
 * A pasted block as rows of cells: tab-separated columns, one row per line (what a spreadsheet copies). A
 * trailing newline is not a row; a quoted cell may hold tabs, newlines and doubled quotes.
 */
export function parseClipboard(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  let i = 0;
  const s = text.replace(/\r\n?/g, '\n');
  while (i < s.length) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"' && s[i + 1] === '"') { cell += '"'; i += 2; continue; }
      if (ch === '"') { quoted = false; i += 1; continue; }
      cell += ch; i += 1; continue;
    }
    if (ch === '"' && cell === '') { quoted = true; i += 1; continue; }
    if (ch === '\t') { row.push(cell); cell = ''; i += 1; continue; }
    if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; i += 1; continue; }
    cell += ch; i += 1;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

/** Cells as tab-separated text, quoting a cell that holds a tab, a newline or a quote. */
export function toClipboard(cells: readonly (readonly string[])[]): string {
  const q = (c: string) => (/[\t\n"]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c);
  return cells.map((r) => r.map(q).join('\t')).join('\n');
}
