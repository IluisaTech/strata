/**
 * A server's status word, as a state. Split from `status.ts`
 * so the synonym table ships with the screens that read server statuses, not
 * with the first paint (`package.json` marks this file free of side effects).
 */
import { STATUS, type StatusState } from './status';

/** Every spelling a service uses for a state, folded onto the union. */
const SYNONYMS: Record<string, StatusState> = {
  success: 'succeeded', successful: 'succeeded', succeeded: 'succeeded', passed: 'succeeded', pass: 'succeeded',
  completed: 'complete', done: 'complete', finished: 'complete',
  failure: 'failed', fail: 'failed', errored: 'error', crashed: 'failed', crashloopbackoff: 'failed', timeout: 'failed', timedout: 'failed',
  canceled: 'cancelled', aborted: 'cancelled', terminated: 'cancelled',
  waiting: 'pending', submitted: 'pending', created: 'pending', new: 'pending', open: 'pending', invited: 'pending',
  started: 'running', processing: 'running', inprogress: 'in-progress', in_progress: 'in-progress', progressing: 'running', building: 'running', importing: 'running', indexing: 'running',
  up: 'healthy', live: 'ready', available: 'ready', deployed: 'ready', online: 'ready', serving: 'ready',
  // A health word and an install refusal.
  failing: 'unhealthy', refused: 'blocked',
  // Promotion and rollout states, so a live promotion never shows "Unknown".
  // `waiting`, `blocked` and `failed` already fold.
  up_to_date: 'ready', upgrading: 'deploying', pinned: 'paused',
  awaiting_approval: 'action-required', pending_rules: 'in-progress', promoted: 'complete',
  down: 'unhealthy', offline: 'disconnected', unreachable: 'disconnected', lost: 'disconnected',
  warn: 'attention', warning: 'attention', needs_attention: 'attention', action_required: 'action-required',
  decommissioned: 'archived', retired: 'archived', trashed: 'archived',
  hold: 'paused', held: 'paused', suspending: 'suspended',
  // One word per cause.
  stale: 'not-reporting', not_reporting: 'not-reporting', waiting_for_approval: 'waiting-for-approval',
  sleeping: 'asleep', scaled_to_zero: 'asleep', provisioned: 'ready',
  void: 'cancelled', uncollectible: 'unpaid', past_due: 'overdue', not_configured: 'not-configured', unconfigured: 'not-configured',
};

/**
 * A server's status string, as a state. Case, spaces, hyphens and underscores
 * are folded; anything unseen is `unknown` rather than a guess.
 */
export function statusOf(raw: string | null | undefined): StatusState {
  if (!raw) return 'unknown';
  const k = raw.trim().toLowerCase();
  if (k in STATUS) return k as StatusState;
  const folded = k.replace(/[\s-]+/g, '_');
  if (folded in SYNONYMS) return SYNONYMS[folded];
  const flat = folded.replace(/_/g, '');
  if (flat in SYNONYMS) return SYNONYMS[flat];
  const dashed = folded.replace(/_/g, '-');
  if (dashed in STATUS) return dashed as StatusState;
  return 'unknown';
}


/** The health roll-up's four words (as Argo CD names them). */
export type Health = 'healthy' | 'degraded' | 'unavailable' | 'unknown';

const HEALTH_RANK: Record<Health, number> = { unavailable: 0, degraded: 1, unknown: 2, healthy: 3 };

/**
 * A server's health word as one of Healthy · Degraded · Unavailable · Unknown.
 * `unhealthy`, `failing`, `down` and a failed state are Unavailable here;
 * anything needing a person is Degraded; anything unseen is Unknown.
 */
export function healthOf(raw: string | null | undefined): Health {
  const s = statusOf(raw);
  if (s === 'unknown') return 'unknown';
  if (s === 'healthy' || s === 'ready' || s === 'ok' || s === 'active' || s === 'running') return 'healthy';
  const tone = STATUS[s].tone;
  if (tone === 'danger' || s === 'disconnected') return 'unavailable';
  if (tone === 'warning') return 'degraded';
  if (tone === 'success') return 'healthy';
  return 'unknown';
}

/** The worst of several health words: one unavailable part makes the whole unavailable. */
export function worstHealth(parts: Array<string | null | undefined>): Health {
  if (parts.length === 0) return 'unknown';
  return parts.map(healthOf).reduce((a, b) => (HEALTH_RANK[b] < HEALTH_RANK[a] ? b : a), 'healthy' as Health);
}
