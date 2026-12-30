/**
 * The data `LineChart` draws: an x axis of instants, numbers
 * or a log span; series with optional bands, points and end labels; event
 * markers. And the sentence and the per-bucket reading derived from them, the
 * same way `model.ts` derives them for `TimeSeriesChart`.
 */
import {
  formatCompact, formatInstant, formatNumber, formatShort, formatSpan, rangeWords,
  type TimeGranularity, type ValueFormat,
} from './format';
import { granularityFor, type ChartSeries, type Summary } from './model';

/** The x axis: instants (ms since the epoch), or numbers on a linear or log scale. */
export type LineX =
  | { kind: 'time'; values: number[]; timeZone?: string; granularity?: TimeGranularity }
  | {
    kind: 'linear' | 'log';
    values: number[];
    /** How an x value is written: on the axis, in the tooltip and in the table ("1.2T", "1 h 30 min"). */
    format?: ValueFormat;
    /** The axis's name, under its right end and over the table's first column ("Training tokens"). Never the summary's subject. */
    label?: string;
    /**
     * The table's first column header only —
     * never drawn on the axis or said in the summary — for an axis whose
     * ticks name themselves (dates: `head: 'Committed'`). Wins over `label`.
     */
    head?: string;
    /** Exact tick values, when the round numbers are not the meaningful ones (1 min, 10 min, 1 h, 6 h, 24 h). */
    ticks?: number[];
  };

/** A spread around a series (a 95 % interval): one bound per value, `null` where there is none. */
export interface SeriesBand { lower: (number | null)[]; upper: (number | null)[] }

/** A status tone, or the in-transition violet. */
export type MarkTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'violet';

export interface LineSeries extends ChartSeries {
  /** Drawn as the series colour at 15 %, and listed in the table as "± n". */
  band?: SeriesBand;
  /** A reference line's label at its right end ("target 20", "minimum 16"). Defaults to the label. */
  endLabel?: string;
  /** A dot at every value (an eval run at every checkpoint). */
  points?: boolean;
  /** Indices drawn as hollow rings: chosen checkpoints. */
  marked?: number[];
  /** Draw across `null`s instead of breaking the line (sparse checkpoints). */
  connect?: boolean;
  /**
   * The series is a state, not an identity (training, joining, billed while
   * waiting): it wears the tone's colour instead of a palette slot. A hue
   * from the chart palette never stands for a state.
   */
  tone?: MarkTone;
  /**
   * A fixed palette slot, 1–8, so a run keeps its colour across charts that
   * show different subsets of runs. Its dash and marker come with the slot.
   */
  slot?: number;
  /**
   * Values from this index on are still running (an eval 41 of 89 tasks in):
   * drawn dashed and lighter, and read as "(pending)" in the tooltip, the
   * table and the live region. Not drawn differently in a stack.
   */
  pendingFrom?: number;
}

/** " (pending)" after a value the series has not finished. */
function pendingNote(s: LineSeries, i: number): string {
  return s.pendingFrom != null && i >= s.pendingFrom && s.values[i] != null ? ' (pending)' : '';
}

/** A series' value at `i` as the tooltip and the table write it: "23.6 ± 8.8 (pending)". */
export function formatSeriesValue(s: LineSeries, i: number, fmt: ValueFormat): string {
  return `${formatWithBand(s.values[i], s.band?.lower[i], s.band?.upper[i], fmt)}${pendingNote(s, i)}`;
}

/** An event on the x axis: a dotted vertical line, a pin, and a label above. */
export interface ChartMarker {
  x: number;
  label: string;
  tone?: MarkTone;
}

/** The CSS colour a tone draws marks in. Violet falls back to info where `--tone-violet-fg` is unset. */
export function toneVar(tone: MarkTone): string {
  if (tone === 'violet') return 'var(--tone-violet-fg, var(--tone-info-fg))';
  return `var(--tone-${tone}-fg)`;
}

