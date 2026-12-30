/**
 * A conversation's timeline: the messages in order, a divider where the day
 * changes ("Today", "Yesterday", "Thu, Nov 12"), and a "New" pill above the
 * first message the reader has not seen. It is the log a screen reader
 * follows (`role="log"`), and the scrolling box the caller keeps pinned to
 * the bottom (the forwarded ref and `onScroll`).
 *
 * The rows are yours (`renderItem`, usually a `MessageRow`); the list says
 * where each one sits (a new day, the first new one), so a row can decide to
 * fold under the one before.
 */
import { forwardRef, Fragment, type ForwardedRef, type ReactElement, type ReactNode, type UIEventHandler } from 'react';
import { formatDate, toDate, type DateInput } from '../dates';

/** Where a row sits in the list, for `renderItem`. */
export interface MessageListContext<T> {
  index: number;
  /** The row before it, if any. */
  prev?: T;
  /** It starts a day (a day divider is drawn above it). */
  newDay: boolean;
  /** It is the first unread row (the "New" pill is drawn above it). */
  isNew: boolean;
}

export interface MessageListProps<T> {
  /** The messages, oldest first. */
  items: T[];
  /** A stable key for a message (its id). */
  getKey: (item: T) => string;
  /** When a message was posted, for the day dividers. */
  getTime: (item: T) => DateInput;
  /** Draws one message. */
  renderItem: (item: T, ctx: MessageListContext<T>) => ReactNode;
  /** Names the log: "Messages in beta-launch". */
  label: string;
  /** The key of the first message the reader has not seen: the "New" pill sits above it. Unset, no pill. */
  newFrom?: string;
  /** The pill's text. Defaults to "New". */
  newLabel?: string;
  /** Above the first message: the start of the conversation, or "Show older messages". */
  head?: ReactNode;
  /** After the last message (a just-sent message's status, an empty line). */
  foot?: ReactNode;
  onScroll?: UIEventHandler<HTMLDivElement>;
  /** Fixes "now" for "Today" and "Yesterday" (tests, snapshots). */
  now?: number;
  className?: string;
}

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** The local calendar day of an instant, as a key ("Sat Nov 14 2026"). */
export function dayKey(value: DateInput): string {
  const d = toDate(value);
  return d ? d.toDateString() : '';
}

/** A day divider's words: "Today", "Yesterday", then the weekday and date (the year only outside this one). */
export function dayLabel(value: DateInput, now: number = Date.now()): string {
  const d = toDate(value);
  if (!d) return '';
  const days = Math.round((startOfDay(new Date(now)) - startOfDay(d)) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return formatDate(d, { weekday: true, noYear: d.getFullYear() === new Date(now).getFullYear() });
}

function MessageListInner<T>(
  { items, getKey, getTime, renderItem, label, newFrom, newLabel = 'New', head, foot, onScroll, now, className = '' }: MessageListProps<T>,
  ref: ForwardedRef<HTMLDivElement>,
) {
  let shownNew = false;
  return (
    <div ref={ref} className={`strata-msglist ${className}`} role="log" aria-label={label} aria-live="polite" onScroll={onScroll} tabIndex={0}>
      {head}
      {items.map((item, index) => {
        const prev = index > 0 ? items[index - 1] : undefined;
        const key = getKey(item);
        const newDay = !prev || dayKey(getTime(prev)) !== dayKey(getTime(item));
        const isNew = !shownNew && newFrom !== undefined && key === newFrom;
        if (isNew) shownNew = true;
        const at = getTime(item);
        return (
          <Fragment key={key}>
            {(newDay || isNew) && (
              <div className="strata-msglist__divider" data-new={isNew || undefined} role="separator"
                aria-label={[newDay ? dayLabel(at, now) : '', isNew ? `${newLabel} messages` : ''].filter(Boolean).join(', ')}>
                {newDay && <time dateTime={toDate(at)?.toISOString()}>{dayLabel(at, now)}</time>}
                {isNew && <span className="strata-msglist__new">{newLabel}</span>}
              </div>
            )}
            {renderItem(item, { index, prev, newDay, isNew })}
          </Fragment>
        );
      })}
      {foot}
    </div>
  );
}

/** A conversation's timeline. See the module comment. */
export const MessageList = forwardRef(MessageListInner) as <T>(
  props: MessageListProps<T> & { ref?: ForwardedRef<HTMLDivElement> },
) => ReactElement;
