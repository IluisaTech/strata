/**
 * Formatters for the kit's charts.
 *
 * A chart never decides what its numbers mean — bytes, cores, tokens — so the
 * **value** formatter is always the caller's. What lives here are the
 * defaults and the time formats, which every chart shares: one way to write a
 * day, one way to write a clock time, in the zone the caller chose.
 */
import { DAY, HOUR, MINUTE } from './scale';

export type ValueFormat = (n: number) => string;

// Built on first use, not at import: a module that constructs something at
// load time is a module the bundler must keep in every graph that imports the
// kit — including the entry, which draws no chart.
let full: Intl.NumberFormat | null = null;
let compact: Intl.NumberFormat | null = null;

const numCache = /* @__PURE__ */ new Map<string, Intl.NumberFormat>();

/**
 * Every digit, grouped: the tooltip, the table and the summary.
 *
 * Also the one number formatter for a count in a sentence, in place of
 * `n.toLocaleString()`; pass `options` for a fixed number of decimals.
 */
export function formatNumber(n: number, options?: Intl.NumberFormatOptions): string {
  if (!Number.isFinite(n)) return '—';
  if (options) {
    const key = JSON.stringify(options);
    let f = numCache.get(key);
    if (!f) { f = new Intl.NumberFormat(undefined, options); numCache.set(key, f); }
    return f.format(n);
  }
  if (n !== 0 && Math.abs(n) < 0.01) return n.toPrecision(2);
  full ??= new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
  return full.format(n);
}

/** A tick label: 134K, 1.2M, 0.25. Short enough for a y-axis. */
export function formatCompact(n: number): string {
  if (!Number.isFinite(n)) return '—';
  if (n !== 0 && Math.abs(n) < 0.01) return n.toPrecision(1);
  compact ??= new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 });
  return compact.format(n);
}

/**
 * Formats several values that one sentence compares ("Peak 0.090 · Latest
 * 0.089") at one precision. Each value is
 * formatted by `fmt` (often the axis's formatter, which drops trailing zeros);
 * when two or more show decimals and their counts differ, each value whose
 * shown number is the raw value rounded (no K/M scale, no unit change) is
 * rewritten from the raw value at the largest count. Ticks are untouched:
 * this is only for the sentence.
 */
export function formatAlike(values: number[], fmt: (n: number) => string): string[] {
  const out = values.map((v) => fmt(v));
  const num = /-?\d+(?:\.(\d+))?/;
  const decs = out.map((s) => num.exec(s)?.[1]?.length ?? 0);
  const withDecs = decs.filter((d) => d > 0);
  const max = Math.max(0, ...decs);
  if (withDecs.length < 2 || withDecs.every((d) => d === max)) return out;
  return out.map((s, i) => {
    const m = num.exec(s);
    const v = values[i];
    if (!m || decs[i] === 0 || decs[i] === max || !Number.isFinite(v)) return s;
    // The shown number is the value itself, rounded (not a scaled "1.2K").
    if (Math.abs(Number(m[0]) - v) > 0.5 * 10 ** -decs[i] + 1e-12) return s;
    return s.replace(m[0], v.toFixed(max));
  });
}

export type TimeGranularity = 'day' | 'hour' | 'minute' | 'second';

const fmtCache = /* @__PURE__ */ new Map<string, Intl.DateTimeFormat>();
function fmt(opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = JSON.stringify(opts);
  let f = fmtCache.get(key);
  if (!f) { f = new Intl.DateTimeFormat(undefined, opts); fmtCache.set(key, f); }
  return f;
}

/** The granularity a sampling step reads at. */
export function granularityOf(stepMs: number): TimeGranularity {
  if (stepMs >= DAY) return 'day';
  if (stepMs >= HOUR) return 'hour';
  if (stepMs >= MINUTE) return 'minute';
  return 'second';
}

/** An axis tick: "28 Sep" for days, "14:30" for clock times. */
export function formatTimeTick(ms: number, stepMs: number, timeZone?: string): string {
  if (stepMs >= DAY) return fmt({ day: 'numeric', month: 'short', timeZone }).format(ms);
  return fmt({
    hour: '2-digit', minute: '2-digit', second: stepMs < MINUTE ? '2-digit' : undefined, hourCycle: 'h23', timeZone,
  }).format(ms);
}

/**
 * One instant, in full, for the tooltip heading and the table's first column.
 * A day bucket is a date; anything finer is a date and a time with the zone
 * named, because "14:30" is only a fact once you know where.
 */
