/**
 * `CaptionsOverlay`: live captions over the stage. The last few lines, each
 * with the speaker's name; a line still being heard is drawn lighter until
 * it settles. Screen readers hear each settled line once (a polite log), not
 * every partial word.
 *
 *  - `on`: the lines (nothing drawn while nobody has spoken).
 *  - `starting`: "Starting captions…".
 *  - `unavailable`: captions are not available in this meeting.
 *  - `error`: captions stopped, with Try again.
 *
 * It transcribes nothing: the app feeds `lines` from its speech service.
 */
import { Button } from '../Button';

export type CaptionsState = 'on' | 'starting' | 'unavailable' | 'error';

/** One caption line. `final` once the speech service has settled it. */
export interface CaptionLine {
  id: string;
  speaker: string;
  text: string;
  final?: boolean;
}

export interface CaptionsOverlayProps {
  /** Default `on`. */
  state?: CaptionsState;
  /** The lines, oldest first. Only the last `max` show. */
  lines?: CaptionLine[];
  /** How many lines show. Default 3. */
  max?: number;
  /** `unavailable` or `error`: why. */
  reason?: string;
  /** `error`: starts captions again. */
  onRetry?: () => void;
  className?: string;
}

/** Live captions over the stage. See the module comment. */
export function CaptionsOverlay({ state = 'on', lines = [], max = 3, reason, onRetry, className = '' }: CaptionsOverlayProps) {
  const shown = lines.slice(-Math.max(1, max));
  const settled = lines.filter((l) => l.final);
  return (
    <div className={`strata-call-captions ${className}`.trim()} data-state={state}>
      {state === 'on' && (
        <>
          <ol className="strata-call-captions__lines" aria-hidden>
            {shown.map((l) => (
              <li key={l.id} className="strata-call-captions__line" data-partial={!l.final || undefined}>
                <span className="strata-call-captions__speaker">{l.speaker}</span>
                <span className="strata-call-captions__text">{l.text}</span>
              </li>
            ))}
          </ol>
          <div className="sr-only" role="log" aria-live="polite" aria-label="Captions">
            {settled.slice(-1).map((l) => <p key={l.id}>{`${l.speaker}: ${l.text}`}</p>)}
          </div>
        </>
      )}
      {state !== 'on' && (
        <p className="strata-call-captions__note" role={state === 'error' ? 'alert' : 'status'}>
          {state === 'starting' ? 'Starting captions…' : state === 'unavailable' ? (reason ?? "Captions aren't available in this meeting.") : (reason ?? 'Captions stopped.')}
          {state === 'error' && onRetry && <Button variant="overlay" size="sm" onClick={onRetry}>Try again</Button>}
        </p>
      )}
    </div>
  );
}
