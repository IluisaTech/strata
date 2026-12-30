/**
 * A passing acknowledgement.
 *
 * One toast (`ToastRegion`, `useNotice`), so every product built on Strata
 * says "Saved" the same way:
 *
 *  - at most three at once, at one of six places on a desktop (`placement`:
 *    top or bottom, at the start, centre or end; bottom end by default, or the
 *    app's `KitConfig.toastPlacement`), offset past an open `Drawer`; they
 *    arrive from that edge and leave towards it;
 *  - stacked: the newest in front, the older ones tucked behind it a few
 *    pixels apart, smaller, until a pointer or focus on the stack spreads them
 *    out (as Sonner's and Atlassian's flags do);
 *  - success, info and neutral leave after six seconds, held while a pointer
 *    or focus is on the stack or the window is hidden; a failure stays until
 *    dismissed, with the evidence behind Details; a neutral toast without an
 *    action replaces the previous one; `loading` stays until its promise
 *    settles (`promiseToast`, `useNotice().promise`) and turns into the result;
 *  - one line (an icon in the kind's tone, the sentence, one action, ×) unless
 *    it carries a detail, a failure's facts or more than one action;
 *  - swiped towards its edge, it goes;
 *  - announced once, through hidden live lines that hold only the newest toast
 *    (as Radix's toast announces): politely, and assertively for a failure, so
 *    the live text never piles up with the stack; Escape on a toast dismisses it.
 *
 * Mount one `<ToastRegion />` at the app root; raise toasts with
 * `pushToast({...})` from anywhere or `useNotice()` in a component. A
 * failure's sentence comes from `useKit().errorFacts`, so it is the same
 * sentence an `ErrorState` would say. The kit does not report failures
 * anywhere: a product that keeps an error stream reports before it calls
 * `failure`.
 */
import {
  useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type FocusEvent, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type Ref, type RefObject,
} from 'react';
import { AlertCircle, CheckCircle2, Info, Loader2, X } from 'lucide-react';
import { Button, LinkButton, buttonClasses } from './Button';
import { CopyButton } from './CopyButton';
import { ErrorDetails } from './ErrorDetails';
import { InlineError } from './InlineError';
import { useKit, type ErrorFacts } from './KitProvider';
import { DURATION, useFlip, useMotionReduced } from './motion';
import { inertRef } from './internal/inert';
import { registerTestReset } from './internal/testResets';

/** `loading` is work under way: it stays, and `updateToast` (or a promise toast) turns it into its result. */
export type ToastKind = 'success' | 'failure' | 'info' | 'neutral' | 'loading';

export interface ToastData {
  /** Monotonic; also the React key, so a repeat re-announces. */
  id: number;
  /** `success`, `info` and `neutral` leave after six seconds; `failure` and `loading` stay. */
  kind: ToastKind;
  /** The sentence. */
  message: string;
  /** A second, quieter line under the sentence. */
  detail?: string;
  /** Evidence behind the Details disclosure. Failures only. */
  facts?: ErrorFacts;
  /** One link out of the toast (app-relative; the caller validates it). */
  action?: { label: string; href: string };
  /** A second link beside it. */
  also?: { label: string; href: string };
  /** Reverses a completed mutation through its existing API. */
  undo?: () => Promise<unknown>;
  /** The reversal's name when "Undo" says less than the act ("Restore"). */
  undoLabel?: string;
  /**
   * Stays until dismissed, on the page it arrived on: following its link
   * dismisses it, and `settleStickyToasts` (a `ToastRegion` given `pathname`)
   * ends the stickiness on the next navigation.
   */
  sticky?: boolean;
  /**
   * An address on another origin, with Copy ("your app is live"). Opens in a new
   * tab, never followed in the app. The caller validates it.
   */
  address?: { url: string; shown: string };
  /** Called when one of the toast's links is followed (the notification it announced is then read). */
  onFollow?: () => void;
  /** One subject, one toast: a toast with the same key replaces the earlier one. */
  key?: string;
}

export const MAX_TOASTS = 3;
export const TOAST_TIMEOUT_MS = 6000;

let toasts: ToastData[] = [];
let nextId = 1;
let hosts = 0;
const listeners = new Set<() => void>();
const timers = new Map<number, ReturnType<typeof setTimeout>>();

function emit() { for (const l of [...listeners]) l(); }
function clearTimer(id: number) {
  const t = timers.get(id);
  if (t !== undefined) { clearTimeout(t); timers.delete(id); }
}

export function getToasts(): ToastData[] { return toasts; }

