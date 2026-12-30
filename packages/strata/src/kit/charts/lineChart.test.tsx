// @vitest-environment jsdom
/**
 * `LineChart`, `Scrubber` and the extended `Sparkline` — the figure and its
 * table, the keyboard on the plot and on the scrubber, Play under reduced
 * motion, and the plain `Sparkline` left as it was.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { LineChart } from './LineChart';
import { Scrubber, playbackValue, playStart } from './Scrubber';
import { Sparkline } from './TimeSeriesChart';
import type { LineSeries } from './lineModel';

/** The table is in the figure for screen readers only: in a visually hidden box, with nothing on screen to open it. */
function viewAsTable(scope: HTMLElement, title: string) {
  expect(within(scope).queryByRole('button', { name: new RegExp(`table|${title}: more`, 'i') })).toBeNull();
  expect(scope.querySelector('[data-chart-sr-table].sr-only table')).not.toBeNull();
}


afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const X = [0, 10, 20, 30];
const minutes = (v: number) => `${v} min`;
const stack: LineSeries[] = [
  { id: 'training', label: 'Training', values: [0, 17, 19, 0], tone: 'info' },
  { id: 'joining', label: 'Joining', values: [17, 2, 0, 0], tone: 'violet' },
  { id: 'target', label: 'Target', values: [20, 20, 20, 20], reference: true, endLabel: 'target 20' },
];
const markers = [{ x: 12, label: 'node lost', tone: 'danger' as const }];

function live(fig: HTMLElement) {
  return fig.querySelector('[aria-live="polite"]')!.textContent;
}

