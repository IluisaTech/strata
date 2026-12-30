/**
 * `ShareAccessCard`: what fills the stage when a shared file can't be shown.
 * The file's glyph and name stay, so you know what was shared.
 *
 *  - `no-access`: you can't open it. "You don't have access to Q3 plan",
 *    with Request access.
 *  - `requested`: you asked; the presenter is told and can share it.
 *  - `removed`: the file was deleted or moved somewhere you can't see.
 *  - `presenter-lost-access`: the presenter can no longer open it, so the
 *    share stopped for everyone.
 *  - `ended`: the presenter stopped sharing; Open file if you can.
 */
import { Button } from '../Button';
import { FileKindIcon } from './parts';
import { fileKindWord, type SharedFile } from './model';

export type ShareAccessState = 'no-access' | 'requested' | 'removed' | 'presenter-lost-access' | 'ended';

export interface ShareAccessCardProps {
  state: ShareAccessState;
  /** The shared file. */
  file: SharedFile;
  /** Who shared it. */
  presenterName?: string;
  /** `no-access`: asks the presenter for access. */
  onRequestAccess?: () => void;
  /** `no-access`: the request is being sent. */
  requesting?: boolean;
  /** `ended`: opens the file on its own (when you can). */
  onOpen?: () => void;
  className?: string;
}

/** A shared file that can't be shown. See the module comment. */
export function ShareAccessCard({ state, file, presenterName, onRequestAccess, requesting = false, onOpen, className = '' }: ShareAccessCardProps) {
  const who = presenterName ?? 'The presenter';
  const [text, detail] = state === 'no-access' ? [`You don't have access to ${file.name}`, `${who} can share it with you.`]
    : state === 'requested' ? ['Access requested', `${who} has been asked to share ${file.name} with you.`]
    : state === 'removed' ? [`${file.name} was moved or deleted`, "It's no longer where it was shared from, so it can't be shown."]
    : state === 'presenter-lost-access' ? ['Sharing stopped', `${who} can no longer open ${file.name}.`]
    : ['Sharing ended', `${who} stopped sharing ${file.name}.`];
  return (
    <div className={`strata-call-access ${className}`.trim()} data-state={state}>
      <span className="strata-call-access__icon"><FileKindIcon kind={file.kind} className="h-5 w-5" /></span>
      <p className="strata-call-access__kind">{fileKindWord(file.kind)}</p>
      <div className="strata-call-access__line" role="status">
        <p className="strata-call-access__text">{text}</p>
        <p className="strata-call-access__detail">{detail}</p>
      </div>
      {state === 'no-access' && onRequestAccess && <Button variant="primary" onClick={onRequestAccess} busy={requesting}>Request access</Button>}
      {state === 'ended' && onOpen && <Button variant="secondary" onClick={onOpen}>Open file</Button>}
    </div>
  );
}
