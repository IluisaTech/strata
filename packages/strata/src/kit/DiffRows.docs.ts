import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'DiffRows',
  components: ['DiffRows'],
  summary: 'What a promote, an apply or an import will change: each row new, edited or removed, with before and after. `formatDiffSummary()` is the one-line count ("2 new · 1 edited") for a button or a confirm.',
  variants: [
    { name: 'change "new"', use: 'Only `after`.' },
    { name: 'change "edited"', use: '`before` struck through, then `after`.' },
    { name: 'change "removed"', use: 'Only `before`, struck through.' },
    { name: 'summary', use: 'Draws the count line above the rows, from `formatDiffSummary(rows)`.' },
  ],
  states: ['New, edited and removed rows', 'No changes', 'Long values wrapping at 390 px'],
  do: [
    'Show the diff before the action that applies it.',
    'Put the count in the action\'s confirm: "Promote 3 changes".',
  ],
  dont: [
    'Colour the whole row; the tag says what changed.',
    'Show unchanged rows; they are the diff\'s noise.',
  ],
  a11y: [
    'Each row\'s tag says New, Edited or Removed in words.',
    'Before and after are `<del>` and `<ins>`, with "from" and "to" for assistive technology.',
  ],
};
