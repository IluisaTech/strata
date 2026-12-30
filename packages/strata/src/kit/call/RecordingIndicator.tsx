/**
 * `RecordingIndicator`: the meeting is being recorded, said where everyone
 * sees it. A red dot (red is the recording colour, never green), the state
 * in words, and how long it has run.
 *
 *  - `starting`: "Starting recording…".
 *  - `recording`: "Recording" and its clock (12:04), with Stop for whoever
 *    may stop it. The clock is a timer apart from the status line, so it is
 *    not said again every second.
 *  - `paused`: "Recording paused", the dot hollow.
 *  - `stopping`: "Saving recording…".
 *  - `failed`: the recording stopped by itself, with the reason.
 *
 * Telling people as it starts is `ConsentNotice`'s job; this is what stays.
 */
import { Square } from 'lucide-react';
import { Button } from '../Button';
import { useCallClock } from './parts';

export type RecordingState = 'starting' | 'recording' | 'paused' | 'stopping' | 'failed';

export interface RecordingIndicatorProps {
  state: RecordingState;
  /** When the recording started, for the clock. */
  startedAt?: number | string | Date;
  /** Holds the clock at this time (ms) instead of ticking. */
  now?: number;
  /** Stops the recording. Without it there is no Stop. */
  onStop?: () => void;
  /** `failed`: why. */
  reason?: string;
  className?: string;
}

/** The recording state. See the module comment. */
export function RecordingIndicator({ state, startedAt, now, onStop, reason, className = '' }: RecordingIndicatorProps) {
  const clock = useCallClock(state === 'recording' ? startedAt : undefined, now);
  const text = state === 'starting' ? 'Starting recording…'
    : state === 'recording' ? 'Recording'
    : state === 'paused' ? 'Recording paused'
    : state === 'stopping' ? 'Saving recording…'
    : `Recording stopped${reason ? `: ${reason}` : ''}`;
  return (
    <span className={`strata-call-rec ${className}`.trim()} data-state={state}>
      <span className="strata-call-rec__line" role={state === 'failed' ? 'alert' : 'status'}>
        <span className="strata-call-rec__dot" aria-hidden />
        <span className="strata-call-rec__text">{text}</span>
      </span>
      {/* A timer, not part of the status: a status would be said again every second. */}
      {state === 'recording' && clock && <span className="strata-call-rec__clock" role="timer" aria-label={`Recording for ${clock}`}>{clock}</span>}
      {onStop && (state === 'recording' || state === 'paused') && (
        <Button variant="ghost" size="sm" onClick={onStop} icon={<Square aria-hidden className="h-3.5 w-3.5" />}>Stop recording</Button>
      )}
    </span>
  );
}
