/**
 * `ErrorState`, at the size a card footer or a dashboard panel can afford.
 *
 * A failure inside a tight layout (a download button's footnote, a preview
 * card, a chart panel) has no room for `ErrorState`'s bordered box, and a bare
 * line of red text loses the mapped sentence and the trace id.
 *
 * So this is the same surface at a smaller size, not a second one: same
 * message mapping, same `role="alert"`, same Details
 * disclosure with its one Copy button, same optional Retry. The only
 * difference is that it has no box of its own and inherits the type scale of
 * whatever it sits in.
 *
 * Unlike `ErrorState`, it raises no toast: an inline error sits in the form the
 * person is acting in, and a toast would say the same sentence a second time,
 * drawn over that form. It claims its value and withdraws a toast the value
 * already raised.
 *
 * The drawing is the kit's; the sentence, the refusal kind, the next step and
 * the claim come from your app through `KitProvider` (`errorFacts`, `errors`).
 */
import { useRef } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button, buttonClasses } from './Button';
import { ErrorDetails } from './ErrorDetails';
import { useKit } from './KitProvider';

export function InlineError({
  error,
  className = '',
  onRetry,
  retryLabel,
  details = true,
  note,
}: {
  /** The failure to explain, usually a caught error or a failed response. The kit maps it to a sentence and a next step. */
  error: unknown;
  /** Compact action refusals already carry their full cause. */
  details?: boolean;
  /** Type scale and spacing from the surrounding layout. */
  className?: string;
  /** Rendered as a small text action beside the message when given. */
  onRetry?: () => void;
  /** The retry button's label. Defaults to the kit's `strings.retry`. */
  retryLabel?: string;
  /**
   * The caller's own word on what waits for the next step ("These files are
   * kept until you sign in again."), said before its action.
   */
  note?: string;
}) {
  const { Link, errorFacts, errors, strings } = useKit();
  const { refusalKind, useStep } = errors;
  const facts = errorFacts(error);
  // Said once, here, where the person is looking — no toast (your app's
  // `useStep` makes the claim). The refusal's next step, as in `ErrorState`.
  // The root element places it in a layer (a dialog or drawer, or the page).
  const root = useRef<HTMLDivElement>(null);
  const { step, actionRef } = useStep(facts, { error, onRetry, retryLabel: retryLabel ?? strings.retry, root });
  // One Retry everywhere: the kit's small button, as `ErrorState` draws it,
  // never a dotted text link in the failure's tone.
  const action = 'ml-2 align-baseline';
  // The tone comes from `--tone-danger-fg`, not from a palette red:
  // `text-red-600` is 4.46:1 at 12 px on the page canvas, an AA failure.
  // The token is 5.9:1 light and 6.9:1 dark.
  return (
    // An ended session is said in the muted tone, not as a fault; a security
    // hold too (it lifts; nothing failed).
    <div ref={root} role="alert" data-motion="alert-quiet" className={`${refusalKind(facts) === 'session' || refusalKind(facts) === 'hold' ? 'text-ink-muted' : 'text-danger'} ${className}`}>
      <span>{step?.sentence ?? facts.message}</span>
      {(step?.note ?? note) && <span className="ml-2 text-ink-muted" data-next-step-note>{step?.note ?? note}</span>}
      {step?.run && step.label && (
        <Button ref={actionRef} size="sm" onClick={step.run} busy={step.pending} className={action}>
          <span data-retry-label>{step.retries && !step.pending && <RefreshCw className="mr-1.5 inline-block h-3 w-3 align-[-0.125em]" aria-hidden />}{step.label}</span>
        </Button>
      )}
      {step?.href && step.label && <Link to={step.href} className={buttonClasses('secondary', 'sm', action)} data-next-step>{step.label}</Link>}
      {step?.also && <Link to={step.also.href} className={buttonClasses('secondary', 'sm', action)} data-next-step-also>{step.also.label}</Link>}
      {/* In a wrapping row the open panel takes its own line. */}
      {/* After a refused sign-out, Details is that refusal's (its own trace); the failure before it keeps its own below. */}
      {details && <ErrorDetails facts={step?.noteFailure ? errorFacts(step.noteFailure) : facts} earlier={step?.noteFailure ? facts : undefined} className="text-ink-muted open:basis-full" />}
    </div>
  );
}
