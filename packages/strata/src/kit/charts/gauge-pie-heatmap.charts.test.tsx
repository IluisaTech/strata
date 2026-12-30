// @vitest-environment jsdom
/**
 * The three dashboard forms the kit gained — a gauge, a donut of parts and a
 * heatmap — each a named figure with a generated sentence and a table, and the
 * unit formatter they share.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { GaugeChart, stepTone } from './GaugeChart';
import { PieChart, pieSlices } from './PieChart';
import { HeatmapChart } from './HeatmapChart';
import { formatUnit, unitTicks } from './format';

afterEach(cleanup);

describe('GaugeChart', () => {
  it('names its value and range, and picks the step it is in', () => {
    render(<GaugeChart title="CPU" value={72} steps={[{ value: null, tone: 'success' }, { value: 70, tone: 'warning' }, { value: 90, tone: 'danger' }]} formatValue={(n) => `${n}%`} />);
    expect(screen.getByRole('figure', { name: 'CPU' })).toBeTruthy();
    expect(screen.getByText('CPU: 72%, on a scale from 0% to 100%.')).toBeTruthy();
    expect(stepTone(72, [{ value: null, tone: 'success' }, { value: 70, tone: 'warning' }])).toBe('warning');
    expect(stepTone(10, [{ value: 70, tone: 'warning' }])).toBeNull();
  });

  it('is a table for screen readers, with nothing on screen to open one', () => {
    render(<GaugeChart title="CPU" value={10} />);
    expect(screen.queryByRole('button', { name: 'CPU: more' })).toBeNull();
    expect(screen.getByRole('table').closest('[data-chart-sr-table]')!.classList.contains('sr-only')).toBe(true);
  });
});

describe('PieChart', () => {
  it('folds past the palette into one Other slice, largest first', () => {
    const parts = pieSlices(Array.from({ length: 10 }, (_, i) => ({ label: `s${i}`, value: i + 1 })));
    expect(parts).toHaveLength(8);
    expect(parts[0].label).toBe('s9');
    expect(parts[7]).toEqual({ label: 'Other', value: 1 + 2 + 3 });
    expect(pieSlices([{ label: 'a', value: 0 }, { label: 'b', value: -1 }])).toEqual([]);
  });

  it('writes every value and share in its legend', () => {
    render(<PieChart title="Traffic" slices={[{ label: 'api', value: 3 }, { label: 'web', value: 1 }]} />);
    expect(screen.getByRole('button', { name: 'api, 3, 75%' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'web, 1, 25%' })).toBeTruthy();
  });
});

describe('HeatmapChart', () => {
  it('says when there is nothing to draw', () => {
    render(<HeatmapChart title="Latency" x={[]} rows={[]} />);
    expect(screen.getByText('No data in this range.')).toBeTruthy();
  });
});

describe('formatUnit', () => {
  it('writes Grafana’s units', () => {
    expect(formatUnit(1536, 'bytes')).toBe('1.5 KiB');
    expect(formatUnit(1500, 'decbytes')).toBe('1.5 kB');
    expect(formatUnit(2048, 'Bps')).toBe('2 KiB/s');
    expect(formatUnit(42, 'percent')).toBe('42%');
    expect(formatUnit(0.0005, 's')).toBe('500 µs');
    expect(formatUnit(90, 's')).toBe('1.5 min');
    expect(formatUnit(3.14159, 'none', 2)).toBe('3.14');
    expect(formatUnit(Number.NaN)).toBe('—');
    expect(unitTicks('bytes')).toBe('binary');
    expect(unitTicks('ms')).toBe('decimal');
  });
});
