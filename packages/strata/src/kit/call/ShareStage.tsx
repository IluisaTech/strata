/**
 * `ShareStage`: the presenter layout. What is shared fills the stage, with
 * everyone else in a filmstrip: a right rail when the stage is at least
 * 1100 px wide, a strip along the bottom below that.
 *
 *  - **A screen** (`screen`): the shared screen, drawn whole. A bar over it
 *    says "Sam is presenting"; for your own share it says "You're
 *    presenting" with Stop sharing, and your screen is drawn small with a
 *    line, so it does not show itself in a tunnel.
 *  - **A live file** (`content` with `file`): not a video. Every viewer's app
 *    mounts the real editor in `content`, and the bar names the file and who
 *    shares it. A viewer follows the presenter (Following Sam · Stop
 *    following) or looks around on their own (Back to Sam); the presenter
 *    can let others edit, sees who cannot open the file (2 can't see this ·
 *    Share with them), and stops sharing.
 *  - **Pinning a person** (`pinnedId`) swaps them onto the stage; the share
 *    takes the first slot of the filmstrip, a button that swaps back. A live
 *    file stays mounted while hidden, so its editor keeps its place.
 */
import type { ReactNode } from 'react';
import { MonitorUp } from 'lucide-react';
import { Button } from '../Button';
import { Switch } from '../Field';
import { VideoTile } from './VideoTile';
import { FileKindIcon } from './parts';
import { fileKindWord, tileOrder, type CallParticipant, type SharedFile } from './model';

export interface ShareStageProps {
  /** The region's name ("Weekly infra review, presenting"). */
  label: string;
  /** Who shares. `isLocal` makes it your own share (the presenter's bar). */
  presenter: Pick<CallParticipant, 'id' | 'name' | 'isLocal'>;
  /** A shared screen (`isScreen`). Pass this or `content`. */
  screen?: CallParticipant | null;
  /** A live Iluisa file: the editor the app mounts. Pass with `file`. */
  content?: ReactNode;
  /** The live file's kind, name and place. */
  file?: SharedFile;
  /** Everyone else in the call, for the filmstrip. */
  participants: CallParticipant[];
  /** A person pinned onto the stage in place of the share; null puts the share back. */
  pinnedId?: string | null;
  /** Shows a pin button on each filmstrip tile, and the swap back. Called with the id, or null. */
  onPin?: (id: string | null) => void;
  /** Whoever speaks now: first in the filmstrip after the spotlighted. */
  speakerId?: string | null;
  /** Spotlighted for everyone, first in the filmstrip. */
  spotlightIds?: string[];
  /** Your own share: Stop sharing (a screen or a file; one word for both). */
  onStop?: () => void;
  /** A viewer of a live file: whether their view follows the presenter's. */
  following?: boolean;
  /** A viewer: follows the presenter again, or stops following. Without it there is no follow control. */
  onFollowChange?: (following: boolean) => void;
  /** The presenter of a live file: whether others can edit it, not only watch. */
  othersCanEdit?: boolean;
  /** The presenter: turns editing for others on or off. Without it there is no switch. */
  onOthersCanEditChange?: (on: boolean) => void;
  /** The presenter: how many in the call cannot open the file. */
  noAccessCount?: number;
  /** The presenter: shares the file with them. */
  onShareWithThem?: () => void;
  /** Tiles in the filmstrip before "+N" at the bottom. Default 6; the rail scrolls. */
  stripSize?: number;
  className?: string;
}

