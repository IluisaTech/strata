import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'CheckList / OfferList',
  components: ['CheckList', 'OfferList'],
  summary: 'Two lists in a bordered card. `CheckList` is what runs before a start, one row each: ✓ or ✗, the label, and what was measured on the right. `OfferList` is what a wait found: each source, what it has, and why it is or is not enough, with the choices under it.',
  variants: [
    { name: 'CheckItem state', use: '`passed` ✓, `failed` ✗, `checking` (a violet dot while it runs), `waiting`.' },
    { name: 'CheckItem progress', use: 'A bar before the detail while a transfer is under way.' },
    { name: 'OfferList heading', use: 'The search in one line: "9 sources · US · up to $15/GPU-h".' },
    { name: 'OfferList actions', use: 'Buttons under the list, right-aligned, the one primary last.' },
  ],
  states: ['Passed, failed, checking and waiting rows', 'A row with progress', 'Offers with two actions', 'At 390 px the detail wraps under the label'],
  do: [
    'Say what was measured, not only that it passed.',
    'End an offer list with what you can do about it.',
  ],
  dont: [
    'Use a check list for settings; it reports checks that ran.',
    'Make an offer row clickable; the choice is the action under the list.',
  ],
  a11y: [
    'Each check row starts with its result as text ("Passed:"), so the mark is not the only signal.',
    'A progress bar is a `progressbar` with its value.',
    'The offer list is a table with a caption, the source as each row\'s header.',
  ],
};
