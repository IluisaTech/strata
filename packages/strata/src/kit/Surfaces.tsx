/**
 * Surfaces, headings and the two states every list needs.
 *
 *  - **No card inside a card.** A *section* of a page is a heading plus
 *    content on the canvas — a framed `Surface` is for a thing with an edge (a
 *    table, a list, a tile), and it never contains one.
 *  - **No uppercase micro-label above a section.** It gives chrome the same
 *    weight as data on every screen. Where a heading is needed, use a
 *    `Section` heading; otherwise nothing.
 *  - **The `h1` is the object's name, in the content, at title size.**
 *    `PageHeading` renders it once, with the page's one primary action in its
 *    action slot.
 */
import { Fragment, createContext, isValidElement, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react';
import { HelpCircle, Plus, X } from 'lucide-react';
import { PageActions, PageActionsSlotContext, type PageAction } from './Actions';
import { naturalWidth } from './collapse';
import { Button } from './Button';
import { trackAttrs } from '../slots/core';
import { StateMessage } from './StateMessage';
import { SectionDepth } from './sectionDepth';
import { EmptyStateBody } from './internal/EmptyStateBody';
import { PlaceholderPart, RegionStatus, SkeletonBar, busyProps, useRegionState, type KitState, type RegionStateValue } from './state';
import { StillLoading, useStillLoading } from './StillLoading.js';

/**
 * A group of things that belong together. Never nested inside another `Card`.
 *
 * A card is not a box and not a pair of rules: ruled above and below, two
 * cards (or a card under a heading's rule) draw **doubled lines**. It is a
 * grouping on the page's own paper: whitespace separates it from the next
 * thing, and the only lines are the hairlines between rows inside it.
 *
 * @deprecated Since 0.2.0: use `Surface frame="none"`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function Card({
  className = '', padded = false, children,
}: { className?: string; padded?: boolean; children: ReactNode }) {
  return (
    <div data-card className={`${padded ? 'py-2' : ''} ${className}`}>
      {children}
    </div>
  );
}

/**
 * Which level a `PageHeading` renders at inside a frame that knows. When the
 * app bar is chrome, the shell says "the section's heading is this page's
 * `h1`" once, here, instead of in every section. A panel rendered both in an
 * inbox (under the inbox's own heading) and as a settings section gets the
 * right level in each.
 */
//
// `section`: a page that composes other pages' sections under one title
// renders their `PageHeading`s as `h2` at the section
// step, so the page has one title and the rest read as its sections.
//
// A number (1–6) starts the outline at that level: a `PageHeading` under it is
// `h<n>`, a `Section` one deeper, a `Panel` one below the `Section` it sits in
// (or one below the frame on its own). Sections outside the frame do not count.
// A page that shows a live example of a page (a docs site) wraps the example in
// the level of the example's own title, so its headings sit under it.
export type HeadingLevelValue = 'h1' | 'h2' | 'section' | 1 | 2 | 3 | 4 | 5 | 6;
const HeadingLevelContext = createContext<HeadingLevelValue | null>(null);
export function HeadingLevel({ value, children }: { value: HeadingLevelValue; children: ReactNode }) {
  const framed = <HeadingLevelContext.Provider value={value}>{children}</HeadingLevelContext.Provider>;
  // A number starts the outline afresh: the sections the frame sits in do not deepen what is inside it.
  return typeof value === 'number' ? <SectionDepth.Provider value={0}>{framed}</SectionDepth.Provider> : framed;
}

/** The frame's heading level (`Section` reads it to pick its own). */
export function useHeadingLevel(): HeadingLevelValue | null {
  return useContext(HeadingLevelContext);
}

type HeadingTag = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
/** A numeric frame's heading `step` levels below its start, capped at h6; `undefined` for a named frame. */
export function headingAt(frame: HeadingLevelValue | null, step: number): HeadingTag | undefined {
  return typeof frame === 'number' ? (`h${Math.min(6, frame + step)}` as HeadingTag) : undefined;
}

/**
 * Whether a slot has anything to draw. A fragment whose children are all
 * `false` is truthy, and a `min-h-4` meta line would draw it as a blank 16 px
 * band. Fragments and arrays are looked through; any other element
 * counts as content (and the slot is `empty:hidden` should it render nothing).
 */
export function hasContent(node: ReactNode): boolean {
  if (node == null || node === false || node === true || node === '') return false;
  if (Array.isArray(node)) return node.some(hasContent);
  if (isValidElement(node) && node.type === Fragment) return hasContent((node.props as { children?: ReactNode }).children);
  return true;
}

/**
 * The page heading — the one header idiom, and the one place a primary action
 * is allowed to sit.
 *
 * `as="h1"` is the default because on a content page this *is* the document's
 * heading; a surface that puts its name in an app bar passes `as="h2"`, so
 * there is never a second `h1`.
 */
export function PageHeading({
  title, description, meta, reason, action, secondary, switcher, as, className = '', explain = 'toggle', wrapActions = false,
}: {
  /** The page's title. It never wraps to make room for an action: the action drops to its own row instead. */
  title: ReactNode;
  /**
   * Why the page's main action is off, or the constraint the reader must know
   * before acting ("Uploads are off: you can read this collection, not add to
   * it"). Always on screen under the title, never behind the "?". Use this,
   * not `description`, for it.
   */
  reason?: ReactNode;
  /**
   * What this page is for. **Not shown by default**: it sits behind the "?"
   * beside the title (`explain="toggle"`, the default), or on screen with
   * `explain="inline"` for the rare page whose one line is information the
   * reader needs before acting. A short phrase with no closing punctuation
   * ("Ready to run") is treated as a status and always shown.
   */
  description?: ReactNode;
  /** The status line: status, ids, counts — the facts that qualify the title. Mono. */
  meta?: ReactNode;
  /**
   * The page's primary action, at the heading's right. On a phone it shares
   * the title's row when both fit, and drops to a full-width row under the
   * heading when they do not. With `secondary`, this is the primary.
   */
  action?: ReactNode;
  /** Keep custom action rows within the available width, including beside a sidebar. */
  wrapActions?: boolean;
  /**
   * The page's other actions. With these the action slot is a
   * toolbar: buttons from `md` up, one ⋯ menu below it, and on a phone
   * the primary and the ⋯ stay on the title's row instead of wrapping onto a
   * row of their own. `action` is then the primary.
   */
  secondary?: PageAction[];
  /**
   * A view switch for the content under the heading ("Releases | Contracts").
   * It is not an action: from `sm` up it sits before the actions, on the
   * heading's right; on a phone it takes its own row on the content edge,
   * after the heading's text and any dropped action row.
   */
  switcher?: ReactNode;
  /**
   * The heading element, `h1` by default. Pass `h2` when something else on the
   * page is already the `h1`. Inside a `HeadingLevel` frame the frame's level wins.
   */
  as?: 'h1' | 'h2';
  className?: string;
  /** Where `description` goes: `toggle` (the default) behind the "?", `inline` on screen under the title. */
  explain?: 'toggle' | 'inline';
}) {
  const framed = useContext(HeadingLevelContext);
  const sectionStep = framed === 'section';
  const Tag = headingAt(framed, 0) ?? (sectionStep ? 'h2' : (framed as 'h1' | 'h2' | null) ?? as ?? 'h1');
  const [open, setOpen] = useState(false);
  const aboutId = useId();
  // A short phrase with no sentence stop ("Ready to run", "No data yet",
  // "Developer environment") is a **status**, not an explainer: hiding it
  // behind "?" would hide what the page is about. A status shows inline; a
  // sentence about what the page is for goes behind the "?".
  const statusLike = typeof description === 'string'
    && description.trim().length <= 60 && !/[.!?:]$/.test(description.trim());
  const toggled = explain === 'toggle' && !!description && !statusLike;
  // A lone primary ("Get a key", "New key") takes the title's row on a phone too, not a row of its own
  // under the meta, left-aligned — the grid applies with any action.
  const phoneGrid = !!secondary?.length || !!action;
  const span = phoneGrid ? 'max-sm:col-span-2' : '';
  // **A page title never wraps because of a
  // heading action.** The action shares the title's row on a phone only when
  // both fit on it at their natural one-line widths; otherwise it drops to a
  // row of its own under the heading's text, full width. Measured, because
  // "fits" depends on the title's and the action's real widths (a long title
  // beside a 140 px select, a short one beside three buttons).
  const rootRef = useRef<HTMLDivElement>(null);
  const titleRowRef = useRef<HTMLDivElement>(null);
  const actionRef = useRef<HTMLDivElement>(null);
  const [actionRow, setActionRow] = useState(false);
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!phoneGrid || !root) return undefined;
    const measure = () => {
      const next = !headingRowFits(root, titleRowRef.current, actionRef.current);
      setActionRow((prev) => (prev === next ? prev : next));
    };
    measure();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    ro?.observe(root);
    let live = true;
    document.fonts?.ready?.then(() => { if (live) measure(); }).catch(() => {});
    return () => { live = false; ro?.disconnect(); };
  }, [phoneGrid, title, action, secondary?.length]);
  // On the title's row: column 2 of row 1. On its own row: both columns,
  // after the meta. Right-aligned either way (`justify-end`), so a dropped
  // primary keeps the heading's right edge.
  // The room the secondaries fold to (the collapse rule): what the heading
  // leaves beside the title (and the switcher, which shares the row from
  // `sm` up), or the whole row once the actions have dropped under it.
  const slotCtx = useMemo(() => ({
    full: () => rootRef.current?.clientWidth ?? 0,
    beside: () => {
      const root = rootRef.current;
      if (!root) return 0;
      const title = titleRowRef.current ? naturalWidth(titleRowRef.current) : 0;
      const sw = root.querySelector<HTMLElement>('[data-page-switcher]');
      const swW = sw ? sw.getBoundingClientRect().width + 16 : 0;
      return root.clientWidth - title - 16 - swW;
    },
    watch: () => rootRef.current,
  }), []);
  const actionCell = actionRow
    ? 'max-sm:col-span-2 max-sm:mt-2'
    : 'max-sm:col-start-2 max-sm:row-start-1';
  return (
    // `data-page-heading` is the hook `SidePanel` measures: a panel opens
    // below this row so the action it was opened from stays visible.
    //
    // One header contract. No rule under it (a plane change or a
    // line, never both — and the page *is* the plane), the title at one size
    // on every app, the status line in the facts' face, actions right.
    //
    // With `secondary`, the primary
    // and the ⋯ stay on the title's row on a phone — and only the title row.
    // The page is a two-column grid there and the title column `contents`, so
    // the meta, the reason and the description run the full width under it
    // instead of wrapping word by word in a 120 px column beside the buttons.
    <div ref={rootRef} data-page-heading data-action-row={actionRow || undefined} className={`flex ${phoneGrid ? 'max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:gap-y-0 sm:flex-wrap' : 'flex-wrap'} items-start justify-between gap-x-4 gap-y-2 ${sectionStep ? 'mb-block' : 'mb-2.5'} ${className}`}>
      <div className={`min-w-0 ${phoneGrid ? 'max-sm:contents' : ''}`}>
        <div ref={titleRowRef} data-page-title-row className={`flex min-w-0 items-center gap-1 ${sectionStep ? '' : 'max-sm:min-h-8'} ${phoneGrid ? `max-sm:col-start-1 max-sm:row-start-1 max-sm:min-h-8 ${actionRow ? 'max-sm:col-span-2' : ''}` : ''}`}>
          {/* A page title is 18 px semibold, a section 14 px.
              A page title's row is 32 px on a phone with or without an action, so an empty page's
              heading sits where the populated one does. */}
          <Tag className={`${sectionStep ? 'text-sm' : 'text-lg'} font-semibold text-ink min-w-0`}>{title}</Tag>
          {toggled && (
            // The "?" is the kit's glyph button, the same ghost icon target as every
            // other icon action, on every page that has an explainer.
            <Button
              variant="ghost"
              size="icon-sm"
              aria-expanded={open}
              aria-controls={aboutId}
              aria-label="About this page"
              title="About this page"
              onClick={() => setOpen((v) => !v)}
            >
              {/* 14 px in the muted ink: at 12 px the thin strokes
                 antialias to #86878e, a step fainter than the ink. */}
              <HelpCircle className="h-3.5 w-3.5 text-ink-muted" aria-hidden data-about-glyph />
            </Button>
          )}
        </div>
        {/* The slot is at least one
            meta line box tall (`text-meta` is 12/16), so a lone skeleton bar —
            blockified into a 10 px flex item here — keeps the loaded
            heading's height at every width without a caller wrapper. */}
        {hasContent(meta) && <div data-page-meta className={`flex min-h-4 flex-wrap empty:hidden items-center gap-x-3 gap-y-1 mt-1 text-meta text-ink-muted ${span}`}>{meta}</div>}
        {reason != null && reason !== false && (
          <p data-page-reason className={`mt-1.5 max-w-2xl text-small text-ink-muted ${span}`}>{reason}</p>
        )}
        {description && (
          <p
            id={aboutId}
            hidden={toggled && !open}
            className={`mt-1.5 max-w-2xl text-small text-ink-muted ${span}`}
          >
            {description}
          </p>
        )}
      </div>
      {/* Below `sm` the actions wrap inside the gutter rather than run past it,
          a caller's own row of buttons too. */}
      {secondary?.length
        ? <div ref={actionRef} className={`shrink-0 sm:order-2 ${actionCell} ${actionRow ? 'max-sm:flex max-sm:justify-end' : ''}`}><PageActionsSlotContext.Provider value={slotCtx}><PageActions primary={action} secondary={secondary} /></PageActionsSlotContext.Provider></div>
        : action && (
          <div
            ref={actionRef}
            data-page-action
            className={`flex min-w-0 max-w-full flex-wrap items-center gap-2 sm:order-2 ${actionCell} max-sm:justify-end max-sm:[&>div]:justify-end max-sm:[&>div]:min-w-0 max-sm:[&>div]:flex-wrap ${wrapActions ? 'sm:max-w-full sm:shrink' : 'sm:max-w-none sm:shrink-0'}`}
          >
            {action}
          </div>
        )}
      {/* After the actions in the DOM, so on a phone
          it flows to its own full-width row under them, start-aligned; from
          `sm` up `order-1` + `ml-auto` put it before the actions on the right.
          From `sm` up the
          slot is at least the 32 px action row tall, so a 30 px segmented
          control centres on the button beside it instead of top-aligning. */}
      {switcher && (
        <div data-page-switcher className="flex min-w-0 max-w-full items-center max-sm:col-span-2 max-sm:mt-2 max-sm:w-full max-sm:justify-start sm:order-1 sm:ml-auto sm:min-h-8 sm:shrink-0">
          {switcher}
        </div>
      )}
    </div>
  );
}

