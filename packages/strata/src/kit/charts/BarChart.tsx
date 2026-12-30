/**
 * Bars: daily quantities, a stack of parts, or a ranked list of
 * categories.
 *
 * Flat fills from the chart palette, 2 px radius on the free end only, square
 * at the baseline, and 2 px of surface between touching segments and bars —
 * the gap separates them, never a stroke. The baseline is always zero. In a
 * stack, each series carries a pattern as well as a colour, so two segments
 * can be told apart without seeing hue; the legend shows the same pattern.
 *
 * `orientation="horizontal"` is the ranked form: a category per row, the name
 * on the left, the value at the end of the bar, and no axis at all because
 * every bar is labelled. It is what a pie becomes in this kit.
 */
import { useCallback, useId, useMemo, useState, type JSX } from 'react';
import { ChartFrame, CHART_HEIGHT, type ChartHeight, type ChartStateProps } from './ChartFrame';
import {
  describeBucket, seriesStyles, summarize, totals, xLabel,
  type ChartSeries, type ChartX,
} from './model';
import { formatCompact, formatNumber, formatTimeTick, type ValueFormat } from './format';
import { barThickness, bands, bucketLabelIndices, linear, niceDomain, DAY } from './scale';
import {
  ChartTable, Legend, LiveRegion, PatternDefs, Tooltip, barPath, markProps, patternId, textWidth, useSize,
  type PatternMode,
} from './parts';
import { usePlotCursor } from './usePlotCursor';
import { useAxisGroupWidth, useReportAxisWidth } from './axisColumn';
import { granularityFor } from './model';

export interface BarChartProps extends ChartStateProps {
  /** The chart's name, shown as its heading and used in its generated summary and table. */
  title: string;
  /** One line under the title. The generated summary follows it. */
  description?: React.ReactNode;
  /** Keep the title for assistive technology only, where the surface already shows it (a dashboard panel). */
  hideTitle?: boolean;
  /** The heading level of the title, when it is shown. */
  as?: 'h2' | 'h3' | 'h4';
  /** The buckets: instants (`kind: 'time'`, ms since the epoch) or categories. */
  x: ChartX;
  /** One entry per measure, each with a value per bucket in `x` order; `null` is a gap. A `reference` series is drawn as a dashed comparison line. */
  series: ChartSeries[];
  /** Parts of a whole stack; separate measures sit side by side. */
  layout?: 'stacked' | 'grouped';
  /** `vertical` (default) draws columns over the buckets; `horizontal` draws a ranked list of rows, one per bucket, as tall as its rows. */
  orientation?: 'vertical' | 'horizontal';
  /** Formats a value in the tooltip, the bar labels and the table. Default: the full number. */
  formatValue?: ValueFormat;
  /** Formats the value-axis labels. Default: compact ("1.2K"). */
  formatAxis?: ValueFormat;
  /** Vertical bars only; a ranked list is as tall as its rows. */
  height?: ChartHeight;
  /** The generated facts under the title. Off where the caller's description already states them. */
  showFacts?: boolean;
  /**
   * Makes each bar an action (Enter, Space or a click): a histogram bucket
   * that filters the table under it. `activateHint` says what pressing does.
   */
  onActivate?: (index: number) => void;
  /** With `onActivate`, a sentence added to the keyboard hint for assistive technology: what pressing a bar does. */
  activateHint?: string;
  /**
   * Texture every part of a multi-series chart, always. By default the
   * textures appear only under `prefers-contrast: more` or forced colours;
   * solid fills parted by a surface gap are the default look.
   */
  patterns?: boolean;
  className?: string;
  /** Draw the app's `actions` menu in the host's header instead (a dashboard panel). */
  toggleHost?: HTMLElement | null;
}

const ROW = 28;

