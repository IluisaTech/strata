/**
 * `CallBar`: the docked call at the foot of the app's left column. It stays
 * while you move around the app, as Slack's huddle window does.
 *
 *   ● #infra · 12:04            the scope (a button to it), the clock, Recording / Notes on / a lock
 *   (A)(B)(C) +2                the people: a level meter only while one speaks, a hand when it is up,
 *                               and a connection glyph only once it has stayed poor (`qualityHoldMs`)
 *   one line, when there is one Connecting… / Reconnecting… / Waiting for others / You're sharing · Stop …
 *   [mic][camera][share][⤢][leave]  the caller's `CallControls size="sm"`
 *
 * A camera or a share on grows a 160×90 spotlight tile above the controls.
 * The line is a polite live region, and people joining and leaving are
 * announced (`useCallAnnouncer`).
 */
import type { ReactNode } from 'react';
import { Copy, Lock } from 'lucide-react';
import { Avatar } from '../Avatar';
import { Button } from '../Button';
import { StatusDot } from '../StatusTag';
import { VideoTile } from './VideoTile';
import { HandBadge, LevelMeter, MutedGlyph, QualityGlyph, useCallAnnouncer, useCallClock, useSettledQuality } from './parts';
import { callWord, isSpeaking, namesText, type CallKind, type CallParticipant, type CallQuality, type CallStatus, type DeviceAccess } from './model';

export interface CallBarProps {
  /** Where the call is ("#infra", "Ada Moss", "Weekly infra review"). */
  scope: string;
  /** Opens the scope (the channel or the meeting page). Without it the scope is plain text. */
  onOpenScope?: () => void;
  /** `huddle` (default) or `meeting`: the word in the bar's name. */
  kind?: CallKind;
  /** Where the call is: `connecting`, `connected`, `reconnecting`, `failed` or `ended`. */
  status: CallStatus;
  /** When the call started, for the clock. */
  startedAt?: number | string | Date;
  /** Holds the clock at this time (ms) instead of ticking. */
  now?: number;
  /** Everyone in the call, you included. */
  participants: CallParticipant[];
  /** The 160×90 tile above the controls: the share, or the speaker's camera. */
  spotlight?: CallParticipant | null;
  /** The controls row, usually `<CallControls size="sm" onExpand={…} />`. */
  controls?: ReactNode;
  /** `prompt`: the browser has not answered yet, so "Allow microphone to talk. You can listen meanwhile." `denied` and `missing` say so too. */
  micAccess?: DeviceAccess;
  /** `micAccess` is `denied`: asks for the microphone again. */
  onRetryAccess?: () => void;
  /** `failed`: the server's facts under "Can't reach the call server" (a code, the server). */
  errorDetail?: string;
  /** `failed`: tries again. */
  onRetry?: () => void;
  /** `failed`: the line when it is not the server ("Lost the connection" after a reconnect gave up). Default "Can't reach the call server". */
  failedText?: string;
  /** `failed`: the retry's label ("Rejoin"). Default "Try again". */
  retryLabel?: string;
  /** Alone: the people being rung ("Ringing Sam Okafor…"). */
  ringing?: string[];
  /** Alone: copies the call's link. */
  onCopyLink?: () => void;
  /** Who shares a screen now: you ("You're sharing · Stop") or someone ("Sam is sharing · Open"). */
  sharing?: { name: string; isLocal?: boolean } | null;
  /** Stops your share. */
  onStopShare?: () => void;
  /** Opens the call page (for someone's share). */
  onExpand?: () => void;
  /** Your own connection: `poor` says "Your network is weak", `lost` "Your network dropped". */
  quality?: CallQuality;
  /** Your video was turned off to keep the audio going. */
  videoPaused?: boolean;
  /** Turns your video back on after `videoPaused`. */
  onResumeVideo?: () => void;
  /** You are talking while muted: "You're muted". */
  mutedHint?: boolean;
  /** The call is being recorded: a red dot and "Recording". */
  recording?: boolean;
  /** An AI notes agent is in the call: "Notes on". */
  notes?: boolean;
  /** The call is end-to-end encrypted: a lock. */
  encrypted?: boolean;
  /** `ended`: what the call was ("14 min · 3 people"). */
  summary?: string;
  /** `ended`: joins again while the call is live. */
  onRejoin?: () => void;
  /** Announces people joining and leaving. Default on; turn it off when another part of the page already does. */
  announceChanges?: boolean;
  /** How long a face's connection must stay poor before its glyph shows, and good before it goes (ms). Default 3000; 0 shows it at once. */
  qualityHoldMs?: number;
  className?: string;
}