/**
 * Whether a heading's title and its action fit on one row at their natural
 * one-line widths. The title row (title + "?") and the action
 * are measured as `max-content` for one synchronous read and restored, so the
 * answer does not depend on where the action currently sits (no flip-flop).
 * Exported for the test.
 */
export function headingRowFits(root: HTMLElement, titleRow: HTMLElement | null, action: HTMLElement | null): boolean {
  if (!titleRow || !action) return true;
  const avail = root.clientWidth;
  if (!avail) return true; // not laid out (a hidden tab, a test DOM)
  const natural = (el: HTMLElement, nowrap?: HTMLElement | null) => {
    const prev = { width: el.style.width, maxWidth: el.style.maxWidth };
    const prevWs = nowrap?.style.whiteSpace;
    el.style.width = 'max-content';
    el.style.maxWidth = 'none';
    if (nowrap) nowrap.style.whiteSpace = 'nowrap';
    const w = el.getBoundingClientRect().width;
    el.style.width = prev.width;
    el.style.maxWidth = prev.maxWidth;
    if (nowrap) nowrap.style.whiteSpace = prevWs ?? '';
    return w;
  };
  const titleW = natural(titleRow, titleRow.firstElementChild as HTMLElement | null);
  const actionW = natural(action);
  const GAP = 16; // gap-x-4
  return titleW + GAP + actionW <= avail;
}

