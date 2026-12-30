import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'TransferProgress',
  components: ['TransferProgress', 'useTransferProgress', 'formatTransferBytes'],
  summary: 'An upload in flight: the bytes sent and how fast, then the wait while the server stores it. Fed by `useTransferProgress`, whose `handlers` go straight into the upload call; renders nothing without a state.',
  variants: [
    { name: 'phase="uploading", total > 0', use: 'A determinate bar and "Uploading report.csv: 42.1 MB of 150.0 MB · 3.2 MB/s".' },
    { name: 'phase="uploading", total 0', use: 'An indeterminate bar, for an upload path that reports no bytes.' },
    { name: 'phase="storing"', use: 'An indeterminate bar and "Saving to storage…" while the server writes the file.' },
    { name: 'name', use: 'The file\'s name, used in the sentence and in the bar\'s accessible name.' },
  ],
  states: ['idle (renders nothing)', 'uploading, determinate', 'uploading, indeterminate', 'storing'],
  do: [
    'Mount it unconditionally beside the form and pass `state` from `useTransferProgress`.',
    'Call `reset` when the upload has answered.',
    'Render whatever follows the upload (an import\'s steps) after it, yourself.',
  ],
  dont: [
    'Show a bar for the storing phase; nothing reports how far it has got.',
    'Write your own byte sentence; `transferSentence` and `formatTransferBytes` are the one spelling.',
  ],
  a11y: [
    'The bar is a native `<progress>` named "Upload of <name>" (or "Upload progress") with the full sentence as `aria-valuetext`.',
    'A visually hidden `role="status"` announces the phase once ("Uploading report.csv", then "Saving to storage"); the byte count is not read on every event.',
  ],
};