export function subscribeToasts(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Raises a toast from anywhere (outside a component too) and returns its id, for `dismissToast(id)`. In a component, `useNotice()` is the shorter way. Needs a `ToastRegion` mounted once. */
export function pushToast(toast: Omit<ToastData, 'id'>): number {
  const id = nextId++;
  // Acknowledgements replace each other (one with a link out is kept: the link may
  // be the only way to what it started), and a keyed toast replaces its key.
  const replaceable = (t: ToastData) => (toast.kind === 'neutral' && t.kind === 'neutral' && !t.action) || (!!toast.key && t.key === toast.key);
  if (toast.kind === 'neutral' || toast.key) {
    for (const old of toasts.filter(replaceable)) clearTimer(old.id);
    toasts = toasts.filter((t) => !replaceable(t));
  }
  toasts = [{ ...toast, id }, ...toasts];
  if (toasts.length > MAX_TOASTS) {
    for (const dropped of toasts.slice(MAX_TOASTS)) clearTimer(dropped.id);
    toasts = toasts.slice(0, MAX_TOASTS);
  }
  if (timed(toast)) startTimer(id);
  emit();
  return id;
}

/** Whether a toast leaves on its own: not a failure, not work under way, not sticky. */
const timed = (t: Pick<ToastData, 'kind' | 'sticky'>) => t.kind !== 'failure' && t.kind !== 'loading' && !t.sticky;

/**
 * Changes a toast in place (a `loading` toast becoming its result): the same
 * id, the same slot in the stack. A toast that now leaves on its own starts
 * its timer afresh; one that now stays loses it. Does nothing for a toast
 * that is gone.
 */
export function updateToast(id: number, patch: Partial<Omit<ToastData, 'id'>>): void {
  const at = toasts.findIndex((t) => t.id === id);
  if (at < 0) return;
  const next = { ...toasts[at], ...patch, id };
  toasts = toasts.map((t) => (t.id === id ? next : t));
  clearTimer(id);
  paused.delete(id);
  if (timed(next)) startTimer(id);
  emit();
}

/** What a promise toast says at each step: a sentence, or one made from the result. */
export interface ToastPromiseMessages<T> {
  loading: string;
  success: string | ((value: T) => string);
  /** The failure's sentence; absent, the thrown value's own message (or "Something went wrong."). */
  error?: string | ((error: unknown) => string);
}

/**
 * One toast for one piece of work: `loading` while the promise runs, then its
 * success (which leaves on the timer) or its failure (which stays), in the
 * same place. Returns the toast's id. In a component, `useNotice().promise`
 * is the same with the app's failure facts.
 */
export function promiseToast<T>(promise: Promise<T>, messages: ToastPromiseMessages<T>, extra?: Pick<ToastData, 'detail' | 'key'>): number {
  const id = pushToast({ kind: 'loading', message: messages.loading, ...extra });
  promise.then(
    (value) => updateToast(id, { kind: 'success', message: typeof messages.success === 'function' ? messages.success(value) : messages.success }),
    (error: unknown) => updateToast(id, {
      kind: 'failure',
      message: typeof messages.error === 'function' ? messages.error(error) : messages.error ?? (error instanceof Error && error.message ? error.message : 'Something went wrong.'),
    }),
  );
  return id;
}

/**
 * A sticky toast belongs to the page it arrived on. On a navigation to
 * `pathname`, one whose link points there is dismissed (the person is where it
 * pointed); any other loses its stickiness and leaves on the usual timer.
 * `ToastRegion` calls this when its `pathname` changes.
 */
export function settleStickyToasts(pathname: string): void {
  let changed = false;
  for (const t of [...toasts]) {
    if (!t.sticky) continue;
    const target = t.action?.href.split(/[?#]/)[0];
    if (target && target === pathname) { dismissToast(t.id); continue; }
    toasts = toasts.map((x) => (x.id === t.id ? { ...x, sticky: false } : x));
    changed = true;
    if (timed({ kind: t.kind, sticky: false }) && !timers.has(t.id) && !paused.has(t.id)) startTimer(t.id);
  }
  if (changed) emit();
}

/*
 * One failure, one toast. Two surfaces can be handed the same thrown value (the
 * handler that caught it calls `notice.failure`, and the `ErrorState` it was
 * rendered into); the value itself is the key, held weakly. A primitive (a
 * bare string) has nothing to key on and is always announced.
 */
const keyable = (v: unknown): v is object => v !== null && (typeof v === 'object' || typeof v === 'function');
let announced = new WeakSet<object>();
let failureToasts = new WeakMap<object, number[]>();

/** True the first time this thrown value is seen, false on every repeat (a primitive: always true). */
export function claimAnnouncement(error: unknown): boolean {
  if (!keyable(error)) return true;
  if (announced.has(error)) return false;
  announced.add(error);
  return true;
}

/** Ties a failure toast to its thrown value, for `resolveFailureToast`. `useNotice().failure` does this. */
export function rememberFailureToast(error: unknown, id: number): void {
  if (!keyable(error)) return;
  failureToasts.set(error, [...(failureToasts.get(error) ?? []), id]);
}

/** The operation behind this thrown value has recovered: its failure toasts go. Navigation is not recovery. */
export function resolveFailureToast(error: unknown): void {
  if (!keyable(error)) return;
  for (const id of failureToasts.get(error) ?? []) dismissToast(id);
  failureToasts.delete(error);
}

export function dismissToast(id: number): void {
  clearTimer(id);
  paused.delete(id);
  const next = toasts.filter((t) => t.id !== id);
  if (next.length === toasts.length) return;
  toasts = next;
  emit();
}

export function clearToasts(): void {
  for (const id of [...timers.keys()]) clearTimer(id);
  if (toasts.length === 0) return;
  toasts = [];
  emit();
}

export function hasToastHost(): boolean { return hosts > 0; }

/**
 * Counts a host (what `ToastRegion` does when it mounts) and replays a toast
 * left by `pushToastAfterLoad`. Returns the unregister. For a product that
 * draws its own region over this store.
 */
export function registerToastHost(): () => void {
  hosts += 1;
  emit();
  replayAfterLoad();
  let done = false;
  return () => { if (done) return; done = true; hosts = Math.max(0, hosts - 1); emit(); };
}

/** The `sessionStorage` key `pushToastAfterLoad` writes. */
export const TOAST_AFTER_LOAD_KEY = 'strata.toast.afterLoad';
const AFTER_LOAD_MAX_MS = 60_000;
const appPath = (href: unknown): href is string => typeof href === 'string' && href.startsWith('/') && !href.startsWith('//');

/**
 * A toast that must outlive the page load the caller is about to start (a
 * full navigation). Kept in this tab's `sessionStorage`, raised once by the
 * next host to mount, dropped after a minute. Only the plain fields travel,
 * and a link only when it is a path in the app. With no storage, it is raised
 * now.
 */
export function pushToastAfterLoad(toast: Pick<ToastData, 'kind' | 'message' | 'detail' | 'action'>): void {
  try { sessionStorage.setItem(TOAST_AFTER_LOAD_KEY, JSON.stringify({ ...toast, at: Date.now() })); } catch { pushToast(toast); }
}

function replayAfterLoad(): void {
  let raw: string | null = null;
  try { raw = sessionStorage.getItem(TOAST_AFTER_LOAD_KEY); sessionStorage.removeItem(TOAST_AFTER_LOAD_KEY); } catch { return; }
  if (!raw) return;
  try {
    const t = JSON.parse(raw) as Partial<ToastData> & { at?: unknown };
    const kinds: readonly unknown[] = ['success', 'failure', 'info', 'neutral'];
    if (typeof t.message !== 'string' || !kinds.includes(t.kind) || typeof t.at !== 'number' || Date.now() - t.at > AFTER_LOAD_MAX_MS) return;
    const action = t.action && typeof t.action.label === 'string' && appPath(t.action.href) ? { label: t.action.label, href: t.action.href } : undefined;
    pushToast({ kind: t.kind as ToastKind, message: t.message, ...(typeof t.detail === 'string' && t.detail ? { detail: t.detail } : {}), ...(action ? { action } : {}) });
  } catch { /* a malformed stash says nothing */ }
}

/*
 * Held while the pointer or focus is on the stack, or the window is hidden (a
 * toast raised in a background tab is still there to read on return): the
 * timers stop, and each starts again in full when every reason has gone, so
 * an Undo is never timed out from under the person reaching it (WCAG 2.2.1).
 */
const holds = new Set<string>();
let holding = false;
const paused = new Set<number>();
function startTimer(id: number): void {
  if (holding) { paused.add(id); return; }
  timers.set(id, setTimeout(() => dismissToast(id), TOAST_TIMEOUT_MS));
}
function hold(reason: string, on: boolean): void {
  if (on) holds.add(reason); else holds.delete(reason);
  const next = holds.size > 0;
  if (next === holding) return;
  holding = next;
  if (next) {
    for (const id of [...timers.keys()]) { clearTimer(id); paused.add(id); }
    return;
  }
  const ids = [...paused];
  paused.clear();
  for (const id of ids) if (toasts.some((t) => t.id === id)) startTimer(id);
}
/** Stops (`true`) or restarts (`false`) every toast's timer. `ToastList` calls it on hover and focus. */
export function holdToasts(on: boolean): void { hold('stack', on); }

/** No toasts, no host, ids from 1, no claims (tests, through `kit/testing`). */
function resetToasts(): void {
  for (const id of [...timers.keys()]) clearTimer(id);
  holding = false;
  holds.clear();
  paused.clear();
  toasts = [];
  hosts = 0;
  nextId = 1;
  announced = new WeakSet<object>();
  failureToasts = new WeakMap<object, number[]>();
  emit();
}
registerTestReset('toasts', resetToasts);

export function useToasts(): ToastData[] {
  return useSyncExternalStore(subscribeToasts, getToasts, getToasts);
}

const KIND_LABEL: Record<ToastKind, string> = { success: 'Done', failure: 'Failed', info: 'Notification', neutral: 'Done', loading: 'In progress' };

/** The kind's icon in its tone (`Toast.css`): a tick, a warning circle, an "i", a spinner; neutral is the quiet tick. */
function KindIcon({ kind, settles, card }: { kind: ToastKind; settles: boolean; card: boolean }) {
  const Icon = kind === 'failure' ? AlertCircle : kind === 'info' ? Info : kind === 'loading' ? Loader2 : CheckCircle2;
  return (
    <span className={`strata-toast__icon${card ? ' strata-toast__icon--card' : ''}`} data-tone={kind} data-motion={settles ? 'settle' : undefined} aria-hidden>
      <Icon className={kind === 'loading' ? 'strata-spin' : undefined} />
    </span>
  );
}

/**
 * A toast that holds focus is about to go (Dismiss, Escape): focus moves to
 * the next toast's Dismiss, else the previous one's, else `main`, never to
 * `<body>` (which sends a keyboard user back to the top of the page).
 */
function handOffFocus(toastEl: Element | null | undefined): void {
  if (!toastEl || !toastEl.contains(document.activeElement)) return;
  const all = Array.from(toastEl.parentElement?.children ?? []).filter((el) => el.hasAttribute('data-toast-id'));
  const at = all.indexOf(toastEl);
  const next = (all[at + 1] ?? all[at - 1])?.querySelector<HTMLElement>('[data-toast-dismiss]');
  if (next) { next.focus(); return; }
  const main = document.querySelector<HTMLElement>('main');
  if (!main) return;
  if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
  main.focus({ preventScroll: true });
}

/** A link out of a toast: a path in the app goes through the product's `Link` (no reload); any other is a plain link. */
function ToastLink({ href, label, variant, onFollow }: { href: string; label: string; variant: 'primary' | 'secondary'; onFollow: () => void }) {
  const { Link } = useKit();
  if (appPath(href)) return <Link to={href} className={buttonClasses(variant, 'sm')} onClick={onFollow}>{label}</Link>;
  return <LinkButton href={href} size="sm" variant={variant} onClick={onFollow}>{label}</LinkButton>;
}

/** An address in the sentence ("quiet-harbor-k3f9.example.com") moves to the next line whole instead of wrapping at its hyphen. */
const HOSTNAME = /([a-z0-9]+(?:-[a-z0-9]+)+(?:\.[a-z0-9-]+)+)/i;
function messageWords(message: string): ReactNode {
  if (typeof message !== 'string' || !HOSTNAME.test(message)) return message;
  return message.split(HOSTNAME).map((part, i) => (i % 2 === 1
    ? <span key={i} className="inline-block max-w-full" style={{ overflowWrap: 'anywhere' }} data-toast-host="">{part}</span>
    : part));
}

/** An address on another origin, with Copy. Opens in a new tab. */
function ToastAddress({ url, shown }: { url: string; shown: string }) {
  return (
    <span className="mt-1.5 flex min-w-0 items-start gap-2" data-toast-address="">
      <a href={url} target="_blank" rel="noopener noreferrer" title={url} className="min-w-0 break-all font-mono text-small text-ink-muted underline underline-offset-2 hover:text-ink">{shown}</a>
      <CopyButton value={url} what="the address" />
    </span>
  );
}

/** One toast (the region draws these; a page that shows a toast inline can too). */
export function Toast({ toast, ghost = false, onDismiss }: {
  /** The toast to draw, as raised with `useNotice()` or `pushToast` (its kind, message, detail and actions). */
  toast: ToastData;
  /** What Dismiss does. Defaults to removing the toast from the app's stack (`dismissToast`); pass it for a toast you hold yourself. */
  onDismiss?: () => void;
  /**
   * Draws an inert copy, for a toast that is leaving: its Undo is disabled
   * and it carries no `data-toast-id` or `data-kind`. Off by default.
   */
  ghost?: boolean;
}) {
  const [undoing, setUndoing] = useState(false);
  const [undoError, setUndoError] = useState<unknown>();
  const failure = toast.kind === 'failure';
  // Good news lands: the success dot sends out one ring on the emphasis curve. A copy that is leaving does not.
  const settles = toast.kind === 'success' && !ghost;
  const links = [toast.action, toast.also].filter((a): a is NonNullable<ToastData['action']> => !!a);
  const undoButton = (variant: 'primary' | 'secondary') => toast.undo && (
    <Button
      size="sm"
      variant={variant}
      disabled={undoing || ghost}
      onClick={() => {
        setUndoing(true); setUndoError(undefined);
        void toast.undo!().then(() => (onDismiss ?? (() => dismissToast(toast.id)))()).catch(setUndoError).finally(() => setUndoing(false));
      }}
    >
      {toast.undoLabel || 'Undo'}
    </Button>
  );
  const dismiss = onDismiss ?? (() => dismissToast(toast.id));
  // Following a toast's link is acting on it: it goes, and what it announced is read.
  const followed = () => { if (ghost) return; toast.onFollow?.(); dismiss(); };
  const close = (
    <Button variant="ghost" size="icon-sm" className="-mr-1.5" onClick={(e) => { handOffFocus(e.currentTarget.closest('[data-toast-id]')); dismiss(); }} aria-label="Dismiss" data-toast-dismiss="">
      <X className="h-3.5 w-3.5" aria-hidden />
    </Button>
  );
  const actions = links.length + (toast.undo ? 1 : 0);
  const oneLine = !toast.detail && !toast.address && !(failure && toast.facts) && actions <= 1;
  const ids = { 'data-toast-id': ghost ? undefined : toast.id, 'data-kind': ghost ? undefined : toast.kind };
  if (oneLine) {
    return (
      <div {...ids} data-toast-compact="" data-elevation="notice" className="toast pointer-events-auto relative s-corner-surface border border-edge bg-raised px-4 py-1.5 text-sm">
        <div className="flex items-center gap-2.5">
          <KindIcon kind={toast.kind} settles={settles} card={false} />
          <span className="sr-only">{KIND_LABEL[toast.kind]}: </span>
          <p className="min-w-0 flex-1 leading-5 text-ink">{messageWords(toast.message)}</p>
          {undoButton('secondary')}
          {links.map((a) => <ToastLink key={a.label} href={a.href} label={a.label} variant="secondary" onFollow={followed} />)}
          {close}
        </div>
        {!!undoError && <InlineError error={undoError} className="text-small" />}
      </div>
    );
  }
  return (
    <div {...ids} data-elevation="notice" className="toast pointer-events-auto relative s-corner-surface border border-edge bg-raised px-4 py-3 text-sm">
      <div className="flex items-start gap-3">
        <KindIcon kind={toast.kind} settles={settles} card />
        <span className="sr-only">{KIND_LABEL[toast.kind]}: </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium leading-5 text-ink">{messageWords(toast.message)}</p>
          {toast.detail && <p className="mt-0.5 text-small text-ink-muted">{toast.detail}</p>}
          {toast.address && <ToastAddress url={toast.address.url} shown={toast.address.shown} />}
          {failure && toast.facts && <ErrorDetails facts={toast.facts} className="mt-2" />}
        </div>
        <span className="-mt-1">{close}</span>
      </div>
      {!!undoError && <InlineError error={undoError} className="text-small" />}
      {actions > 0 && (
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          {links.map((a, i) => (
            <ToastLink key={a.label} href={a.href} label={a.label} variant={!toast.undo && i === links.length - 1 ? 'primary' : 'secondary'} onFollow={followed} />
          ))}
          {undoButton('primary')}
        </div>
      )}
    </div>
  );
}

/** A row of the stack, for `useFlip`: a toast by its id, a leaving copy as the slot it held. */
const flipKey = (el: Element) => el.getAttribute('data-toast-id') ?? el.getAttribute('data-toast-leaving');

/** The exit: one step faster than the entry (`--duration-quick`, as `.toast-leaving`). */
const EXIT_MS = DURATION.quick;

function useLeaving(list: ToastData[], motion: boolean): { toast: ToastData; index: number }[] {
  const previous = useRef<ToastData[]>(list);
  const [leaving, setLeaving] = useState<{ toast: ToastData; index: number }[]>([]);
  useEffect(() => {
    const now = new Set(list.map((t) => t.id));
    const gone = previous.current.map((toast, index) => ({ toast, index })).filter(({ toast }) => !now.has(toast.id));
    previous.current = list;
    if (!gone.length || !motion) return undefined;
    setLeaving((l) => [...l, ...gone]);
    const t = setTimeout(() => setLeaving((l) => l.filter((x) => !gone.includes(x))), EXIT_MS);
    return () => clearTimeout(t);
  }, [list, motion]);
  return leaving;
}

/** How many toasts show at once; the store keeps no more (`MAX_TOASTS`). */
const VISIBLE = MAX_TOASTS;
/** A tucked toast shows this much of its edge past the one in front of it, and is this much smaller. */
const PEEK_PX = 10;
const SHRINK = 0.05;
/** The gap between spread-out toasts (`gap-2.5`, as the unstacked list). */
const GAP_PX = 10;
/** A swipe this far towards the edge, or this fast (px per ms), dismisses. */
const SWIPE_PX = 48;
const SWIPE_SPEED = 0.11;

/** Toasts swiped away, with where the swipe left them: their leaving copy starts there and carries on. */
const swipedAway = new Map<number, { x: number; y: number }>();

/** The stack, with the live lines that say the newest toast (politely, and assertively for a failure). */
export function ToastList({ toasts: list, className = '', style, regionRef, live = true, onDismiss, stack, swipe }: {
  /** The toasts to draw, newest first (`useToasts()` gives the live stack). */
  toasts: ToastData[];
  /**
   * `true` (the default): a new toast is read, through a live line that holds
   * the newest toast only (polite, or assertive for a failure). `false` for a
   * stack drawn as a picture or a static example, which must not announce
   * itself when the page loads.
   */
  live?: boolean;
  /** What a toast's Dismiss (and Escape on it) does, for a list you hold yourself. Defaults to `dismissToast`. */
  onDismiss?: (id: number) => void;
  className?: string;
  /** Inline style for the stack's element, for a host that positions it. */
  style?: CSSProperties;
  /** The stack's element, for a host that measures it. */
  regionRef?: Ref<HTMLDivElement>;
  /**
   * The edge the stack is pinned to, for a host that pins it (`ToastRegion`
   * does): the toasts overlap, the newest in front and nearest that edge, the
   * older ones tucked behind it, and spread out under a pointer or focus.
   * Absent, they are a plain column (a docs example, a page's own list).
   */
  stack?: 'top' | 'bottom';
  /** The direction a swipe dismisses in (`ToastRegion`: towards its edge). Absent, no swipe. */
  swipe?: 'start' | 'end' | 'up' | 'down';
}) {
  const reduce = useMotionReduced();
  const leaving = useLeaving(list, !reduce);
  const rows: { toast: ToastData; leaving: boolean }[] = list.map((toast) => ({ toast, leaving: false }));
  for (const l of [...leaving].sort((a, b) => a.index - b.index)) rows.splice(Math.min(l.index, rows.length), 0, { toast: l.toast, leaving: true });
  // What a live line says: the newest toast raised, while it is up. Never an
  // older one falling back into place when the newest is dismissed: that would
  // read it a second time. A failure is said on the assertive line, the rest on the polite one.
  const said = useRef<ToastData | undefined>(undefined);
  const newest = list.reduce<ToastData | undefined>((a, t) => (!a || t.id > a.id ? t : a), undefined);
  if (newest && (!said.current || newest.id > said.current.id)) said.current = newest;
  const current = said.current ? list.find((t) => t.id === said.current!.id) : undefined;
  const sayPolite = current && current.kind !== 'failure' ? current : undefined;
  const sayAlert = current && current.kind === 'failure' ? current : undefined;
  // A toast that held focus and left from code (a timer, `dismissToast`, a
  // keyed replace) took the focus to `<body>` with it: hand it on as Dismiss
  // would, to the toast that was after it, else the one before, else `main`.
  const own = useRef<HTMLDivElement | null>(null);
  const held = useRef<{ id: number; order: number[] } | null>(null);
  const stackRef = useCallback((el: HTMLDivElement | null) => {
    own.current = el;
    if (typeof regionRef === 'function') regionRef(el);
    else if (regionRef) (regionRef as { current: HTMLDivElement | null }).current = el;
  }, [regionRef]);
  // A plain column slides into place when a toast arrives or a leaving one is gone (`useFlip`, the move
  // curve). A pinned stack places its toasts itself, below.
  useFlip(own, stack ? noFlip : flipKey);
  // Pointer or focus on a live stack holds every timer (`holdToasts`) and spreads a pinned stack out.
  const hover = useRef(false);
  const focusIn = useRef(false);
  const [spread, setSpread] = useState(false);
  const hold = useCallback(() => {
    const on = hover.current || focusIn.current;
    setSpread(on);
    if (live) holdToasts(on);
  }, [live]);
  useEffect(() => () => { if (live && (hover.current || focusIn.current)) holdToasts(false); }, [live]);
  const onFocus = useCallback((e: FocusEvent<HTMLDivElement>) => {
    const id = (e.target as HTMLElement).closest('[data-toast-id]')?.getAttribute('data-toast-id');
    held.current = id ? { id: Number(id), order: list.map((t) => t.id) } : null;
    focusIn.current = true;
    hold();
  }, [list, hold]);
  const onBlur = useCallback((e: FocusEvent<HTMLDivElement>) => {
    if (own.current?.contains(e.relatedTarget as Node | null)) return;
    focusIn.current = false;
    hold();
  }, [hold]);
  const onPointerEnter = useCallback(() => { hover.current = true; hold(); }, [hold]);
  const onPointerLeave = useCallback(() => { hover.current = false; hold(); }, [hold]);
  // The last stack empties under the pointer: nothing is left to leave, so the hold goes with it.
  useEffect(() => { if (list.length === 0 && hover.current) { hover.current = false; hold(); } }, [list.length, hold]);
  useLayoutEffect(() => {
    const h = held.current;
    if (!h || list.some((t) => t.id === h.id)) return;
    held.current = null;
    const active = document.activeElement;
    if (active && active !== document.body && active.isConnected) return;
    const at = h.order.indexOf(h.id);
    const heirs = [...h.order.slice(at + 1), ...h.order.slice(0, at).reverse()];
    for (const id of heirs) {
      const el = own.current?.querySelector<HTMLElement>(`[data-toast-id="${id}"] [data-toast-dismiss]`);
      if (el) { el.focus(); return; }
    }
    const main = document.querySelector<HTMLElement>('main');
    if (!main) return;
    if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
    main.focus({ preventScroll: true });
  }, [list]);
  const onKeyDown = useCallback((e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Escape') return;
    const id = (e.target as HTMLElement).closest('[data-toast-id]')?.getAttribute('data-toast-id');
    if (id) { e.stopPropagation(); handOffFocus((e.target as HTMLElement).closest('[data-toast-id]')); (onDismiss ?? dismissToast)(Number(id)); }
  }, [onDismiss]);

  usePinnedStack(own, stack, spread, rows.length);
  const onPointerDown = useSwipe(own, swipe, onDismiss);

  return (
    <div
      ref={stackRef}
      onKeyDown={onKeyDown}
      onFocus={onFocus}
      onBlur={onBlur}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onPointerDown={onPointerDown}
      data-toast-stack={stack}
      data-toast-spread={stack ? String(spread) : undefined}
      className={`${stack ? 'strata-toasts' : 'flex flex-col gap-2.5'} ${className}`}
      style={style}
    >
      {/* Out of the flex flow, so they take no slot in the stack; fixed, so a stack drawn
          inline (a docs example) never measures them against the page. Keyed by the toast,
          so the same sentence raised again is read again. */}
      <div role={live ? 'status' : undefined} aria-live={live ? 'polite' : undefined} aria-atomic="true" data-toast-announce className="sr-only" style={{ position: 'fixed' }}>
        {live && sayPolite && <span key={sayPolite.id}>{`${KIND_LABEL[sayPolite.kind]}: ${sayPolite.message}${sayPolite.detail ? `. ${sayPolite.detail}` : ''}`}</span>}
      </div>
      <div role={live ? 'alert' : undefined} aria-live={live ? 'assertive' : undefined} aria-atomic="true" data-toast-alert className="sr-only" style={{ position: 'fixed' }}>
        {live && sayAlert && <span key={sayAlert.id}>{`${KIND_LABEL[sayAlert.kind]}: ${sayAlert.message}`}</span>}
      </div>
      {rows.map((r) => (r.leaving
        ? <div key={`leaving-${r.toast.id}`} className="toast-leaving" data-toast-leaving={r.toast.id} aria-hidden="true" ref={inertRef}><Toast toast={r.toast} ghost /></div>
        : <Toast key={r.toast.id} toast={r.toast} onDismiss={onDismiss && (() => onDismiss(r.toast.id))} />))}
    </div>
  );
}

const noFlip = () => null;

/**
 * Places the toasts of a pinned stack: each one's offset from the edge, size
 * and layer as CSS variables (`--toast-y`, `--toast-s`), read by `Toast.css`,
 * which moves them on the move curve. Tucked: the newest in front at the edge,
 * each older one `PEEK_PX` further in, `SHRINK` smaller and cut to the front
 * one's height. Spread: each at its own height, `GAP_PX` apart. A leaving copy
 * keeps the place its toast had. Measured before paint, and again when a
 * toast's content changes size.
 */
function usePinnedStack(own: RefObject<HTMLDivElement | null>, stack: 'top' | 'bottom' | undefined, spread: boolean, count: number) {
  const places = useRef(new Map<number, { y: number; s: number; z: number; h: number }>());
  const layout = useRef<() => void>(() => undefined);
  layout.current = () => {
    const root = own.current;
    if (!stack || !root) return;
    const sign = stack === 'bottom' ? -1 : 1;
    const els = Array.from(root.querySelectorAll<HTMLElement>(':scope > [data-toast-id]'));
    const heights = els.map((el) => {
      const was = el.style.height;
      el.style.height = 'auto';
      const h = el.offsetHeight;
      el.style.height = was;
      return h;
    });
    const front = heights[0] ?? 0;
    let at = 0;
    els.forEach((el, i) => {
      const k = Math.min(i, VISIBLE - 1);
      const y = sign * (spread ? at : k * PEEK_PX);
      const s = spread ? 1 : 1 - k * SHRINK;
      const tucked = !spread && i > 0;
      at += heights[i] + GAP_PX;
      el.style.setProperty('--toast-y', `${y}px`);
      el.style.setProperty('--toast-s', String(s));
      el.style.zIndex = String(els.length - i);
      // Inline: the toast's own `relative` utility sits in a later layer than the stack's sheet.
      el.style.position = 'absolute';
      el.style.height = tucked ? `${front}px` : '';
      el.toggleAttribute('data-toast-tucked', tucked);
      el.toggleAttribute('data-toast-over', i >= VISIBLE);
      places.current.set(Number(el.getAttribute('data-toast-id')), { y, s, z: els.length - i, h: tucked ? front : heights[i] });
    });
    root.style.height = els.length ? `${spread ? Math.max(0, at - GAP_PX) : front + PEEK_PX * (Math.min(els.length, VISIBLE) - 1)}px` : '';
    for (const g of Array.from(root.querySelectorAll<HTMLElement>(':scope > [data-toast-leaving]'))) {
      if (g.hasAttribute('data-toast-placed')) continue;
      g.setAttribute('data-toast-placed', '');
      const id = Number(g.getAttribute('data-toast-leaving'));
      const p = places.current.get(id);
      if (p) {
        g.style.setProperty('--toast-y', `${p.y}px`);
        g.style.setProperty('--toast-s', String(p.s));
        g.style.zIndex = String(p.z);
        g.style.height = `${p.h}px`;
      }
      const away = swipedAway.get(id);
      if (away) {
        swipedAway.delete(id);
        g.style.setProperty('--toast-swipe-x', `${away.x}px`);
        g.style.setProperty('--toast-swipe-y', `${away.y}px`);
        g.setAttribute('data-toast-swiped', Math.abs(away.x) > Math.abs(away.y) ? (away.x > 0 ? 'right' : 'left') : (away.y > 0 ? 'down' : 'up'));
      }
    }
  };
  useLayoutEffect(() => { layout.current(); });
  useEffect(() => {
    const root = own.current;
    if (!stack || !root || typeof ResizeObserver !== 'function') return undefined;
    const ro = new ResizeObserver(() => layout.current());
    for (const el of Array.from(root.querySelectorAll(':scope > [data-toast-id]'))) ro.observe(el);
    return () => ro.disconnect();
  }, [own, stack, count]);
}

/**
 * Swipe to dismiss, towards the stack's edge: the toast follows the pointer
 * on that axis (resisting the other way), and goes when let go past
 * `SWIPE_PX` or flicked faster than `SWIPE_SPEED`; otherwise it springs back.
 * A press on a control inside the toast is the control's, not a swipe.
 */
function useSwipe(own: RefObject<HTMLDivElement | null>, swipe: 'start' | 'end' | 'up' | 'down' | undefined, onDismiss?: (id: number) => void) {
  return useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (!swipe || e.button !== 0 || e.isPrimary === false) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, textarea, select, [role="button"]')) return;
    const el = target.closest<HTMLElement>('[data-toast-id]');
    if (!el || !own.current?.contains(el)) return;
    const id = Number(el.getAttribute('data-toast-id'));
    const rtl = getComputedStyle(el).direction === 'rtl';
    const axis = swipe === 'up' || swipe === 'down' ? 'y' : 'x';
    const sign = swipe === 'down' || (swipe === 'end' && !rtl) || (swipe === 'start' && rtl) ? 1 : -1;
    const x0 = e.clientX;
    const y0 = e.clientY;
    const t0 = performance.now();
    let moved = 0;
    let dragging = false;
    const move = (ev: PointerEvent) => {
      const raw = axis === 'x' ? ev.clientX - x0 : ev.clientY - y0;
      // Towards the edge it follows; the other way it gives a little and stops.
      moved = raw * sign >= 0 ? raw : raw / (1 + Math.abs(raw) / 12) / 2;
      if (!dragging && Math.abs(raw) > 4) {
        dragging = true;
        el.setAttribute('data-toast-swiping', '');
        try { el.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
      }
      if (dragging) el.style.setProperty(axis === 'x' ? '--toast-swipe-x' : '--toast-swipe-y', `${moved}px`);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (!dragging) return;
      el.removeAttribute('data-toast-swiping');
      const speed = Math.abs(moved) / Math.max(1, performance.now() - t0);
      if (moved * sign > 0 && (Math.abs(moved) >= SWIPE_PX || speed >= SWIPE_SPEED)) {
        swipedAway.set(id, axis === 'x' ? { x: moved, y: 0 } : { x: 0, y: moved });
        handOffFocus(el);
        (onDismiss ?? dismissToast)(id);
      } else {
        el.style.removeProperty('--toast-swipe-x');
        el.style.removeProperty('--toast-swipe-y');
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }, [own, swipe, onDismiss]);
}

/**
 * Where the stack sits on a desktop: top or bottom, at the start, centre or
 * end of the line (logical, so a right-to-left page mirrors start and end).
 * `'bottom-right'` and `'top-right'` are the old names for `'bottom-end'` and
 * `'top-end'`. A phone (under 768 px) always keeps the stack at the top.
 */
export type ToastPlacement =
  | 'top-start' | 'top-center' | 'top-end' | 'bottom-start' | 'bottom-center' | 'bottom-end'
  /** @deprecated `'bottom-end'`. */
  | 'bottom-right'
  /** @deprecated `'top-end'`. */
  | 'top-right';

/** Every placement, the old names folded into the new. */
const TOAST_PLACEMENTS = ['top-start', 'top-center', 'top-end', 'bottom-start', 'bottom-center', 'bottom-end'] as const;

/** A placement by its current name (`'bottom-right'` is `'bottom-end'`, `'top-right'` is `'top-end'`). */
function toastPlacement(p: ToastPlacement | undefined): (typeof TOAST_PLACEMENTS)[number] {
  if (p === 'bottom-right') return 'bottom-end';
  if (p === 'top-right') return 'top-end';
  return p && (TOAST_PLACEMENTS as readonly string[]).includes(p) ? p as (typeof TOAST_PLACEMENTS)[number] : 'bottom-end';
}

const PHONE = '(max-width: 767.98px)';
function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(PHONE).matches);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia(PHONE);
    const on = () => setNarrow(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  return narrow;
}

/**
 * The app's one toast stack. Mount once.
 *
 * On a desktop it sits bottom-end by default (bottom right in a left-to-right
 * page), inset by the page gutter: it covers nothing a person is working on,
 * and on a list page it is the placement to use. `placement` puts it at any of
 * six places (top or bottom; start, centre or end); `KitConfig.toastPlacement`
 * sets the app's default. A top placement lies over the page's content and is
 * for pages whose top band is empty under the heading. It measures while a
 * toast shows: it starts below the page heading's row (`PageHeading`, with its
 * actions), then below every row marked `data-toast-avoid` that the stack, at
 * its measured height, would lie over (a filter or toolbar row), never lower
 * than 40% of the screen; its side edge lines up with the heading's, on the
 * page gutter. A bottom stack rises above any `data-toast-avoid-bottom`
 * element across its side (a chat composer, a fixed action bar). With no heading, or once it scrolls away, it sits under the app
 * bar. On a phone the stack stays at the top whatever the placement: the
 * bottom is the bar and a form's submit.
 *
 * Toasts arrive from the stack's edge and leave towards it; swiped towards
 * the side they sit on (or the edge, for a centred stack), they go.
 */
export function ToastRegion({ className = '', placement, pathname }: {
  className?: string;
  /**
   * Where the stack sits on a desktop. Defaults to the app's
   * `KitConfig.toastPlacement`, else `'bottom-end'`. A top placement sits below
   * the heading and any `data-toast-avoid` row. `'bottom-right'` and
   * `'top-right'` are the old names of `'bottom-end'` and `'top-end'`. Written
   * out (it is `ToastPlacement`) so the props table lists every value.
   */
  placement?: 'top-start' | 'top-center' | 'top-end' | 'bottom-start' | 'bottom-center' | 'bottom-end' | 'bottom-right' | 'top-right';
  /**
   * The page's path, from your router (`useLocation().pathname`). When it
   * changes, a sticky toast stops being sticky, and one whose link pointed
   * here goes (`settleStickyToasts`). Absent, sticky toasts stay until dismissed.
   */
  pathname?: string;
}) {
  const list = useToasts();
  const kit = useKit() as { toastPlacement?: ToastPlacement };
  const at = toastPlacement(placement ?? kit.toastPlacement);
  const narrow = useNarrow();
  useEffect(() => registerToastHost(), []);
  // A hidden window holds the timers: a toast raised in a background tab is still there on return.
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const on = () => hold('hidden', document.visibilityState === 'hidden');
    on();
    document.addEventListener('visibilitychange', on);
    return () => { document.removeEventListener('visibilitychange', on); hold('hidden', false); };
  }, []);
  const seen = useRef(pathname);
  useEffect(() => {
    if (pathname === undefined || pathname === seen.current) return;
    seen.current = pathname;
    settleStickyToasts(pathname);
  }, [pathname]);
  const ref = useRef<HTMLDivElement>(null);
  const top = narrow || at.startsWith('top');
  const side = at.endsWith('-start') ? 'start' : at.endsWith('-end') ? 'end' : 'center';
  const measured = useTopPlacement(!narrow && at.startsWith('top') && list.length > 0, ref, list.length, side);
  const lifted = useBottomPlacement(!narrow && at.startsWith('bottom') && list.length > 0, ref, list.length);
  const style = measured !== null
    ? ({ '--toast-top': `${measured.top}px`, ...(measured.inset != null ? { '--toast-inset': `${measured.inset}px` } : {}) } as CSSProperties)
    : lifted !== null ? ({ '--toast-bottom': `${lifted}px` } as CSSProperties) : undefined;
  // A centred stack (and a phone's, which spans the top) is swiped towards its edge; one at a side, towards that side.
  const swipe = narrow ? 'up' : side === 'center' ? (top ? 'up' : 'down') : side;
  return (
    <ToastList
      regionRef={ref}
      toasts={list}
      style={style}
      stack={top ? 'top' : 'bottom'}
      swipe={swipe}
      className={`toast-region toast-region-${at} ${className}`.trim()}
    />
  );
}

/** The least height a stack is taken to need when checking a row it would cover; the measured stack is used when taller. */
const TOAST_BAND_PX = 48;

/**
 * Where a top stack starts, in viewport px: below the visible page heading's
 * row, then below each `data-toast-avoid` row that a stack `band` px tall
 * would cover, rechecked after every push so rows that follow each other are
 * all cleared; capped at 40% of the viewport. Its side inset is the heading's
 * on that side (none for a centred stack). Null with no visible heading (the
 * CSS default applies).
 */
function toastTopPlacement(band = TOAST_BAND_PX, side: 'start' | 'center' | 'end' = 'end'): { top: number; inset: number | null } | null {
  const visible = (el: Element) => {
    if (el.closest('[hidden], [aria-hidden="true"]')) return null;
    const r = el.getBoundingClientRect();
    return r.height === 0 || r.bottom <= 0 ? null : r;
  };
  let heading: DOMRect | null = null;
  let headingEl: Element | null = null;
  for (const el of document.querySelectorAll('[data-page-heading]')) { heading = visible(el); if (heading) { headingEl = el; break; } }
  if (!heading) return null;
  let top = Math.round(heading.bottom + 8);
  const rows = [...document.querySelectorAll('[data-toast-avoid]')]
    .map(visible).filter((r): r is DOMRect => r !== null)
    .sort((a, b) => a.top - b.top);
  const height = Math.max(band, TOAST_BAND_PX);
  for (let moved = true; moved;) {
    moved = false;
    for (const r of rows) {
      if (r.top < top + height && r.bottom > top) { top = Math.round(r.bottom + 8); moved = true; }
    }
  }
  const rtl = !!headingEl && getComputedStyle(headingEl).direction === 'rtl';
  const right = Math.max(0, Math.round(window.innerWidth - heading.right));
  const left = Math.max(0, Math.round(heading.left));
  const inset = side === 'center' ? null : (side === 'end') !== rtl ? right : left;
  return { top: Math.min(top, Math.round(window.innerHeight * 0.4)), inset };
}

function useTopPlacement(on: boolean, region: RefObject<HTMLElement | null>, count: number, side: 'start' | 'center' | 'end'): { top: number; inset: number | null } | null {
  const [at, setAt] = useState<{ top: number; inset: number | null } | null>(null);
  useLayoutEffect(() => {
    if (!on) return undefined;
    const measure = () => setAt((prev) => {
      const next = toastTopPlacement(region.current?.getBoundingClientRect().height ?? 0, side);
      return prev && next && prev.top === next.top && prev.inset === next.inset ? prev : next;
    });
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => { window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); };
  }, [on, region, count, side]);
  return on ? at : null;
}

