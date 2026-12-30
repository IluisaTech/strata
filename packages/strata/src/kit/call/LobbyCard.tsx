/**
 * `LobbyCard`: a guest's waiting room. The meeting's name, your preview (the
 * caller's `VideoTile` or nothing), and one of:
 *
 *  - `name`: a signed-out guest gives their name, then Ask to join.
 *  - `waiting`: "Waiting for the host to let you in", with Cancel. The line
 *    is a polite status, so the wait is said once, not on every second.
 *  - `denied`: someone in the meeting declined; you can ask again.
 *  - `locked`: the host locked the meeting, so nobody new can join.
 *  - `timeout`: nobody answered in time; you can ask again.
 */
import type { ReactNode } from 'react';
import { Button } from '../Button';
import { Field, Input } from '../Field';

export type LobbyState = 'name' | 'waiting' | 'denied' | 'locked' | 'timeout';

export interface LobbyCardProps {
  /** The meeting's name. */
  title: string;
  /** Where you are in the wait. */
  state: LobbyState;
  /** Your camera preview (a `VideoTile`). */
  preview?: ReactNode;
  /** `name`: the guest's name. */
  name?: string;
  onNameChange?: (name: string) => void;
  /** Asks to join (`name`), or asks again (`denied`, `timeout`). */
  onAsk?: () => void;
  /** Asking now: Ask to join is busy. */
  asking?: boolean;
  /** Leaves the lobby. */
  onCancel?: () => void;
  className?: string;
}

const LINE: Record<Exclude<LobbyState, 'name'>, { text: string; detail?: string }> = {
  waiting: { text: 'Waiting for the host to let you in', detail: "We'll let them know you're here." },
  denied: { text: 'Someone in the meeting declined your request' },
  locked: { text: 'This meeting is locked', detail: 'The host locked it, so nobody new can join. Ask the organizer to unlock it.' },
  timeout: { text: 'Nobody let you in', detail: 'Nobody answered your request in time.' },
};

/** The guest waiting room. See the module comment. */
export function LobbyCard({ title, state, preview, name = '', onNameChange, onAsk, asking = false, onCancel, className = '' }: LobbyCardProps) {
  const needName = !name.trim();
  const line = state === 'name' ? null : LINE[state];
  return (
    <div className={`strata-call-lobby ${className}`.trim()} data-state={state}>
      {preview && <div className="strata-call-lobby__preview">{preview}</div>}
      <div className="strata-call-lobby__side">
        <h2 className="strata-call-lobby__title">{title}</h2>
        {state === 'name' ? (
          <>
            <Field label="Your name">
              <Input value={name} onChange={(e) => onNameChange?.(e.target.value)} autoComplete="name" />
            </Field>
            <div className="strata-call-lobby__actions">
              <Button variant="primary" onClick={onAsk} busy={asking} disabled={needName} disabledReason={needName ? 'Enter your name first' : undefined}>Ask to join</Button>
            </div>
          </>
        ) : (
          <>
            <div className="strata-call-lobby__line" role="status">
              <p className="strata-call-lobby__text">{line!.text}</p>
              {line!.detail && <p className="strata-call-lobby__detail">{line!.detail}</p>}
            </div>
            <div className="strata-call-lobby__actions">
              {(state === 'denied' || state === 'timeout') && onAsk && <Button variant="primary" onClick={onAsk} busy={asking}>Ask again</Button>}
              {onCancel && <Button variant="secondary" onClick={onCancel}>{state === 'waiting' ? 'Cancel' : 'Close'}</Button>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
