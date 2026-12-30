/**
 * The one message for a region with nothing to show.
 *
 * Folds five shapes an app would otherwise draw separately: `EmptyState` (nothing yet,
 * nothing matches), `ErrorState`'s refusal (you may not see this),
 * `NotAvailable` and `UnconfiguredState` (not set up, and who can set it up),
 * and the off switch. Each kind has the same four fixed slots, in this order:
 *
 *  1. **what**: one sentence, what the region would have shown and why it does not;
 *  2. **why**: the reason, when the sentence does not carry it;
 *  3. **who** can fix it: "Ask an org admin for access.";
 *  4. **one action**.
 *
 * `compact` puts it on one line, for a table's body, a list or a section of a
 * longer page. A data-bearing component (DataTable, List, KeyValues, Surface,
 * Section) draws this inside its own frame for `state="empty" | "error" | "denied"`.
 */
import type { ReactNode } from 'react';
import { Ban, CircleOff, Settings2, SearchX } from 'lucide-react';
import { Button } from './Button';
import { ErrorState } from './ErrorState';
import { InlineError } from './InlineError';
import { GateMessage } from './NotAvailable';
import type { Availability, AvailabilityNeed } from './availability';

export type StateMessageKind = 'empty' | 'empty-filtered' | 'error' | 'denied' | 'unconfigured' | 'off';

export interface StateMessageProps {
  /**
   * Which message: `empty` (nothing yet), `empty-filtered` (nothing matches
   * the filters), `error` (the read failed), `denied` (no access),
   * `unconfigured` (not set up yet) or `off` (turned off). Each kind has its
   * own default sentence and icon.
   */
  kind: StateMessageKind;
  /** The first sentence. Each kind has a default. */
  what?: ReactNode;
  /** Why, when `what` does not say it. */
  why?: ReactNode;
  /**
   * Who can fix it, as a noun phrase ("an org admin"); the kind writes the
   * sentence around it ("Ask an org admin for access."). A ReactNode that is
   * not a string is drawn as given. `false` drops the line.
   */
  who?: ReactNode | false;
  /** The one action (a kit `Button size="sm"`, a `LinkButton`). */
  action?: ReactNode;
  /** One line, for a table body, a list, a section of a longer page. */
  compact?: boolean;
  /**
   * The message is the whole page (no access, not found, turned off, the page
   * failed to load): centred both ways, icon above, the action centred below.
   * Inside a list, table or section leave it off: the message keeps the left edge.
   */
  page?: boolean;
  /** `kind="error"`: the thrown value (its sentence and trace come from `useKit().errorFacts`). */
  error?: unknown;
  /** `kind="error"`: Retry. */
  onRetry?: () => void;
  /** `kind="empty-filtered"`: clears the filters (drawn as the action when no `action` is given). */
  onClear?: () => void;
  /**
   * `kind="unconfigured"`: the feature's availability gate. Its unmet needs
   * are written as the who-line; `what` (default: the gate's `reason`, else
   * the `feature` sentence) and `why` are drawn above them.
   * Use it instead of the folded `NotAvailable`.
   */
  gate?: Availability;
  /** `kind="unconfigured"` with a gate: whether this reader can act on a need. */
  canAct?: boolean | ((need: AvailabilityNeed) => boolean);
  /** The feature, for the default sentence: `feature="Health"` reads "Health is not set up yet." (or "Health is turned off."); `what` replaces it. */
  feature?: string;
  className?: string;
}

const WHAT: Record<Exclude<StateMessageKind, 'error'>, string> = {
  empty: 'Nothing here yet.',
  'empty-filtered': 'Nothing matches these filters.',
  denied: 'You do not have access to this.',
  unconfigured: 'This is not set up yet.',
  off: 'This is turned off.',
};

function whoLine(kind: StateMessageKind, who: ReactNode): ReactNode {
  if (typeof who !== 'string') return who;
  if (kind === 'denied') return `Ask ${who} for access.`;
  if (kind === 'unconfigured' || kind === 'off') return `${who.charAt(0).toUpperCase()}${who.slice(1)} can turn this on.`;
  return who;
}

const ICON = { denied: Ban, unconfigured: Settings2, off: CircleOff, 'empty-filtered': SearchX } as const;

export function StateMessage({
  kind, what, why, who, action, compact = false, error, onRetry, onClear, gate, canAct, feature, page = false, className = '',
}: StateMessageProps) {
  if (kind === 'error') {
    if (compact) {
      return (
        <div data-state-message="error" className={`py-3 ${className}`}>
          <InlineError error={error ?? what ?? 'The read failed.'} onRetry={onRetry} />
        </div>
      );
    }
    return (
      <div data-state-message="error" className={page ? `state-page ${className}` : className}>
        <ErrorState error={error ?? 'The read failed.'} onRetry={onRetry} lead={what} secondary={action} />
      </div>
    );
  }
  if (kind === 'unconfigured' && gate) {
    return (
      <div data-state-message="unconfigured" data-motion="state" className={page ? `state-page ${className}` : className}>
        <GateMessage gate={gate} feature={feature} canAct={canAct} compact={compact} action={action} lead={what} why={why} />
      </div>
    );
  }
  const first = what ?? (feature && kind === 'unconfigured' ? `${feature} is not set up yet.` : feature && kind === 'off' ? `${feature} is turned off.` : WHAT[kind]);
  const defaultWho = kind === 'denied' ? 'an org admin' : kind === 'unconfigured' || kind === 'off' ? 'a platform administrator' : undefined;
  const whoText = who === false ? null : who ?? defaultWho;
  const line = whoText != null ? whoLine(kind, whoText) : null;
  const act = action ?? (kind === 'empty-filtered' && onClear ? <Button size="sm" variant="link" onClick={onClear}>Clear filters</Button> : null);
  const Icon = kind in ICON ? ICON[kind as keyof typeof ICON] : null;
  if (page) {
    const Mark = Icon ?? CircleOff;
    return (
      <div data-state-message={kind} data-motion="state" className={`state-page ${className}`}>
        <Mark aria-hidden className="h-8 w-8 text-ink-faint" />
        <p className="mt-3 text-base font-semibold text-ink">{first}</p>
        {why && <p className="mt-1 max-w-xl text-small text-ink-muted">{why}</p>}
        {line && <p className="mt-1 max-w-xl text-small text-ink-muted">{line}</p>}
        {act && <div className="mt-4 flex flex-wrap items-center justify-center gap-2">{act}</div>}
      </div>
    );
  }

  if (compact) {
    return (
      <div data-state-message={kind} data-motion="state" className={`flex flex-wrap items-baseline gap-x-2 gap-y-1 py-3 ${className}`}>
        <p className="text-sm text-ink-muted">{first}</p>
        {why && <p className="text-small text-ink-muted">{why}</p>}
        {line && <p className="text-small text-ink-muted">{line}</p>}
        {act && <div className="flex items-center gap-2">{act}</div>}
      </div>
    );
  }
  return (
    <div data-state-message={kind} data-motion="state" className={`flex items-start gap-3 py-5 ${className}`}>
      {Icon && <Icon aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-ink-faint" />}
      <div className="min-w-0">
        <p className="text-sm text-ink">{first}</p>
        {why && <p className="mt-1 max-w-xl text-small text-ink-muted">{why}</p>}
        {line && <p className="mt-1 max-w-xl text-small text-ink-muted">{line}</p>}
        {act && <div className="mt-3 flex items-center gap-2">{act}</div>}
      </div>
    </div>
  );
}