/**
 * One face in the bar. Quiet by default: the level meter only while they
 * speak (an idle meter on every face read as a row of signal bars), the
 * connection glyph only once it has stayed poor for `holdMs` (lost at once),
 * and the hand when it is up.
 */
function BarFace({ p, holdMs }: { p: CallParticipant; holdMs: number }) {
  const quality = useSettledQuality(p.quality, holdMs);
  const muted = !!(p.muted || p.hostMuted);
  const speaking = !muted && isSpeaking(p.level);
  return (
    <li className="strata-call-bar__person" data-speaking={speaking || undefined} title={p.name}>
      {p.kind === 'agent'
        ? <Avatar agent={{ id: p.id, name: p.name }} for={p.forPerson} size="lg" />
        : <Avatar person={{ id: p.id, name: p.name, image: p.image }} size="lg" />}
      {quality && <span className="strata-call-bar__signal"><QualityGlyph quality={quality} /></span>}
      {!!p.hand && <span className="strata-call-bar__hand"><HandBadge place={p.hand} /></span>}
      {(muted || speaking) && (
        <span className="strata-call-bar__mark">
          {muted ? <MutedGlyph byHost={!!p.hostMuted} /> : <LevelMeter level={p.level} />}
        </span>
      )}
      <span className="sr-only">{`${p.isLocal ? `${p.name} (you)` : p.name}${p.hand ? ', hand raised' : ''}${p.hostMuted ? ', muted by the host' : p.muted ? ', muted' : speaking ? ', speaking' : ''}`}</span>
    </li>
  );
}

const BAR_FACES = 4;

/** The line under the people: the one thing to know now, with its action. */
function noticeOf(p: CallBarProps, alone: boolean): { text: string; tone?: 'warning' | 'danger'; detail?: string; action?: ReactNode } | null {
  if (p.status === 'failed') {
    return { text: p.failedText || "Can't reach the call server", tone: 'danger', detail: p.errorDetail, action: p.onRetry && <Button variant="link" size="sm" onClick={p.onRetry}>{p.retryLabel || 'Try again'}</Button> };
  }
  if (p.status === 'ended') {
    return { text: `${callWord(p.kind)} ended${p.summary ? ` · ${p.summary}` : ''}`, action: p.onRejoin && <Button variant="link" size="sm" onClick={p.onRejoin}>Rejoin</Button> };
  }
  if (p.status === 'reconnecting') return { text: 'Reconnecting…', tone: 'warning' };
  if (p.status === 'connecting') {
    return { text: p.micAccess === 'prompt' ? 'Connecting… Allow microphone to talk. You can listen meanwhile.' : 'Connecting…' };
  }
  if (p.micAccess === 'prompt') return { text: 'Allow microphone to talk. You can listen meanwhile.' };
  if (p.micAccess === 'denied') return { text: 'Microphone blocked. You can listen.', tone: 'warning', action: p.onRetryAccess && <Button variant="link" size="sm" onClick={p.onRetryAccess}>Try again</Button> };
  if (p.micAccess === 'missing') return { text: 'No microphone found. You can listen.' };
  if (p.sharing?.isLocal) return { text: "You're sharing", action: p.onStopShare && <Button variant="link" size="sm" onClick={p.onStopShare}>Stop sharing</Button> };
  if (p.sharing) return { text: `${p.sharing.name} is sharing`, action: p.onExpand && <Button variant="link" size="sm" onClick={p.onExpand}>Open</Button> };
  if (p.videoPaused) return { text: 'Video paused to keep your audio going', tone: 'warning', action: p.onResumeVideo && <Button variant="link" size="sm" onClick={p.onResumeVideo}>Turn video back on</Button> };
  if (p.quality === 'poor') return { text: 'Your network is weak. Others may hear gaps.', tone: 'warning' };
  if (p.quality === 'lost') return { text: 'Your network dropped', tone: 'warning' };
  if (p.mutedHint) return { text: "You're muted" };
  if (alone) {
    const ring = p.ringing?.length ? `Ringing ${namesText(p.ringing)}…` : 'Waiting for others';
    return { text: ring, action: p.onCopyLink && <Button variant="link" size="sm" icon={<Copy aria-hidden className="h-3.5 w-3.5" />} onClick={p.onCopyLink}>Copy link</Button> };
  }
  return null;
}

