import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'CollabStatusChip',
  components: ['CollabStatusChip'],
  summary: 'Whether edits to a document shared with others are reaching them: "Connected", "Reconnecting…" or "Offline · edits are kept here", drawn as a kit `StatusTag`. `MarkdownEditor` shows it in its toolbar while `collab` is set; a page that edits a shared document elsewhere (a title field, a side panel) places its own.',
  variants: [
    { name: 'CollabStatusChip status="connected"', use: 'Edits reach everyone as they are made.' },
    { name: 'CollabStatusChip status="reconnecting"', use: 'The relay dropped and is being tried again; edits are kept here meanwhile. A halo pings from the dot.' },
    { name: 'CollabStatusChip status="offline"', use: 'No connection; edits are kept here and merge when it is back.' },
  ],
  states: ['Connected', 'Reconnecting (a halo pings from the dot)', 'Offline, edits kept here'],
  do: [
    'Pass the relay’s own state (y-websocket’s `status` event, or your relay’s), mapped to the three values.',
    'Keep one per document, near where it is edited.',
  ],
  dont: [
    'Don’t show it for a document nobody else can edit; there is nothing to connect.',
    'Don’t add a second announcement of the same change; the chip already says it.',
  ],
  a11y: [
    'The chip is a `role="status"` region, a polite live region: a change of state ("Reconnecting…", "Offline · edits are kept here", "Connected") is read once when it happens, without moving the focus or interrupting.',
    'The state is in the words, never in colour alone: the dot is `aria-hidden` and its tone only repeats what the word says; the reconnecting halo is still under reduced motion.',
    'Not focusable and not a control: it reports, it does nothing when pressed.',
    'The `title` (what happens to edits in this state) is a mouse-only hint; the word already says what matters.',
  ],
  guards: ['markdownEditor.collab.test.tsx', 'rich/collab.test.ts'],
};
