import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'SharePicker',
  components: ['SharePicker'],
  summary: 'What to share in a call, in one dialog: a screen, window or tab (one action into the browser\'s chooser, with the tab-audio note), or an Iluisa file shared live, from your recent files, a search, or Browse….',
  variants: [
    { name: 'files', use: 'Recent files, or the search results while `query` is set; each row is the kind\'s glyph, the name and where it lives.' },
    { name: 'onBrowse', use: 'A Browse… link to the full file browser for files not in the list.' },
    { name: 'screenDisabledReason', use: 'A browser that cannot share a screen: the action stays, disabled, with the reason.' },
  ],
  states: ['Ready with recent files', 'Loading files', 'No recent files', 'No search results', 'Files failed to load (Try again)', 'Screen sharing unavailable'],
  do: [
    'Own the search: pass `query` and `onQueryChange`, and return the matches in `files`.',
    'Close the dialog and start the share in `onPickFile` or `onShareScreen`.',
    'Offer Browse… so any file the person can open is reachable.',
  ],
  dont: [
    'Split screen, window and tab into three actions; the browser\'s chooser picks which.',
    'List files the person cannot open.',
    'Leave the list empty without saying why (no recent files, or nothing matches).',
  ],
  a11y: [
    'A dialog titled "Share" with two sections, each named by its heading.',
    'Each file is a button named in full: "Share Q3 plan, Doc, in Finance".',
    'Loading and empty are polite statuses; a failure is an alert with Try again.',
  ],
  guards: ['call/meeting.test.tsx', 'call/call.plainCss.test.ts'],
};
