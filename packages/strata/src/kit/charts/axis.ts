/**
 * Numeric and log axes, step curves, bands, and the label layout for event
 * markers and end labels.
 *
 * Pure functions, no DOM, tested in `axis.test.ts`, like `scale.ts`. They
 * serve figures such as a capacity simulator, a checkpoint calculator and
 * eval curves: an x axis that counts steps, tokens or minutes rather than
 * instants; a log axis for an interval from a minute to a day; a curve that
 * holds its value until the next sample; a spread drawn as a band.
 */
import { niceStep } from './scale';

/** Floating-point noise off a tick value (0.30000000000000004 → 0.3). */
function clean(v: number): number {
  return Number(v.toPrecision(12));
}

/**
 * Ticks for a numeric axis over `[d0, d1]`, at most about `max` of them, on
 * 1, 2 or 5 × 10ⁿ. Unlike a value axis the domain is not widened: an x axis
 * runs exactly where the caller says (0 h to 10 h), and its ticks sit inside.
 */
export function linearTicks(d0: number, d1: number, max: number): number[] {
  if (!Number.isFinite(d0) || !Number.isFinite(d1)) return [];
  if (d1 < d0) [d0, d1] = [d1, d0];
  if (d1 === d0) return [clean(d0)];
  const limit = Math.max(1, Math.floor(max));
  // The finest 1/2/5 step that still fits `max` ticks (so 3–97 in four gets
  // 20, 40, 60, 80 rather than one lonely 50).
  const raw = (d1 - d0) / limit;
  const p = Math.floor(Math.log10(raw));
  const count = (st: number) => Math.floor(d1 / st + 1e-9) - Math.ceil(d0 / st - 1e-9) + 1;
  const candidates = [p - 1, p, p + 1].flatMap((e) => [1, 2, 5].map((m) => clean(m * 10 ** e))).sort((a, b) => a - b);
  const step = candidates.find((st) => count(st) <= limit) ?? niceStep(raw);
  const out: number[] = [];
  const eps = step / 1e6;
  for (let v = Math.ceil((d0 - eps) / step) * step; v <= d1 + eps && out.length < 200; v += step) out.push(clean(v));
  return out;
}

/**
 * Ticks for a log axis over `[d0, d1]` (both positive): the powers of ten
 * inside it, and the 2× and 5× between them while there is room for `max`.
 * A span inside one decade falls back to linear ticks, which read better
 * than a single power of ten.
 */
export function logTicks(d0: number, d1: number, max: number): number[] {
  if (!(d0 > 0) || !(d1 > 0)) return [];
  if (d1 < d0) [d0, d1] = [d1, d0];
  const lo = Math.floor(Math.log10(d0));
  const hi = Math.ceil(Math.log10(d1));
  const within = (v: number) => v >= d0 * (1 - 1e-9) && v <= d1 * (1 + 1e-9);
  const decades: number[] = [];
  for (let k = lo; k <= hi; k++) if (within(10 ** k)) decades.push(clean(10 ** k));
  if (decades.length < 2) return linearTicks(d0, d1, max);
  for (const mults of [[1, 2, 5], [1, 3]]) {
    const all: number[] = [];
    for (let k = lo; k <= hi; k++) for (const m of mults) if (within(m * 10 ** k)) all.push(clean(m * 10 ** k));
    if (all.length <= max) return all;
  }
  if (decades.length <= max) return decades;
  // Too many decades: every k-th one.
  const every = Math.ceil(decades.length / Math.max(1, max));
  return decades.filter((_, i) => i % every === 0);
}

/**
 * A caller's exact ticks, thinned to fit `max` labels: every k-th, counted
 * from the first, so a phone shows 0 h, 2 h, 4 h … instead of a crowd.
 */
export function thinTicks(ticks: number[], max: number): number[] {
  const limit = Math.max(1, Math.floor(max));
  if (ticks.length <= limit) return ticks;
  const every = Math.ceil(ticks.length / limit);
  return ticks.filter((_, i) => i % every === 0);
}

/** A log map from a positive domain onto pixels. Values ≤ 0 land at the left edge. */
export function logScale(domain: [number, number], range: [number, number]): (v: number) => number {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const l0 = Math.log(d0 > 0 ? d0 : 1e-12);
  const span = Math.log(d1 > 0 ? d1 : 1) - l0 || 1;
  return (v) => r0 + ((Math.log(v > 0 ? v : d0 > 0 ? d0 : 1e-12) - l0) / span) * (r1 - r0);
}

/** The inverse of a linear or log map: a pixel back to a domain value. */
export function invertScale(kind: 'linear' | 'log', domain: [number, number], range: [number, number], px: number): number {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const f = (px - r0) / ((r1 - r0) || 1);
  if (kind === 'log' && d0 > 0 && d1 > 0) return Math.exp(Math.log(d0) + f * (Math.log(d1) - Math.log(d0)));
  return d0 + f * (d1 - d0);
}

// ---------------------------------------------------------------------------
// Which bucket a pointer is on
// ---------------------------------------------------------------------------

/** The index of the value nearest `v` in ascending `xs`, or -1 when empty. */
export function nearestIndex(xs: number[], v: number): number {
  if (xs.length === 0) return -1;
  let best = 0;
  for (let k = 1; k < xs.length; k++) if (Math.abs(xs[k] - v) < Math.abs(xs[best] - v)) best = k;
  return best;
}

/**
 * The bucket a step curve holds at `v`: the last `xs[i] ≤ v` (a step holds
 * its value until the next sample), or 0 before the first.
 */
export function stepIndex(xs: number[], v: number): number {
  if (xs.length === 0) return -1;
  let i = 0;
  for (let k = 0; k < xs.length; k++) if (xs[k] <= v) i = k;
  return i;
}

