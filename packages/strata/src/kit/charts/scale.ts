/**
 * Scales and ticks for the kit's charts.
 *
 * Pure functions, no DOM, so the arithmetic that decides where a gridline goes
 * is tested on its own (`scale.test.ts`). Two rules:
 *
 *  - **Nice ticks** are 1, 2 or 5 × 10ⁿ, and the domain is widened to the
 *    ticks, so the top gridline is always a round number and the tallest mark
 *    never touches the top of the plot.
 *  - **Time ticks** step by a real calendar unit (a minute, an hour, a day, a
 *    week) chosen from the plot's width, and they are aligned to the wall
 *    clock of the zone the caller displays in — midnight UTC for a usage day,
 *    the viewer's own quarter-hour for a dashboard.
 */

/** 1, 2 or 5 × 10ⁿ, the smallest that is ≥ `raw`. */
export function niceStep(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  const nice = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return nice * pow;
}

/**
 * The same idea for bytes: 1, 2, 4 … 512 × 1024ⁿ, so a memory axis reads
 * 128 MiB / 256 MiB / 384 MiB rather than 191 MiB / 381 MiB / 572 MiB — the
 * decimal round numbers, which are not round in the unit shown.
 */
export function binaryStep(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 1;
  const unit = 1024 ** Math.max(0, Math.floor(Math.log(raw) / Math.log(1024)));
  const n = raw / unit;
  const nice = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024].find((c) => c >= n) ?? 1024;
  return nice * unit;
}

/** Floating-point noise off a tick value (0.30000000000000004 → 0.3). */
function clean(v: number): number {
  return Number(v.toPrecision(12));
}

export interface NiceDomain {
  min: number;
  max: number;
  step: number;
  ticks: number[];
}

/**
 * A domain that covers `[min, max]` in about `count` nice steps.
 *
 * `includeZero` is on for every chart of a quantity:
 * a bar is always measured from zero, and a line that starts its axis at 97
 * makes a 3 % change look like a cliff.
 */
export function niceDomain(min: number, max: number, count = 4, includeZero = true, stepOf: (raw: number) => number = niceStep): NiceDomain {
  let lo = Number.isFinite(min) ? min : 0;
  let hi = Number.isFinite(max) ? max : 0;
  if (includeZero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
  if (lo > hi) [lo, hi] = [hi, lo];
  if (lo === hi) {
    if (lo === 0) hi = 1;
    else if (lo > 0) lo = 0;
    else hi = 0;
  }
  const step = stepOf((hi - lo) / Math.max(1, count));
  const start = clean(Math.floor(lo / step) * step);
  const end = clean(Math.ceil(hi / step) * step);
  const ticks: number[] = [];
  for (let i = 0; ; i++) {
    const v = clean(start + i * step);
    if (v > end + step / 1e6) break;
    ticks.push(v);
    if (i > 100) break;
  }
  return { min: start, max: end, step, ticks };
}

/** A linear map from a domain onto pixels. */
export function linear(domain: [number, number], range: [number, number]): (v: number) => number {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const span = d1 - d0 || 1;
  return (v) => r0 + ((v - d0) / span) * (r1 - r0);
}

/**
 * Bands for bars: `n` slots across `length` pixels. Returns the slot width and
 * a function giving a slot's start. Bars are drawn inside their slot.
 */
export function bands(n: number, length: number): { step: number; start: (i: number) => number } {
  const step = n > 0 ? length / n : length;
  return { step, start: (i) => i * step };
}

/**
 * The thickness of one bar in a slot of `step` pixels, holding `k` bars side
 * by side (grouped) or one (stacked). Thin marks: a bar never fills its slot,
 * never exceeds 24 px, and the gap between grouped bars is 2 px of surface.
 */
export function barThickness(step: number, k = 1): number {
  const room = step * (k > 1 ? 0.8 : 0.64);
  const each = (room - (k - 1) * 2) / k;
  return Math.max(1, Math.min(24, each));
}

// ---------------------------------------------------------------------------
// Time
// ---------------------------------------------------------------------------

export const SECOND = 1_000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** The steps a time axis may take, smallest first. */
export const TIME_STEPS = [
  SECOND, 5 * SECOND, 15 * SECOND, 30 * SECOND,
  MINUTE, 5 * MINUTE, 15 * MINUTE, 30 * MINUTE,
  HOUR, 3 * HOUR, 6 * HOUR, 12 * HOUR,
  // 3 days, so a week on a ~330 px axis (room for 3) gets Oct 3 / 6 / 9;
  // between 2 days (4 ticks, one too many) and 7 (one tick) it would fall
  // back to its two ends.
  DAY, 2 * DAY, 3 * DAY, 7 * DAY, 14 * DAY, 28 * DAY,
];

const offsetCache = /* @__PURE__ */ new Map<string, Intl.DateTimeFormat>();

/**
 * How far `timeZone`'s wall clock is ahead of UTC at `ms`, in milliseconds.
 * `undefined` is the viewer's own zone.
 */
export function zoneOffset(ms: number, timeZone?: string): number {
  if (!timeZone) return -new Date(ms).getTimezoneOffset() * MINUTE;
  if (timeZone === 'UTC') return 0;
  let f = offsetCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
    offsetCache.set(timeZone, f);
  }
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  const wall = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
  return Math.round((wall - Math.floor(ms / SECOND) * SECOND) / MINUTE) * MINUTE;
}

