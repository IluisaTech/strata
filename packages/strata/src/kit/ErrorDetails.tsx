/**
 * The evidence, one click away.
 *
 * A trace id next to a failure is indispensable *once you are talking to
 * support*, and noise the rest of the time.
 *
 * So it sits behind a disclosure — a native `<details>`, which brings its own
 * keyboard behaviour, its own semantics and no JavaScript — and everything
 * support asks for is behind one **Copy details** button rather than four
 * separate copyable chips. What the user reads first is a sentence.
 *
 * The rules it reads (`hasDetails`, `copyableDetails`, the trace-id helpers,
 * the refusal kind) and the session and stack it shows come from your app
 * through `KitProvider`. A test that stubs the module behind that adapter
 * must still spread the real one (`async (orig) => ({ ...(await orig()), … })`).
 */
import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from './Button';
import { DISCLOSURE_LABEL_QUIET, DisclosureChevron } from './SectionDisclosure';
import { formatDateTime } from './dates';
import { useKit, type ErrorFacts } from './KitProvider';

/** The trace view's own routes (`traceHref`): a read refused here was a trace read. */
const TRACE_ROUTE = /^\/app\/missions\/trace(?:\/|$|\?)/;

/**
 * Whether the refused read was itself a trace read — the
 * caller says so (`traceRead`), or the failure happened on the trace view.
 * Only then is "Look up" pointless (it would be refused the same way); any
 * other refusal keeps it.
 */
function refusedTraceRead(facts: Pick<ErrorFacts, 'status' | 'route'>, traceRead = false): boolean {
  if (facts.status !== 401 && facts.status !== 403) return false;
  return traceRead || TRACE_ROUTE.test(facts.route ?? '');
}

/** Codes that only name the HTTP status: the Status row already says it. */
const STATUS_WORDS: Record<number, string[]> = {
  400: ['bad_request'], 401: ['unauthorized', 'unauthenticated'], 403: ['forbidden'], 404: ['not_found'],
  405: ['method_not_allowed'], 409: ['conflict'], 410: ['gone'], 422: ['unprocessable_entity'],
  429: ['too_many_requests', 'rate_limited'], 500: ['internal', 'internal_error', 'internal_server_error'],
  502: ['bad_gateway'], 503: ['service_unavailable', 'unavailable'], 504: ['gateway_timeout'],
};

/** Whether `code` is just the status in words (`forbidden` beside 403). */
function codeRestatesStatus(code: string | undefined, status: number | undefined): boolean {
  if (!code || status === undefined) return false;
  if (code === String(status)) return true;
  const word = code.trim().toLowerCase().replace(/[-.\s]+/g, '_');
  return (STATUS_WORDS[status] ?? []).includes(word);
}

