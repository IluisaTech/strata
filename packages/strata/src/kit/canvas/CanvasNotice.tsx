/**
 * The board's place-holder: what stands where the canvas would be when it cannot be drawn yet (opening,
 * reconnecting) or at all (no access, in the trash, gone). A small centred card on the board's dotted paper, so
 * the page keeps its shape and the reader sees one sentence, the reason, and what to do next.
 *
 * FigJam and Miro both draw these on an empty board rather than a blank page, with the next step as a button
 * ("Request access", "Restore"); tldraw's "not found" page is the same card.
 */
import type { ReactNode } from 'react';

export interface CanvasNoticeProps {
  /** One sentence: what happened ("You don't have access to this board"). */
  title: ReactNode;
  /** The reason or who can fix it, when the title does not carry it. */
  description?: ReactNode;
  /** An icon (16–20 px) above the title. Replaced by a spinner while `busy`. */
  icon?: ReactNode;
  /** The next step: one primary button, at most one more. */
  actions?: ReactNode;
  /** Opening or reconnecting: shows a spinner and marks the region busy. */
  busy?: boolean;
  /** `danger` tints the icon for a failure; `neutral` (default) for everything else. */
  tone?: 'neutral' | 'danger';
  className?: string;
}

export function CanvasNotice({ title, description, icon, actions, busy = false, tone = 'neutral', className }: CanvasNoticeProps) {
  return (
    <div className={`strata-canvas-notice${className ? ` ${className}` : ''}`} aria-busy={busy || undefined}>
      <div className="strata-canvas-notice__card" role={busy ? 'status' : undefined} data-tone={tone}>
        {busy ? <span className="strata-canvas-notice__spinner" aria-hidden="true" /> : icon ? <span className="strata-canvas-notice__icon" aria-hidden="true">{icon}</span> : null}
        <p className="strata-canvas-notice__title">{title}</p>
        {description ? <p className="strata-canvas-notice__body">{description}</p> : null}
        {actions ? <div className="strata-canvas-notice__actions">{actions}</div> : null}
      </div>
    </div>
  );
}
