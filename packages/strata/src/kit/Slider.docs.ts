import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Slider / OptionCards / ConfigSummary',
  components: ['Slider', 'SliderField', 'OptionCards', 'ConfigSummary', 'SummaryPart'],
  summary: 'The pieces of a configurator. `SliderField` sizes a number by feel with the exact number, − and + beside it; `Slider` is its track alone. `OptionCards` picks one option that needs facts per choice (a GPU type: memory, free count, price). `ConfigSummary` keeps what you are about to get, its verdict and its cost in view while you choose.',
  variants: [
    { name: 'SliderField variant="compact"', use: 'Inside an instrument panel only: the label and the worded value on one line, the track under them, no number box.' },
    { name: 'SliderField steps', use: 'Only these values are allowed (1, 2, 4, 8 GPUs per node); they sit evenly on the track and − and + walk them.' },
    { name: 'SliderField unit', use: 'Words for the value, read by assistive technology: "8 GPUs per node".' },
    { name: 'Slider label | labelledBy', use: 'A slider without a visible label takes `label`; inside a field it is named by the field\'s label.' },
    { name: 'OptionCards columns', use: '2, 3 or 4 cards per row from the small breakpoint; two on a phone.' },
    { name: 'OptionCard disabled + disabledReason', use: 'A choice that cannot be made now still shows its facts, dimmed, with the reason.' },
    { name: 'SummaryPart', use: 'One changeable part of a summary sentence ("Runs python train.py on 1× H100"); it opens that part\'s control.' },
    { name: 'ConfigSummary sticky', use: 'Sticks to the bottom of the scrolling form (default); pass false for a summary in flow.' },
  ],
  states: ['Slider default', 'Slider focus-visible (accent outline on the thumb)', 'Slider disabled', 'SliderField typing (an empty or out-of-range number waits for blur or Enter)', 'OptionCards chosen', 'OptionCards disabled card', 'ConfigSummary with and without a cost'],
  do: [
    'Pair every slider with an editable number: use `SliderField` unless the number is shown beside it already.',
    'Give `steps` when the server refuses values in between.',
    'Put the facts a person compares on the card: memory, free now, price.',
    'Say the verdict in words in `ConfigSummary.status`; the dot only repeats it.',
  ],
  dont: [
    'Clamp the number on every keystroke; clearing the field to type 12 must not become 1.',
    'Show a price the server did not send; say why there is none instead.',
    'Use `OptionCards` for more than about eight options; use a select or a search.',
    'Animate the thumb or the fill; the change is immediate.',
  ],
  a11y: [
    '`Slider` is `role="slider"` with `aria-valuemin`, `aria-valuemax`, `aria-valuenow` and `aria-valuetext`; arrows move one step, Page Up and Page Down a tenth, Home and End the ends.',
    'The thumb\'s hit area is 44 px below the small breakpoint; the − and + buttons and the number grow to 44 px on a phone.',
    '`OptionCards` is a `radiogroup` of `radio` buttons with a roving tab stop; arrows move and choose, Home and End jump.',
    '`SummaryPart` is a button with `aria-expanded` and `aria-controls` naming the control it opens; give it `label` when its words alone do not say what changes.',
    '`ConfigSummary` is a named region with `aria-live="polite"`, so a changed verdict is read once without moving focus.',
  ],
};
