/**
 * `DiffRows` — what a change does, row by row (a promotion, a proposed
 * change, a rules impact).
 *
 * Each row is tagged New, Edited or Removed, and an edited row shows the
 * value before and after. The tag is a word in a small tinted tag, so the
 * kind of change reads without its colour: New is success, Edited is info,
 * Removed is danger. `DiffSummary` writes the counts ("2 new · 1 edited ·
 * 1 removed", or "+2 / −1").
 */
import type { ReactNode } from 'react';

export type DiffChange = 'new' | 'edited' | 'removed';

export interface DiffRow {
  id: string;
  change: DiffChange;
  /** What changed: "a41e0d7 Fix tax rounding for EU orders", "tax.rounding". */
  label: ReactNode;
  /** The value before (edited, removed). */
  before?: ReactNode;
  /** The value after (new, edited). */
  after?: ReactNode;
}

const WORD: Record<DiffChange, string> = { new: 'New', edited: 'Edited', removed: 'Removed' };
const LOOK: Record<DiffChange, string> = {
  new: 'bg-success-bg text-success',
  edited: 'bg-info-bg text-info',
  removed: 'bg-danger-bg text-danger',
};

/** The counts of a diff, by kind. */
export function diffCounts(rows: Pick<DiffRow, 'change'>[]): Record<DiffChange, number> {
  const out: Record<DiffChange, number> = { new: 0, edited: 0, removed: 0 };
  for (const r of rows) out[r.change] += 1;
  return out;
}

/** "2 new · 1 edited · 1 removed", or in `signed` form "+2 / −1" (edits count on both sides). */
export function formatDiffSummary(rows: Pick<DiffRow, 'change'>[], signed = false): string {
  const c = diffCounts(rows);
  if (signed) return `+${c.new + c.edited} / −${c.removed + c.edited}`;
  const parts = (['new', 'edited', 'removed'] as DiffChange[]).filter((k) => c[k] > 0).map((k) => `${c[k]} ${k}`);
  return parts.length ? parts.join(' · ') : 'No changes';
}

/**
 * @deprecated Since 0.2.0: use `List preset="diff"`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function DiffRows({
  rows, label, summary = false, className = '',
}: {
  rows: DiffRow[];
  /** The list's name: "What 1.7.2 changes". */
  label: string;
  /** Draw the counts above the rows. */
  summary?: boolean;
  className?: string;
}) {
  return (
    <div className={`relative grid min-w-0 gap-1.5 ${className}`} data-diff-rows>
      {summary && <p className="text-xs tabular-nums text-ink-muted">{formatDiffSummary(rows)}</p>}
      <ul aria-label={label} className="grid min-w-0 gap-1">
        {rows.map((r) => (
          <li key={r.id} data-change={r.change} className="flex min-w-0 items-baseline gap-2 text-small text-ink">
            <span className={`shrink-0 rounded-sm px-1.5 text-xs font-medium ${LOOK[r.change]}`}>{WORD[r.change]}</span>
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {r.label}
              {(r.before != null || r.after != null) && (
                <span className="tabular-nums">
                  {r.label != null && ' '}
                  {r.before != null && (
                    <>
                      <span className="sr-only">from </span>
                      <del className="text-ink-muted">{r.before}</del>
                    </>
                  )}
                  {r.before != null && r.after != null && <span aria-hidden className="text-ink-faint"> → </span>}
                  {r.after != null && (
                    <>
                      <span className="sr-only">{r.before != null ? ' to ' : 'set to '}</span>
                      <ins className="no-underline">{r.after}</ins>
                    </>
                  )}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
