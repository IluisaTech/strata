/**
 * The frame every kit chart sits in.
 *
 * A chart is a `<figure>`: its title is its accessible name, a sentence
 * generated from its data is its description, and the same numbers are a
 * real table inside the figure for screen readers only (visually hidden; no
 * visible toggle). The plot's keyboard cursor steps through every point and
 * says each one. A ⋯ menu shows only when the app passes its own `actions`.
 * Loading, empty and failed are the kit's own states, so a chart that could
 * not load says so the way a list does.
 *
 * The frame draws no border. A chart sits inside a `Card` (or a dashboard
 * panel) that already has one, and a line around the plot inside a line around
 * the card is "two hairlines", which the layout rules rule out.
 */
import { Fragment, useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal } from 'lucide-react';
import { Menu, type MenuEntry } from '../Menu';
import { Skeleton } from '../Surfaces';
import { EmptyStateBody } from '../internal/EmptyStateBody';
import { ErrorState } from '../ErrorState';
import type { Summary } from './model';
import { useAlignedHeader } from './axisColumn';

export type ChartHeight = 'sm' | 'md' | 'lg' | 'fill';

export const CHART_HEIGHT: Record<Exclude<ChartHeight, 'fill'>, string> = {
  sm: 'var(--chart-h-sm)',
  md: 'var(--chart-h-md)',
  lg: 'var(--chart-h-lg)',
};

export interface ChartStateProps {
  /** Rows the shape of a chart while the data is coming. */
  loading?: boolean;
  /** The thrown value — never a string made from it. */
  error?: unknown;
  /** Called by the Retry button shown with `error`. */
  onRetry?: () => void;
  /** What to say when there is nothing to draw. */
  emptyMessage?: string;
  /**
   * What the chart is for, read before the sentence generated from its data:
   * "Requests per minute against the 500 limit". Assistive technology only.
   */
  ariaDescription?: string;
  /** The app's own actions for this chart ("Download CSV", "Open in Explore"): a ⋯ menu, only when given. */
  actions?: MenuEntry[];
}

export interface ChartFrameProps extends ChartStateProps {
  title: string;
  /** One line under the title. The generated summary follows it. */
  description?: ReactNode;
  /** Keep the title for assistive technology only — a dashboard panel already shows it. */
  hideTitle?: boolean;
  /** The heading level of the title, when it is shown. */
  as?: 'h2' | 'h3' | 'h4';
  /** Generated from the data by the chart; never hand-written by a caller. */
  summary: Summary;
  /** Show the summary's facts under the title. On unless the chart is compact. */
  showFacts?: boolean;
  empty?: boolean;
  /** The plot. */
  children: ReactNode;
  /** The same numbers as a table: in the figure for screen readers only (visually hidden). */
  table: (id: string) => ReactNode;
  legend?: ReactNode;
  /** The live region, owned by the plot's keyboard. */
  live?: ReactNode;
  /** A small chart: no facts line. */
  compact?: boolean;
  /**
   * A compact chart's companion — the number a sparkline is the trend of.
   * It heads the frame, with the actions menu (if any) at its top right.
   */
  lead?: ReactNode;
  /**
   * Draws a compact chart in one row: its lead, the drawing, then `trail`
   * (the last value, "31.4 ± 0.8") and the actions menu (if any), as in a
   * list of benchmark rows.
   */
  inline?: boolean;
  /** An inline chart's value after its drawing. */
  trail?: ReactNode;
  /**
   * Where the chart's actions menu goes when the chart's surface already has
   * a header of its own — a dashboard panel puts it beside its other icons,
   * so every panel keeps its controls in one place. Nothing is drawn there
   * without `actions`.
   */
  toggleHost?: HTMLElement | null;
  /** Fill the parent's height (a dashboard panel). */
  fill?: boolean;
  className?: string;
}

