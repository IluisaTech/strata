import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'UnitStrip',
  components: ['UnitStrip'],
  summary: 'One row of units with a label and a status (a cluster\'s nodes, a release ring, a device group). A compact `UnitGrid` in the strip fill: solid cells in the state\'s tone, by the unit-grid colour rule.',
  variants: [
    { name: 'status', use: 'A `StatusTag` or a short line at the end.' },
    { name: 'words', use: 'This strip\'s words for a state.' },
    { name: 'max', use: 'Units past it are counted as "+N".' },
  ],
  states: ['Mixed states', 'Empty and other slots', 'Overflow with +N', 'Cells under the label at 390 px'],
  do: [
    'Use the strip fill; full-size cells use `UnitGrid`.',
    'Give units names so each cell\'s title reads "Node 7, failed".',
  ],
  dont: [
    'Colour a cell from the chart palette.',
    'Use it for more than a few dozen units; summarise with `StatusBar`.',
  ],
  a11y: [
    'The cells are one image named with the label and its counts: "Ring 2: 3 healthy, 1 deploying of 4".',
    'Each cell carries a title for the pointer.',
  ],
};
