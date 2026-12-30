/**
 * How far along a piece of work is.
 *
 * One component for the bar and the spinner. With a `value` it is
 * determinate (0–100, "42%"); without one it is indeterminate and says only
 * that the work is under way. A region that is *loading data* does not draw
 * this itself: it draws its placeholder, and the loading clock adds an
 * indeterminate bar after three seconds (`KitTiming.progressAfterMs`).
 *
 * `TransferProgress` (bytes sent, then "Saving to storage…") is the upload
 * preset and stays its own component.
 */
import { useReducedMotion } from './state';

export interface ProgressProps {
  /** Percent done, 0–100. Absent: indeterminate. */
  value?: number;
  /** `bar` (default) for a region or a row; `spinner` for a control's own place. */
  shape?: 'bar' | 'spinner';
  /** What is under way, for assistive technology and (on a bar) above it: "Building image". */
  label?: string;
  /** Time left, as words ("about 2 min left"), set after the label. */
  eta?: string;
  /** Hide the label above a bar (it still names the progressbar). */
  hideLabel?: boolean;
  className?: string;
}

const clamp = (n: number) => Math.max(0, Math.min(100, n));

export function Progress({ value, shape = 'bar', label, eta, hideLabel = false, className = '' }: ProgressProps) {
  const reduce = useReducedMotion();
  const known = typeof value === 'number' && Number.isFinite(value);
  const pct = known ? Math.round(clamp(value as number)) : undefined;
  const name = label ?? (known ? 'Progress' : 'Working');
  const aria = {
    role: 'progressbar' as const,
    'aria-label': name,
    'aria-valuemin': known ? 0 : undefined,
    'aria-valuemax': known ? 100 : undefined,
    'aria-valuenow': pct,
    'aria-valuetext': known ? `${pct}%${eta ? `, ${eta}` : ''}` : eta,
  };
  if (shape === 'spinner') {
    return (
      <span data-progress="spinner" className={`inline-flex items-center gap-1.5 text-small text-ink-muted ${className}`}>
        <span {...aria} className={`inline-block h-3.5 w-3.5 shrink-0 rounded-full border-2 border-edge border-t-ink-muted ${reduce ? '' : 'strata-spin'}`} />
        {label && !hideLabel && <span>{label}</span>}
        {eta && <span className="text-ink-faint">{eta}</span>}
      </span>
    );
  }
  const words = (label && !hideLabel) || eta || known;
  return (
    <div data-progress="bar" className={`min-w-0 ${className}`}>
      {words && (
        <div className="mb-1 flex items-baseline justify-between gap-3 text-small">
          <span className="truncate text-ink-muted">{label && !hideLabel ? label : ''}</span>
          <span className="shrink-0 tabular-nums text-ink-faint">
            {known ? `${pct}%` : ''}{known && eta ? ' · ' : ''}{eta ?? ''}
          </span>
        </div>
      )}
      <div {...aria} className="meter-track h-1 w-full overflow-hidden rounded-full">
        {known
          ? <div data-motion-value className="h-full rounded-full bg-ink-muted" style={{ width: `${pct}%` }} />
          : <div className={`h-full w-1/3 rounded-full bg-ink-muted ${reduce ? 'mx-auto' : 'strata-indeterminate'}`} />}
      </div>
    </div>
  );
}
