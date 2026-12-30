/**
 * "This part of the platform is not set up" — as a statement, not a 503.
 *
 * An empty state says what a surface is for and offers the first step; an
 * *unconfigured* state must not pretend to. A "Manage in the portal" button on
 * a deployment with no payment keys 503s, and the reader learns that payments
 * are not configured by pressing it and reading an error with a trace id in
 * it. The same shape appears wherever a feature depends on
 * platform configuration the reader cannot see: metering off, SCIM not enabled
 * on a provider, no identity provider registered at all.
 *
 * The component takes the three things such a state has to answer:
 *   - **what is missing** (`title`),
 *   - **who can fix it** (`who`) — because the reader usually cannot,
 *   - **what would be done** (`what`), in enough detail that the reader can
 *     forward it to the person named in `who`.
 *
 * And one rule enforced by shape rather than by review: the affordance that
 * would fail is not rendered. `action` exists for the step a reader *can*
 * take (retry a probe, open the administrator's page when they are the
 * administrator); it is optional and most call sites pass nothing.
 *
 * `error` threads the error contract through: when the reason we know the
 * feature is off is a failed call, its trace chip belongs here, so a support
 * conversation starts with an id instead of "billing looks broken".
 */
import type { ReactNode } from 'react';
import { Settings2 } from 'lucide-react';
import { InlineError } from './InlineError';

/**
 * @deprecated Since 0.2.0: use `StateMessage kind="unconfigured"`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function UnconfiguredState({
  title,
  what,
  who = 'A platform administrator',
  action,
  error,
  className = '',
}: {
  /** What is missing, as a sentence: "Payments are not set up on this platform." */
  title: string;
  /** What has to be configured, concretely enough to be forwarded. Omit when the title says it all. */
  what?: ReactNode;
  /** Who can do it. Defaults to the platform administrator; `false` drops the line (a one-sentence notice). */
  who?: ReactNode | false;
  /** The step this reader can take, if there is one. Usually nothing. */
  action?: ReactNode;
  /** The failure that told us, when there was one — renders its trace chip. */
  error?: unknown;
  className?: string;
}) {
  return (
    <div
      className={`rounded-lg border border-edge bg-panel py-4 pl-[17px] pr-4 ${className}`}
      data-unconfigured
    >
      <div className="flex items-start gap-3">
        <span className="shrink-0 mt-0.5 text-ink-muted" aria-hidden>
          <Settings2 className="w-4 h-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-ink">{title}</p>
          {what && <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{what}</p>}
          {who !== false && (
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              {who} can turn this on. Until then there is nothing to do on this page.
            </p>
          )}
          {!!error && (
            <div className="mt-2.5">
              <InlineError error={error} />
            </div>
          )}
          {action && <div className="mt-3 flex flex-wrap items-center gap-2">{action}</div>}
        </div>
      </div>
    </div>
  );
}

export default UnconfiguredState;
