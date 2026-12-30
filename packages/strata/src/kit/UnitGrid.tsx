/**
 * `UnitGrid` — a cell per node, GPU or slot, in its state's tone: a node
 * strip or a rack.
 *
 * The state comes from `STATUS` through `statusOf()`, like every other status,
 * so a node that is joining is violet here and in its tag. A hue from the
 * chart palette never stands for a state. Two drawings carry no tone: `empty`
 * (a dashed slot: not yet, or a spare) and `other` (a hatch: someone else's).
 */
import type { CSSProperties } from 'react';
import { STATUS, type StatusState } from './status';
import { statusOf } from './statusOf';
import { TONE_DOT, type Tone } from './Surfaces';

export interface Unit {
  id: string;
  /** What sits inside a `cell` ("7", "A3"). */
  label?: string;
  /** A status word (`running`, `joining`, `failed`), or `empty` / `other`. */
  state: string;
  /** The unit's name for assistive technology and the tooltip: "Node 7". */
  name?: string;
}

/** The look of a unit with no state tone. */
export type Blank = 'empty' | 'other';

const STRIP_FILL: Record<Tone, string> = {
  success: 'bg-success', warning: 'bg-warning', danger: 'bg-danger', info: 'bg-info', neutral: 'bg-ink-faint', violet: 'bg-violet',
};
const CELL_FILL: Record<Tone, string> = {
  success: 'bg-success-bg border-success-border text-success',
  warning: 'bg-warning-bg border-warning-border text-warning',
  danger: 'bg-danger-bg border-danger-border text-danger',
  info: 'bg-info-bg border-info-border text-info',
  neutral: 'bg-neutral-bg border-neutral-border text-ink-muted',
  violet: 'bg-violet-bg border-violet-border text-violet',
};
const BLANK_LOOK: Record<Blank, string> = {
  empty: 'border border-dashed border-edge-strong bg-sunken text-ink-faint',
  other: 'border border-edge text-ink-faint',
};
/** Someone else's slot: a hatch in the edge colour. */
const HATCH: CSSProperties = {
  backgroundImage: 'repeating-linear-gradient(135deg, var(--border-subtle) 0 2px, transparent 2px 5px)',
};
const BLANK_WORD: Record<Blank, string> = { empty: 'Not yet', other: 'Not yours' };

/**
 * The unit-grid colour rule (`TASTE.md` T-04): one colour per state word. A
 * unit takes its `STATUS` tone like every other status, so "Running" is the
 * same colour in a run's header and in its replica grid. A caller that wants
 * a grid to read "Healthy" passes `words` and a `healthy` state, not a
 * recoloured "Running".
 */
const GRID_TONE: Partial<Record<StatusState, Tone>> = {};

/** A unit's state as its legend key, its look and its word. Shared with `UnitStrip`. */
export function resolveUnit(state: string): { key: string; blank?: Blank; tone: Tone; word: string } {
  if (state === 'empty' || state === 'spare') return { key: 'empty', blank: 'empty', tone: 'neutral', word: BLANK_WORD.empty };
  if (state === 'other') return { key: 'other', blank: 'other', tone: 'neutral', word: BLANK_WORD.other };
  const s: StatusState = statusOf(state);
  return { key: s, tone: GRID_TONE[s] ?? STATUS[s].tone, word: STATUS[s].label };
}
const resolve = resolveUnit;
export { STRIP_FILL, BLANK_LOOK, HATCH };

/**
 * A cell per unit, a tone per state, and a legend that counts them.
 *
 * `strip` is a row of short bars (a run's nodes); `cell` is labelled squares
 * (a rack, a switch group).
 */
