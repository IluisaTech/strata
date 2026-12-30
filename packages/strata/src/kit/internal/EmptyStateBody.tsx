import type { ReactNode } from 'react';

/**
 * There is nothing here yet.
 *
 * One sentence, at most one action. `UnconfiguredState`'s rule — no button of
 * its own, the caller supplies it — is kept here too, so an empty list cannot
 * grow an affordance the surface has not decided it may offer.
 *
 * **Left-aligned, in place of the rows, with no picture.** A
 * glyph centred above two grey lines reads as an illustration slot with no
 * illustration; an empty state says what will appear here and offers the one
 * action, where the first row would have been. There is no `icon`.
 *
 * The kit's own drawing (DataTable's and the charts' empty rows); not
 * exported from the barrel. Apps use `StateMessage kind="empty"`.
 */
export function EmptyStateBody({
  message, hint, action, className = '', compact = false,
}: {
  message: string; hint?: ReactNode; action?: ReactNode; className?: string;
  /**
   * One line, for a section of a longer page that simply has nothing yet:
   * the message, the hint and the action in one row, on the same left edge
   * as the heading above it. Default `false`.
   */
  compact?: boolean;
}) {
  if (compact) {
    return (
      <div data-empty-state data-motion="state" className={`flex flex-wrap items-baseline gap-x-2 gap-y-1 py-3 ${className}`}>
        <p className="text-sm text-ink-muted">{message}</p>
        {hint && <p className="text-small text-ink-muted">{hint}</p>}
        {/* The one action sits with the
            sentence, on its left edge, never pushed to the far right. */}
        {action && <div className="flex items-center gap-2">{action}</div>}
      </div>
    );
  }
  return (
    <div data-empty-state data-motion="state" className={`py-5 ${className}`}>
      <p className="text-sm text-ink">{message}</p>
      {hint && <p className="mt-1 max-w-xl text-small text-ink-muted">{hint}</p>}
      {action && <div className="mt-3 flex items-center gap-2">{action}</div>}
    </div>
  );
}
