/**
 * The call parts' shared shapes and words. Media-agnostic: a participant
 * carries a `MediaStream` or a `MediaStreamTrack` (or an `attach(el)`
 * callback from whatever media library the app uses) and plain state, so the
 * kit never imports a transport.
 */
import type { AvatarPerson } from '../Avatar';

/** How well a participant's connection carries the call. `good` and `unknown` draw nothing. */
export type CallQuality = 'good' | 'poor' | 'lost' | 'unknown';

/** Whether the browser lets the call use a device. */
export type DeviceAccess = 'granted' | 'prompt' | 'denied' | 'missing';

/** Where the call is: joining, in it, losing it, failed to reach it, or over. */
export type CallStatus = 'connecting' | 'connected' | 'reconnecting' | 'failed' | 'ended';

/** The word for a call: a huddle lives in a channel or a direct message; a meeting is a record with a link. */
export type CallKind = 'huddle' | 'meeting';

/** What a video tile shows: a stream, one track, or nothing. */
export type CallMedia = MediaStream | MediaStreamTrack | null;

/**
 * Hands the tile's `<video>` element to a media library (`track.attach(el)`)
 * and returns the undo (`() => track.detach(el)`). Keep it stable
 * (`useCallback`), or the element is attached again on every render.
 */
export type CallAttach = (el: HTMLVideoElement) => void | (() => void);

/** One person, guest or agent in a call, as the tiles, the bar and the pill draw them. */
export interface CallParticipant {
  /** A stable id; the avatar tint and the tile key come from it. */
  id: string;
  /** The display name. */
  name: string;
  /** A picture on this app's origin, for the avatar shown while the camera is off. */
  image?: string;
  /** `guest` (signed in through a guest link) or `agent` (an AI participant, such as a notes agent). Defaults to `person`. */
  kind?: 'person' | 'guest' | 'agent';
  /** For an agent: the person it acts for ("Notes · for Ada Moss"). */
  forPerson?: AvatarPerson;
  /** This browser's own participant: "(you)", a mirrored camera, and no join or leave announcement. */
  isLocal?: boolean;
  /** This entry is a screen share rather than a camera. */
  isScreen?: boolean;
  /** Their microphone is off: a slashed microphone on the tile. */
  muted?: boolean;
  /** Their camera is off: the avatar is drawn instead of the video. */
  cameraOff?: boolean;
  /** How loud they are now, 0 to 1. From about 0.08 the tile reads as speaking. */
  level?: number;
  /** Their connection. `poor` draws an amber signal glyph, `lost` a red one. */
  quality?: CallQuality;
  /** Their place in the raised-hand line, 1 first. Unset or 0: the hand is down. */
  hand?: number;
  /** A reaction they just sent, drawn as a short burst on their tile. A new `key` plays it again. */
  reaction?: { emoji: string; key: string | number };
  /** The host muted them and they cannot unmute themselves until allowed. */
  hostMuted?: boolean;
  /** Their part in a meeting: `host` (runs it), `presenter` (can share) or `attendee` (watches and talks). */
  role?: CallRole;
  /** The camera or screen to draw. */
  media?: CallMedia;
  /** Or the library's own attach, when it owns the element. */
  attach?: CallAttach;
}

/** A participant's part in a meeting. */
export type CallRole = 'host' | 'presenter' | 'attendee';

/** A device the browser lists (`MediaDeviceInfo` has these two). */
export interface CallDevice {
  deviceId: string;
  /** Empty before the person allows access; the picker then numbers them. */
  label: string;
}

export type CallDeviceKind = 'microphone' | 'speaker' | 'camera';

/** The level at which a participant reads as speaking. */
export const SPEAKING_LEVEL = 0.08;

/** Whether a level reads as speaking. */
export function isSpeaking(level: number | undefined): boolean {
  return (level ?? 0) >= SPEAKING_LEVEL;
}

/** "Huddle" or "Meeting". */
export function callWord(kind: CallKind = 'huddle'): string {
  return kind === 'meeting' ? 'Meeting' : 'Huddle';
}

/** A running clock: "0:42", "12:04", "1:02:03". */
export function callClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/** A finished call's length in words: "Under a minute", "14 min", "1 h 5 min". */
export function callLength(ms: number): string {
  const min = Math.floor(Math.max(0, ms) / 60000);
  if (min < 1) return 'Under a minute';
  const h = Math.floor(min / 60);
  return h ? `${h} h${min % 60 ? ` ${min % 60} min` : ''}` : `${min} min`;
}

/** Names in a short list: "Ada", "Ada and Sam", "Ada, Sam and 3 more". */
export function namesText(names: string[], max = 2): string {
  const n = names.filter(Boolean);
  if (n.length <= 1) return n[0] ?? '';
  if (n.length === 2 && max >= 2) return `${n[0]} and ${n[1]}`;
  if (n.length <= max) return `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`;
  return `${n.slice(0, max).join(', ')} and ${n.length - max} more`;
}

/** A participant's name with "(you)" for the local one. */
export function displayName(p: Pick<CallParticipant, 'name' | 'isLocal' | 'isScreen'>): string {
  if (p.isScreen) return p.isLocal ? 'Your screen' : `${p.name}'s screen`;
  return p.isLocal ? `${p.name} (you)` : p.name;
}

/**
 * Everything a tile says, for its accessible name: "Ada Moss, muted, camera
 * off, poor connection".
 */
