/**
 * The kit's one seam to the product it is drawn in.
 *
 * The kit draws; the product decides. Four things the kit cannot know on its
 * own come in through this provider:
 *
 *  - `Link` — how a path inside the app is followed (typically the
 *    router's `Link` inside a router and a plain `<a>` outside one);
 *  - `errorFacts` and `errors` — what a thrown value *says* (the sentence,
 *    the refusal kind, the next step, the trace id) and the two hooks that
 *    claim its toast and read the session;
 *  - `openTrace` — where "Look up" on a trace id goes;
 *  - `strings` — the kit's own words (the error contract's, for now).
 *
 * Every value has a default, so the kit renders in isolation — a test, the
 * gallery, a page with no product behind it — with a plain link, the thrown
 * value's own message, a Retry where the caller offers one and no Look up.
 * Your app mounts `<KitProvider value={kitConfig}>` once at each entry root,
 * with `kitConfig` built in one module of your own; `configureKit` sets the
 * same values for a render with no provider above it (a test setup does this).
 */
import type { KitFrameConfig } from './AppFrame';
import { createContext, useContext, useMemo, useRef, type AnchorHTMLAttributes, type ComponentType, type ReactNode, type Ref, type RefObject } from 'react';
import type { KitRouter, KitStorage } from './state/adapters';
import { useKitMotion } from './motion';
import type { ToastPlacement } from './Toast';

/** Everything a person or a support engineer needs about one failure. */
export interface ErrorFacts {
  /** The sentence to show. Plain language, never an identifier. */
  message: string;
  /** What the service itself said, when that is not the sentence. */
  serverMessage?: string;
  status?: number;
  code?: string;
  traceId?: string;
  /**
   * The first 16 hex characters of `traceId` — what the screen shows, what
   * Copy puts on the clipboard and what a look-up searches for.
   */
  shortTraceId?: string;
  requestId?: string;
  /** The stack's star name ("Vega"), when it has been read. */
  stack?: string;
  /** The stack's stable id, beside its name in the copied details. */
  stackId?: string;
  /** Who can grant access, when a 403's problem names them (principal ids). */
  grantors?: string[];
  /** Where in the app it happened. */
  route: string;
  /** When, as an ISO instant — the thing a log query needs. */
  time: string;
}

/** The next step for one failure, as the error surfaces draw it. */
export interface ErrorStep {
  /** The primary action's words; absent when there is only a link or a note. */
  label?: string;
  /** Runs the primary action; given the press, the button it came from. */
  run?: (press?: { currentTarget?: EventTarget | null }) => void;
  /** The primary action is a page elsewhere in the app. */
  href?: string;
  /** Where to look, beside the action. */
  also?: { label: string; href: string };
  /** A note beside the sentence (whom to ask). */
  note?: string;
  /** The primary action is Retry / Try again (drawn with the retry glyph). */
  retries?: boolean;
  /** The primary action is under way: drawn busy. */
  pending?: boolean;
  /** The later failure `note` is about, for Details. */
  noteFailure?: unknown;
  /** The sentence to say instead of the failure's own. */
  sentence?: string;
}

/** The product's error rules and the two hooks the error surfaces call. */
export interface KitErrors {
  /** A refusal's kind; the surfaces only tell `'session'` and `'hold'` apart (muted, not a fault). */
  refusalKind: (facts: Pick<ErrorFacts, 'status' | 'code'>) => string | undefined;
  /** A model provider's own refusal (muted, not a fault). */
  isProviderRefusal: (facts: ErrorFacts) => boolean;
  /** Is there anything behind the Details disclosure worth opening? */
  hasDetails: (facts: ErrorFacts) => boolean;
  /** The block Copy details puts on the clipboard. */
  copyableDetails: (facts: ErrorFacts) => string;
  /** The short trace id a person reads. */
  shortTraceId: (traceId: string) => string;
  /** Whether a trace id can be looked up. */
  isLookupTraceId: (traceId: string | undefined) => boolean;
  /**
   * Called once per render by `ErrorState` and `InlineError`, after the
   * facts: claims the value's announcement, works out the next step, and
   * gives its button the focus it should take back.
   */
  useStep: (facts: ErrorFacts, args: {
    error: unknown;
    onRetry?: () => void;
    retryLabel: string;
    root: RefObject<HTMLDivElement | null>;
  }) => { step: ErrorStep | undefined; actionRef: Ref<HTMLButtonElement> };
  /** Called once per render by `ErrorDetails`: whether the session has ended, and the stack's name. */
  useDetails: () => { signedOut: boolean; stack?: { name: string; id: string } };
}