/**
 * Fewer descriptors: a long explanation belongs in the docs. A section's
 * description is **behind the "?" by default**, as a page's is. It
 * stays on screen only when the reader needs it to act now:
 *  - it is not a plain string (a count, a revision, a link — facts, built in code);
 *  - it is a short status-like phrase (no sentence stop);
 *  - it names a consequence or a constraint: a cost, something permanent or
 *    destroyed, downtime, a limit, an expiry, why something is off;
 *  - or the caller says so with `explain="inline"`.
 * Everything else — what the section is for, what a concept means — is one
 * press away, and its long form belongs in the docs.
 */
const CONSEQUENCE = /\$\d|\b(costs?|price[ds]?|charge[ds]?|bill(ed|ing)?|paid|pay\b|irreversib|undo(ne)?\b|permanent|delet|destroy|downtime|restart|interrupt|disabled|limit|quota|at most|maximum|expire|revok|overwrit|replace[ds]?\b|lose\b|lost\b|cannot|can't|won't|must\b|requires?\b|shown once|read (it )?back|leave (it )?empty|exactly as shown|anyone on the internet|nothing can|never touched|nothing is changed|pinned|can see|is shared|visible to|access to|blocked|nobody else|may reach)/i;

export function explainsInline(description: ReactNode, explain?: 'toggle' | 'inline'): boolean {
  if (explain === 'inline') return true;
  if (explain === 'toggle') return false;
  if (typeof description !== 'string') return true;
  const text = description.trim();
  if (text.length <= 60 && !/[.!?:]$/.test(text)) return true;
  return CONSEQUENCE.test(text);
}