/**
 * Where a bottom stack sits, in px from the viewport's bottom: above every
 * visible `data-toast-avoid-bottom` element (a chat composer, a fixed action
 * bar) that lies in the lower half of the screen across the stack's side, 8 px
 * clear of the highest. A tall element (over half the screen) is not lifted
 * over. Capped at 60% of the viewport. Null when nothing is in the way (the CSS
 * default applies).
 */
export function toastBottomPlacement(region: { left: number; right: number }): number | null {
  const vh = window.innerHeight;
  let bottom: number | null = null;
  for (const el of document.querySelectorAll('[data-toast-avoid-bottom]')) {
    if (el.closest('[hidden], [aria-hidden="true"]')) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || r.bottom <= 0 || r.top >= vh) continue;
    if (r.height > vh * 0.5 || r.top < vh * 0.5) continue;
    if (r.right <= region.left || r.left >= region.right) continue;
    bottom = Math.max(bottom ?? 0, Math.round(vh - r.top + 8));
  }
  return bottom === null ? null : Math.min(bottom, Math.round(vh * 0.6));
}

function useBottomPlacement(on: boolean, region: RefObject<HTMLElement | null>, count: number): number | null {
  const [at, setAt] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (!on) return undefined;
    const measure = () => {
      const r = region.current?.getBoundingClientRect();
      // The stack's side span, from where the CSS put it (a lift moves it up, never sideways).
      const next = r && r.width > 0 ? toastBottomPlacement(r) : toastBottomPlacement({ left: window.innerWidth / 2, right: window.innerWidth });
      setAt((prev) => (prev === next ? prev : next));
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    // A composer grows as a person types: follow the marked elements' size.
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro) for (const el of document.querySelectorAll('[data-toast-avoid-bottom]')) ro.observe(el);
    return () => { window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); ro?.disconnect(); };
  }, [on, region, count]);
  return on ? at : null;
}

