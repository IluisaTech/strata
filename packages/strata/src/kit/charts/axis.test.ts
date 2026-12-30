/**
 * The arithmetic behind `LineChart` — numeric and log ticks, the log map and its
 * inverse, which bucket a step holds, the step and band paths, and the label
 * layout for events and end labels.
 */
import { describe, expect, it } from 'vitest';
import {
  areaPath, invertScale, layoutMarkers, linearTicks, logScale, logTicks, nearestIndex, spreadLabels, stepIndex, stepPath, thinTicks,
} from './axis';
import { formatWithBand, markersIn, summarizeLine, describeLineBucket, toneVar } from './lineModel';

describe('numeric ticks', () => {
  it('sits 1/2/5 × 10ⁿ ticks inside the domain without widening it', () => {
    expect(linearTicks(0, 600, 10)).toEqual([0, 100, 200, 300, 400, 500, 600]);
    expect(linearTicks(0.2, 1.6, 8)).toEqual([0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4, 1.6]);
    expect(linearTicks(0.2, 1.6, 7)).toEqual([0.5, 1, 1.5]);
    expect(linearTicks(3, 97, 4)).toEqual([20, 40, 60, 80]);
    expect(linearTicks(5, 5, 4)).toEqual([5]);
    expect(linearTicks(10, 0, 3)).toEqual([0, 5, 10]);
    expect(linearTicks(10, 0, 2)).toEqual([0, 10]);
  });

  it('thins a caller\'s exact ticks to the room, keeping the first', () => {
    const hours = [0, 60, 120, 180, 240, 300, 360, 420, 480, 540, 600];
    expect(thinTicks(hours, 20)).toBe(hours);
    expect(thinTicks(hours, 4)).toEqual([0, 180, 360, 540]);
    expect(thinTicks(hours, 0)).toEqual([0]);
  });
});

describe('log axis', () => {
  it('ticks powers of ten, with 2× and 5× when there is room', () => {
    expect(logTicks(1, 1000, 4)).toEqual([1, 10, 100, 1000]);
    expect(logTicks(1, 1000, 12)).toEqual([1, 2, 5, 10, 20, 50, 100, 200, 500, 1000]);
    expect(logTicks(1, 1440, 4)).toEqual([1, 10, 100, 1000]);
    expect(logTicks(1, 1e8, 3)).toEqual([1, 1000, 1e6]);
  });

  it('falls back to linear ticks inside one decade, and draws nothing for a non-positive domain', () => {
    expect(logTicks(2, 8, 4)).toEqual([2, 4, 6, 8]);
    expect(logTicks(0, 10, 4)).toEqual([]);
  });

  it('maps equal ratios to equal distances, and inverts', () => {
    const s = logScale([1, 1000], [0, 300]);
    expect(s(1)).toBeCloseTo(0);
    expect(s(10)).toBeCloseTo(100);
    expect(s(100)).toBeCloseTo(200);
    expect(s(1000)).toBeCloseTo(300);
    expect(s(0)).toBeCloseTo(0);
    expect(invertScale('log', [1, 1000], [0, 300], 150)).toBeCloseTo(Math.sqrt(1000));
    expect(invertScale('linear', [0, 600], [40, 640], 340)).toBeCloseTo(300);
  });
});

describe('which bucket a pointer is on', () => {
  const xs = [0, 10, 20, 30];
  it('a line reads the nearest sample; a step reads the sample it holds', () => {
    expect(nearestIndex(xs, 16)).toBe(2);
    expect(stepIndex(xs, 16)).toBe(1);
    expect(stepIndex(xs, 30)).toBe(3);
    expect(stepIndex(xs, -5)).toBe(0);
    expect(nearestIndex([], 1)).toBe(-1);
    expect(stepIndex([], 1)).toBe(-1);
  });
});

