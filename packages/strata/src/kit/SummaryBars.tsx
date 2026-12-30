/**
 * A column's summary drawn as bars you can press. `columns` is a histogram
 * (each bin a bar, its height the bin's share of the tallest); `share` is a few values as
 * one bar laid flat (each value a stretch, its width the value's share).
 *
 * Each bar is a toggle button named in words ("10–20: 412 rows"), with
 * `aria-pressed` for the bin that filters the view. The set is one toolbar:
 * Tab enters at the pressed bar (else the first), ← → Home End move along
 * it, Enter or Space presses. The bar's whole slot is the hit area, so a
 * short bar is as easy to press as a tall one.
 */
import { useRef, type KeyboardEvent } from 'react';

export interface SummaryBin {
  key: string;
  /** The count (or share) the bar is drawn from. */
  size: number;
  /** The bin in words: "10–20", "eu-west", "empty". */
  label: string;
  /** The count in words for the name, after the label (default: the size). */
  count?: string;
  pressed?: boolean;
}

const FOCUS = 'focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent';
const tone = (on: boolean) => (on ? 'bg-ink' : 'bg-ink-faint opacity-50 group-hover:opacity-80');

export function SummaryBars({
  label, bins, onPick, orientation = 'columns', className = '',
}: {
  /** Names the toolbar: "Duration: filter by range". */
  label: string;
  bins: SummaryBin[];
  onPick: (key: string) => void;
  orientation?: 'columns' | 'share';
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const entry = Math.max(0, bins.findIndex((b) => b.pressed));
  const max = Math.max(1, ...bins.map((b) => b.size));
  const sum = bins.reduce((n, b) => n + Math.max(0, b.size), 0) || 1;

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const all = Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('[data-summary-bin]') ?? []);
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    const to = e.key === 'ArrowRight' ? Math.min(all.length - 1, at + 1)
      : e.key === 'ArrowLeft' ? Math.max(0, at - 1)
      : e.key === 'Home' ? 0
      : e.key === 'End' ? all.length - 1
      : -1;
    if (to < 0) return;
    e.preventDefault();
    all[to].focus();
  };

  const columns = orientation === 'columns';
  return (
    <div
      ref={ref}
      role="toolbar"
      aria-label={label}
      data-summary-bars={orientation}
      onKeyDown={onKey}
      className={columns
        ? `flex h-6 w-24 items-stretch gap-px ${className}`
        : `flex h-2.5 w-24 gap-px overflow-hidden rounded-sm bg-sunken ${className}`}
    >
      {bins.map((b, i) => {
        const on = !!b.pressed;
        const name = `${b.label}: ${b.count ?? b.size}`;
        return (
          <button
            key={b.key}
            type="button"
            data-summary-bin={b.key}
            aria-pressed={on}
            aria-label={name}
            title={name}
            tabIndex={i === entry ? 0 : -1}
            onClick={() => onPick(b.key)}
            className={`group relative flex min-w-0 ${columns ? 'flex-1 items-end rounded-sm' : 'h-full'} ${FOCUS}`}
            style={columns ? undefined : { width: `${Math.max(2, (Math.max(0, b.size) / sum) * 100)}%` }}
          >
            <span
              aria-hidden
              data-on={on || undefined}
              className={`block w-full ${columns ? 'rounded-sm' : 'h-full'} ${tone(on)}`}
              style={columns ? { height: `${Math.max(4, (Math.max(0, b.size) / max) * 100)}%` } : undefined}
            />
          </button>
        );
      })}
    </div>
  );
}
