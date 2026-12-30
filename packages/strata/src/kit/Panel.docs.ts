import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Panel / Well / RunHeader',
  components: ['Panel', 'Well', 'RunHeader'],
  summary: 'The instrument pieces. `Panel` is one bordered plane holding a figure with its own controls, or a live run: title, controls, figure and status line together. `Well` is its readout, a step down to the canvas. `RunHeader` is the top of a run: crumbs, name, state pill, elapsed time and one status line.',
  variants: [
    { name: 'RunHeader (default: page form)', use: 'The title at 22 px with the pill and the clock (tabular, muted) inline after it, actions at the right, `status` as the one line under it: the page top of a run (GPU, Actions, Workloads).' },
    { name: 'RunHeader inline={false}', use: 'The older panel form: a 15 px title with the pill and the clock at the right beside the actions.' },
    { name: 'Well', use: 'A sunken fill with no border.' },
    { name: 'Panel title + tag + actions', use: 'A heading with a `StatusTag` or "Estimate" beside it, and a `SegmentedControl` or buttons on the right.' },
    { name: 'Panel status', use: 'One tabular line under the title: "Running on 17 of 20 · 2 join in 15 min".' },
    { name: 'Well label', use: 'Names the readout as a group when it is more than one fact.' },
    { name: 'RunHeader stateLabel', use: 'Better words than the state\'s ("Running on 17 of 20"); the tone stays the state\'s.' },
    { name: 'RunHeader as="h1"', use: 'The run header is the page\'s one title (a run\'s own page, an AI agent run); keep the default `h2` inside a page whose bar is the `h1` (a repository\'s Actions).' },
    { name: 'RunHeader stateOf="Run"', use: 'Only where no crumb names the object: the title is a view ("Logs"), so the state reads "Logs · Run ● Running". Under a crumb that ends on the run, leave it out; the crumb says whose it is.' },
  ],
  states: ['Panel with and without a head', 'RunHeader in every tone, violet while joining or provisioning', 'RunHeader at 390 px (the pill and time wrap under the title)'],
  do: [
    'Use a panel for an interactive figure or a run monitor, side by side with another on a wide screen.',
    'Put the numbers a control moves in a well inside the same panel.',
    'Keep one status line; the detail goes in fact rows.',
  ],
  dont: [
    'Put a list, a form or a detail page in a panel; those stay on the page.',
    'Nest a panel in a panel or a section card.',
    'Use the run header\'s pill anywhere else; a status elsewhere is a dot and a word.',
  ],
  a11y: [
    '`Panel` is a `section` named by its h3 title, or by `label` when it has none.',
    '`RunHeader` is a `header` with the run\'s name as an h2 (or the page\'s h1 with `as="h1"`); the state is text, not colour alone.',
    'Elapsed time and the status line use tabular figures so they do not jitter as they tick.',
  ],
};
