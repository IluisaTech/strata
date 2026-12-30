/**
 * Page n of m, with the two steps: two kit buttons and a count.
 */
import { Button } from './Button';

export function Pager({
  page, totalPages, onChange, className = 'mt-3',
}: {
  /** The current page, counting from 1. */
  page: number;
  /** How many pages there are. With one page or fewer the pager renders nothing. */
  totalPages: number;
  /** Called with the page to show when Prev or Next is pressed. The caller updates `page`. */
  onChange: (p: number) => void;
  /**
   * Its spacing. `mt-3` by default; a caller whose footer row already sets
   * the gap passes `''`, or the two margins add up.
   */
  className?: string;
}) {
  if (totalPages <= 1) return null;
  return (
    <div data-pager className={`flex items-center justify-end gap-1.5 text-xs text-ink-muted ${className}`}>
      <Button variant="ghost" size="sm" disabled={page <= 1} title={page <= 1 ? 'Already on the first page.' : undefined} onClick={() => onChange(page - 1)}>
        {/* The arrows are drawn, not read: a screen reader would say "leftwards arrow". */}
        <span aria-hidden>←</span> Prev
      </Button>
      <span className="px-2 tabular-nums">{page} / {totalPages}</span>
      {/* The last ghost's text ends on the content edge, not 12 px inside it
          (its own padding): the box hangs into the gutter by that padding. */}
      <Button variant="ghost" size="sm" className="-mr-3" disabled={page >= totalPages} title={page >= totalPages ? 'Already on the last page.' : undefined} onClick={() => onChange(page + 1)}>
        Next <span aria-hidden>→</span>
      </Button>
    </div>
  );
}
