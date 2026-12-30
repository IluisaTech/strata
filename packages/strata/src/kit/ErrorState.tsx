/**
 * The app's error surface — for a **page or region that failed to load**.
 *
 * It shows a sentence for the failure, a **Retry** action where the caller can
 * offer one, and a **Details** disclosure holding what the service said, the
 * status, the code, the trace id, the request id, the route and the time —
 * with one **Copy details** button for the whole lot.
 *
 * Pass the thrown value (`<ErrorState error={err} />`), never a pre-formatted
 * string, because the response carrying the ids is gone by the time anybody
 * wants them.
 *
 * A failed *action* on a page that is otherwise fine is not this — that is a
 * toast (`useNotice`, `notice.failure`).
 *
 * **One failure, drawn once.** A failed *load* is said here, where the content
 * would have been, and does not also toast; a toast the caller already raised
 * for the same thrown value is withdrawn (the same claim `InlineError` makes).
 * A failed *action* toasts. No failure is ever silent, and none is said twice.
 *
 * **The drawing is the kit's.** The sentence, the refusal kind and the next
 * step are your app's: pass them as `KitProvider`'s `errorFacts` and
 * `errors`, built in one error module of your own, which also makes the
 * `useInlineFailure` claim.
 */
import { Children, Fragment, cloneElement, isValidElement, useRef, type ReactElement, type ReactNode } from 'react';
import { AlertCircle, LogIn, Lock, RefreshCw } from 'lucide-react';
import { ErrorDetails } from './ErrorDetails';
import { Button, LinkButton, buttonClasses } from './Button';
import { useKit } from './KitProvider';

/**
 * Every kit button in the secondary slot draws its glyph and label as one
 * inline run (`inlineLabel`), so an icon-led "All boards" shares the row's
 * baseline with Retry and Details (a flex button's baseline is its icon's
 * bottom edge, about 3 px high).
 */
function onBaseline(node: ReactNode): ReactNode {
  return Children.map(node, (child) => {
    if (!isValidElement(child)) return child;
    const el = child as ReactElement<{ children?: ReactNode; inlineLabel?: boolean }>;
    if (el.type === Fragment) return <>{onBaseline(el.props.children)}</>;
    if ((el.type === Button || el.type === LinkButton) && el.props.inlineLabel === undefined) return cloneElement(el, { inlineLabel: true });
    return el;
  });
}

