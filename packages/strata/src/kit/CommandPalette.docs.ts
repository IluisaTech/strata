import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'CommandPalette',
  components: ['CommandPalette', 'filterItems'],
  summary: 'One box to go anywhere or do anything, opened from the keyboard (`useCommandPaletteShortcut`). The kit gives the shell; the app gives the sources.',
  variants: [
    { name: 'CommandPalette sources', use: 'One group per source; each is asked on every change of the text with an `AbortSignal`, and its rows stream in as they arrive.' },
    { name: 'CommandPalette onRun', use: 'Runs the chosen row; `newTab` is set when it was chosen with Mod+Enter or a middle click.' },
    { name: 'CommandItem disabledReason', use: 'A row that cannot run now stays in the list and says why.' },
    { name: 'CommandItem shortcut', use: 'A key that runs the row from anywhere, drawn at the row\'s end.' },
  ],
  states: ['Empty box (every source\'s default rows)', 'Searching', 'Results in groups', 'No results', 'A source that failed', 'A row that cannot run', 'Phone (full screen)'],
  do: [
    'Open it on Mod+K from anywhere, including from a text field.',
    'Return a short default list for the empty box: recent places and the common actions.',
    'Honour the `AbortSignal` in an async source.',
  ],
  dont: [
    'Hide a row that cannot run; say why.',
    'Put a form in the palette; run the action and open its page.',
    'Use the accent for the active row; it is the sunken ground.',
  ],
  a11y: [
    'A modal dialog on the kit\'s layer stack: focus moves to the box and returns on close, Tab stays inside, and the page behind is inert.',
    'The box is a `combobox` over a grouped `listbox`; the active row is `aria-activedescendant`, so focus never leaves the box.',
    'Groups are named by their headings; a row that cannot run is `aria-disabled` and described by its reason.',
    'A polite status says "Searching…" and then how many results there are.',
    'A key pressed while an input method is composing belongs to the input method.',
  ],
  guards: ['CommandPalette.test.tsx'],
};

/** The keyboard map the contract test walks. */
export const keyboard = [
  { keys: 'mod+k', does: 'Opens the palette (with `useCommandPaletteShortcut`).' },
  { keys: 'down', does: 'Moves to the next row, wrapping from the last to the first.' },
  { keys: 'up', does: 'Moves to the previous row, wrapping from the first to the last.' },
  { keys: 'home', does: 'Moves to the first row (while the box is empty, or with Control).' },
  { keys: 'end', does: 'Moves to the last row (while the box is empty, or with Control).' },
  { keys: 'enter', does: 'Runs the active row.' },
  { keys: 'mod+enter', does: 'Runs the active row in a new tab.' },
  { keys: 'esc', does: 'Clears the box; a second press closes the palette.' },
  { keys: 'tab', does: 'Stays inside the palette.' },
];
