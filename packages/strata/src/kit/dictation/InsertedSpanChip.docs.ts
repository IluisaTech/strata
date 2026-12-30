import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'InsertedSpanChip',
  components: ['InsertedSpanChip'],
  summary: 'A small chip by words just put in for the person (a dictation): what was done, and one step back. Cleaned up · As said · Undo.',
  variants: [
    { name: 'refined', use: 'True: "Cleaned up", with As said. False: "As said", with Clean up.' },
    { name: 'cleanDisabledReason', use: 'Clean up is off, with why (the organization’s AI settings).' },
    { name: 'side', use: '`below` the words (a document), `above` them (a composer at the window’s foot).' },
  ],
  states: ['Cleaned up', 'As said', 'As said, Clean up off', 'Swapping (busy)'],
  do: [
    'Place it at the inserted span’s `rect()` and act on the span (`replace`, `remove`).',
    'Let it go after 8 s or the next key; the words stay.',
  ],
  dont: [
    'Keep it open as a dialog or take focus to it.',
    'Store the other version on the server for it; both live in the page until it closes.',
  ],
  a11y: [
    'A named group ("Dictated text") of plain buttons, reached by Tab; Escape closes it.',
    'Held open while it is hovered or focused, so it never vanishes under a pointer or a keyboard.',
  ],
  guards: ['dictation/dictation.test.tsx'],
};
