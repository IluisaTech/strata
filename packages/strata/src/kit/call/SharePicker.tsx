/**
 * `SharePicker`: what to share in a call, in one dialog.
 *
 *  - **Screen, window or tab**: one action. The browser's own chooser picks
 *    which; a line says to tick "Share tab audio" there to share a tab's
 *    sound.
 *  - **Iluisa files**: a search, your recent files (the kind's glyph, the
 *    name, where it lives), and Browse… for the file browser. A file is
 *    shared live: everyone sees the real editor, not a picture of it.
 *
 * The files list has four states besides its rows: `loading`, `error` (with
 * Try again), no recent files, and nothing matching the search. The app owns
 * the search (`query`, `onQueryChange`) and the list it returns.
 */
import { useId } from 'react';
import { MonitorUp, Search } from 'lucide-react';
import { Button } from '../Button';
import { Dialog } from '../Dialog';
import { Input } from '../Field';
import { SkeletonBar } from '../state';
import { FileKindIcon } from './parts';
import { fileKindWord, type SharedFile } from './model';

export type SharePickerFilesState = 'ready' | 'loading' | 'error';

export interface SharePickerProps {
  open: boolean;
  onClose: () => void;
  /** Opens the browser's screen chooser. */
  onShareScreen?: () => void;
  /** Why the screen can't be shared here ("Your browser can't share a screen"); the action stays, disabled. */
  screenDisabledReason?: string;
  /** Recent files, or the search's results while `query` is set. */
  files?: SharedFile[];
  /** Default `ready`. */
  filesState?: SharePickerFilesState;
  /** `error`: what went wrong. */
  filesError?: string;
  /** `error`: loads the list again. */
  onRetry?: () => void;
  /** The search text. Without `onQueryChange` there is no search. */
  query?: string;
  onQueryChange?: (query: string) => void;
  /** Shares a file live. */
  onPickFile?: (file: SharedFile) => void;
  /** Opens the file browser. */
  onBrowse?: () => void;
  /** The files section's heading. Default "Iluisa files". */
  filesTitle?: string;
}

/** What to share in a call. See the module comment. */
export function SharePicker({
  open, onClose, onShareScreen, screenDisabledReason, files = [], filesState = 'ready', filesError, onRetry, query = '', onQueryChange, onPickFile, onBrowse, filesTitle = 'Iluisa files',
}: SharePickerProps) {
  const searching = !!query.trim();
  const uid = useId();
  return (
    <Dialog open={open} onClose={onClose} title="Share" size="md">
      <div className="strata-call-pick">
        <section className="strata-call-pick__section" aria-labelledby={`${uid}-screen`}>
          <h3 className="strata-call-pick__title" id={`${uid}-screen`}>Screen, window or tab</h3>
          <Button variant="secondary" onClick={onShareScreen} disabled={!onShareScreen || !!screenDisabledReason} disabledReason={screenDisabledReason}
            icon={<MonitorUp aria-hidden className="h-4 w-4" />}>Share a screen, window or tab</Button>
          <p className="strata-call-pick__note">To share a tab's sound, tick "Share tab audio" in the browser's chooser.</p>
        </section>
        <section className="strata-call-pick__section" aria-labelledby={`${uid}-files`}>
          <div className="strata-call-pick__head">
            <h3 className="strata-call-pick__title" id={`${uid}-files`}>{filesTitle}</h3>
            {onBrowse && <Button variant="link" size="sm" onClick={onBrowse}>Browse…</Button>}
          </div>
          {onQueryChange && (
            <Input value={query} onChange={(e) => onQueryChange(e.target.value)} type="search" aria-label="Search files" placeholder="Search files"
              prefix={<Search aria-hidden className="h-4 w-4" />} />
          )}
          <p className="strata-call-pick__note">Everyone sees the file live, in its editor.</p>
          {filesState === 'loading' && (
            <div className="strata-call-pick__wait" role="status" aria-busy>
              <span className="sr-only">Loading files</span>
              <SkeletonBar className="w-48" /><SkeletonBar className="w-40" /><SkeletonBar className="w-40" />
            </div>
          )}
          {filesState === 'error' && (
            <div className="strata-call-pick__empty" role="alert">
              <p>{filesError ?? "Your files didn't load."}</p>
              {onRetry && <Button variant="secondary" size="sm" onClick={onRetry}>Try again</Button>}
            </div>
          )}
          {filesState === 'ready' && files.length === 0 && (
            <p className="strata-call-pick__empty" role="status">
              {searching ? `No files match "${query.trim()}"` : 'No recent files. Search, or browse your files.'}
            </p>
          )}
          {filesState === 'ready' && files.length > 0 && (
            <ul className="strata-call-pick__list" aria-label={searching ? 'Matching files' : 'Recent files'}>
              {files.map((f) => (
                <li key={f.id}>
                  <Button variant="ghost" onClick={() => onPickFile?.(f)} className="strata-call-pick__file"
                    aria-label={`Share ${f.name}, ${fileKindWord(f.kind)}${f.location ? `, in ${f.location}` : ''}`}>
                    <FileKindIcon kind={f.kind} />
                    <span className="strata-call-pick__name">{f.name}</span>
                    <span className="strata-call-pick__where">{f.location ? `${fileKindWord(f.kind)} · ${f.location}` : fileKindWord(f.kind)}</span>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Dialog>
  );
}
