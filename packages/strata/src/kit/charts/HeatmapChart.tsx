/**
 * A heatmap: how a distribution moves over time — a latency
 * histogram's buckets per instant, the way Grafana's heatmap panel draws it.
 *
 * One hue (the first chart colour), more of it for more: the intensity is the
 * cell's opacity, so the scale reads the same in both themes and never needs
 * a second hue. The bucket labels sit on the left, time along the bottom, and
 * pointing at (or arrowing through) a cell writes its bucket, instant and
 * value under the plot. A table for screen readers lists every cell.
 */
import { useMemo, useState, type KeyboardEvent } from 'react';
import { ChartFrame, type ChartStateProps } from './ChartFrame';
import { ChartTable, useSize } from './parts';
import { formatInstant, formatNumber, formatTimeTick, granularityOf, type ValueFormat } from './format';
import { timeTicks } from './scale';

export interface HeatmapRow {
  /** The bucket's name ("≤ 0.25 s"). Rows are drawn bottom-up in the order given. */
  label: string;
  values: (number | null)[];
}

export interface HeatmapChartProps extends ChartStateProps {
  title: string;
  hideTitle?: boolean;
  /** Bucket instants, ms since the epoch, ascending. */
  x: number[];
  rows: HeatmapRow[];
  formatValue?: ValueFormat;
  toggleHost?: HTMLElement | null;
  className?: string;
}

const LABEL_W = 64;
const AXIS_H = 18;

export function HeatmapChart({
  title, actions, hideTitle, x, rows, formatValue = formatNumber, toggleHost, className = '',
  loading, error, onRetry, emptyMessage, ariaDescription,
}: HeatmapChartProps) {
  const [boxRef, { width: W, height: H }] = useSize({ width: 480, height: 160 });
  const [cursor, setCursor] = useState<{ r: number; c: number } | null>(null);
  const max = useMemo(() => Math.max(0, ...rows.flatMap((r) => r.values.filter((v): v is number => v != null && Number.isFinite(v)))), [rows]);
  const empty = x.length === 0 || rows.length === 0 || max <= 0;
  const stepMs = x.length > 1 ? x[1] - x[0] : 60_000;
  const gran = granularityOf(stepMs);
  const summary = useMemo(() => ({
    sentence: empty ? `${title}: no data.` : `${title}: ${rows.length} buckets over ${x.length} instants; the busiest cell holds ${formatValue(max)}.`,
    facts: empty ? [] : [`${rows.length} buckets`, `Peak ${formatValue(max)}`],
  }), [title, rows.length, x.length, max, formatValue, empty]);

  const plotW = Math.max(10, W - LABEL_W);
  const plotH = Math.max(10, H - AXIS_H - 20);
  const cw = plotW / Math.max(1, x.length);
  const ch = plotH / Math.max(1, rows.length);
  const axis = x.length > 1 ? timeTicks(x[0], x[x.length - 1], Math.max(2, Math.floor(plotW / 90))) : { step: stepMs, ticks: [] as number[] };
  const ticks = axis.ticks.filter((t) => t >= x[0] && t <= x[x.length - 1]);
  const xAt = (t: number) => LABEL_W + ((t - x[0]) / Math.max(1, x[x.length - 1] - x[0] + stepMs)) * plotW;

  function onKey(e: KeyboardEvent) {
    if (empty) return;
    const c = cursor ?? { r: 0, c: 0 };
    const moves: Record<string, { r: number; c: number }> = {
      ArrowRight: { r: c.r, c: Math.min(x.length - 1, c.c + 1) },
      ArrowLeft: { r: c.r, c: Math.max(0, c.c - 1) },
      ArrowUp: { r: Math.min(rows.length - 1, c.r + 1), c: c.c },
      ArrowDown: { r: Math.max(0, c.r - 1), c: c.c },
    };
    if (moves[e.key]) { e.preventDefault(); setCursor(moves[e.key]); }
    if (e.key === 'Escape') setCursor(null);
  }

  const readout = cursor && rows[cursor.r] && x[cursor.c] !== undefined
    ? `${rows[cursor.r].label} · ${formatInstant(x[cursor.c], gran)} · ${(() => { const v = rows[cursor.r].values[cursor.c]; return v == null ? 'no value' : formatValue(v); })()}`
    : '';

  return (
    <ChartFrame
      title={title}
      actions={actions}
      hideTitle={hideTitle}
      summary={summary}
      empty={empty && !loading && !error}
      loading={loading}
      error={error}
      onRetry={onRetry}
      emptyMessage={emptyMessage}
      ariaDescription={ariaDescription}
      toggleHost={toggleHost}
      fill
      className={className}
      table={(id) => (
        <ChartTable
          id={id}
          title={title}
          x={{ kind: 'time', values: x }}
          series={rows.map((r, i) => ({ id: `r${i}`, label: r.label, values: r.values }))}
          formatValue={formatValue}
          maxHeight="16rem"
        />
      )}
    >
      <div
        ref={boxRef}
        className="relative h-full min-h-[8rem] w-full rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        tabIndex={0}
        role="img"
        aria-label={`${title}. Use the arrow keys to read a cell.`}
        onKeyDown={onKey}
        onMouseLeave={() => setCursor(null)}
      >
        <svg width={W} height={H - 20} className="block" aria-hidden>
          {rows.map((row, r) => {
            const y = plotH - (r + 1) * ch;
            return (
              <g key={row.label}>
                {(rows.length <= 12 || r % Math.ceil(rows.length / 12) === 0) && (
                  <text x={LABEL_W - 6} y={y + ch / 2 + 4} textAnchor="end" className="fill-current text-ink-muted" style={{ fontSize: 10 }}>
                    {row.label.length > 10 ? `${row.label.slice(0, 9)}…` : row.label}
                  </text>
                )}
                {row.values.map((v, c) => (v == null || v <= 0 ? null : (
                  <rect
                    key={c}
                    x={LABEL_W + c * cw}
                    y={y}
                    width={Math.max(1, cw - 1)}
                    height={Math.max(1, ch - 1)}
                    style={{ fill: 'var(--chart-1)', opacity: 0.12 + 0.88 * (v / max) }}
                    stroke={cursor && cursor.r === r && cursor.c === c ? 'var(--fg)' : undefined}
                    onMouseEnter={() => setCursor({ r, c })}
                  />
                )))}
              </g>
            );
          })}
          {ticks.map((t) => (
            <text key={t} x={xAt(t)} y={plotH + 13} textAnchor="middle" className="fill-current text-ink-faint" style={{ fontSize: 10 }}>
              {formatTimeTick(t, axis.step)}
            </text>
          ))}
        </svg>
        <p className="h-5 truncate text-xs tabular-nums text-ink-muted" aria-live="polite">{readout}</p>
      </div>
    </ChartFrame>
  );
}
