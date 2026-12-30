// @vitest-environment jsdom
/**
 * The one table look: `DataTable`'s `rules`, `striped`, `density` and
 * `header`, the same choices on `Markdown` (`tableStyle`), the deprecated
 * `dense`, and the sheet (`table.css`) that draws them: every option has its
 * rule, and the grid's column lines can be told from the surface in dark.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DataTable, type Column } from './DataTable';
import { Markdown } from './markdown';
import { tableStyleAttrs } from './tableStyle';

afterEach(cleanup);

type Row = { id: string; name: string; runs: number };
const ROWS: Row[] = [{ id: 'a', name: 'payments', runs: 3 }, { id: 'b', name: 'invoices', runs: 12 }, { id: 'c', name: 'notifier', runs: 1 }];
const COLS: Column<Row>[] = [
  { key: 'name', header: 'Name', flex: true, render: (r) => r.name },
  { key: 'runs', header: 'Runs', width: '6rem', render: (r) => r.runs },
];
const frame = (c: HTMLElement) => c.querySelector<HTMLElement>('[data-table-frame]')!;
const STYLE = ['data-table-rules', 'data-table-striped', 'data-table-density', 'data-table-header'];

describe('DataTable table style', () => {
  it('draws as before with no style: no style attribute, 36 px rows', () => {
    const { container } = render(<DataTable columns={COLS} rows={ROWS} rowKey={(r) => r.id} />);
    for (const a of STYLE) expect(frame(container).hasAttribute(a), a).toBe(false);
    expect(container.querySelector('tbody td')!.className).toContain('h-9');
  });

  it('each option sets its attribute on the frame', () => {
    const { container } = render(<DataTable columns={COLS} rows={ROWS} rowKey={(r) => r.id} rules="grid" striped density="comfortable" header="tinted" />);
    const f = frame(container);
    expect(f.getAttribute('data-table-rules')).toBe('grid');
    expect(f.hasAttribute('data-table-striped')).toBe(true);
    expect(f.getAttribute('data-table-density')).toBe('comfortable');
    expect(f.getAttribute('data-table-header')).toBe('tinted');
  });

  it('rules="none" and density="compact" (32 px rows)', () => {
    const { container } = render(<DataTable columns={COLS} rows={ROWS} rowKey={(r) => r.id} rules="none" density="compact" />);
    expect(frame(container).getAttribute('data-table-rules')).toBe('none');
    expect(frame(container).getAttribute('data-table-density')).toBe('compact');
    expect(container.querySelector('tbody td')!.className).toContain('h-8');
  });

  it('the deprecated dense still draws compact rows, and density wins over it', () => {
    const dense = render(<DataTable columns={COLS} rows={ROWS} rowKey={(r) => r.id} dense />);
    expect(frame(dense.container).getAttribute('data-table-density')).toBe('compact');
    expect(dense.container.querySelector('tbody td')!.className).toContain('h-8');
    dense.unmount();
    const both = render(<DataTable columns={COLS} rows={ROWS} rowKey={(r) => r.id} dense density="comfortable" />);
    expect(frame(both.container).getAttribute('data-table-density')).toBe('comfortable');
    expect(both.container.querySelector('tbody td')!.className).not.toContain('h-8');
  });

  it('the loading and empty frames carry the style too', () => {
    const empty = render(<DataTable columns={COLS} rows={[]} rowKey={(r) => r.id} rules="grid" empty="No runs" />);
    expect(frame(empty.container).getAttribute('data-table-rules')).toBe('grid');
    empty.unmount();
    const loading = render(<DataTable columns={COLS} rows={[]} rowKey={(r) => r.id} rules="grid" state="loading" />);
    const f = loading.container.querySelector<HTMLElement>('[data-table-frame]');
    if (f) expect(f.getAttribute('data-table-rules')).toBe('grid');
  });

  it('hover and selection are the sheet\'s washes, marked on the row, not a surface class', () => {
    const { container } = render(<DataTable columns={COLS} rows={ROWS} rowKey={(r) => r.id} onRowClick={() => {}} selectedKey="b" />);
    const rows = container.querySelectorAll<HTMLElement>('tbody > tr');
    expect(rows[0].hasAttribute('data-row-clickable')).toBe(true);
    expect(rows[1].hasAttribute('data-row-selected')).toBe(true);
    expect(rows[1].getAttribute('aria-current')).toBe('true');
    expect(rows[0].hasAttribute('data-row-selected')).toBe(false);
    for (const r of rows) expect(r.className).not.toMatch(/bg-sunken/);
  });

  it('a row that cannot be clicked is not marked clickable', () => {
    const { container } = render(<DataTable columns={COLS} rows={ROWS} rowKey={(r) => r.id} />);
    expect(container.querySelector('tbody > tr[data-row-clickable]')).toBeNull();
  });

  it('a row takes its line colour from the table sheet, not a colour utility that would outrank it', () => {
    const { container } = render(<DataTable columns={COLS} rows={ROWS} rowKey={(r) => r.id} footer={{ name: 'Total' }} />);
    const rows = [...container.querySelectorAll('thead > tr, tbody > tr, tfoot > tr')];
    expect(rows.length).toBeGreaterThan(3);
    for (const tr of rows) expect(tr.className).not.toMatch(/(^|\s)border-edge(\s|$)/);
  });
});

describe('Markdown tableStyle', () => {
  const DOC = '| Step | Accounts |\n| --- | ---: |\n| Canary | 10% |\n| Half | 50% |\n| Everyone | 100% |\n';
  it('puts the same attributes on the prose root, and draws as before without it', () => {
    const plain = render(<Markdown>{DOC}</Markdown>);
    const root = plain.container.querySelector<HTMLElement>('.strata-markdown')!;
    for (const a of STYLE) expect(root.hasAttribute(a), a).toBe(false);
    plain.unmount();
    const { container } = render(<Markdown tableStyle={{ rules: 'grid', striped: true, density: 'compact', header: 'tinted' }}>{DOC}</Markdown>);
    const styled = container.querySelector<HTMLElement>('.strata-markdown')!;
    expect(styled.getAttribute('data-table-rules')).toBe('grid');
    expect(styled.hasAttribute('data-table-striped')).toBe(true);
    expect(styled.getAttribute('data-table-density')).toBe('compact');
    expect(styled.getAttribute('data-table-header')).toBe('tinted');
    expect(styled.querySelector('.strata-markdown__table > table')).not.toBeNull();
    expect(screen.getByRole('table')).toBeTruthy();
  });
});

describe('tableStyleAttrs', () => {
  it('leaves every default off and maps each choice', () => {
    expect(tableStyleAttrs(undefined)).toEqual({});
    expect(tableStyleAttrs({ rules: 'rows', striped: false, density: 'default', header: 'plain' })).toEqual({});
    expect(tableStyleAttrs({ rules: 'none', density: 'compact' })).toEqual({ 'data-table-rules': 'none', 'data-table-density': 'compact' });
  });
});

describe('table.css', () => {
  const ROOT = join(__dirname, '..', '..');
  const css = readFileSync(join(__dirname, 'table.css'), 'utf8');
  const rule = (sel: RegExp) => {
    const blocks = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    return blocks.filter((b) => sel.test(b[1])).map((b) => b[2]).join(';');
  };

  it('has a rule for every option, for DataTable and for prose', () => {
    for (const [sel, decl] of [
      [/\.dt\[data-table-rules="grid"\]/, /border-right:\s*1px solid var\(--strata-table-rule\)/],
      [/\.strata-prose\[data-table-rules="grid"\]/, /border-right:\s*1px solid var\(--strata-table-rule\)/],
      [/\.dt\[data-table-rules="none"\]/, /border-bottom-color:\s*transparent/],
      [/\.strata-prose\[data-table-rules="none"\]/, /border-bottom-color:\s*transparent/],
      [/\.dt\[data-table-striped\]/, /var\(--strata-table-stripe\)/],
      [/\.strata-prose\[data-table-striped\]/, /var\(--strata-table-stripe\)/],
      [/\.dt\[data-table-header="tinted"\]/, /var\(--strata-table-head\)/],
      [/\.strata-prose\[data-table-header="tinted"\]/, /var\(--strata-table-head\)/],
      [/\.dt\[data-table-density="comfortable"\]/, /height:\s*2\.75rem/],
      [/\.strata-prose\[data-table-density="compact"\]/, /height:\s*2rem/],
      [/\.strata-prose\[data-table-density="comfortable"\]/, /height:\s*2\.75rem/],
      [/tr\[data-row-clickable\]:hover/, /var\(--strata-table-hover\)/],
      [/tr\[data-row-selected\]/, /var\(--strata-table-selected\)/],
    ] as [RegExp, RegExp][]) expect(rule(sel), String(sel)).toMatch(decl);
  });

  it('the lines are the one kit edge in both themes, and it reads on every table surface', () => {
    expect(rule(/^\s*\.dt, \.strata-prose\s*$/)).toMatch(/--strata-table-rule:\s*var\(--edge\)/);
    // Row lines and column lines both read the one variable.
    expect(rule(/> tr\s*$/)).toMatch(/border-color:\s*var\(--strata-table-rule\)/);
    const tokens = readFileSync(join(ROOT, 'css', 'strata.css'), 'utf8');
    const dark = tokens.slice(tokens.indexOf('.dark {'));
    const hex = (name: string) => dark.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i'))![1];
    const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const lum = (c: number[]) => c.map((v) => v / 255).reduce((s, v, i) => s + [0.2126, 0.7152, 0.0722][i] * (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), 0);
    const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    const edge = rgb(hex('border-subtle'));
    // Decorative lines need not reach 3:1; they must be told apart from the surface: 1.25:1 on each one a table sits on.
    for (const surface of ['bg-surface', 'bg-canvas', 'bg-raised']) {
      const bg = rgb(hex(surface));
      expect(ratio(edge, bg), surface).toBeGreaterThanOrEqual(1.25);
    }
  });

  it('planted: a fill on a surface step that vanishes in dark is caught', () => {
    const tokens = readFileSync(join(ROOT, 'css', 'strata.css'), 'utf8');
    const dark = tokens.slice(tokens.indexOf('.dark {'));
    const surface = dark.match(/--bg-surface:\s*(#[0-9a-f]{6})/i)![1];
    const sunken = dark.match(/--bg-sunken:\s*(#[0-9a-f]{6})/i)![1];
    const lum = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).reduce((s, c, i) => s + [0.2126, 0.7152, 0.0722][i] * (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), 0);
    const [x, y] = [lum(surface), lum(sunken)].sort((p, q) => q - p);
    // --bg-sunken on the dark panel is the reason the fills are washes: the same check fails on it.
    expect((x + 0.05) / (y + 0.05)).toBeLessThan(1.25);
  });
});

describe('DataTable: a button row\'s focus ring', () => {
  it('is drawn inside the row (inset by its width), never over the rows around it', () => {
    const css = readFileSync(join(__dirname, 'table.css'), 'utf8');
    expect(css).toMatch(/tr\[role="button"\]:focus-visible \{ outline: 2px solid var\(--accent\); outline-offset: -2px; \}/);
    render(<DataTable caption="Rows" columns={[{ key: 'a', header: 'A', render: (r: { a: string }) => r.a }]} rows={[{ a: 'x' }]} rowKey={(r) => r.a} onRowClick={() => {}} />);
    expect(screen.getByRole('button', { name: /x/ }).tagName).toBe('TR');
  });
});
