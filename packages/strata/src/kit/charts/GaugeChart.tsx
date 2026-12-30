/**
 * A gauge: one number against its range, the way a dashboard's
 * gauge panel shows it.
 *
 * Quiet like the kit's other charts: a sunken track, the threshold steps as a
 * thin outer band in their tones, the value as an arc in the tone of the step
 * it is in (the accent when there are no steps), and the number in the
 * middle. The number is always written, so the tone is never the only sign.
 * It sits in the kit's `ChartFrame`, so it has a name, a generated sentence
 * and a table like every other chart.
 */
import { useMemo } from 'react';
import { ChartFrame, type ChartStateProps } from './ChartFrame';
import { ChartTable } from './parts';
import { formatNumber, type ValueFormat } from './format';
import type { Tone } from '../Surfaces';

export interface GaugeStep {
  /** `null` is the base step (everything below the first value). */
  value: number | null;
  tone: Tone;
}

export interface GaugeChartProps extends ChartStateProps {
  title: string;
  hideTitle?: boolean;
  value: number | null;
  min?: number;
  max?: number;
  steps?: GaugeStep[];
  formatValue?: ValueFormat;
  /** A line under the number: what it is of. */
  label?: string;
  toggleHost?: HTMLElement | null;
  className?: string;
}

const START = 150; // degrees, clockwise from 3 o'clock
const SWEEP = 240;

function polar(cx: number, cy: number, r: number, deg: number): [number, number] {
  const rad = (deg * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function arc(cx: number, cy: number, r: number, from: number, to: number): string {
  const [x1, y1] = polar(cx, cy, r, from);
  const [x2, y2] = polar(cx, cy, r, to);
  const large = to - from > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

/** The tone of the step `v` falls in: the last step whose value it reaches. */
export function stepTone(v: number | null, steps: GaugeStep[] | undefined): Tone | null {
  if (v === null || !steps || steps.length === 0) return null;
  let tone: Tone | null = null;
  for (const s of [...steps].sort((a, b) => (a.value ?? -Infinity) - (b.value ?? -Infinity))) {
    if (s.value === null || v >= s.value) tone = s.tone;
  }
  return tone;
}

export const toneColor = (t: Tone): string => `var(--tone-${t}-fg)`;

export function GaugeChart({
  title, actions, hideTitle, value, min = 0, max = 100, steps, formatValue = formatNumber, label,
  toggleHost, className = '', loading, error, onRetry, emptyMessage, ariaDescription,
}: GaugeChartProps) {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max) === lo ? lo + 1 : Math.max(min, max);
  const ratio = value === null ? 0 : Math.max(0, Math.min(1, (value - lo) / (hi - lo)));
  const tone = stepTone(value, steps);
  const written = value === null ? '—' : formatValue(value);
  const summary = useMemo(() => ({
    sentence: `${title}: ${written}, on a scale from ${formatValue(lo)} to ${formatValue(hi)}.`,
    facts: [`Range ${formatValue(lo)}–${formatValue(hi)}`],
  }), [title, written, formatValue, lo, hi]);

  const bands = useMemo(() => {
    if (!steps || steps.length === 0) return [];
    const sorted = [...steps].sort((a, b) => (a.value ?? -Infinity) - (b.value ?? -Infinity));
    return sorted.map((s, i) => {
      const from = s.value === null ? lo : Math.max(lo, Math.min(hi, s.value));
      const next = sorted[i + 1]?.value;
      const to = next === undefined || next === null ? hi : Math.max(lo, Math.min(hi, next));
      return { tone: s.tone, from: (from - lo) / (hi - lo), to: (to - lo) / (hi - lo) };
    }).filter((b) => b.to > b.from);
  }, [steps, lo, hi]);

  const cx = 100;
  const cy = 92;
  return (
    <ChartFrame
      title={title}
      actions={actions}
      hideTitle={hideTitle}
      summary={summary}
      empty={value === null && !loading && !error}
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
          x={{ kind: 'category', values: ['Value'], label: 'Measure' }}
          series={[{ id: 'v', label: title, values: [value] }]}
          formatValue={formatValue}
          maxHeight="12rem"
        />
      )}
    >
      <div className="flex h-full min-h-0 items-center justify-center">
        <svg viewBox="0 0 200 150" className="h-full w-full" role="presentation" aria-hidden>
          <path d={arc(cx, cy, 70, START, START + SWEEP)} fill="none" stroke="var(--bg-sunken)" strokeWidth={14} strokeLinecap="round" />
          {bands.map((b, i) => (
            <path
              key={i}
              d={arc(cx, cy, 82, START + SWEEP * b.from, START + SWEEP * b.to)}
              fill="none"
              stroke={toneColor(b.tone)}
              strokeWidth={3}
            />
          ))}
          {ratio > 0 && (
            <path
              d={arc(cx, cy, 70, START, START + SWEEP * Math.max(ratio, 0.004))}
              fill="none"
              stroke={tone ? toneColor(tone) : 'var(--accent)'}
              strokeWidth={14}
              strokeLinecap="round"
            />
          )}
          <text x={cx} y={cy + 6} textAnchor="middle" className="fill-current text-ink" style={{ fontSize: 26, fontWeight: 600 }}>
            {written}
          </text>
          {label && (
            <text x={cx} y={cy + 26} textAnchor="middle" className="fill-current text-ink-muted" style={{ fontSize: 11 }}>
              {label.length > 30 ? `${label.slice(0, 29)}…` : label}
            </text>
          )}
          <text x={polar(cx, cy, 70, START)[0]} y={cy + 52} textAnchor="middle" className="fill-current text-ink-faint" style={{ fontSize: 10 }}>{formatValue(lo)}</text>
          <text x={polar(cx, cy, 70, START + SWEEP)[0]} y={cy + 52} textAnchor="middle" className="fill-current text-ink-faint" style={{ fontSize: 10 }}>{formatValue(hi)}</text>
        </svg>
      </div>
    </ChartFrame>
  );
}
