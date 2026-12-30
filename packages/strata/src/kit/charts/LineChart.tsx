/**
 * A line, a step or a stacked area over any x: a capacity simulator, a
 * checkpoint calculator or eval curves as a kit figure.
 *
 * `TimeSeriesChart` stays as it is for its callers; this is its sibling for
 * the figures that tell a story:
 *
 *  - **x** is time, a linear number (steps, tokens, elapsed minutes) or a log
 *    span (an interval from a minute to a day);
 *  - **`curve="step"`** holds each value until the next sample, and
 *    **`stacked`** fills the data series as areas on top of each other
 *    (capacity: training, joining, billed while waiting);
 *  - **bands** draw a spread (a 95 % interval) at 15 % of the series colour,
 *    and the table lists it as "± n";
 *  - **markers** are events: a dotted vertical line, a pin and a label above
 *    the plot, in two rows so neighbours never collide;
 *  - **reference series** are labelled at their right end ("target 20",
 *    "minimum 16"), each with its own dash;
 *  - a **playhead** (`playhead` + `onPlayhead`) the parent drives, usually
 *    from a `Scrubber`; dragging on the plot moves it, and Enter moves it to
 *    the bucket the keyboard is on.
 *
 * The rules are `TimeSeriesChart`'s: a figure with a name, a generated
 * description and a table; the plot is one tab stop that the arrow keys
 * read; colour is never the only signal.
 */
