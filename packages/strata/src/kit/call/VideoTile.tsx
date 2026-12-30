/**
 * `VideoTile`: one participant in a call: their camera or screen, or their
 * avatar while the camera is off, with a name plate (name, a slashed
 * microphone when muted, the connection glyph, a guest or agent tag).
 *
 * Speaking is a border tone and a three-bar level meter in the plate, never a
 * ring or a halo. A poor or lost connection is its own chip in the top-left
 * corner, away from the meter, so the two sets of bars never read as one; it
 * is quiet: a poor connection shows only once it has lasted (`qualityHoldMs`),
 * a lost one at once. The kit plays no sound: the `<video>` is always muted, and
 * the app plays each participant's audio its own way.
 *
 * The plate also carries a raised hand with its place in line, a lock on a
 * microphone the host muted, a pin when pinned, "Spotlight" when the host
 * spotlights them for everyone, a screen glyph on a shared screen, and the
 * guest tag (which stays even in the strip: who is a guest matters there
 * too). A reaction plays as a short burst over the picture (still under
 * reduced motion).
 *
 *   <VideoTile participant={{ id, name, media: stream, level: 0.4 }} />
 *   <VideoTile participant={{ id, name, attach: (el) => { track.attach(el); return () => track.detach(el); } }} />
 */
import type { ReactNode } from 'react';
import { MonitorUp, MoreHorizontal, Pin, PinOff } from 'lucide-react';
import { Avatar } from '../Avatar';
import { Button } from '../Button';
import { Menu, type MenuEntry } from '../Menu';
import { HandBadge, LevelMeter, MutedGlyph, QualityGlyph, qualityWord, useAttachedMedia, useSettledQuality } from './parts';
import { displayName, hasVideo, isSpeaking, participantText, type CallParticipant } from './model';

export interface VideoTileProps {
  /** Who the tile shows, their media and their state. */
  participant: CallParticipant;
  /**
   * `grid` (default): a tile in the grid, with a large avatar. `stage`: the
   * main tile of a screen share or the speaker layout. `strip`: a small tile
   * in the strip under it. `spotlight`: the 160×90 tile in the docked bar.
   */
  size?: 'grid' | 'stage' | 'strip' | 'spotlight';
  /** Pinned to the first slot; the pin button then unpins. */
  pinned?: boolean;
  /** Shows a pin button on hover and focus, called with the new pinned state. */
  onPin?: (pinned: boolean) => void;
  /** The host spotlights them for everyone: a "Spotlight" tag in the plate. */
  spotlight?: boolean;
  /** How long a poor connection lasts before its glyph shows, and a good one before it goes (ms). Default 3000; 0 shows it at once. */
  qualityHoldMs?: number;
  /** Mirrors the picture. Defaults to on for your own camera, off for everything else. */
  mirror?: boolean;
  /** Something drawn over the picture's top corner (a "Stop sharing" button on your own share). */
  overlay?: ReactNode;
  /** The tile's own actions (Pin, Spotlight for everyone, Mute): a ⋯ on hover and focus, "Options for <name>". */
  menu?: MenuEntry[];
  className?: string;
}

/** One participant's tile. See the module comment. */
export function VideoTile({ participant: given, size = 'grid', pinned = false, onPin, spotlight = false, qualityHoldMs = 3000, mirror, overlay, menu, className = '' }: VideoTileProps) {
  const quality = useSettledQuality(given.quality, qualityHoldMs);
  const p: CallParticipant = { ...given, quality };
  const video = hasVideo(p);
  const ref = useAttachedMedia(p.media, p.attach, video);
  const muted = !!(p.muted || p.hostMuted);
  const speaking = !muted && !p.isScreen && isSpeaking(p.level);
  const flip = mirror ?? (!!p.isLocal && !p.isScreen);
  const avatarSize = size === 'strip' || size === 'spotlight' ? 'lg' : 'xl';
  const plateLevel = !p.isScreen && !muted;
  const label = [participantText(p), pinned ? 'pinned' : '', spotlight ? 'spotlighted' : ''].filter(Boolean).join(', ');
  return (
    <figure
      className={`strata-call-tile group ${className}`.trim()}
      data-size={size}
      data-speaking={speaking || undefined}
      data-video={video || undefined}
      data-screen={p.isScreen || undefined}
      data-quality={quality}
      data-hand={p.hand || undefined}
      aria-label={label}
      role="group"
    >
      {video ? (
        <video ref={ref} className="strata-call-tile__video" data-mirror={flip || undefined} autoPlay playsInline muted aria-hidden />
      ) : (
        <span className="strata-call-tile__avatar" aria-hidden>
          {p.kind === 'agent'
            ? <Avatar agent={{ id: p.id, name: p.name }} for={p.forPerson} size={avatarSize} />
            : <Avatar person={{ id: p.id, name: p.name, image: p.image }} size={avatarSize} />}
        </span>
      )}
      <figcaption className="strata-call-tile__plate" aria-hidden>
        {!p.isScreen && !!p.hand && <HandBadge place={p.hand} />}
        {p.isScreen ? <MonitorUp aria-hidden className="strata-call-tile__glyph h-3.5 w-3.5" /> : muted ? <MutedGlyph byHost={!!p.hostMuted} /> : plateLevel ? <LevelMeter level={p.level} /> : null}
        <span className="strata-call-tile__name">{displayName(p)}</span>
        {pinned && <Pin aria-hidden className="strata-call-tile__glyph h-3.5 w-3.5" />}
        {spotlight && <span className="strata-call-tag" data-tag="spotlight">Spotlight</span>}
        {p.kind === 'guest' && <span className="strata-call-tag" data-tag="guest">Guest</span>}
        {p.kind === 'agent' && <span className="strata-call-tag" data-tag="agent">{p.forPerson ? `AI agent · for ${p.forPerson.name}` : 'AI agent'}</span>}
      </figcaption>
      {quality && (
        <span className="strata-call-tile__signal" aria-hidden>
          <QualityGlyph quality={quality} />
          {(size === 'grid' || size === 'stage') && <span className="strata-call-tile__signal-text">{qualityWord(quality)}</span>}
        </span>
      )}
      {p.reaction && (
        <span key={p.reaction.key} className="strata-call-tile__burst" aria-hidden>{p.reaction.emoji}</span>
      )}
      {(onPin || overlay || (menu && menu.length > 0)) && (
        <span className="strata-call-tile__tools">
          {overlay}
          {menu && menu.length > 0 && (
            <span className="strata-call-tile__menu">
              <Menu size="icon-sm" variant="overlay" align="end" aria-label={`Options for ${p.name}`} icon={<MoreHorizontal aria-hidden className="h-4 w-4" />} items={menu} />
            </span>
          )}
          {onPin && (
            <Button
              variant="overlay"
              size="icon-sm"
              reveal={!pinned}
              aria-label={pinned ? `Unpin ${p.name}` : `Pin ${p.name}`}
              onClick={() => onPin(!pinned)}
              icon={pinned ? <PinOff aria-hidden className="h-4 w-4" /> : <Pin aria-hidden className="h-4 w-4" />}
            />
          )}
        </span>
      )}
    </figure>
  );
}
