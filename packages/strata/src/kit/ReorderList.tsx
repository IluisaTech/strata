/**
 * `ReorderList` — an ordered list a person rearranges (a priority order, a
 * set of first-match rules).
 *
 * Each row has Up and Down buttons, and Alt+↑ / Alt+↓ on a focused row moves
 * it and keeps the focus on it. A `pinned` row stays where it is ("production
 * always comes first", "Everyone is the default"), and the others never cross
 * it. Rows whose place differs from `savedOrder` carry the violet edited
 * edge, so the list pairs with `PendingChangesBar` ("Save order"). The move
 * is said in words in a polite live region: "ci, moved to 2 of 4".
 *
 * Controlled: the caller holds the order and `onChange` gets the next one.
 * `moveItem` is the rule, exported for the caller's own tests.
 */
import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Button } from './Button';
import { EDITED_ROW_MARK } from './PendingChangesBar';

export interface ReorderItem {
  id: string;
  /** What the row is: "production". */
  label: ReactNode;
  /** One muted line: "Services and Machines always come first". */
  sub?: ReactNode;
  /** The row's name in the buttons and the announcement, when `label` is not text. */
  name?: string;
  /** Stays at its place; the others never cross it. */
  pinned?: boolean;
  /** Muted words where a pinned row's buttons would be: "default", "always first". */
  pinnedNote?: ReactNode;
  /** Anything at the row's end, before the buttons. */
  end?: ReactNode;
}

/**
 * The list after moving `id` by `by` (−1 up, +1 down), or the same list when
 * the move would leave the ends or touch a pinned row.
 */
export function moveItem<T extends { id: string; pinned?: boolean }>(items: T[], id: string, by: -1 | 1): T[] {
  const i = items.findIndex((x) => x.id === id);
  const j = i + by;
  if (i < 0 || j < 0 || j >= items.length || items[i].pinned || items[j].pinned) return items;
  const next = items.slice();
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

const nameOf = (it: ReorderItem) => it.name ?? (typeof it.label === 'string' ? it.label : it.id);

/**
 * @deprecated Since 0.2.0: use `List reorderable onReorder=…`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function ReorderList({
  label, items, onChange, savedOrder, numbered = true, disabled = false, className = '',
}: {
  /** The list's accessible name: "Environment priority". */
  label: string;
  items: ReorderItem[];
  /** The next order, after a move. */
  onChange: (next: ReorderItem[]) => void;
  /** The order as saved, by id; rows out of place carry the edited edge. */
  savedOrder?: string[];
  /** A position number before each row (1, 2, 3). */
  numbered?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  const rowRefs = useRef(new Map<string, HTMLLIElement>());
  const [said, setSaid] = useState('');

  const move = (id: string, by: -1 | 1, refocusRow: boolean) => {
    const next = moveItem(items, id, by);
    if (next === items) return;
    const at = next.findIndex((x) => x.id === id);
    const it = next[at];
    setSaid(`${nameOf(it)}, moved to ${at + 1} of ${next.length}`);
    onChange(next);
    if (refocusRow) requestAnimationFrame(() => rowRefs.current.get(id)?.focus());
  };

  const onKey = (e: KeyboardEvent<HTMLLIElement>, id: string) => {
    if (disabled || !e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    move(id, e.key === 'ArrowUp' ? -1 : 1, true);
  };

  return (
    <div className={`relative min-w-0 ${className}`}>
      <ol aria-label={label} className="m-0 list-none p-0">
        {items.map((it, i) => {
          const name = nameOf(it);
          const canUp = !it.pinned && i > 0 && !items[i - 1].pinned;
          const canDown = !it.pinned && i < items.length - 1 && !items[i + 1].pinned;
          const edited = savedOrder != null && savedOrder[i] !== it.id;
          return (
            <li
              key={it.id}
              ref={(el) => { if (el) rowRefs.current.set(it.id, el); else rowRefs.current.delete(it.id); }}
              tabIndex={it.pinned || disabled ? undefined : 0}
              aria-keyshortcuts={it.pinned || disabled ? undefined : 'Alt+ArrowUp Alt+ArrowDown'}
              aria-label={it.pinned ? undefined : `${name}, ${i + 1} of ${items.length}`}
              data-edited={edited || undefined}
              onKeyDown={(e) => onKey(e, it.id)}
              className={`grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-2 border-b border-edge py-2 pl-1 last:border-b-0 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${edited ? EDITED_ROW_MARK : ''}`}
            >
              <span className="text-xs tabular-nums text-ink-faint">{numbered ? i + 1 : ''}</span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-ink">{it.label}{edited && <span className="sr-only"> (edited)</span>}</span>
                {it.sub != null && <span className="block text-xs text-ink-muted">{it.sub}</span>}
              </span>
              <span className="flex items-center gap-2">
                {it.end}
                {it.pinned ? (
                  it.pinnedNote != null && <span className="text-xs text-ink-muted">{it.pinnedNote}</span>
                ) : (
                  <span className="inline-flex gap-0.5">
                    <Button size="icon-sm" variant="secondary" aria-label={`Move ${name} up`} disabled={disabled || !canUp} onClick={() => move(it.id, -1, false)}>
                      <span aria-hidden>↑</span>
                    </Button>
                    <Button size="icon-sm" variant="secondary" aria-label={`Move ${name} down`} disabled={disabled || !canDown} onClick={() => move(it.id, 1, false)}>
                      <span aria-hidden>↓</span>
                    </Button>
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="sr-only" role="status" aria-live="polite">{said}</p>
    </div>
  );
}