/** The presenter layout. See the module comment. */
export function ShareStage({
  label, presenter, screen, content, file, participants, pinnedId, onPin, speakerId, spotlightIds = [], onStop,
  following = true, onFollowChange, othersCanEdit = false, onOthersCanEditChange, noAccessCount = 0, onShareWithThem, stripSize = 6, className = '',
}: ShareStageProps) {
  const live = content !== undefined && content !== null;
  const own = !!presenter.isLocal;
  const people = tileOrder(participants.filter((p) => !p.isScreen), null, speakerId, spotlightIds);
  const pinned = pinnedId ? people.find((p) => p.id === pinnedId) ?? null : null;
  const strip = pinned ? people.filter((p) => p.id !== pinned.id) : people;
  const shown = strip.slice(0, Math.max(1, stripSize));
  const more = strip.length - shown.length;
  const pin = onPin ? (id: string) => (on: boolean) => onPin(on ? id : null) : undefined;
  const what = live && file ? file.name : own ? 'your screen' : `${presenter.name}'s screen`;

  const title = live && file
    ? (
      <>
        <FileKindIcon kind={file.kind} />
        <span className="strata-call-share__name">{file.name}</span>
        <span className="strata-call-share__by">{`${fileKindWord(file.kind)} · ${own ? 'Shared by you' : `Shared by ${presenter.name}`}`}</span>
      </>
    )
    : (
      <>
        <MonitorUp aria-hidden className="h-4 w-4" />
        <span className="strata-call-share__name">{own ? "You're presenting" : `${presenter.name} is presenting`}</span>
      </>
    );

  const actions: ReactNode[] = [];
  if (live && !own && onFollowChange) {
    actions.push(following
      ? (
        <span key="follow" className="strata-call-share__follow">
          <span className="strata-call-share__following">{`Following ${presenter.name}`}</span>
          <Button variant="secondary" size="sm" onClick={() => onFollowChange(false)}>Stop following</Button>
        </span>
      )
      : <Button key="follow" variant="secondary" size="sm" onClick={() => onFollowChange(true)}>{`Back to ${presenter.name}`}</Button>);
  }
  if (live && own && onOthersCanEditChange) {
    actions.push(<Switch key="edit" checked={othersCanEdit} onChange={onOthersCanEditChange} label="Let others edit" className="strata-call-share__switch" />);
  }
  if (live && own && noAccessCount > 0) {
    actions.push(
      <span key="access" className="strata-call-share__access">
        <span>{`${noAccessCount} can't see this`}</span>
        {onShareWithThem && <Button variant="link" size="sm" onClick={onShareWithThem}>Share with them</Button>}
      </span>,
    );
  }
  if (own && onStop) {
    actions.push(<Button key="stop" variant="danger" size="sm" onClick={onStop}>Stop sharing</Button>);
  }

  const shareMain = live
    ? <div className="strata-call-share__content" hidden={!!pinned}>{content}</div>
    : screen && !pinned
      ? own
        ? (
          <div className="strata-call-share__own">
            <VideoTile participant={screen} size="strip" />
            <p className="strata-call-share__own-text">Everyone in the call sees your screen.</p>
          </div>
        )
        : <VideoTile participant={screen} size="stage" />
      : null;

  return (
    <section className={`strata-call-share ${className}`.trim()} aria-label={label} data-mode={live ? 'content' : 'screen'} data-own={own || undefined}>
      <div className="strata-call-share__bar" data-own={own || undefined}>
        <p className="strata-call-share__title">{title}</p>
        {actions.length > 0 && <div className="strata-call-share__actions">{actions}</div>}
      </div>
      <div className="strata-call-share__body">
        <div className="strata-call-share__main">
          {shareMain}
          {pinned && (
            <VideoTile participant={pinned} size="stage" pinned onPin={pin?.(pinned.id)} spotlight={spotlightIds.includes(pinned.id)} />
          )}
        </div>
        {(strip.length > 0 || pinned) && (
          <ul className="strata-call-share__film" aria-label="Everyone in the call">
            {pinned && (
              <li className="strata-call-share__slot">
                <Button variant="secondary" className="strata-call-share__back" onClick={() => onPin?.(null)}
                  icon={live && file ? <FileKindIcon kind={file.kind} /> : <MonitorUp aria-hidden className="h-4 w-4" />}>
                  {`Show ${what}`}
                </Button>
              </li>
            )}
            {shown.map((p) => (
              <li key={p.id} className="strata-call-share__slot">
                <VideoTile participant={p} size="strip" spotlight={spotlightIds.includes(p.id)} onPin={pin?.(p.id)} />
              </li>
            ))}
            {more > 0 && (
              <li className="strata-call-share__slot strata-call-share__more" aria-label={`and ${more} more`}>
                <span aria-hidden>{`+${more}`}</span>
              </li>
            )}
          </ul>
        )}
      </div>
    </section>
  );
}
