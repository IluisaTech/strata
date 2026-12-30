/**
 * A line over time, and the kit's sparkline, which is the same
 * drawing with the chrome taken away.
 *
 * Quiet by construction: hairline gridlines in the edge token, no axis lines,
 * no chart border, axis text in the muted ink at the kit's small step with
 * tabular figures. Each series is a colour **and** a dash **and** a marker
 * shape, and the legend shows all three; with up to four series and the room
 * to do it, the series are named at the end of their own line instead.
 */
import { useCallback, useId, useMemo, useState } from 'react';
import { ChartFrame, CHART_HEIGHT, type ChartHeight, type ChartStateProps } from './ChartFrame';
import {
  describeBucket, markerPath, seriesStyles, summarize,
  type ChartSeries, type ChartX,
} from './model';
import {
  formatCompact, formatNumber, formatTimeTick, formatInstant,
  type TimeGranularity, type ValueFormat,
} from './format';
import { binaryStep, linear, niceDomain, niceStep, timeTicks } from './scale';
import { smoothPath } from './axis';
import { ChartTable, Legend, LiveRegion, Tooltip, textWidth, tickLabelPlace, useSize, type LegendValue } from './parts';
import { usePlotCursor } from './usePlotCursor';
import { useAxisGroupWidth, useReportAxisWidth } from './axisColumn';
import { granularityFor } from './model';
import { LineChart } from './LineChart';
import { formatWithBand, type LineSeries, type LineX, type SeriesBand } from './lineModel';

export interface TimeSeriesChartProps extends ChartStateProps {
  title: string;
  description?: React.ReactNode;
  hideTitle?: boolean;
  as?: 'h2' | 'h3' | 'h4';
  /** Bucket instants, ms since the epoch, ascending. */
  x: number[];
  series: ChartSeries[];
  /** The zone ticks and labels are written in. Omitted, the viewer's own. */
  timeZone?: string;
  granularity?: TimeGranularity;
  /** The whole span the axis covers, when it is wider than the data (a dashboard's range). */
  domain?: [number, number];
  /** Values in the tooltip, the table and the summary. */
  formatValue?: ValueFormat;
  /** Values on the axis. Defaults to a compact form of the same number. */
  formatAxis?: ValueFormat;
  /** `binary` steps the axis in powers of two of 1024 — for bytes. */
  ticks?: 'decimal' | 'binary';
  /** A wash under a single line. */
  area?: boolean;
  height?: ChartHeight;
  /** The generated facts under the title. Off where the caller's description already states them. */
  showFacts?: boolean;
  className?: string;
  /** Draw the app's `actions` menu in the host's header instead (a dashboard panel). */
  toggleHost?: HTMLElement | null;
  /**
   * `linear` (default) joins the points with straight segments. `smooth`
   * draws each line as a monotone cubic through its points: it never
   * overshoots a value the data does not have, so a smooth line still reads
   * true at every bucket.
   */
  curve?: 'linear' | 'smooth';
  /**
   * `minimal` (a small chart in a titled `Surface`): no value axis and no
   * gridlines, one hairline at the floor and the first and last time under
   * it. The values are in the legend, the tooltip and the table.
   */
  axes?: 'full' | 'minimal';
  /** One figure per series id, right-aligned in a list legend ("P50 1.2 s"). */
  legendValues?: Record<string, LegendValue>;
  /** Start the value axis at zero (the default). `false` fits the data — a percentage near 100. */
  zero?: boolean;
  /**
   * The minimum width of the value-axis labels' column, in px. Charts
   * stacked over one time axis pass the same number so their plots start at
   * the same x; otherwise each sizes its column from its own labels, and
   * "1.2K" and "40" put the plots 14 px apart.
   */
  yAxisWidth?: number;
  /**
   * The index of the first bucket still filling (the current hour). From
   * there the line is drawn dashed and lighter with no wash under it, the
   * tooltip says "(in progress)", and the summary's peak and "Latest" read
   * only the complete buckets before it.
   */
  partialFrom?: number;
  /** Internal: the sparkline's bare drawing. */
  variant?: 'full' | 'spark';
  /** Internal: what heads a sparkline's frame. */
  lead?: React.ReactNode;
}

interface Point { i: number; x: number; y: number }

