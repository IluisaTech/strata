/**
 * One message in a conversation: who, when, the words, and what hangs under
 * them (files, cards, reactions, replies), with a toolbar that shows on hover
 * and focus. Messages from the same author a moment apart fold under the
 * first (`compact`): the name and avatar go, the time moves into the gutter
 * and shows on hover, and a screen reader still hears who wrote it.
 *
 * It draws the row, not the message: the body is yours (the kit `Markdown`,
 * an editor while editing), so the row never pulls a Markdown engine into a
 * page that does not need one.
 */
import type { ReactNode } from 'react';
import { Timestamp } from '../Timestamp';
import type { DateInput } from '../dates';

export interface MessageRowAuthor {
  /** The author's name, written in the row's head and read in every row (compact ones too). */
  name: string;
  /** The author's picture: an `Avatar` (`size="lg"`), or an agent's avatar with its person. */
  avatar?: ReactNode;
}

export interface MessageRowProps {
  /** Who wrote it. */
  author: MessageRowAuthor;
  /** When it was posted. */
  time: DateInput;
  /** The message: usually `<Markdown density="compact">`, or an editor while editing. */
  children?: ReactNode;
  /** Beside the name: a short tag such as "AI agent". */
  badge?: ReactNode;
  /** After the badge, before the time: "for Lee Wong". */
  meta?: ReactNode;
  /** Folded under the previous message by the same author: no name or avatar, the time in the gutter on hover. */
  compact?: boolean;
  /** Highlighted: the message a link or a search hit opened, or the root of the open thread. */
  active?: boolean;
  /** The message was removed: its place stays with this sentence ("This message was removed."), under the author line unless compact. */
  removed?: ReactNode;
  /** Writes "(edited)" after the body. */
  edited?: boolean;
  /**
   * Where a message you just wrote stands: `sending` draws it dimmed while the
   * server has not answered; `failed` marks it and shows `status` under it.
   * Omitted for a posted message.
   */
  state?: 'sending' | 'failed';
  /** Under a `sending` or `failed` row: "Not sent" with Retry and Delete, or "Sending…". */
  status?: ReactNode;
  /** Under the body: files, link cards, a `ReactionBar`, the replies line. */
  footer?: ReactNode;
  /** The actions toolbar (react, reply, more). Shown on hover, on focus inside the row, and while `active`. */
  tools?: ReactNode;
  /** Names the toolbar. Defaults to "Message actions". */
  toolsLabel?: string;
  /** Stamped as `data-message-id`, so a link can scroll to the row. */
  messageId?: string;
  /** Fixes "now" for the time (tests, snapshots). */
  now?: number;
  className?: string;
}

/** A message row. See the module comment. */
export function MessageRow({
  author, time, children, badge, meta, compact = false, active = false, removed, edited = false,
  footer, tools, toolsLabel = 'Message actions', messageId, now, className = '', state, status,
}: MessageRowProps) {
  return (
    <div
      className={`strata-msg relative ${className}`}
      data-compact={compact || undefined}
      data-active={active || undefined}
      data-message-id={messageId}
      data-state={state}
      aria-busy={state === 'sending' || undefined}
    >
      {compact ? (
        <div className="strata-msg__gutter strata-msg__gutter--time">
          {!removed && <Timestamp value={time} format="time" now={now} />}
        </div>
      ) : (
        <div className="strata-msg__gutter">{author.avatar}</div>
      )}
      <div className="strata-msg__body">
        {removed ? (
          <>
            {/* Not compact, the author line stays, so the sentence never reads as part of the run above. */}
            {compact ? <span className="sr-only">{author.name}</span> : (
              <div className="strata-msg__head">
                <span className="strata-msg__author">{author.name}</span>
                <Timestamp value={time} format="time" now={now} className="strata-msg__time" />
              </div>
            )}
            <div className="strata-msg__removed">{removed}</div>
          </>
        ) : (
          <>
            {compact ? (
              <span className="sr-only">{author.name}</span>
            ) : (
              <div className="strata-msg__head">
                <span className="strata-msg__author">{author.name}</span>
                {badge != null && badge !== false && <span className="strata-msg__badge">{badge}</span>}
                {meta != null && meta !== false && <span className="strata-msg__meta">{meta}</span>}
                <Timestamp value={time} format="time" now={now} className="strata-msg__time" />
              </div>
            )}
            <div className="strata-msg__text" data-edited={edited || undefined}>
              {children}
              {edited && <span className="strata-msg__edited">(edited)</span>}
            </div>
          </>
        )}
        {footer}
        {state && status != null && status !== false && (
          <div className="strata-msg__status" data-state={state} role={state === 'failed' ? 'alert' : 'status'}>{status}</div>
        )}
      </div>
      {tools != null && tools !== false && !removed && !state && (
        <div className="strata-msg__tools" role="toolbar" aria-label={toolsLabel}>{tools}</div>
      )}
    </div>
  );
}