/** The "?" beside a heading that shows or hides its description. */
function AboutButton({ open, onToggle, controls, label }: { open: boolean; onToggle: () => void; controls: string; label: string }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      aria-label={label}
      title={label}
      onClick={onToggle}
      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center s-corner-control align-middle transition-colors ${
        open ? 'bg-sunken text-ink' : 'text-ink-muted hover:bg-sunken hover:text-ink'}`}
    >
      <HelpCircle className="h-3.5 w-3.5" aria-hidden data-about-glyph />
    </button>
  );
}

/**
 * The shared half of a heading with a description: whether it is toggled,
 * the "?" and the paragraph. Used by `Section` and `FormSection`.
 */
export function useAbout(description: ReactNode, explain: 'toggle' | 'inline' | undefined, label = 'About this section', givenId?: string) {
  const [open, setOpen] = useState(false);
  const ownId = useId();
  const id = givenId ?? ownId;
  const toggled = !!description && !explainsInline(description, explain);
  const button = toggled ? <AboutButton open={open} onToggle={() => setOpen((v) => !v)} controls={id} label={label} /> : null;
  const paragraph = (className: string) => (description
    ? <p id={id} hidden={toggled && !open} className={className}>{description}</p>
    : null);
  return { button, paragraph };
}

/**
 * A section inside a page: a heading and its content, on the canvas.
 *
 * @deprecated Since 0.2.0: use `Section title=… actions=…`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function SectionTitle({
  title, description, action, className = '', explain,
}: {
  title: ReactNode;
  /** Behind the "?" unless it is a fact, a status or a consequence (see `explainsInline`). */
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  explain?: 'toggle' | 'inline';
}) {
  const about = useAbout(description, explain);
  return (
    // `max-w-3xl` by default: a section heading and its action belong at the
    // two ends of the *reading column*, not at the two ends of a 1920 px page,
    // ~1700 px from the words it acts on. A section whose content is a table passes
    // `className="max-w-none"`.
    <div className={`flex max-w-3xl flex-wrap items-baseline justify-between gap-3 mb-block ${className}`}>
      <div className="min-w-0">
        <div className="flex min-w-0 items-center gap-1">
          <h2 className="text-sm font-semibold text-ink">{title}</h2>
          {about.button}
        </div>
        {about.paragraph('mt-0.5 text-small text-ink-muted')}
      </div>
      {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
    </div>
  );
}

/**
 * A section of a detail page, flat on the canvas.
 *
 * A detail page is not a stack of bordered cards: a panel is reserved for an
 * instrument (`Panel`). This is the other shape: a
 * `SectionTitle` and its content on the page's own paper, whitespace between
 * sections and no box. `ruled` draws one hairline above the heading, for a
 * long page whose sections need a seam; never a rule under the heading.
 *
 * Put `KeyValues`, a flat `DataTable`, a `SentenceRows` list or a form inside
 * it. Two columns on a wide page: put the sections in a `DetailGrid`. An empty
 * section is an `EmptyState compact`, unfenced, with its one action at left.
 *
 * @deprecated Since 0.2.0: use `Section title=… ruled`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function DetailSection({
  title, description, action, explain, ruled = false, id, className = '', children,
}: {
  title: ReactNode;
  /** Behind the "?" unless it is a fact, a status or a consequence (`explainsInline`). */
  description?: ReactNode;
  /** One action for the whole section, at the heading's right ("Edit"). */
  action?: ReactNode;
  explain?: 'toggle' | 'inline';
  /** A hairline above the heading, for a seam between long sections. */
  ruled?: boolean;
  /** The anchor an on-this-page nav jumps to. */
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} data-detail-section className={`min-w-0 scroll-mt-4 ${ruled ? 'border-t border-edge pt-6' : ''} ${className}`}>
      <SectionTitle title={title} description={description} action={action} explain={explain} className="max-w-none" />
      {children}
    </section>
  );
}

/** Six tones: violet is a thing on its way — joining, checking, provisioning. */
export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'violet';

/**
 * The page canvas — a full step below the panel, so a card visibly sits on it.
 *
 * It is a class name rather than a component because the surfaces that use
 * it are app shells, which own their own `<div>`.
 */
export const PAGE_BG = 'page-canvas';

export const TONE_TEXT: Record<Tone, string> = {
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
  info: 'text-info',
  neutral: 'text-ink-muted',
  violet: 'text-violet',
};

/** The dot's fill, per tone. The dot is the part that carries the state. */
export const TONE_DOT: Record<Tone, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-info',
  neutral: 'bg-ink-faint',
  violet: 'bg-violet',
};

/**
 * What a thing *is* (a type, a protocol, a role) — never what state it is in.
 *
 * `onRemove` is there because a tag in an editable list needs a dismiss, and
 * a bare `×` beside the tag is a ~14 px target outside the tag it removes.
 * The tag owns it, the way
 * `Callout` owns its own dismiss — one target, one place to get its label
 * right, and it sizes with the tag rather than with the button scale.
 */
export function TypeTag({
  title, className = '', onRemove, removeLabel, children,
}: {
  /** A native tooltip on the tag (the `title` attribute). */
  title?: string;
  className?: string;
  /** Makes the tag removable. `removeLabel` is the control's accessible name. */
  onRemove?: () => void;
  /** The remove button's accessible name ("Remove admin"). Pass it whenever `onRemove` is set. */
  removeLabel?: string;
  /** The tag's text. */
  children: ReactNode;
}) {
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 rounded-sm bg-neutral-bg px-1.5 py-0.5 text-xs font-medium text-ink-muted ${className}`}
    >
      {children}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={removeLabel}
          className="-mr-0.5 inline-flex h-4 w-4 items-center justify-center rounded-sm text-ink-faint
            hover:bg-danger-bg hover:text-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <X className="w-3 h-3" aria-hidden />
        </button>
      )}
    </span>
  );
}

