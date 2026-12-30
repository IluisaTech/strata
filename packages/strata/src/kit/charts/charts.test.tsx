// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BarChart, Sparkline, TimeSeriesChart } from '../index';
import type { ChartSeries } from './model';

afterEach(cleanup);

const days = [1, 2, 3].map((d) => Date.parse(`2026-09-0${d}T00:00:00Z`));
const lines: ChartSeries[] = [
  { id: 'in', label: 'Input', values: [10, 40, 25] },
  { id: 'out', label: 'Output', values: [4, 8, 6] },
];

function live(fig: HTMLElement) {
  return fig.querySelector('[aria-live="polite"]')!.textContent;
}

describe('every chart is a figure with a generated description', () => {
  it('is named by its title and described from its data', () => {
    render(<TimeSeriesChart title="AI tokens" x={days} series={lines} timeZone="UTC" granularity="day" />);
    const fig = screen.getByRole('figure', { name: 'AI tokens' });
    const described = document.getElementById(fig.getAttribute('aria-describedby')!)!;
    expect(described.textContent).toMatch(/^AI tokens, .*2026\. Input reached 40 on .*, latest 25; Output reached 8 on .*, latest 6\.$/);
  });

  it('keeps its drawing out of the accessibility tree', () => {
    const { container } = render(<TimeSeriesChart title="AI tokens" x={days} series={lines} />);
    expect(container.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('[title]')).toBeNull();
  });
});

describe('the table, for screen readers only', () => {
  it('is a real table in the figure, visually hidden, with no focus stop and nothing on screen to open it', () => {
    render(<TimeSeriesChart title="First" x={days} series={lines} timeZone="UTC" granularity="day" />);
    const first = screen.getByRole('figure', { name: 'First' });
    // No visible toggle and no menu of the kit's own.
    expect(within(first).queryByRole('button', { name: /table|more/i })).toBeNull();
    const table = within(first).getByRole('table', { name: 'First' });
    const box = table.closest('[data-chart-sr-table]')!;
    expect(box.classList.contains('sr-only')).toBe(true);
    expect(box.querySelector('[tabindex]')).toBeNull();
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Date', 'Input', 'Output']);
    expect(within(table).getAllByRole('rowheader')).toHaveLength(3);
    expect(within(table).getAllByRole('row')[2].textContent).toContain('40');
    expect(within(first).getByRole('img', { name: 'First, chart' })).toBeTruthy();
  });

  it('has none while loading, failed or empty', () => {
    render(<TimeSeriesChart title="CPU" x={[]} series={[]} loading />);
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('shows a ⋯ menu only for the app\'s own actions', () => {
    let downloaded = 0;
    render(<TimeSeriesChart title="First" x={days} series={lines} actions={[{ label: 'Download CSV', onSelect: () => { downloaded += 1; } }]} />);
    const more = within(screen.getByRole('figure', { name: 'First' })).getByRole('button', { name: 'First: more' });
    expect(more.getAttribute('aria-haspopup')).toBe('menu');
    fireEvent.click(more);
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Download CSV']);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Download CSV' }));
    expect(downloaded).toBe(1);
  });

  it('adds a total column for a stack', () => {
    render(<BarChart title="Tokens" x={{ kind: 'time', values: days, timeZone: 'UTC', granularity: 'day' }} series={lines} layout="stacked" />);
    const table = screen.getByRole('table', { name: 'Tokens' });
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Date', 'Input', 'Output', 'Total']);
    expect(within(table).getAllByRole('row')[2].textContent).toContain('48');
  });
});

