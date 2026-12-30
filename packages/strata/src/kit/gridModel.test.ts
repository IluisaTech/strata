/**
 * The DataGrid's model: filters, sort, staged edits, parsing and the clipboard.
 */
import { describe, expect, it } from 'vitest';
import {
  editCount, filterLabel, filterRows, opsFor, parseCell, parseClipboard, sameValue, sameView, sortRows, stageCell, toClipboard, dropRows,
  type GridColumn,
} from './gridModel';

interface Row { id: string; name: string; amount: number | null; paid: boolean; due: string | null; status: string }
const ROWS: Row[] = [
  { id: 'a', name: 'Steel beams', amount: 1200, paid: true, due: '2026-12-01', status: 'Open' },
  { id: 'b', name: 'concrete', amount: 90, paid: false, due: '2026-11-15', status: 'Closed' },
  { id: 'c', name: 'Rebar', amount: null, paid: false, due: null, status: 'Open' },
  { id: 'd', name: 'item 10', amount: 1200, paid: true, due: '2027-01-02', status: 'Open' },
  { id: 'e', name: 'item 9', amount: 5, paid: false, due: '2026-10-01', status: 'Draft' },
];
const COLS: GridColumn<Row>[] = [
  { key: 'name', header: 'Name' },
  { key: 'amount', header: 'Amount', kind: 'number' },
  { key: 'paid', header: 'Paid', kind: 'boolean' },
  { key: 'due', header: 'Due', kind: 'date' },
  { key: 'status', header: 'Status', kind: 'select', options: ['Open', 'Closed', 'Draft'] },
];
const ids = (rs: Row[]) => rs.map((r) => r.id);

describe('filterRows', () => {
  it('reads each kind with its own operators, joined by and', () => {
    expect(ids(filterRows(ROWS, COLS, [{ column: 'name', op: 'contains', value: 'ITEM' }]))).toEqual(['d', 'e']);
    expect(ids(filterRows(ROWS, COLS, [{ column: 'amount', op: 'gte', value: '90' }]))).toEqual(['a', 'b', 'd']);
    expect(ids(filterRows(ROWS, COLS, [{ column: 'amount', op: 'empty' }]))).toEqual(['c']);
    expect(ids(filterRows(ROWS, COLS, [{ column: 'paid', op: 'true' }]))).toEqual(['a', 'd']);
    expect(ids(filterRows(ROWS, COLS, [{ column: 'due', op: 'before', value: '2026-12-01' }]))).toEqual(['b', 'e']);
    expect(ids(filterRows(ROWS, COLS, [{ column: 'due', op: 'is', value: '2026-12-01' }]))).toEqual(['a']);
    expect(ids(filterRows(ROWS, COLS, [{ column: 'status', op: 'is', value: 'open' }, { column: 'amount', op: 'gt', value: '1000' }]))).toEqual(['a', 'd']);
    expect(ids(filterRows(ROWS, COLS, [{ column: 'status', op: 'is-not', value: 'Open' }]))).toEqual(['b', 'e']);
  });

  it('skips a filter that needs a value and has none, and one on a column that has gone', () => {
    expect(ids(filterRows(ROWS, COLS, [{ column: 'name', op: 'contains', value: '  ' }]))).toEqual(ids(ROWS));
    expect(ids(filterRows(ROWS, COLS, [{ column: 'gone', op: 'is', value: 'x' }]))).toEqual(ids(ROWS));
  });

  it('offers operators by kind and writes a filter in words', () => {
    expect(opsFor('boolean')).toEqual(['true', 'false', 'empty']);
    expect(opsFor('number')).toContain('lte');
    expect(filterLabel({ column: 'amount', op: 'gt', value: '100' }, COLS)).toBe('Amount > 100');
    expect(filterLabel({ column: 'due', op: 'empty' }, COLS)).toBe('Due is empty');
  });
});