// Said once per page load, not per render or per instance.
let emptyStateWarned = false;

/**
 * There is nothing here yet.
 *
 * @deprecated Since 0.2.0: use `StateMessage kind="empty"` (`message` → `what`,
 * `hint` → `why`); development logs a warning once. See `DEPRECATIONS` (from
 * `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function EmptyState({ message, hint, action, className = '', compact = false }: Parameters<typeof EmptyStateBody>[0]) {
  useEffect(() => {
    if (emptyStateWarned || !import.meta.env?.DEV) return;
    emptyStateWarned = true;
    console.warn('EmptyState is deprecated (T-16): use <StateMessage kind="empty" what="…" why="…" />. `message` becomes `what` and `hint` becomes `why`; `action` and `compact` carry over.');
  }, []);
  return <EmptyStateBody message={message} hint={hint} action={action} className={className} compact={compact} />;
}

/**
 * Placeholder rows the shape of the rows that are coming, so the page does
 * not jump when they land.
 *
 * @deprecated Since 0.2.0: use the component's own `state="loading"`, or `AsyncRegion placeholder`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function Skeleton({ rows = 5, className = '' }: {
  /** How many placeholder rows to draw; about as many as you expect to land. */
  rows?: number;
  className?: string;
}) {
  const late = useStillLoading();
  return (
    <div data-skeleton-rows className={`relative ${late ? '' : 'animate-pulse'} ${className}`} aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>
      {late && <StillLoading />}
      {Array.from({ length: late ? rows - 1 : rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 h-9 border-b border-edge last:border-b-0">
          <div className="h-2.5 w-2/5 rounded-sm bg-neutral-bg" />
          <div className="h-2.5 w-1/5 rounded-sm bg-neutral-bg" />
          <div className="ml-auto h-2.5 w-16 rounded-sm bg-neutral-bg" />
        </div>
      ))}
    </div>
  );
}