export interface NoticeApi {
  /** Succeeded. Leaves after six seconds. Returns the toast's id, for `dismissToast(id)`. */
  success: (message: string, extra?: Pick<ToastData, 'detail' | 'action' | 'undo' | 'undoLabel' | 'key'>) => number;
  /** Neutral progress or state. Leaves after six seconds. Returns the toast's id. */
  info: (message: string, extra?: Pick<ToastData, 'detail' | 'action' | 'key'>) => number;
  /**
   * Failed. Takes the thrown value; stays, with the evidence behind Details. Returns the toast's id.
   * Claims the value (`claimAnnouncement`), so a surface that checks the claim does not announce it
   * again, and ties the toast to it (`resolveFailureToast(error)` takes it down on recovery).
   */
  failure: (error: unknown, opts?: { fallback?: string }) => number;
  /**
   * One toast for one piece of work: `loading` while the promise runs, then
   * success (leaves on the timer) or failure (stays, with the app's facts behind
   * Details), in the same place. Returns the toast's id; the promise is not
   * changed, so `await` it as before.
   */
  promise: <T>(promise: Promise<T>, messages: ToastPromiseMessages<T>) => number;
  /** Dismisses the toasts this hook raised. */
  clear: () => void;
}

/** Toasts from a component: success, info, failure (the thrown value), promise (one toast for a piece of work), clear (its own). */
export function useNotice(): NoticeApi {
  const { errorFacts } = useKit();
  const mine = useRef<number[]>([]);
  useEffect(() => subscribeToasts(() => {
    const live = getToasts();
    mine.current = mine.current.filter((id) => live.some((t) => t.id === id));
  }), []);
  const raise = useCallback((t: Omit<ToastData, 'id'>) => {
    const id = pushToast(t);
    mine.current = [...mine.current, id];
    return id;
  }, []);
  const success = useCallback<NoticeApi['success']>((message, extra) => raise({ kind: 'success', message, ...extra }), [raise]);
  const info = useCallback<NoticeApi['info']>((message, extra) => raise({ kind: 'info', message, ...extra }), [raise]);
  const failure = useCallback<NoticeApi['failure']>((error, opts) => {
    const facts = errorFacts(error);
    claimAnnouncement(error);
    const id = raise({ kind: 'failure', message: facts.message || opts?.fallback || 'Something went wrong.', facts });
    rememberFailureToast(error, id);
    return id;
  }, [raise, errorFacts]);
  const promise = useCallback<NoticeApi['promise']>((work, messages) => {
    const id = raise({ kind: 'loading', message: messages.loading });
    work.then(
      (value) => updateToast(id, { kind: 'success', message: typeof messages.success === 'function' ? messages.success(value) : messages.success }),
      (error: unknown) => {
        const facts = errorFacts(error);
        claimAnnouncement(error);
        const message = typeof messages.error === 'function' ? messages.error(error) : messages.error ?? (facts.message || 'Something went wrong.');
        updateToast(id, { kind: 'failure', message, facts });
        rememberFailureToast(error, id);
      },
    );
    return id;
  }, [raise, errorFacts]);
  const clear = useCallback(() => {
    for (const id of mine.current) dismissToast(id);
    mine.current = [];
  }, []);
  return useMemo(() => ({ success, info, failure, promise, clear }), [success, info, failure, promise, clear]);
}