/** Writes an x value: the caller's format, or the instant, or a compact number. */
export function xFormatter(x: LineX, long = true): ValueFormat {
  if (x.kind === 'time') {
    const gran = granularityFor({ kind: 'time', values: x.values, granularity: x.granularity });
    return long
      ? (v) => formatInstant(v, gran, x.timeZone)
      : (v) => formatShort(v, gran, x.timeZone);
  }
  return x.format ?? ((v) => formatCompact(v));
}

/**
 * "at 06:33", or — for a relative day — "today at 06:33": a relative day
 * word is lower-case mid-sentence and leads its time ("at today, 06:33"
 * reads as a typo). Exported for the test.
 */
export function atWhen(when: string): string {
  const m = /^(today|yesterday|tomorrow)\b[,\s]*(.*)$/i.exec(when.trim());
  if (!m) return `at ${when}`;
  const day = m[1].toLowerCase();
  return m[2] ? `${day} at ${m[2]}` : day;
}

/** "Training tokens" → "training tokens"; an acronym ("GPU hours") keeps its case. */
export function midSentence(label: string): string {
  return /^[A-Z][a-z]/.test(label) ? label[0].toLowerCase() + label.slice(1) : label;
}

/** The table's first column header. */
export function xHead(x: LineX): string {
  if (x.kind === 'time') return 'Time';
  return x.head ?? x.label ?? 'Value';
}

/** "23.6 ± 8.8" when the band is symmetric, "23.6 (14.8–32.4)" when not. */
export function formatWithBand(v: number | null, lo: number | null | undefined, hi: number | null | undefined, fmt: ValueFormat): string {
  if (v == null || !Number.isFinite(v)) return '—';
  if (lo == null || hi == null || !Number.isFinite(lo) || !Number.isFinite(hi)) return fmt(v);
  const a = v - lo;
  const b = hi - v;
  if (Math.abs(a - b) <= Math.max(Math.abs(a), Math.abs(b)) * 0.02) return `${fmt(v)} ± ${fmt((a + b) / 2)}`;
  return `${fmt(v)} (${fmt(lo)}–${fmt(hi)})`;
}

/** Markers that fall in bucket `i`: at its x, or (for a step) before the next. */
export function markersIn(xs: number[], i: number, markers: ChartMarker[], step: boolean): ChartMarker[] {
  if (i < 0 || i >= xs.length) return [];
  if (step) {
    const hi = i + 1 < xs.length ? xs[i + 1] : Infinity;
    return markers.filter((m) => m.x >= xs[i] && m.x < hi);
  }
  const lo = i > 0 ? (xs[i - 1] + xs[i]) / 2 : -Infinity;
  const hi = i + 1 < xs.length ? (xs[i] + xs[i + 1]) / 2 : Infinity;
  return markers.filter((m) => m.x >= lo && m.x < hi);
}

function finite(v: number | null | undefined): v is number {
  return v != null && Number.isFinite(v);
}

/**
 * Describe a line chart from its data, as `summarize` does: the span, then
 * a peak and a latest value (one series) or each series' peak (several), the
 * reference lines' values and the events. For example: "Nodes held, 0 h–10 h.
 * Peak 20 at 2 h 50; latest 0. Target 20. Events: training starts at 16 min."
 */
