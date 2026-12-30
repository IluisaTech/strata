/**
 * `Meter`: how much of a limit is used: a label, the used/limit words, and a thin bar.
 *
 * The bar is `role="meter"` with the numbers and the words, so a screen
 * reader hears "CPU, 6.5 of 8 cores" rather than a percentage of nothing.
 * The tone follows the reader's next step, as a status does: neutral while
 * there is room, warning from `warnAt` (80% by default), danger at the limit.
 * Colour is never the only sign: the words carry the numbers.
 *
 * Side-effect free and outside the first paint, like `StatusBar`.
 *
 * Three optional readings; with none of them the bar is the plain meter:
 *
 *  - **`guaranteed`**: a share with a mark at the guarantee (a fair
 *    share). Use up to the mark is the plain fill; use past it is the
 *    **borrowed** stretch, hatched in the warning tone, because it can be
 *    reclaimed. Being past the mark is not a failure, so no danger fill.
 *  - **`lent`**: this share's unused part that others use now, a dashed
 *    outline after the use.
 *  - **`marks`**: threshold ticks (alerts at 50 / 75 / 100 %) and a limit
 *    line (a spend or plan limit), each labelled under the bar.
 *
 * Every one of them is also said in words: a description on the meter lists
 * the guarantee, the borrowed and lent amounts and the marks.
 */
import { useId, type CSSProperties, type ReactNode } from 'react';

/** A threshold on a `Meter`: an alert tick, or the limit line. */
export interface MeterMark {
  /** Where, in the meter's units. */
  value: number;
  /** Under the bar and in the description: "50%", "Limit $500". */
  label: string;
  /** `tick` (default): a short alert tick; `limit`: a full line in ink. */
  kind?: 'tick' | 'limit';
}

const BORROWED: CSSProperties = {
  backgroundImage: 'repeating-linear-gradient(135deg, var(--tone-warning-fg) 0 2px, transparent 2px 5px)',
};
const pct = (v: number, max: number) => `${Math.round(Math.min(1, Math.max(0, max > 0 ? v / max : 0)) * 1000) / 10}%`;

export function Meter({
  label, value, max, valueText, warnAt = 0.8, guaranteed, lent, marks, formatValue = String, className = '', ariaLabel,
}: {
  /** The meter's name, shown above the bar. When it is plain text it is also the bar's accessible name; otherwise pass `ariaLabel`. */
  label: ReactNode;
  /** The meter's name when `label` is not plain text (a visually hidden label, say). */
  ariaLabel?: string;
  /** The amount used, in the same units as `max`. The bar is clamped to the track; at or past `max` it turns to danger. */
  value: number;
  /** The full amount the bar stands for. A `max` of 0 draws an empty bar. */
  max: number;
  /** The words beside the label and for assistive technology ("6.5 of 8 cores"). */
  valueText: string;
  /** The fraction from which the bar reads as a warning. */
  warnAt?: number;
  /** The guaranteed share: a mark, and use past it drawn as the borrowed stretch. */
  guaranteed?: number;
  /** Unused share lent to others now: a dashed stretch after the use. */
  lent?: number;
  /** Alert ticks and a limit line, labelled under the bar. */
  marks?: MeterMark[];
  /** Writes amounts in the description ("64 GPUs"). */
  formatValue?: (v: number) => string;
  className?: string;
}) {
  if (guaranteed != null || lent != null || (marks && marks.length)) {
    return (
      <MarkedMeter label={label} value={value} max={max} valueText={valueText} warnAt={warnAt}
        guaranteed={guaranteed} lent={lent} marks={marks ?? []} formatValue={formatValue} className={className} />
    );
  }
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const fill = max > 0 && value >= max ? 'bg-danger' : ratio >= warnAt ? 'bg-warning' : 'bg-ink-faint';
  return (
    <div className={`min-w-0 ${className}`}>
      {/* One size for the label and the value,
          set on each span so no inherited or caller size splits them. */}
      <div className="flex items-baseline justify-between gap-3 text-small" data-meter-head>
        <span className="text-small text-ink-muted">{label}</span>
        <span className="text-small tabular-nums text-ink">{valueText}</span>
      </div>
      <div
        role="meter"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.min(value, max)}
        aria-valuetext={valueText}
        aria-label={typeof label === 'string' ? label : ariaLabel}
        className="meter-track mt-1 h-1 w-full overflow-hidden rounded-sm"
      >
        <div data-motion-value className={`h-full ${fill}`} style={{ width: `${Math.round(ratio * 1000) / 10}%` }} />
      </div>
    </div>
  );
}

