/**
 * `SourceTile`: one place data can come from, in the "Add data" picker's grid
 * (Upload files, OneDrive & SharePoint, Outlook mail, a connection, a table).
 *
 *   <SourceTileGrid label="From where?">
 *     <SourceTile name="Upload files" icon={<UploadCloud />} onSelect={() => go('upload')} />
 *     <SourceTile name="Outlook mail" icon={<Mail />} state="connected" statusLabel="Connected as dana@example.com" onSelect={…} />
 *     <SourceTile name="Gmail" icon={<Mail />} state="ask-admin" onSelect={…} />
 *     <SourceTile name="Google Drive" icon={<HardDrive />} state="coming-soon" />
 *   </SourceTileGrid>
 *
 * The tile is one button: the glyph, the name, and the source's state for
 * this person at the bottom. The state says what a pick does next, so it is
 * never a fake: `connect` and `sign-in` lead to that step, `ask-admin` to the
 * request for the org's admin (`set-up` when the person is that admin),
 * `connected` straight to the pick. `coming-soon` keeps its place, says so
 * and does nothing (it is `aria-disabled`, still focusable, so the reason is
 * read). `checking` is the state while it is being read; `error` says the
 * check failed and a pick retries it.
 *
 * The accent is never used: a picked tile takes the ink border, and green is
 * only the connected dot (a status).
 *
 * The styles are plain CSS (`SourceTile.css`, classes `strata-source-tile*`).
 */
import { useId, type ReactNode } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { StatusDot } from './StatusTag';

/** The source's state for this person: what a pick does next. */
export type SourceTileState = 'ready' | 'connected' | 'connect' | 'sign-in' | 'ask-admin' | 'set-up' | 'coming-soon' | 'checking' | 'error';

export interface SourceTileProps {
  /** The source, in sentence case ("Outlook mail"). */
  name: string;
  /** Its glyph or mark (lucide, or `BrandMark`), drawn at 20 px. Decorative. */
  icon?: ReactNode;
  /** Default `ready` (always available, as Upload is). */
  state?: SourceTileState;
  /** Better words for the state, for this tile ("Connected as dana@example.com"). */
  statusLabel?: string;
  /** One short muted fact under the name ("3 connections"). Not an explanation: the docs carry that. */
  meta?: string;
  /** Marks the picked tile (`aria-pressed`). Leave unset on a tile that opens the next step directly. */
  selected?: boolean;
  /** The pick. Not called while `coming-soon` or `checking`. */
  onSelect?: () => void;
  /** Why it cannot be picked, read on focus. `coming-soon` defaults to "Not available yet". */
  reason?: string;
  className?: string;
}

const WORDS: Record<SourceTileState, string> = {
  ready: '',
  connected: 'Connected',
  connect: 'Connect',
  'sign-in': 'Sign in',
  'ask-admin': 'Ask your admin',
  'set-up': 'Set up for your org',
  'coming-soon': 'Coming soon',
  checking: 'Checking…',
  error: 'Could not check. Try again',
};

/** States a pick leads on from (an action word with an arrow). */
const ACTION: SourceTileState[] = ['connect', 'sign-in', 'ask-admin', 'set-up'];

export function SourceTile({ name, icon, state = 'ready', statusLabel, meta, selected, onSelect, reason, className = '' }: SourceTileProps) {
  const reasonId = useId();
  const off = state === 'coming-soon' || state === 'checking';
  const why = state === 'coming-soon' ? (reason ?? 'Not available yet') : reason;
  const words = statusLabel ?? WORDS[state];
  return (
    <button
      type="button"
      className={`strata-source-tile ${className}`.trim()}
      data-state={state}
      data-selected={selected || undefined}
      aria-pressed={selected === undefined ? undefined : selected}
      aria-disabled={off || undefined}
      aria-busy={state === 'checking' || undefined}
      aria-describedby={why && off ? reasonId : undefined}
      onClick={() => { if (!off) onSelect?.(); }}
    >
      <span className="strata-source-tile__head">
        {icon != null && <span className="strata-source-tile__icon" aria-hidden="true">{icon}</span>}
        <span className="strata-source-tile__name">{name}</span>
      </span>
      {meta && <span className="strata-source-tile__meta">{meta}</span>}
      {words && (
        <span className="strata-source-tile__status">
          {state === 'connected' && <StatusDot state="connected" />}
          {state === 'error' && <StatusDot state="failed" />}
          {state === 'checking' && <Loader2 aria-hidden="true" className="strata-source-tile__spin" />}
          <span>{words}</span>
          {ACTION.includes(state) && <ArrowRight aria-hidden="true" className="strata-source-tile__arrow" />}
        </span>
      )}
      {why && off && <span id={reasonId} className="strata-source-tile__sr">{why}</span>}
    </button>
  );
}

/** The grid of tiles: a named group, columns as wide as the room allows (at least 12rem each). */
export function SourceTileGrid({ label, children, className = '' }: {
  /** The group's name ("From where?"), read when focus enters it. */
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return <div role="group" aria-label={label} className={`strata-source-grid ${className}`.trim()}>{children}</div>;
}