export function UnitGrid({
  units, label, size = 'strip', columns, legend = true, words, onSelect, selectedId, className = '',
}: {
  /** One entry per unit, in display order. Each unit's `state` picks its tone; `empty`, `spare` and `other` draw blank cells. */
  units: Unit[];
  /** The group's name: "Nodes in this run". The counts are added to it. */
  label: string;
  /** `strip` (default) draws a row of short bars, such as a run's nodes; `cell` draws labelled squares, such as a rack. */
  size?: 'strip' | 'cell';
  /** Units per row. Default: all of them in a strip up to 24, else 16; 8 cells. */
  columns?: number;
  /** Draws the legend of states and counts under the grid. Defaults to `true`; the counts stay in the grid's accessible name either way. */
  legend?: boolean;
  /** Better words than the state's for this grid: `{ running: 'Training' }`. */
  words?: Partial<Record<string, string>>;
  /** Makes each unit a button. */
  onSelect?: (id: string) => void;
  /** The `id` of the chosen unit, outlined and pressed. Use it with `onSelect`. */
  selectedId?: string;
  className?: string;
}) {
  const resolved = units.map((u) => ({ u, r: resolve(u.state) }));
  const groups: { key: string; word: string; tone: Tone; blank?: Blank; n: number }[] = [];
  for (const { r } of resolved) {
    const g = groups.find((x) => x.key === r.key);
    if (g) g.n += 1;
    else groups.push({ key: r.key, word: words?.[r.key] ?? r.word, tone: r.tone, blank: r.blank, n: 1 });
  }
  const summary = `${label}: ${groups.map((g) => `${g.n} ${g.word.toLowerCase()}`).join(', ')} of ${units.length}`;
  const cols = columns ?? (size === 'cell' ? 8 : units.length <= 24 ? Math.max(units.length, 1) : 16);

  return (
    <div className={`grid min-w-0 gap-2 ${className}`} data-unit-grid={size}>
      <div
        role="group"
        aria-label={summary}
        className={`grid ${size === 'strip' ? 'gap-0.5' : 'gap-1'}`}
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      >
        {resolved.map(({ u, r }, i) => {
          const name = `${u.name ?? `Unit ${u.label ?? i + 1}`}, ${(words?.[r.key] ?? r.word).toLowerCase()}`;
          const look = r.blank
            ? BLANK_LOOK[r.blank]
            : size === 'strip' ? STRIP_FILL[r.tone] : `border ${CELL_FILL[r.tone]}`;
          const shape = size === 'strip'
            ? 'h-3.5 rounded-sm'
            : 'flex aspect-[1/1.15] items-center justify-center rounded-sm text-xs font-medium tabular-nums';
          const chosen = selectedId === u.id ? 'outline outline-2 outline-offset-1 outline-accent' : '';
          const body = size === 'cell' ? <span aria-hidden>{u.label}</span> : null;
          return onSelect ? (
            <button
              key={u.id}
              type="button"
              aria-label={name}
              aria-pressed={selectedId === u.id}
              title={name}
              onClick={() => onSelect(u.id)}
              className={`${shape} ${look} ${chosen} motion-safe:transition-colors`}
              style={r.blank === 'other' ? HATCH : undefined}
            >
              {body}
            </button>
          ) : (
            <span
              key={u.id}
              role="img"
              aria-label={name}
              title={name}
              className={`${shape} ${look} ${chosen} motion-safe:transition-colors`}
              style={r.blank === 'other' ? HATCH : undefined}
            >
              {body}
            </span>
          );
        })}
      </div>
      {legend && (
        <ul aria-hidden className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
          {groups.map((g) => (
            // One legend idiom with StatusBar — a state is a dot, then "Running 7"
            // as one run with one space, the count in ink. A blank slot
            // (empty, someone else's) is not a state and keeps its square
            // swatch: its dashed edge or hatch is the key to the cells.
            <li key={g.key} className="inline-flex items-center gap-1.5" data-legend-item>
              {g.blank ? (
                <span className={`h-2.5 w-2.5 shrink-0 rounded-sm ${BLANK_LOOK[g.blank]}`} style={g.blank === 'other' ? HATCH : undefined} data-legend-key="swatch" />
              ) : (
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${TONE_DOT[g.tone]}`} data-legend-key="dot" />
              )}
              {/* The word and its count never wrap apart, whatever width the caller gives. */}
              <span data-legend-label className="whitespace-nowrap">{g.word}{' '}<span className="tabular-nums font-medium text-ink">{g.n}</span></span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
