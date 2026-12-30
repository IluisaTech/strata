/**
 * The instrument pieces: a bordered panel, the
 * well that holds its readouts, and a run's header.
 *
 * None constructs anything at import, so each ships only with the screens
 * that draw it.
 */
import { useContext, type ReactNode } from 'react';
import type { StatusState } from './status';
import { StatusTag } from './StatusTag';
import { SectionDepth } from './sectionDepth';
import { headingAt, useHeadingLevel } from './Surfaces';
import { PageActions, type PageAction } from './Actions';

/**
 * An instrument: a figure with its own controls, or a live run. Its title,
 * controls, figure and status line sit inside one bordered plane; a list, a
 * form or a detail page is not an instrument and stays on the page.
 *
 * @deprecated Since 0.2.0: use `Surface title=… status=… actions=…`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function Panel({
  title, status, tag, actions, children, className = '', label, plain = false,
}: {
  /** "Placement", "Run". A heading: h3 on its own or in one `Section`, one deeper per further `Section` around it, and under a numeric `HeadingLevel` one below the frame. */
  title?: ReactNode;
  /** One line under the title, in tabular figures: "Running on 17 of 20 · 2 join in 15 min". */
  status?: ReactNode;
  /** A `StatusTag` or a word ("Estimate") beside the title. */
  tag?: ReactNode;
  /** A `SegmentedControl` or buttons at the right of the title. */
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
  /** The region's name when there is no title. */
  label?: string;
  /** No box of its own: the surface around it already draws the edge (a docked pane). */
  plain?: boolean;
}) {
  const head = title != null || tag != null || actions != null;
  // Under a numeric `HeadingLevel`, one below the frame (plus the `Section`s
  // inside it). Otherwise h3, as in 0.1.0, and one deeper per `Section` beyond
  // the first around it: a panel sits inside a page section, never beside it.
  const frame = useHeadingLevel();
  const depth = useContext(SectionDepth);
  const Title = headingAt(frame, 1 + depth) ?? (`h${Math.min(6, Math.max(3, (frame === 'section' ? 3 : 2) + depth))}` as 'h3');
  return (
    <section
      aria-label={title == null ? label : undefined}
      data-panel
      data-section-boxed={plain ? undefined : true}
      // A boxed panel's gutter is its padding, so a table inside it runs to
      // its border, not 2 rem past it (as in `SectionCard`).
      className={`grid min-w-0 content-start gap-3 ${plain ? '' : 's-corner-surface border border-edge bg-panel p-4 [--gutter:1rem] [--table-bg:var(--bg-surface)]'} ${className}`}
    >
      {head && (
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex min-w-0 items-center gap-2">
            {title != null && <Title className="truncate text-sm font-semibold text-ink">{title}</Title>}
            {tag}
          </div>
          {actions && <div className="flex min-w-0 flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {status != null && <p className="-mt-1 text-small tabular-nums text-ink">{status}</p>}
      {children}
    </section>
  );
}

/**
 * The readout inside a panel: a step down to the canvas, so the numbers a
 * control moves read as one block. Only inside a `Panel` or a `SectionCard`.
 *
 * @deprecated Since 0.2.0: use `Surface frame="sunken"`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function Well({ children, className = '', label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <div
      role={label ? 'group' : undefined}
      aria-label={label}
      data-well
      // A well: a sunken fill, no border.
      className={`min-w-0 s-corner-surface bg-sunken px-3 py-2.5 text-sm ${className}`}
    >
      {children}
    </div>
  );
}


/**
 * The top of a run: where it is, what it is called, its state and how long it
 * has been in it, and one line that says what is happening. The state is a dot
 * and a word like every other status, so the same word has the same colour in
 * the header and the grid under it.
 */
export function RunHeader({
  crumbs, title, state, stateLabel, stateOf, elapsed, status, actions, secondary, className = '', inline = true, as: Title = 'h2',
}: {
  /** Where the run lives: ["Compute", "Jobs"]. */
  crumbs?: ReactNode[];
  /** The run's name. An h2. */
  title: ReactNode;
  /**
   * The page form's heading level. `h1` when the run header is the page's one
   * title (a run's own page); `h2` (the default) inside a page whose bar is
   * already the h1.
   */
  as?: 'h1' | 'h2';
  state: StatusState;
  /** Better words than the state's ("Running on 17 of 20"); the tone stays the state's. */
  stateLabel?: ReactNode;
  /**
   * Whose state and actions these are, when the title is not the run: a run's
   * Logs view is titled "Logs", so the state reads "Logs · Run ● Running"
   * and never as the log's own state.
   */
  stateOf?: ReactNode;
  /** How long it has been running: "1 h 31 min". */
  elapsed?: ReactNode;
  /** One line: "Running on 17 of 20 · 2 join in 15 min". */
  status?: ReactNode;
  /** Buttons after the pill. With `secondary`, the one primary. */
  actions?: ReactNode;
  /**
   * The run's other actions ("Re-run all", "Cancel run"): buttons from `md`
   * up, one ⋯ menu on a phone, as in `PageHeading`.
   */
  secondary?: PageAction[];
  className?: string;
  /**
   * The page form (the default): an 18 px title with the state pill and the
   * clock inline after it, actions at the right end, and `status` as the one
   * line under it. `inline={false}` gives the panel form: a 15 px title, with
   * the pill and the clock at the right beside the actions.
   */
  inline?: boolean;
}) {
  const pill = <StatusTag state={state} label={stateLabel} className="text-small" />;
  if (inline) {
    return (
      <header data-run-header className={`grid min-w-0 gap-1 ${className}`}>
        {crumbs && crumbs.length > 0 && (
          <p className="truncate text-xs text-ink-muted">
            {crumbs.map((c, i) => (
              <span key={i}>{i > 0 && <span aria-hidden> › </span>}{c}</span>
            ))}
          </p>
        )}
        <div className="flex min-w-0 items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
            {/* The page title step: 18 px (`TASTE.md` T-05). */}
            <Title className="min-w-0 truncate text-lg font-semibold text-ink">{title}</Title>
            {stateOf != null && <span className="text-small text-ink-muted" data-run-state-of><span aria-hidden>· </span>{stateOf}</span>}
            {pill}
            {elapsed != null && <span className="text-small tabular-nums text-ink-muted">{elapsed}</span>}
          </div>
          {secondary?.length
            ? <div className="shrink-0"><PageActions primary={actions} secondary={secondary} menuLabel="Run actions" /></div>
            : actions && <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">{actions}</div>}
        </div>
        {status != null && <p className="text-small text-ink-muted">{status}</p>}
      </header>
    );
  }
  return (
    <header data-run-header className={`grid min-w-0 gap-1 ${className}`}>
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          {crumbs && crumbs.length > 0 && (
            <p className="truncate text-xs text-ink-muted">
              {crumbs.map((c, i) => (
                <span key={i}>{i > 0 && <span aria-hidden> › </span>}{c}</span>
              ))}
            </p>
          )}
          <Title className="truncate text-base font-semibold text-ink">{title}</Title>
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
          {pill}
          {elapsed != null && <span className="text-xs tabular-nums text-ink-muted">{elapsed}</span>}
          {secondary?.length ? <PageActions primary={actions} secondary={secondary} menuLabel="Run actions" /> : actions}
        </div>
      </div>
      {status != null && <p className="text-small tabular-nums text-ink">{status}</p>}
    </header>
  );
}