/**
 * Label/value pairs, read as pairs.
 *
 * In a full-width row with the value right-aligned, "Cluster" and
 * "cluster-a" sit ~1000 px apart on a 1085 px page and the eye has to travel
 * the width of the screen to pair them. A definition grid puts the
 * value next to its label and lets the page be as wide as it likes.
 */
const KeyValuesRows = createContext(false);
const NarrowPaneContext = createContext(false);

/**
 * Marks a narrow side pane (the `ReadoutSplit` readout): a `KeyValues` inside
 * it with no `variant` takes `rows`, because the grid's label column
 * leaves a 20rem pane's value no room and breaks an email mid-word.
 */
export function NarrowPane({ children }: { children: ReactNode }) {
  return <NarrowPaneContext.Provider value>{children}</NarrowPaneContext.Provider>;
}

const KeyValuesStateContext = createContext<RegionStateValue | null>(null);
const KeyValuesSentence = createContext(false);

/**
 * `variant="rows"`: one fact per
 * ruled row, the label on the left and the value right-aligned in tabular
 * figures — for a narrow instrument panel beside a run or a chart, where the grid's
 * label column would leave the value no room.
 *
 * `variant="sentence"` sets the facts in one line, label then value, parted
 * by a dot ("Region us-east · Owner Ada Park"), for a summary under a title.
 * `state` draws the facts' own placeholder (the labels, with a bar for each
 * value) and the empty, failed and refused states in their place.
 */
export function KeyValues({
  children, className = '', variant, state, error, onRetry, empty, ...rest
}: {
  /** The facts: `KeyValue` elements. */
  children: ReactNode;
  className?: string;
  /**
   * `grid` is a label column beside a value column; `rows` is one fact per
   * ruled row with the value right-aligned, for a narrow panel; `sentence`
   * sets the facts in one line parted by dots. Unset, it is `rows` inside a
   * narrow pane and `grid` elsewhere.
   */
  variant?: 'grid' | 'rows' | 'sentence';
  /**
   * The facts' state; inside an `AsyncRegion` the region's is used when this is not set.
   */
  state?: KitState;
  /**
   * `state="error"`: the failure.
   */
  error?: unknown;
  /** Called by the error message's Retry button. Without it, no Retry button is shown. */
  onRetry?: () => void;
  /**
   * `state="empty"`: what to say (a `StateMessage` by default).
   */
  empty?: ReactNode;
  /**
   * An id for the `<dl>` itself; `data-*` attributes land there too, with no wrapper.
   */
  id?: string;
  [data: `data-${string}`]: string | number | boolean | undefined;
}) {
  const narrow = useContext(NarrowPaneContext);
  const view = useRegionState(state, { error, onRetry });
  if (view.state === 'error' || view.state === 'denied' || view.state === 'empty') {
    return (
      <div {...rest} data-key-values-state={view.state} className={className}>
        {view.state === 'error' && <StateMessage kind="error" compact error={view.error} onRetry={view.onRetry} />}
        {view.state === 'denied' && <StateMessage kind="denied" compact />}
        {view.state === 'empty' && (empty == null || typeof empty === 'string'
          ? <StateMessage kind="empty" compact what={(empty as string | undefined) ?? 'No details yet.'} />
          : empty)}
      </div>
    );
  }
  const shown = variant ?? (narrow ? 'rows' : 'grid');
  const busy = busyProps(view);
  const status = <RegionStatus view={view} />;
  const wrap = (dl: ReactNode) => (
    <KeyValuesStateContext.Provider value={view.state === 'ready' ? null : view}>
      {view.owner ? <>{status}{dl}</> : dl}
    </KeyValuesStateContext.Provider>
  );
  if (shown === 'sentence') {
    return wrap(
      <KeyValuesSentence.Provider value>
        <dl {...rest} {...busy} data-key-values="sentence" className={`flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-small ${className}`}>{children}</dl>
      </KeyValuesSentence.Provider>,
    );
  }
  if (shown === 'rows') {
    return wrap(
      <KeyValuesRows.Provider value>
        <dl {...rest} {...busy} className={`text-small ${className}`}>{children}</dl>
      </KeyValuesRows.Provider>,
    );
  }
  return wrap(
    // The label column fits the longest label, capped at 9rem, so short labels
    // leave no air after them; on a
    // phone the pairs stay side by side in a 7rem column instead of stacking
    // with wide gaps, and a long label wraps inside its column.
    <dl {...rest} {...busy} className={`grid max-w-3xl grid-cols-[minmax(0,7rem)_minmax(0,1fr)] items-baseline gap-x-3 gap-y-2 sm:grid-cols-[fit-content(9rem)_minmax(0,1fr)] sm:gap-x-8 sm:gap-y-3 ${className}`}>
      {children}
    </dl>,
  );
}