import { useCallback, useId, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { ChartFrame, CHART_HEIGHT, type ChartHeight, type ChartStateProps } from './ChartFrame';
import { markerPath, seriesStyles, PALETTE_SLOTS, REFERENCE_STYLE, type SeriesStyle } from './model';
import { formatCompact, formatNumber, formatTimeTick, type ValueFormat } from './format';
import { linear, niceDomain, timeTicks } from './scale';
import {
  areaPath, invertScale, layoutMarkers, linearTicks, logScale, logTicks, nearestIndex, smoothPath, spreadLabels, thinTicks, stepIndex, stepPath,
} from './axis';
import {
  describeLineBucket, formatSeriesValue, summarizeLine, toneVar, xFormatter, xHead,
  type ChartMarker, type LineSeries, type LineX,
} from './lineModel';
import { Legend, LiveRegion, Tooltip, textWidth, tickLabelPlace, useSize, type LegendValue } from './parts';
import { usePlotCursor } from './usePlotCursor';
import { useAxisGroupWidth, useReportAxisWidth } from './axisColumn';

export interface LineChartProps extends ChartStateProps {
  /** The chart's name, shown as its heading and used in its generated summary and table. */
  title: string;
  /** One line under the title. The generated summary follows it. */
  description?: React.ReactNode;
  /** Keep the title for assistive technology only, where the surface already shows it (a dashboard panel). */
  hideTitle?: boolean;
  /** The heading level of the title, when it is shown. */
  as?: 'h2' | 'h3' | 'h4';
  /** The x axis: instants (`kind: 'time'`) or numbers on a `linear` or `log` scale, with an optional format and axis label. */
  x: LineX;
  /** One entry per line, each with a value per point in `x` order; `null` is a gap. A series can carry a band, points, marked indices or be a dashed `reference`. */
  series: LineSeries[];
  /** The span the x axis covers, when it is wider than the data (0 h to 10 h). */
  domain?: [number, number];
  /** A fixed value axis; marks outside it are clipped (a curve that runs off the top). */
  yDomain?: [number, number];
  /** Values in the tooltip, the table and the summary. */
  formatValue?: ValueFormat;
  /** Values on the axis. Defaults to a compact form of the same number. */
  formatAxis?: ValueFormat;
  /** Start the value axis at zero (the default). */
  zero?: boolean;
  /** `step` holds a value until the next sample (capacity); `smooth` is a monotone cubic. */
  curve?: 'linear' | 'smooth' | 'step';
  /** Fill the data series as areas stacked in series order (the first at the bottom). */
  stacked?: boolean;
  /** A wash under a single line. */
  area?: boolean;
  /** Events on the x axis. */
  markers?: ChartMarker[];
  /** Where the playhead is, in x units; `null` or omitted draws none. */
  playhead?: number | null;
  /** Makes the playhead movable from the plot: drag, or Enter on a bucket. */
  onPlayhead?: (x: number) => void;
  /** The plot's height: `sm`, `md` (default) or `lg` from the chart height tokens, or `fill` to take the container's height. */
  height?: ChartHeight;
  /** The generated facts under the title. On by default; off where the description already states them. */
  showFacts?: boolean;
  className?: string;
  /** Draw the app's `actions` menu in this element instead (a dashboard panel's header). */
  toggleHost?: HTMLElement | null;
  /** One figure per series id, right-aligned in a list legend. */
  legendValues?: Record<string, LegendValue>;
  /** Internal: the sparkline's bare drawing. */
  variant?: 'full' | 'spark';
  /**
   * The minimum width of the value-axis labels' column, in px, as on
   * `TimeSeriesChart`. Charts stacked over one axis pass the same number so
   * their plots start at the same x.
   */
  yAxisWidth?: number;
  /** Internal: what heads a sparkline's frame. */
  lead?: React.ReactNode;
  /** Internal: a sparkline's value beside its drawing. */
  trail?: React.ReactNode;
  /** Internal: a sparkline drawn in one row with its lead and value. */
  inline?: boolean;
}

/** Each reference line has its own dash, so "target" and "minimum" differ without colour. */
const REFERENCE_DASHES = ['5 4', '2 3', '9 3 2 3'];

/** The palette or the tone, the reference dash in order. */
export function lineStyles(series: LineSeries[]): SeriesStyle[] {
  const base = seriesStyles(series);
  let ref = 0;
  return series.map((s, i) => {
    if (s.reference) return { ...REFERENCE_STYLE, dash: REFERENCE_DASHES[ref++ % REFERENCE_DASHES.length] };
    if (s.tone) return { ...base[i], color: toneVar(s.tone) };
    if (s.slot != null && s.slot >= 1 && s.slot <= PALETTE_SLOTS) {
      const k = Math.floor(s.slot) - 1;
      return { ...seriesStyles(Array.from({ length: PALETTE_SLOTS }, () => ({})))[k] };
    }
    return base[i];
  });
}

function fin(v: number | null | undefined): v is number {
  return v != null && Number.isFinite(v);
}

/** The pixel x a step's last value holds to: one median bucket on. */
function bucketWidth(xs: number[]): number {
  const d = xs.slice(1).map((v, i) => v - xs[i]).filter((v) => v > 0).sort((a, b) => a - b);
  return d[Math.floor(d.length / 2)] ?? 0;
}

interface Pt { i: number; x: number; y: number }

/** The dash of a still-running stretch (`pendingFrom`), and how much it fades. */
const PENDING_DASH = '3 3';
const PENDING_OPACITY = 0.55;

/**
 * Splits a run at `from`: the finished part, and the pending part starting at
 * the last finished point so the dashed stretch joins the solid one.
 */
function splitPending<T extends { i: number } | number>(run: T[], from: number | undefined): { done: T[]; pending: T[] } {
  if (from == null) return { done: run, pending: [] };
  const at = (p: T) => (typeof p === 'number' ? p : p.i);
  const k = run.findIndex((p) => at(p) >= from);
  if (k < 0) return { done: run, pending: [] };
  return { done: run.slice(0, k), pending: run.slice(Math.max(0, k - 1)) };
}

export function LineChart({
  title, actions, description, hideTitle, as, x, series, domain, yDomain,
  formatValue = formatNumber, formatAxis = formatCompact, zero = true, curve = 'linear', stacked = false, area = false,
  markers = [], playhead, onPlayhead, height = 'md', showFacts, className, toggleHost, legendValues,
  variant = 'full', lead, trail, inline = false, loading, error, onRetry, emptyMessage, ariaDescription, yAxisWidth = 0,
}: LineChartProps) {
  const spark = variant === 'spark';
  const step = curve === 'step';
  const uid = useId().replace(/:/g, '');
  const n = x.values.length;
  const groupAxisW = useAxisGroupWidth();
  const styles = useMemo(() => lineStyles(series), [series]);
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const visible = useMemo(() => series.filter((s) => !hidden.has(s.id)), [series, hidden]);
  const summary = useMemo(
    () => summarizeLine({ title, x, series, markers, formatValue, stacked }),
    [title, x, series, markers, formatValue, stacked],
  );
  const empty = n === 0 || !series.some((s) => !s.reference && s.values.some(fin));
  const fx = useMemo(() => xFormatter(x), [x]);
  const fxShort = useMemo(() => xFormatter(x, false), [x]);

  const [boxRef, { width: W, height: H }] = useSize({ width: spark ? 120 : 640, height: spark ? 30 : 176 });

  const describe = useCallback(
    (i: number) => describeLineBucket(x, i, visible, markers, step, formatValue),
    [x, visible, markers, step, formatValue],
  );
  const activate = useCallback((i: number) => { onPlayhead?.(x.values[i]); }, [onPlayhead, x]);
  const plot = usePlotCursor(n, describe, { onActivate: onPlayhead ? activate : undefined });
  const active = plot.active;

  const [announce, setAnnounce] = useState('');
  const toggle = (id: string) => {
    const next = new Set(hidden);
    if (next.has(id)) next.delete(id);
    else {
      const left = series.filter((s) => !s.reference && !next.has(s.id) && s.id !== id).length;
      if (left === 0) { setAnnounce('At least one series stays visible.'); return; }
      next.add(id);
    }
    setHidden(next);
    const s = series.find((v) => v.id === id);
    setAnnounce(`${s?.label ?? 'Series'} ${next.has(id) ? 'hidden' : 'shown'}.`);
  };

  // ---- the stack ------------------------------------------------------------
  const stack = useMemo(() => {
    if (!stacked) return null;
    const base = new Array<number>(n).fill(0);
    return visible.filter((s) => !s.reference).map((s) => {
      const lower = base.slice();
      s.values.forEach((v, i) => { if (i < n && fin(v)) base[i] += v; });
      return { s, lower, upper: base.slice() };
    });
  }, [stacked, visible, n]);

  // ---- geometry -------------------------------------------------------------
  const geo = useMemo(() => {
    const vals: number[] = [];
    for (const s of visible) {
      for (const v of s.values) if (fin(v)) vals.push(v);
      if (s.band) for (const v of [...s.band.lower, ...s.band.upper]) if (fin(v)) vals.push(v);
    }
    if (stack) for (const st of stack) for (const v of st.upper) vals.push(v);
    const lo = vals.length ? Math.min(...vals) : 0;
    const hi = vals.length ? Math.max(...vals) : 1;
    const refs = visible.filter((s) => s.reference);
    const showEnds = !spark && W >= 360;
    const endLabels = showEnds ? refs.filter((s) => s.endLabel !== '').map((s) => s.endLabel ?? s.label) : [];
    const xLabel = !spark && x.kind !== 'time' && x.label ? x.label : '';

    const padT = spark ? 4 : markers.length ? 34 : 8;
    const padB = spark ? 4 : xLabel ? 38 : 24;
    const tickCount = spark ? 2 : Math.max(2, Math.min(5, Math.floor((H - padT - padB) / 36)));
    let dom: { min: number; max: number; ticks: number[] };
    if (yDomain) dom = { min: yDomain[0], max: yDomain[1], ticks: spark ? [] : linearTicks(yDomain[0], yDomain[1], Math.max(3, tickCount)) };
    else if (spark) {
      const pad = (hi - lo) * 0.08;
      dom = { min: lo === hi ? lo - 1 : lo - pad, max: lo === hi ? hi + 1 : hi + pad, ticks: [] };
    } else dom = niceDomain(lo, hi, tickCount, zero);
    const axisLabels = dom.ticks.map((t) => formatAxis(t));
    // The column is the widest label (or the group's), no 24 px floor, so labels sit on the content edge.
    const labelW = spark ? 0 : Math.max(0, ...axisLabels.map(textWidth));
    const padL = spark ? 3 : Math.max(yAxisWidth, labelW, groupAxisW) + 10;
    // With no end labels the plot — series and gridlines — ends on the
    // content edge (0).
    // The last x tick label is anchored inside the drawing by `tickLabelPlace`.
    const padR = spark ? 4 : endLabels.length ? Math.max(...endLabels.map((l) => textWidth(clip(l)))) + 14 : 0;
    const y = linear([dom.min, dom.max], [H - padB, padT]);

    const xv = x.values;
    const first = xv[0] ?? 0;
    const last = xv[n - 1] ?? first;
    const extra = step ? bucketWidth(xv) : 0;
    let d0 = domain?.[0] ?? first;
    let d1 = domain?.[1] ?? last + extra;
    if (!(d1 > d0)) { d0 = first - (x.kind === 'time' ? 43_200_000 : 1); d1 = first + (x.kind === 'time' ? 43_200_000 : 1); }
    if (x.kind === 'log' && !(d0 > 0)) d0 = Math.min(...xv.filter((v) => v > 0), d1 / 10);
    const range: [number, number] = [padL, W - padR];
    const xs = x.kind === 'log' ? logScale([d0, d1], range) : linear([d0, d1], range);
    const room = Math.max(2, Math.floor((W - padL - padR) / (x.kind === 'time' ? 84 : 64)));
    let xTicks: { ticks: number[]; label: (v: number) => string } = { ticks: [], label: fxShort };
    if (!spark) {
      if (x.kind === 'time') {
        const tt = timeTicks(d0, d1, room, x.timeZone);
        xTicks = { ticks: tt.ticks, label: (v) => formatTimeTick(v, tt.step, x.timeZone) };
      } else {
        const ticks = x.ticks ? thinTicks(x.ticks, room) : (x.kind === 'log' ? logTicks(d0, d1, room) : linearTicks(d0, d1, room));
        xTicks = { ticks: ticks.filter((t) => t >= d0 - 1e-9 && t <= d1 + 1e-9), label: fxShort };
      }
    }
    return { dom, axisLabels, labelW, padL, padR, padT, padB, y, xs, d0, d1, xTicks, xLabel, endLabels, showEnds };
  }, [visible, stack, spark, W, H, x, n, markers.length, yDomain, zero, formatAxis, domain, step, fxShort, yAxisWidth, groupAxisW]);
  useReportAxisWidth(geo.labelW);

  const pts = useMemo(() => x.values.map((v) => geo.xs(v)), [x, geo]);
  const endX = step ? geo.xs(Math.min(geo.d1, (x.values[n - 1] ?? 0) + bucketWidth(x.values))) : undefined;
  const plotL = geo.padL;
  const plotR = W - geo.padR;
  const top = geo.padT;
  const floor = H - geo.padB;

  // ---- the pointer ----------------------------------------------------------
  const dragging = useRef(false);
  const indexAt = (px: number) => {
    const v = invertScale(x.kind === 'log' ? 'log' : 'linear', [geo.d0, geo.d1], [plotL, plotR], px);
    return step ? stepIndex(x.values, v) : nearestIndex(x.values, v);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    if (px < plotL - 8 || px > plotR + 8 || n === 0) { plot.setHover(null); return; }
    const i = indexAt(px);
    plot.setHover(i);
    if (dragging.current && onPlayhead && i >= 0) onPlayhead(x.values[i]);
  };
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!onPlayhead || e.button !== 0 || n === 0) return;
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    if (px < plotL - 8 || px > plotR + 8) return;
    dragging.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const i = indexAt(px);
    if (i >= 0) onPlayhead(x.values[i]);
  };
  const onPointerUp = () => { dragging.current = false; };

  // ---- the marks ------------------------------------------------------------
  const segments = (vals: (number | null)[], connect: boolean): Pt[][] => {
    const segs: Pt[][] = [];
    let cur: Pt[] = [];
    vals.forEach((v, i) => {
      if (i >= n) return;
      if (!fin(v)) { if (!connect && cur.length) { segs.push(cur); cur = []; } return; }
      cur.push({ i, x: pts[i], y: geo.y(v) });
    });
    if (cur.length) segs.push(cur);
    return segs;
  };
  const lineD = (seg: Pt[], isLast: boolean) => (step
    ? stepPath(seg, isLast && seg[seg.length - 1].i === n - 1 ? endX : undefined)
    : curve === 'smooth' ? smoothPath(seg) : seg.map((p, j) => `${j ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(''));

  const lines = visible.map((s) => {
    const st = styles[series.indexOf(s)];
    const constant = s.reference && (() => {
      const f = s.values.filter(fin);
      return f.length > 0 && f.every((v) => v === f[0]) ? f[0] : null;
    })();
    return { s, st, segs: segments(s.values, !!s.connect), constant: constant == null || constant === false ? null : constant };
  });

  const bands = visible.filter((s) => s.band).map((s) => {
    const st = styles[series.indexOf(s)];
    const b = s.band!;
    const runs: number[][] = [];
    let cur: number[] = [];
    for (let i = 0; i < n; i++) {
      if (fin(b.lower[i]) && fin(b.upper[i])) cur.push(i);
      else if (!s.connect && cur.length) { runs.push(cur); cur = []; }
    }
    if (cur.length) runs.push(cur);
    return { s, st, runs };
  });

  const placed = layoutMarkers(
    markers.map((m) => ({ x: geo.xs(m.x), width: textWidth(m.label) - 2 })),
    plotL - 4, W - 4,
  );
  const endYs = spreadLabels(
    lines.filter((l) => l.s.reference && l.s.endLabel !== '' && geo.showEnds).map((l) => {
      const v = l.constant ?? (l.s.values.filter(fin).slice(-1)[0] ?? geo.dom.min);
      return geo.y(v);
    }),
    13, top, floor,
  );

  const playX = playhead != null && playhead >= geo.d0 && playhead <= geo.d1 ? geo.xs(playhead) : null;
  const baseY = geo.y(Math.max(geo.dom.min, Math.min(0, geo.dom.max)));
  const clipId = `${uid}-clip`;
  const hintId = `${uid}-hint`;
  const heightStyle = height === 'fill' ? undefined : spark ? '1.875rem' : CHART_HEIGHT[height];
  const dataLines = lines.filter((l) => !l.s.reference);

  const drawing = (
    <div ref={boxRef} className={`relative ${spark && inline ? 'w-[5.25rem] sm:w-[7.5rem]' : 'w-full'} ${height === 'fill' ? 'h-full min-h-[7rem]' : ''}`} style={heightStyle ? { height: heightStyle } : undefined}>
      <div
        tabIndex={0}
        role="img"
        aria-label={`${title}, chart${playhead != null ? `. Playhead at ${fx(playhead)}` : ''}`}
        aria-describedby={hintId}
        onKeyDown={plot.onKeyDown}
        onBlur={plot.onBlur}
        onPointerMove={onPointerMove}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={() => { if (!dragging.current) plot.setHover(null); }}
        className={`absolute inset-0 rounded-sm ${onPlayhead ? 'cursor-crosshair touch-none' : ''}`}
        data-line-chart
      >
        <svg width={W} height={H} aria-hidden className="block overflow-visible" focusable="false">
          <defs>
            {/* the plot, with room for a ring or a point on its edge */}
            <clipPath id={clipId}><rect x={plotL - 6} y={top - 6} width={Math.max(0, plotR - plotL + 12)} height={Math.max(0, floor - top + 6)} /></clipPath>
          </defs>

          {/* gridlines, the zero line a step stronger, and the value labels */}
          {geo.dom.ticks.map((t, k) => (
            <g key={`y${k}`}>
              {/* Gridlines stop where the series stop, not at the drawing's
                  edge past the last sample. */}
              <line
                x1={plotL} x2={plotR} y1={Math.round(geo.y(t)) + 0.5} y2={Math.round(geo.y(t)) + 0.5}
                style={{ stroke: t === 0 ? 'var(--border-strong)' : 'var(--border-subtle)' }} strokeWidth={1}
              />
              <text x={plotL - 8} y={geo.y(t)} dy="0.32em" textAnchor="end" className="text-xs tabular-nums" style={{ fill: 'var(--fg-muted)' }}>
                {geo.axisLabels[k]}
              </text>
            </g>
          ))}
          {geo.xTicks.ticks.map((t, k) => {
            const px = geo.xs(t);
            // Centred on its point, shifted only as far as staying inside
            // the drawing takes, so an end label never sits its half-width
            // off its point.
            const { x: lx, anchor } = tickLabelPlace(px, geo.xTicks.label(t), W, geo.padL);
            return (
              <text key={`x${k}`} x={lx} y={floor + 18} textAnchor={anchor} className="text-xs tabular-nums" style={{ fill: 'var(--fg-muted)' }}>
                {geo.xTicks.label(t)}
              </text>
            );
          })}
          {geo.xLabel && (
            <text x={plotR} y={floor + 33} textAnchor="end" className="text-xs" style={{ fill: 'var(--fg-muted)' }}>{geo.xLabel}</text>
          )}

          <g clipPath={`url(#${clipId})`}>
            {/* bands, under everything they describe */}
            {bands.map(({ s, st, runs }) => runs.flatMap((whole, k) => {
              const { done, pending } = splitPending(whole, stack ? undefined : s.pendingFrom);
              const parts = [{ run: done, alpha: 0.15, late: false }, { run: pending, alpha: 0.07, late: true }]
                .filter((p) => p.run.length > (p.late ? 1 : 0));
              return parts.map(({ run, alpha, late }, j) => (
                <path
                  key={`b-${s.id}-${k}-${j}`}
                  data-band={s.id}
                  data-band-pending={late ? s.id : undefined}
                  d={areaPath(run.map((i) => pts[i]), run.map((i) => geo.y(s.band!.lower[i] as number)), run.map((i) => geo.y(s.band!.upper[i] as number)), step, step && run[run.length - 1] === n - 1 ? endX : undefined)}
                  style={{ fill: st.color }} fillOpacity={alpha}
                />
              ));
            }))}

            {/* the stack: parts of one quantity, first at the bottom, parted by a surface hairline */}
            {stack?.map(({ s, lower, upper }) => {
              const st = styles[series.indexOf(s)];
              return (
                <path
                  key={`s-${s.id}`}
                  data-stack={s.id}
                  d={areaPath(pts, lower.map((v) => geo.y(v)), upper.map((v) => geo.y(v)), step, endX)}
                  className="chart-mark" style={{ ['--chart-mark' as string]: st.color, stroke: 'var(--bg-surface)' }}
                  strokeWidth={1} shapeRendering="crispEdges"
                />
              );
            })}

            {/* the wash under a single line */}
            {!stack && area && dataLines.length === 1 && dataLines[0].segs.map((seg, k) => (
              <path
                key={`a-${k}`}
                d={step
                  ? areaPath(seg.map((p) => p.x), seg.map(() => baseY), seg.map((p) => p.y), true, seg[seg.length - 1].i === n - 1 ? endX : undefined)
                  : `M${seg[0].x},${baseY}${seg.map((p) => `L${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('')}L${seg[seg.length - 1].x},${baseY}Z`}
                style={{ fill: dataLines[0].st.color }} fillOpacity={0.1}
              />
            ))}

            {/* lines (a stacked part is its area; references always draw) */}
            {lines.map(({ s, st, segs, constant }) => {
              if (stack && !s.reference) return null;
              if (constant != null) {
                const yy = Math.round(geo.y(constant)) + 0.5;
                return <line key={`r-${s.id}`} data-reference={s.id} x1={plotL} x2={plotR} y1={yy} y2={yy} className="chart-line" style={{ ['--chart-mark' as string]: st.color }} strokeWidth={st.width} strokeDasharray={st.dash || undefined} />;
              }
              return segs.flatMap((whole, k) => {
                const { done, pending } = splitPending(whole, s.reference ? undefined : s.pendingFrom);
                const isLast = k === segs.length - 1;
                const out = [];
                if (done.length === 1 && !step && pending.length === 0) {
                  out.push(<circle key={`${s.id}-${k}`} cx={done[0].x} cy={done[0].y} r={2} style={{ fill: st.color }} />);
                } else if (done.length > 1) {
                  out.push(
                    <path
                      key={`${s.id}-${k}`}
                      d={lineD(done, isLast && pending.length === 0)}
                      fill="none" className="chart-line" style={{ ['--chart-mark' as string]: st.color }} strokeWidth={spark ? 1.6 : st.width}
                      strokeDasharray={(!spark && st.dash) || undefined} strokeLinejoin="round" strokeLinecap={step ? 'butt' : 'round'}
                    />,
                  );
                }
                if (pending.length > 1) {
                  out.push(
                    <path
                      key={`${s.id}-${k}-pending`}
                      data-pending={s.id}
                      d={lineD(pending, isLast)}
                      fill="none" className="chart-line" style={{ ['--chart-mark' as string]: st.color }} strokeWidth={spark ? 1.6 : st.width}
                      strokeOpacity={PENDING_OPACITY} strokeDasharray={PENDING_DASH} strokeLinejoin="round" strokeLinecap="butt"
                    />,
                  );
                }
                return out;
              });
            })}

            {/* points at every value, rings at the chosen ones */}
            {lines.map(({ s, st, segs }) => {
              if (s.reference || (stack && !s.reference)) return null;
              const marked = new Set(s.marked ?? []);
              const all = segs.flat();
              const pend = (i: number) => s.pendingFrom != null && i >= s.pendingFrom;
              return (
                <g key={`p-${s.id}`}>
                  {s.points && all.filter((p) => !marked.has(p.i) && !pend(p.i)).map((p) => (
                    <circle key={p.i} cx={p.x} cy={p.y} r={spark ? 1.8 : 2.75} style={{ fill: st.color }} />
                  ))}
                  {/* a pending value: a faded open dot, never a chosen ring */}
                  {all.filter((p) => pend(p.i)).map((p) => (
                    <circle key={`q${p.i}`} data-pending-point={`${s.id}:${p.i}`} cx={p.x} cy={p.y} r={spark ? 2.2 : 3.5} style={{ fill: 'var(--bg-surface)', stroke: st.color }} strokeOpacity={PENDING_OPACITY + 0.15} strokeWidth={1.5} strokeDasharray="2 1.6" />
                  ))}
                  {all.filter((p) => marked.has(p.i) && !pend(p.i)).map((p) => (
                    <circle key={`m${p.i}`} data-ring={`${s.id}:${p.i}`} cx={p.x} cy={p.y} r={spark ? 3 : 4.5} style={{ fill: 'var(--bg-surface)', stroke: st.color }} strokeWidth={2} />
                  ))}
                </g>
              );
            })}
          </g>

          {/* the spread at a sparkline's end: a whisker in ink */}
          {spark && dataLines.map(({ s, segs }) => {
            const lastPt = segs[segs.length - 1]?.[segs[segs.length - 1].length - 1];
            const lo = lastPt ? s.band?.lower[lastPt.i] : null;
            const hiV = lastPt ? s.band?.upper[lastPt.i] : null;
            if (!lastPt || !fin(lo) || !fin(hiV)) return null;
            return <line key={`w-${s.id}`} data-whisker={s.id} x1={lastPt.x} x2={lastPt.x} y1={geo.y(hiV)} y2={geo.y(lo)} style={{ stroke: 'var(--fg)' }} strokeWidth={1.4} />;
          })}

          {/* end labels for the reference lines */}
          {geo.showEnds && lines.filter((l) => l.s.reference && l.s.endLabel !== '').map((l, k) => (
            <text key={`e-${l.s.id}`} x={plotR + 8} y={endYs[k]} dy="0.32em" className="text-xs tabular-nums" style={{ fill: 'var(--fg-muted)' }}>
              {clip(l.s.endLabel ?? l.s.label)}
            </text>
          ))}

          {/* events: a dotted line, a pin a few pixels under the label, and the
              label above. Labels draw after every line and pin, on a surface
              halo, so a second-row label crossing a neighbour's line stays legible. */}
          {!spark && (() => {
            const shown = markers.map((m, k) => {
              const mx = geo.xs(m.x);
              if (mx < plotL - 0.5 || mx > plotR + 0.5) return null;
              const p = placed[k];
              return { m, k, mx, p, ly: p.row === 0 ? 12 : 25, ink: m.tone ? toneVar(m.tone) : 'var(--fg)' };
            }).filter((v) => v != null);
            return (
              <g>
                {shown.map(({ m, k, mx, ly, ink }) => (
                  <g key={`mk-${k}`} data-marker={m.label}>
                    <line x1={mx} x2={mx} y1={ly + 6} y2={floor} style={{ stroke: ink }} strokeOpacity={0.45} strokeDasharray="1 2" />
                    <circle cx={mx} cy={ly + 6} r={2.2} style={{ fill: ink }} />
                  </g>
                ))}
                {shown.map(({ m, k, p, ly, ink }) => (
                  <text
                    key={`ml-${k}`} x={p.textX} y={ly} textAnchor={p.anchor} className="text-xs tabular-nums"
                    style={{ fill: m.tone ? ink : 'var(--fg)', stroke: 'var(--bg-surface)' }} strokeWidth={4} strokeLinejoin="round" paintOrder="stroke"
                  >{m.label}</text>
                ))}
              </g>
            );
          })()}

          {/* the playhead */}
          {playX != null && !spark && (
            <g data-playhead>
              <line x1={playX} x2={playX} y1={top - 2} y2={floor} style={{ stroke: 'var(--fg)' }} strokeWidth={1.5} />
              <path d={`M${(playX - 5).toFixed(1)},${floor + 1}L${(playX + 5).toFixed(1)},${floor + 1}L${playX.toFixed(1)},${floor - 6}Z`} style={{ fill: 'var(--fg)' }} />
            </g>
          )}

          {/* the reading: a crosshair and the focused values' markers */}
          {active != null && pts[active] != null && !spark && (
            <g>
              <line x1={pts[active]} x2={pts[active]} y1={top} y2={floor} style={{ stroke: 'var(--fill-strong)' }} strokeWidth={1} />
              {visible.map((s) => {
                const st = styles[series.indexOf(s)];
                let v = s.values[active];
                if (!fin(v)) return null;
                if (stack && !s.reference) v = stack.find((p) => p.s === s)?.upper[active] ?? v;
                return (
                  <path
                    key={`c-${s.id}`}
                    d={markerPath(st.marker, pts[active], geo.y(v), s.reference ? 3 : 4.5)}
                    style={{ fill: st.color, stroke: 'var(--bg-surface)' }} strokeWidth={2} paintOrder="stroke"
                  />
                );
              })}
            </g>
          )}
        </svg>
      </div>
      {active != null && !spark && pts[active] != null && (
        <Tooltip
          anchorX={pts[active]}
          boxWidth={W}
          top={top}
          heading={fx(x.values[active])}
          rows={visible.map((s) => ({
            id: s.id, label: s.label, kind: stack && !s.reference ? 'bar' as const : 'line' as const, style: styles[series.indexOf(s)],
            value: formatSeriesValue(s, active, formatValue),
          }))}
          footer={stack && stack.length > 1 ? formatValue(stack[stack.length - 1].upper[active]) : undefined}
        />
      )}
      <span id={hintId} className="sr-only">
        Left and right arrow keys move between points; Home and End jump to the first and last; Escape hides the values.
        {onPlayhead ? ' Enter moves the playhead to the point.' : ''}
      </span>
    </div>
  );

  // References with an end label are named on the plot, not again below.
  const keyed = spark ? [] : series.filter((s) => !(s.reference && geo.showEnds && s.endLabel !== ''));
  const showLegend = keyed.length > 1 || keyed.some((s) => s.reference) || (!!legendValues && keyed.length > 0);
  return (
    <ChartFrame
      title={title}
      actions={actions}
      description={description}
      hideTitle={hideTitle || spark}
      as={as}
      summary={summary}
      toggleHost={toggleHost}
      showFacts={showFacts}
      compact={spark}
      inline={spark && inline}
      lead={lead}
      trail={trail}
      fill={height === 'fill'}
      className={className}
      empty={empty}
      loading={loading}
      error={error}
      onRetry={onRetry}
      emptyMessage={emptyMessage}
      ariaDescription={ariaDescription}
      table={(id) => (
        <LineTable id={id} title={title} x={x} series={series} markers={markers} step={step} formatValue={formatValue} maxHeight={spark ? '12rem' : height === 'fill' ? '100%' : 'max(15rem, var(--chart-h-md))'} />
      )}
      legend={showLegend ? (
        <Legend
          series={keyed}
          styles={keyed.map((s) => styles[series.indexOf(s)])}
          kind={stacked ? 'bar' : 'line'}
          hidden={hidden}
          onToggle={series.filter((s) => !s.reference).length > 1 ? toggle : undefined}
          values={legendValues}
        />
      ) : undefined}
      live={<LiveRegion text={announce || plot.live} />}
    >
      {drawing}
    </ChartFrame>
  );
}

function clip(s: string, n = 22): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

/**
 * The same numbers as a table: a row per x, a column per series with its
 * spread as "± n", and the events listed after, each at its x.
 */
export function LineTable({ id, title, x, series, markers, step, formatValue }: {
  id: string;
  title: string;
  x: LineX;
  series: LineSeries[];
  markers: ChartMarker[];
  step: boolean;
  formatValue: ValueFormat;
  /** Ignored: the table is visually hidden. */
  maxHeight?: string;
}) {
  const fx = xFormatter(x);
  const cell = 'h-8 px-3 align-middle';
  const withEvents = markers.length > 0;
  const eventsAt = (i: number) => {
    const xs = x.values;
    const lo = step ? xs[i] : i > 0 ? (xs[i - 1] + xs[i]) / 2 : -Infinity;
    const hi = i + 1 < xs.length ? (step ? xs[i + 1] : (xs[i] + xs[i + 1]) / 2) : Infinity;
    return markers.filter((m) => m.x >= lo && m.x < hi).map((m) => m.label).join(', ');
  };
  return (
    // Read by screen readers only (the frame hides it): no scroll box, no focus stop.
    <div id={id}>
      <table className="w-full border-collapse text-left text-xs">
        <caption className="sr-only">{title}</caption>
        <thead className="sticky top-0 bg-panel">
          <tr className="border-b border-edge">
            <th scope="col" className={`${cell} font-medium text-ink-muted`}>{xHead(x)}</th>
            {series.map((s) => <th key={s.id} scope="col" className={`${cell} text-right font-medium text-ink-muted`}>{s.label}</th>)}
            {withEvents && <th scope="col" className={`${cell} font-medium text-ink-muted`}>Events</th>}
          </tr>
        </thead>
        <tbody>
          {x.values.map((xv, i) => (
            <tr key={i} className="border-b border-edge last:border-b-0">
              <th scope="row" className={`${cell} font-normal text-ink whitespace-nowrap tabular-nums`}>{fx(xv)}</th>
              {series.map((s) => (
                <td key={s.id} className={`${cell} text-right tabular-nums text-ink`}>
                  {s.values[i] == null ? <span className="text-ink-faint">—</span> : formatSeriesValue(s, i, formatValue)}
                </td>
              ))}
              {withEvents && <td className={`${cell} text-ink`}>{eventsAt(i)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