/** The docked call. See the module comment. */
export function CallBar(props: CallBarProps) {
  const { scope, onOpenScope, kind = 'huddle', status, startedAt, now, participants, spotlight, controls, recording, notes, encrypted, announceChanges = true, qualityHoldMs = 3000, className = '' } = props;
  const clock = useCallClock(status === 'connected' || status === 'reconnecting' ? startedAt : undefined, now);
  useCallAnnouncer(participants, announceChanges);
  const people = participants.filter((p) => !p.isScreen);
  const alone = status === 'connected' && people.length <= 1;
  const notice = noticeOf(props, alone);
  const shown = people.slice(0, BAR_FACES);
  const rest = people.length - shown.length;
  const live = status === 'connected' ? 'active' : status === 'failed' ? 'failed' : status === 'ended' ? 'stopped' : 'joining';
  const word = callWord(kind);
  return (
    <section className={`strata-call-bar ${className}`.trim()} aria-label={`${word} in ${scope}`} data-status={status}>
      <div className="strata-call-bar__head">
        <StatusDot state={live} />
        {onOpenScope
          ? <button type="button" className="strata-call-bar__scope" onClick={onOpenScope}>{scope}</button>
          : <span className="strata-call-bar__scope">{scope}</span>}
        {clock && <span className="strata-call-bar__clock" aria-label={`${word} time ${clock}`}>{clock}</span>}
        <span className="strata-call-bar__flags">
          {recording && <span className="strata-call-flag" data-flag="recording"><span className="strata-call-flag__dot" aria-hidden />Recording</span>}
          {notes && <span className="strata-call-flag">Notes on</span>}
          {encrypted && <span className="strata-call-flag" role="img" aria-label="End-to-end encrypted" title="End-to-end encrypted"><Lock aria-hidden className="h-3 w-3" /></span>}
        </span>
      </div>
      {status !== 'ended' && status !== 'failed' && people.length > 0 && (
        <ul className="strata-call-bar__people" aria-label={`${people.length} in the ${word.toLowerCase()}`} data-dim={status === 'reconnecting' || undefined}>
          {shown.map((p) => <BarFace key={p.id} p={p} holdMs={qualityHoldMs} />)}
          {rest > 0 && (
            <li className="strata-call-bar__person" aria-label={`and ${rest} more`}>
              <span className="strata-call-bar__more" aria-hidden>{`+${rest}`}</span>
            </li>
          )}
        </ul>
      )}
      {spotlight && status !== 'ended' && status !== 'failed' && <VideoTile participant={spotlight} size="spotlight" className="strata-call-bar__spot" />}
      <div className="strata-call-bar__notice" role="status" data-tone={notice?.tone}>
        {notice && (
          <>
            <span className="strata-call-bar__text">{notice.text}</span>
            {notice.action}
            {notice.detail && <span className="strata-call-bar__detail">{notice.detail}</span>}
          </>
        )}
      </div>
      {controls && status !== 'ended' && <div className="strata-call-bar__controls">{controls}</div>}
    </section>
  );
}
