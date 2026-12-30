/**
 * The data a kit chart draws, and the three things every chart derives from
 * it the same way: which colour and second channel a series wears, which
 * bucket the keyboard is on, and the sentence that describes it.
 */
import {
  formatAlike, formatNumber, formatInstant, formatShort, formatSpan, granularityOf, whenWords,
  type TimeGranularity, type ValueFormat,
} from './format';

/** One series. `values[i]` belongs to `x.values[i]`; `null` is a gap, not a zero. */
export interface ChartSeries {
  id: string;
  label: string;
  values: (number | null)[];
  /**
   * A limit, a request, a threshold: a line to compare against, not data.
   * Drawn neutral and dashed, never takes a palette slot, never a peak.
   */
  reference?: boolean;
}

/** The x axis: instants (ms since the epoch) or categories. */
export type ChartX =
  | { kind: 'time'; values: number[]; timeZone?: string; granularity?: TimeGranularity }
  | { kind: 'category'; values: string[]; label?: string };

export function granularityFor(x: ChartX): TimeGranularity {
  if (x.kind !== 'time') return 'day';
  if (x.granularity) return x.granularity;
  const v = x.values;
  if (v.length < 2) return 'day';
  const steps = v.slice(1).map((t, i) => t - v[i]).filter((d) => d > 0).sort((a, b) => a - b);
  return granularityOf(steps[Math.floor(steps.length / 2)] ?? 86_400_000);
}

/**
 * A bucket's full name (tooltip heading, table row header). The table names
 * the zone once, in its column header, so its rows leave it out.
 */
export function xLabel(x: ChartX, i: number, withZone = true): string {
  if (x.kind === 'category') return x.values[i] ?? '';
  return formatInstant(x.values[i], granularityFor(x), x.timeZone, withZone);
}

/** A bucket's short name (summary sentence). */
export function xShort(x: ChartX, i: number): string {
  if (x.kind === 'category') return x.values[i] ?? '';
  return formatShort(x.values[i], granularityFor(x), x.timeZone);
}

/**
 * A bucket as the sentence says it after a value —
 * "today at 09:00", "on 19 Oct" — never a bare date for today.
 */
export function xWhen(x: ChartX, i: number, now: number = Date.now()): string {
  if (x.kind === 'category') return `on ${x.values[i] ?? ''}`;
  return whenWords(x.values[i], granularityFor(x), x.timeZone, now);
}

/**
 * The values a summary may read. Buckets from
 * `partialFrom` on are still filling (the current hour, today), so they never
 * set the peak or "Latest"; they read as gaps here and stay drawn.
 */
export function completeOnly(values: (number | null)[], partialFrom?: number): (number | null)[] {
  if (partialFrom == null || partialFrom < 0 || partialFrom >= values.length) return values;
  return values.map((v, i) => (i >= partialFrom ? null : v));
}

// ---------------------------------------------------------------------------
// Series style: a colour and a second channel.
// ---------------------------------------------------------------------------

export type MarkerShape = 'circle' | 'square' | 'triangle' | 'diamond' | 'triangle-down' | 'plus' | 'hexagon' | 'cross';
export type BarPattern = 'solid' | 'diagonal' | 'dots' | 'diagonal-reverse' | 'crosshatch' | 'dense-diagonal' | 'rings' | 'dense-reverse';

export interface SeriesStyle {
  color: string;
  /** SVG `stroke-dasharray`; empty is solid. */
  dash: string;
  marker: MarkerShape;
  pattern: BarPattern;
  width: number;
}

/** How many series get a palette slot. The ninth is never a new hue. */
export const PALETTE_SLOTS = 8;

const DASHES = ['', '7 3', '2 2', '9 2 2 2', '14 3', '3 2 1 2', '1 2', '9 2 2 2 2 2'];
const MARKERS: MarkerShape[] = ['circle', 'square', 'triangle', 'diamond', 'triangle-down', 'plus', 'hexagon', 'cross'];
const PATTERNS: BarPattern[] = ['solid', 'dots', 'diagonal', 'rings', 'diagonal-reverse', 'crosshatch', 'dense-diagonal', 'dense-reverse'];

export const REFERENCE_STYLE: SeriesStyle = {
  color: 'var(--chart-reference)', dash: '5 4', marker: 'circle', pattern: 'solid', width: 1.5,
};

/** Past the palette: context, not identity — thin, faint, and said so. */
export const OVERFLOW_STYLE: SeriesStyle = {
  color: 'var(--fg-faint)', dash: '', marker: 'circle', pattern: 'solid', width: 1,
};

/**
 * Styles in series order. A single data series is the accent (the app's
 * identity colour, and the only colour a one-line chart needs). Otherwise the
 * slots are assigned in the fixed palette order — the order is what keeps
 * neighbours apart for a colour-blind reader — each with its own dash, marker
 * and bar pattern, so identity never rests on hue alone.
 */
