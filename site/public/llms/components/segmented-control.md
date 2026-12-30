# SegmentedControl

> Two to four lenses on the same data, all visible, one on.

Import: `import { SegmentedControl } from '@iluisa/strata/kit';` · Core component. · Category: Navigation.

## When to use it
- Switching how the same thing is shown (List / Map, Day / Week / Month).
- Keep labels to a word or two; add a count when it helps the choice.
- Give a disabled segment its disabledReason.

## Use something else when
- For sections with different content. → `Tabs` ([card](tabs.md))
- For a value saved with a form. → `Radio` ([card](radio.md))
- For filters that can be combined. → `ToggleChips` ([card](toggle-chips.md))

## It replaces
- `OptionCards`: for a choice whose facts matter (size, price per option); not in the index (0 uses).

## Variants
- `Segment.disabled + disabledReason`: An option that exists but cannot be chosen now (8 GPUs per node when no node has 8 free): visible, focusable, `aria-disabled`, drawn faded, the reason in one line under the control.
- `Segment.count`: A tabular count beside a segment's label (open, closed).
- `label / labelledBy`: The group's name, as text or by pointing at a visible heading.

## States
- active (ink fill, medium weight)
- inactive (muted ink)
- hover

## Do
- Keep it to two to four segments over one list.
- Name the group with `label` or `labelledBy`.
- Use sentence case labels: "Open", "Closed", "All".

## Don't
- Use it as navigation between sections; that is `SectionBand` or `Tabs`.
- Draw a ring and a border on the same control; it has one border.
- Use it for a choice inside a form; that is `Radio` or `Select`.

## Accessibility
- The container is `role="radiogroup"` with `aria-label` or `aria-labelledby`; neither is required by the type, so pass one.
- Each segment is a native button with `role="radio"` and `aria-checked`, so the selection reaches assistive technology.
- The APG radio group keyboard: one Tab stop, on the selected segment; ← → (and ↑ ↓) move and choose, Home and End jump to the first and last that can be chosen. The arrows skip a disabled segment, as the APG radio group skips a disabled radio; its reason is in one line under the control.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| SegmentedControl | `value` (required) | `T` |  | The selected segment's `value`. The control is always controlled. |
| SegmentedControl | `onChange` (required) | `(v: T) => void` |  | Called with a segment's `value` when it is chosen (a click, or an arrow key). Not called for a disabled segment. |
| SegmentedControl | `segments` (required) | `Segment<T>[]` |  | The choices, in order. A disabled segment stays visible, the arrows skip it, and its `disabledReason` is shown in one line under the control. |
| SegmentedControl | `className` | `string` | `''` |  |
| SegmentedControl | `label` | `string` |  | The group's accessible name. Each segment is a radio and reports whether it is the selected one with `aria-checked`. |
| SegmentedControl | `labelledBy` | `string` |  | The id of a visible element that names the group, instead of `label`. |

## Taste rules that name it
- T-14 Use the kit component when one covers the job: Never hand-roll markup the kit already covers. Pick from the 58-component core first (`llms.txt`); a specialist only when the core has nothing. These raw elements have kit components (see TASTE.md).
- T-22 Section navigation is SectionBand, never a control: An app's sections are a `SectionBand`, and each section is a route. A `Select`, a `SegmentedControl` or `ToggleChips` is never navigation. A view kept only in component state is a bug, because it cannot be linked or reloaded.
- T-23 One choice control per job: Pick the control by the job (see TASTE.md).

## Example

The code the site runs on its SegmentedControl page (`#/segmented-control`), which has 2 more.

```tsx
import { useState } from 'react';
import { SegmentedControl } from '@iluisa/strata/kit';

export default function TwoLenses() {
  const [view, setView] = useState('edit');
  return (
    <SegmentedControl
      label="Editor view"
      value={view}
      onChange={setView}
      segments={[
        { value: 'edit', label: 'Edit' },
        { value: 'preview', label: 'Preview', count: 2 },
      ]}
    />
  );
}
```
