import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'HeatOverlay',
  components: ['HeatOverlay'],
  summary: 'Where people clicked inside an element, as a grid of one hue drawn over it, with the same counts one press away as a table of regions.',
  variants: [
    { name: 'grid', use: 'Counts per cell, rows top to bottom; a 3 × 3 grid names regions in words ("Top left").' },
    { name: 'defaultView="table"', use: 'Open on the table, for a narrow panel or a report.' },
  ],
  states: ['no clicks (says so; no overlay)', 'overlay', 'table'],
  do: [
    'Name what is counted and over what time in `label`.',
    'Draw it over the element itself or a screenshot of it, so position means something.',
  ],
  dont: [
    'Colour a region as good or bad; intensity is opacity of `--chart-1`.',
    'Use it for counts over time; that is a `HeatmapChart`.',
  ],
  a11y: [
    'A `<figure>` named by its label, with a sentence giving the total and the busiest region.',
    'The overlay is hidden from assistive technology; the "Table" button (`aria-pressed`) shows every counted region with its count and share.',
  ],
};