export function BarChart({
  title, actions, description, hideTitle, as, x, series, layout = 'stacked', orientation = 'vertical',
  formatValue = formatNumber, formatAxis = formatCompact, height = 'md', showFacts, onActivate, activateHint, patterns,
  className, toggleHost, loading, error, onRetry, emptyMessage, ariaDescription,
}: BarChartProps) {
  const uid = useId().replace(/:/g, '');
  const horizontal = orientation === 'horizontal';
  const styles = useMemo(() => seriesStyles(series), [series]);
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const visible = series.filter((s) => !hidden.has(s.id));
  const data = visible.filter((s) => !s.reference);
  const refs = visible.filter((s) => s.reference);
  const n = x.values.length;
  const stacked = layout === 'stacked';
  const summary = useMemo(
    () => summarize({ title, x, series, formatValue: horizontal ? formatValue : formatAxis, stacked }),
    [title, x, series, formatValue, formatAxis, horizontal, stacked],
  );
  const empty = n === 0 || !series.some((s) => !s.reference && s.values.some((v) => v != null && Number.isFinite(v)));
  const daily = x.kind === 'time' && granularityFor(x) === 'day';

  const plotH = horizontal ? n * ROW + 4 : 176;
  const [boxRef, { width: W, height: measuredH }] = useSize({ width: 640, height: plotH });
  const H = horizontal ? plotH : measuredH;

  const describe = useCallback((i: number) => describeBucket(x, i, visible, formatValue, stacked), [x, visible, formatValue, stacked]);
  const plot = usePlotCursor(n, describe, { vertical: horizontal, onActivate });
  const active = plot.active;

  const [announce, setAnnounce] = useState('');
  const toggle = (id: string) => {
    const next = new Set(hidden);
    if (next.has(id)) next.delete(id);
    else {
      if (series.filter((s) => !s.reference && !next.has(s.id) && s.id !== id).length === 0) {
        setAnnounce('At least one series stays visible.');
        return;
      }
      next.add(id);
    }
    setHidden(next);
    setAnnounce(`${series.find((s) => s.id === id)?.label ?? 'Series'} ${next.has(id) ? 'hidden' : 'shown'}.`);
  };

  const sums = useMemo(() => totals(data, n), [data, n]);
  const groupAxisW = useAxisGroupWidth();
  const values = (s: ChartSeries, i: number) => {
    const v = s.values[i];
    return v == null || !Number.isFinite(v) ? 0 : v;
  };

  const geo = useMemo(() => {
    const peaks = stacked
      ? sums.map((v) => v ?? 0)
      : data.flatMap((s) => s.values.map((v) => (v == null || !Number.isFinite(v) ? 0 : v)));
    const refPeaks = refs.flatMap((s) => s.values.filter((v): v is number => v != null && Number.isFinite(v)));
    const all = [...peaks, ...refPeaks];
    const lo = Math.min(0, ...all);
    const hi = Math.max(0, ...all);
    if (horizontal) {
      const labels = x.values.map((_, i) => xLabel(x, i));
      const labelW = Math.min(Math.max(48, ...labels.map(textWidth)), Math.max(72, W * 0.4), 200);
      const valueW = Math.max(...x.values.map((_, i) => textWidth(formatValue(stacked ? (sums[i] ?? 0) : values(data[0] ?? series[0], i))))) + 8;
      const start = labelW + 12;
      const scale = linear([0, hi || 1], [start, Math.max(start + 1, W - valueW)]);
      return { kind: 'h' as const, labelW, start, scale, labels };
    }
    const padT = 8;
    const padB = 24;
    const count = Math.max(2, Math.min(5, Math.floor((H - padT - padB) / 36)));
    const dom = niceDomain(lo, hi, count, true);
    const axisLabels = dom.ticks.map(formatAxis);
    // The column is the widest label (or the group's), with no fixed floor.
    const labelW = Math.max(0, ...axisLabels.map(textWidth));
    const padL = Math.max(labelW, groupAxisW) + 10;
    const padR = 8;
    const y = linear([dom.min, dom.max], [H - padB, padT]);
    const band = bands(n, W - padL - padR);
    const k = stacked ? 1 : Math.max(1, data.length);
    const thick = barThickness(band.step, k);
    const labelEvery = bucketLabelIndices(n, Math.floor((W - padL - padR) / (daily ? 56 : 72)), daily);
    return { kind: 'v' as const, dom, axisLabels, labelW, padL, padR, padT, padB, y, band, thick, k, labelEvery };
  }, [stacked, sums, data, refs, horizontal, x, W, H, n, formatAxis, formatValue, daily, series, groupAxisW]);
  useReportAxisWidth(geo.kind === 'v' ? geo.labelW : 0);

  const pid = `${uid}-bar`;
  const patternMode: PatternMode = data.length < 2 ? 'never' : patterns ? 'always' : 'auto';
  const patternFor = (s: ChartSeries) => (patternMode === 'never' ? undefined : `url(#${patternId(pid, series.indexOf(s))})`);
  const fillFor = (s: ChartSeries) => markProps(styles[series.indexOf(s)].color, patternFor(s), patternMode);
  // One pixel of surface between stacked parts; two between grouped bars.
  const SEG_GAP = 1;

  // ---- vertical -----------------------------------------------------------
  const vertical = geo.kind === 'v' ? (() => {
    const g = geo;
    const center = (i: number) => g.padL + g.band.start(i) + g.band.step / 2;
    const zeroY = g.y(0);
    const marks: JSX.Element[] = [];
    for (let i = 0; i < n; i++) {
      if (stacked) {
        const segs = data.map((s) => ({ s, v: Math.max(0, values(s, i)) })).filter((e) => e.v > 0);
        let cum = 0;
        segs.forEach(({ s, v }, j) => {
          const top = g.y(cum + v);
          const bottom = g.y(cum) - (j > 0 ? SEG_GAP : 0);
          cum += v;
          const h = bottom - top;
          if (h < 0.5) return;
          marks.push(
            <path key={`${s.id}-${i}`} d={barPath(center(i) - g.thick / 2, top, g.thick, h, j === segs.length - 1 ? 'top' : 'none')} {...fillFor(s)} />,
          );
        });
      } else {
        const groupW = g.k * g.thick + (g.k - 1) * 2;
        data.forEach((s, j) => {
          const v = values(s, i);
          if (v === 0) return;
          const bx = center(i) - groupW / 2 + j * (g.thick + 2);
          const top = v > 0 ? g.y(v) : zeroY;
          const h = Math.abs(g.y(v) - zeroY);
          marks.push(<path key={`${s.id}-${i}`} d={barPath(bx, top, g.thick, h, v > 0 ? 'top' : 'bottom')} {...fillFor(s)} />);
        });
      }
    }
    return (
      <>
        {g.dom.ticks.map((t, k) => (
          <g key={`y${k}`}>
            <line
              x1={g.padL} x2={W - g.padR} y1={Math.round(g.y(t)) + 0.5} y2={Math.round(g.y(t)) + 0.5}
              style={{ stroke: t === 0 ? 'var(--border-strong)' : 'var(--border-subtle)' }} strokeWidth={1}
            />
            <text x={g.padL - 8} y={g.y(t)} dy="0.32em" textAnchor="end" className="text-xs tabular-nums" style={{ fill: 'var(--fg-muted)' }}>
              {g.axisLabels[k]}
            </text>
          </g>
        ))}
        {active != null && (
          <rect x={g.padL + g.band.start(active) + 1} y={g.padT} width={Math.max(1, g.band.step - 2)} height={H - g.padT - g.padB} rx={3} style={{ fill: 'var(--tone-neutral-bg)' }} />
        )}
        {marks}
        {refs.map((s) => {
          const st = styles[series.indexOf(s)];
          const d = s.values.map((v, i) => (v == null ? '' : `${i === 0 || s.values[i - 1] == null ? 'M' : 'L'}${center(i).toFixed(1)},${g.y(v).toFixed(1)}`)).join('');
          return <path key={s.id} d={d} fill="none" style={{ stroke: st.color }} strokeWidth={st.width} strokeDasharray={st.dash} />;
        })}
        {g.labelEvery.map((i) => {
          const px = center(i);
          const anchor = px - g.padL < 20 ? 'start' : W - g.padR - px < 20 ? 'end' : 'middle';
          const label = x.kind === 'time' ? formatTimeTick(x.values[i], daily ? DAY : 3_600_000, x.timeZone) : clip(x.values[i], Math.max(3, Math.floor(g.band.step / 7)));
          return (
            <text key={`x${i}`} x={px} y={H - 6} textAnchor={anchor} className="text-xs tabular-nums" style={{ fill: 'var(--fg-muted)' }}>
              {label}
            </text>
          );
        })}
      </>
    );
  })() : null;

  // ---- horizontal ---------------------------------------------------------
  const ranked = geo.kind === 'h' ? (() => {
    const g = geo;
    const thick = 14;
    return x.values.map((_, i) => {
      const rowY = i * ROW + 2;
      const barY = rowY + (ROW - thick) / 2;
      let cum = 0;
      const segs = data.map((s) => ({ s, v: Math.max(0, values(s, i)) })).filter((e) => e.v > 0);
      const total = segs.reduce((a, e) => a + e.v, 0);
      const label = g.labels[i];
      const maxChars = Math.max(4, Math.floor(g.labelW / 6.7));
      return (
        <g key={i}>
          {active === i && <rect x={0} y={rowY} width={W} height={ROW} rx={4} style={{ fill: 'var(--tone-neutral-bg)' }} />}
          <text x={0} y={rowY + ROW / 2} dy="0.32em" className="text-xs" style={{ fill: 'var(--fg)' }}>{clip(label, maxChars)}</text>
          {segs.map(({ s, v }, j) => {
            const x0 = g.scale(cum) + (j > 0 ? SEG_GAP : 0);
            cum += v;
            const x1 = g.scale(cum);
            return <path key={s.id} d={barPath(x0, barY, Math.max(0.5, x1 - x0), thick, j === segs.length - 1 ? 'right' : 'none')} {...fillFor(s)} />;
          })}
          <text x={g.scale(total) + 8} y={rowY + ROW / 2} dy="0.32em" className="text-xs tabular-nums" style={{ fill: 'var(--fg-muted)' }}>
            {formatValue(stacked || data.length > 1 ? total : values(data[0], i))}
          </text>
        </g>
      );
    });
  })() : null;

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (geo.kind === 'h') {
      const i = Math.floor((e.clientY - rect.top - 2) / ROW);
      plot.setHover(i >= 0 && i < n ? i : null);
      return;
    }
    const px = e.clientX - rect.left - geo.padL;
    const i = Math.floor(px / geo.band.step);
    plot.setHover(px >= 0 && i >= 0 && i < n ? i : null);
  };

  const hintId = `${uid}-hint`;
  const showTooltip = active != null && !(horizontal && data.length === 1);
  const tooltipAnchor = active == null ? 0 : geo.kind === 'v'
    ? geo.padL + geo.band.start(active) + geo.band.step / 2 + geo.thick * (geo.k / 2) + 2
    : Math.min(W - 8, geo.scale(sums[active] ?? 0));
  const tooltipTop = active == null ? 0 : geo.kind === 'v' ? geo.padT : Math.min(active * ROW + ROW + 4, Math.max(0, H - 80));

  const drawing = (
    <div
      ref={boxRef}
      className={`relative w-full ${height === 'fill' && !horizontal ? 'h-full min-h-[7rem]' : ''}`}
      style={horizontal ? { height: plotH } : height === 'fill' ? undefined : { height: CHART_HEIGHT[height] }}
    >
      <div
        tabIndex={0}
        role="img"
        aria-label={`${title}, chart`}
        aria-describedby={hintId}
        onKeyDown={plot.onKeyDown}
        onBlur={plot.onBlur}
        onPointerMove={onPointerMove}
        onPointerLeave={() => plot.setHover(null)}
        onClick={onActivate ? () => { if (plot.hover != null) onActivate(plot.hover); } : undefined}
        className={`absolute inset-0 rounded-sm ${onActivate ? 'cursor-pointer' : ''}`}
      >
        <svg width={W} height={H} aria-hidden focusable="false" className="block overflow-visible">
          {patternMode !== 'never' && <PatternDefs prefix={pid} styles={styles} />}
          {vertical}
          {ranked}
        </svg>
      </div>
      {showTooltip && active != null && (
        <Tooltip
          anchorX={tooltipAnchor}
          boxWidth={W}
          top={tooltipTop}
          heading={xLabel(x, active)}
          rows={(stacked && !horizontal ? [...visible].reverse() : visible).map((s) => ({
            id: s.id, label: s.label, style: styles[series.indexOf(s)],
            kind: s.reference ? 'line' as const : 'bar' as const,
            patternRef: s.reference ? undefined : patternFor(s),
            patternMode,
            value: s.values[active] == null ? '—' : formatValue(s.values[active] as number),
          }))}
          footer={stacked && data.length > 1 && sums[active] != null ? formatValue(sums[active] as number) : undefined}
        />
      )}
      <span id={hintId} className="sr-only">
        {horizontal ? 'Up and down arrow keys move between rows' : 'Left and right arrow keys move between bars'}; Home and End jump to the first and last; Escape hides the values.
        {onActivate && activateHint ? ` ${activateHint}` : ''}
      </span>
    </div>
  );

  const showLegend = series.length > 1;
  return (
    <ChartFrame
      title={title}
      actions={actions}
      description={description}
      hideTitle={hideTitle}
      as={as}
      summary={summary}
      toggleHost={toggleHost}
      // A ranked list labels every bar; a facts line would repeat it.
      showFacts={showFacts ?? (horizontal ? false : undefined)}
      fill={height === 'fill' && !horizontal}
      className={className}
      empty={empty}
      loading={loading}
      error={error}
      onRetry={onRetry}
      emptyMessage={emptyMessage}
      ariaDescription={ariaDescription}
      table={(id) => (
        <ChartTable id={id} title={title} x={x} series={series} formatValue={formatValue} stacked={stacked} maxHeight={height === 'fill' && !horizontal ? '100%' : 'max(15rem, var(--chart-h-md))'} />
      )}
      legend={showLegend ? (
        <Legend
          series={series}
          styles={styles}
          kind="bar"
          hidden={hidden}
          patternPrefix={patternMode !== 'never' ? pid : undefined}
          patternMode={patternMode}
          topFirst={stacked && !horizontal}
          onToggle={series.filter((s) => !s.reference).length > 1 ? toggle : undefined}
        />
      ) : undefined}
      live={<LiveRegion text={announce || plot.live} />}
    >
      {drawing}
    </ChartFrame>
  );
}

function clip(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, Math.max(1, n - 1))}…` : s;
}
