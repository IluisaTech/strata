/**
 * A box.
 *
 * One container for seven: `Card` (no frame), `Panel` and `SectionCard`
 * (bordered, titled), `Well` (sunken), `ChartCard` (bordered, titled, with an
 * action), `ClickableCard` (the box is the target) and `ResourceCard` (a
 * destination with a status). Three frames, one header idiom (`Section`'s),
 * one selection tint:
 *
 *  - `frame="none"`: no edge; a group of things on the page's own paper.
 *  - `frame="bordered"` (default): the panel edge and fill. A table inside
 *    runs to its edges (it sets `--gutter`), so there is never a box in a box.
 *  - `frame="sunken"`: a readout well inside a bordered box.
 *
 * With `onClick` the surface is a button, with `href` a link (your app's link
 * component, from `KitProvider`); its title is then plain text, not a heading, since a
 * heading inside a control is announced twice. `selected` is the accent tint
 * with a border that never changes width. `density="row"` is the same target
 * in a dense list: no edge, the hover fill only.
 *
 * `state` passes the state to the kit components inside, and draws the empty,
 * failed and refused messages inside the frame.
 */
import type { MouseEvent, ReactNode } from 'react';
import { useKit } from './KitProvider';
import { SectionDepthStep, SectionHeader, StateContent } from './Section';
import { RegionStatus, busyProps, useRegionState, type KitState } from './state';

export type SurfaceFrame = 'none' | 'bordered' | 'sunken';

export interface SurfaceProps {
  /**
   * The box's edge: `bordered` (the default) is the panel edge and fill,
   * `none` has no edge, `sunken` is a readout well inside a bordered box.
   */
  frame?: SurfaceFrame;
  /** A header row (Section's, at the `group` weight). */
  title?: ReactNode;
  /** One line under the title, shown or put behind a "?" as in `Section`. Drawn only with a `title`. */
  description?: ReactNode;
  /** Actions at the header's right. Not with `onClick`/`href` (a control inside a control). */
  actions?: ReactNode;
  /** A status beside the title (a `StatusTag`). */
  status?: ReactNode;
  /** A muted number after the title. Drawn only with a `title`. */
  count?: ReactNode;
  /** The whole surface is the target: a button. */
  onClick?: (event: MouseEvent<HTMLElement>) => void;
  /** The whole surface is the target: a link to a path in the app. */
  href?: string;
  /** The selected one of a set (the accent tint). With `onClick`, says `aria-pressed`. */
  selected?: boolean;
  /**
   * Turns off a clickable surface: a button is disabled, a link renders as a
   * plain box, and the text is drawn faint. Default `false`.
   */
  disabled?: boolean;
  /** `card` (default): padded box. `row`: a dense row target, no edge, hover fill. */
  density?: 'card' | 'row';
  /** No padding: the content runs to the edges (a table, a chart, a map). */
  flush?: boolean;
  /**
   * The box's state; inside an `AsyncRegion` the region's is used when unset.
   */
  state?: KitState;
  /** The failure to explain when `state` is `error`; it is shown inside the frame in place of the content. */
  error?: unknown;
  /** Called by the error message's Retry button. Without it, no Retry button is shown. */
  onRetry?: () => void;
  /** `state="empty"`: what to say. */
  empty?: ReactNode;
  /** Names the box for assistive technology when it has no title (a `region`). */
  label?: string;
  /** The element to render, `div` by default. Ignored when `onClick` or `href` makes the surface a button or a link. */
  as?: 'div' | 'section' | 'article' | 'li';
  /** The id of the outer element, whatever it renders as. */
  id?: string;
  className?: string;
  /** The box's content. It is replaced by a message when the state is empty, failed or refused. */
  children?: ReactNode;
  [data: `data-${string}`]: string | number | boolean | undefined;
}

function frameClass(frame: SurfaceFrame, density: 'card' | 'row', flush: boolean, interactive: boolean, selected: boolean): string {
  if (density === 'row') {
    return `s-corner-control ${flush ? '' : 'px-2 py-1.5'} ${selected ? 'bg-accent-weak' : interactive ? 'hover:bg-neutral-bg' : ''}`;
  }
  const pad = flush ? '' : 'p-4';
  if (frame === 'none') return `${flush ? '' : 'py-2'} ${selected ? 's-corner-surface bg-accent-weak' : ''}`;
  if (frame === 'sunken') return `s-corner-surface bg-sunken ${flush ? '' : 'px-3 py-2.5'}`;
  const edge = selected ? 'border-edge bg-accent-weak' : `border-edge bg-panel ${interactive ? 'hover:border-edge-hover' : ''}`;
  return `s-corner-surface border ${edge} ${pad} [--gutter:1rem] [--table-bg:var(--bg-surface)]`;
}

export function Surface({
  frame = 'bordered', title, description, actions, status, count, onClick, href, selected = false, disabled = false,
  density = 'card', flush = false, state, error, onRetry, empty, label, as = 'div', id, className = '', children, ...rest
}: SurfaceProps) {
  const { Link } = useKit();
  const view = useRegionState(state, { error, onRetry });
  const interactive = !!(onClick || href) && !disabled;
  const look = `${frameClass(frame, density, flush, interactive, selected)} min-w-0 text-left transition-colors ${disabled ? 'cursor-not-allowed text-ink-faint' : ''} ${className}`;
  const boxed = frame === 'bordered' && density === 'card' ? { 'data-section-boxed': '' } : {};
  const header = title != null && title !== false
    ? (
      <SectionHeader
        title={title} description={description} actions={interactive ? undefined : actions} status={status} count={count}
        weight="group" wide view={view} plain={interactive} className={flush ? 'px-4 pt-3' : ''}
      />
    )
    : null;
  const body = (
    <>
      <RegionStatus view={view} label={typeof title === 'string' ? title : label} />
      {header}
      <SectionDepthStep>
        <StateContent view={view} empty={empty}>{children}</StateContent>
      </SectionDepthStep>
    </>
  );
  const common = { id, 'data-surface': frame, 'data-density': density, ...boxed, ...busyProps(view), ...rest };
  if (href && !disabled) {
    return (
      <Link to={href} className={`block ${look}`} aria-current={selected ? 'true' : undefined} onClick={onClick} {...common}>
        {body}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} disabled={disabled} aria-pressed={selected} className={`block w-full ${look}`} {...common}>
        {body}
      </button>
    );
  }
  const Tag = as;
  const named = !title && label ? { role: 'region' as const, 'aria-label': label } : {};
  return <Tag className={look} {...named} {...common}>{body}</Tag>;
}
