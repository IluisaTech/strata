/**
 * `LinkRow`: one linked item on one line, for the dense lists an app already
 * has the facts for (blockers, sub-tasks, a task's links, due-outs).
 *
 *   <LinkRow href="/board?task=42" icon={<CheckSquare />} title="Ship the importer" meta={['Task', 'Due Fri']}
 *     status={{ state: 'running', label: 'In progress' }} onRemove={() => unlink(42)} />
 *   <LinkRow href={`/board?task=${t.id}`} onOpen={() => openPanel(t.id)} title={t.title} />
 *
 * The parts sit where a resource card puts them: the icon, the title in ink
 * (no accent, no underline until hover), muted facts joined by " · ", then the
 * status (a dot and its word) at the end. The icon, title and facts are one
 * target: a link (`href`, through the kit's router link), a button
 * (`onOpen`), or both, where a plain click opens in place and a modified or
 * middle click still follows the address. The remove button is a sibling of
 * the target, never inside it, so it is its own Tab stop and a click on it
 * never opens the row. With neither `href` nor `onOpen` the row is text.
 *
 * The styles are plain CSS (`LinkRow.css`, classes `strata-link-row*`).
 */
import type { MouseEvent, ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from './Button';
import { useKit } from './KitProvider';
import { StatusDot } from './StatusTag';
import type { StatusState } from './status';
import type { Tone } from './Surfaces';

export interface LinkRowStatus {
  /** A kit state; the dot takes its tone. */
  state?: StatusState;
  /** A tone, when there is no state. `state` wins. */
  tone?: Tone;
  /** The word beside the dot: the dot never says the state alone. */
  label: string;
}

export interface LinkRowProps {
  /** What it is: the row's title, in ink. */
  title: string;
  /** A glyph for its kind (lucide, 16 px). Decorative. */
  icon?: ReactNode;
  /** Muted facts after the title ("Task", "Due Fri"), joined by " · ". Empty ones are dropped. */
  meta?: readonly (string | null | undefined | false)[];
  /** Its state, at the end of the row. */
  status?: LinkRowStatus;
  /** Opens a path in the app (the kit's router link). */
  href?: string;
  /** Opens it in place (a panel). With `href` too, a plain click calls this and a modified click follows `href`. */
  onOpen?: () => void;
  /** Draws a remove button after the row. */
  onRemove?: () => void;
  /** The remove button's name. Default "Remove {title}". */
  removeLabel?: string;
  /** Quieter title: an item you cannot see or that has gone. */
  muted?: boolean;
  className?: string;
}

/** A click the browser means for a new tab or window. */
const modified = (e: MouseEvent) => e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;

export function LinkRow({ title, icon, meta, status, href, onOpen, onRemove, removeLabel, muted = false, className = '' }: LinkRowProps) {
  const { Link } = useKit();
  const words = (meta ?? []).filter((w): w is string => typeof w === 'string' && w.trim() !== '');
  const body = (
    <>
      {icon != null && <span className="strata-link-row__icon" aria-hidden="true">{icon}</span>}
      <span className="strata-link-row__title">{title}</span>
      {words.length > 0 && <span className="strata-link-row__meta">{words.join(' · ')}</span>}
    </>
  );
  let target: ReactNode;
  if (href != null) {
    target = (
      <Link
        to={href}
        className="strata-link-row__target"
        onClick={onOpen ? (e: MouseEvent<HTMLAnchorElement>) => { if (modified(e)) return; e.preventDefault(); onOpen(); } : undefined}
      >
        {body}
      </Link>
    );
  } else if (onOpen) {
    target = <button type="button" className="strata-link-row__target" onClick={onOpen}>{body}</button>;
  } else {
    target = <span className="strata-link-row__target" data-static="">{body}</span>;
  }
  return (
    <div className={`strata-link-row ${className}`.trim()} data-muted={muted ? '' : undefined}>
      {target}
      {status && (
        <span className="strata-link-row__status">
          <StatusDot state={status.state} tone={status.tone} />
          <span>{status.label}</span>
        </span>
      )}
      {onRemove && (
        <Button variant="ghost" size="icon-sm" className="strata-link-row__remove" aria-label={removeLabel ?? `Remove ${title}`} onClick={onRemove}>
          <X aria-hidden="true" size={14} />
        </Button>
      )}
    </div>
  );
}
