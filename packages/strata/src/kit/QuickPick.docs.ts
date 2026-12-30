import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'QuickPick',
  components: ['QuickPick'],
  summary: 'Pick one value from one typed list in a modal box: a card\'s assignee, a task\'s board, a branch. The command palette\'s engine with one source, no group heading, and the current value marked.',
  variants: [
    { name: 'QuickPick items={list}', use: 'A list you already hold, filtered as the reader types.' },
    { name: 'QuickPick items={search}', use: 'A search of your own (sync or async); honour the `AbortSignal`.' },
    { name: 'QuickPick value', use: 'The current value: marked "Current" with a tick, and the active row when the box opens.' },
  ],
  states: ['Open, current value active', 'Filtered', 'Searching', 'No results', 'A row that cannot be picked (disabledReason)'],
  do: [
    'Name what is picked with `label` ("Assignee").',
    'Pass `value` so the reader sees what it is now.',
  ],
  dont: [
    'Use it to go somewhere: that is the command palette.',
    'Mix kinds in one pick: one list, one kind.',
  ],
  a11y: [
    'A modal dialog named by `label`; focus returns to the opener on close.',
    'The box is a combobox over a listbox; the current row has `aria-current` and is described as "Current".',
    'Keys: arrows move, Enter picks, Escape clears then closes.',
  ],
  guards: ['QuickPick.test.tsx'],
};