describe('sortRows', () => {
  it('sorts by kind, stable, empty values last either way', () => {
    expect(ids(sortRows(ROWS, COLS, { key: 'amount', dir: 'asc' }))).toEqual(['e', 'b', 'a', 'd', 'c']);
    expect(ids(sortRows(ROWS, COLS, { key: 'amount', dir: 'desc' }))).toEqual(['a', 'd', 'b', 'e', 'c']);
    // Natural, case-insensitive text order: "item 9" before "item 10".
    expect(ids(sortRows(ROWS, COLS, { key: 'name', dir: 'asc' }))).toEqual(['b', 'e', 'd', 'c', 'a']);
    expect(ids(sortRows(ROWS, COLS, { key: 'due', dir: 'asc' }))).toEqual(['e', 'b', 'a', 'd', 'c']);
    expect(ids(sortRows(ROWS, COLS, null))).toEqual(ids(ROWS));
  });
});

describe('staged edits', () => {
  it('stages a cell, and unstages it when it is back to the value read', () => {
    let e = stageCell({}, 'a', 'name', 'Steel', 'Steel beams');
    e = stageCell(e, 'a', 'amount', 1300, 1200);
    e = stageCell(e, 'b', 'paid', true, false);
    expect(editCount(e)).toBe(3);
    e = stageCell(e, 'a', 'name', 'Steel beams', 'Steel beams');
    expect(e.a).toEqual({ amount: 1300 });
    e = stageCell(e, 'b', 'paid', false, false);
    expect(e.b).toBeUndefined();
    expect(editCount(dropRows(e, ['a']))).toBe(0);
  });

  it('treats empty, null and undefined as one value', () => {
    expect(sameValue('', null)).toBe(true);
    expect(sameValue(undefined, null)).toBe(true);
    expect(sameValue(0, null)).toBe(false);
    expect(sameValue({ a: 1 }, { a: 1 })).toBe(true);
    expect(sameValue(12, '12')).toBe(true);
  });
});

describe('parseCell', () => {
  it('parses each kind and refuses what cannot be stored, with one sentence', () => {
    expect(parseCell('1,200.5', 'number')).toEqual({ value: 1200.5 });
    expect(parseCell('abc', 'number').error).toBe('Enter a number.');
    expect(parseCell('', 'number')).toEqual({ value: null });
    expect(parseCell('Yes', 'boolean')).toEqual({ value: true });
    expect(parseCell('maybe', 'boolean').error).toBe('Enter yes or no.');
    expect(parseCell('{"a":1}', 'json')).toEqual({ value: { a: 1 } });
    expect(parseCell('{', 'json').error).toBe('Enter valid JSON.');
    expect(parseCell('2026-12-01', 'date')).toEqual({ value: '2026-12-01' });
    expect(parseCell('soon', 'date').error).toBe('Enter a date.');
    expect(parseCell('Closed', 'select', ['Open', 'Closed'])).toEqual({ value: 'Closed' });
    expect(parseCell('Gone', 'select', ['Open', 'Closed']).error).toMatch(/^Pick one of/);
    expect(parseCell('  keep spaces ', 'text')).toEqual({ value: '  keep spaces ' });
  });
});

describe('the clipboard', () => {
  it('reads a spreadsheet block: tabs, lines, quoted cells, no trailing row', () => {
    expect(parseClipboard('a\tb\nc\td\n')).toEqual([['a', 'b'], ['c', 'd']]);
    expect(parseClipboard('"x\ty"\t"say ""hi"""\r\n2\t')).toEqual([['x\ty', 'say "hi"'], ['2', '']]);
    expect(parseClipboard('one')).toEqual([['one']]);
  });

  it('writes what it reads', () => {
    const block = [['a\tb', 'c'], ['line\nbreak', 'q"uote']];
    expect(parseClipboard(toClipboard(block))).toEqual(block);
  });
});

describe('sameView', () => {
  it('compares filters in order, sort, and hidden columns as a set', () => {
    const a = { filters: [{ column: 'name', op: 'contains' as const, value: 'x' }], sort: { key: 'amount', dir: 'asc' as const }, hidden: ['paid', 'due'] };
    expect(sameView(a, { ...a, hidden: ['due', 'paid'] })).toBe(true);
    expect(sameView(a, { ...a, sort: { key: 'amount', dir: 'desc' } })).toBe(false);
    expect(sameView(a, { ...a, filters: [] })).toBe(false);
  });
});