export function seriesStyles(series: Pick<ChartSeries, 'reference'>[]): SeriesStyle[] {
  const data = series.filter((s) => !s.reference).length;
  let slot = 0;
  return series.map((s) => {
    if (s.reference) return REFERENCE_STYLE;
    const i = slot++;
    if (data === 1) return { color: 'var(--accent)', dash: '', marker: 'circle', pattern: 'solid', width: 2 };
    if (i >= PALETTE_SLOTS) return OVERFLOW_STYLE;
    return { color: `var(--chart-${i + 1})`, dash: DASHES[i], marker: MARKERS[i], pattern: PATTERNS[i], width: 2 };
  });
}

/** An SVG path for a marker centred on (cx, cy) with radius r. */
export function markerPath(shape: MarkerShape, cx: number, cy: number, r: number): string {
  const p = (pts: [number, number][]) => `M${pts.map(([x, y]) => `${(cx + x).toFixed(1)},${(cy + y).toFixed(1)}`).join('L')}Z`;
  switch (shape) {
    case 'square': return p([[-r * 0.85, -r * 0.85], [r * 0.85, -r * 0.85], [r * 0.85, r * 0.85], [-r * 0.85, r * 0.85]]);
    case 'triangle': return p([[0, -r * 1.1], [r, r * 0.8], [-r, r * 0.8]]);
    case 'triangle-down': return p([[0, r * 1.1], [r, -r * 0.8], [-r, -r * 0.8]]);
    case 'diamond': return p([[0, -r * 1.2], [r * 1.05, 0], [0, r * 1.2], [-r * 1.05, 0]]);
    case 'hexagon': return p([0, 60, 120, 180, 240, 300].map((a) => [r * Math.cos((a * Math.PI) / 180), r * Math.sin((a * Math.PI) / 180)] as [number, number]));
    case 'plus': {
      const t = r * 0.38;
      return p([[-t, -r], [t, -r], [t, -t], [r, -t], [r, t], [t, t], [t, r], [-t, r], [-t, t], [-r, t], [-r, -t], [-t, -t]]);
    }
    case 'cross': {
      const k = r * 0.3;
      const q = r * 0.8;
      return p([[-q, -q + k], [-q + k, -q], [0, -k], [q - k, -q], [q, -q + k], [k, 0], [q, q - k], [q - k, q], [0, k], [-q + k, q], [-q, q - k], [-k, 0]]);
    }
    default: return `M${(cx - r).toFixed(1)},${cy.toFixed(1)}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0Z`;
  }
}

// ---------------------------------------------------------------------------
// The keyboard: one cursor over the buckets.
// ---------------------------------------------------------------------------

export type CursorAction = 'next' | 'prev' | 'first' | 'last' | 'clear';

/** The action a key means on a plot. Vertical lists (ranked bars) also take ↑/↓. */
export function keyAction(key: string, vertical = false): CursorAction | null {
  switch (key) {
    case 'ArrowRight': return 'next';
    case 'ArrowLeft': return 'prev';
    case 'ArrowDown': return vertical ? 'next' : null;
    case 'ArrowUp': return vertical ? 'prev' : null;
    case 'Home': return 'first';
    case 'End': return 'last';
    case 'Escape': return 'clear';
    default: return null;
  }
}

/**
 * Where the cursor goes. With no cursor yet, → starts at the first bucket and
 * ← at the last — the latest value is the one most people want first. The
 * ends do not wrap: a reader walking a month should know when it has ended.
 */
export function moveCursor(cursor: number | null, action: CursorAction, count: number): number | null {
  if (count <= 0 || action === 'clear') return null;
  const last = count - 1;
  switch (action) {
    case 'first': return 0;
    case 'last': return last;
    case 'next': return cursor == null ? 0 : Math.min(last, cursor + 1);
    case 'prev': return cursor == null ? last : Math.max(0, cursor - 1);
    default: return cursor;
  }
}

// ---------------------------------------------------------------------------
// The sentence.
// ---------------------------------------------------------------------------

export interface Summary {
  /** The whole description, for assistive technology. */
  sentence: string;
  /** The same facts without the title, for the visible line under it. */
  facts: string[];
}

function argmax(values: (number | null)[]): number {
  let best = -1;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v == null || !Number.isFinite(v)) continue;
    if (best < 0 || v > (values[best] as number)) best = i;
  }
  return best;
}

function lastIndex(values: (number | null)[]): number {
  for (let i = values.length - 1; i >= 0; i--) if (values[i] != null && Number.isFinite(values[i] as number)) return i;
  return -1;
}

/** Per-bucket totals over the data series, `null` where every series is. */
export function totals(series: ChartSeries[], n: number): (number | null)[] {
  const out: (number | null)[] = Array.from({ length: n }, () => null);
  for (const s of series) {
    if (s.reference) continue;
    s.values.forEach((v, i) => {
      if (v == null || !Number.isFinite(v)) return;
      out[i] = (out[i] ?? 0) + v;
    });
  }
  return out;
}

/**
 * Describe a chart from its data — never from prose a caller wrote, which
 * goes stale the day the data changes. For example: "AI tokens by day,
 * 1–30 Sep 2026. Peak 134K on 28 Sep; latest 12K."
 */
