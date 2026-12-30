/**
 * Error, loading, empty and data are four states, and a region is in one.
 *
 * A list whose read failed must not also say "No users yet" with a create
 * button: "it failed" and "there are none" cannot both be true, and turning a
 * failed read into an empty list (`.catch(() => setClusters([]))`) tells a
 * person something false.
 *
 * `useResource` is the read; `AsyncRegion` is the render, and it is exclusive
 * **by shape** the way `StateMessage kind="unconfigured"` is: the empty state can only render
 * after a read that succeeded, and an error renders nothing else. A list that
 * is a `DataTable` gets the same guarantee from its `error` prop.
 *
 * `TASTE.md` T-17 and T-18 are the rules: never `.catch(() => setX([]))`,
 * and never an empty state in the same pass as an `ErrorState`.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ErrorState } from './ErrorState';
import { Progress } from './Progress';
import {
  BACKGROUND_SENTENCE, PlaceholderPart, RefreshLine, RegionState, RegionStatus, SkeletonBar, busyProps, useHeldState,
  type KitState, type LoadPhase, type RegionStateValue,
} from './state';
import { Silenced, StillLoading, useStillLoading } from './StillLoading.js';

export interface Resource<T> {
  /** The last answer; it stays while a reload runs. `undefined` before the first. */
  data: T | undefined;
  /** The thrown value, untouched — `ErrorState` reads the trace id off it. */
  error: unknown;
  /** A read is running (the first, or a reload). */
  loading: boolean;
  /** Read again. Keeps the last data on screen while it runs. */
  reload: () => void;
}

/**
 * One read, with its four states. `load` receives an `AbortSignal` that fires
 * when the deps change or the component unmounts, and a stale answer is
 * dropped either way — a slow first read can never overwrite a fast second.
 */
export function useResource<T>(
  load: (signal: AbortSignal) => Promise<T>,
  deps: readonly unknown[],
  { enabled = true }: { enabled?: boolean } = {},
): Resource<T> {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState<boolean>(enabled);
  const [nonce, setNonce] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    if (!enabled) { setLoading(false); return undefined; }
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    loadRef.current(ctrl.signal).then(
      (v) => { if (!ctrl.signal.aborted) { setData(v); setLoading(false); } },
      (e) => { if (!ctrl.signal.aborted) { setError(e ?? new Error('The read failed.')); setLoading(false); } },
    );
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce, enabled]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { data, error, loading, reload };
}

function defaultIsEmpty(data: unknown): boolean {
  if (data == null) return true;
  if (Array.isArray(data)) return data.length === 0;
  return false;
}

/** The placeholder is inert, so the offer to try again is the row before it: in place of a default row, or above a placeholder of the caller's. */
function Waiting({ phase, custom }: { phase: LoadPhase; custom?: ReactNode }) {
  const late = useStillLoading();
  return (
    <div>
      {late && <StillLoading />}
      <PlaceholderPart phase={phase}>
        <Silenced.Provider value>{custom ?? <PlaceholderRows rows={late ? 3 : 4} />}</Silenced.Provider>
      </PlaceholderPart>
    </div>
  );
}

/** Rows the shape of a list, for a region with no placeholder of its own (no status of their own: the region has it). */

function PlaceholderRows({ rows = 4 }: { rows?: number }) {
  return (
    <div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex h-9 items-center gap-4 border-b border-edge last:border-b-0">
          <SkeletonBar className="w-2/5" />
          <SkeletonBar className="w-1/5" />
          <SkeletonBar className="ml-auto w-16" />
        </div>
      ))}
    </div>
  );
}

