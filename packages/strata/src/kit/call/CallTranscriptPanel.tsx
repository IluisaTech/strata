/**
 * `CallTranscriptPanel`: the call's live transcript as a side panel. Each
 * speaker's run of lines sits under their name and the time; a line still
 * being heard is drawn lighter until it settles. The list follows new lines
 * while you are at the end; scrolled up, it stays put and offers Jump to latest.
 *
 *  - `on`: the lines ("Nobody has spoken yet" before the first).
 *  - `starting`: "Starting transcription…".
 *  - `paused`: the lines so far, and "Paused" at the end.
 *  - `off`: transcription is not on; `reason` says why, `action` may start it.
 *  - `unavailable`: it can't run in this call; `reason` says why.
 *
 * It transcribes nothing: the app feeds `lines` from its speech service.
 * `note` sits at the foot (what the live lines leave out).
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowDown } from 'lucide-react';
import { Button } from '../Button';
import { CallSideShell } from './parts';

export type TranscriptPanelState = 'on' | 'starting' | 'paused' | 'off' | 'unavailable';

/** One transcript line. `final` once the speech service has settled it. */
export interface TranscriptLine {
  id: string;
  /** Who spoke (their display name). */
  speaker: string;
  /** Groups runs of lines: the speaker's stable id. Default `speaker`. */
  speakerId?: string;
  text: string;
  /** When it was said, already formatted ("10:04"). */
  at?: string;
  final?: boolean;
}

export interface CallTranscriptPanelProps {
  lines?: TranscriptLine[];
  /** Default `on`. */
  state?: TranscriptPanelState;
  /** `off` or `unavailable`: why. */
  reason?: string;
  /** `off`: a button that starts transcription, when you may. */
  action?: ReactNode;
  /** A line at the foot. */
  note?: ReactNode;
  /** Header actions (a download, a menu). */
  actions?: ReactNode;
  onClose?: () => void;
  /** Default "Transcript". */
  title?: string;
  className?: string;
}

interface Run { key: string; speaker: string; at?: string; lines: TranscriptLine[] }

/** Consecutive lines by one speaker as one run. */
export function transcriptRuns(lines: TranscriptLine[]): Run[] {
  const runs: Run[] = [];
  for (const l of lines) {
    const who = l.speakerId ?? l.speaker;
    const last = runs[runs.length - 1];
    if (last && (last.lines[0].speakerId ?? last.lines[0].speaker) === who) last.lines.push(l);
    else runs.push({ key: l.id, speaker: l.speaker, at: l.at, lines: [l] });
  }
  return runs;
}

const NEAR_END_PX = 48;

/** The call's live transcript panel. See the module comment. */
export function CallTranscriptPanel({
  lines = [], state = 'on', reason, action, note, actions, onClose, title = 'Transcript', className = '',
}: CallTranscriptPanelProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const [atEnd, setAtEnd] = useState(true);
  const runs = useMemo(() => transcriptRuns(lines), [lines]);
  const showLines = state === 'on' || state === 'paused';
  const last = lines[lines.length - 1];
  const tail = last ? `${last.id}:${last.text.length}` : '';

  // Follow the end while the reader is there; never pull them back down.
  useLayoutEffect(() => {
    const el = listRef.current?.closest('.strata-call-side__body') as HTMLElement | null;
    if (el && atEnd) el.scrollTop = el.scrollHeight;
  }, [tail, atEnd, showLines]);
  useEffect(() => {
    const el = listRef.current?.closest('.strata-call-side__body') as HTMLElement | null;
    if (!el) return undefined;
    const on = () => setAtEnd(el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_END_PX);
    el.addEventListener('scroll', on, { passive: true });
    return () => el.removeEventListener('scroll', on);
  }, []);
  const jump = () => {
    const el = listRef.current?.closest('.strata-call-side__body') as HTMLElement | null;
    if (el) el.scrollTop = el.scrollHeight;
    setAtEnd(true);
  };

  const foot = note || (!atEnd && showLines) ? (
    <div className="strata-call-transcript__foot">
      {!atEnd && showLines && (
        <Button size="sm" variant="secondary" icon={<ArrowDown aria-hidden className="h-4 w-4" />} onClick={jump}>Jump to latest</Button>
      )}
      {note && <p className="strata-call-transcript__note">{note}</p>}
    </div>
  ) : undefined;

  return (
    <CallSideShell title={title} onClose={onClose} actions={actions} className={`strata-call-transcript ${className}`.trim()} foot={foot}>
      <div ref={listRef} className="strata-call-transcript__list" data-state={state}>
        {state === 'starting' && <p className="strata-call-transcript__empty" role="status">Starting transcription…</p>}
        {(state === 'off' || state === 'unavailable') && (
          <div className="strata-call-transcript__empty" role="status">
            <p>{reason ?? (state === 'off' ? 'Transcription is off.' : "Transcription isn't available in this call.")}</p>
            {state === 'off' && action}
          </div>
        )}
        {showLines && runs.length === 0 && state === 'on' && <p className="strata-call-transcript__empty">Nobody has spoken yet</p>}
        {showLines && runs.length > 0 && (
          <ol className="strata-call-transcript__runs" aria-label="Transcript lines">
            {runs.map((r) => (
              <li key={r.key} className="strata-call-transcript__run">
                <p className="strata-call-transcript__who">
                  <span className="strata-call-transcript__speaker">{r.speaker}</span>
                  {r.at && <span className="strata-call-transcript__at">{r.at}</span>}
                </p>
                {r.lines.map((l) => (
                  <p key={l.id} className="strata-call-transcript__text" data-partial={!l.final || undefined}>{l.text}</p>
                ))}
              </li>
            ))}
          </ol>
        )}
        {state === 'paused' && <p className="strata-call-transcript__paused" role="status">Paused</p>}
      </div>
    </CallSideShell>
  );
}
