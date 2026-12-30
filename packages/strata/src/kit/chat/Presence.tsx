/**
 * Whether a person is here: a dot that is filled for active, hollow for away,
 * and absent for offline or unknown (Slack, Teams). `PresenceDot` sits in a
 * line beside a name; `PresenceBadge` pins the same dot to an avatar's
 * corner. Green is the one colour, and only for active: it is a status.
 */
import type { ReactNode } from 'react';

export type PresenceState = 'active' | 'away' | 'offline' | 'unknown';

const WORDS: Record<PresenceState, string> = { active: 'Active', away: 'Away', offline: 'Offline', unknown: '' };

/** The word for a presence state ("Active", "Away", "Offline"; empty for unknown). */
export function presenceText(state: PresenceState): string {
  return WORDS[state] ?? '';
}

/**
 * A server's presence word, normalised: `active`/`online` → active,
 * `away`/`idle` → away, `offline` → offline, anything else unknown (never a guess).
 */
export function presenceOf(value: string | undefined | null): PresenceState {
  switch ((value || '').toLowerCase()) {
    case 'active': case 'online': case 'here': return 'active';
    case 'away': case 'idle': return 'away';
    case 'offline': return 'offline';
    default: return 'unknown';
  }
}

export interface PresenceDotProps {
  state: PresenceState;
  /** Names the dot (`role="img"`, "Active") when no word beside it says it. Off, it is decorative. */
  labelled?: boolean;
  className?: string;
}

/** The presence dot, inline. Draws nothing for offline and unknown. */
export function PresenceDot({ state, labelled = false, className = '' }: PresenceDotProps) {
  if (state !== 'active' && state !== 'away') return null;
  return (
    <span
      className={`strata-presence ${className}`}
      data-presence={state}
      role={labelled ? 'img' : undefined}
      aria-label={labelled ? presenceText(state) : undefined}
      aria-hidden={labelled ? undefined : true}
    />
  );
}

export interface PresenceBadgeProps {
  state: PresenceState;
  /** The avatar the dot is pinned to. */
  children: ReactNode;
  /** Adds the state to the accessible text ("Active") for a screen reader, beside the avatar. */
  labelled?: boolean;
  className?: string;
}

/** The presence dot on an avatar's corner. */
export function PresenceBadge({ state, children, labelled = false, className = '' }: PresenceBadgeProps) {
  const word = presenceText(state);
  return (
    <span className={`strata-presence-badge ${className}`}>
      {children}
      <PresenceDot state={state} className="strata-presence-badge__dot" />
      {labelled && word && (state === 'active' || state === 'away') && <span className="sr-only">{word}</span>}
    </span>
  );
}
