/**
 * EffectInterval: an experiment variant's effect against the control, as an
 * estimate with its interval, on a line through zero.
 *
 * The words carry the result ("+3.2%, 95% interval −0.5% to +6.9%; the
 * interval includes no change"), and the drawing repeats them: a bar for the
 * interval, a dot for the estimate, a rule at zero. Ink only: a result is
 * never told by colour, and a better variant is not drawn as "good".
 */
import { useId } from 'react';

export interface EffectIntervalProps {
  /** The variant and metric ("B vs A, start rate"). */
  label: string;
  /** The estimated effect: a difference, or a relative lift as a fraction (0.032 for +3.2%). */
  estimate: number;
  low: number;
  high: number;
  /** The interval's confidence level, as a fraction. 0.95 by default. */
  level?: number;
  /** The drawn range. Defaults to the interval and zero, padded, symmetric about zero. Share it across rows so they line up. */
  domain?: [number, number];
  /** How a value is written. Defaults to a signed percentage. */
  format?: (n: number) => string;
  className?: string;
}

export function signedPercent(n: number): string {
  const v = Math.round(n * 1000) / 10;
  if (v === 0) return '0%';
  return `${v > 0 ? '+' : '−'}${Math.abs(v)}%`;
}

/** Where the interval sits against zero, in words. */
export function intervalVerdict(low: number, high: number): 'above' | 'below' | 'includes' {
  if (low > 0) return 'above';
  if (high < 0) return 'below';
  return 'includes';
}

const VERDICT = {
  above: 'the whole interval is above no change',
  below: 'the whole interval is below no change',
  includes: 'the interval includes no change',
} as const;

export function EffectInterval({ label, estimate, low, high, level = 0.95, domain, format = signedPercent, className = '' }: EffectIntervalProps) {
  const id = useId();
  const lo = Math.min(low, high);
  const hi = Math.max(low, high);
  const reach = Math.max(Math.abs(lo), Math.abs(hi), Math.abs(estimate), 1e-9) * 1.15;
  const [d0, d1] = domain ?? [-reach, reach];
  const span = d1 - d0 || 1;
  const at = (v: number) => Math.min(100, Math.max(0, ((v - d0) / span) * 100));
  const verdict = intervalVerdict(lo, hi);
  const text = `${format(estimate)}, ${Math.round(level * 100)}% interval ${format(lo)} to ${format(hi)}; ${VERDICT[verdict]}.`;

  return (
    <figure aria-labelledby={`${id}-label`} aria-describedby={`${id}-text`} className={`min-w-0 ${className}`} data-verdict={verdict}>
      <div className="flex items-baseline justify-between gap-3 text-small">
        <figcaption id={`${id}-label`} className="text-ink-muted">{label}</figcaption>
        <span className="tabular-nums text-ink">{format(estimate)}</span>
      </div>
      <div className="relative mt-1 h-4" aria-hidden="true">
        <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 16" preserveAspectRatio="none">
          <line x1={0} x2={100} y1={8} y2={8} stroke="currentColor" strokeWidth={1} vectorEffect="non-scaling-stroke" className="text-ink-faint" />
          {d0 <= 0 && d1 >= 0 && (
            <line x1={at(0)} x2={at(0)} y1={1} y2={15} stroke="currentColor" strokeWidth={1} strokeDasharray="2 2" vectorEffect="non-scaling-stroke" className="text-ink" data-zero="" />
          )}
          <rect x={at(lo)} width={Math.max(0.5, at(hi) - at(lo))} y={6} height={4} rx={1} fill="currentColor" className="text-ink-muted" data-interval="" />
        </svg>
        <span className="absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink" style={{ left: `${at(estimate)}%` }} data-estimate="" />
      </div>
      <p id={`${id}-text`} className="text-xs tabular-nums text-ink-muted">{text}</p>
    </figure>
  );
}
