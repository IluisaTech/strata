/**
 * The check list and the offer list: rows in a
 * bordered card, each with its fact on the right.
 */
import type { ReactNode } from 'react';
import { Check, MinusCircle, X } from 'lucide-react';

export interface CheckItem {
  id: string;
  label: ReactNode;
  /** `passed` ✓, `failed` ✗, `waived` (amber ⊖: not passed, let through by a person), `checking` (violet, under way), `waiting` (not started). */
  state: 'passed' | 'failed' | 'waived' | 'checking' | 'waiting';
  /** The fact on the right: "3.1 TB/s · expected ≥ 2.9", "node 13 failed → spare 21". */
  detail?: ReactNode;
  /** 0–1: a bar before the detail while the step is under way. */
  progress?: number;
}

const WORD: Record<CheckItem['state'], string> = { passed: 'Passed', failed: 'Failed', waived: 'Waived', checking: 'Checking', waiting: 'Waiting' };

function Mark({ state }: { state: CheckItem['state'] }) {
  if (state === 'passed') return <Check aria-hidden className="h-3.5 w-3.5 shrink-0 text-success" />;
  if (state === 'failed') return <X aria-hidden className="h-3.5 w-3.5 shrink-0 text-danger" />;
  if (state === 'waived') return <MinusCircle aria-hidden className="h-3.5 w-3.5 shrink-0 text-warning" />;
  return (
    <span aria-hidden className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center">
      <span className={`h-1.5 w-1.5 rounded-full ${state === 'checking' ? 'bg-info motion-safe:animate-pulse' : 'bg-ink-faint'}`} />
    </span>
  );
}

/**
 * What a run checks before it starts, one row each: ✓ or ✗ and the label on
 * the left, what was measured on the right.
 *
 * @deprecated Since 0.2.0: use `List preset="checks"`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function CheckList({
  items, label, className = '',
}: {
  items: CheckItem[];
  /** The list's name: "Pre-run checks". */
  label: string;
  className?: string;
}) {
  return (
    <ul aria-label={label} data-check-list className={`relative rounded-lg border border-edge bg-panel px-3 text-sm ${className}`}>
      {items.map((it) => (
        <li key={it.id} data-state={it.state} className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-edge py-2 last:border-b-0">
          <span className="flex min-w-0 items-center gap-2 text-ink">
            <Mark state={it.state} />
            <span className="sr-only">{WORD[it.state]}: </span>
            <span className="min-w-0">{it.label}</span>
          </span>
          <span className="flex min-w-0 items-center gap-3 text-xs tabular-nums text-ink-muted">
            {it.progress != null && (
              <span
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(Math.min(1, Math.max(0, it.progress)) * 100)}
                className="block h-1 w-28 overflow-hidden rounded-full bg-sunken"
              >
                <span className="block h-full bg-ink" style={{ width: `${Math.min(1, Math.max(0, it.progress)) * 100}%` }} />
              </span>
            )}
            {it.detail}
          </span>
        </li>
      ))}
    </ul>
  );
}

export interface Offer {
  id: string;
  /** Where: "AWS us-east-1 · one group". */
  source: ReactNode;
  /** How much: "17 free", "20 · Thu 09:00". */
  amount: ReactNode;
  /** What it means for you: "too few", "$14.04 · prepaid, no refunds". */
  verdict: ReactNode;
}

/**
 * What a wait found: every source checked, what each has, and why it is or
 * is not enough — then the choices (reserve, start smaller) under it.
 *
 * @deprecated Since 0.2.0: use `List`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function OfferList({
  heading, offers, actions, label, className = '',
}: {
  /** The search, in one line: "9 sources · US · up to $15/GPU-h". */
  heading?: ReactNode;
  offers: Offer[];
  /** Buttons under the list, right-aligned; the one primary last. */
  actions?: ReactNode;
  /** The table's name: "Capacity found". */
  label: string;
  className?: string;
}) {
  return (
    <div data-offer-list className={`relative grid min-w-0 gap-3 ${className}`}>
      <div className="min-w-0 rounded-lg border border-edge bg-panel px-3 py-2.5">
        {heading != null && <p className="mb-1 text-xs text-ink-muted">{heading}</p>}
        <table className="w-full border-collapse text-small">
          <caption className="sr-only">{label}</caption>
          <tbody>
            {offers.map((o) => (
              <tr key={o.id} className="border-b border-edge last:border-b-0">
                <th scope="row" className="py-2 pr-3 text-left align-top font-normal text-ink">{o.source}</th>
                <td className="whitespace-nowrap py-2 pr-3 align-top tabular-nums text-ink">{o.amount}</td>
                <td className="py-2 align-top text-xs text-ink-muted">{o.verdict}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {actions && <div className="flex flex-wrap justify-end gap-2">{actions}</div>}
    </div>
  );
}