// ---------------------------------------------------------------------------
// Paths
// ---------------------------------------------------------------------------

const f1 = (v: number) => v.toFixed(1);

/**
 * A step-after line through `(x, y)` pixel points: each value holds until the
 * next point, and the last holds to `endX` (one bucket on, clamped to the
 * plot) so the final sample is a run, not a dot.
 */
export function stepPath(pts: { x: number; y: number }[], endX?: number): string {
  if (pts.length === 0) return '';
  let d = `M${f1(pts[0].x)},${f1(pts[0].y)}`;
  for (let i = 1; i < pts.length; i++) d += `H${f1(pts[i].x)}V${f1(pts[i].y)}`;
  if (endX != null && endX > pts[pts.length - 1].x) d += `H${f1(endX)}`;
  return d;
}

/**
 * A filled region between a lower and an upper edge sampled at the same x
 * pixels: along the upper edge left to right, back along the lower one.
 * `step` holds each value to the next x (and the last to `endX`), so a
 * stacked step area tiles with its neighbour exactly.
 */
export function areaPath(xs: number[], lower: number[], upper: number[], step = false, endX?: number): string {
  const n = xs.length;
  if (n === 0) return '';
  const last = endX != null && endX > xs[n - 1] ? endX : xs[n - 1];
  let d = `M${f1(xs[0])},${f1(upper[0])}`;
  if (step) {
    for (let i = 1; i < n; i++) d += `H${f1(xs[i])}V${f1(upper[i])}`;
    d += `H${f1(last)}V${f1(lower[n - 1])}`;
    for (let i = n - 1; i >= 1; i--) d += `H${f1(xs[i])}V${f1(lower[i - 1])}`;
    d += `H${f1(xs[0])}Z`;
    return d;
  }
  for (let i = 1; i < n; i++) d += `L${f1(xs[i])},${f1(upper[i])}`;
  for (let i = n - 1; i >= 0; i--) d += `L${f1(xs[i])},${f1(lower[i])}`;
  return `${d}Z`;
}

/**
 * A monotone cubic through the points (Fritsch–Carlson): smooth, and it never
 * rises above or dips below a neighbouring value, so the curve invents no
 * peak the data does not have.
 */
export function smoothPath(pts: { x: number; y: number }[]): string {
  const n = pts.length;
  if (n === 0) return '';
  const f = (v: number) => v.toFixed(1);
  if (n < 3) return pts.map((p, j) => `${j ? 'L' : 'M'}${f(p.x)},${f(p.y)}`).join('');
  const dx: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(pts[i + 1].x - pts[i].x);
    m.push(dx[i] === 0 ? 0 : (pts[i + 1].y - pts[i].y) / dx[i]);
  }
  const t: number[] = [m[0]];
  for (let i = 1; i < n - 1; i++) t.push(m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2);
  t.push(m[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) { t[i] = 0; t[i + 1] = 0; continue; }
    const a = t[i] / m[i];
    const b = t[i + 1] / m[i];
    const h = a * a + b * b;
    if (h > 9) { const k = 3 / Math.sqrt(h); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; }
  }
  let d = `M${f(pts[0].x)},${f(pts[0].y)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += `C${f(pts[i].x + h)},${f(pts[i].y + t[i] * h)} ${f(pts[i + 1].x - h)},${f(pts[i + 1].y - t[i + 1] * h)} ${f(pts[i + 1].x)},${f(pts[i + 1].y)}`;
  }
  return d;
}

// ---------------------------------------------------------------------------
// Label layout
// ---------------------------------------------------------------------------

export interface PlacedMarker {
  /** 0 is the upper row, 1 the lower; two rows so neighbours never collide. */
  row: 0 | 1;
  anchor: 'start' | 'middle' | 'end';
  /** Where the label's text is drawn. */
  textX: number;
}

/**
 * Two rows of labels above the plot: a label is
 * centred on its marker unless that would cross the left or right edge, and
 * a label that would overlap the one before it in the upper row drops to the
 * lower row. Input in pixels, in any order; output in the input's order.
 */
export function layoutMarkers(items: { x: number; width: number }[], left: number, right: number, gap = 8): PlacedMarker[] {
  const order = items.map((_, i) => i).sort((a, b) => items[a].x - items[b].x);
  const out: PlacedMarker[] = new Array(items.length);
  const rowEnd = [-Infinity, -Infinity];
  for (const i of order) {
    const { x, width: w } = items[i];
    let x0 = x - w / 2;
    let anchor: PlacedMarker['anchor'] = 'middle';
    if (x0 < left) { x0 = x - 4; anchor = 'start'; }
    if (x0 + w > right) { x0 = x - w + 4; anchor = 'end'; }
    const row: 0 | 1 = x0 > rowEnd[0] + gap ? 0 : 1;
    rowEnd[row] = x0 + w;
    out[i] = { row, anchor, textX: anchor === 'start' ? x + 4 : anchor === 'end' ? x - 4 : x };
  }
  return out;
}

/**
 * Vertical positions for labels at the end of lines ("target 20",
 * "minimum 16"), pushed apart to at least `gap` pixels without leaving
 * `[top, bottom]`. Input order is kept.
 */
export function spreadLabels(ys: number[], gap: number, top: number, bottom: number): number[] {
  const order = ys.map((_, i) => i).sort((a, b) => ys[a] - ys[b]);
  const out = ys.slice();
  let prev = -Infinity;
  for (const i of order) {
    out[i] = Math.max(ys[i], prev + gap, top);
    prev = out[i];
  }
  // Pushed off the bottom: walk back up.
  let next = Infinity;
  for (let k = order.length - 1; k >= 0; k--) {
    const i = order[k];
    out[i] = Math.min(out[i], next - gap, bottom);
    next = out[i];
  }
  return out;
}
