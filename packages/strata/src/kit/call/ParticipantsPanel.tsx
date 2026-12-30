/**
 * `ParticipantsPanel`: the call's People panel. A search, the invite link,
 * then sections, each with its count and only when it has someone:
 *
 *  - **In the lobby**: who waits to be let in, each with Admit and Deny, and
 *    Admit all (the host, or anyone the meeting lets admit).
 *  - **Raised hands**: in the order they went up.
 *  - **Presenters** (the host and presenters), **Attendees**, **Guests**.
 *    Without roles everyone is under **In the call**.
 *
 * A row is the person's avatar, name, tags (Host, Guest), their raised hand
 * and microphone. For the host, every row but their own has a menu: mute,
 * ask to unmute (once they are muted by the host), make presenter or
 * attendee, pin or spotlight for everyone, and remove from the meeting.
 */
import { useId, useState, type ReactNode } from 'react';
import { MoreHorizontal, Search, UserPlus } from 'lucide-react';
import { Avatar } from '../Avatar';
import { Button } from '../Button';
import { CopyButton } from '../CopyButton';
import { Input } from '../Field';
import { Menu, type MenuEntry } from '../Menu';
import { CallSideShell, HandBadge, LevelMeter, MutedGlyph } from './parts';
import { displayName, isSpeaking, raisedHands, type CallParticipant } from './model';

/** What the host can do to someone from their row. */
export type ParticipantAction = 'mute' | 'ask-unmute' | 'make-presenter' | 'make-attendee' | 'spotlight' | 'stop-spotlight' | 'remove';

export interface ParticipantsPanelProps {
  /** Everyone in the call, you included. Their `role`, `hand`, `muted` and `hostMuted` place and mark them. */
  participants: CallParticipant[];
  /** Who waits in the lobby. */
  lobby?: CallParticipant[];
  /** You run the meeting: the row menus, and the lobby's actions. */
  isHost?: boolean;
  /** Lets someone in. */
  onAdmit?: (id: string) => void;
  /** Turns someone away. */
  onDeny?: (id: string) => void;
  /** Lets everyone in the lobby in. */
  onAdmitAll?: () => void;
  /** A host action on someone. Without it there are no row menus. */
  onAction?: (action: ParticipantAction, id: string) => void;
  /** Spotlighted for everyone: their menu offers Stop spotlight. */
  spotlightIds?: string[];
  /** The meeting's link, with a copy button. */
  inviteLink?: string;
  /** Invites people (a people picker). */
  onInvite?: () => void;
  /** Closes the panel. */
  onClose?: () => void;
  className?: string;
}

