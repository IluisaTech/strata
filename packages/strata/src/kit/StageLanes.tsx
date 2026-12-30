/**
 * `StageLanes` and `StageCard` — things grouped by stage, worst first.
 *
 * One column per stage (Dev · Staging · Prod, and "No stage" only when one
 * exists), each headed by its name and a count. Inside a lane the cards are
 * ordered worst first: failing, needs attention, in transition, then the rest.
 * Below `md` the lanes stack into one column.
 */
import type { ReactNode } from 'react';
import { STATUS, type StatusState } from './status';
import { StatusTag } from './StatusTag';
import type { Tone } from './Surfaces';

/** Worst first: what failed, what needs a person, what is moving, then the rest. */
const TONE_RANK: Record<Tone, number> = { danger: 0, warning: 1, violet: 2, info: 3, success: 4, neutral: 5 };

/**
 * A stable sort, worst state first. Items with the same tone keep the order
 * they came in, so a caller's secondary order (name, last deploy) survives.
 */
export function worstFirst<T>(items: T[], stateOf: (item: T) => StatusState): T[] {
  return items
    .map((item, i) => ({ item, i, r: TONE_RANK[(STATUS[stateOf(item)] ?? STATUS.unknown).tone] }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.item);
}

export interface StageLane<T> {
  id: string;
  /** "Dev", "Staging", "Prod", "No stage". */
  label: string;
  items: T[];
}

/**
 * Columns of compact cards, one per stage, each with its count.
 *
 * The lanes sort their own cards worst first (`stateOf`); a lane with nothing
 * in it is left out unless `keepEmpty`, so a filter that empties a stage
 * does not leave a hole.
 */
export function StageLanes<T>({
  lanes, itemKey, stateOf, renderCard, label, keepEmpty = false, empty, className = '',
}: {
  lanes: StageLane<T>[];
  itemKey: (item: T) => string;
  /** The item's state, for the worst-first order. */
  stateOf: (item: T) => StatusState;
  /** One card, usually a `StageCard`. */
  renderCard: (item: T) => ReactNode;
  /** The whole group's name: "Environments by stage". */
  label: string;
  /** Show a lane with no cards (its count is 0). */
  keepEmpty?: boolean;
  /** What to say when every lane is empty, and in a lane kept empty. */
  empty?: ReactNode;
  className?: string;
}) {
  const shown = keepEmpty ? lanes : lanes.filter((l) => l.items.length > 0);
  if (shown.length === 0) {
    return empty ? <div className={className}>{empty}</div> : null;
  }
  const cols = Math.min(Math.max(shown.length, 1), 4);
  const MD_COLS: Record<number, string> = { 1: 'md:grid-cols-1', 2: 'md:grid-cols-2', 3: 'md:grid-cols-3', 4: 'md:grid-cols-4' };
  return (
    <div role="group" aria-label={label} data-stage-lanes className={`grid min-w-0 grid-cols-1 gap-3 ${MD_COLS[cols]} ${className}`}>
      {shown.map((lane) => (
        <section key={lane.id} aria-label={`${lane.label}, ${lane.items.length}`} className="grid min-w-0 content-start gap-2">
          <h3 className="flex items-baseline justify-between gap-2 text-xs font-medium text-ink-muted">
            <span className="truncate">{lane.label}</span>
            <span aria-hidden className="tabular-nums">{lane.items.length}</span>
          </h3>
          {lane.items.length === 0 && (
            <p className="py-3 text-xs text-ink-muted">{empty ?? 'Nothing here.'}</p>
          )}
          <ul className="grid min-w-0 gap-2">
            {worstFirst(lane.items, stateOf).map((item) => (
              <li key={itemKey(item)} className="min-w-0">{renderCard(item)}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/**
 * A compact card in a lane: the name with a dot and a word, then whatever the
 * area draws (a rollout bar, version chips), then a meta line (an `ActorLine`).
 * The whole card is the target: a link with `href`, else a button.
 */
export function StageCard({
  title, state, stateLabel, children, meta, selected = false, href, onSelect, className = '',
}: {
  title: ReactNode;
  state: StatusState;
  /** Better words than the state's; the tone stays the state's. */
  stateLabel?: ReactNode;
  /** The rollout bar, version chips. */
  children?: ReactNode;
  /** One muted line: "Yours · by Release agent for Dana Kim · 1 min ago". */
  meta?: ReactNode;
  selected?: boolean;
  href?: string;
  onSelect?: () => void;
  className?: string;
}) {
  const shape = `grid w-full min-w-0 gap-1.5 rounded-lg border bg-panel px-3 py-2.5 text-left transition-colors focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
    selected ? 'border-edge bg-accent-weak' : 'border-edge hover:border-edge-hover'
  } ${className}`;
  const body = (
    <>
      <span className="flex min-w-0 items-baseline justify-between gap-2">
        <span className="truncate text-sm font-medium text-ink">{title}</span>
        <StatusTag state={state} label={stateLabel} className="shrink-0" />
      </span>
      {children}
      {meta != null && <span className="truncate text-xs text-ink-muted">{meta}</span>}
    </>
  );
  if (href) {
    return (
      <a
        href={href}
        aria-current={selected ? 'true' : undefined}
        onClick={(e) => {
          if (!onSelect || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          onSelect();
        }}
        data-stage-card
        className={`${shape} no-underline`}
      >
        {body}
      </a>
    );
  }
  return (
    <button type="button" aria-pressed={onSelect ? selected : undefined} onClick={onSelect} data-stage-card className={shape}>
      {body}
    </button>
  );
}