export function summarize({
  title, x, series: all, formatValue = formatNumber, stacked = false, partialFrom, now = Date.now(),
}: {
  title: string;
  x: ChartX;
  series: ChartSeries[];
  formatValue?: ValueFormat;
  stacked?: boolean;
  /**
   * The first in-progress bucket. It and every
   * later bucket are drawn but never read as the peak or "Latest".
   */
  partialFrom?: number;
  /** The clock the day words read ("today at 09:00"); for tests. */
  now?: number;
}): Summary {
  const partial = partialFrom != null && partialFrom >= 0 && partialFrom < x.values.length ? partialFrom : undefined;
  const series = partial == null ? all : all.map((s) => (s.reference ? s : { ...s, values: completeOnly(s.values, partial) }));
  const n = x.values.length;
  const data = series.filter((s) => !s.reference);
  const refs = series.filter((s) => s.reference);
  const any = data.some((s) => s.values.some((v) => v != null && Number.isFinite(v)));
  const anyAtAll = all.some((s) => !s.reference && s.values.some((v) => v != null && Number.isFinite(v)));
  if (n === 0 || !anyAtAll) return { sentence: `${title}: no data.`, facts: ['No data'] };

  const facts: string[] = [];
  /** Said to assistive technology, not repeated in the visible line. */
  const extra: string[] = [];
  if (x.kind === 'time') {
    facts.push(formatSpan(x.values[0], x.values[n - 1], granularityFor(x), x.timeZone, now));
  } else {
    facts.push(`${n} ${n === 1 ? 'category' : 'categories'}`);
  }

  if (x.kind === 'category') {
    const vals = stacked || data.length > 1 ? totals(data, n) : data[0].values;
    const order = vals.map((v, i) => [v, i] as const).filter(([v]) => v != null).sort((a, b) => (b[0] as number) - (a[0] as number));
    const [top, bottom] = [order[0], order[order.length - 1]];
    facts.push(`Largest ${x.values[top[1]]}, ${formatValue(top[0] as number)}`);
    if (order.length > 1) facts.push(`Smallest ${x.values[bottom[1]]}, ${formatValue(bottom[0] as number)}`);
  } else if (!any) {
    // Only the in-progress bucket has data: nothing complete to read yet.
  } else if (data.length === 1 || stacked) {
    const vals = data.length === 1 ? data[0].values : totals(data, n);
    const word = data.length === 1 ? '' : ' total';
    const peak = argmax(vals);
    const last = lastIndex(vals);
    // One precision for the sentence's numbers.
    const [peakText, lastText] = formatAlike([vals[peak] as number, vals[last] as number], formatValue);
    facts.push(`Peak${word} ${peakText} ${xWhen(x, peak, now)}`);
    if (last !== peak) facts.push(`Latest${word} ${lastText}`);
    if (data.length > 1) {
      const sums = data.map((s) => s.values.reduce<number>((a, v) => a + (v != null && Number.isFinite(v) ? v : 0), 0));
      const big = sums.indexOf(Math.max(...sums));
      extra.push(`Largest share ${data[big].label}`);
    }
  } else {
    const ranked = data
      .map((s) => ({ s, peak: argmax(s.values), last: lastIndex(s.values) }))
      .filter((r) => r.peak >= 0)
      .sort((a, b) => (b.s.values[b.peak] as number) - (a.s.values[a.peak] as number));
    for (const r of ranked.slice(0, 4)) {
      const [peakText, lastText] = formatAlike([r.s.values[r.peak] as number, r.s.values[r.last] as number], formatValue);
      const latest = r.last !== r.peak ? `, latest ${lastText}` : '';
      // Per-series facts are said, not shown: under a title they would run to
      // three lines, and the legend and the tooltip already carry them.
      extra.push(`${r.s.label} reached ${peakText} ${xWhen(x, r.peak, now)}${latest}`);
    }
    if (ranked.length > 4) extra.push(`${ranked.length - 4} more series`);
  }

  for (const r of refs) {
    const last = lastIndex(r.values);
    if (last >= 0) facts.push(`${r.label} ${formatValue(r.values[last] as number)}`);
  }

  // Say that the last bucket is still filling.
  if (partial != null && x.kind === 'time') extra.push(`${capital(xWhen(x, partial, now).replace(/^on /, ''))} is in progress and not counted`);

  const [lead, ...rest] = facts;
  const said = [...rest, ...extra];
  const body = said.length ? ` ${said.join('; ')}.` : '';
  return { sentence: `${title}, ${lead}.${body}`, facts };
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** What the live region says for one bucket: "28 Sep: Input 125,036; Output 9,000." */
export function describeBucket(
  x: ChartX, i: number, series: ChartSeries[], formatValue: ValueFormat = formatNumber, stacked = false,
): string {
  const parts = series.map((s) => `${s.label} ${s.values[i] == null ? 'no value' : formatValue(s.values[i] as number)}`);
  if (stacked && series.filter((s) => !s.reference).length > 1) {
    const t = totals(series, x.values.length)[i];
    if (t != null) parts.push(`total ${formatValue(t)}`);
  }
  return `${xLabel(x, i)}: ${parts.join('; ')}.`;
}