describe('LineChart', () => {
  it('is a figure described from its data, with a table that lists the spread and the events', () => {
    render(
      <LineChart
        title="Pass rate"
        x={{ kind: 'linear', values: [0.4, 0.8], format: (v) => `${v}T`, label: 'Training tokens' }}
        series={[{ id: 'r', label: 'run-15', values: [12.8, 19.6], band: { lower: [4, 10.8], upper: [21.6, 28.4] }, marked: [1] }]}
        markers={[{ x: 0.8, label: 'running' }]}
        formatValue={(v) => v.toFixed(1)}
      />,
    );
    const fig = screen.getByRole('figure', { name: 'Pass rate' });
    const described = document.getElementById(fig.getAttribute('aria-describedby')!)!;
    expect(described.textContent).toBe('Pass rate, across training tokens 0.4T–0.8T. Peak 19.6 ± 8.8 at 0.8T; Events: running at 0.8T.');
    expect(fig.querySelector('[data-band="r"]')).not.toBeNull();
    expect(fig.querySelector('[data-ring="r:1"]')).not.toBeNull();
    expect(fig.querySelector('[data-marker="running"]')).not.toBeNull();
    viewAsTable(fig, 'Pass rate');
    const table = within(fig).getByRole('table', { name: 'Pass rate' });
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Training tokens', 'run-15', 'Events']);
    expect(within(table).getAllByRole('row')[2].textContent).toBe('0.8T19.6 ± 8.8running');
  });

  it('draws a still-running stretch dashed and fainter, and says "(pending)" in the summary and the table', () => {
    const { container } = render(
      <LineChart
        title="Pass rate"
        x={{ kind: 'linear', values: [0.4, 0.8, 1.2], format: (v) => `${v}T` }}
        series={[{ id: 'r', label: 'run-16', values: [12.9, 21.3, 22.4], band: { lower: [4, 12.3, 8.9], upper: [21.8, 30.3, 35.9] }, marked: [0, 1, 2], pendingFrom: 2 }]}
        formatValue={(v) => v.toFixed(1)}
      />,
    );
    const fig = screen.getByRole('figure', { name: 'Pass rate' });
    const solid = container.querySelector('path.chart-line:not([data-pending])')!;
    const pending = container.querySelector('[data-pending="r"]')!;
    expect(pending.getAttribute('stroke-dasharray')).toBe('3 3');
    expect(Number(pending.getAttribute('stroke-opacity'))).toBeLessThan(1);
    // the dashed stretch starts at the last finished point, so the two join
    expect(pending.getAttribute('d')!.startsWith('M')).toBe(true);
    expect(solid.getAttribute('d')!.split('L').pop()).toBe(pending.getAttribute('d')!.slice(1).split('L')[0]);
    expect(container.querySelector('[data-band-pending="r"]')).not.toBeNull();
    // a pending value is never a chosen checkpoint
    expect(container.querySelector('[data-ring="r:2"]')).toBeNull();
    expect(container.querySelector('[data-pending-point="r:2"]')).not.toBeNull();
    const described = document.getElementById(fig.getAttribute('aria-describedby')!)!;
    expect(described.textContent).toContain('Peak 22.4 ± 13.5 (pending) at 1.2T');
    viewAsTable(fig, 'Pass rate');
    const rows = within(within(fig).getByRole('table', { name: 'Pass rate' })).getAllByRole('row');
    expect(rows[2].textContent).toBe('0.8T21.3 ± 9.0');
    expect(rows[3].textContent).toBe('1.2T22.4 ± 13.5 (pending)');
  });

  it('without pendingFrom, draws no pending stretch', () => {
    const { container } = render(<LineChart title="N" x={{ kind: 'linear', values: [1, 2, 3] }} series={[{ id: 'a', label: 'a', values: [1, 2, 3] }]} />);
    expect(container.querySelector('[data-pending]')).toBeNull();
    expect(container.querySelector('[data-band-pending]')).toBeNull();
  });

  it('stacks step areas per state and draws the playhead where it is told', () => {
    render(<LineChart title="Nodes held" x={{ kind: 'linear', values: X, format: minutes }} series={stack} curve="step" stacked markers={markers} playhead={20} onPlayhead={() => {}} />);
    const fig = screen.getByRole('figure', { name: 'Nodes held' });
    expect(fig.querySelector('[data-stack="training"]')).not.toBeNull();
    expect(fig.querySelector('[data-stack="joining"]')).not.toBeNull();
    expect(fig.querySelector('[data-stack="target"]')).toBeNull();
    expect(fig.querySelector('[data-playhead]')).not.toBeNull();
    expect(within(fig).getByRole('img', { name: 'Nodes held, chart. Playhead at 20 min' })).toBeTruthy();
  });

  it('draws no playhead outside the domain or without one', () => {
    const { container, rerender } = render(<LineChart title="N" x={{ kind: 'linear', values: X }} series={stack} />);
    expect(container.querySelector('[data-playhead]')).toBeNull();
    rerender(<LineChart title="N" x={{ kind: 'linear', values: X }} series={stack} playhead={99} />);
    expect(container.querySelector('[data-playhead]')).toBeNull();
  });

  it('reads a step bucket with its events from the keyboard, and Enter moves the playhead there', () => {
    vi.useFakeTimers();
    try {
      const onPlayhead = vi.fn();
      render(<LineChart title="Nodes held" x={{ kind: 'linear', values: X, format: minutes }} series={stack} curve="step" stacked markers={markers} playhead={0} onPlayhead={onPlayhead} />);
      const fig = screen.getByRole('figure', { name: 'Nodes held' });
      const plot = within(fig).getByRole('img', { name: /^Nodes held, chart/ });
      fireEvent.keyDown(plot, { key: 'Home' });
      fireEvent.keyDown(plot, { key: 'ArrowRight' });
      act(() => { vi.advanceTimersByTime(300); });
      expect(live(fig)).toBe('10 min: Training 17; Joining 2; Target 20. Event: node lost.');
      fireEvent.keyDown(plot, { key: 'Enter' });
      expect(onPlayhead).toHaveBeenCalledWith(10);
    } finally {
      vi.useRealTimers();
    }
  });

  it('takes a log x axis and keeps the caller\'s ticks', () => {
    const xs = [1, 10, 100, 1000];
    const { container } = render(
      <LineChart title="Lost" x={{ kind: 'log', values: xs, ticks: [1, 10, 100, 1000], format: (v) => `${v}m` }} series={[{ id: 'l', label: 'Lost', values: [3, 1, 0.5, 2] }]} />,
    );
    const labels = [...container.querySelectorAll('svg text')].map((t) => t.textContent);
    for (const t of ['1m', '10m', '100m', '1000m']) expect(labels).toContain(t);
  });
});

