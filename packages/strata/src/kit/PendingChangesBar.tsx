/**
 * `PendingChangesBar` — edits that are staged, not applied.
 *
 * An edit stages, the edited row is tinted violet with a corner mark (a
 * change in transition, `TASTE.md` T-03), and one bar says how many are
 * waiting, with Discard and the one primary that applies them ("Apply",
 * "Review and open change request", "Publish", "Save order"). With nothing
 * staged the bar is not drawn.
 */
import type { ReactNode } from 'react';
import { Button } from './Button';

/** The edited-row marker: a violet tint and a corner mark (`table.css`). For a row that is not a `DataTable` row. */
export const EDITED_ROW_MARK = 'strata-edited';

export function PendingChangesBar({
  count, noun = ['change', 'changes'], primaryLabel, onPrimary, onDiscard, busy = false, disabled = false, error, className = '',
}: {
  /** How many edits are staged. 0 draws nothing. */
  count: number;
  /** The singular and plural: `['change', 'changes']`, `['rule', 'rules']`. */
  noun?: [string, string];
  /** "Apply", "Review and open change request", "Publish", "Save order". */
  primaryLabel: string;
  onPrimary: () => void;
  onDiscard: () => void;
  /** The primary is running; both buttons wait. */
  busy?: boolean;
  /** The primary cannot run yet (a field is invalid); Discard still works. */
  disabled?: boolean;
  /** The last attempt failed: one sentence, from the error contract. */
  error?: ReactNode;
  className?: string;
}) {
  if (count <= 0) return null;
  return (
    <div
      role="region"
      aria-label="Changes not applied"
      data-pending-changes
      className={`grid min-w-0 gap-1.5 rounded-lg border border-edge-strong bg-panel px-3 py-2 ${className}`}
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p aria-live="polite" className="inline-flex items-center gap-2 text-sm text-ink">
          <span aria-hidden className="strata-edited h-3 w-3 shrink-0 rounded-sm border border-edge" />
          <span><span className="font-semibold tabular-nums">{count}</span> {count === 1 ? noun[0] : noun[1]} not applied</span>
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="ghost" size="sm" onClick={onDiscard} disabled={busy}>Discard</Button>
          <Button variant="primary" size="sm" onClick={onPrimary} disabled={busy || disabled} busy={busy}>{primaryLabel}</Button>
        </div>
      </div>
      {error != null && error !== false && <p role="alert" className="text-xs text-danger">{error}</p>}
    </div>
  );
}