export function participantText(p: CallParticipant): string {
  const parts = [displayName(p)];
  if (p.kind === 'guest') parts.push('guest');
  if (p.kind === 'agent') parts.push(p.forPerson ? `AI agent for ${p.forPerson.name}` : 'AI agent');
  if (!p.isScreen) {
    if (p.hand) parts.push(`hand raised, ${callOrdinal(p.hand)} in line`);
    if (p.hostMuted) parts.push('muted by the host');
    else if (p.muted) parts.push('muted');
    else if (isSpeaking(p.level)) parts.push('speaking');
    if (p.cameraOff) parts.push('camera off');
  }
  if (p.quality === 'poor') parts.push('weak network');
  if (p.quality === 'lost') parts.push('network dropped');
  if (p.reaction) parts.push(`reacted ${p.reaction.emoji}`);
  return parts.join(', ');
}

/** "1st", "2nd", "3rd", "11th", "22nd". */
export function callOrdinal(n: number): string {
  const v = n % 100;
  const suffix = v >= 11 && v <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${suffix}`;
}

/** The most tiles one page of the gallery draws (7 × 7). */
export const MAX_GALLERY = 49;

/**
 * The columns and rows that draw `n` tiles at 16:9 as large as a `width` ×
 * `height` stage allows, and that tile's width. Every column count is tried
 * and the largest tile wins (a tie goes to fewer empty cells), so six tiles
 * on a wide stage are 3 × 2 and on a narrow one 2 × 3, rather than a fixed
 * shape that leaves a band of the stage empty.
 */
export function gridFit(n: number, width: number, height: number, gap = 8, aspect = 16 / 9): { cols: number; rows: number; tileWidth: number } {
  const count = Math.max(1, n);
  if (!(width > 0) || !(height > 0)) return { ...gridShape(count), tileWidth: 0 };
  let best = { cols: 1, rows: count, tileWidth: -1 };
  for (let cols = 1; cols <= count; cols += 1) {
    const rows = Math.ceil(count / cols);
    const w = Math.min((width - (cols - 1) * gap) / cols, ((height - (rows - 1) * gap) / rows) * aspect);
    const empty = cols * rows - count;
    const bestEmpty = best.cols * best.rows - count;
    if (w > best.tileWidth + 0.5 || (Math.abs(w - best.tileWidth) <= 0.5 && empty < bestEmpty)) best = { cols, rows, tileWidth: w };
  }
  return { ...best, tileWidth: Math.max(0, Math.floor(best.tileWidth)) };
}

/** The reactions a call offers, with the word each is read as. */
export const CALL_REACTIONS: { emoji: string; name: string }[] = [
  { emoji: '👍', name: 'Like' },
  { emoji: '❤️', name: 'Love' },
  { emoji: '😂', name: 'Laugh' },
  { emoji: '👏', name: 'Applause' },
  { emoji: '😮', name: 'Surprised' },
];

/** The people with a hand up, first in line first. */
export function raisedHands<T extends Pick<CallParticipant, 'hand'>>(people: T[]): T[] {
  return people.filter((p) => (p.hand ?? 0) > 0).sort((a, b) => (a.hand ?? 0) - (b.hand ?? 0));
}

/** The kinds of Iluisa file a call can share live (the real editor, not a picture of it). */
export type SharedFileKind = 'doc' | 'diagram' | 'board' | 'sheet' | 'kanban' | 'note';

/** An Iluisa file as the share picker and the share stage name it. */
export interface SharedFile {
  /** A stable id (the resource id). */
  id: string;
  kind: SharedFileKind;
  /** The file's name. */
  name: string;
  /** Where it lives, already written ("Projects › Infra"). */
  location?: string;
}

/** The word for a kind of file: "Doc", "Diagram", "Whiteboard", "Sheet", "Kanban board", "Note". */
export function fileKindWord(kind: SharedFileKind): string {
  return ({ doc: 'Doc', diagram: 'Diagram', board: 'Whiteboard', sheet: 'Sheet', kanban: 'Kanban board', note: 'Note' } as Record<SharedFileKind, string>)[kind];
}

/** The grid's columns and rows for `n` tiles: 1×1, 2×1, 2×2, 3×2, 3×3, then four across. */
export function gridShape(n: number): { cols: number; rows: number } {
  const count = Math.max(1, n);
  const cols = count <= 1 ? 1 : count <= 4 ? 2 : count <= 9 ? 3 : 4;
  return { cols, rows: Math.ceil(count / cols) };
}

/**
 * The order tiles take: the spotlighted ones (for everyone, in their order),
 * then the pinned one, then whoever speaks, then the rest as given (so tiles do not reshuffle on every word).
 */
export function tileOrder<T extends { id: string }>(items: T[], pinnedId?: string | null, speakerId?: string | null, spotlightIds: readonly string[] = []): T[] {
  const spot = (p: T) => spotlightIds.indexOf(p.id);
  const rank = (p: T) => (spot(p) >= 0 ? -100 + spot(p) : p.id === pinnedId ? 0 : p.id === speakerId ? 1 : 2);
  return items.map((p, i) => [p, i] as const).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([p]) => p);
}

/** Whether a participant has a picture to draw. */
export function hasVideo(p: Pick<CallParticipant, 'media' | 'attach' | 'cameraOff' | 'isScreen'>): boolean {
  return (p.isScreen || !p.cameraOff) && (!!p.media || !!p.attach);
}
