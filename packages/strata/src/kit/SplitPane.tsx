/**
 * Two panes side by side, with a separator you can drag — **or press**.
 *
 * The rules it keeps:
 *
 *  - The separator is a **focusable `role="separator"`** — the window-splitter
 *    pattern — with `aria-orientation="vertical"`, an accessible name, and
 *    `aria-valuenow`/`min`/`max` in pixels. Arrow keys move it by
 *    {@link STEP} and Home and End take it to its limits. That is the whole
 *    keyboard contract, and it is the whole of the mouse one too.
 *  - The width is **per viewer, in `localStorage`**, under a key the caller
 *    names; a drag stores it once, when it ends, and a caller that switches
 *    keys gets that key's width before paint. Every read and write is inside
 *    `try`/`catch` and a failure is a default width, never a blank pane:
 *    private windows, blocked site data and the thumbnail capture all throw
 *    here.
 *  - **Under `stackBelow` there is no separator at all.** A 5 px drag target
 *    on a phone is a control nobody can hit, and two columns in 380 px is two
 *    columns of nothing — so the second pane goes underneath, full width, and
 *    the keyboard contract goes with the control rather than being mimed.
 *
 *  - **`collapseBelow` is the container rule** (README "A row folds by its container"):
 *    under that many px of the split's own width, the second pane is a
 *    button over the first that opens it in a drawer (`PaneSheet`, shared
 *    with `CollapsiblePane`), whatever the viewport. With it, `stackBelow`
 *    (the viewport rule) is not used.
 *
 * It is deliberately *not* an overlay. Both panes are the page: no scrim,
 * nothing inert, and the thing on the left stays usable while you read the
 * thing on the right. That is what makes it the right shape for a preview
 * beside a conversation and the wrong one for a decision (`Dialog`) or a form
 * over the page (`Drawer`).
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { PaneSheet, usePaneFormFocus } from './CollapsiblePane';
import { useContainerBelow } from './collapse';

/** Pixels per arrow press. One press should be visible and not a jump. */
export const STEP = 24;

function readWidth(key: string | undefined, fallback: number): number {
  if (!key) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n) && n > 0 ? n : fallback;
  } catch {
    // Blocked site data, a private window, a thumbnail capture. A remembered
    // width is a convenience; losing it is not a failure worth a surface.
    return fallback;
  }
}

function writeWidth(key: string | undefined, width: number): void {
  if (!key) return;
  try {
    window.localStorage.setItem(key, String(Math.round(width)));
  } catch {
    /* see readWidth */
  }
}

/**
 * The width below which a split becomes a stack.
 *
 * Exported because the *contents* of a pane have to know (a pane's header may
 * change its primary action when stacked), and a second hard-coded 900 would
 * be a number that drifts from this one silently.
 */
export const STACK_BELOW = 900;