export function ErrorState({
  error,
  traceId,
  requestId,
  onRetry,
  retryLabel,
  lead,
  secondary,
  framed = false,
  traceRead = false,
  messageId,
}: {
  /**
   * The failure to explain, usually a caught error or a failed response. The
   * kit maps it to a sentence, a next step and the Details facts.
   */
  error: unknown;
  /** Override, when the caller already read the ids off the response. */
  traceId?: string;
  /** The request id, when the caller already read it off the response; otherwise it is read from `error`. */
  requestId?: string;
  /**
   * What to do about it. Rendered as the primary action when given — a failed
   * load whose only affordance is the browser's reload button is a dead end.
   */
  onRetry?: () => void;
  /** The retry button's label. Defaults to the kit's `strings.retry`. */
  retryLabel?: string;
  /**
   * The page's own first sentence, before the service's ("The events could
   * not be read."). The mapped message follows it in muted ink.
   */
  lead?: ReactNode;
  /**
   * A second way out, after Retry, for a failure Retry cannot fix (a thing
   * that moved or is gone): the way back ("All boards"). Pass a kit
   * `Button size="sm"` (ghost); it is drawn in the same row as Retry.
   */
  secondary?: ReactNode;
  /**
   * A framed note (a bordered box on the panel) instead of the bare rule —
   * for a failure inside a panel or a table's place, where the rule alone
   * floats.
   */
  framed?: boolean;
  /**
   * The failed read was a trace read. When it was refused, Details hides
   * "Look up", which would be refused the same way.
   */
  traceRead?: boolean;
  /**
   * An id for the error sentence itself, so a control it describes can point
   * at it with `aria-describedby`.
   */
  messageId?: string;
}) {
  const { Link, errorFacts, errors, strings } = useKit();
  const { refusalKind, isProviderRefusal, useStep } = errors;
  const facts = errorFacts(error, { traceId, requestId });
  // A refusal gets its next step (Sign in again, Verify it's you, Try again,
  // Spending); a plain permission 403 gets no Retry. The app's `useStep`
  // (`KitProvider` `errors`) claims the value's toast first. Its own element
  // places it in a layer (a dialog or drawer, or the page).
  const root = useRef<HTMLDivElement>(null);
  const { step, actionRef } = useStep(facts, { error, onRetry, retryLabel: retryLabel ?? strings.retry, root });
  // An ended session is not a fault — no danger tone.
  const ended = refusalKind(facts) === 'session';
  // Nor is a security hold (it lifts; Try again is beside it) — the same muted tone as InlineError.
  const held = refusalKind(facts) === 'hold';
  // Nor a model provider's refusal (the provider's, not the person's or the app's).
  const provider = isProviderRefusal(facts);
  return (
    <div
      ref={root}
      role="alert"
      data-error-state
      // An error arriving has weight: it lands on the emphasis curve (`motion.css`). The announcement is not delayed.
      data-motion="alert"
      {...(ended ? { 'data-session-ended': '' } : {})}
      {...(held ? { 'data-held': '' } : {})}
      {...(provider ? { 'data-provider-refusal': '' } : {})}
      // A plain bordered box in every case: the icon carries the colour.
      className={`rounded-lg border border-edge bg-panel pr-3 text-sm ${framed ? 'py-2.5 pl-[13px]' : '-my-1 py-2 pl-3.5'}`}
    >
      <div className="flex items-start gap-2">
        {ended
          ? <LogIn className="mt-px h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
          : held
            ? <Lock className="mt-px h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
            : <AlertCircle className={`mt-px h-4 w-4 shrink-0 ${provider ? 'text-ink-muted' : 'text-danger'}`} aria-hidden />}
        <div className="min-w-0 flex-1">
          {lead != null && <div className="font-medium text-ink">{lead}</div>}
          <div id={messageId} className={lead != null ? 'text-small text-ink-muted' : 'text-ink'}>{step?.sentence ?? facts.message}</div>
          {step?.note && <div className="text-small text-ink-muted" data-next-step-note>{step.note}</div>}
          {/* One baseline for the row. Centring would put the 13 px "Details"
              1 px under the 12 px buttons' text; baseline alignment puts
              every label on the same line. */}
          <div className="flex flex-wrap items-baseline gap-x-3">
            {step?.run && step.label && (
              <Button
                ref={actionRef}
                size="sm"
                onClick={step.run}
                busy={step.pending}
                className="mt-1.5"
              >
                {/* One inline run, so the button's baseline is its label's (a
                    flex button takes its baseline from its first item, the
                    icon's bottom edge). The icon centres on the x-height. */}
                <span data-retry-label>{step.retries && !step.pending && <RefreshCw className="mr-1.5 inline-block h-3 w-3 align-[-0.125em]" aria-hidden />}{step.label}</span>
              </Button>
            )}
            {step?.href && step.label && (
              <Link to={step.href} className={buttonClasses('secondary', 'sm', 'mt-1.5')} data-next-step>{step.label}</Link>
            )}
            {step?.also && (
              <Link to={step.also.href} className={buttonClasses('secondary', 'sm', 'mt-1.5')} data-next-step-also>{step.also.label}</Link>
            )}
            {secondary != null && <div className="mt-1.5 flex items-baseline gap-2" data-error-secondary>{onBaseline(secondary)}</div>}
            {/* After a refused sign-out, Details is that refusal's (its own trace); the failure before it keeps its own below. */}
            <ErrorDetails facts={step?.noteFailure ? errorFacts(step.noteFailure) : facts} earlier={step?.noteFailure ? facts : undefined} traceRead={traceRead} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default ErrorState;
