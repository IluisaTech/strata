/**
 * `ToggleChips` — a multi-select filter as pills with a check box (benchmark
 * suites, say). One choice of view is a `SegmentedControl`;
 * this is for "show any of these".
 *
 * The chips wrap by default. `overflow="menu"` keeps them on one line and
 * folds the ones that do not fit into an "N more" menu of check rows (the
 * collapse rule, `collapse.ts`, README "A row folds by its container"): lowest `priority`
 * first, later first between equals. A chip that is on, and the add chip,
 * never fold, so turning a chip on from the menu brings it into the row.
 */
import { Check, Plus } from 'lucide-react';
import { useFold } from './collapse';
import { Menu } from './Menu';

export interface ToggleChip<T extends string> {
  value: T;
  label: string;
  /** With `overflow="menu"`: how long the chip stays in the row when room is short. Higher stays longer (default 0). */
  priority?: number;
}

const NO_SQUEEZE = { flexShrink: 0, whiteSpace: 'nowrap' } as const;
const ADD_KEY = 'strata:add';

export function ToggleChips<T extends string>({
  options, value, onChange, label, onAdd, addLabel = 'Add', single = false, className = '', overflow = 'wrap',
}: {
  /** The chips, in display order. */
  options: ToggleChip<T>[];
  /** The chips that are on. */
  value: T[];
  /** Called with the whole new set of chips that are on, after a chip is pressed. */
  onChange: (next: T[]) => void;
  /** The group's name: "Benchmarks". */
  label: string;
  /** A dashed chip at the end that adds an option. */
  onAdd?: () => void;
  /** The add chip's text. Defaults to "Add". Drawn only with `onAdd`. */
  addLabel?: string;
  /**
   * One at a time (a filter with an "any" state): pressing a chip makes it the
   * only one on, pressing it again turns it off; no check box is drawn.
   */
  single?: boolean;
  /** `wrap` (default): the chips wrap onto more lines. `menu`: one line; what does not fit goes into an "N more" menu (the chips that never fold wrap only when they alone do not fit). */
  overflow?: 'wrap' | 'menu';
  className?: string;
}) {
  const toggle = (v: T) => onChange(
    single
      ? (value.includes(v) ? [] : [v])
      : (value.includes(v) ? value.filter((x) => x !== v) : [...value, v]),
  );
  const folding = overflow === 'menu';
  const fold = useFold<HTMLDivElement>(
    [...options.map((o) => ({ key: o.value, priority: o.priority, pinned: value.includes(o.value) })), ...(onAdd ? [{ key: ADD_KEY, pinned: true }] : [])],
    { enabled: folding, gap: 8, more: 72 },
  );
  const out = new Set(folding ? fold.folded : []);
  const rest = options.filter((o) => out.has(o.value));
  return (
    <div ref={fold.ref} role="group" aria-label={label} data-toggle-chips data-folded={folding ? rest.length : undefined}
      // In `menu` mode the row still wraps, as a last resort: when the chips that
      // never fold (the pressed ones, Add) are wider than the row on their own,
      // they take a second line rather than run out of the container.
      className={`flex items-center gap-2 flex-wrap ${folding ? 'min-w-0' : ''} ${className}`}>
      {options.filter((o) => !out.has(o.value)).map((o) => {
        const on = value.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            data-fold-key={folding ? o.value : undefined}
            onClick={() => toggle(o.value)}
            // One line each: a chip squeezed onto two lines is a fold that came too late.
            style={folding ? NO_SQUEEZE : undefined}
            // `min-h-8` below `sm`: a 32 px tap target on a phone.
            className={`inline-flex min-h-8 items-center gap-2 rounded-full border px-3 py-1 text-small transition-colors sm:min-h-0 ${
              on ? 'border-edge-strong bg-panel text-ink' : 'border-edge bg-canvas text-ink-muted hover:text-ink'
            }`}
          >
            {!single && <span
              aria-hidden
              className={`inline-flex h-3 w-3 shrink-0 items-center justify-center rounded-sm border ${
                on ? 'border-action bg-action text-action-fg' : 'border-edge-strong'
              }`}
            >
              {on && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
            </span>}
            {o.label}
          </button>
        );
      })}
      {rest.length > 0 && (
        <span data-fold-more className="inline-flex shrink-0">
          <Menu variant="ghost" size="sm" label={`${rest.length} more`} aria-label={`${label}: ${rest.length} more`}
            items={rest.map((o) => ({ label: o.label, checked: false, onSelect: () => toggle(o.value) }))} />
        </span>
      )}
      {onAdd && (
        <button
          type="button"
          data-fold-key={folding ? ADD_KEY : undefined}
          onClick={onAdd}
          style={folding ? NO_SQUEEZE : undefined}
          className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-dashed border-edge-strong px-3 py-1 text-small text-ink-muted hover:text-ink sm:min-h-0"
        >
          <Plus aria-hidden className="h-3 w-3" />
          {addLabel}
        </button>
      )}
    </div>
  );
}
