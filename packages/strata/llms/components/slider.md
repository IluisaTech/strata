# Slider

> A number chosen by feel inside a range, with the exact number, − and + beside it (SliderField); Slider is the track alone.

Import: `import { SliderField, Slider, OptionCards } from '@iluisa/strata/kit';` · Core component. · Category: Forms.

## When to use it
- A size or a count where the range matters more than the exact digit: GPUs, replicas, disk.
- Use SliderField: it gives the label, the track and an editable number in one element.
- Pass steps when only some values are allowed (1, 2, 4, 8); the track spaces them evenly.
- Pass unit so assistive technology reads "8 GPUs per node", not "8".
- Use variant="compact" only inside a panel that explores a what-if.

## Use something else when
- For a number typed exactly, with no sense of range. → `Input` ([card](input.md))
- For one option that needs facts per choice (a GPU type). → `Radio` ([card](radio.md))

## It replaces
- `<input type="range">`: a native range with no number beside it; SliderField pairs the track with the exact value and steps.

## Variants

### Slider
- `SliderField variant="compact"`: Inside an instrument panel only: the label and the worded value on one line, the track under them, no number box.
- `SliderField steps`: Only these values are allowed (1, 2, 4, 8 GPUs per node); they sit evenly on the track and − and + walk them.
- `SliderField unit`: Words for the value, read by assistive technology: "8 GPUs per node".
- `Slider label | labelledBy`: A slider without a visible label takes `label`; inside a field it is named by the field's label.
- `OptionCards columns`: 2, 3 or 4 cards per row from the small breakpoint; two on a phone.
- `OptionCard disabled + disabledReason`: A choice that cannot be made now still shows its facts, dimmed, with the reason.

### ConfigSummary
- `ConfigSummary sticky`: Sticks to the bottom of the scrolling form (default); pass false for a summary in flow.

### SummaryPart
- `SummaryPart`: One changeable part of a summary sentence ("Runs python train.py on 1× H100"); it opens that part's control.

## States

### Slider
- Slider default
- Slider focus-visible (accent outline on the thumb)
- Slider disabled
- SliderField typing (an empty or out-of-range number waits for blur or Enter)
- OptionCards chosen
- OptionCards disabled card

### ConfigSummary
- ConfigSummary with and without a cost

## Do

### Slider
- Pair every slider with an editable number: use `SliderField` unless the number is shown beside it already.
- Give `steps` when the server refuses values in between.
- Put the facts a person compares on the card: memory, free now, price.

### ConfigSummary
- Say the verdict in words in `ConfigSummary.status`; the dot only repeats it.

## Don't
- Clamp the number on every keystroke; clearing the field to type 12 must not become 1.
- Show a price the server did not send; say why there is none instead.
- Use `OptionCards` for more than about eight options; use a select or a search.
- Animate the thumb or the fill; the change is immediate.

## Accessibility

### Slider
- `Slider` is `role="slider"` with `aria-valuemin`, `aria-valuemax`, `aria-valuenow` and `aria-valuetext`; arrows move one step, Page Up and Page Down a tenth, Home and End the ends.
- The thumb's hit area is 44 px below the small breakpoint; the − and + buttons and the number grow to 44 px on a phone.
- `OptionCards` is a `radiogroup` of `radio` buttons with a roving tab stop; arrows move and choose, Home and End jump.

### ConfigSummary
- `ConfigSummary` is a named region with `aria-live="polite"`, so a changed verdict is read once without moving focus.

