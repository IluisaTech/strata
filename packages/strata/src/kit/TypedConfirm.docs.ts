import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'TypedConfirm',
  components: ['TypedConfirm'],
  summary: 'A confirm that needs the thing\'s name typed (delete a launched cluster, isolate an environment). The action stays disabled until the name matches; Enter runs it; a failure stays under the field.',
  variants: [
    { name: 'tone="danger"', use: 'Destroys or cuts something off (default).' },
    { name: 'tone="default"', use: 'Serious but recoverable.' },
    { name: 'busy', use: 'Running; the dialog cannot be closed.' },
    { name: 'error', use: 'The last attempt failed; the typed name stays.' },
  ],
  states: ['Empty field (action disabled)', 'Name typed (action enabled)', 'Running', 'Failed'],
  do: [
    'Say what will happen and what cannot be undone in the body.',
    'Keep it for things other people depend on; most deletes use `confirmDialog`.',
  ],
  dont: [
    'Ask for a name the person cannot see on the page.',
    'Close the dialog on failure.',
  ],
  a11y: [
    'It is the kit `Modal`: focus moves into the dialog, Escape cancels, focus returns to the trigger.',
    'The field is labelled "Type <name> to confirm"; a failure is tied to it as its error.',
  ],
};
