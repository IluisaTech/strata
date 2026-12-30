/**
 * `PreJoinCard`: the one card on a meeting's page before you join (huddles
 * never show one). Your camera preview with the microphone and camera
 * toggles over its foot (Meet's) and the device menus under it; beside it the meeting's name, when it
 * is, who is in it already, and Join.
 *
 *  - A guest (`guest`) gives a name and asks to join; `state="lobby"` then
 *    says they are waiting to be let in.
 *  - `expired` and `denied` replace the card's side with one sentence; denied
 *    reads the same whether the meeting is missing or closed to you, so it
 *    never says which.
 */
import type { ReactNode } from 'react';
import { Mic, MicOff, Video, VideoOff } from 'lucide-react';
import { Avatar, AvatarGroup } from '../Avatar';
import { Button } from '../Button';
import { Field, Input } from '../Field';
import { VideoTile } from './VideoTile';
import { DevicePicker, accessText, type DevicePickerProps } from './DevicePicker';
import { namesText, type CallParticipant, type DeviceAccess } from './model';

export interface PreJoinCardProps {
  /** The meeting's name. */
  title: string;
  /** When it is, already written ("Today 10:00–10:30 · starts in 12 min"). */
  when?: string;
  /** Who is in the call now. */
  inCall?: CallParticipant[];
  /** Your preview: your camera stream and your name (the avatar while the camera is off). */
  preview: CallParticipant;
  /** Whether you join with the microphone on. */
  micOn: boolean;
  onMicChange: (on: boolean) => void;
  /** Whether you join with the camera on. */
  cameraOn: boolean;
  onCameraChange: (on: boolean) => void;
  /** Whether the browser lets the call use the microphone. */
  micAccess?: DeviceAccess;
  /** The same for the camera. */
  cameraAccess?: DeviceAccess;
  /** Asks the browser again after a block. */
  onRetryAccess?: (kind: 'microphone' | 'camera') => void;
  /** The device lists and choice, drawn under the preview. */
  devices?: Omit<DevicePickerProps, 'show' | 'micAccess' | 'cameraAccess' | 'onRetryAccess' | 'className'>;
  /** Joins (or, for a guest, asks to). */
  onJoin: () => void;
  /** Joins with the microphone and camera off. */
  onJoinMuted?: () => void;
  /** Signed out through a guest link: a name field, and "Ask to join". */
  guest?: boolean;
  /** The guest's name. */
  guestName?: string;
  onGuestNameChange?: (name: string) => void;
  /** `ready` (default), `joining` (Join is busy), `lobby` (a guest waits to be let in), `expired` (the link) or `denied`. */
  state?: 'ready' | 'joining' | 'lobby' | 'expired' | 'denied';
  /** `denied`: asks for access. */
  onRequestAccess?: () => void;
  /** Leaves the lobby. */
  onCancel?: () => void;
  /** More actions beside Join (Open notes). */
  actions?: ReactNode;
  /** Join's word. Default "Join" ("Ask to join" for a guest). */
  joinLabel?: string;
  /**
   * Join is off, and this says why ("This meeting isn't set up yet."): the
   * kit `Button`'s `disabledReason`, written beside Join and tied to it.
   * Join with audio off is not offered meanwhile.
   */
  joinDisabledReason?: string;
  /** Lines under the time (the organizer). */
  details?: ReactNode;
  className?: string;
}

