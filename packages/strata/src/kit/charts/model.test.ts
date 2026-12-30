import { describe, expect, it } from 'vitest';
import {
  describeBucket, keyAction, markerPath, moveCursor, seriesStyles, summarize, totals,
  type ChartSeries, type ChartX,
} from './model';
import { formatCompact, formatNumber } from './format';

const days = (n: number) => Array.from({ length: n }, (_, i) => Date.parse('2026-09-01T00:00:00Z') + i * 86_400_000);
const x: ChartX = { kind: 'time', values: days(30), timeZone: 'UTC', granularity: 'day' };
const tokens = days(30).map((_, i) => (i === 27 ? 134_000 : i === 29 ? 12_000 : 1_000));

describe('the generated description', () => {
  it('says the span, the peak and the latest value, from the data', () => {
    const s = summarize({ title: 'AI tokens by day', x, series: [{ id: 't', label: 'Tokens', values: tokens }], formatValue: formatCompact });
    expect(s.sentence).toMatch(/^AI tokens by day, .*2026\. Peak 134K on .*; Latest 12K\.$/);
    expect(s.sentence).toContain('Sep');
    expect(s.facts).toHaveLength(3);
  });
  it('speaks of totals for a stack and names the largest part', () => {
    const series: ChartSeries[] = [
      { id: 'a', label: 'Input', values: [1, 5, 2] },
      { id: 'b', label: 'Output', values: [3, 1, 0] },
    ];
    const s = summarize({ title: 'Tokens', x: { ...x, values: days(3) }, series, stacked: true, formatValue: formatNumber });
    expect(s.sentence).toContain('Peak total 6');
    expect(s.sentence).toContain('Latest total 2');
    expect(s.sentence).toContain('Largest share Input');
  });
  it('describes each line of a multi-line chart and a reference by its latest value', () => {
    const series: ChartSeries[] = [
      { id: 'avg', label: 'Average', values: [1, 3, 2] },
      { id: 'max', label: 'Peak', values: [2, 4, 3] },
      { id: 'req', label: 'Request', values: [5, 5, 5], reference: true },
    ];
    const s = summarize({ title: 'CPU', x: { ...x, values: days(3) }, series });
    expect(s.sentence).toContain('Peak reached 4 on');
    expect(s.sentence).toContain('Average reached 3 on');
    expect(s.sentence).toContain('Request 5');
    // A reference is never the peak.
    expect(s.sentence).not.toContain('reached 5');
  });
  it('ranks categories', () => {
    const s = summarize({
      title: 'Leads by status', x: { kind: 'category', values: ['open', 'closed', 'triaged'] },
      series: [{ id: 'v', label: 'Count', values: [42, 9, 17] }],
    });
    expect(s.sentence).toBe('Leads by status, 3 categories. Largest open, 42; Smallest closed, 9.');
  });
  it('says there is nothing, rather than inventing a peak', () => {
    expect(summarize({ title: 'Memory', x, series: [{ id: 'm', label: 'Memory', values: x.values.map(() => null) }] }).sentence)
      .toBe('Memory: no data.');
  });
});

describe('one bucket, read out', () => {
  it('names the day and every series, with a total for a stack', () => {
    const series: ChartSeries[] = [
      { id: 'a', label: 'Input', values: [1_250, 5] },
      { id: 'b', label: 'Output', values: [null, 1] },
    ];
    const text = describeBucket({ ...x, values: days(2) }, 0, series, formatNumber, true);
    expect(text).toMatch(/2026: Input 1,250; Output no value; total 1,250\.$/);
  });
});

describe('the keyboard', () => {
  it('maps keys to cursor moves', () => {
    expect(['ArrowRight', 'ArrowLeft', 'Home', 'End', 'Escape', 'ArrowDown', 'a'].map((k) => keyAction(k))).toEqual(
      ['next', 'prev', 'first', 'last', 'clear', null, null],
    );
    expect(keyAction('ArrowDown', true)).toBe('next');
    expect(keyAction('ArrowUp', true)).toBe('prev');
  });
  it('starts at the latest going left, at the first going right, and does not wrap', () => {
    expect(moveCursor(null, 'prev', 30)).toBe(29);
    expect(moveCursor(null, 'next', 30)).toBe(0);
    expect(moveCursor(29, 'next', 30)).toBe(29);
    expect(moveCursor(0, 'prev', 30)).toBe(0);
    expect(moveCursor(12, 'first', 30)).toBe(0);
    expect(moveCursor(12, 'last', 30)).toBe(29);
    expect(moveCursor(12, 'clear', 30)).toBeNull();
    expect(moveCursor(null, 'next', 0)).toBeNull();
  });
});

describe('series styles', () => {
  it('gives a lone series the accent', () => {
    expect(seriesStyles([{}])[0].color).toBe('var(--accent)');
  });
  it('assigns palette slots in order, each with its own second channel', () => {
    const st = seriesStyles([{}, {}, {}, { reference: true }]);
    expect(st.map((s) => s.color)).toEqual(['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-reference)']);
    expect(new Set(st.slice(0, 3).map((s) => s.dash)).size).toBe(3);
    expect(new Set(st.slice(0, 3).map((s) => s.marker)).size).toBe(3);
    expect(new Set(st.slice(0, 3).map((s) => s.pattern)).size).toBe(3);
  });
  it('never invents a ninth hue', () => {
    const st = seriesStyles(Array.from({ length: 10 }, () => ({})));
    expect(st[8].color).toBe('var(--fg-faint)');
    expect(st[9].color).toBe('var(--fg-faint)');
  });
  it('draws every marker shape as a closed path', () => {
    for (const m of ['circle', 'square', 'triangle', 'diamond', 'triangle-down', 'plus', 'hexagon', 'cross'] as const) {
      expect(markerPath(m, 10, 10, 4)).toMatch(/Z$/);
    }
  });
  it('totals only data series', () => {
    expect(totals([{ id: 'a', label: 'a', values: [1, null] }, { id: 'r', label: 'r', values: [9, 9], reference: true }], 2)).toEqual([1, null]);
  });
});