export function summarizeLine({ title, x, series, markers = [], formatValue = formatNumber, stacked = false }: {
  title: string;
  x: LineX;
  series: LineSeries[];
  markers?: ChartMarker[];
  formatValue?: ValueFormat;
  stacked?: boolean;
}): Summary {
  const n = x.values.length;
  const data = series.filter((s) => !s.reference);
  const refs = series.filter((s) => s.reference);
  if (n === 0 || !data.some((s) => s.values.some(finite))) return { sentence: `${title}: no data.`, facts: ['No data'] };
  const short = xFormatter(x, false);
  const facts: string[] = [];
  const extra: string[] = [];
  if (x.kind === 'time') {
    facts.push(formatSpan(x.values[0], x.values[n - 1], granularityFor({ kind: 'time', values: x.values, granularity: x.granularity }), x.timeZone));
  } else {
    // The axis label is never the sentence's subject ("Rows over time,
    // Version Oct 15–Oct 21" reads as a version's name). It is the object of "across", in sentence case
    // ("Pass rate, across training tokens 0.4T–1.2T"); without one the range
    // stands alone after the title.
    // The ends go through the same
    // day-word rewrite as the Peak clause ("Oct 15, 07:18–today, 07:18").
    const range = rangeWords(short(x.values[0]), short(x.values[n - 1]));
    facts.push(x.label ? `across ${midSentence(x.label)} ${range}` : range);
  }
  const peakOf = (vals: (number | null)[]) => {
    let best = -1;
    vals.forEach((v, i) => { if (finite(v) && (best < 0 || v > (vals[best] as number))) best = i; });
    return best;
  };
  const lastOf = (vals: (number | null)[]) => {
    for (let i = vals.length - 1; i >= 0; i--) if (finite(vals[i])) return i;
    return -1;
  };
  if (data.length === 1 || stacked) {
    const vals = data.length === 1 ? data[0].values : Array.from({ length: n }, (_, i) => {
      const parts = data.map((s) => s.values[i]).filter(finite);
      return parts.length ? parts.reduce((a, b) => a + b, 0) : null;
    });
    const word = data.length === 1 ? '' : ' total';
    const p = peakOf(vals);
    const l = lastOf(vals);
    const band = data.length === 1 ? data[0].band : undefined;
    const withBand = (i: number) => `${formatWithBand(vals[i], band?.lower[i], band?.upper[i], formatValue)}${data.length === 1 ? pendingNote(data[0], i) : ''}`;
    facts.push(`Peak${word} ${withBand(p)} ${atWhen(short(x.values[p]))}`);
    if (l !== p) facts.push(`Latest${word} ${withBand(l)}`);
  } else {
    for (const s of data.slice(0, 4)) {
      const p = peakOf(s.values);
      const l = lastOf(s.values);
      if (p < 0) continue;
      const fmt = (i: number) => formatSeriesValue(s, i, formatValue);
      extra.push(`${s.label} reached ${fmt(p)} ${atWhen(short(x.values[p]))}${l !== p ? `, latest ${fmt(l)}` : ''}`);
    }
    if (data.length > 4) extra.push(`${data.length - 4} more series`);
  }
  for (const r of refs) {
    const l = lastOf(r.values);
    if (l >= 0) facts.push(r.endLabel || `${r.label} ${formatValue(r.values[l] as number)}`);
  }
  if (markers.length) {
    extra.push(`Events: ${[...markers].sort((a, b) => a.x - b.x).map((m) => `${m.label} ${atWhen(short(m.x))}`).join(', ')}`);
  }
  const [lead, ...rest] = facts;
  const said = [...rest, ...extra];
  return { sentence: `${title}, ${lead}.${said.length ? ` ${said.join('; ')}.` : ''}`, facts };
}

/** What the live region says for one bucket: "1 h 30 min: Training 17; Joining 2. Event: node lost." */
export function describeLineBucket(
  x: LineX, i: number, series: LineSeries[], markers: ChartMarker[], step: boolean, formatValue: ValueFormat = formatNumber,
): string {
  const parts = series.map((s) => `${s.label} ${s.values[i] == null ? 'no value' : formatSeriesValue(s, i, formatValue)}`);
  const ev = markersIn(x.values, i, markers, step);
  const events = ev.length ? ` ${ev.length === 1 ? 'Event' : 'Events'}: ${ev.map((m) => m.label).join(', ')}.` : '';
  return `${xFormatter(x)(x.values[i])}: ${parts.join('; ')}.${events}`;
}