/**
 * Renders exactly one of: the failure (with Retry), the loading placeholder,
 * the empty state, or `children(data)`.
 *
 * While the first read runs, the region draws
 * nothing for `KitTiming.loadingDelayMs`, then its placeholder (held at least
 * `loadingMinMs`), an indeterminate `Progress` after `progressAfterMs` and a
 * background sentence after `backgroundAfterMs`. With a `placeholder` the
 * placeholder is **the children themselves**, rendered with that data and
 * `state="loading"` in context, so each kit component inside draws its own
 * shape (a table its header and placeholder rows, a section its real title).
 * A reload with data on screen is `refreshing`: a header line, never a
 * placeholder. The root (`display: contents`) carries `aria-busy`, and the
 * region renders the one visually hidden `role="status"`.
 */
export function AsyncRegion<T>({
  resource, empty, isEmpty = defaultIsEmpty, loadingFallback, placeholder, label, onRetry, children,
}: {
  /**
   * The read to draw: its `data`, `error` and `loading`, and optionally
   * `reload`, which Retry calls unless `onRetry` is given.
   */
  resource: Pick<Resource<T>, 'data' | 'error' | 'loading'> & { reload?: () => void };
  /** What a successful read with nothing in it says. Usually a `StateMessage kind="empty"`. */
  empty?: ReactNode;
  /**
   * Decides whether a successful read counts as empty, which shows `empty`.
   * By default `null`, `undefined` and an empty array are empty.
   */
  isEmpty?: (data: T) => boolean;
  /**
   * A loading shape of your own, drawn after the delay.
   * @deprecated Since 0.2.0: pass `placeholder` and let the kit components inside draw their own shape.
   */
  loadingFallback?: ReactNode;
  /**
   * The data `children` is rendered with while the first read runs
   * (`[]` for a list, `{ items: [] }` for an object with one), so the kit
   * components inside draw their own placeholders. Without it the region
   * draws placeholder rows.
   */
  placeholder?: Partial<T>;
  /** What is loading, for the status ("Clusters: Loading…"). */
  label?: string;
  /** Defaults to `resource.reload`. */
  onRetry?: () => void;
  /** Draws the data once it has loaded (and the `placeholder` data while it loads). */
  children: (data: T) => ReactNode;
}) {
  const { data, error, loading } = resource;
  const retry = onRetry ?? resource.reload;
  const raw: KitState | null = error ? 'error'
    : data === undefined ? (loading ? 'loading' : null)
      : isEmpty(data) ? 'empty' : loading ? 'refreshing' : 'ready';
  const held = useHeldState(raw ?? 'ready');
  const view: RegionStateValue = { state: held.state, phase: held.phase, error, onRetry: retry, owner: true };
  // Content that replaces this region's placeholder fades in over it (`data-motion="swap"`, `motion.css`);
  // content that was already there (a refresh) does not move.
  const sawLoading = useRef(false);
  const swapped = useRef(false);
  if (held.state === 'loading') sawLoading.current = true;
  else if (sawLoading.current && (held.state === 'ready' || held.state === 'refreshing')) swapped.current = true;
  if (raw === null && held.state !== 'loading') return null;
  if (held.state === 'error') return <ErrorState error={error} onRetry={retry} />;
  if (held.state === 'empty') return <>{empty ?? null}</>;

  let body: ReactNode;
  if (held.state === 'loading') {
    const shape = placeholder !== undefined
      ? children(placeholder as T)
      : <Waiting phase={held.phase} custom={loadingFallback} />;
    body = (
      <>
        {shape}
        {(held.phase === 'slow' || held.phase === 'background') && <Progress className="mt-2" label="Loading" hideLabel />}
        {held.phase === 'background' && <p className="mt-1.5 text-small text-ink-muted">{BACKGROUND_SENTENCE}</p>}
      </>
    );
  } else {
    body = (
      <>
        {held.state === 'refreshing' && <RefreshLine className="mb-1" />}
        {children(data as T)}
      </>
    );
  }
  return (
    <div className="contents" data-async-region={held.state} data-motion={swapped.current ? 'swap' : undefined} {...busyProps(view)}>
      <RegionStatus view={view} label={label} />
      <RegionState value={{ state: held.state, phase: held.phase, error, onRetry: retry }}>{body}</RegionState>
    </div>
  );
}
