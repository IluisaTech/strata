# Checkbox

> A yes/no choice that is saved with the form, or one row of a multi-select list.

Import: `import { Checkbox } from '@iluisa/strata/kit';` · Core component. · Category: Forms.

## When to use it
- The choice takes effect when the form is submitted.
- Label it as the statement that is true when checked ("Require a review").
- Use indeterminate on a select-all box when only some rows are selected.

## Use something else when
- For a setting that takes effect the moment it flips. → `Switch` ([card](switch.md))
- For one choice out of a few, all visible. → `Radio` ([card](radio.md))
- For filter chips above a list. → `ToggleChips` ([card](toggle-chips.md))

## Variants
- `Checkbox`: A value you will submit; `indeterminate` for a select-all box when some rows are chosen.
- `Checkbox aria-label (no label)`: A row's select box in a table, whose label is the row.

## States
- default
- disabled (neutral fill, faint ink)
- invalid (danger border, error sentence)
- required (asterisk and the required attribute)
- checked
- indeterminate
- disabled and checked (60% fill, tick kept)

## Do
- Pass the failure sentence to `error`; it is said once, under the field.
- Use `Checkbox` for a value you submit and `Switch` for one that applies immediately.
- Write labels in sentence case: "Display name", "Allowed origins".

## Don't
- Put the help text inside the label; it would be read on every focus.
- Draw your own line of red text under a field.

## Accessibility
- With `error`, the control gets `aria-invalid` and the sentence is `role="alert"`, so it is announced; `required` sets the native attribute and the asterisk is `aria-hidden`.
- `Checkbox` and `Radio` keep the native input (visually restyled, not `sr-only`), so keyboard and screen-reader behaviour are the platform's; a `Checkbox` without a visible label requires `aria-label` at the type level.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Checkbox | `checked` (required) | `boolean` |  | Whether the box is ticked. The checkbox is controlled: pass the state back on `onChange`. |
| Checkbox | `onChange` (required) | `(next: boolean) => void` |  | Called with the new state when the person toggles the box. |
| Checkbox | `help` | `ReactNode` |  | One line of guidance under the label. Drawn only with a visible `label`. |
| Checkbox | `disabled` | `boolean` |  | Greys the label and stops the box from changing. A checked, disabled box keeps a faded fill so the tick stays visible. |
| Checkbox | `className` | `string` | `''` |  |
| Checkbox | `indeterminate` | `boolean` | `false` | The "some of these" state of a select-all box. Drawn as a bar and exposed as `aria-checked="mixed"` by the platform. |
| Checkbox | `name` | `string` |  | The native input's `name`, for a form that is submitted as a form. |
| Checkbox | `value` | `string` |  | The native input's `value`, submitted under `name` when the box is ticked. |
| Checkbox | `label` | `ReactNode` |  | The visible label, bound to the box so a click on it toggles the box. Omit it only for a box whose label is elsewhere (a table row's select box); then `aria-label` is required. |
| Checkbox | `aria-label` | `string` |  | The box's accessible name when it has no visible `label`, such as "Select row api-gateway". Ignored when `label` is set. |

## Taste rules that name it
- T-14 Use the kit component when one covers the job: Never hand-roll markup the kit already covers. Pick from the 58-component core first (`llms.txt`); a specialist only when the core has nothing. These raw elements have kit components (see TASTE.md).
- T-22 Section navigation is SectionBand, never a control: An app's sections are a `SectionBand`, and each section is a route. A `Select`, a `SegmentedControl` or `ToggleChips` is never navigation. A view kept only in component state is a bug, because it cannot be linked or reloaded.
- T-23 One choice control per job: Pick the control by the job (see TASTE.md).
- T-27 Settings groups follow their content: On a settings page (see TASTE.md).
- T-37 Never ask for a raw id: Every entity reference (a principal, secret, product, cluster, org or resource) is picked with `SearchSelect`, fed by the list or search API. Show the mono id as the sublabel, and use `allowCustom` as the escape hatch.

## Example

The code the site runs on its Checkbox page (`#/checkbox`), which has 2 more.

```tsx
import { useState } from 'react';
import { Checkbox } from '@iluisa/strata/kit';

export default function Default() {
  const [review, setReview] = useState(true);
  const [checks, setChecks] = useState(false);
  return (
    <div className="page-content-read space-y-3">
      <Checkbox
        checked={review}
        onChange={setReview}
        label="Require a review"
        help="Before a branch can merge."
      />
      <Checkbox checked={checks} onChange={setChecks} label="Require checks to pass" />
    </div>
  );
}
```
