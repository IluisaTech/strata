/**
 * Editing with others, the parts a page shows: the relay's state as a kit status tag ("Connected",
 * "Reconnecting…", "Offline · edits are kept here"). The others' carets are drawn in the text (`collab.ts`), and
 * who is in which section in the outline.
 */
import { StatusTag } from '../StatusTag';
import type { CollabStatus } from './collabTypes';

const WORDS: Record<CollabStatus, { state: 'connected' | 'syncing' | 'disconnected'; label: string; title: string }> = {
  connected: { state: 'connected', label: 'Connected', title: 'Edits reach everyone in the document as you make them' },
  reconnecting: { state: 'syncing', label: 'Reconnecting…', title: 'Edits are kept here and sent when the connection is back' },
  offline: { state: 'disconnected', label: 'Offline · edits are kept here', title: 'Edits are kept here and merge with everyone else’s when you are back online' },
};

/** The relay's state for a document edited with others. Announced politely when it changes. */
export function CollabStatusChip({ status, className }: { status: CollabStatus; className?: string }) {
  const w = WORDS[status];
  return (
    <span role="status" className={className}>
      <StatusTag state={w.state} label={w.label} title={w.title} spinning={status === 'reconnecting'} />
    </span>
  );
}