/** A link to a path in the app. Extra `data-*` attributes pass through. */
export type KitLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
  to: string;
  children?: ReactNode;
  [data: `data-${string}`]: boolean | string | undefined;
};

/** The kit's own words. */
export interface KitStrings {
  retry: string;
  stillLoading: string;
  tryAgain: string;
  details: string;
  detailsOfFailure: string;
  copyDetails: string;
  copied: string;
  requestTrace: string;
  lookUp: string;
  lookUpTrace: (shortId: string) => string;
  beforeThat: string;
  reported: string;
  status: string;
  code: string;
  requestId: string;
  stack: string;
  time: string;
}

export interface KitConfig {
  /** How a path in the app is followed: your router's link. The default is a plain `<a>`. */
  Link: ComponentType<KitLinkProps>;
  /** The product's resolver: a thrown value, and ids the caller already read, to the facts drawn. */
  errorFacts: (error: unknown, ids?: { traceId?: string; requestId?: string }) => ErrorFacts;
  /** The error surfaces' words and actions (Retry, Details), as your product says them. */
  errors: KitErrors;
  /** Open one trace's view; absent, Look up is not offered. */
  openTrace?: (traceId: string) => void;
  /**
   * Reads that can be sent again while the first attempt keeps going. With it, a
   * loading state that has lasted `stillLoadingAfterMs` offers Try again.
   */
  reads?: { waiting: () => boolean; resend: () => void };
  /** The kit's own words (Close, Copy, Loading…), for a product that says them differently. */
  strings: KitStrings;
  /**
   * When a loading region shows itself. Optional, and every field has a
   * default (`KIT_TIMING`), so a 0.1.0 config still type-checks.
   */
  timing?: Partial<KitTiming>;
  /**
   * The app's own motion setting, beside the system's: `'reduce'` turns the
   * kit's motion off (entrances cut to a frame, no exit pictures, no stack
   * slides) whatever `prefers-reduced-motion` says, for a product with its own
   * "Reduce motion" preference. Optional: the default (`'system'`) follows
   * the system.
   */
  motion?: 'system' | 'reduce';
  /**
   * Where the app's toast stack sits on a desktop when `ToastRegion` is given
   * no `placement`: top or bottom, at the start, centre or end
   * (`'bottom-end'` by default). A phone keeps the stack at the top.
   */
  toastPlacement?: ToastPlacement;
  /**
   * Your product's own names, which keep their capital mid-sentence ("Set up
   * Billing"): `StateMessage kind="unconfigured"` lowers any other first word ("Set up artifact
   * signing"). Vendor names and acronyms are already kept.
   */
  properNouns?: readonly string[];
  /**
   * The router the state hooks (`@iluisa/strata/kit/state`) read and write
   * the address through, and hold a navigation with while a page has unsaved
   * changes. Optional: the default is the History API.
   */
  router?: KitRouter;
  /**
   * Where `usePersistedState` keeps a person's choices. Optional: the default
   * is `localStorage` (prefix `strata.`), falling back to memory when blocked.
   */
  storage?: KitStorage;
  /**
   * Where `AppFrame` may frame from: the frames-only domain for third-party
   * content (`sandboxDomain`) and the product's own frame hosts
   * (`platformHosts`). Optional; unset, `AppFrame` frames nothing of that kind
   * and says so (it fails closed). `appFrameSources(frames)` is the CSP
   * `frame-src` the page must allow.
   */
  frames?: KitFrameConfig;
}

/**
 * The loading clock. Nothing is drawn for the first
 * `loadingDelayMs` (most reads finish first); once a placeholder is shown it
 * stays at least `loadingMinMs` (no flash); after `progressAfterMs` an
 * indeterminate Progress joins it; after `backgroundAfterMs` a sentence says
 * the read goes on in the background.
 */
