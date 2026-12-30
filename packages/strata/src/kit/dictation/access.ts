/**
 * A refused microphone, as the kit says it. `accessFromError` reads a refused
 * `getUserMedia` (or a media library's wrap of one); calls and dictation share
 * it, so the same browser error is the same state everywhere.
 */

/** Why the microphone (or camera) did not start: blocked, absent, or held by another app. */
export type MicProblem = 'denied' | 'missing' | 'in_use';

/** A refused `getUserMedia` as the reason. Unknown errors read as blocked: the one a person can act on. */
export function accessFromError(err: unknown): MicProblem {
  const name = (err as { name?: string } | null)?.name || '';
  const msg = String((err as { message?: string } | null)?.message || '');
  if (name === 'NotAllowedError' || name === 'SecurityError' || /permission denied/i.test(msg)) return 'denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError' || /requested device not found/i.test(msg)) return 'missing';
  if (name === 'NotReadableError' || name === 'AbortError' || name === 'TrackStartError') return 'in_use';
  return 'denied';
}

/** The sentence for a microphone that would not start, with what to do where there is something. */
export function micProblemText(p: MicProblem): string {
  if (p === 'missing') return 'No microphone found.';
  if (p === 'in_use') return 'Your microphone is in use by another app.';
  return "Microphone blocked. Allow it in your browser's site settings.";
}
