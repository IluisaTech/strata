import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'SummaryBars',
  components: ['SummaryBars'],
  summary: '`SummaryBars` is a column\'s summary drawn as bars you can press: a histogram of ranges (`columns`) or a few values as one bar laid flat (`share`). Pressing a bar filters by it; pressing it again clears it (the caller decides).',
  variants: [
    { name: 'orientation="columns"', use: 'A number or date column: each range is a bar, its height its count against the tallest.' },
    { name: 'orientation="share"', use: 'A column with a few values: each value is a stretch of one bar, its width its share of the whole.' },
    { name: 'SummaryBin pressed', use: 'The bin that filters the view: drawn in ink, `aria-pressed`, and where Tab enters the set.' },
    { name: 'SummaryBin count', use: 'The count in words for the name ("412 rows"); the size is used when it is absent.' },
  ],
  states: ['none pressed (all bars quiet)', 'one pressed (ink)', 'hover (the bar strengthens)', 'focus (the kit focus ring on the bar\'s slot)', 'a zero bin (a 4% stub, still pressable)'],
  do: [
    'Name the toolbar for what pressing does: "Duration: filter by range".',
    'Write each bin\'s label in the column\'s own terms ("10–20 ms", "eu-west", "empty").',
    'Keep the same bins in a menu or list when the column needs exact counts; the bars are the quick way in.',
  ],
  dont: [
    'Draw summary bars as spans inside a menu trigger; a bar that filters is a button.',
    'Colour a bin by its value; the pressed bin is ink and the rest are quiet.',
  ],
  a11y: [
    'The set is one `role="toolbar"` named by `label`; Tab enters at the pressed bar (else the first), and ← → Home End move along it.',
    'Each bar is a toggle button named "<label>: <count>" with `aria-pressed`; the drawing inside it is `aria-hidden`.',
    'The hit area is the bar\'s whole slot, so a short bar is as easy to press as a tall one.',
  ],
};