export function TimeSeriesChart({
  title, actions, description, hideTitle, as, x, series, timeZone, granularity, domain,
  formatValue = formatNumber, formatAxis = formatCompact, area = false, height = 'md', showFacts, ticks = 'decimal',
  className, variant = 'full', lead, toggleHost, loading, error, onRetry, emptyMessage, ariaDescription,
  curve = 'linear', axes = 'full', legendValues, zero = true, yAxisWidth = 0, partialFrom,
}: TimeSeriesChartProps) {
  const spark = variant === 'spark';
  const minimal = axes === 'minimal' && !spark;
  const groupAxisW = useAxisGroupWidth();
  const uid = useId().replace(/:/g, '');
  const chartX: ChartX = useMemo(() => ({ kind: 'time', values: x, timeZone, granularity }), [x, timeZone, granularity]);
  const gran = granularityFor(chartX);
  const styles = useMemo(() => seriesStyles(series), [series]);
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const visible = series.filter((s) => !hidden.has(s.id));
  // The description reads numbers the way the axis does ("Peak 134K"); the
  // table and the tooltip carry every digit.
  const cut = partialFrom != null && partialFrom >= 0 && partialFrom < x.length ? partialFrom : Infinity;
  const summary = useMemo(
    () => summarize({ title, x: chartX, series, formatValue: formatAxis, partialFrom: Number.isFinite(cut) ? cut : undefined }),
    [title, chartX, series, formatAxis, cut],
  );
  const empty = x.length === 0 || !series.some((s) => !s.reference && s.values.some((v) => v != null && Number.isFinite(v)));

  const [boxRef, { width: W, height: H }] = useSize({ width: 640, height: spark ? 36 : 176 });

  const describe = useCallback((i: number) => describeBucket(chartX, i, visible, formatValue), [chartX, visible, formatValue]);
  const plot = usePlotCursor(x.length, describe);
  const active = plot.active;

  const [announce, setAnnounce] = useState('');
  const toggle = (id: string) => {
    const next = new Set(hidden);
    if (next.has(id)) next.delete(id);
    else {
      const dataLeft = series.filter((s) => !s.reference && !next.has(s.id) && s.id !== id).length;
      if (dataLeft === 0) { setAnnounce('At least one series stays visible.'); return; }
      next.add(id);
    }
    setHidden(next);
    const s = series.find((v) => v.id === id);
    setAnnounce(`${s?.label ?? 'Series'} ${next.has(id) ? 'hidden' : 'shown'}.`);
  };

  // ---- geometry -----------------------------------------------------------
  const geo = useMemo(() => {
    const finite = visible.flatMap((s) => s.values.filter((v): v is number => v != null && Number.isFinite(v)));
    const lo = finite.length ? Math.min(...finite) : 0;
    const hi = finite.length ? Math.max(...finite) : 1;
    const padT = spark ? 4 : 8;
    const padB = spark ? 4 : minimal ? 22 : 24;
    const tickCount = spark ? 2 : Math.max(2, Math.min(5, Math.floor((H - padT - padB) / 36)));
    const fitted = spark || (minimal && !zero);
    const nice = niceDomain(lo, hi, tickCount, zero, ticks === 'binary' ? binaryStep : niceStep);
    const dom = fitted
      ? (() => {
        const pad = spark ? 0 : (hi - lo) * 0.1;
        return { min: lo === hi ? lo - 1 : lo - pad, max: lo === hi ? hi + 1 : hi + pad, ticks: [] as number[], step: 1 };
      })()
      : minimal ? { ...nice, ticks: [] as number[] } : nice;
    const axisLabels = dom.ticks.map(formatAxis);
    // The column is the widest label (or the group's), with no floor.
    const axisW = spark || minimal ? 0 : Math.max(0, ...axisLabels.map(textWidth));
    const padL = spark ? 3 : minimal ? 4 : Math.max(yAxisWidth, axisW, groupAxisW) + 10;
    const y = linear([dom.min, dom.max], [H - padB, padT]);

    // Direct labels: 2–4 data series, room at the right, and no two ends
    // closer than a line of text — otherwise the legend below says it.
    const dataSeries = visible.filter((s) => !s.reference);
    const ends = visible.map((s) => {
      const last = [...s.values].reverse().findIndex((v) => v != null && Number.isFinite(v));
      const i = last < 0 ? -1 : s.values.length - 1 - last;
      return { s, i, y: i < 0 ? NaN : y(s.values[i] as number) };
    }).filter((e) => e.i >= 0);
    const sorted = [...ends].sort((a, b) => a.y - b.y);
    const apart = sorted.every((e, k) => k === 0 || e.y - sorted[k - 1].y >= 14);
    const labelW = Math.max(0, ...ends.map((e) => textWidth(clip(e.s.label))));
    // Never while a series is hidden: the legend is how it comes back.
    const direct = !spark && !minimal && !legendValues && hidden.size === 0 && dataSeries.length >= 2 && dataSeries.length <= 4 && W >= 420 && apart
      && ends.every((e) => e.i === x.length - 1);
    const refLabels = !spark && !minimal && !legendValues && !direct && W >= 360 ? visible.filter((s) => s.reference) : [];
    const padR = spark ? 5 : minimal ? 4 : direct ? labelW + 14 : refLabels.length ? Math.max(...refLabels.map((s) => textWidth(clip(s.label)))) + 14 : 0; // on the content edge

    const x0 = domain?.[0] ?? x[0] ?? 0;
    const x1 = domain?.[1] ?? x[x.length - 1] ?? x0;
    const [d0, d1] = x1 > x0 ? [x0, x1] : [x0 - 43_200_000, x0 + 43_200_000];
    const xs = linear([d0, d1], [padL, W - padR]);
    const xTicks = spark ? { step: 0, ticks: [] as number[] }
      // Minimal: the first and the last instant only, on the step the axis would use.
      : minimal ? { step: timeTicks(d0, d1, 3, timeZone).step, ticks: [d0, d1] }
      : timeTicks(d0, d1, Math.max(2, Math.floor((W - padL - padR) / 84)), timeZone);
    return { dom, axisLabels, axisW, padL, padR, padT, padB, y, xs, xTicks, direct, refLabels };
  }, [visible, hidden, H, W, spark, minimal, zero, legendValues, formatAxis, x, domain, timeZone, ticks, yAxisWidth, groupAxisW]);
  useReportAxisWidth(geo.axisW);

  const pts = useMemo(() => x.map((t) => geo.xs(t)), [x, geo]);

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    if (px < geo.padL - 8 || px > W - geo.padR + 8 || pts.length === 0) { plot.setHover(null); return; }
    let best = 0;
    for (let k = 1; k < pts.length; k++) if (Math.abs(pts[k] - px) < Math.abs(pts[best] - px)) best = k;
    plot.setHover(best);
  };

  const paths = visible.map((s) => {
    const st = styles[series.indexOf(s)];
    const segs: Point[][] = [];
    let cur: Point[] = [];
    s.values.forEach((v, i) => {
      if (v == null || !Number.isFinite(v) || i >= x.length) { if (cur.length) segs.push(cur); cur = []; return; }
      cur.push({ i, x: pts[i], y: geo.y(v) });
    });
    if (cur.length) segs.push(cur);
    // The complete run and the in-progress tail,
    // joined at the last complete point so the line does not break.
    const done = segs.map((seg) => seg.filter((p) => p.i < cut)).filter((seg) => seg.length > 0);
    const tails = segs
      .filter((seg) => seg.some((p) => p.i >= cut))
      .map((seg) => seg.filter((p) => p.i >= cut - 1));
    return { s, st, segs, done, tails };
  });

  const baseY = geo.y(Math.max(geo.dom.min, Math.min(0, geo.dom.max)));
  const hasTail = paths.some((p) => p.tails.length > 0);
  // The in-progress bucket's band: from the last complete point to the last point drawn.
  const partialBand = hasTail && !spark && Number.isFinite(cut) && pts.length > 0
    ? (() => {
        const from = pts[Math.max(0, cut - 1)];
        const to = pts[pts.length - 1];
        return to > from ? { x: from, w: to - from } : null;
      })()
    : null;
  const heightStyle = height === 'fill' ? '100%' : spark ? '2.25rem' : CHART_HEIGHT[height];
  const hintId = `${uid}-hint`;

  const drawing = (
    <div ref={boxRef} className={`relative w-full ${height === 'fill' ? 'h-full min-h-[7rem]' : ''}`} style={height === 'fill' ? undefined : { height: heightStyle }}>
      <div
        tabIndex={0}
        role="img"
        aria-label={`${title}, chart`}
        aria-describedby={hintId}
        onKeyDown={plot.onKeyDown}
        onBlur={plot.onBlur}
        onPointerMove={onPointerMove}
        onPointerLeave={() => plot.setHover(null)}
        className="absolute inset-0 rounded-sm"
      >
        <svg width={W} height={H} aria-hidden className="block overflow-visible" focusable="false">
          {/* a minimal chart keeps only its floor */}
          {minimal && (
            <line x1={geo.padL} x2={W - geo.padR} y1={Math.round(H - geo.padB) + 0.5} y2={Math.round(H - geo.padB) + 0.5} style={{ stroke: 'var(--border-subtle)' }} strokeWidth={1} />
          )}
          {/* gridlines, and the zero line a step stronger */}
          {geo.dom.ticks.map((t, k) => (
            <g key={`y${k}`}>
              {/* Gridlines run to the
                  plot's right edge (the list beside/under it ends there), not
                  stop short at the series' last point. Direct labels
                  and reference labels keep their own lane. */}
              <line
                x1={geo.padL} x2={W - geo.padR} y1={Math.round(geo.y(t)) + 0.5} y2={Math.round(geo.y(t)) + 0.5}
                style={{ stroke: t === 0 ? 'var(--border-strong)' : 'var(--border-subtle)' }} strokeWidth={1}
              />
              <text x={geo.padL - 8} y={geo.y(t)} dy="0.32em" textAnchor="end" className="text-xs tabular-nums" style={{ fill: 'var(--fg-muted)' }}>
                {geo.axisLabels[k]}
              </text>
            </g>
          ))}
          {geo.xTicks.ticks.map((t, k) => {
            const px = geo.xs(t);
            // A tick label is centred on its point unless it would leave the
            // drawing — measured by its own width, never a fixed margin, so an
            // end label stays on its point. One that would cross an edge is
            // anchored to that edge (`tickLabelPlace`).
            const { x: lx, anchor } = tickLabelPlace(px, formatTimeTick(t, geo.xTicks.step, timeZone), W, geo.padL);
            return (
              <text key={`x${k}`} x={lx} y={H - 6} textAnchor={anchor} className="text-xs tabular-nums" style={{ fill: 'var(--fg-muted)' }}>
                {formatTimeTick(t, geo.xTicks.step, timeZone)}
              </text>
            );
          })}

          {/* the wash under a single line */}
          {area && paths.filter((p) => !p.s.reference).length === 1 && paths.filter((p) => !p.s.reference).map(({ s, st, done }) => done.filter((seg) => seg.length > 1).map((seg, k) => (
            <path
              key={`a-${s.id}-${k}`}
              d={`M${seg[0].x},${baseY}${seg.map((p) => `L${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('')}L${seg[seg.length - 1].x},${baseY}Z`}
              style={{ fill: st.color }} fillOpacity={0.1}
            />
          )))}

          {paths.map(({ s, st, done }) => done.map((seg, k) => (seg.length === 1
            ? <circle key={`${s.id}-${k}`} cx={seg[0].x} cy={seg[0].y} r={2} style={{ fill: st.color }} />
            : (
              <path
                key={`${s.id}-${k}`}
                d={curve === 'smooth' ? smoothPath(seg) : seg.map((p, j) => `${j ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('')}
                fill="none" className="chart-line" style={{ ['--chart-mark' as string]: st.color }} strokeWidth={spark ? 1.5 : st.width}
                strokeDasharray={st.dash || undefined} strokeLinejoin="round" strokeLinecap="round"
              />
            ))))}

          {/* The in-progress bucket has its own mark, never a dash
              (a dash is a series' pattern): a faint band over the bucket, the tail solid and
              lighter, and a hollow point at its end. The legend names it in words. */}
          {partialBand && (
            <rect
              data-chart-partial-band=""
              x={partialBand.x} y={geo.padT} width={partialBand.w} height={Math.max(0, H - geo.padB - geo.padT)}
              style={{ fill: 'var(--fg)' }} fillOpacity={0.05}
            />
          )}
          {paths.map(({ s, st, tails }) => tails.map((seg, k) => {
            const end = seg[seg.length - 1];
            return (
              <g key={`p-${s.id}-${k}`} data-chart-partial="">
                {seg.length > 1 && (
                  <path
                    d={seg.map((p, j) => `${j ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('')}
                    fill="none" className="chart-line" style={{ ['--chart-mark' as string]: st.color }} strokeWidth={spark ? 1.5 : st.width}
                    strokeOpacity={0.45} strokeLinejoin="round" strokeLinecap="round"
                  />
                )}
                <circle
                  data-chart-partial-end="" cx={end.x} cy={end.y} r={spark ? 2 : 3}
                  style={{ fill: 'var(--bg-canvas)', stroke: st.color }} strokeWidth={1.5}
                />
              </g>
            );
          }))}

          {/* the end of a sparkline is its current value */}
          {spark && paths.map(({ s, st, segs }) => {
            const last = segs[segs.length - 1]?.[segs[segs.length - 1].length - 1];
            return last ? <circle key={`e-${s.id}`} cx={last.x} cy={last.y} r={2.5} style={{ fill: st.color }} /> : null;
          })}

          {/* direct labels at the line end */}
          {(geo.direct ? paths : paths.filter((p) => geo.refLabels.includes(p.s))).map(({ s, segs }) => {
            const last = segs[segs.length - 1]?.[segs[segs.length - 1].length - 1];
            if (!last) return null;
            return (
              <text key={`l-${s.id}`} x={W - geo.padR + 8} y={last.y} dy="0.32em" className="text-xs" style={{ fill: s.reference ? 'var(--fg-faint)' : 'var(--fg-muted)' }}>
                {clip(s.label)}
              </text>
            );
          })}

          {/* the crosshair and the focused point's markers */}
          {active != null && pts[active] != null && (
            <g>
              {!spark && <line x1={pts[active]} x2={pts[active]} y1={geo.padT} y2={H - geo.padB} style={{ stroke: 'var(--fill-strong)' }} strokeWidth={1} />}
              {paths.map(({ s, st }) => {
                const v = s.values[active];
                if (v == null || !Number.isFinite(v)) return null;
                return (
                  <path
                    key={`m-${s.id}`}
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
          top={geo.padT}
          heading={`${formatInstant(x[active], gran, timeZone)}${active >= cut ? ' (in progress)' : ''}`}
          rows={visible.map((s) => ({
            id: s.id, label: s.label, kind: 'line' as const, style: styles[series.indexOf(s)],
            value: s.values[active] == null ? '—' : formatValue(s.values[active] as number),
          }))}
        />
      )}
      <span id={hintId} className="sr-only">
        Left and right arrow keys move between points; Home and End jump to the first and last; Escape hides the values.
      </span>
    </div>
  );

  // Whatever is named at the end of its own line is not named again below.
  const keyed = spark || geo.direct ? [] : series.filter((s) => !geo.refLabels.includes(s));
  const showLegend = keyed.length > 1 || keyed.some((s) => s.reference) || (!!legendValues && keyed.length > 0);
  // The in-progress mark is named on screen, not only to assistive technology.
  const partialKey = hasTail && !spark ? <PartialKey /> : null;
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
      lead={lead}
      fill={height === 'fill'}
      className={className}
      empty={empty}
      loading={loading}
      error={error}
      onRetry={onRetry}
      emptyMessage={emptyMessage}
      ariaDescription={ariaDescription}
      table={(id) => (
        <ChartTable id={id} title={title} x={chartX} series={series} formatValue={formatValue} maxHeight={spark ? '12rem' : height === 'fill' ? '100%' : 'max(15rem, var(--chart-h-md))'} />
      )}
      legend={showLegend ? (
        <>
          <Legend
            series={keyed}
            styles={keyed.map((s) => styles[series.indexOf(s)])}
            kind="line"
            hidden={hidden}
            onToggle={series.filter((s) => !s.reference).length > 1 ? toggle : undefined}
            values={legendValues}
          />
          {partialKey && <div className="mt-1.5">{partialKey}</div>}
        </>
      ) : partialKey ?? undefined}
      live={<LiveRegion text={announce || plot.live} />}
    >
      {drawing}
    </ChartFrame>
  );
}

export { smoothPath };

/** The key for the in-progress mark: a band swatch with a hollow point, and the words. */
function PartialKey() {
  return (
    <p className="inline-flex items-center gap-1.5 text-xs text-ink-muted" data-chart-partial-key aria-hidden>
      <svg width="16" height="10" viewBox="0 0 16 10" aria-hidden focusable="false" className="shrink-0">
        <rect x="0" y="0" width="16" height="10" rx="1" style={{ fill: 'var(--fg)' }} fillOpacity={0.08} />
        <circle cx="8" cy="5" r="2.5" style={{ fill: 'var(--bg-canvas)', stroke: 'var(--fg-muted)' }} strokeWidth={1.5} />
      </svg>
      In progress, not counted
    </p>
  );
}

function clip(s: string, n = 22): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

/**
 * A trend beside a number — a stat's recent history, and nothing else. No
 * axes and no gridlines: the number beside it is the scale. It is still a
 * chart, so it still has a name, a description and a table.
 *
 * For benchmark rows there is a spread and a row layout. Pass `band` (drawn
 * at 15 % and as a whisker at the last value),
 * `last` (the last value written after the drawing, "31.4 ± 0.8"), `points`
 * (a dot at every value), `connect` (draw across gaps — sparse checkpoints),
 * `slot` (a palette slot when rows sit together) or `x` as numbers with
 * `xFormat` (checkpoints). With none of these it is the plain sparkline.
 */
export function Sparkline({
  title, x, values, formatValue, className, timeZone, lead, toggleHost, actions,
  band, last, points, connect, slot, xKind, xFormat, layout,
}: {
  /** What the trend is of. Kept for assistive technology, the generated summary and the table. */
  title: string;
  /** Draw the actions menu in this element instead (a dashboard panel's header). */
  toggleHost?: HTMLElement | null;
  /** The app's own actions: a ⋯ menu, only when given. */
  actions?: import('../Menu').MenuEntry[];
  /** The number this is the trend of; heads the frame, beside the actions menu. */
  lead?: React.ReactNode;
  /** The x value of each point: instants in ms since the epoch, or numbers with `xKind="linear"`. */
  x: number[];
  /** One value per entry in `x`; `null` is a gap unless `connect` is set. */
  values: (number | null)[];
  /** Formats a value in the tooltip, the table and the `last` value. Default: the full number. */
  formatValue?: ValueFormat;
  className?: string;
  /** The zone times are written in. Omitted, the viewer's own. */
  timeZone?: string;
  /** A spread around each value (a 95 % interval). */
  band?: SeriesBand;
  /** Write the last value (with its spread) after the drawing. */
  last?: boolean;
  /** A dot at every value. */
  points?: boolean;
  /** Draw across `null`s. */
  connect?: boolean;
  /** A chart palette slot, 1–8, when sparklines in one list compare runs. Defaults to the accent. */
  slot?: number;
  /** `linear`: `x` holds numbers (checkpoints, steps), written by `xFormat`. Defaults to time. */
  xKind?: 'time' | 'linear';
  /** With `xKind="linear"`, how an x value is written in the tooltip and the table ("step 1.2K"). */
  xFormat?: ValueFormat;
  /** `row`: lead, drawing, value and the actions menu on one line. */
  layout?: 'stack' | 'row';
}) {
  const extended = band != null || last || points || connect || slot != null || xKind === 'linear' || layout === 'row';
  const series = useMemo(() => [{ id: 'value', label: title, values }], [title, values]);
  const lineSeries = useMemo<LineSeries[]>(() => [{ id: 'value', label: title, values, band, points, connect, slot }], [title, values, band, points, connect, slot]);
  if (!extended) {
    return (
      <TimeSeriesChart
        title={title}
        x={x}
        series={series}
        formatValue={formatValue}
        timeZone={timeZone}
        variant="spark"
        lead={lead}
        toggleHost={toggleHost}
        actions={actions}
        className={className}
      />
    );
  }
  const fmt = formatValue ?? formatNumber;
  const lx: LineX = xKind === 'linear' ? { kind: 'linear', values: x, format: xFormat } : { kind: 'time', values: x, timeZone };
  let trail: React.ReactNode;
  if (last) {
    let i = values.length - 1;
    while (i >= 0 && (values[i] == null || !Number.isFinite(values[i] as number))) i--;
    if (i >= 0) {
      const v = values[i] as number;
      const lo = band?.lower[i];
      const hi = band?.upper[i];
      const spread = lo != null && hi != null ? formatWithBand(v, lo, hi, fmt).slice(fmt(v).length) : '';
      trail = <span className="text-small"><span className="font-semibold text-ink">{fmt(v)}</span>{spread && <span className="text-ink-muted">{spread}</span>}</span>;
    }
  }
  return (
    <LineChart
      title={title}
      x={lx}
      series={lineSeries}
      formatValue={fmt}
      variant="spark"
      lead={lead}
      trail={trail}
      inline={layout === 'row'}
      toggleHost={toggleHost}
      actions={actions}
      className={className}
    />
  );
}
