import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Surface',
  components: ['Surface'],
  summary: 'A box: no frame, bordered or sunken, with an optional header (Section\'s), as a target (`onClick`, `href`) or not. Folds Card, Panel, Well, SectionCard, ChartCard, ClickableCard and ResourceCard.',
  variants: [
    { name: 'frame="bordered"', use: 'The panel edge and fill (the default); a table inside runs to its edges.' },
    { name: 'frame="none"', use: 'A group on the page\'s own paper.' },
    { name: 'frame="sunken"', use: 'A readout well inside a bordered box.' },
    { name: 'title / status / actions', use: 'A header row at the group weight.' },
    { name: 'onClick / href', use: 'The whole box is the target; its title is then plain text.' },
    { name: 'selected', use: 'The chosen one of a set: the accent tint, the border width unchanged.' },
    { name: 'density="row"', use: 'The same target in a dense list: no edge, the hover fill.' },
    { name: 'state', use: 'Passed to the kit components inside; empty, error and denied are drawn in the frame.' },
  ],
  states: ['bordered, none, sunken', 'titled with status and actions', 'clickable, link, selected, disabled', 'loading, refreshing, empty, error, denied'],
  do: [
    'Use one frame per level; a bordered box inside a bordered box is the drift the fold removes.',
    'Give a clickable surface one target; put no buttons inside it.',
    'Pass `flush` when the content is a table, a chart or a map.',
  ],
  dont: [
    'Hand-draw `rounded-lg border border-edge bg-panel p-4`; that is this component.',
    'Use a shadow; only floating layers have one.',
  ],
  a11y: [
    'With `onClick` it is a button (`aria-pressed` when selectable); with `href` a link.',
    'A box with no title and a `label` is a named region.',
    'Owning its state, it sets `aria-busy` and renders one visually hidden status.',
  ],
};
