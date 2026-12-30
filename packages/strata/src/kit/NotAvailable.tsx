/**
 * `NotAvailable`: the one way a surface says a feature is off, in place of a
 * "This installation does not …" sentence.
 *
 * It renders the gate shape `{available:false, reason, needs:[{what, who,
 * where}]}` (see `availability.ts`) and says three things:
 *  - **what is needed** (each need's `what`);
 *  - **who can do it** (`who`);
 *  - **where**, as a link when this viewer can act on it (`canAct`) and the
 *    need has an app path; otherwise "Ask a platform admin to set up …".
 *
 * It is unfenced, like an `EmptyState`: it sits where the content would have
 * been. Codes in `reason` ("signing_off") are never shown; `feature` gives the
 * sentence instead. When nobody in the viewer's org can act on a gate, the
 * caller hides the entry instead of rendering this.
 */
import type { ReactNode } from 'react';
import { useKit } from './KitProvider';
import type { Availability, AvailabilityNeed } from './availability';

export interface NotAvailableProps {
  /** The gate as the adapter returned it. */
  gate: Pick<Availability, 'reason' | 'needs'>;
  /** The feature, for the sentence when `reason` is missing or a code: "Health", "Artifact signing". */
  feature?: string;
  /** Whether this viewer can act on a need (their role allows the `where`). Default: no. */
  canAct?: boolean | ((need: AvailabilityNeed) => boolean);
  /** One line instead of a block (inside a table cell, a card row). */
  compact?: boolean;
  /** One more action the viewer can take here (retry, read the docs). */
  action?: ReactNode;
  className?: string;
}

/** A reason is shown only when it is a sentence, never an identifier. */
export function readableReason(reason: string | null | undefined): string | null {
  const r = (reason ?? '').trim();
  if (!r || !/\s/.test(r) || /^[a-z0-9_.:-]+$/i.test(r)) return null;
  return /[.!?]$/.test(r) ? r : `${r}.`;
}

/** "platform admin" → "a platform admin"; "a platform admin" and "Your org admin" are kept. */
export function withArticle(who: string): string {
  const w = who.trim();
  if (/^(a|an|the|your|any)\s/i.test(w)) return w.charAt(0).toLowerCase() + w.slice(1);
  return `${/^[aeiou]/i.test(w) ? 'an' : 'a'} ${w}`;
}

/** Vendor names that keep their capital mid-sentence; acronyms ("SSO", "DNS") are kept by shape. */
const PROPER = ['Iluisa', 'Vault', 'Cloudflare', 'GitHub', 'GitLab', 'Google', 'AWS', 'Azure', 'Lambda', 'Kubernetes', 'Slack', 'Stripe', 'Okta', 'Hugging Face'];

/**
 * A need's name as it reads mid-sentence: "Artifact signing" → "artifact
 * signing". Proper nouns keep their capital: the vendors above, acronyms, and
 * `properNouns` (your product's names, from `KitConfig.properNouns`), matched
 * as whole phrases: "Acme Cloud tokens" keeps "Acme Cloud".
 */
export function midSentence(what: string, properNouns: readonly string[] = []): string {
  const w = what.trim();
  const startsWith = (name: string) => !!name && w.startsWith(name) && !/[\p{L}\p{N}]/u.test(w.charAt(name.length));
  if (PROPER.some(startsWith) || properNouns.some(startsWith) || /^[A-Z0-9]{2,}/.test(w)) return w;
  return w.charAt(0).toLowerCase() + w.slice(1);
}

const isPath = (s: string | null | undefined): s is string => !!s && s.startsWith('/');

/** The app's link from `KitProvider` (typically the router's inside one, a plain link outside). */
function NeedLink({ to, children }: { to: string; children: ReactNode }) {
  const { Link } = useKit();
  const cls = 'text-accent underline-offset-2 hover:underline focus-visible:underline';
  return <Link to={to} className={cls} data-need-link>{children}</Link>;
}

function NeedLine({ need, act }: { need: AvailabilityNeed; act: boolean }) {
  const { properNouns } = useKit();
  const href = isPath(need.href) ? need.href : isPath(need.where) ? need.where : null;
  const place = need.where && !isPath(need.where) ? need.where : null;
  const what = midSentence(need.what, properNouns);
  if (act && href) {
    return (
      <>
        <NeedLink to={href}>Set up {what}</NeedLink>
        {place && <span className="text-ink-muted"> in {place}</span>}
        <span className="text-ink-muted">. You can do this as {withArticle(need.who)}.</span>
      </>
    );
  }
  if (act) {
    return <>You can set up {what}{place ? <> in {place}</> : null}.</>;
  }
  return <>Ask {withArticle(need.who)} to set up {what}{place ? <> in {place}</> : null}.</>;
}

/**
 * @deprecated Since 0.2.0: use `StateMessage kind="unconfigured" gate={…}`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function NotAvailable(props: NotAvailableProps) {
  return <GateMessage {...props} />;
}

/**
 * The gate's message: what `StateMessage kind="unconfigured"` draws for a
 * gate, and what the folded `NotAvailable` still draws. `lead` (the message's
 * `what`) replaces the head sentence, and `why` is drawn under it, before the
 * needs.
 */
export function GateMessage({ gate, feature, canAct = false, compact = false, action, className = '', lead, why }: NotAvailableProps & { lead?: ReactNode; why?: ReactNode }) {
  const needs = (gate.needs ?? []).filter((n) => n && n.what && n.who);
  const head = lead ?? readableReason(gate.reason) ?? (feature ? `${feature} is not set up yet.` : 'Not set up yet.');
  const acts = (n: AvailabilityNeed) => (typeof canAct === 'function' ? canAct(n) : canAct);
  if (compact) {
    return (
      <p data-not-available className={`text-small text-ink-muted ${className}`}>
        {head}
        {why && <> {why}</>}
        {needs.length > 0 && <> <NeedLine need={needs[0]} act={acts(needs[0])} /></>}
      </p>
    );
  }
  return (
    <div data-not-available className={`py-3 ${className}`}>
      <p className="text-sm text-ink">{head}</p>
      {why && <p className="mt-1 max-w-xl text-small text-ink-muted">{why}</p>}
      {needs.length === 1 && (
        <p className="mt-1 max-w-xl text-small text-ink-muted"><NeedLine need={needs[0]} act={acts(needs[0])} /></p>
      )}
      {needs.length > 1 && (
        <ul className="mt-1 max-w-xl list-none space-y-0.5 p-0 text-small text-ink-muted">
          {needs.map((n, i) => <li key={`${n.what}-${i}`}><NeedLine need={n} act={acts(n)} /></li>)}
        </ul>
      )}
      {action && <div className="mt-3 flex items-center gap-2">{action}</div>}
    </div>
  );
}
