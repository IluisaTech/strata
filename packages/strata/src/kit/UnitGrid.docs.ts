import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'UnitGrid',
  components: ['UnitGrid'],
  summary: 'A cell per node, GPU or slot, in its state\'s tone, with a legend that counts them. `strip` is a run\'s node bars; `cell` is a rack or switch group with labels. States come from `statusOf()`, so joining is violet here and in its tag.',
  variants: [
    { name: 'size="strip"', use: 'A row of short bars, one per node of a run.' },
    { name: 'size="cell"', use: 'Labelled squares: a rack, a switch group, a node\'s GPUs.' },
    { name: 'state "empty" | "other"', use: 'A dashed slot (not yet, a spare) and a hatched one (someone else\'s); neither has a tone.' },
    { name: 'the grid colour rule', use: 'Running and in-progress units are healthy (green), finished ones neutral, transitions violet, warnings amber, failures red; a cell is a tint with a border, a strip a solid fill.' },
    { name: 'words', use: 'This grid\'s words for a state: `{ running: \'Training\' }`.' },
    { name: 'onSelect + selectedId', use: 'Each unit becomes a button; the chosen one has the accent outline.' },
  ],
  states: ['All six tones', 'Empty and other slots', 'Selectable with one chosen', 'Strip of 20 at 390 px'],
  do: [
    'Draw every unit; a count alone hides which one failed.',
    'Give units names ("Node 7") so each is read as "Node 7, failed".',
  ],
  dont: [
    'Colour a unit from the chart palette; a state is a status tone.',
    'Use it for more than a few hundred units; summarise with `StatusBar` instead.',
  ],
  a11y: [
    'The grid is a group named with its counts: "Nodes in this run: 17 training, 2 joining, 1 not yet of 20".',
    'Each unit is an image (or a button with `aria-pressed` when selectable) named with its state.',
    'The legend repeats the counts for the eye and is hidden from assistive technology.',
    'No transition under reduced motion.',
  ],
};