describe('Scrubber', () => {
  function Bound({ onChange = () => {}, play }: { onChange?: (v: number) => void; play?: { durationMs: number } }) {
    const [v, setV] = useState(30);
    return <Scrubber label="Time in the run" value={v} onChange={(n) => { setV(n); onChange(n); }} min={0} max={90} step={10} format={minutes} play={play} />;
  }

  it('is a named slider whose keys move one step of the value, and Home/End the ends', () => {
    const onChange = vi.fn();
    render(<Bound onChange={onChange} />);
    const slider = screen.getByRole('slider', { name: 'Time in the run' });
    expect(slider.getAttribute('aria-valuetext')).toBe('30 min');
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith(40);
    fireEvent.keyDown(slider, { key: 'ArrowLeft' });
    fireEvent.keyDown(slider, { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenLastCalledWith(20);
    fireEvent.keyDown(slider, { key: 'End' });
    expect(onChange).toHaveBeenLastCalledWith(90);
    expect(slider.getAttribute('aria-valuetext')).toBe('90 min');
    fireEvent.keyDown(slider, { key: 'Home' });
    expect(onChange).toHaveBeenLastCalledWith(0);
  });

  it('has no Play without `play`', () => {
    render(<Bound />);
    expect(screen.queryByRole('button', { name: 'Play' })).toBeNull();
  });

  it('jumps to the end under reduced motion, and says so', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }));
    const onChange = vi.fn();
    const { container } = render(<Bound onChange={onChange} play={{ durationMs: 1000 }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(onChange).toHaveBeenLastCalledWith(90);
    expect(container.querySelector('[aria-live="polite"]')!.textContent).toBe('Ended at 90 min');
    expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
  });

  it('plays frame by frame, and Pause stops it where it is', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { frames.push(cb); return frames.length; });
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const onChange = vi.fn();
    const { container } = render(<Bound onChange={onChange} play={{ durationMs: 900 }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    act(() => { frames.shift()!(0); });
    act(() => { frames.shift()!(200); });
    expect(onChange).toHaveBeenLastCalledWith(50);
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(container.querySelector('[aria-live="polite"]')!.textContent).toBe('Paused at 50 min');
  });

  it('works out where playback is, and where it starts', () => {
    expect(playbackValue(0, 0, 0, 600, 10, 12000)).toBe(0);
    expect(playbackValue(0, 6000, 0, 600, 10, 12000)).toBe(300);
    expect(playbackValue(0, 6100, 0, 600, 10, 12000)).toBe(300);
    expect(playbackValue(300, 99999, 0, 600, 10, 12000)).toBe(600);
    expect(playbackValue(5, 0, 5, 5, 1, 100)).toBe(5);
    expect(playStart(600, 0, 600)).toBe(0);
    expect(playStart(120, 0, 600)).toBe(120);
  });
});

describe('Sparkline', () => {
  it('draws a spread, a whisker at the last value and the last value with ± beside it', () => {
    const { container } = render(
      <Sparkline title="MMLU-Pro" x={[1, 2, 3]} xKind="linear" values={[14.2, 18.5, 21]} band={{ lower: [13.4, 17.7, 20.2], upper: [15, 19.3, 21.8] }} last points layout="row" formatValue={(v) => v.toFixed(1)} />,
    );
    expect(container.querySelector('[data-band]')).not.toBeNull();
    expect(container.querySelector('[data-whisker]')).not.toBeNull();
    expect(container.textContent).toContain('21.0 ± 0.8');
  });

  it('in a row, the number never yields to the drawing (a narrow card wraps the drawing instead)', () => {
    const { container } = render(
      <div style={{ width: 160 }}>
        <Sparkline title="Error rate" x={[1, 2, 3]} xKind="linear" values={[0.4, 0.8, 0.69]} layout="row" lead={<span>0.69%</span>} />
      </div>,
    );
    const lead = container.querySelector('[data-chart-lead]')!;
    expect(lead.textContent).toBe('0.69%');
    expect(lead.className.split(' ')).toContain('shrink-0');
    expect(lead.className).not.toMatch(/\bmin-w-0\b/);
    expect(container.querySelector('[data-chart-inline-row]')!.className.split(' ')).toContain('flex-wrap');
  });

  it('in a row, the number sits beside its line: the lead does not grow, only the actions menu goes to the end', () => {
    const { container } = render(<Sparkline title="Error rate" x={[1, 2, 3]} xKind="linear" values={[0.4, 0.8, 0.69]} layout="row" lead={<span>0.69%</span>} actions={[{ label: 'Open', onSelect: () => {} }]} />);
    expect(container.querySelector('[data-chart-lead]')!.className.split(' ')).not.toContain('flex-1');
    expect(container.querySelector('[data-chart-toggle]')!.className.split(' ')).toContain('ml-auto');
  });

  it('without the new props, stays the plain sparkline', () => {
    const days = [1, 2, 3].map((d) => Date.parse(`2026-09-0${d}T00:00:00Z`));
    const { container } = render(<Sparkline title="Requests" x={days} values={[1, 3, 2]} />);
    expect(container.querySelector('[data-line-chart]')).toBeNull();
    expect(container.querySelector('[data-whisker]')).toBeNull();
    expect(screen.getByRole('figure', { name: 'Requests' })).toBeTruthy();
  });
});
