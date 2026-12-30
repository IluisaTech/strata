/**
 * The pieces every kit chart is made of: the measured box, the
 * series key, the legend, the table, the tooltip, the live region and the bar
 * patterns. `TimeSeriesChart`, `BarChart` and `Sparkline` compose these, so a
 * legend or a table reads the same wherever a chart is.
 */
import {
  createContext, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode,
} from 'react';
import type { ChartSeries, ChartX, SeriesStyle, BarPattern } from './model';
import { markerPath, totals, xLabel } from './model';
import { zoneLabel, type ValueFormat } from './format';

// ---------------------------------------------------------------------------
// The surface a chart is drawn on
// ---------------------------------------------------------------------------

/**
 * `card` when the chart sits inside a `ChartCard`: the card is already the edge, so the chart's table draws no box of
 * its own — a bordered table in a bordered card in a bordered section is the
 * box-in-a-box the layout rules rule out.
 */
export const ChartSurfaceContext = createContext<'plain' | 'card'>('plain');

// ---------------------------------------------------------------------------
// Size
// ---------------------------------------------------------------------------

/**
 * The content box of an element, kept current by a `ResizeObserver`. Returns
 * a callback ref rather than taking a ref object, so a plot that mounts late —
 * after its loading skeleton — is still measured. Before the first
 * measurement (and in a test DOM, which has no layout) it answers the
 * fallback, so a chart always draws something of a sensible shape.
 */
export function useSize(fallback = { width: 640, height: 176 }): [(el: HTMLElement | null) => void, { width: number; height: number }] {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [size, setSize] = useState(fallback);
  useLayoutEffect(() => {
    if (!el) return;
    const read = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) setSize((s) => (s.width === w && s.height === h ? s : { width: w, height: h }));
    };
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [setEl, size];
}

/** Rough width of a label at the kit's 12 px step with tabular figures. */
export function textWidth(s: string): number {
  return Math.ceil(s.length * 6.7) + 2;
}

/**
 * Where a time/value tick label goes: centred on its point, shifted only as
 * far as it takes to stay inside the drawing [0, W]. An end-anchored label
 * would sit its whole half-width off its point, and one allowed past the edge
 * would run past the card's content edge; shifting keeps the label as near
 * its point as the room allows and never outside.
 */
export function tickLabelX(px: number, label: string, W: number): number {
  const half = textWidth(label) / 2;
  if (half * 2 >= W) return W / 2;
  return Math.min(Math.max(px, half), W - half);
}

/**
 * Where a tick label goes and how it is anchored. Centred on its point while
 * that fits; a label that would cross an edge is anchored to that edge
 * (`start` at `left`, `end` at W), so its ink meets the edge exactly whatever
 * the font's real width. `textWidth` is an estimate, so clamping a centre by
 * it would leave end labels short of the edges or off their points.
 */
export function tickLabelPlace(px: number, label: string, W: number, left = 0): { x: number; anchor: 'start' | 'middle' | 'end' } {
  // The start edge is the plot's left
  // edge (`left`, past the value-axis column), not the svg origin, so the
  // first time label never sits under the y-axis labels.
  const half = textWidth(label) / 2;
  if (half * 2 >= W - left) return { x: (left + W) / 2, anchor: 'middle' };
  if (px - half < left) return { x: left, anchor: 'start' };
  if (px + half > W) return { x: W, anchor: 'end' };
  return { x: px, anchor: 'middle' };
}

// ---------------------------------------------------------------------------
// Patterns (the second channel for filled marks)
// ---------------------------------------------------------------------------

export function patternId(prefix: string, i: number) {
  return `${prefix}-p${i}`;
}

/**
 * One `<pattern>` per styled series: the series colour, with a texture of the
 * surface colour laid over it.
 *
 * Textures are **not** the default. Solid fills, parted by
 * a 1 px gap of surface, read as designed; dots and hatching on every bar read
 * as busy. The textures are drawn when the reader asked for more contrast
 * (`prefers-contrast: more`), in forced-colours mode (where every hue becomes
 * one system colour and a texture is all that is left), or when a caller
 * passes `patterns` — see `.chart-mark` in `@iluisa/strata/css`.
 */
