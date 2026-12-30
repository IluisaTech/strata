import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'List',
  components: ['List'],
  summary: 'Records as rows with one action each: lead, title, meta, action. Presets fill the lead for attention, checks, diffs and feeds; it can group and reorder.',
  variants: [
    { name: 'preset="attention"', use: 'What needs the reader, worst first: a tone dot.' },
    { name: 'preset="checks"', use: 'Steps that pass, fail, are waived or under way.' },
    { name: 'preset="diff"', use: 'What a change does: + ~ − with the title in mono.' },
    { name: 'preset="feed"', use: 'Who did what, when: an initial and the time.' },
    { name: 'grouped', use: 'Rows under their `group` heading, in first-seen order.' },
    { name: 'reorderable', use: 'Up and down buttons; `onReorder` gets the new order.' },
    { name: 'state', use: 'Placeholder rows, and the empty, error and denied messages in the frame.' },
  ],
  states: ['ready', 'loading (lead dot, title and meta bars)', 'refreshing', 'stale', 'empty', 'error', 'denied', 'grouped', 'reorderable'],
  do: [
    'Give every row at most one action.',
    'Name the list with `label`; it is the list\'s accessible name.',
    'Use `href` for a row that opens something.',
  ],
  dont: [
    'Use it to compare records across fields; that is a `DataTable`.',
    'Build a local inbox or feed row; pick the preset.',
  ],
  a11y: [
    'A `ul` named by `label`; each preset\'s mark is read as a word ("Failed:") before the title.',
    'Reorder buttons are named "Move <title> up/down" and disabled at the ends.',
    'Owning its state, it sets `aria-busy` and renders one visually hidden status; placeholder rows are inert.',
  ],
};
