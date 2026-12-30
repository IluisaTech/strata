import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'PieChart',
  components: ['PieChart'],
  summary: 'Parts of a whole on a dashboard, drawn as a donut. Slices are sorted largest first in the fixed palette order, past the eighth they become one "Other" slice, and the legend writes every value and share. Outside a dashboard panel, prefer a horizontal `BarChart`.',
  variants: [
    { name: 'legend="right" | "bottom" | "none"', use: 'Where the legend sits; `none` only when the table or the panel says the values another way.' },
    { name: 'PieSlice', use: 'A label and a positive value; zero and negative values are dropped.' },
    { name: 'hideTitle / toggleHost', use: 'A dashboard panel shows the title and hosts the app’s `actions` menu, if any.' },
  ],
  states: ['loading', 'failed', 'empty', 'drawn', 'slice active (its label, value and share written in the middle)', 'read as a table (screen readers; nothing visible)'],
  do: [
    'Use it only where a dashboard asks for a pie; compare shares elsewhere with a ranked `BarChart`.',
    'Pass `formatValue` with the unit, so legend, centre and sentence agree.',
    'Keep the legend on, so colour is never the only sign.',
  ],
  dont: [
    'Draw a `conic-gradient` or hand-made pie.',
    'Pass more than eight meaningful parts and expect each to be told apart; the rest fold into "Other".',
  ],
  a11y: [
    'A `<figure>` labelled by its title and described by a sentence naming the part count, the total and the largest share.',
    'Each legend row is a button named "<label>, <value>, <share>"; focusing it writes that slice in the middle of the ring. The ring itself is `aria-hidden`.',
    'Every slice is also in a real table in the figure, for screen readers only (visually hidden).',
  ],
};
