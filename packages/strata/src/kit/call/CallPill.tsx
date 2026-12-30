/**
 * `CallPill`: the call control in a channel's or a meeting's header.
 *
 *  - `idle`: a headphones glyph, "Start huddle".
 *  - `live`: a pill, `● Huddle (A)(B)(C) Join`. Pointing at it says who is in
 *    it and for how long; a press joins (never a stray click anywhere else).
 *  - `joined`: the same pill, pressed, "In huddle": you are in this call;
 *    a press opens it.
 *  - `unavailable`: the glyph, disabled, with the reason.
 */
import { Headphones } from 'lucide-react';
import { Avatar, AvatarGroup } from '../Avatar';
import { Button } from '../Button';
import { StatusDot } from '../StatusTag';
import { Tooltip } from '../Tooltip';
import { useCallClock } from './parts';
import { callWord, namesText, type CallKind, type CallParticipant } from './model';

export interface CallPillProps {
  /** `idle` (nobody in a call here), `live` (a call you are not in), `joined` (you are in it) or `unavailable`. */
  state: 'idle' | 'live' | 'joined' | 'unavailable';
  /** `huddle` (default) or `meeting`. */
  kind?: CallKind;
  /** Who is in the call, for the faces and the names. */
  participants?: CallParticipant[];
  /** When it started, for "12 min" in the tip. */
  startedAt?: number | string | Date;
  /** Holds the clock at this time (ms) instead of ticking. */
  now?: number;
  /** `idle`: starts a call here. */
  onStart?: () => void;
  /** `live`: joins it. */
  onJoin?: () => void;
  /** `joined`: opens the call page. */
  onOpen?: () => void;
  /** `unavailable`: why. Default "Calls are unavailable right now". */
  reason?: string;
  className?: string;
}

/** The header's call control. See the module comment. */
export function CallPill({
  state, kind = 'huddle', participants = [], startedAt, now, onStart, onJoin, onOpen, reason = 'Calls are unavailable right now', className = '',
}: CallPillProps) {
  const word = callWord(kind);
  const clock = useCallClock(state === 'live' || state === 'joined' ? startedAt : undefined, now);
  const start = `Start ${word.toLowerCase()}`;
  if (state === 'idle' || state === 'unavailable') {
    const icon = <Headphones aria-hidden className="h-4 w-4" />;
    if (state === 'unavailable') {
      return <Button variant="ghost" size="icon" aria-label={start} disabled disabledReason={reason} reasonShown tipSide="bottom" icon={icon} className={className} />;
    }
    return (
      <Tooltip content={start} describe={false}>
        <Button variant="ghost" size="icon" aria-label={start} onClick={onStart} icon={icon} className={className} />
      </Tooltip>
    );
  }
  const people = participants.filter((p) => !p.isScreen);
  const names = namesText(people.map((p) => p.name), 3);
  const joined = state === 'joined';
  const verb = joined ? 'Open' : 'Join';
  const tip = [names, clock && `${clock} so far`].filter(Boolean).join(' · ');
  const name = joined ? `In ${word.toLowerCase()}${names ? ` with ${names}` : ''}. Open it` : `${verb} ${word.toLowerCase()}${names ? ` with ${names}` : ''}`;
  return (
    <Tooltip content={tip || word} describe>
      <Button
        variant="secondary" size="sm" pressed={joined} onClick={joined ? onOpen : onJoin} className={className}
        aria-label={name}
      >
        <span className="strata-call-pill">
          <StatusDot state="active" />
          <span>{joined ? `In ${word.toLowerCase()}` : word}</span>
          {people.length > 0 && (
            <AvatarGroup size="xs" max={3}>
              {people.map((p) => <Avatar key={p.id} person={{ id: p.id, name: p.name, image: p.image }} />)}
            </AvatarGroup>
          )}
          {!joined && <span className="strata-call-pill__verb">{verb}</span>}
        </span>
      </Button>
    </Tooltip>
  );
}
