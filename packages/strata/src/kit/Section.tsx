/**
 * A titled part of a page.
 *
 * One heading idiom for six: `SectionTitle`, `DetailSection`, the
 * `FormSection` legend, `SectionCard`'s heading, `Panel`'s title and the
 * hand-set `<h2 className="text-sm font-semibold">`. Its level comes from
 * where it sits — an `h2` on a page, one deeper inside another `Section` or a
 * `HeadingLevel value="section"` frame — so a section composed into another
 * page never has to be told.
 *
 * `weight` is how loud the heading is, not its level:
 *  - `page-section` (default): a part of a page, the section step;
 *  - `group`: a group inside a section or a box (a `Surface` title);
 *  - `legend`: a quiet label over a small group of facts. A group of fields
 *    is a `FormSection` (a `fieldset` with its legend), not a `Section`.
 *
 * `state` keeps the real title and draws the description as a bar while the
 * section loads; it passes the state to the kit components inside, and puts
 * the empty, failed and refused messages where the content would be.
 */
import { useContext, useId, type ReactNode } from 'react';
import { StateMessage } from './StateMessage';
import { SectionDepth } from './sectionDepth';
import { useAbout, useHeadingLevel } from './Surfaces';
import {
  PlaceholderPart, RefreshLine, RegionState, RegionStatus, SkeletonBar, busyProps, useRegionState,
  type KitState, type RegionStateValue,
} from './state';

export type SectionWeight = 'page-section' | 'group' | 'legend';

const HEAD: Record<SectionWeight, string> = {
  'page-section': 'text-sm font-semibold text-ink',
  group: 'text-small font-semibold text-ink',
  legend: 'text-xs font-medium text-ink-muted',
};

type Level = 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

/** The heading level a section at this depth takes. */
function useLevel(as?: Level): { Tag: Level; depth: number } {
  const frame = useHeadingLevel();
  const depth = useContext(SectionDepth);
  if (as) return { Tag: as, depth };
  const base = typeof frame === 'number' ? frame + 1 : frame === 'section' ? 3 : 2;
  return { Tag: `h${Math.min(6, base + depth)}` as Level, depth };
}

export interface SectionHeaderProps {
  /** The heading text. It stays on screen while the section loads. */
  title: ReactNode;
  /**
   * One line about the section, under the title. A short label, a non-string
   * node, or a sentence that states a consequence (cost, deletion, access) is
   * shown on screen; any other sentence sits behind a "?" beside the title.
   * `explain` overrides the choice. While loading it is drawn as a bar.
   */
  description?: ReactNode;
  /** Controls at the right end of the header row (buttons, a menu). */
  actions?: ReactNode;
  /** A muted number after the title. Omit it, or pass `false`, to show none. */
  count?: ReactNode;
  /** A status beside the title (a `StatusTag`). */
  status?: ReactNode;
  /**
   * How loud the heading is, not its level: `page-section` (the default) for
   * a part of a page, `group` for a group inside a section or a box, `legend`
   * for a quiet label over a few facts (a group of fields is a `FormSection`).
   */
  weight?: SectionWeight;
  /**
   * Where `description` goes: `inline` always shows it under the title,
   * `toggle` always puts it behind the "?". Unset, the kit decides from the
   * text (see `description`).
   */
  explain?: 'toggle' | 'inline';
  /**
   * The heading element. Unset, the level comes from nesting: `h2` on a page,
   * one deeper inside another `Section` or a `HeadingLevel value="section"`
   * frame, never past `h6`.
   */
  as?: Level;
  /** Full width instead of the reading column. */
  wide?: boolean;
  /**
   * The heading and its `actions` on one row, centred on each other, with no
   * space under the row: a header that sits flush on what follows (a
   * "Files changed" bar over a diff, a toolbar row over a list).
   */
  flush?: boolean;
  /** The state, for the description bar and the refresh line. */
  view?: RegionStateValue;
  /** The heading's own element is not a heading (a clickable Surface's title). */
  plain?: boolean;
  id?: string;
  className?: string;
}

