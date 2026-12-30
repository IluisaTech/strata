import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'PersonFilter',
  components: ['PersonFilter'],
  summary: 'A filter chip for one person ("From: anyone"), beside the other chips of a search or list filter. It opens a small people search; "Anyone" clears it.',
  variants: [
    { name: 'PersonFilter value={null}', use: 'No filter: the chip reads "From: anyone".' },
    { name: 'PersonFilter value={person}', use: 'Filtered: the chip shows the face and name, takes the selected fill, and gets a clear button beside it.' },
    { name: 'PersonFilter search', use: 'Asked on each change of the text with an `AbortSignal`; an empty text asks for suggestions.' },
  ],
  states: ['Anyone', 'Chosen', 'Open (suggestions)', 'Searching', 'No people found', 'Search failed', 'Disabled'],
  do: [
    'Put it in the row with the other filter chips.',
    'Return recent people for an empty text, so most picks need no typing.',
  ],
  dont: [
    'Use it as a form field: a form takes a SearchSelect.',
    'Filter by several people with it: it is one person.',
  ],
  a11y: [
    'The chip is a button that reads its state ("From: Lee Wong") and opens a non-modal dialog.',
    'The search is a combobox over a listbox: arrows move, Enter picks, Escape closes back onto the chip.',
    'Clear is its own Tab stop, named "Clear {label}"; the result count and failures are said in a polite status.',
  ],
  guards: ['PersonFilter.test.tsx'],
};
