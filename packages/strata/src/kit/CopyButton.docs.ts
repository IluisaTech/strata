import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'CopyButton',
  components: ['CopyButton'],
  summary: 'Copies a value to the clipboard and says so. Folds CopyCommandButton and the local copy buttons.',
  variants: [
    { name: 'variant="icon"', use: 'A glyph beside a value: an id, a URL.' },
    { name: 'variant="text"', use: 'The glyph and "Copy", on a control row.' },
  ],
  states: ['idle', 'copied (two seconds)', 'refused (how to copy by hand)'],
  do: [
    'Say what is copied with `what` ("the cluster id").',
  ],
  dont: [
    'Copy something the reader cannot see.',
  ],
  a11y: [
    'Named "Copy <what>"; "Copied" is said once through a status.',
    'A refused copy is shown and said.',
  ],
};