export function formatInstant(ms: number, granularity: TimeGranularity, timeZone?: string, withZone = true): string {
  if (granularity === 'day') return fmt({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone }).format(ms);
  return fmt({
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    second: granularity === 'second' ? '2-digit' : undefined, hourCycle: 'h23', timeZone, timeZoneName: withZone ? 'short' : undefined,
  }).format(ms);
}

/** A short date for the summary: "28 Sep", or "28 Sep, 14:30". */
export function formatShort(ms: number, granularity: TimeGranularity, timeZone?: string): string {
  if (granularity === 'day') return fmt({ day: 'numeric', month: 'short', timeZone }).format(ms);
  return fmt({ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).format(ms);
}

/**
 * The relative day an instant falls on in `timeZone`
 * — "today", "yesterday" or "tomorrow" — or null. Compared as calendar dates
 * in the zone, so 00:30 today is "today" however few hours ago it was.
 */
export function dayWord(ms: number, timeZone?: string, now: number = Date.now()): 'today' | 'yesterday' | 'tomorrow' | null {
  const f = fmt({ year: 'numeric', month: '2-digit', day: '2-digit', timeZone });
  const day = f.format(ms);
  if (day === f.format(now)) return 'today';
  if (day === f.format(now - DAY)) return 'yesterday';
  if (day === f.format(now + DAY)) return 'tomorrow';
  return null;
}

/**
 * An instant as the summary says it — "today at
 * 09:00", "yesterday at 22:00", "on 19 Oct, 09:00"; a day bucket is "today",
 * "yesterday" or "on 19 Oct". Lower-case: it sits mid-sentence.
 */
export function whenWords(ms: number, granularity: TimeGranularity, timeZone?: string, now: number = Date.now()): string {
  const w = dayWord(ms, timeZone, now);
  if (!w) return `on ${formatShort(ms, granularity, timeZone)}`;
  if (granularity === 'day') return w;
  return `${w} at ${fmt({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).format(ms)}`;
}

/**
 * One range, written the way the rest of
 * the sentence writes an instant. A relative day word is lower-case
 * mid-sentence ("Oct 15, 07:18–today, 07:18", never "…–Today, 07:18"), and
 * two ends on the same day say the day once ("today, 08:19–09:18"). The ends
 * are the caller's own strings (an axis formatter), so the rewrite is textual:
 * a leading Today/Yesterday/Tomorrow, then a shared "<day>, " prefix.
 */
export function rangeWords(a: string, b: string): string {
  const low = (s: string) => s.replace(/^(Today|Yesterday|Tomorrow)\b/, (w) => w.toLowerCase());
  const x = low(a.trim());
  const y = low(b.trim());
  if (x === y) return x;
  const cut = x.lastIndexOf(', ');
  if (cut > 0 && y.startsWith(x.slice(0, cut + 2)) && !y.slice(cut + 2).includes(', ')) {
    return `${x}–${y.slice(cut + 2)}`;
  }
  return `${x}–${y}`;
}

/**
 * "1–30 Sep 2026" or "30 Sep, 13:00–14:00": the span a chart covers. A
 * clock-time span on a relative day leads with the
 * lower-case day word, as the summary's "today at 07:18" does —
 * "today, 08:19–09:18 EDT", "yesterday, 22:00–today, 01:00 EDT".
 */
export function formatSpan(start: number, end: number, granularity: TimeGranularity, timeZone?: string, now: number = Date.now()): string {
  const opts: Intl.DateTimeFormatOptions = granularity === 'day'
    ? { day: 'numeric', month: 'short', year: 'numeric', timeZone }
    : { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone, timeZoneName: 'short' };
  if (granularity !== 'day') {
    const w0 = dayWord(start, timeZone, now);
    const w1 = end <= start ? w0 : dayWord(end, timeZone, now);
    if (w0 || w1) {
      const clock = fmt({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone });
      const zone = zoneLabel(end > start ? end : start, timeZone);
      const z = zone ? ` ${zone}` : '';
      const dated = fmt({ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone });
      const at = (ms: number, w: string | null) => (w ? `${w}, ${clock.format(ms)}` : dated.format(ms));
      if (end <= start) return `${at(start, w0)}${z}`;
      return `${rangeWords(at(start, w0), at(end, w1))}${z}`;
    }
  }
  const f = fmt(opts) as Intl.DateTimeFormat & { formatRange?: (a: number, b: number) => string };
  if (end <= start) return f.format(start);
  return typeof f.formatRange === 'function' ? f.formatRange(start, end) : `${f.format(start)} – ${f.format(end)}`;
}

/** The name of the zone a time column is in, for its header: "UTC", "BST". */
export function zoneLabel(ms: number, timeZone?: string): string {
  const part = fmt({ timeZoneName: 'short', timeZone }).formatToParts(ms).find((p) => p.type === 'timeZoneName');
  return part?.value ?? '';
}

/**
 * A dashboard panel's unit, in Grafana's vocabulary.
 *
 * A dashboard says what its numbers *are* (`bytes`, `s`, `percentunit`), so —
 * unlike the kit's other charts, whose caller always owns the value format —
 * the unit names live here, with the one formatter that writes them. Every
 * number still goes through `formatNumber`/`formatCompact`.
 */
export const UNITS = [
  { id: 'short', label: 'Number' },
  { id: 'none', label: 'Number, every digit' },
  { id: 'percent', label: 'Percent (0–100)' },
  { id: 'percentunit', label: 'Percent (0.0–1.0)' },
  { id: 'bytes', label: 'Bytes (IEC)' },
  { id: 'decbytes', label: 'Bytes (SI)' },
  { id: 'bits', label: 'Bits' },
  { id: 'Bps', label: 'Bytes per second' },
  { id: 'bps', label: 'Bits per second' },
  { id: 'ns', label: 'Nanoseconds' },
  { id: 'µs', label: 'Microseconds' },
  { id: 'ms', label: 'Milliseconds' },
  { id: 's', label: 'Seconds' },
  { id: 'reqps', label: 'Requests per second' },
  { id: 'ops', label: 'Operations per second' },
  { id: 'cores', label: 'CPU cores' },
] as const;

const IEC = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB'];
const SI = ['B', 'kB', 'MB', 'GB', 'TB', 'PB'];
const BITS = ['b', 'Kb', 'Mb', 'Gb', 'Tb', 'Pb'];

function scaled(n: number, base: number, names: string[], decimals: number | null, suffix = ''): string {
  let v = Math.abs(n);
  let i = 0;
  while (v >= base && i < names.length - 1) { v /= base; i += 1; }
  const signed = n < 0 ? -v : v;
  const digits = decimals ?? (v >= 100 || i === 0 ? 0 : 1);
  return `${formatNumber(signed, { maximumFractionDigits: digits, minimumFractionDigits: decimals ?? 0 })} ${names[i]}${suffix}`;
}

/** A duration given in `unit`, in the largest unit that keeps it readable: "350 ms", "1.2 s", "3.5 min". */
function duration(n: number, unit: 'ns' | 'µs' | 'ms' | 's', decimals: number | null): string {
  const ns = n * ({ ns: 1, 'µs': 1e3, ms: 1e6, s: 1e9 } as const)[unit];
  const abs = Math.abs(ns);
  const steps: [number, string][] = [[3.6e12, 'h'], [6e10, 'min'], [1e9, 's'], [1e6, 'ms'], [1e3, 'µs'], [1, 'ns']];
  const [div, name] = steps.find(([d]) => abs >= d) ?? [1, 'ns'];
  const v = ns / div;
  const digits = decimals ?? (Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2);
  return `${formatNumber(v, { maximumFractionDigits: digits, minimumFractionDigits: decimals ?? 0 })} ${name}`;
}

/** `n` written in `unit` with `decimals` places (`null`: as many as read well). */
export function formatUnit(n: number, unit = 'short', decimals: number | null = null): string {
  if (!Number.isFinite(n)) return '—';
  const fixed = (v: number) => decimals === null ? formatNumber(v) : formatNumber(v, { maximumFractionDigits: decimals, minimumFractionDigits: decimals });
  switch (unit) {
    case 'none': return fixed(n);
    case 'percent': return `${fixed(n)}%`;
    case 'percentunit': return `${fixed(n * 100)}%`;
    case 'bytes': return scaled(n, 1024, IEC, decimals);
    case 'decbytes': return scaled(n, 1000, SI, decimals);
    case 'bits': return scaled(n, 1000, BITS, decimals);
    case 'Bps': return scaled(n, 1024, IEC, decimals, '/s');
    case 'bps': return scaled(n, 1000, BITS, decimals, '/s');
    case 'ns': case 'µs': case 'ms': case 's': return duration(n, unit, decimals);
    case 'reqps': return `${decimals === null ? formatCompact(n) : fixed(n)} req/s`;
    case 'ops': return `${decimals === null ? formatCompact(n) : fixed(n)} ops/s`;
    case 'cores': return `${fixed(n)} cores`;
    default: return decimals === null ? (Math.abs(n) >= 10_000 ? formatCompact(n) : formatNumber(n)) : fixed(n);
  }
}

/** The axis wants a shorter form of the same unit; bytes step in powers of 1024. */
export function unitTicks(unit = 'short'): 'binary' | 'decimal' {
  return unit === 'bytes' || unit === 'Bps' ? 'binary' : 'decimal';
}