/**
 * Ticks for a time axis `start..end` with at most `maxTicks` labels, on the
 * wall-clock boundaries of `timeZone`. Weeks start on the first tick's day
 * rather than on a Monday: a 30-day usage window labelled every seven days
 * reads the same either way, and a locale's first weekday is not the chart's
 * business.
 */
export function timeTicks(start: number, end: number, maxTicks: number, timeZone?: string): { step: number; ticks: number[] } {
  const span = end - start;
  if (!(span > 0)) return { step: DAY, ticks: [start] };
  const limit = Math.max(1, Math.floor(maxTicks));
  const step = TIME_STEPS.find((s) => span / s <= limit) ?? Math.ceil(span / limit / DAY) * DAY;
  const first = ticksAt(start, end, step, limit, timeZone);
  // A week on a narrow chart would take the 7-day step and draw one date
  // ("Oct 3") — an axis no one can read in time. With room for two, it gets
  // at least two: the largest smaller step
  // that gives 2..limit ticks, and failing that the two ends.
  if (first.length >= 2 || limit < 2) return { step, ticks: first };
  for (let i = TIME_STEPS.indexOf(step) - 1; i >= 0; i--) {
    const smaller = ticksAt(start, end, TIME_STEPS[i], limit, timeZone);
    if (smaller.length >= 2 && smaller.length <= limit) return { step: TIME_STEPS[i], ticks: smaller };
  }
  return { step, ticks: [start, end] };
}

function ticksAt(start: number, end: number, step: number, limit: number, timeZone?: string): number[] {
  const align = step > DAY ? DAY : step;
  const off = zoneOffset(start, timeZone);
  let t = Math.ceil((start + off) / align) * align - off;
  const ticks: number[] = [];
  while (t <= end && ticks.length <= limit + 1) {
    ticks.push(t);
    t += step;
    // Re-align across a daylight-saving change so ticks stay on the hour.
    if (step >= HOUR && timeZone !== 'UTC') {
      const o = zoneOffset(t, timeZone);
      t = Math.round((t + o) / align) * align - o;
    }
  }
  return ticks;
}

/**
 * Which bucket indices of `n` get a label on a bucketed (bar) axis, given room
 * for `maxLabels`. Every k-th bucket, k from 1/2/7/14-style steps for days and
 * 1/2/5 × 10ⁿ otherwise, counted back from the **last** bucket — the latest
 * day is the one a reader looks for first.
 */
export function bucketLabelIndices(n: number, maxLabels: number, daily = false): number[] {
  if (n <= 0) return [];
  const limit = Math.max(1, Math.floor(maxLabels));
  const candidates = daily ? [1, 2, 7, 14, 28] : [1, 2, 5, 10, 20, 50, 100, 200, 500];
  const k = candidates.find((c) => Math.ceil(n / c) <= limit) ?? Math.ceil(n / limit);
  const out: number[] = [];
  for (let i = n - 1; i >= 0; i -= k) out.push(i);
  return out.reverse();
}
