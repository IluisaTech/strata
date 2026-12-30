import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'ReorderList',
  components: ['ReorderList'],
  summary: 'An ordered list a person rearranges: Up and Down buttons, Alt+↑ / Alt+↓ on a focused row, and pinned rows that stay put (production first, the default last). Rows out of their saved place carry the edited edge, for "Save order".',
  variants: [
    { name: 'ReorderItem pinned + pinnedNote', use: 'A row that never moves and that no row crosses, with muted words in place of the buttons.' },
    { name: 'savedOrder', use: 'The saved order by id; rows out of place carry the violet edge.' },
    { name: 'numbered={false}', use: 'No position numbers.' },
  ],
  states: ['Saved order', 'A row moved (edited edge)', 'Pinned first row', 'Pinned last row', 'Disabled while saving'],
  do: [
    'Pair it with `PendingChangesBar` and save the whole order at once.',
    'Say why a pinned row is pinned: "Services and Machines always come first".',
  ],
  dont: [
    'Save on every move.',
    'Use drag and drop alone; the buttons and keys are the contract.',
  ],
  a11y: [
    'The list is an ordered list named by `label`; each movable row is focusable and named "ci, 2 of 4".',
    'Alt+↑ and Alt+↓ move the focused row and keep focus on it (`aria-keyshortcuts`).',
    'The buttons are named "Move ci up" and are disabled at an end or beside a pinned row.',
    'Each move is announced politely: "ci, moved to 2 of 4".',
  ],
};
