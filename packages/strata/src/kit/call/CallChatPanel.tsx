/**
 * `CallChatPanel`: the call's chat as a side panel. The header (Chat, the
 * close button), the messages, and the composer at the foot. It is a shell:
 * the app mounts its own message list (the kit's chat thread) and composer in
 * the slots, so the call's chat is the meeting's channel and outlives it.
 *
 *  - `ready`: the messages and the composer.
 *  - `loading`: placeholder rows while the chat opens.
 *  - `empty`: "No messages yet" and the composer.
 *  - `error`: the chat could not open, with Try again; no composer.
 */
import type { ReactNode } from 'react';
import { Button } from '../Button';
import { SkeletonBar } from '../state';
import { CallSideShell } from './parts';

export type CallChatState = 'ready' | 'loading' | 'empty' | 'error';

export interface CallChatPanelProps {
  /** The message list. */
  messages?: ReactNode;
  /** The composer. */
  composer?: ReactNode;
  /** Default `ready`. */
  state?: CallChatState;
  /** `error`: what went wrong. */
  error?: string;
  /** `error`: opens the chat again. */
  onRetry?: () => void;
  /** Closes the panel. */
  onClose?: () => void;
  /** The panel's title. Default "Chat". */
  title?: string;
  className?: string;
}

/** The call's chat panel. See the module comment. */
export function CallChatPanel({ messages, composer, state = 'ready', error, onRetry, onClose, title = 'Chat', className = '' }: CallChatPanelProps) {
  return (
    <CallSideShell title={title} onClose={onClose} className={`strata-call-chat ${className}`.trim()} foot={state === 'error' ? undefined : composer}>
      <div className="strata-call-chat__list" data-state={state} aria-busy={state === 'loading' || undefined}>
        {state === 'loading' && (
          <div className="strata-call-chat__wait" role="status">
            <span className="sr-only">Opening the chat</span>
            <SkeletonBar className="w-24" /><SkeletonBar className="w-48" /><SkeletonBar className="w-40" />
          </div>
        )}
        {state === 'empty' && <p className="strata-call-chat__note">No messages yet</p>}
        {state === 'error' && (
          <div className="strata-call-chat__note" role="alert">
            <p>{error ?? "The chat didn't open."}</p>
            {onRetry && <Button variant="secondary" size="sm" onClick={onRetry}>Try again</Button>}
          </div>
        )}
        {state === 'ready' && messages}
      </div>
    </CallSideShell>
  );
}