export interface KitTiming {
  loadingDelayMs: number;
  loadingMinMs: number;
  progressAfterMs: number;
  backgroundAfterMs: number;
  stillLoadingAfterMs: number;
}

export const KIT_TIMING: KitTiming = {
  loadingDelayMs: 1000,
  loadingMinMs: 400,
  progressAfterMs: 3000,
  backgroundAfterMs: 10000,
  stillLoadingAfterMs: 15_000,
};

export const KIT_STRINGS: KitStrings = {
  retry: 'Retry',
  stillLoading: 'Still loading',
  tryAgain: 'Try again',
  details: 'Details',
  detailsOfFailure: 'Details of this failure',
  copyDetails: 'Copy details',
  copied: 'Copied',
  requestTrace: 'Request trace',
  lookUp: 'Look up',
  lookUpTrace: (shortId) => `Look up trace ${shortId}`,
  beforeThat: 'Before that',
  reported: 'Reported',
  status: 'Status',
  code: 'Code',
  requestId: 'Request id',
  stack: 'Stack',
  time: 'Time',
};

function PlainLink({ to, ...rest }: KitLinkProps) {
  return <a href={to} {...rest} />;
}

function plainFacts(error: unknown, ids?: { traceId?: string; requestId?: string }): ErrorFacts {
  const message = error instanceof Error && error.message
    ? error.message
    : typeof error === 'string' && error ? error : 'The request failed.';
  return { message, traceId: ids?.traceId, requestId: ids?.requestId, route: '', time: new Date().toISOString() };
}

function hasDetailsOf(facts: ErrorFacts): boolean {
  return !!(facts.serverMessage || facts.status || facts.code || facts.traceId || facts.requestId);
}

function copyableOf(facts: ErrorFacts): string {
  const rows: [string, string | undefined][] = [
    ['message', facts.message], ['server', facts.serverMessage],
    ['status', facts.status !== undefined ? String(facts.status) : undefined], ['code', facts.code],
    ['trace_id', facts.traceId], ['request_id', facts.requestId], ['route', facts.route || undefined], ['time', facts.time],
  ];
  return rows.filter((r): r is [string, string] => !!r[1]).map(([k, v]) => `${k}: ${v}`).join('\n');
}

function usePlainStep(_facts: ErrorFacts, { onRetry, retryLabel }: { onRetry?: () => void; retryLabel: string }) {
  const actionRef = useRef<HTMLButtonElement>(null);
  return { step: onRetry ? { label: retryLabel, run: () => onRetry(), retries: true } : undefined, actionRef };
}

/** What the kit uses with no product behind it. */
export const KIT_DEFAULTS: KitConfig = {
  Link: PlainLink,
  errorFacts: plainFacts,
  errors: {
    refusalKind: () => undefined,
    isProviderRefusal: () => false,
    hasDetails: hasDetailsOf,
    copyableDetails: copyableOf,
    shortTraceId: (id) => id.slice(0, 16),
    isLookupTraceId: () => false,
    useStep: usePlainStep,
    useDetails: () => ({ signedOut: false }),
  },
  strings: KIT_STRINGS,
};

let fallback: KitConfig = KIT_DEFAULTS;

/**
 * The values used where no `KitProvider` is mounted above a render. Set once,
 * at start-up (a test setup, a bare entry); a provider always wins.
 */
export function configureKit(config: KitConfig): void {
  fallback = config;
}

const KitContext = createContext<KitConfig | null>(null);

/** The kit's one seam to your product, mounted once at the root. Every value has a default (`KIT_DEFAULTS`). */
export function KitProvider({ value, children }: {
  /** Your product's values: start from `KIT_DEFAULTS` and override what differs. */
  value: KitConfig;
  /** The app, or the part of it these values apply to. */
  children?: ReactNode;
}) {
  useKitMotion(value.motion);
  return <KitContext.Provider value={value}>{children}</KitContext.Provider>;
}

/** The kit's configuration: the nearest provider's, else `configureKit`'s, else the defaults. */
export function useKit(): KitConfig {
  return useContext(KitContext) ?? fallback;
}

/** The loading clock: the provider's `timing` over `KIT_TIMING`. */
export function useKitTiming(): KitTiming {
  const t = useKit().timing;
  return useMemo(() => ({ ...KIT_TIMING, ...(t ?? {}) }), [t]);
}
