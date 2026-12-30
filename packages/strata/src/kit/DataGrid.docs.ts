import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'DataGrid',
  components: ['DataGrid'],
  summary: 'Rows a person reads, filters and edits in place, like a sheet: every cell is a keyboard stop, edits are staged behind one "Save N changes" bar, and a row changed by someone else comes back as a conflict, not an overwrite. Virtualized, so large tables draw like small ones.',
  variants: [
    { name: 'DataGrid onSave', use: 'An editable dataset: cells edit in place and stage; the bar under the grid saves them all at once.' },
    { name: 'DataGrid readOnly="…"', use: 'Rows that change elsewhere (an app database, a synced source): the reason is drawn above the grid and read when someone tries to edit.' },
    { name: 'column readOnly="…"', use: 'One column that cannot change here ("Synced from Outlook") while the rest stay editable: a lock on the header, the reason on hover and focus.' },
    { name: 'DataGrid views onSaveView', use: 'Saved views: a named set of filters, sort and hidden columns, in the views menu.' },
    { name: 'DataGrid filterMode="server"', use: 'The rows are a page of a larger set: the grid draws the view state and the app applies it with the same filterRows/sortRows grammar.' },
    { name: 'DataGrid onRowOpen', use: 'An open button at the start of each row, for the row panel (history, links).' },
  ],
  states: [
    'Loading (the grid\'s shape with placeholder rows)', 'Empty (with the one action)', 'Empty, filtered (Clear filters)', 'Error (with Retry)',
    'Read-only (the reason above the grid)', 'Editing (an editor in the cell; an invalid value stays with its error)', 'Staged (a violet tint and corner mark on each edited cell, the edit bar)',
    'Saving (the bar is busy, cells stop editing)', 'Conflict (the row is marked, the conflict bar offers Reload or Discard)', 'Failed (the row is marked; the bar says why)',
  ],
  do: [
    'Stage edits and save them together: one undo point, and conflicts surface before anything is overwritten.',
    'Resolve a save with conflicts and failed rows; the grid keeps them staged and says so.',
    'Give a read-only column its reason, so a person knows why the cell does not change.',
    'Use the same filterRows grammar on the server when the rows are a page of a larger set.',
  ],
  dont: [
    'Write each cell as it is edited: there is no undo point and a concurrent change is lost.',
    'Put buttons or links inside cells: the cell is the keyboard stop; use onRowOpen or columnActions.',
    'Use it for a list of records to open: that is a DataTable.',
  ],
  a11y: [
    'Role grid with aria-rowcount and aria-colcount over the whole set, aria-rowindex on every drawn row, so a virtualized grid reads as the full table.',
    'One tab stop (roving tabindex); arrows, Home/End, Ctrl+Home/End and Page Up/Down move; Enter or F2 edits, Escape cancels, typing starts an edit.',
    'Column headers carry aria-sort; Enter, Alt+Down, Shift+F10 or the context-menu key opens the column menu, and focus returns to the header.',
    'Edited, empty, conflicted and failed cells say so in words, not only with the bar; read-only cells carry aria-readonly and their reason.',
    'Saves, pastes and conflicts are announced through the kit announcer; the edit bar\'s count is a polite live region.',
  ],
  guards: ['DataGrid.test.tsx', 'gridModel.test.ts'],
};
