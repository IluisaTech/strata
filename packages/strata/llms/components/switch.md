# Switch

> An on/off setting that takes effect the moment it flips, with no Save button.

Import: `import { Switch } from '@iluisa/strata/kit';` · Core component. · Category: Forms.

## When to use it
- The change applies at once and can be flipped back.
- Label it with the thing that is on ("Sleep when idle"), not with a question.
- Use help for the consequence ("Takes effect on the next deploy").

## Use something else when
- For a choice saved with the rest of a form. → `Checkbox` ([card](checkbox.md))
- For a change that needs confirmation, use a Button that opens a Dialog. → `Dialog` ([card](dialog.md))

## Variants
- `Switch`: A setting that takes effect as you change it.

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
- `Switch` is a button with `role="switch"` and `aria-checked`, labelled by its `<label>` and described by its help. Off is an outlined track with a muted knob, so its edge and knob stand 3:1 against the surface in both themes; on fills with the accent.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Switch | `checked` (required) | `boolean` |  | Whether the setting is on. Controlled: pass the state back on `onChange`. |
| Switch | `onChange` (required) | `(next: boolean) => void` |  | Called with the new state when the person flips the switch. A switch takes effect at once, so apply the change here. |
| Switch | `label` (required) | `ReactNode` |  | The setting's name, drawn to the left of the switch and bound to it. |
| Switch | `help` | `ReactNode` |  | One line of guidance under the label; the switch is described by it. |
| Switch | `disabled` | `boolean` |  | Greys the label, dims the switch and stops it from changing. |
| Switch | `className` | `string` | `''` |  |

## Taste rules that name it
- T-14 Use the kit component when one covers the job: Never hand-roll markup the kit already covers. Pick from the 58-component core first (`llms.txt`); a specialist only when the core has nothing. These raw elements have kit components (see TASTE.md).
- T-22 Section navigation is SectionBand, never a control: An app's sections are a `SectionBand`, and each section is a route. A `Select`, a `SegmentedControl` or `ToggleChips` is never navigation. A view kept only in component state is a bug, because it cannot be linked or reloaded.
- T-23 One choice control per job: Pick the control by the job (see TASTE.md).
- T-27 Settings groups follow their content: On a settings page (see TASTE.md).
- T-37 Never ask for a raw id: Every entity reference (a principal, secret, product, cluster, org or resource) is picked with `SearchSelect`, fed by the list or search API. Show the mono id as the sublabel, and use `allowCustom` as the escape hatch.

## Example

The code the site runs on its Switch page (`#/switch`), which has 1 more.

```tsx
import { useState } from 'react';
import { Switch } from '@iluisa/strata/kit';

export default function Default() {
  const [on, setOn] = useState(false);
  return (
    <div className="page-content-read">
      <Switch
        checked={on}
        onChange={setOn}
        label="Sleep when idle"
        help="Takes effect immediately."
      />
    </div>
  );
}
```