/** The People panel. See the module comment. */
export function ParticipantsPanel({
  participants, lobby = [], isHost = false, onAdmit, onDeny, onAdmitAll, onAction, spotlightIds = [], inviteLink, onInvite, onClose, className = '',
}: ParticipantsPanelProps) {
  const [query, setQuery] = useState('');
  const uid = useId();
  const q = query.trim().toLowerCase();
  const match = (p: CallParticipant) => !q || p.name.toLowerCase().includes(q);
  const people = participants.filter((p) => !p.isScreen);
  const found = people.filter(match);
  const waiting = lobby.filter(match);
  const hands = raisedHands(found);
  const roled = people.some((p) => p.role);
  const guests = found.filter((p) => p.kind === 'guest');
  const members = found.filter((p) => p.kind !== 'guest');
  const presenters = roled ? members.filter((p) => p.role === 'host' || p.role === 'presenter') : [];
  const attendees = roled ? members.filter((p) => p.role !== 'host' && p.role !== 'presenter') : members;
  const nothing = q && !found.length && !waiting.length;

  const menu = (p: CallParticipant): MenuEntry[] => {
    if (!onAction) return [];
    const act = (a: ParticipantAction) => () => onAction(a, p.id);
    const spot = spotlightIds.includes(p.id);
    return [
      p.hostMuted ? { label: 'Ask to unmute', onSelect: act('ask-unmute') } : { label: 'Mute', onSelect: act('mute'), disabled: !!p.muted, reason: p.muted ? 'Already muted' : undefined },
      ...(p.kind !== 'guest' && p.role !== 'host'
        ? [p.role === 'presenter' ? { label: 'Make an attendee', onSelect: act('make-attendee') } : { label: 'Make a presenter', onSelect: act('make-presenter') }]
        : []),
      spot ? { label: 'Stop spotlight', onSelect: act('stop-spotlight') } : { label: 'Spotlight for everyone', onSelect: act('spotlight') },
      'separator',
      { label: 'Remove from meeting', tone: 'danger', onSelect: act('remove') },
    ];
  };

  const row = (p: CallParticipant) => {
    const muted = !!(p.muted || p.hostMuted);
    const items = isHost && !p.isLocal ? menu(p) : [];
    return (
      <li key={p.id} className="strata-call-people__row">
        {p.kind === 'agent'
          ? <Avatar agent={{ id: p.id, name: p.name }} for={p.forPerson} size="sm" />
          : <Avatar person={{ id: p.id, name: p.name, image: p.image }} size="sm" />}
        <span className="strata-call-people__name">{displayName(p)}</span>
        {p.role === 'host' && <span className="strata-call-tag">Host</span>}
        {p.kind === 'guest' && <span className="strata-call-tag" data-tag="guest">Guest</span>}
        {p.kind === 'agent' && <span className="strata-call-tag">AI agent</span>}
        <span className="strata-call-people__marks">
          {!!p.hand && <HandBadge place={p.hand} />}
          {muted ? <MutedGlyph byHost={!!p.hostMuted} /> : isSpeaking(p.level) ? <LevelMeter level={p.level} /> : null}
          <span className="sr-only">{[p.hand ? 'hand raised' : '', p.hostMuted ? 'muted by the host' : p.muted ? 'muted' : ''].filter(Boolean).join(', ')}</span>
        </span>
        {items.length > 0 && (
          <Menu size="icon-sm" variant="ghost" align="end" aria-label={`Actions for ${p.name}`} icon={<MoreHorizontal aria-hidden className="h-4 w-4" />} items={items} />
        )}
      </li>
    );
  };

  const section = (key: string, title: string, list: CallParticipant[], body = list.map(row), action?: ReactNode) => list.length > 0 && (
    <section key={key} className="strata-call-people__section" aria-labelledby={`${uid}-${key}`}>
      <div className="strata-call-people__head">
        <h3 className="strata-call-people__title" id={`${uid}-${key}`}>{`${title} (${list.length})`}</h3>
        {action}
      </div>
      <ul className="strata-call-people__list">{body}</ul>
    </section>
  );

  const canAdmit = !!(onAdmit || onDeny);
  return (
    <CallSideShell title="People" count={people.length} onClose={onClose} className={className}
      actions={onInvite && <Button variant="ghost" size="icon-sm" aria-label="Invite people" onClick={onInvite} icon={<UserPlus aria-hidden className="h-4 w-4" />} />}>
      <div className="strata-call-people__tools">
        <Input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search people" placeholder="Search people" compact type="search"
          prefix={<Search aria-hidden className="h-4 w-4" />} />
        {inviteLink && (
          <div className="strata-call-people__invite">
            <span className="strata-call-people__link">{inviteLink}</span>
            <CopyButton value={inviteLink} label="Copy link" what="to invite people" variant="text" size="sm" />
          </div>
        )}
      </div>
      {nothing && <p className="strata-call-people__empty" role="status">{`No one matches "${query.trim()}"`}</p>}
      {section('lobby', 'In the lobby', waiting, waiting.map((p) => (
        <li key={p.id} className="strata-call-people__row">
          <Avatar person={{ id: p.id, name: p.name, image: p.image }} size="sm" />
          <span className="strata-call-people__name">{p.name}</span>
          {p.kind === 'guest' && <span className="strata-call-tag" data-tag="guest">Guest</span>}
          {canAdmit && (
            <span className="strata-call-people__admit">
              {onDeny && <Button variant="ghost" size="sm" aria-label={`Deny ${p.name}`} onClick={() => onDeny(p.id)}>Deny</Button>}
              {onAdmit && <Button variant="secondary" size="sm" aria-label={`Admit ${p.name}`} onClick={() => onAdmit(p.id)}>Admit</Button>}
            </span>
          )}
        </li>
      )), onAdmitAll && waiting.length > 1 ? <Button variant="link" size="sm" onClick={onAdmitAll}>Admit all</Button> : undefined)}
      {section('hands', 'Raised hands', hands)}
      {section('presenters', 'Presenters', presenters)}
      {section('attendees', roled ? 'Attendees' : 'In the call', attendees)}
      {section('guests', 'Guests', guests)}
    </CallSideShell>
  );
}
