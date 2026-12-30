import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'LabelChip',
  components: ['LabelChip', 'LabelChips'],
  summary: 'A label a person put on something: a coloured dot and its name on a quiet chip, in one of nine named colours.',
  variants: [
    { name: 'LabelChip name color', use: 'One label. `color` is one of `LABEL_COLORS` (gray, red, orange, yellow, green, teal, blue, purple, pink); a stored value goes through `labelColor`.' },
    { name: 'LabelChips labels max', use: 'A task\'s or a card\'s labels in a row, the rest folded into "+N" that names them.' },
  ],
  states: ['Default', 'Long name (cut with an ellipsis, the whole name on hover)', 'Folded ("+N")', 'Unknown colour (gray)'],
  do: [
    'Use it for labels people make and colour themselves.',
    'Keep the name short; the chip cuts a long one.',
    'Store the colour by its name, never a hex value.',
  ],
  dont: [
    'Use it for a state: that is StatusTag.',
    'Use it for a kind of thing: that is TypeTag.',
    'Let the colour carry meaning the name does not.',
  ],
  a11y: [
    'The dot is hidden from assistive technology; the name is the label.',
    '"+N" is read as "2 more: Docs, Infra".',
    'In forced colours the chip keeps a border and the dot keeps its colour.',
  ],
  guards: ['laneB.components.test.tsx'],
};
