// @vitest-environment jsdom
/**
 * The frame stays put: once rows have laid the columns out, loading, empty
 * and error keep those widths (fixed layout, the same shares), so no header
 * moves when a filter empties the table or a refresh starts. Before the first
 * rows, the columns' own `width`s hold. jsdom has no layout, so the browser's
 * widths are stubbed per header.
 */
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DataTable, type Column } from './DataTable';

type Row = { name: string; state: string; replicas: number };
const columns: Column<Row>[] = [
  { key: 'name', header: 'Name', render: (r) => r.name },
  { key: 'state', header: 'State', render: (r) => r.state, width: '8rem' },
  { key: 'replicas', header: 'Replicas', render: (r) => r.replicas, align: 'right' },
];
const rows: Row[] = [{ name: 'api', state: 'ready', replicas: 3 }, { name: 'web', state: 'ready', replicas: 2 }];
/** The widths a browser gave the ready table: 1000 px, split 600 / 250 / 150. */
const WIDTHS: Record<string, number> = { Name: 600, State: 250, Replicas: 150 };

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function stubLayout() {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const width = this.tagName === 'TABLE' ? 1000 : this.tagName === 'TH' ? WIDTHS[this.textContent ?? ''] ?? 0 : 0;
    return { width, height: 36, x: 0, y: 0, top: 0, left: 0, right: width, bottom: 36, toJSON: () => ({}) } as DOMRect;
  });
}

const cols = (c: HTMLElement) => [...c.querySelectorAll('colgroup col')].map((col) => (col as HTMLElement).style.width);

describe('DataTable keeps its columns across states', () => {
  it.each(['empty', 'loading', 'error'] as const)('ready, then %s: the same column shares, fixed layout', (next) => {
    stubLayout();
    const { container, rerender } = render(<DataTable caption="Services" columns={columns} rows={rows} rowKey={(r) => r.name} state="ready" />);
    rerender(<DataTable caption="Services" columns={columns} rows={next === 'empty' ? [] : rows} rowKey={(r) => r.name} state={next} error={next === 'error' ? new Error('read failed') : undefined} />);
    expect(cols(container)).toEqual(['60%', '25%', '15%']);
    expect(container.querySelector('table')!.style.tableLayout).toBe('fixed');
    expect([...container.querySelectorAll('thead th')].map((th) => th.textContent)).toEqual(['Name', 'State', 'Replicas']);
  });

  it('back to ready: auto layout again, sized by the rows', () => {
    stubLayout();
    const { container, rerender } = render(<DataTable caption="Services" columns={columns} rows={rows} rowKey={(r) => r.name} state="ready" />);
    rerender(<DataTable caption="Services" columns={columns} rows={rows} rowKey={(r) => r.name} state="loading" />);
    rerender(<DataTable caption="Services" columns={columns} rows={rows} rowKey={(r) => r.name} state="ready" />);
    expect(container.querySelector('table')!.style.tableLayout).toBe('');
    expect(cols(container)).toEqual(['', '8rem', '']);
  });

  it('before any rows, loading and empty use the declared widths', () => {
    const { container, rerender } = render(<DataTable caption="Services" columns={columns} rows={[]} rowKey={(r) => r.name} state="loading" />);
    expect(cols(container)).toEqual(['', '8rem', '']);
    rerender(<DataTable caption="Services" columns={columns} rows={[]} rowKey={(r) => r.name} state="empty" />);
    expect(cols(container)).toEqual(['', '8rem', '']);
  });
});

describe('the loading placeholders in dark', () => {
  it('take a fill that shows on the dark canvas, not the ~1.1:1 neutral chip', async () => {
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const css = readFileSync(join(__dirname, '../../css/strata.css'), 'utf8');
    expect(css).toMatch(/\.dark \[data-skeleton-bar\] \{ background-color: var\(--fill-open\); \}/);
    const { container } = render(<DataTable caption="Services" columns={columns} rows={[]} rowKey={(r) => r.name} state="loading" placeholderRows={2} />);
    expect(container.querySelectorAll('[data-skeleton-bar]').length).toBeGreaterThan(0);
  });
});

describe('nothing in the table positions against the page', () => {
  it.each(['ready', 'loading', 'empty', 'error', 'denied'] as const)('%s: the caption and the hidden head sit in a relative frame; the status is fixed', (state) => {
    const { container } = render(
      <DataTable caption="Services" columns={columns} rows={state === 'ready' ? rows : []} rowKey={(r) => r.name} state={state} headless error={state === 'error' ? new Error('read failed') : undefined} />,
    );
    const frame = container.querySelector('[data-table-frame]')!;
    expect(frame.classList.contains('relative')).toBe(true);
    for (const el of container.querySelectorAll('.sr-only')) {
      const fixed = (el as HTMLElement).style.position === 'fixed';
      expect(fixed || frame.contains(el), el.outerHTML.slice(0, 80)).toBe(true);
    }
    expect(container.querySelector('caption.sr-only')).not.toBeNull();
  });
});
