/**
 * Parts of a whole: a dashboard's pie chart, drawn as a donut, with a name, a
 * table and a keyboard like every kit chart. Slices take the chart palette in its fixed
 * order (the order keeps neighbours apart for a colour-blind reader), past the
 * eighth they become one "Other" slice, and the legend writes every value and
 * share, so colour is never the only sign. Pointing at a slice, or focusing
 * its legend row, writes it in the middle of the ring.
 */
import { useMemo, useState } from 'react';
import { ChartFrame, type ChartStateProps } from './ChartFrame';
import { ChartTable } from './parts';
import { formatNumber, type ValueFormat } from './format';
import { PALETTE_SLOTS } from './model';

export interface PieSlice {
  label: string;
  value: number;
}

export interface PieChartProps extends ChartStateProps {
  title: string;
  hideTitle?: boolean;
  slices: PieSlice[];
  formatValue?: ValueFormat;
  legend?: 'right' | 'bottom' | 'none';
  toggleHost?: HTMLElement | null;
  className?: string;
}

function slicePath(cx: number, cy: number, r: number, inner: number, a0: number, a1: number): string {
  const p = (rr: number, a: number) => [cx + rr * Math.cos(a), cy + rr * Math.sin(a)].map((n) => n.toFixed(2)).join(' ');
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M ${p(r, a0)} A ${r} ${r} 0 ${large} 1 ${p(r, a1)} L ${p(inner, a1)} A ${inner} ${inner} 0 ${large} 0 ${p(inner, a0)} Z`;
}

/** Largest first; past the palette, one "Other" slice. Non-positive values are dropped. */
export function pieSlices(slices: PieSlice[]): PieSlice[] {
  const sorted = slices.filter((s) => Number.isFinite(s.value) && s.value > 0).sort((a, b) => b.value - a.value);
  if (sorted.length <= PALETTE_SLOTS) return sorted;
  const head = sorted.slice(0, PALETTE_SLOTS - 1);
  const rest = sorted.slice(PALETTE_SLOTS - 1).reduce((n, s) => n + s.value, 0);
  return [...head, { label: 'Other', value: rest }];
}

export function PieChart({
  title, actions, hideTitle, slices, formatValue = formatNumber, legend = 'right', toggleHost, className = '',
  loading, error, onRetry, emptyMessage, ariaDescription,
}: PieChartProps) {
  const parts = useMemo(() => pieSlices(slices), [slices]);
  const total = parts.reduce((n, s) => n + s.value, 0);
  const [active, setActive] = useState<number | null>(null);
  const pct = (v: number) => (total > 0 ? `${formatNumber((v / total) * 100, { maximumFractionDigits: 1 })}%` : '—');
  const summary = useMemo(() => ({
    sentence: parts.length
      ? `${title}: ${parts.length} parts totalling ${formatValue(total)}. Largest ${parts[0].label}, ${pct(parts[0].value)}.`
      : `${title}: no data.`,
    facts: parts.length ? [`Total ${formatValue(total)}`, `Largest ${parts[0].label}`] : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [title, parts, total, formatValue]);

  let angle = -Math.PI / 2;
  const arcs = parts.map((s, i) => {
    const sweep = total > 0 ? (s.value / total) * Math.PI * 2 : 0;
    const a0 = angle;
    angle += sweep;
    return { i, d: slicePath(100, 100, 92, 58, a0, a0 + Math.min(sweep, Math.PI * 2 - 1e-4)) };
  });
  const focus = active !== null ? parts[active] : null;
  const color = (i: number) => (parts.length === 1 ? 'var(--accent)' : `var(--chart-${i + 1})`);

  const legendEl = legend === 'none' ? null : (
    <ul className={`min-w-0 space-y-1 text-xs ${legend === 'right' ? 'max-h-full overflow-auto' : 'flex flex-wrap gap-x-4 gap-y-1 space-y-0'}`}>
      {parts.map((s, i) => (
        <li key={s.label}>
          <button
            type="button"
            className="flex w-full min-w-0 items-center gap-2 rounded-sm text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            onMouseEnter={() => setActive(i)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
            aria-label={`${s.label}, ${formatValue(s.value)}, ${pct(s.value)}`}
          >
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: color(i) }} aria-hidden />
            <span className="min-w-0 flex-1 truncate text-ink-muted">{s.label}</span>
            <span className="tabular-nums text-ink">{formatValue(s.value)}</span>
            <span className="w-12 text-right tabular-nums text-ink-faint">{pct(s.value)}</span>
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <ChartFrame
      title={title}
      actions={actions}
      hideTitle={hideTitle}
      summary={summary}
      empty={parts.length === 0 && !loading && !error}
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
          x={{ kind: 'category', values: parts.map((p) => p.label), label: 'Part' }}
          series={[{ id: 'v', label: 'Value', values: parts.map((p) => p.value) }]}
          formatValue={formatValue}
          maxHeight="16rem"
        />
      )}
    >
      <div className={`flex h-full min-h-0 gap-4 ${legend === 'right' ? 'flex-row items-center' : 'flex-col'}`}>
        <svg viewBox="0 0 200 200" className="h-full max-h-full min-h-0 w-auto max-w-full shrink" aria-hidden>
          {arcs.map((a) => (
            <path
              key={a.i}
              d={a.d}
              style={{ fill: color(a.i), opacity: active === null || active === a.i ? 1 : 0.45 }}
              stroke="var(--bg-surface)"
              strokeWidth={1.5}
              onMouseEnter={() => setActive(a.i)}
              onMouseLeave={() => setActive(null)}
            />
          ))}
          <text x={100} y={focus ? 96 : 106} textAnchor="middle" className="fill-current text-ink" style={{ fontSize: 22, fontWeight: 600 }}>
            {focus ? pct(focus.value) : formatValue(total)}
          </text>
          {focus && (
            <text x={100} y={116} textAnchor="middle" className="fill-current text-ink-muted" style={{ fontSize: 11 }}>
              {focus.label.length > 22 ? `${focus.label.slice(0, 21)}…` : focus.label}
            </text>
          )}
        </svg>
        {legendEl && <div className={legend === 'right' ? 'min-w-0 flex-1 self-stretch overflow-auto py-1' : ''}>{legendEl}</div>}
      </div>
    </ChartFrame>
  );
}