### SummaryPart
- `SummaryPart` is a button with `aria-expanded` and `aria-controls` naming the control it opens; give it `label` when its words alone do not say what changes.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| SliderField | `label` (required) | `string` |  | The visible label; it names both the slider and the number. |
| SliderField | `value` (required) | `number` |  | The current value; snapped to `steps` when they are given. |
| SliderField | `onChange` (required) | `(next: number) => void` |  | Called with the next value from the track, the number or − and +. |
| SliderField | `min` (required) | `number` |  | The low end of the range (ignored when `steps` is given). |
| SliderField | `max` (required) | `number` |  | The high end of the range (ignored when `steps` is given). |
| SliderField | `steps` | `number[]` |  | The only values allowed, ascending (1, 2, 4, 8); − and + step through them. |
| SliderField | `unit` | `((v: number) => string)` |  | The value in words, for the slider and the number: (8) => "8 GPUs per node". |
| SliderField | `help` | `string` |  | One line under the field: a constraint or a consequence. |
| SliderField | `disabled` | `boolean` | `false` | Stops the track, the number and − and +. Defaults to `false`. |
| SliderField | `marks` | `boolean` | `true` | Numbers under the track. Defaults to `true`. |
| SliderField | `variant` | `'field' \| 'compact'` | `'field'` | `field` (label, track, number) or `compact` (label and worded value over the track, for a what-if panel). Defaults to `field`. |
| SliderField | `className` | `string` | `''` |  |
| Slider | `value` (required) | `number` |  | The current value; snapped to `steps` when they are given. |
| Slider | `onChange` (required) | `(next: number) => void` |  | Called with the next value as the thumb moves or a key steps it. |
| Slider | `min` (required) | `number` |  | The low end of the track (ignored when `steps` is given). |
| Slider | `max` (required) | `number` |  | The high end of the track (ignored when `steps` is given). |
| Slider | `steps` | `number[]` |  | The only values allowed, ascending (1, 2, 4, 8). Spaced evenly on the track. |
| Slider | `label` | `string` |  | The accessible name, when no visible label names it (`labelledBy`). |
| Slider | `labelledBy` | `string` |  | The id of the visible label that names the slider. |
| Slider | `valueText` | `((v: number) => string)` |  | Words for assistive technology: "8 GPUs per node". Defaults to the number. |
| Slider | `disabled` | `boolean` | `false` | Greys the track and stops input. Defaults to `false`. |
| Slider | `marks` | `boolean` |  | Numbers under the track: every step when `steps` is short (≤ 9), else the two ends. |
| Slider | `className` | `string` | `''` |  |
| OptionCards | `label` (required) | `string` |  | The group's accessible name: "GPU type". |
| OptionCards | `value` (required) | `string` |  | The chosen card's `value`. |
| OptionCards | `onChange` (required) | `(value: string) => void` |  | Called with the chosen card's `value`. |
| OptionCards | `options` (required) | `OptionCard[]` |  | The cards: title, one detail line, facts at the foot; a disabled card says why. |
| OptionCards | `columns` | `2 \| 3 \| 4` | `3` | Cards per row from the `sm` breakpoint; one column on a phone below 400 px is two. |
| OptionCards | `className` | `string` | `''` |  |

## Taste rules that name it
- T-14 Use the kit component when one covers the job: Never hand-roll markup the kit already covers. Pick from the 58-component core first (`llms.txt`); a specialist only when the core has nothing. These raw elements have kit components (see TASTE.md).
- T-23 One choice control per job: Pick the control by the job (see TASTE.md).
- T-25 The plane rule: most content sits on the canvas: Five things may draw a bordered plane (see TASTE.md).
- T-41 Configurators show choices, numbers and a live total: Choosing a configuration (size, GPUs, plan) uses option cards, sliders paired with editable numbers, and a live sticky summary with the cost. Prices come only from a real source, never hard-coded. Keep it within the house language.

## Example

The code the site runs on its Slider page (`#/slider`), which has 1 more.

```tsx
import { useState } from 'react';
import { SliderField } from '@iluisa/strata/kit';

export default function SliderFieldExample() {
  const [gpus, setGpus] = useState(4);
  const [disk, setDisk] = useState(100);
  return (
    <div className="page-content-read grid grid-cols-2 gap-6">
      <SliderField
        label="GPUs per node"
        value={gpus}
        onChange={setGpus}
        min={1}
        max={8}
        steps={[1, 2, 4, 8]}
        unit={(v) => `${v} ${v === 1 ? 'GPU' : 'GPUs'} per node`}
      />
      <SliderField
        label="Disk (GB)"
        value={disk}
        onChange={setDisk}
        min={20}
        max={500}
        help="Grows later without a restart."
      />
    </div>
  );
}
```
