/**
 * One state vocabulary for every region that holds data.
 *
 * A region is in exactly one of seven states. The component that draws the
 * data draws its own placeholder, empty, failed and refused states **inside
 * its own frame**, so a table that is loading still looks like that table
 * (its header and placeholder rows) and a page never swaps a frame for a
 * spinner.
 *
 *  - `ready`: the data.
 *  - `loading`: the first read. Nothing for `loadingDelayMs`, then the
 *    component's placeholder shape (held at least `loadingMinMs`), an
 *    indeterminate Progress after `progressAfterMs` and a background sentence
 *    after `backgroundAfterMs` (`KitTiming`).
 *  - `refreshing`: a read again with data on screen. A header line only;
 *    never a placeholder.
 *  - `empty`, `error`, `denied`: a `StateMessage` in the frame.
 *  - `stale`: the data, with a line saying it may be out of date.
 *
 * `AsyncRegion` provides the state through `RegionState`; a component given
 * its own `state` prop runs its own clock. The owner of the state (the
 * region, or a component given `state` outside one) sets `aria-busy` once on
 * its root and renders the one visually hidden `role="status"`; placeholder
 * parts are `inert` and `aria-hidden`.
 */
import { createContext, useContext, useEffect, useReducer, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import { useKitTiming } from './KitProvider';
import { inertRef } from './internal/inert';

export type KitState = 'ready' | 'loading' | 'refreshing' | 'empty' | 'error' | 'denied' | 'stale';

/** Where a load is on the clock: before the delay, shown, slow (Progress), long (background sentence). */
export type LoadPhase = 'none' | 'wait' | 'shown' | 'slow' | 'background';

export interface RegionStateValue {
  state: KitState;
  phase: LoadPhase;
  /** The failure, for `state="error"`. */
  error?: unknown;
  onRetry?: () => void;
  /** True for the element that owns the state (sets `aria-busy`, renders the status). */
  owner: boolean;
}

const RegionStateContext = createContext<RegionStateValue | null>(null);

/** Hands a region's (already timed) state to the components inside it. */
export function RegionState({ value, children }: {
  /** The state to hand down: `state`, `phase`, and the `error` and `onRetry` for a failure. */
  value: Omit<RegionStateValue, 'owner'>;
  /** The components that draw that state inside their own frame. */
  children?: ReactNode;
}) {
  return <RegionStateContext.Provider value={{ ...value, owner: false }}>{children}</RegionStateContext.Provider>;
}

/** `prefers-reduced-motion: reduce`, read once and followed. */
export function useReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)';
  const read = () => {
    try { return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches; } catch { return false; }
  };
  const [reduce, setReduce] = useState(read);
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia(query);
    const on = () => setReduce(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  return reduce;
}

/**
 * The loading clock over one state. Returns the state to draw (still
 * `loading` while the minimum hold runs) and the phase.
 */
export function useHeldState(state: KitState): { state: KitState; phase: LoadPhase } {
  const t = useKitTiming();
  const [phase, setPhase] = useState<LoadPhase>(state === 'loading' ? (t.loadingDelayMs <= 0 ? 'shown' : 'wait') : 'none');
  const shownAt = useRef<number | null>(state === 'loading' && t.loadingDelayMs <= 0 ? Date.now() : null);
  const [, rerender] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    if (state === 'loading') {
      const timers: ReturnType<typeof setTimeout>[] = [];
      const show = () => { if (shownAt.current == null) shownAt.current = Date.now(); setPhase((p) => (p === 'none' || p === 'wait' ? 'shown' : p)); };
      if (t.loadingDelayMs <= 0) show();
      else { setPhase((p) => (p === 'none' ? 'wait' : p)); timers.push(setTimeout(show, t.loadingDelayMs)); }
      timers.push(setTimeout(() => { show(); setPhase('slow'); }, Math.max(t.progressAfterMs, t.loadingDelayMs)));
      timers.push(setTimeout(() => { show(); setPhase('background'); }, Math.max(t.backgroundAfterMs, t.loadingDelayMs)));
      return () => timers.forEach(clearTimeout);
    }
    const since = shownAt.current;
    const left = since == null ? 0 : t.loadingMinMs - (Date.now() - since);
    if (left > 0) {
      const id = setTimeout(() => { shownAt.current = null; setPhase('none'); rerender(); }, left);
      return () => clearTimeout(id);
    }
    shownAt.current = null;
    setPhase('none');
    return undefined;
  }, [state, t.loadingDelayMs, t.loadingMinMs, t.progressAfterMs, t.backgroundAfterMs]);

  const holding = state !== 'loading' && shownAt.current != null && Date.now() - shownAt.current < t.loadingMinMs;
  if (state === 'loading' || holding) {
    const p = phase === 'none' ? (t.loadingDelayMs <= 0 ? 'shown' : 'wait') : phase;
    return { state: 'loading', phase: p };
  }
  return { state, phase: 'none' };
}

