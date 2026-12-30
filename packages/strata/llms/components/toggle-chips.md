# ToggleChips

> A row of chips that filter a list; several can be on, or exactly one with single.

Import: `import { ToggleChips } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Forms.

## When to use it
- Filtering a list by a small set of values (level, state, owner).
- Keep the chips above the list they filter, and the count of matches in view.
- Use onAdd when the person can add their own value.

## Use something else when
- For switching between views of the same data. → `SegmentedControl` ([card](segmented-control.md))
- For a yes/no choice saved with a form. → `Checkbox` ([card](checkbox.md))

## Variants
- `single`: One chip on at a time, or none (a filter with an "any" state); no check box is drawn.
- `overflow="menu"`: One line: the chips that do not fit the container go into an "N more" menu of check rows, lowest `priority` first; a chip that is on and the add chip never fold, and take a second line only when they alone are wider than the container.
- `onAdd + addLabel`: A dashed chip at the end that adds an option ("Add suite").

## States
- On (ink check box, strong edge)
- Off (muted, canvas)
- Hover
- Wrapped onto two lines at 390 px
- Folded (some chips in "N more", with `overflow="menu"`)

## Do
- Use it when more than one option can be on at once.
- Keep the labels short; the chips wrap.

## Don't
- Use it for one choice of view; that is a segmented control.
- Let every chip be turned off when the view needs one; refuse the last.

## Accessibility
- A group named by `label`; each chip is a button with `aria-pressed`.
- The check box is drawn, hidden from assistive technology; the pressed state is the signal.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| ToggleChips | `options` (required) | `ToggleChip<T>[]` |  | The chips, in display order. |
| ToggleChips | `value` (required) | `T[]` |  | The chips that are on. |
| ToggleChips | `onChange` (required) | `(next: T[]) => void` |  | Called with the whole new set of chips that are on, after a chip is pressed. |
| ToggleChips | `label` (required) | `string` |  | The group's name: "Benchmarks". |
| ToggleChips | `onAdd` | `(() => void)` |  | A dashed chip at the end that adds an option. |
| ToggleChips | `addLabel` | `string` | `'Add'` | The add chip's text. Defaults to "Add". Drawn only with `onAdd`. |
| ToggleChips | `single` | `boolean` | `false` | One at a time (a filter with an "any" state): pressing a chip makes it the only one on, pressing it again turns it off; no check box is drawn. |
| ToggleChips | `overflow` | `'wrap' \| 'menu'` | `'wrap'` | `wrap` (default): the chips wrap onto more lines. `menu`: one line; what does not fit goes into an "N more" menu (the chips that never fold wrap only when they alone do not fit). |
| ToggleChips | `className` | `string` | `''` |  |

## Taste rules that name it
- T-22 Section navigation is SectionBand, never a control: An app's sections are a `SectionBand`, and each section is a route. A `Select`, a `SegmentedControl` or `ToggleChips` is never navigation. A view kept only in component state is a bug, because it cannot be linked or reloaded.
- T-23 One choice control per job: Pick the control by the job (see TASTE.md).

## Example

The code the site runs on its ToggleChips page (`#/toggle-chips`), which has 1 more.

```tsx
import { useState } from 'react';
import { ToggleChips } from '@iluisa/strata/kit';

export default function MultiFilter() {
  const [suites, setSuites] = useState(['tb', 'swe', 'mmlu']);
  return (
    <ToggleChips
      label="Benchmarks"
      value={suites}
      onChange={setSuites}
      onAdd={() => {}}
      addLabel="Add suite"
      options={[
        { value: 'tb', label: 'Terminal-Bench 2.1' },
        // eslint-disable-next-line strata/sentence-case -- the benchmark's own name.
        { value: 'swe', label: 'SWE-bench Verified' },
        { value: 'mmlu', label: 'MMLU-Pro' },
        { value: 'gsm', label: 'GSM8K' },
      ]}
    />
  );
}
```