export function PatternDefs({ prefix, styles }: { prefix: string; styles: SeriesStyle[] }) {
  return (
    <defs>
      {styles.map((st, i) => (
        <pattern key={i} id={patternId(prefix, i)} width="6" height="6" patternUnits="userSpaceOnUse">
          <rect width="6" height="6" fill={st.color} className="chart-pattern-bg" />
          <PatternInk pattern={st.pattern} />
        </pattern>
      ))}
    </defs>
  );
}

function PatternInk({ pattern }: { pattern: BarPattern }) {
  const ink = { stroke: 'var(--bg-surface)', strokeOpacity: 0.55, strokeWidth: 1, className: 'chart-pattern-ink' };
  const dot = { fill: 'var(--bg-surface)', fillOpacity: 0.65, className: 'chart-pattern-ink' };
  switch (pattern) {
    case 'diagonal': return <path d="M-1,1 l2,-2 M0,6 l6,-6 M5,7 l2,-2" {...ink} />;
    case 'diagonal-reverse': return <path d="M-1,5 l2,2 M0,0 l6,6 M5,-1 l2,2" {...ink} />;
    case 'crosshatch': return <path d="M0,6 l6,-6 M0,0 l6,6" {...ink} strokeWidth={0.9} />;
    case 'dense-diagonal': return <path d="M-1,1 l2,-2 M0,6 l6,-6 M5,7 l2,-2 M-1,4 l5,-5 M2,7 l5,-5" {...ink} strokeWidth={0.8} />;
    case 'dense-reverse': return <path d="M-1,5 l2,2 M0,0 l6,6 M5,-1 l2,2 M-1,2 l5,5 M2,-1 l5,5" {...ink} strokeWidth={0.8} />;
    case 'dots': return <circle cx="3" cy="3" r="1.1" {...dot} />;
    case 'rings': return <circle cx="3" cy="3" r="1.5" fill="none" {...ink} strokeWidth={0.9} />;
    default: return null;
  }
}

/**
 * When a filled mark wears its texture: `auto` only under
 * `prefers-contrast: more` or forced colours, `always` because the caller
 * asked, `never` for a single series (colour is not carrying identity there).
 */
export type PatternMode = 'auto' | 'always' | 'never';

/** The class and style a filled mark (a bar, a segment, a legend swatch) wears. */
export function markProps(color: string, patternRef: string | undefined, mode: PatternMode): { className: string; style: Record<string, string> } {
  const style: Record<string, string> = { '--chart-mark': color };
  if (patternRef && mode !== 'never') style['--chart-pattern'] = patternRef;
  return {
    className: `chart-mark${patternRef && mode === 'always' ? ' chart-mark-patterned' : ''}`,
    style,
  };
}