/**
 * One fact. `span="full"` gives a long value the row's whole width, its
 * label above it (instead of `DetailGridFull` for a fact).
 */
export function KeyValue({ label, children, span }: {
  /** The fact's name, drawn as its `<dt>`. */
  label: ReactNode;
  /** The value, drawn as its `<dd>`. While the parent `KeyValues` loads it is drawn as a bar. */
  children: ReactNode;
  /** `full` gives a long value the row's whole width, with its label above it. Ignored in `sentence`. */
  span?: 'full';
}) {
  const rows = useContext(KeyValuesRows);
  const sentence = useContext(KeyValuesSentence);
  const st = useContext(KeyValuesStateContext);
  const loading = st?.state === 'loading';
  const value = loading
    ? <PlaceholderPart as="span" phase={st.phase} className="inline-block align-middle"><SkeletonBar className={sentence ? 'w-14' : 'w-28'} /></PlaceholderPart>
    : children;
  if (sentence) {
    return (
      <div data-key-value className="inline-flex items-baseline gap-1 [&:not(:first-child)]:before:mr-0.5 [&:not(:first-child)]:before:text-ink-faint [&:not(:first-child)]:before:content-['·']">
        <dt className="text-ink-muted">{label}</dt>
        <dd data-key-value-value className="min-w-0 text-ink">{value}</dd>
      </div>
    );
  }
  if (rows) {
    if (span === 'full') {
      return (
        <div className="border-b border-edge py-2 last:border-b-0">
          <dt className="text-ink-muted">{label}</dt>
          <dd data-key-value-value className="mt-1 min-w-0 text-ink break-words">{value}</dd>
        </div>
      );
    }
    return (
      <div className="flex items-baseline justify-between gap-4 border-b border-edge py-2 last:border-b-0">
        <dt className="text-ink-muted">{label}</dt>
        <dd data-key-value-value className="min-w-0 text-right tabular-nums text-ink break-words">{value}</dd>
      </div>
    );
  }
  if (span === 'full') {
    return (
      <>
        <dt className="col-span-2 text-small text-ink-muted">{label}</dt>
        <dd data-key-value-value className="col-span-2 -mt-1 text-sm text-ink min-w-0 break-words sm:-mt-2">{value}</dd>
      </>
    );
  }
  return (
    <>
      <dt className="text-small text-ink-muted">{label}</dt>
      <dd data-key-value-value className="text-sm text-ink min-w-0 break-words">{value}</dd>
    </>
  );
}