/** The header row a `Section` and a titled `Surface` draw. */
export function SectionHeader({
  title, description, actions, count, status, weight = 'page-section', explain, as, wide = false, flush = false, view, plain = false, id, className = '',
}: SectionHeaderProps) {
  const { Tag } = useLevel(as);
  const loading = view?.state === 'loading';
  const about = useAbout(loading ? undefined : description, explain);
  const H = plain ? 'span' : Tag;
  const gap = flush ? '' : weight === 'legend' ? 'mb-2' : 'mb-block';
  return (
    <div data-section-header data-flush={flush ? '' : undefined} className={`${wide ? '' : 'max-w-3xl'} ${gap} ${className}`}>
      <div className={`flex flex-wrap ${flush ? 'items-center' : 'items-baseline'} justify-between gap-x-3 gap-y-1`}>
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-1.5">
            <H id={id} className={`${HEAD[weight]} ${plain ? 'block' : ''}`}>{title}</H>
            {count != null && count !== false && <span data-section-count className="text-small tabular-nums text-ink-faint">{count}</span>}
            {status}
            {about.button}
          </div>
          {loading && description
            ? <PlaceholderPart phase={view!.phase} className="mt-1.5"><SkeletonBar className="w-64 max-w-full" /></PlaceholderPart>
            : about.paragraph('mt-0.5 text-small text-ink-muted')}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      {(view?.state === 'refreshing') && <RefreshLine className="mt-1.5" />}
    </div>
  );
}

/** The content of a region in a state: the message for empty/error/denied, else the children with the state passed on. */
export function StateContent({ view, empty, errorSize = 'body', children }: { view: RegionStateValue; empty?: ReactNode; errorSize?: 'body' | 'small'; children?: ReactNode }) {
  if (view.state === 'error') return <StateMessage kind="error" compact error={view.error} onRetry={view.onRetry} className={errorSize === 'small' ? 'text-small' : ''} />;
  if (view.state === 'denied') return <StateMessage kind="denied" compact />;
  if (view.state === 'empty') {
    return <>{empty == null || typeof empty === 'string' ? <StateMessage kind="empty" compact what={empty ?? undefined} /> : empty}</>;
  }
  if (view.state === 'ready' && !view.owner) return <>{children}</>;
  return <RegionState value={{ state: view.state, phase: view.phase, error: view.error, onRetry: view.onRetry }}>{children}</RegionState>;
}

export interface SectionProps extends Omit<SectionHeaderProps, 'view' | 'plain' | 'className' | 'id'> {
  /**
   * The section's state; inside an `AsyncRegion` the region's is used when unset.
   */
  state?: KitState;
  /** The failure to explain when `state` is `error`; it is shown in place of the content. */
  error?: unknown;
  /** Called by the error message's Retry button. Without it, no Retry button is shown. */
  onRetry?: () => void;
  /**
   * The failure's type size: `body` (default) or `small`, the `InlineError`
   * size, for a settings page where several groups can fail at once and two
   * body-size red sentences would outshout the headings.
   */
  errorSize?: 'body' | 'small';
  /** `state="empty"`: what to say. */
  empty?: ReactNode;
  /** A hairline above the heading, for a seam between long sections. */
  ruled?: boolean;
  /** The anchor an on-this-page nav jumps to. */
  id?: string;
  /**
   * Names the `<section>` by its heading (`aria-labelledby`), so it is a `region` landmark a person can
   * jump to and a test can find by name. Default `false`: most sections are parts of one page, not landmarks.
   */
  labelled?: boolean;
  className?: string;
  /**
   * The section's content. It is replaced by a message when the state is
   * empty, failed or refused, and counts one heading level deeper.
   */
  children?: ReactNode;
}

export function Section({
  title, description, actions, count, status, weight = 'page-section', explain, as, wide = false, flush = false,
  state, error, onRetry, errorSize = 'body', empty, ruled = false, id, labelled = false, className = '', children,
}: SectionProps) {
  const depth = useContext(SectionDepth);
  const headingId = `${useId()}-heading`;
  const view = useRegionState(state, { error, onRetry });
  return (
    <section
      id={id}
      aria-labelledby={labelled ? headingId : undefined}
      data-section={weight}
      className={`min-w-0 scroll-mt-4 ${ruled ? 'border-t border-edge pt-6' : ''} ${className}`}
      {...busyProps(view)}
    >
      <RegionStatus view={view} />
      <SectionHeader
        title={title} description={description} actions={actions} count={count} status={status}
        weight={weight} explain={explain} as={as} wide={wide} flush={flush} view={view} id={labelled ? headingId : undefined}
      />
      <SectionDepth.Provider value={depth + 1}>
        <StateContent view={view} empty={empty} errorSize={errorSize}>{children}</StateContent>
      </SectionDepth.Provider>
    </section>
  );
}

/** A nested heading context: content under it counts one level deeper (a titled `Surface`). */
export function SectionDepthStep({ children }: { children?: ReactNode }) {
  const depth = useContext(SectionDepth);
  return <SectionDepth.Provider value={depth + 1}>{children}</SectionDepth.Provider>;
}