/** `true` while the viewport is narrower than `px`. */
export function useNarrowerThan(px: number): boolean {
  const [narrow, setNarrow] = useState(() => {
    try {
      return window.matchMedia(`(max-width: ${px - 1}px)`).matches;
    } catch {
      return false;
    }
  });
  useEffect(() => {
    let query: MediaQueryList;
    try {
      query = window.matchMedia(`(max-width: ${px - 1}px)`);
    } catch {
      return undefined;
    }
    const onChange = () => setNarrow(query.matches);
    onChange();
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, [px]);
  return narrow;
}

export interface SplitPaneProps {
  /** The primary pane — the one that keeps the remaining space. */
  children: ReactNode;
  /** The resizable pane. `null` renders the primary alone, with no separator. */
  secondary?: ReactNode;
  /** The separator's accessible name, e.g. "Preview width". */
  label: string;
  /** `localStorage` key for this viewer's remembered width. */
  storageKey?: string;
  min?: number;
  max?: number;
  defaultWidth?: number;
  /** Below this viewport width the second pane stacks underneath. Not used with `collapseBelow`. */
  stackBelow?: number;
  /**
   * Opt-in, the collapse rule: below this **container** width (px; the kit's
   * default is `PANE_COLLAPSE_BELOW`, 720) the second pane becomes a button
   * named `paneLabel` that opens it in a drawer. Replaces `stackBelow`.
   */
  collapseBelow?: number;
  /** The folded pane's button label and drawer title. Default: `label`. */
  paneLabel?: string;
  /**
   * Opt-in: the first pane's own minimum width. With it the second pane is
   * clamped to leave that much on every render and whenever the container
   * resizes — not only while dragging — and when the container cannot hold
   * both minimums the panes stack, as they do below `stackBelow`. The
   * remembered width is kept, so the pane comes back when there is room.
   * `aria-valuemax` then reports that real ceiling. Widths are measured in
   * the root's content box, so padding on `className` (a page gutter) is
   * outside both minimums and they are the panes' visible widths.
   */
  minPrimary?: number;
  /**
   * Opt-in: the space between the panes in pixels (two boxes side by side,
   * as `ReadoutSplit`'s `gap-4`). The separator fills it as a transparent
   * drag target with a short grip centred at rest, which runs full height in
   * the accent on hover, focus and drag. Without it the separator is the
   * 4 px `bg-edge` rule.
   */
  gap?: number;
  /** Layout only. */
  className?: string;
}

/**
 * The width the panes share: the root's content box. A caller's padding (the
 * page gutter around two floating boxes) is outside both minimums, so they
 * are the boxes' visible widths. 0 means "not laid out yet".
 */
function contentWidth(el: HTMLElement): number {
  if (!el.clientWidth) return 0;
  let padding = 0;
  try {
    const style = window.getComputedStyle(el);
    padding = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
  } catch {
    /* no layout engine: no padding */
  }
  return Math.max(0, el.clientWidth - padding);
}

/** The separator's width (`w-1`). */
const SEPARATOR = 4;

export function SplitPane({
  children, secondary, label, storageKey,
  min = 320, max = 1200, defaultWidth = 520, stackBelow = STACK_BELOW, minPrimary, gap, className = '', collapseBelow, paneLabel,
}: SplitPaneProps) {
  const [width, setWidth] = useState(() => readWidth(storageKey, defaultWidth));
  // A caller that switches panes may switch keys: each key keeps its own width.
  // Read before paint, so the other key's width never flashes.
  const readKey = useRef(storageKey);
  useLayoutEffect(() => {
    if (readKey.current === storageKey) return;
    readKey.current = storageKey;
    setWidth(readWidth(storageKey, defaultWidth));
  }, [storageKey, defaultWidth]);
  const separator = gap ?? SEPARATOR;
  const [dragging, setDragging] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const viewportNarrow = useNarrowerThan(stackBelow);
  const folded = useContainerBelow(rootRef, collapseBelow);
  // Focus that sat in the pane follows it: to the pane button when it folds, to the separator when it docks.
  const focus = usePaneFormFocus(folded, () => rootRef.current?.querySelector<HTMLElement>(folded ? '[data-pane-sheet] button' : '[role="separator"]'));
  const narrow = collapseBelow === undefined ? viewportNarrow : false;
  // Only read with `minPrimary`; 0 means "not laid out yet" (see `ceiling`).
  const [available, setAvailable] = useState(0);
  const hasSecondary = Boolean(secondary);
  // Measured before paint, so the first frame is already clamped.
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (minPrimary === undefined || !el) return undefined;
    const read = () => setAvailable(contentWidth(el));
    read();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', read);
      return () => window.removeEventListener('resize', read);
    }
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, [minPrimary, hasSecondary]);
  const room = minPrimary !== undefined && available > 0 ? available - minPrimary - separator : undefined;
  const stacked = narrow || (room !== undefined && room < min);
  const shown = room === undefined ? width : Math.max(min, Math.min(width, room));

  /**
   * The real ceiling is the window, not the value the caller guessed: a
   * remembered 900 px pane on a 1280 px laptop leaves the conversation
   * unusable. When the container has not been laid out yet — first paint, a
   * hidden tab, jsdom — `clientWidth` is 0, and *that* must not be read as
   * "there is no room", which would collapse the pane to its minimum before
   * anybody saw it. Below two minimums we simply do not know, and `max` is the
   * honest answer.
   */
  const ceiling = useCallback(() => {
    const available = rootRef.current ? contentWidth(rootRef.current) : 0;
    if (minPrimary !== undefined) return available > 0 ? Math.max(min, Math.min(max, available - minPrimary - separator)) : max;
    return available > min * 2 ? Math.min(max, available - min) : max;
  }, [min, max, minPrimary, separator]);
  const clamp = useCallback(
    (n: number) => Math.max(min, Math.min(ceiling(), n)),
    [min, ceiling],
  );

  /**
   * With `minPrimary`, the stored width is the viewer's intent, not the
   * window's verdict: pushing against a ceiling the window imposes keeps the
   * wider width they chose before, so it comes back on a wider window.
   * Anything below the ceiling is a real choice and is stored as given.
   */
  const apply = useCallback((n: number, persist = true) => {
    const next = clamp(n);
    const intent = minPrimary !== undefined && n >= ceiling() ? Math.max(width, next) : next;
    setWidth(intent);
    if (persist) writeWidth(storageKey, intent);
    return intent;
  }, [clamp, ceiling, minPrimary, width, storageKey]);

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setDragging(true);
    const startX = e.clientX;
    const startWidth = shown;
    // The separator is on the pane's inner (left) edge, so dragging left
    // widens it, as a docked side panel's handle conventionally does.
    // A drag stores once, when it ends, not on every mousemove.
    let last: number | undefined;
    const move = (ev: MouseEvent) => { last = apply(startWidth + (startX - ev.clientX), false); };
    const up = () => {
      setDragging(false);
      if (last !== undefined) writeWidth(storageKey, last);
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  }, [shown, apply, storageKey]);

  useEffect(() => {
    if (!dragging) return undefined;
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';
    return () => {
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };
  }, [dragging]);

  function onKeyDown(e: React.KeyboardEvent) {
    switch (e.key) {
      case 'ArrowLeft':  apply(shown + STEP); break;
      case 'ArrowRight': apply(shown - STEP); break;
      case 'Home':       apply(ceiling()); break;
      case 'End':        apply(min); break;
      default: return;
    }
    e.preventDefault();
  }

  if (!secondary) {
    return <div ref={rootRef} className={`flex min-w-0 ${className}`}>{children}</div>;
  }

  if (folded) {
    return (
      <div ref={rootRef} className={`flex min-w-0 flex-col ${className}`} data-split-folded {...focus}>
        <PaneSheet label={paneLabel ?? label}>{secondary}</PaneSheet>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      data-split-root
      {...focus}
      className={`flex min-w-0 ${stacked ? 'flex-col' : 'flex-row'} ${className}`}
    >
      {/* Stacked, the first pane must be a bounded flex item or a long
          conversation grows past the viewport and pushes the second pane off
          the bottom of a phone — the pane "opens" and nothing is visible. Side
          by side, the children lay themselves out. */}
      {stacked ? <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div> : children}
      {!stacked && (
        <div
          role="separator"
          tabIndex={0}
          aria-orientation="vertical"
          aria-label={label}
          aria-valuenow={Math.round(shown)}
          aria-valuemin={min}
          aria-valuemax={room !== undefined ? Math.max(min, Math.min(max, room)) : max}
          onMouseDown={onMouseDown}
          onKeyDown={onKeyDown}
          className={gap === undefined
            ? `shrink-0 w-1 cursor-col-resize transition-colors outline-none
            ${dragging ? 'bg-accent' : 'bg-edge hover:bg-accent focus-visible:bg-accent'}`
            : 'group shrink-0 flex items-center justify-center cursor-col-resize outline-none'}
          style={gap === undefined ? undefined : { width: gap }}
        >
          {/* At rest a short grip centred in the gap says "this moves"; it
              turns accent and runs full height on hover, focus and drag. */}
          {gap !== undefined && (
            <span
              aria-hidden
              data-split-grip
              className={`w-0.5 rounded-full transition-colors ${dragging ? 'h-full bg-accent' : 'h-8 bg-fill-strong group-hover:h-full group-hover:bg-accent group-focus-visible:h-full group-focus-visible:bg-accent'}`}
            />
          )}
        </div>
      )}
      <div
        className={`flex min-h-0 flex-col ${stacked ? 'w-full h-1/2 border-t border-edge' : 'shrink-0'}`}
        style={stacked ? undefined : { width: shown }}
      >
        {secondary}
      </div>
    </div>
  );
}

export default SplitPane;
