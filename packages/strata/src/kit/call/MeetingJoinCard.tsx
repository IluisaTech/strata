/**
 * `MeetingJoinCard`: the pre-join card for a scheduled meeting. It is
 * `PreJoinCard` with the meeting's facts written for you: the title, when it
 * is ("Today 10:00–10:30 · starts in 12 min", "Started 5 min ago", "Ended
 * at 10:30"), who organized it, and Join now. Joining early is allowed (the
 * meeting opens when the first person joins), and an ended meeting can still
 * be joined while anyone is in it.
 */
import { Avatar } from '../Avatar';
import { PreJoinCard, type PreJoinCardProps } from './PreJoinCard';

/** The meeting's facts. */
export interface ScheduledMeeting {
  title: string;
  /** When it starts. */
  start: number | string | Date;
  /** When it ends. */
  end?: number | string | Date;
  /** Who organized it. */
  organizer?: { id: string; name: string; image?: string };
}

export interface MeetingJoinCardProps extends Omit<PreJoinCardProps, 'title' | 'when' | 'details' | 'joinLabel'> {
  meeting: ScheduledMeeting;
  /** Now, in ms: the "starts in" clock is written against it. Defaults to the time of the render. */
  now?: number;
}

const ms = (t: number | string | Date) => (t instanceof Date ? t.getTime() : typeof t === 'number' ? t : new Date(t).getTime());
const hm = (t: number) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();
const span = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`);

/** When a meeting is, against now: "Today 10:00–10:30 · starts in 12 min", "Started 5 min ago", "Ended at 10:30". */
export function meetingWhen(meeting: Pick<ScheduledMeeting, 'start' | 'end'>, now: number): string {
  const start = ms(meeting.start);
  const end = meeting.end != null ? ms(meeting.end) : undefined;
  const day = sameDay(start, now) ? 'Today' : sameDay(start, now + 86_400_000) ? 'Tomorrow'
    : new Date(start).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  const range = `${day} ${hm(start)}${end ? `–${hm(end)}` : ''}`;
  if (end != null && now >= end) return `${range} · ended at ${hm(end)}`;
  if (now >= start) {
    const min = Math.floor((now - start) / 60_000);
    return `${range} · ${min < 1 ? 'started just now' : `started ${span(min)} ago`}`;
  }
  const min = Math.ceil((start - now) / 60_000);
  return min <= 60 * 12 ? `${range} · starts in ${span(min)}` : range;
}

/** The scheduled meeting's pre-join card. See the module comment. */
export function MeetingJoinCard({ meeting, now, ...rest }: MeetingJoinCardProps) {
  const at = now ?? Date.now();
  const details = meeting.organizer
    ? (
      <p className="strata-call-meeting__organizer">
        <Avatar person={meeting.organizer} size="sm" />
        <span>{`Organized by ${meeting.organizer.name}`}</span>
      </p>
    )
    : undefined;
  return <PreJoinCard {...rest} title={meeting.title} when={meetingWhen(meeting, at)} details={details} joinLabel="Join now" />;
}
