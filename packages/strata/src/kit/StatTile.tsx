/**
 * StatTile. One figure with its label. Drawn with the kit's shapes, not only its tokens:
 *  - no ring inside a card, and the label on the scale's label weight.
 */
import { useRef, type ReactNode } from 'react';
import { useValueTick } from './motion';
import { ChevronRight } from 'lucide-react';
import { TONE_TEXT, type Tone } from './Surfaces';
import { InlineError } from './InlineError';
import { PlaceholderPart, RegionStatus, SkeletonBar, busyProps, useRegionState, type KitState } from './state';

/**
 * One number, named.
 *
 * The icon well has no ring: a tile is already a framed `Surface`, and a ring
 * inside a border inside a grid of borders lets chrome outweigh data. The
 * label is in sentence case on the type scale's label weight, so the number
 * is the heaviest thing in the tile.
 */
export function StatTile({
  label, value, subtext, icon, onClick, muted = false, size = 'md', unit, tone, children, state, error, onRetry,
}: {
  /** What the number is ("Requests today"). Shown small above the value. */
  label: string;
  /** The figure. A number is formatted for the locale; `null` or unset shows "—". */
  value?: number | string | null;
  /** One muted line under the value ("of 10 GB"). */
  subtext?: string;
  /** A small glyph in a well above the label. */
  icon?: ReactNode;
  /** Makes the whole tile a button, for a figure that opens its detail. Ignored when `muted`. */
  onClick?: () => void;
  /** Dims the tile, for a figure that does not apply now; a muted tile is never clickable. Default `false`. */
  muted?: boolean;
  /**
   * `sm` is a compact tile for a row of facts under a title: tighter padding
   * and a smaller value. `md` (default) is the full tile.
   */
  size?: 'sm' | 'md';
  /** A unit set small after the value ("per 1M", "tok/s"). */
  unit?: string;
  /** The value's colour, when the number *is* a state (uptime 99.9%). Never decoration. */
  tone?: Tone;
  /** In place of `value`, for a fact that is not a number (input → output glyphs). */
  children?: ReactNode;
  /**
   * The figure's state. `loading` draws the label with a bar for the value;
   * `empty` draws "—"; `error` and `denied` say so in the tile. Inside an
   * `AsyncRegion` the region's state is used when unset.
   */
  state?: KitState;
  /** The failure shown with `state="error"`. */
  error?: unknown;
  /** Called by the Retry shown in the tile when the figure could not be read. */
  onRetry?: () => void;
}) {
  const view = useRegionState(state, { error, onRetry });
  // A figure that changes ticks into place rather than snapping (`useValueTick`, `motion.ts`).
  const figure = useRef<HTMLDivElement>(null);
  useValueTick(figure, value);
  const sm0 = size === 'sm';
  if (view.state === 'loading' || view.state === 'error' || view.state === 'denied') {
    return (
      <div className={`${sm0 ? 'px-3.5 py-3 s-corner-surface' : 'p-4 s-corner-surface'} min-w-0 border border-edge bg-panel text-left`} data-stat-tile data-stat-state={view.state} {...busyProps(view)}>
        <RegionStatus view={view} label={label} />
        <div className="text-xs font-medium text-ink-muted">{label}</div>
        {view.state === 'loading' && (
          <PlaceholderPart phase={view.phase} className={sm0 ? 'mt-2 pb-0.5' : 'mt-2.5 pb-1'}>
            <SkeletonBar tall className={sm0 ? 'w-16' : 'h-5 w-24'} />
          </PlaceholderPart>
        )}
        {view.state === 'error' && <div className="mt-1.5"><InlineError error={view.error ?? 'The figure could not be read.'} onRetry={view.onRetry} /></div>}
        {view.state === 'denied' && <p className="mt-1.5 text-small text-ink-muted">You do not have access to this figure.</p>}
      </div>
    );
  }
  if (view.state === 'empty') value = null;
  const display = value == null ? '—'
    : typeof value === 'number' ? value.toLocaleString() : value;
  const sm = size === 'sm';
  const opens = !!onClick && !muted;
  const content = (
    <>
      {icon && (
        <div className="flex items-center justify-between mb-3">
          <span className={`inline-flex items-center justify-center w-7 h-7 s-corner-control bg-neutral-bg ${
            muted ? 'text-ink-faint' : 'text-ink-muted'
          }`}>
            {icon}
          </span>
        </div>
      )}
      {/* A tile that opens its detail says so: a chevron beside the label, darker on hover. */}
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-medium text-ink-muted">{label}</div>
        {opens && <ChevronRight aria-hidden data-stat-opens className="h-3.5 w-3.5 shrink-0 text-ink-faint transition-colors group-hover:text-ink" />}
      </div>
      {children ? <div className="mt-1.5 min-w-0">{children}</div> : (
        <div ref={figure} className={`${sm ? 'text-base' : 'text-2xl'} font-semibold mt-1 tabular-nums ${tone ? TONE_TEXT[tone] : 'text-ink'}`}>
          {display}
          {unit && <span className="ml-1 text-small font-normal text-ink-muted">{unit}</span>}
        </div>
      )}
      {subtext && (
        <div className="text-xs text-ink-muted mt-0.5">{subtext}</div>
      )}
    </>
  );
  const base = `${sm ? 'px-3.5 py-3 s-corner-surface' : 'p-4 s-corner-surface'} min-w-0 border border-edge bg-panel text-left transition-colors ${
    muted ? 'opacity-70' : ''
  }`;
  return opens ? (
    <button type="button" onClick={onClick} className={`${base} group hover:border-edge-hover`}>
      {content}
    </button>
  ) : (
    <div className={base} data-stat-tile>{content}</div>
  );
}
