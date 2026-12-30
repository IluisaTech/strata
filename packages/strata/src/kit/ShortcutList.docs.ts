import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'ShortcutList',
  components: ['ShortcutList'],
  summary: 'The body of a "Keyboard shortcuts" sheet: groups of shortcuts, each a description and its keys, in two columns where there is room.',
  variants: [
    { name: 'ShortcutList groups', use: 'Default. Inside a `Dialog` titled "Keyboard shortcuts", opened from a menu row or `shift+?`.' },
    { name: 'ShortcutList query', use: 'With a search field above it: shows only the matching shortcuts, and says when none match.' },
    { name: 'ShortcutList columns={1}', use: 'A narrow panel, or a list short enough for one column.' },
  ],
  states: ['Default', 'Filtered', 'No match ("No shortcut matches …")'],
  do: [
    'Write each shortcut once with `mod`; it is drawn for the viewer\'s platform.',
    'Group by where the shortcut works (Board, Task, Anywhere).',
    'List the same shortcuts the menus and tooltips show.',
  ],
  dont: [
    'Build the sheet from a table or your own two-column grid.',
    'List a shortcut that does nothing on the current page.',
  ],
  a11y: [
    'Each group is a section named by its heading, with a description list inside: the description is the term, the keys its definition.',
    'Keys are read as words ("Command K", "G then A").',
    'Headings sit under the dialog\'s title (h3 by default), or one below a numeric HeadingLevel frame.',
    'A filtered list with no match says so in a status message.',
  ],
  guards: ['laneB.components.test.tsx'],
};
