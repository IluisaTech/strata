import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'useListState',
  components: ['useListState', 'SelectionBar'],
  summary: 'One shape for a list\'s search, filters, sort, page and selection, shared by `DataTable` (the `list` prop takes `list.table`), `Pager` (`list.pager(total)`), `SelectionBar` and a bulk action (`list.target()`). Optionally in the address. From `@iluisa/strata/kit/state`.',
  variants: [
    { name: 'url: true | { prefix }', use: 'The search, filters and sort replace the entry; the page pushes. The selection is never in the address.' },
    { name: 'selectable', use: 'A box column first in the table: Shift-click sets a range, the header box selects the page.' },
    { name: 'list.apply(rows, { columns, match })', use: 'Filters, sorts and pages rows held in memory. A server-side list passes its own page and total instead.' },
    { name: 'SelectionBar', use: '"3 selected", "Select all 120 runs" once the page is selected, Clear selection, and the bulk actions.' },
  ],
  states: ['nothing selected', 'some rows', 'this page', 'every matching row', 'filtered to none'],
  do: [
    'Act on `list.target()`: hand-picked keys, or the search and filters for "every matching row", so a bulk action never needs keys it was not shown.',
    'Name rows for their boxes with `rowLabel` ("Select api-gateway").',
  ],
  dont: [
    'Keep a selection across a change of search, filter, sort or page: the hook clears it so it never covers rows the person cannot see.',
    'Draw your own select-all: the header box and `SelectionBar` are the one path.',
  ],
  a11y: [
    'Every box is a native checkbox with a name; the header box is mixed while some of the page is selected.',
    'Shift+Space on a focused box extends the range like Shift-click.',
    'The selection count is said politely as it changes ("3 selected", "Selection cleared").',
  ],
};