/** The meeting's pre-join card. See the module comment. */
export function PreJoinCard({
  title, when, inCall = [], preview, micOn, onMicChange, cameraOn, onCameraChange, micAccess = 'granted', cameraAccess = 'granted',
  onRetryAccess, devices, onJoin, onJoinMuted, guest = false, guestName = '', onGuestNameChange, state = 'ready', onRequestAccess, onCancel, actions, joinLabel, joinDisabledReason, details, className = '',
}: PreJoinCardProps) {
  if (state === 'expired' || state === 'denied') {
    return (
      <div className={`strata-call-prejoin ${className}`.trim()} data-state={state}>
        <div className="strata-call-prejoin__side">
          <p className="strata-call-prejoin__line" role="status">
            {state === 'expired' ? 'This link has expired. Ask the organizer for a new one.' : "You don't have access to this meeting."}
          </p>
          {state === 'denied' && onRequestAccess && <div className="strata-call-prejoin__actions"><Button variant="secondary" onClick={onRequestAccess}>Request access</Button></div>}
        </div>
      </div>
    );
  }
  const me: CallParticipant = { ...preview, isLocal: true, cameraOff: !cameraOn || preview.cameraOff, muted: !micOn };
  const micWhy = accessText('microphone', micAccess);
  const camWhy = accessText('camera', cameraAccess);
  const needName = guest && !guestName.trim();
  const joinWhy = joinDisabledReason || (needName ? 'Enter your name first' : undefined);
  const people = inCall.filter((p) => !p.isScreen);
  return (
    <div className={`strata-call-prejoin ${className}`.trim()} data-state={state}>
      <div className="strata-call-prejoin__preview">
        <div className="strata-call-prejoin__stage">
          <VideoTile participant={me} />
          <div className="strata-call-prejoin__toggles">
            <span className="strata-call-prejoin__toggle" data-off={!micOn || !!micWhy || undefined}>
              <Button variant="overlay" size="icon" aria-label={micOn ? 'Turn off microphone' : 'Turn on microphone'}
                disabled={!!micWhy} disabledReason={micWhy || undefined} reasonShown tipSide="top"
                onClick={() => onMicChange(!micOn)} icon={micOn && !micWhy ? <Mic aria-hidden className="h-5 w-5" /> : <MicOff aria-hidden className="h-5 w-5" />} />
            </span>
            <span className="strata-call-prejoin__toggle" data-off={!cameraOn || !!camWhy || undefined}>
              <Button variant="overlay" size="icon" aria-label={cameraOn ? 'Turn off camera' : 'Turn on camera'}
                disabled={!!camWhy} disabledReason={camWhy || undefined} reasonShown tipSide="top"
                onClick={() => onCameraChange(!cameraOn)} icon={cameraOn && !camWhy ? <Video aria-hidden className="h-5 w-5" /> : <VideoOff aria-hidden className="h-5 w-5" />} />
            </span>
          </div>
        </div>
        {devices && (
          <DevicePicker {...devices} className="strata-call-prejoin__devices" show={['microphone', 'camera']}
            micAccess={micAccess} cameraAccess={cameraAccess} onRetryAccess={onRetryAccess} />
        )}
      </div>
      <div className="strata-call-prejoin__side">
        <h2 className="strata-call-prejoin__title">{title}</h2>
        {when && <p className="strata-call-prejoin__when">{when}</p>}
        {details}
        <p className="strata-call-prejoin__who">
          {people.length > 0 ? (
            <>
              <AvatarGroup size="sm" max={4}>{people.map((p) => <Avatar key={p.id} person={{ id: p.id, name: p.name, image: p.image }} />)}</AvatarGroup>
              <span>{`${namesText(people.map((p) => p.name), 2)} ${people.length === 1 ? 'is' : 'are'} in the call`}</span>
            </>
          ) : <span>Nobody is in the call yet</span>}
        </p>
        {state === 'lobby' ? (
          <div className="strata-call-prejoin__lobby" role="status">
            <p className="strata-call-prejoin__line">Waiting for someone to let you in</p>
            {onCancel && <Button variant="secondary" onClick={onCancel}>Cancel</Button>}
          </div>
        ) : (
          <>
            {guest && (
              <Field label="Your name">
                <Input value={guestName} onChange={(e) => onGuestNameChange?.(e.target.value)} autoComplete="name" />
              </Field>
            )}
            <div className="strata-call-prejoin__actions">
              <Button variant="primary" onClick={onJoin} busy={state === 'joining'} disabled={!!joinWhy} disabledReason={joinWhy}>
                {guest ? 'Ask to join' : joinLabel ?? 'Join'}
              </Button>
              {onJoinMuted && !guest && !joinDisabledReason && <Button variant="secondary" onClick={onJoinMuted} icon={<MicOff aria-hidden className="h-4 w-4" />}>Join with audio off</Button>}
              {actions}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