function MarkedMeter({
  label, value, max, valueText, warnAt, guaranteed, lent, marks, formatValue, className,
}: {
  label: ReactNode; value: number; max: number; valueText: string; warnAt: number;
  guaranteed?: number; lent?: number; marks: MeterMark[]; formatValue: (v: number) => string; className: string;
}) {
  const descId = useId();
  const own = guaranteed != null ? Math.min(value, guaranteed) : value;
  const borrowed = guaranteed != null ? Math.max(0, Math.min(value, max) - guaranteed) : 0;
  const lentPart = lent && lent > 0 ? Math.min(lent, Math.max(0, Math.min(max, guaranteed ?? max) - value)) : 0;
  // Without a guarantee the tone is the plain meter's; with one, being past it is borrowing, not danger.
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const fill = guaranteed != null
    ? 'bg-ink-faint'
    : max > 0 && value >= max ? 'bg-danger' : ratio >= warnAt ? 'bg-warning' : 'bg-ink-faint';
  const said = [
    guaranteed != null && `Guaranteed ${formatValue(guaranteed)}`,
    borrowed > 0 && `${formatValue(borrowed)} borrowed`,
    lentPart > 0 && `${formatValue(lentPart)} lent`,
    ...marks.map((m) => `${m.kind === 'limit' ? 'limit' : 'mark'} ${m.label} at ${formatValue(m.value)}`),
  ].filter(Boolean).join('. ');
  const labelled = marks.filter((m) => m.label);
  const align = (v: number) => {
    const r = max > 0 ? v / max : 0;
    return r >= 0.92 ? '-translate-x-full' : r <= 0.08 ? '' : '-translate-x-1/2';
  };
  return (
    <div className={`relative min-w-0 ${className}`} data-meter-marked>
      {/* One size for the label and the value,
          set on each span so no inherited or caller size splits them. */}
      <div className="flex items-baseline justify-between gap-3 text-small" data-meter-head>
        <span className="text-small text-ink-muted">{label}</span>
        <span className="text-small tabular-nums text-ink">{valueText}</span>
      </div>
      <div
        role="meter"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.min(value, max)}
        aria-valuetext={valueText}
        aria-label={typeof label === 'string' ? label : undefined}
        aria-describedby={said ? descId : undefined}
        className="meter-track relative mt-1.5 h-1.5 w-full rounded-sm"
      >
        <div className="absolute inset-0 overflow-hidden rounded-sm">
          <div data-motion-value className={`absolute inset-y-0 left-0 ${fill}`} style={{ width: pct(own, max) }} />
          {borrowed > 0 && (
            <div data-meter-borrowed data-motion-value className="absolute inset-y-0" style={{ left: pct(guaranteed ?? 0, max), width: pct(borrowed, max), ...BORROWED }} />
          )}
          {lentPart > 0 && (
            <div data-meter-lent data-motion-value className="absolute inset-y-0 rounded-sm border border-dashed border-edge-strong" style={{ left: pct(value, max), width: pct(lentPart, max) }} />
          )}
        </div>
        {guaranteed != null && (
          <span data-meter-guaranteed aria-hidden className="absolute -inset-y-1 w-0.5 -translate-x-1/2 bg-ink" style={{ left: pct(guaranteed, max) }} />
        )}
        {marks.map((m) => (
          <span
            key={`${m.kind ?? 'tick'}-${m.value}`}
            data-meter-mark={m.kind ?? 'tick'}
            aria-hidden
            className={m.kind === 'limit' ? 'absolute -inset-y-1 w-0.5 -translate-x-1/2 bg-ink' : 'absolute -inset-y-0.5 w-px -translate-x-1/2 bg-ink-muted'}
            style={{ left: pct(m.value, max) }}
          />
        ))}
      </div>
      {labelled.length > 0 && (
        <div aria-hidden className="relative mt-1 h-4 text-xs tabular-nums text-ink-faint">
          {labelled.map((m) => (
            <span key={`l-${m.value}`} className={`absolute top-0 whitespace-nowrap ${align(m.value)} ${m.kind === 'limit' ? 'text-ink-muted' : ''}`} style={{ left: pct(m.value, max) }}>
              {m.label}
            </span>
          ))}
        </div>
      )}
      {said && <span id={descId} className="sr-only">{said}</span>}
    </div>
  );
}