describe('paths', () => {
  it('a step holds each value to the next sample, and the last to the end', () => {
    expect(stepPath([{ x: 0, y: 10 }, { x: 5, y: 20 }, { x: 10, y: 15 }], 15)).toBe('M0.0,10.0H5.0V20.0H10.0V15.0H15.0');
    expect(stepPath([{ x: 0, y: 10 }], undefined)).toBe('M0.0,10.0');
  });

  it('a stacked step area tiles: up along the top, back along the bottom', () => {
    expect(areaPath([0, 10], [0, 0], [5, 8], true, 20)).toBe('M0.0,5.0H10.0V8.0H20.0V0.0H10.0V0.0H0.0Z');
    expect(areaPath([0, 10], [1, 2], [5, 8])).toBe('M0.0,5.0L10.0,8.0L10.0,2.0L0.0,1.0Z');
    expect(areaPath([], [], [])).toBe('');
  });
});

describe('label layout', () => {
  it('centres an event label, pins it to an edge it would cross, and drops a neighbour to the second row', () => {
    const placed = layoutMarkers([{ x: 50, width: 90 }, { x: 300, width: 60 }, { x: 320, width: 60 }, { x: 590, width: 80 }], 40, 600);
    expect(placed[0]).toEqual({ row: 0, anchor: 'start', textX: 54 });
    expect(placed[1]).toEqual({ row: 0, anchor: 'middle', textX: 300 });
    expect(placed[2].row).toBe(1);
    expect(placed[3]).toEqual({ row: 0, anchor: 'end', textX: 586 });
  });

  it('pushes end labels apart without leaving the plot', () => {
    expect(spreadLabels([100, 104], 13, 0, 200)).toEqual([100, 113]);
    expect(spreadLabels([195, 198], 13, 0, 200)).toEqual([187, 200]);
    expect(spreadLabels([50], 13, 0, 200)).toEqual([50]);
  });
});

describe('the line model', () => {
  it('writes a symmetric band as ± and an asymmetric one as a range', () => {
    const f = (v: number) => v.toFixed(1);
    expect(formatWithBand(23.6, 14.8, 32.4, f)).toBe('23.6 ± 8.8');
    expect(formatWithBand(23.6, 20, 30, f)).toBe('23.6 (20.0–30.0)');
    expect(formatWithBand(null, 1, 2, f)).toBe('—');
    expect(formatWithBand(5, null, 2, f)).toBe('5.0');
  });

  it('puts an event in the bucket a step holds, or the nearest sample', () => {
    const m = [{ x: 15, label: 'node lost' }];
    expect(markersIn([0, 10, 20], 1, m, true)).toEqual(m);
    expect(markersIn([0, 10, 20], 2, m, false)).toEqual(m);
    expect(markersIn([0, 10, 20], 0, m, true)).toEqual([]);
  });

  it('describes from the data: span, peak with its spread, references and events', () => {
    const s = summarizeLine({
      title: 'Pass rate',
      x: { kind: 'linear', values: [0.4, 0.8, 1.2], format: (v) => `${v}T`, label: 'Training tokens' },
      series: [
        { id: 'r', label: 'run-15', values: [12.8, 19.6, 21.6], band: { lower: [4, 10.8, 12.8], upper: [21.6, 28.4, 30.4] } },
        { id: 't', label: 'Target', values: [20, 20, 20], reference: true, endLabel: 'target 20' },
      ],
      markers: [{ x: 1, label: 'running' }],
      formatValue: (v) => v.toFixed(1),
    });
    expect(s.sentence).toBe('Pass rate, across training tokens 0.4T–1.2T. Peak 21.6 ± 8.8 at 1.2T; target 20; Events: running at 1T.');
  });

  it('reads one bucket with its spread and the events in it', () => {
    const text = describeLineBucket(
      { kind: 'linear', values: [0, 10, 20], format: (v) => `${v} min` },
      1,
      [{ id: 'a', label: 'Training', values: [0, 17, 19] }],
      [{ x: 12, label: 'node lost' }],
      true,
    );
    expect(text).toBe('10 min: Training 17. Event: node lost.');
  });

  it('draws the in-transition tone as violet, falling back to info', () => {
    expect(toneVar('violet')).toBe('var(--tone-violet-fg, var(--tone-info-fg))');
    expect(toneVar('danger')).toBe('var(--tone-danger-fg)');
  });
});
