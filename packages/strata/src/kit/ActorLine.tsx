/**
 * `ActorLine` and `formatActor` — who did it, in one form:
 *
 *  - a caption: "<Verb> by <agent> for <person> · <when>";
 *  - a narrow By column: "<agent> for <person>";
 *  - a person alone: "<person>";
 *  - CI is an agent with its workflow: "Build CI (evals.yml) for Lee Wong";
 *  - a schedule: "Schedule (<name>)".
 *
 * Names are display names the caller has looked up; ids are stored,
 * names are labels. A slug is never shown. A known actor with no display name
 * (`personId` / `agentId` given, no name) reads "Unnamed account"; only with
 * nobody at all does `formatActor` return '' and `ActorLine` draw nothing.
 */
import type { ReactNode } from 'react';
import { formatAgo, formatDateTime, toDate, type DateInput } from './dates';

export interface Actor {
  /** The agent's display name: "Release agent", "Build CI". Never a slug. */
  agent?: string;
  /** What the agent ran, in brackets after it: a workflow file ("evals.yml"). */
  agentDetail?: string;
  /** The person's display name, the agent acted for them. */
  person?: string;
  /**
   * The person's stored id. A known person with no display name reads
   * "Unnamed account" — the line is never dropped, and the id is never shown.
   */
  personId?: string;
  /** Likewise for an agent: a known agent with no display name. */
  agentId?: string;
  /** A schedule's name; it stands in for the agent: "Schedule (nightly)". */
  schedule?: string;
}

/** The actor in words: "Release agent for Dana Kim", "Build CI (evals.yml) for Lee Wong", "Dana Kim". */
export const UNNAMED_ACCOUNT = 'Unnamed account';

export function formatActor(a: Actor | null | undefined): string {
  if (!a) return '';
  const agentName = a.agent?.trim() || (a.agentId?.trim() ? UNNAMED_ACCOUNT : '');
  const agent = a.schedule?.trim()
    ? `Schedule (${a.schedule.trim()})`
    : agentName
      ? `${agentName}${a.agentDetail?.trim() ? ` (${a.agentDetail.trim()})` : ''}`
      : '';
  const person = a.person?.trim() || (a.personId?.trim() ? UNNAMED_ACCOUNT : '');
  if (agent && person) return `${agent} for ${person}`;
  return agent || person;
}

/** A caption: "Launched by Capacity agent for Mara Okafor · 3 hours ago". */
export function formatActorCaption(a: Actor | null | undefined, verb?: string, when?: DateInput, now?: number): string {
  const who = formatActor(a);
  if (!who) return '';
  const head = verb ? `${verb} by ${who}` : who;
  const at = when != null && toDate(when) ? formatAgo(when, now) : '';
  return at ? `${head} · ${at}` : head;
}

/**
 * The actor as a caption under a title or in a card, or as a narrow By cell
 * (`variant="by"`, no verb and no time). The names are ink; the rest is muted.
 */
export function ActorLine({
  actor, verb, when, variant = 'caption', className = '',
}: {
  /** Who did it: the agent and the person it acted for. Nothing renders when it is empty. */
  actor: Actor | null | undefined;
  /** "Launched", "Deployed", "Isolated". Captions only. */
  verb?: string;
  /** When it happened; shown as "3 hours ago" with the full time on hover. Captions only. */
  when?: DateInput;
  /** `caption` is a line of meta; `by` is the agent and person only, for a table column. */
  variant?: 'caption' | 'by';
  className?: string;
}) {
  const who = formatActor(actor);
  if (!who) return null;
  const at = variant === 'caption' && when != null ? toDate(when) : null;
  const names: ReactNode = <span className="text-ink">{who}</span>;
  return (
    <span data-actor className={`text-xs text-ink-muted ${className}`}>
      {variant === 'caption' && verb ? <>{verb} by {names}</> : names}
      {at && (
        <>
          {' · '}
          <time dateTime={at.toISOString()} title={formatDateTime(at)} className="tabular-nums">{formatAgo(at)}</time>
        </>
      )}
    </span>
  );
}
