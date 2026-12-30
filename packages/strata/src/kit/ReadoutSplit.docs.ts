import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'ReadoutSplit',
  components: ['ReadoutSplit'],
  summary: 'A list on the left and the chosen row\'s readout on the right (nodes, members, routes). Pair it with `DataTable` `arrowKeys`, so ArrowUp and ArrowDown move the selection and the readout follows.',
  variants: [
    { name: 'selection', use: 'The selected row\'s key: below `lg`, opening the readout or picking another row scrolls the readout into view (a plain-text `title` stands in when omitted).' },
    { name: 'open', use: 'The readout is shown; the list narrows to make room and is boxed to match the readout card. Closed, the list is a standalone table and runs full bleed.' },
    { name: 'title + status + tag', use: 'The chosen thing\'s name and state at the head of the readout.' },
    { name: 'actions', use: 'The chosen thing\'s verbs, after the readout.' },
  ],
  states: ['Closed (list at full width)', 'Open with a readout', 'Open with actions', 'Stacked under the list at 390 px'],
  do: [
    'Keep the readout to what the row cannot say; the page is one click away.',
    'Use `arrowKeys` on the table so the readout can be walked.',
  ],
  dont: [
    'Open a modal for a row\'s details; the readout keeps the list in view.',
    'Put a form in the readout; editing belongs on the thing\'s page.',
    'Box the list yourself; the split boxes it while the readout is open and leaves it full bleed otherwise.',
  ],
  a11y: [
    'The readout is a complementary region named by `label` or its title.',
    'Close is a labelled button ("Close the readout"); focus stays in the list when the row changes.',
  ],
};