export function ChartFrame({
  title, description, hideTitle = false, as: Tag = 'h3', summary, showFacts, empty = false,
  children, table, actions, legend, live, compact = false, lead, inline = false, trail, toggleHost, fill = false, className = '',
  loading = false, error, onRetry, emptyMessage = 'No data in this range.', ariaDescription,
}: ChartFrameProps) {
  const id = useId().replace(/:/g, '');
  const titleId = `${id}-title`;
  const summaryId = `${id}-summary`;
  const tableId = `${id}-table`;
  const ready = !loading && !error && !empty;
  const facts = showFacts ?? (!compact && !hideTitle);
  // Side-by-side charts in one ChartAxisGroup share a header height.
  const aligned = useAlignedHeader();

  const hosted = !!toggleHost;
  // No visible table and no menu of the kit's own: the table is for screen
  // readers, in the figure. The app's own actions, if any, are a ⋯ menu;
  // away from the figure (a panel header) its name says which chart it is for.
  const own = ready && !!actions?.length && (
    <Menu
      items={actions}
      icon={<MoreHorizontal aria-hidden className="h-4 w-4" />}
      size="icon-sm"
      variant="ghost"
      align="end"
      aria-label={`${title}: more`}
    />
  );
  const portal = hosted && own ? createPortal(own, toggleHost as HTMLElement) : null;
  const toggle = hosted ? null : own;

  // Where the menu sits. Under a visible title it is at the title's end;
  // with the title hidden (a dashboard panel names the chart in its own
  // header) it moves to the legend's row, so the plot does not sit under a
  // band that holds one button; in a compact chart it is beside the drawing.
  const caption = (
    <figcaption className={`min-w-0 ${hideTitle ? 'sr-only' : ''}`}>
      <Tag id={titleId} className="text-sm font-medium text-ink">{title}</Tag>
      {description && <p className="mt-0.5 text-xs text-ink-muted tabular-nums">{description}</p>}
      {ready && facts && <FactsLine facts={summary.facts} />}
    </figcaption>
  );

  let body: ReactNode;
  if (loading) body = <Skeleton rows={3} />;
  else if (error) body = <ErrorState error={error} onRetry={onRetry} />;
  else if (empty) body = <EmptyStateBody message={emptyMessage} className="py-6" />;
  else if (compact && inline) {
    body = (
      <>
        {/* The lead never yields to the drawing: in a narrow card the drawing moves to the next line instead of under the number.
            The number and its line sit together at the start; only the actions menu goes to the far end. */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1" data-chart-inline-row>
          {lead != null && lead !== false && <div className="shrink-0" data-chart-lead>{lead}</div>}
          <div className="relative shrink-0">{children}</div>
          {trail && <div className="shrink-0 whitespace-nowrap tabular-nums">{trail}</div>}
          {toggle && <div className="-mr-1 ml-auto shrink-0" data-chart-toggle>{toggle}</div>}
        </div>
      </>
    );
  } else if (compact) {
    body = (
      <>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">{lead}</div>
          {hideTitle && toggle && <div className="-mr-1 -mt-0.5 shrink-0">{toggle}</div>}
        </div>
        <div className={`relative min-w-0 ${lead ? 'mt-3' : 'mt-1'}`}>{children}</div>
      </>
    );
  } else {
    body = (
      <>
        <div className={fill ? 'relative min-h-0 flex-1' : 'relative'}>{children}</div>
        {((hideTitle && toggle) || legend) && (
          <div className="mt-3 flex items-start justify-between gap-3">
            <div className="min-w-0">{legend}</div>
            {hideTitle && toggle && <div className="-mr-1 shrink-0">{toggle}</div>}
          </div>
        )}
      </>
    );
  }

  return (
    <figure
      className={`relative m-0 min-w-0 ${fill ? 'flex h-full flex-col' : ''} ${className}`}
      aria-labelledby={titleId}
      aria-describedby={ready ? summaryId : undefined}
    >
      {hideTitle ? caption : (
        <div className="mb-3" style={{ minHeight: aligned.minHeight }} data-chart-head>
          <div ref={aligned.ref} className="flex items-start justify-between gap-3">
            {caption}
            {toggle && <div className="-mr-1 -mt-0.5 shrink-0">{toggle}</div>}
          </div>
        </div>
      )}
      <p id={summaryId} className="sr-only">{ariaDescription ? `${ariaDescription}. ${summary.sentence}` : summary.sentence}</p>
      {body}
      {/* The numbers as a table, for screen readers only: no focus stop, nothing drawn. */}
      {ready && <div className="sr-only" data-chart-sr-table>{table(tableId)}</div>}
      {live}
      {portal}
    </figure>
  );
}

/**
 * Hides the "·" of every fact run that starts a line. Exported for the test.
 */
export function markFactLineStarts(host: HTMLElement) {
  let prev: DOMRect | null = null;
  (Array.from(host.children) as HTMLElement[]).filter((c) => c.hasAttribute('data-chart-fact')).forEach((run) => {
    const r = run.getBoundingClientRect();
    const starts = !prev || r.top - prev.top > Math.max(1, r.height / 2);
    const sep = run.querySelector<HTMLElement>('[data-chart-fact-sep]');
    if (sep) sep.style.visibility = starts ? 'hidden' : '';
    run.toggleAttribute('data-line-start', starts);
    prev = r;
  });
}

/**
 * A chart's facts line ("Peak 0.09 on Oct 20 · Latest 21").
 *
 * - Each fact is one unbreakable run, so a label never parts from its value.
 * - A facts line never ends on "·". Glued to the fact *before* it, the "·"
 *   would end every wrapped line; instead it takes no layout width: it sits
 *   absolutely in the breakable gap before its run (widened with
 *   `word-spacing`), so a line can end only on a fact, and a run that
 *   starts a line hides its "·". Hiding an absolutely placed glyph cannot
 *   move a break, so the marking is stable. The same treatment as
 *   `DotFacts`, so one page has one dot-wrap behaviour.
 */
function FactsLine({ facts }: { facts: ReactNode[] }) {
  const host = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const el = host.current;
    if (!el) return undefined;
    const mark = () => markFactLineStarts(el);
    mark();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(mark);
    ro?.observe(el);
    let live = true;
    document.fonts?.ready?.then(() => { if (live) mark(); }).catch(() => {});
    return () => { live = false; ro?.disconnect(); };
  });
  return (
    // aria-hidden: the summary is read from the figure's own description.
    <p ref={host} className="mt-0.5 text-xs text-ink-muted tabular-nums [word-spacing:0.5em]" aria-hidden data-chart-facts>
      {facts.map((f, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          <span className="relative whitespace-nowrap [word-spacing:normal]" data-chart-fact>
            {i > 0 && (
              <span className="pointer-events-none absolute right-full top-0 mr-[0.4em] translate-x-1/2 select-none [line-height:normal] before:content-['·']" data-chart-fact-sep />
            )}
            {f}
          </span>
        </Fragment>
      ))}
    </p>
  );
}
