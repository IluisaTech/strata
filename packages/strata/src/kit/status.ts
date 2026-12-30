/**
 * Status words and their tones, from one map.
 *
 * `StatusTag` takes a **state** from this union, never a tone, and the label
 * and the tone come from here:
 *
 *  - the label is sentence case, always;
 *  - the tone is **what the reader should do**, not what the word sounds like:
 *    disabled, archived, cancelled and off are states, not failures, so they
 *    are neutral; a thing that needs a person is warning; a thing that broke
 *    is danger; a thing that is fine is success; a thing in motion is info;
 *    a thing in transition (deploying, starting, joining) is violet.
 *
 * A caller that knows better words than the map passes `label`, and keeps the
 * tone of the state it chose. A server string goes through `statusOf()` first,
 * which normalises the spellings services use and answers `unknown` for
 * anything it has not seen — never a guess.
 */
import type { Tone } from './Surfaces';

export const STATUS = {
  // Fine.
  active: { label: 'Active', tone: 'success' },
  enabled: { label: 'Enabled', tone: 'success' },
  on: { label: 'On', tone: 'success' },
  ok: { label: 'OK', tone: 'success' },
  ready: { label: 'Ready', tone: 'success' },
  healthy: { label: 'Healthy', tone: 'success' },
  succeeded: { label: 'Succeeded', tone: 'success' },
  complete: { label: 'Complete', tone: 'success' },
  connected: { label: 'Connected', tone: 'success' },
  installed: { label: 'Installed', tone: 'success' },
  verified: { label: 'Verified', tone: 'success' },
  published: { label: 'Published', tone: 'success' },
  accepted: { label: 'Accepted', tone: 'success' },
  paid: { label: 'Paid', tone: 'success' },
  required: { label: 'Required', tone: 'success' },
  enforced: { label: 'Enforced', tone: 'success' },
  clean: { label: 'Clean', tone: 'success' },
  // In motion.
  running: { label: 'Running', tone: 'info' },
  syncing: { label: 'Syncing', tone: 'info' },
  'in-progress': { label: 'In progress', tone: 'info' },
  scheduled: { label: 'Scheduled', tone: 'info' },
  info: { label: 'Note', tone: 'info' },
  // Running is info blue everywhere: a check that is running is running, so
  // "Checking" (a CI run in progress) and a count of running things agree.
  checking: { label: 'Checking', tone: 'info' },
  // On its way: a node joining, a cluster provisioning.
  joining: { label: 'Joining', tone: 'violet' },
  provisioning: { label: 'Provisioning', tone: 'violet' },
  // Every word for a thing in transition is violet, and violet is only for
  // these (`deploying` included).
  deploying: { label: 'Deploying', tone: 'violet' },
  launching: { label: 'Launching', tone: 'violet' },
  starting: { label: 'Starting', tone: 'violet' },
  moving: { label: 'Moving', tone: 'violet' },
  promoting: { label: 'Promoting', tone: 'violet' },
  waking: { label: 'Waking', tone: 'violet' },
  pausing: { label: 'Pausing', tone: 'violet' },
  enrolling: { label: 'Enrolling', tone: 'violet' },
  'waiting-for-dns': { label: 'Waiting for DNS', tone: 'violet' },
  'issuing-certificate': { label: 'Issuing certificate', tone: 'violet' },
  // Queued is on its way (waiting for capacity), not waiting for a person:
  // violet in a row and in any "Starting or waiting" count, one word, one colour.
  queued: { label: 'Queued', tone: 'violet' },
  // Needs a person.
  pending: { label: 'Pending', tone: 'warning' },
  attention: { label: 'Needs attention', tone: 'warning' },
  'action-required': { label: 'Action required', tone: 'warning' },
  degraded: { label: 'Degraded', tone: 'warning' },
  expiring: { label: 'Expiring', tone: 'warning' },
  optional: { label: 'Optional', tone: 'warning' },
  unverified: { label: 'Unverified', tone: 'warning' },
  disconnected: { label: 'Disconnected', tone: 'warning' },
  overdue: { label: 'Overdue', tone: 'warning' },
  'not-configured': { label: 'Not set up', tone: 'warning' },
  // An agent that stopped reporting (caption adds "· <age>"), and
  // a thing waiting for a person (sentences may say who).
  'not-reporting': { label: 'Not reporting', tone: 'warning' },
  'waiting-for-approval': { label: 'Waiting for approval', tone: 'warning' },
  // An upgrade held back by a maintenance window, a version policy, an
  // approval or a dependency. Waiting on a rule, not broken: warning, never danger.
  'on-hold': { label: 'On hold', tone: 'warning' },
  // Suspended can be resumed, so it is in the On hold family (amber)
  // everywhere.
  suspended: { label: 'Suspended', tone: 'warning' },
  // Broke.
  failed: { label: 'Failed', tone: 'danger' },
  error: { label: 'Error', tone: 'danger' },
  unhealthy: { label: 'Unhealthy', tone: 'danger' },
  blocked: { label: 'Blocked', tone: 'danger' },
  rejected: { label: 'Rejected', tone: 'danger' },
  unpaid: { label: 'Unpaid', tone: 'danger' },
  // The health roll-up's failing word (Argo CD), and an address
  // that fails (the server's sentence is the why).
  unavailable: { label: 'Unavailable', tone: 'danger' },
  'not-working': { label: 'Not working', tone: 'danger' },
  // States, not failures.
  disabled: { label: 'Disabled', tone: 'neutral' },
  deactivated: { label: 'Deactivated', tone: 'neutral' },
  inactive: { label: 'Inactive', tone: 'neutral' },
  off: { label: 'Off', tone: 'neutral' },
  paused: { label: 'Paused', tone: 'neutral' },
  // Stop ends a run and keeps its history; Asleep is scaled to zero.
  stopped: { label: 'Stopped', tone: 'neutral' },
  asleep: { label: 'Asleep', tone: 'neutral' },
  archived: { label: 'Archived', tone: 'neutral' },
  draft: { label: 'Draft', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  revoked: { label: 'Revoked', tone: 'neutral' },
  // Revoked and Deleted are ends, not failures: neutral.
  deleted: { label: 'Deleted', tone: 'neutral' },
  expired: { label: 'Expired', tone: 'neutral' },
  uninstalled: { label: 'Uninstalled', tone: 'neutral' },
  deprecated: { label: 'Deprecated', tone: 'neutral' },
  default: { label: 'Default', tone: 'neutral' },
  none: { label: 'None', tone: 'neutral' },
  unknown: { label: 'Unknown', tone: 'neutral' },
} as const satisfies Record<string, { label: string; tone: Tone }>;

export type StatusState = keyof typeof STATUS;

/** The tone of a state. For a dot or a line drawn beside something else. */
export function statusTone(state: StatusState): Tone {
  return STATUS[state].tone;
}

/** The sentence-case word for a state. */
export function statusLabel(state: StatusState): string {
  return STATUS[state].label;
}