/**
 * The state a component draws: its own `state` prop (timed here), else the
 * region's, else `ready`. Call it once, before any early return.
 */
export function useRegionState(own?: KitState, extra: { error?: unknown; onRetry?: () => void } = {}): RegionStateValue {
  const region = useContext(RegionStateContext);
  const held = useHeldState(own ?? 'ready');
  if (own !== undefined) return { ...held, error: extra.error, onRetry: extra.onRetry, owner: true };
  if (region) return { ...region, error: extra.error ?? region.error, onRetry: extra.onRetry ?? region.onRetry, owner: false };
  return { state: 'ready', phase: 'none', error: extra.error, onRetry: extra.onRetry, owner: false };
}

/** The root attributes for a region's owner: `aria-busy` while it loads or refreshes. */
export function busyProps(view: RegionStateValue): HTMLAttributes<HTMLElement> {
  return view.owner && (view.state === 'loading' || view.state === 'refreshing') ? { 'aria-busy': true } : {};
}

/** The one visually hidden status of a region's owner. */
/** Where a status that is only announced sits: the viewport's corner, never the page's. */
export const ANNOUNCER: CSSProperties = { position: 'fixed', top: 0, left: 0 };

export function RegionStatus({ view, label }: { view: RegionStateValue; label?: string }) {
  if (!view.owner) return null;
  const said = view.state === 'loading' ? (view.phase === 'background' ? 'Still loading. It continues in the background.' : 'Loading…')
    : view.state === 'refreshing' ? 'Refreshing…' : '';
  // `fixed` at the viewport's corner: the status is announced, never seen, and
  // its region may draw no box (AsyncRegion is `display: contents`), so it
  // must not take its place from an ancestor. An absolute status inside a
  // scrolling pane with no positioned ancestor grows the page with blank space.
  return <span role="status" className="sr-only" style={ANNOUNCER}>{said ? (label ? `${label}: ${said}` : said) : ''}</span>;
}

/** One placeholder bar (a value, a title, a meta line). Decorative; the part around it is inert. */
export function SkeletonBar({ className = 'w-24', tall = false }: { className?: string; tall?: boolean }) {
  const reduce = useReducedMotion();
  return <span aria-hidden data-skeleton-bar className={`block ${tall ? 'h-3.5' : 'h-2.5'} rounded bg-neutral-bg ${reduce ? '' : 'animate-pulse'} ${className}`} />;
}

/**
 * A placeholder part: `inert`, `aria-hidden`, invisible before the delay
 * (it keeps the region's height), faded in after it unless motion is reduced.
 */
export function PlaceholderPart({ phase, className = '', children, as: Tag = 'div' }: {
  phase: LoadPhase; className?: string; children?: ReactNode; as?: 'div' | 'span' | 'tbody';
}) {
  const reduce = useReducedMotion();
  const look = phase === 'wait' ? 'invisible' : reduce ? '' : 'animate-fadeIn';
  return <Tag ref={inertRef} aria-hidden data-placeholder={phase} className={`${look} ${className}`}>{children}</Tag>;
}

/** The thin line a refreshing region draws at its top edge (no placeholder). */
export function RefreshLine({ className = '' }: { className?: string }) {
  const reduce = useReducedMotion();
  return (
    <span aria-hidden data-refresh-line className={`block h-0.5 w-full overflow-hidden rounded-full bg-neutral-bg ${className}`}>
      <span className={`block h-full w-1/3 rounded-full bg-ink-faint ${reduce ? '' : 'strata-indeterminate'}`} />
    </span>
  );
}

/** What a long load says under its placeholder. */
export const BACKGROUND_SENTENCE = 'This is taking longer than usual. It keeps loading in the background; you can leave this page.';