/** A bar's path: square at the baseline, 2 px radius on the free end only. */
export function barPath(x: number, y: number, w: number, h: number, end: 'top' | 'bottom' | 'right' | 'none' = 'top'): string {
  if (w <= 0 || h <= 0) return '';
  const r = Math.min(2, w / 2, h);
  if (end === 'none' || r <= 0) return `M${x},${y}h${w}v${h}h${-w}Z`;
  if (end === 'top') return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
  if (end === 'bottom') return `M${x},${y}V${y + h - r}Q${x},${y + h} ${x + r},${y + h}H${x + w - r}Q${x + w},${y + h} ${x + w},${y + h - r}V${y}Z`;
  return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}Z`;
}

// ---------------------------------------------------------------------------
// The key: a series' colour and its second channel, in 28 × 12 px.
// ---------------------------------------------------------------------------

export function SeriesKey({ style, kind, patternRef, patternMode = 'auto', muted = false }: {
  style: SeriesStyle;
  kind: 'line' | 'bar';
  /** The `url(#…)` of this series' pattern, for bars. */
  patternRef?: string;
  patternMode?: PatternMode;
  muted?: boolean;
}) {
  return (
    <svg width={kind === 'line' ? 24 : 12} height="12" viewBox={kind === 'line' ? '0 0 24 12' : '0 0 12 12'} aria-hidden className="shrink-0" opacity={muted ? 0.35 : 1}>
      {kind === 'line' ? (
        <>
          <line x1="1" y1="6" x2="23" y2="6" className="chart-line" style={{ ['--chart-mark' as string]: style.color }} strokeWidth={style.width} strokeDasharray={style.dash || undefined} strokeLinecap="round" />
          {style.width >= 2 && <path d={markerPath(style.marker, 12, 6, 3.2)} fill={style.color} stroke="var(--bg-surface)" strokeWidth={1.5} paintOrder="stroke" />}
        </>
      ) : (
        <rect x="0.5" y="0.5" width="11" height="11" rx="2" {...markProps(style.color, patternRef, patternMode)} />
      )}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Legend
// ---------------------------------------------------------------------------

/** A figure beside a series in the legend ("P50 1.2 s"), right-aligned. */
export interface LegendValue {
  label?: string;
  value: string;
  /**
   * A muted qualifier after
   * the figure ("over 24 hours"), so the figure stays the one ink word.
   */
  note?: string;
}

export function Legend({ series, styles, kind, hidden, onToggle, patternPrefix, patternMode = 'auto', topFirst = false, values }: {
  series: ChartSeries[];
  /**
   * One figure per series, keyed by series id. The legend becomes
   * a list, one series per row, with the figure right-aligned — a small
   * chart's key and its numbers in one place.
   */
  values?: Record<string, LegendValue>;
  styles: SeriesStyle[];
  kind: 'line' | 'bar';
  hidden: Set<string>;
  /** Present when the entries are toggles; a lone series is not one. */
  onToggle?: (id: string) => void;
  patternPrefix?: string;
  patternMode?: PatternMode;
  /**
   * A vertical stack draws its first series at the bottom. Its legend reads
   * top segment first, so the key and the bar are in the same order.
   */
  topFirst?: boolean;
}) {
  const order = series.map((_, i) => i);
  if (topFirst) order.reverse();
  if (values) {
    return (
      <ul className="flex flex-col gap-1.5 text-small" aria-label="Series">
        {order.map((i) => {
          const s = series[i];
          const v = values[s.id];
          return (
            <li key={s.id} className="flex min-w-0 items-center gap-2">
              <SeriesKey style={styles[i]} kind={s.reference ? 'line' : kind} />
              <span className="min-w-0 flex-1 truncate text-ink">{s.label}</span>
              {v && (
                <span className="shrink-0 tabular-nums">
                  {v.label && <span className="text-ink-muted">{v.label} </span>}
                  <span className="text-ink">{v.value}</span>
                  {v.note && <span className="text-ink-muted" data-legend-note> {v.note}</span>}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    );
  }
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted" aria-label="Series">
      {order.map((i) => {
        const s = series[i];
        const off = hidden.has(s.id);
        const key = (
          <SeriesKey
            style={styles[i]}
            kind={s.reference ? 'line' : kind}
            muted={off}
            patternMode={patternMode}
            patternRef={patternPrefix && kind === 'bar' ? `url(#${patternId(patternPrefix, i)})` : undefined}
          />
        );
        return (
          <li key={s.id} className="min-w-0">
            {onToggle && !s.reference ? (
              <button
                type="button"
                aria-pressed={!off}
                onClick={() => onToggle(s.id)}
                className={`-mx-1 inline-flex max-w-[16rem] items-center gap-1.5 rounded-sm px-1 py-0.5 hover:bg-neutral-bg hover:text-ink ${off ? 'text-ink-faint line-through' : ''}`}
              >
                {key}
                <span className="truncate">{s.label}</span>
              </button>
            ) : (
              <span className="inline-flex max-w-[16rem] items-center gap-1.5 py-0.5">
                {key}
                <span className="truncate">{s.label}</span>
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// ---------------------------------------------------------------------------
// The table
// ---------------------------------------------------------------------------

/**
 * The same numbers as a real table: a caption, a header per series, a row
 * header per bucket. Every value, unrounded by the axis, and in the order the
 * chart draws them.
 */
export function ChartTable({ id, title, x, series, formatValue, stacked = false }: {
  id: string;
  title: string;
  x: ChartX;
  series: ChartSeries[];
  formatValue: ValueFormat;
  stacked?: boolean;
  /** Ignored: the table is visually hidden. Kept so callers need no change. */
  maxHeight?: string;
}) {
  const withTotal = stacked && series.filter((s) => !s.reference).length > 1;
  const sum = withTotal ? totals(series, x.values.length) : [];
  const head = x.kind === 'category'
    ? (x.label ?? 'Category')
    : x.granularity === 'day' || (x.values.length > 1 && x.values[1] - x.values[0] >= 86_400_000)
      ? 'Date'
      : `Time (${zoneLabel(x.values[0] ?? 0, x.timeZone)})`;
  const cell = 'h-8 px-3 align-middle';
  return (
    // Read by screen readers only (the frame hides it): no scroll box, no focus stop.
    <div id={id}>
      <table className="w-full border-collapse text-left text-xs">
        <caption className="sr-only">{title}</caption>
        <thead className="sticky top-0 bg-panel">
          <tr className="border-b border-edge">
            <th scope="col" className={`${cell} font-medium text-ink-muted`}>{head}</th>
            {series.map((s) => <th key={s.id} scope="col" className={`${cell} text-right font-medium text-ink-muted`}>{s.label}</th>)}
            {withTotal && <th scope="col" className={`${cell} text-right font-medium text-ink-muted`}>Total</th>}
          </tr>
        </thead>
        <tbody>
          {x.values.map((_, i) => (
            <tr key={i} className="border-b border-edge last:border-b-0">
              <th scope="row" className={`${cell} font-normal text-ink whitespace-nowrap`}>{xLabel(x, i, false)}</th>
              {series.map((s) => (
                <td key={s.id} className={`${cell} text-right tabular-nums text-ink`}>
                  {s.values[i] == null ? <span className="text-ink-faint">—</span> : formatValue(s.values[i] as number)}
                </td>
              ))}
              {withTotal && <td className={`${cell} text-right tabular-nums text-ink font-medium`}>{sum[i] == null ? '—' : formatValue(sum[i] as number)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tooltip
// ---------------------------------------------------------------------------

export interface TooltipRow { id: string; label: string; value: string; style: SeriesStyle; kind: 'line' | 'bar'; patternRef?: string; patternMode?: PatternMode }

/**
 * The values at one bucket. Placed beside the crosshair — never on it, so it
 * never covers what the pointer is pointing at — on whichever side has room,
 * and clamped inside the plot's box so it cannot leave the viewport.
 */
export function Tooltip({ anchorX, boxWidth, top, heading, rows, footer }: {
  anchorX: number;
  boxWidth: number;
  top: number;
  heading: string;
  rows: TooltipRow[];
  footer?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(180);
  useLayoutEffect(() => {
    if (ref.current && ref.current.offsetWidth) setW(ref.current.offsetWidth);
  });
  const gap = 12;
  const right = anchorX + gap;
  const left = anchorX - gap - w;
  const x = right + w <= boxWidth ? right : left >= 0 ? left : Math.max(0, Math.min(boxWidth - w, right));
  return (
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute z-10 min-w-[10rem] max-w-[18rem] rounded-lg border border-edge bg-raised px-3 py-2 text-xs shadow-raised"
      style={{ left: x, top }}
    >
      <div className="mb-1 font-medium text-ink">{heading}</div>
      <ul className="space-y-0.5">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center gap-2">
            <SeriesKey style={r.style} kind={r.kind} patternRef={r.patternRef} patternMode={r.patternMode} />
            <span className="min-w-0 flex-1 truncate text-ink-muted">{r.label}</span>
            <span className="pl-2 tabular-nums text-ink">{r.value}</span>
          </li>
        ))}
      </ul>
      {footer && <div className="mt-1 border-t border-edge pt-1 flex justify-between gap-3 text-ink-muted"><span>Total</span><span className="tabular-nums text-ink">{footer}</span></div>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Live region
// ---------------------------------------------------------------------------

/**
 * One polite live region per chart, and a throttle in front of it: holding →
 * across a month would otherwise queue thirty announcements, and the reader
 * wants the one they stopped on.
 */
export function useAnnouncer(delay = 180): [string, (text: string) => void] {
  const [text, setText] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef('');
  const say = useCallback((t: string) => {
    pending.current = t;
    if (timer.current) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      setText(pending.current);
    }, delay);
  }, [delay]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return [text, say];
}

export function LiveRegion({ text }: { text: string }) {
  return <div className="sr-only" aria-live="polite" aria-atomic="true">{text}</div>;
}

export type { ReactNode };