export function ErrorDetails({
  facts: given,
  className = '',
  traceRead = false,
  earlier,
}: {
  facts: ErrorFacts;
  className?: string;
  /** The failed read was a trace read: a refusal then hides "Look up". */
  traceRead?: boolean;
  /** The failure this one followed (the read's 401 behind a refused sign-out), shown below it with its own trace. */
  earlier?: ErrorFacts;
}) {
  const { errors, openTrace, strings: t } = useKit();
  const { hasDetails, copyableDetails, refusalKind, shortTraceId, isLookupTraceId, useDetails } = errors;
  // Hooks first, always: a state hook below an early return breaks React's
  // hook order (error #310).
  const [copied, setCopied] = useState<string | null>(null);
  // The stack's star name, for support — known once your app's `useDetails`
  // has read it; until then the row is left out.
  // No session (a sign-in page, an MFA challenge): the trace view needs one,
  // so Look up is not offered.
  const { stack, signedOut } = useDetails();

  if (!hasDetails(given)) return null;

  const facts: ErrorFacts = !given.stack && stack ? { ...given, stack: stack.name, stackId: stack.id } : given;
  // The short trace id (first 16 hex) is what a person reads,
  // copies and looks up; the full id stays in the copied details.
  const short = facts.shortTraceId ?? (facts.traceId ? shortTraceId(facts.traceId) : undefined);
  // "Look up" is hidden when the refused read was a trace read (the look-up
  // would be refused the same way), and on any row while the session has
  // ended (this failure, or the one a refused sign-out followed).
  const ended = signedOut || refusalKind(facts) === 'session' || (!!earlier && refusalKind(earlier) === 'session');
  const lookUp = !!openTrace && isLookupTraceId(facts.traceId) && !refusedTraceRead(facts, traceRead) && !ended;

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      /* Clipboard blocked (no permission, insecure context, Electron without a
         focused window). Every value is on screen and selectable, which is the
         fallback that always works. */
    }
  }

  const rowsOf = (facts: ErrorFacts): [string, string | undefined][] => [
    [t.reported, facts.serverMessage],
    [t.status, facts.status !== undefined ? String(facts.status) : undefined],
    [t.code, codeRestatesStatus(facts.code, facts.status) ? undefined : facts.code],
    [t.requestId, facts.requestId],
    [t.stack, facts.stack],
    // The app's own route is for support, not the reader: it stays in Copy
    // details. The time is the reader's local time.
    [t.time, facts.time ? formatDateTime(facts.time, { seconds: true, zoneName: true }) : undefined],
  ];
  const before = earlier && hasDetails(earlier) ? earlier : undefined;
  const row = (label: string, value: string) => (
    <div key={label} className="flex gap-2 text-xs leading-relaxed">
      <dt className="w-[5.5rem] shrink-0 text-ink-muted">{label}</dt>
      <dd className="min-w-0 flex-1 break-all tabular-nums text-ink-muted">{value}</dd>
    </div>
  );

  const list = (f: ErrorFacts, shortId: string | undefined, look: boolean) => (
        <dl className="space-y-1">
          {rowsOf(f).slice(0, 3).filter((r): r is [string, string] => !!r[1]).map(([label, value]) => row(label, value))}
          {shortId && (
            <div className="flex items-center gap-2 text-xs leading-relaxed" data-error-trace>
              {/* One label, "Request trace" — the failed
                  request's trace, never the page's own (a trace page names one). */}
              <dt className="w-[5.5rem] shrink-0 text-ink-muted">{t.requestTrace}</dt>
              <dd className="flex min-w-0 flex-1 flex-wrap items-center gap-1 tabular-nums text-ink-muted">
                <span title={f.traceId !== shortId ? f.traceId : undefined}>{shortId}</span>
                {look && (
                  // A link with no padding, on the trace id's line and size.
                  <Button variant="link" size="sm" className="ml-1 text-xs" aria-label={t.lookUpTrace(shortId)} onClick={() => openTrace?.(f.traceId as string)}>{t.lookUp}</Button>
                )}
              </dd>
            </div>
          )}
          {/* One trace-id row. The whole id is in Copy
              details (and the row's title) for a query by hand. */}
          {rowsOf(f).slice(3).filter((r): r is [string, string] => !!r[1]).map(([label, value]) => row(label, value))}
        </dl>
  );

  return (
    <details className={`group mt-1.5 ${className}`} data-disclosure>
      {/* The visible word is still "Details", because that is the word
          that belongs next to a sentence about a failure — but the accessible
          name says what it is the details *of*. Another `Details` button on
          the same screen would otherwise sound the same to a screen reader. */}
      <summary
        aria-label={t.detailsOfFailure}
        className={`${DISCLOSURE_LABEL_QUIET} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
      >
        {/* The kit disclosure chevron and the quiet label — regular and
            muted like a row's way out ("← All boards"), never medium ink over
            it — on the row's baseline. */}
        <DisclosureChevron />
        {t.details}
        {/* The request trace lives inside Details only (its row
            below), never on the failure's main surface. */}
      </summary>
      <div className="mt-1.5 rounded-md bg-sunken px-2.5 py-2">
        {list(facts, short, lookUp)}
        {before && (
          // The failure the refused sign-out followed keeps its own trace.
          <div className="mt-2 border-t border-edge pt-2" data-error-details-earlier>
            <p className="mb-1 text-xs text-ink-muted">{t.beforeThat}</p>
            {/* The earlier failure's trace can be looked up too. A
                session refusal there is not the look-up's answer (the trace
                opens once signed in again); a permission refusal still is. */}
            {list(before, before.shortTraceId ?? (before.traceId ? shortTraceId(before.traceId) : undefined), !!openTrace && isLookupTraceId(before.traceId) && !(before.status === 403 && refusedTraceRead(before, traceRead)) && !ended)}
          </div>
        )}
        <Button
          size="sm"
          onClick={() => void copy(before ? `${copyableDetails(facts)}\n\n${t.beforeThat}:\n${copyableDetails(before)}` : copyableDetails(facts))}
          className="mt-2"
        >
          {copied
            ? <Check className="h-3 w-3 text-success" aria-hidden />
            : <Copy className="h-3 w-3" aria-hidden />}
          {copied ? t.copied : t.copyDetails}
        </Button>
      </div>
    </details>
  );
}

export default ErrorDetails;
