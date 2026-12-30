import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'PendingChangesBar',
  components: ['PendingChangesBar'],
  summary: 'The bar that says edits are not applied yet, with Discard and the apply action (variables, settings, network rules). Rows that changed carry the edited mark (`EDITED_ROW_MARK`, or `editedKeys` on `DataTable`).',
  variants: [
    { name: 'primaryLabel', use: 'The verb that applies them: "Apply and restart", "Save".' },
    { name: 'noun', use: 'The thing counted: `[\'variable\', \'variables\']`.' },
    { name: 'busy', use: 'Applying; both buttons wait.' },
    { name: 'error', use: 'The apply failed; one sentence stays in the bar.' },
  ],
  states: ['Nothing pending (renders nothing)', 'One change', 'Several changes', 'Applying', 'Failed with an error'],
  do: [
    'Say what applying does in the button: "Apply and restart" when it restarts.',
    'Mark the edited rows with the violet edge so the count can be found.',
  ],
  dont: [
    'Apply edits silently on blur; the bar is how a person sees what will change.',
    'Hide Discard; every pending change can be dropped.',
  ],
  a11y: [
    'The bar is a region named "Changes not applied"; the count is announced politely as it changes.',
    'An apply error is an alert.',
    'Edited rows also say "Edited" to assistive technology, not only by the violet edge.',
  ],
};