describe('the keyboard', () => {
  it('is one tab stop; arrows walk the buckets, Home/End jump, Escape hides, and one polite region speaks', () => {
    vi.useFakeTimers();
    try {
      render(<TimeSeriesChart title="AI tokens" x={days} series={lines} timeZone="UTC" granularity="day" />);
      const fig = screen.getByRole('figure', { name: 'AI tokens' });
      const plot = within(fig).getByRole('img', { name: 'AI tokens, chart' });
      expect(plot.tabIndex).toBe(0);
      expect(fig.querySelectorAll('[aria-live]')).toHaveLength(1);

      fireEvent.keyDown(plot, { key: 'ArrowLeft' });
      act(() => { vi.advanceTimersByTime(300); });
      expect(live(fig)).toMatch(/2026: Input 25; Output 6\.$/);

      fireEvent.keyDown(plot, { key: 'Home' });
      fireEvent.keyDown(plot, { key: 'ArrowRight' });
      act(() => { vi.advanceTimersByTime(300); });
      expect(live(fig)).toMatch(/2026: Input 40; Output 8\.$/);

      // Throttled: a burst announces only where it stopped.
      fireEvent.keyDown(plot, { key: 'End' });
      fireEvent.keyDown(plot, { key: 'ArrowLeft' });
      fireEvent.keyDown(plot, { key: 'ArrowLeft' });
      act(() => { vi.advanceTimersByTime(300); });
      expect(live(fig)).toMatch(/Input 10; Output 4\.$/);

      // The markers for the focused bucket are drawn; Escape takes them away.
      expect(fig.querySelectorAll('svg path[stroke-width="2"][paint-order="stroke"]').length).toBeGreaterThan(0);
      fireEvent.keyDown(plot, { key: 'Escape' });
      expect(fig.querySelectorAll('svg path[paint-order="stroke"]')).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('activates a ranked bar with Enter, and says so in its hint', () => {
    const onActivate = vi.fn();
    render(
      <BarChart
        title="Top values"
        orientation="horizontal"
        x={{ kind: 'category', values: ['EU', 'US', 'APAC'] }}
        series={[{ id: 'rows', label: 'Rows', values: [19, 12, 7] }]}
        onActivate={onActivate}
        activateHint="Enter filters the table to the focused value."
      />,
    );
    const plot = screen.getByRole('img', { name: 'Top values, chart' });
    expect(document.getElementById(plot.getAttribute('aria-describedby')!)!.textContent).toContain('Enter filters the table');
    fireEvent.keyDown(plot, { key: 'ArrowDown' });
    fireEvent.keyDown(plot, { key: 'ArrowDown' });
    fireEvent.keyDown(plot, { key: 'Enter' });
    expect(onActivate).toHaveBeenCalledWith(1);
  });
});

describe('the legend', () => {
  it('names each series with its key, and toggles are real buttons that refuse to hide the last one', () => {
    vi.useFakeTimers();
    try {
      render(<BarChart title="Tokens" x={{ kind: 'time', values: days }} series={lines} layout="stacked" />);
      const fig = screen.getByRole('figure', { name: 'Tokens' });
      const input = within(fig).getByRole('button', { name: 'Input' });
      const output = within(fig).getByRole('button', { name: 'Output' });
      expect(input.getAttribute('aria-pressed')).toBe('true');
      fireEvent.click(input);
      expect(input.getAttribute('aria-pressed')).toBe('false');
      fireEvent.click(output);
      expect(output.getAttribute('aria-pressed')).toBe('true');
      expect(live(fig)).toBe('At least one series stays visible.');
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows a reference series as a plain entry, not a toggle', () => {
    render(
      <TimeSeriesChart
        title="CPU"
        x={days}
        series={[{ id: 'avg', label: 'Average', values: [1, 2, 3] }, { id: 'req', label: 'Request', values: [5, 5, 5], reference: true }]}
      />,
    );
    const fig = screen.getByRole('figure', { name: 'CPU' });
    expect(within(fig).queryByRole('button', { name: 'Request' })).toBeNull();
    expect(within(fig).getAllByText('Request').length).toBeGreaterThan(0);
  });
});

describe('states', () => {
  it('loads, fails and is empty the way the kit does', () => {
    const { rerender } = render(<TimeSeriesChart title="CPU" x={[]} series={[]} loading />);
    expect(screen.getByText('Loading…')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'CPU: more' })).toBeNull();
    rerender(<TimeSeriesChart title="CPU" x={[]} series={[]} emptyMessage="No samples yet." />);
    expect(screen.getByText('No samples yet.')).toBeTruthy();
    rerender(<TimeSeriesChart title="CPU" x={days} series={lines} error={new Error('metrics store unavailable')} onRetry={() => {}} />);
    expect(screen.getByRole('alert').textContent).toContain('metrics store unavailable');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
  });
});

describe('the sparkline', () => {
  it('is still a chart: named, described, and a table for screen readers', () => {
    render(<Sparkline title="Error rate, trend" x={days} values={[0.1, 0.3, 0.2]} />);
    const fig = screen.getByRole('figure', { name: 'Error rate, trend' });
    expect(within(fig).queryByRole('button')).toBeNull();
    expect(within(fig).getByRole('table', { name: 'Error rate, trend' })).toBeTruthy();
    expect(document.getElementById(fig.getAttribute('aria-describedby')!)!.textContent).toContain('Peak 0.3');
  });
});

describe('stacked bars', () => {
  const x = { kind: 'time' as const, values: days, timeZone: 'UTC', granularity: 'day' as const };
  it('are solid by default, with the texture held back for high contrast and forced colours', () => {
    const { container } = render(<BarChart title="Tokens" x={x} series={lines} layout="stacked" />);
    const marks = [...container.querySelectorAll('svg path.chart-mark')];
    expect(marks.length).toBeGreaterThan(0);
    expect(marks.every((m) => !m.classList.contains('chart-mark-patterned'))).toBe(true);
    // The texture is wired, for the media queries to use.
    expect((marks[0] as SVGElement).style.getPropertyValue('--chart-pattern')).toMatch(/^url\(#/);
  });
  it('wear the texture always when the caller asks', () => {
    const { container } = render(<BarChart title="Tokens" x={x} series={lines} layout="stacked" patterns />);
    expect(container.querySelectorAll('svg path.chart-mark-patterned').length).toBeGreaterThan(0);
  });
  it('never texture a single series', () => {
    const { container } = render(<BarChart title="Rows" x={x} series={[lines[0]]} />);
    const m = container.querySelector('svg path.chart-mark') as SVGElement;
    expect(m.style.getPropertyValue('--chart-pattern')).toBe('');
    expect(m.style.getPropertyValue('--chart-mark')).toBe('var(--accent)');
  });
  it('list the legend top segment first, the order the bar is drawn in', () => {
    render(<BarChart title="Tokens" x={x} series={lines} layout="stacked" />);
    const legend = screen.getByRole('list', { name: 'Series' });
    expect(within(legend).getAllByRole('button').map((b) => b.textContent)).toEqual(['Output', 'Input']);
  });
  it('keep series order in the legend when grouped', () => {
    render(<BarChart title="Compute" x={x} series={lines} layout="grouped" />);
    const legend = screen.getByRole('list', { name: 'Series' });
    expect(within(legend).getAllByRole('button').map((b) => b.textContent)).toEqual(['Input', 'Output']);
  });
});

describe('a sparkline with a lead', () => {
  it('puts its number first and the actions menu beside it', () => {
    render(<Sparkline title="Error rate, trend" x={days} values={[0.1, 0.3, 0.2]} lead={<span>0.0163</span>} actions={[{ label: 'Open', onSelect: () => {} }]} />);
    const fig = screen.getByRole('figure', { name: 'Error rate, trend' });
    const lead = within(fig).getByText('0.0163');
    const toggle = within(fig).getByRole('button', { name: 'Error rate, trend: more' });
    // Same row: the toggle follows the lead, and both precede the drawing.
    expect(lead.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const plot = within(fig).getByRole('img', { name: 'Error rate, trend, chart' });
    expect(toggle.compareDocumentPosition(plot) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe('a hosted actions menu', () => {
  it('is drawn in the host and names its chart; without actions the host stays empty', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    try {
      const { rerender } = render(<TimeSeriesChart title="Request rate" hideTitle x={days} series={lines} toggleHost={host} />);
      expect(host.childNodes).toHaveLength(0);
      rerender(<TimeSeriesChart title="Request rate" hideTitle x={days} series={lines} toggleHost={host} actions={[{ label: 'Open', onSelect: () => {} }]} />);
      const fig = screen.getByRole('figure', { name: 'Request rate' });
      expect(within(fig).queryByRole('button', { name: /more/ })).toBeNull();
      expect(within(host).getByRole('button', { name: 'Request rate: more' })).toBeTruthy();
      expect(within(fig).getByRole('table', { name: 'Request rate' })).toBeTruthy();
    } finally {
      host.remove();
    }
  });
});