/**
 * Two columns on a wide detail page, one below 1440 px.
 *
 * `KeyValues` caps its width deliberately (a label and its value have to stay
 * a pair), so a detail page in one reading column leaves its whole right half
 * empty at 1920 px.
 *
 * Sections are laid out in DOM order, left column then right. `align-items:
 * start` keeps a short section short rather than stretching to
 * match its neighbour. A section that genuinely wants the full width (a table,
 * an editor, a destructive-action block that must not sit beside anything)
 * wraps itself in `<DetailGridFull>` and spans both columns.
 *
 * @deprecated Since 0.2.0: use `KeyValues`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function DetailGrid({
  children, className = '',
}: { children: ReactNode; className?: string }) {
  return <div className={`detail-grid ${className}`}>{children}</div>;
}

/**
 * A `DetailGrid` child that spans both columns.
 *
 * @deprecated Since 0.2.0: use `KeyValue span="full"`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function DetailGridFull({
  children, className = '',
}: { children: ReactNode; className?: string }) {
  return <div className={`detail-grid-full ${className}`}>{children}</div>;
}

/**
 * A card that is the target.
 *
 * The whole surface is the target and it sizes to its content, which is why
 * `Button` is wrong for it. One treatment: the `Card` edge, the `DataTable`
 * selection tint, and a border that never changes width, so a selected card
 * is the same size as an unselected one and the row never reflows.
 *
 * @deprecated Since 0.2.0: use `Surface onClick=… selected=… density=…`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function ClickableCard({
  selected = false, disabled = false, density = 'card', onClick, className = '', children, trackId,
  ...rest
}: {
  selected?: boolean;
  disabled?: boolean;
  /**
   * `card` is a surface with an edge, for a chooser of two to six things.
   * `row` is the same target inside a dense list — no edge, the hover fill
   * only, tighter padding. One selection tint either way.
   */
  density?: 'card' | 'row';
  onClick: () => void;
  className?: string;
  children: ReactNode;
  /** A stable name for interaction analytics, rendered as `data-iluisa-id`. */
  trackId?: string;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'className' | 'children'>) {
  // A card in a *radio group* says `aria-checked` under `role="radio"`, and a
  // control may not carry both that and `aria-pressed` — so the default state
  // attribute is dropped the moment a caller declares its own role.
  const shape = density === 'row'
    ? `s-corner-control px-2 py-1 ${selected ? 'bg-accent-weak' : 'hover:bg-neutral-bg'}`
    // 4px, not 6px — 6px is for something
    // that floats — and hover is a border step, not a fill, so a hovered card
    // never reads as the selected one (the selection is the accent tint).
    : `s-corner-surface border px-3.5 py-3 bg-panel ${selected ? 'border-edge bg-accent-weak' : 'border-edge hover:border-edge-hover'}`;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={rest.role ? undefined : selected}
      className={`w-full text-left transition-colors disabled:cursor-not-allowed disabled:text-ink-faint
        ${shape} ${className}`}
      {...trackAttrs(trackId)}
      {...rest}
    >
      {children}
    </button>
  );
}

/**
 * A row in a vertical navigation: an app's section nav, one shape for every
 * nav, so the active fill and `aria-current` never come apart (a fill without
 * it shows the current section to everybody except a screen-reader user).
 *
 * `aria-current="page"` is not optional and not a prop: a nav row that is
 * active is the current page, and that is the whole reason this is a nav row
 * and not a button.
 */
export function NavItem({
  active, icon, href, onClick, className = '', style, current = 'page', children,
}: {
  /** This row is the current page (or, with `current="location"`, the current section). */
  active: boolean;
  /**
   * What "active" means to assistive technology. `page` in an app's section
   * nav (the default); `location` in an on-this-page nav whose rows are
   * anchors in one page.
   */
  current?: 'page' | 'location';
  /** Leading glyph, already sized by the caller or left to the default. */
  icon?: ReactNode;
  /**
   * The section's URL. **A nav row is a link**, so it can be opened in a new
   * tab, copied and read out as a link. A plain click still calls `onClick`,
   * which owns navigation; anything else (⌘-click, middle-click) is left to
   * the browser.
   */
  href: string;
  /** Navigates, for a plain click; the browser handles the rest. */
  onClick: () => void;
  className?: string;
  /**
   * Layout only, and in practice only one thing: the indent of a row in a
   * tree, which is `depth * n` and therefore cannot be a class.
   */
  style?: CSSProperties;
  /** The section's name, as the app shows it. */
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      style={style}
      onClick={(e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        onClick();
      }}
      aria-current={active ? current : undefined}
      className={`w-full flex items-center gap-2.5 px-2.5 h-8 s-corner-control text-sm no-underline transition-colors
        focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
        active
          ? 'nav-current text-ink font-medium'
          : 'text-ink-muted hover:bg-neutral-bg hover:text-ink'
      } ${className}`}
    >
      {icon && (
        <span className={`shrink-0 ${active ? 'text-ink' : 'text-ink-faint'}`} aria-hidden>
          {icon}
        </span>
      )}
      <span className="truncate">{children}</span>
    </a>
  );
}

/**
 * "Add one" — the dashed placeholder that is itself the affordance.
 *
 * This is the one case where a dashed edge is right: the control *is* the empty
 * slot the new thing will occupy, so it has to look like a slot rather than
 * like a button sitting above one. It is not a `Button` variant, because a
 * button that is 56 px tall and full-bleed is not a button.
 */
export function AddCard({
  label, onClick, className = '',
}: { label: string; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center justify-center gap-2 py-6 s-corner-surface border border-dashed border-edge-strong
        text-sm text-ink-muted transition-colors hover:text-ink hover:border-edge-hover ${className}`}
    >
      <Plus className="w-4 h-4" aria-hidden />
      {label}
    </button>
  );
}
