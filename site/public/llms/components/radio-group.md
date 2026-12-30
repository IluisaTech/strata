# RadioGroup

> A set of radios named like a field label, with one help line and one error for the whole choice.

Import: `import { RadioGroup } from '@iluisa/strata/kit';` · Core component. · Category: Forms.

## When to use it
- A choice of two to five inside a section whose heading is already louder than a legend.
- Leave each Radio's name unset; the group gives them one.
- Set error to the sentence that says what to pick ("Pick a recall mode").

## Use something else when
- For a choice that is the section's whole subject; a FormSection title is its legend. → `Radio` ([card](radio.md))
- For a short list where the labels say enough. → `Select` ([card](select.md))

## Variants
- `RadioGroup`: Radios under one field label outside a `FormSection` (a choice inside a section whose heading is already louder than a legend): a `fieldset` whose legend is drawn as a `Field` label, naming its radios as one group, with one line of help or one error.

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
- Write labels in sentence case: "Display name", "Allowed origins".

## Don't
- Put the help text inside the label; it would be read on every focus.
- Draw your own line of red text under a field.

## Accessibility
- With `error`, the control gets `aria-invalid` and the sentence is `role="alert"`, so it is announced; `required` sets the native attribute and the asterisk is `aria-hidden`.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| RadioGroup | `label` (required) | `ReactNode` |  | The group's name, drawn as the legend in the field label's style. |
| RadioGroup | `children` (required) | `ReactNode` |  | The `Radio`s; leave their `name` unset. |
| RadioGroup | `help` | `ReactNode` |  | One line of guidance under the radios. Hidden while `error` is set. |
| RadioGroup | `error` | `ReactNode` |  | The group's failure sentence ("Pick a recall mode"). |
| RadioGroup | `required` | `boolean` | `false` | Marks the legend with an asterisk. Defaults to `false`. |
| RadioGroup | `hideLabel` | `boolean` | `false` | Keeps the legend for screen readers only, where the place already names the choice. Defaults to `false`. |
| RadioGroup | `className` | `string` | `''` |  |

## Taste rules that name it
- T-14 Use the kit component when one covers the job: Never hand-roll markup the kit already covers. Pick from the 58-component core first (`llms.txt`); a specialist only when the core has nothing. These raw elements have kit components (see TASTE.md).
- T-22 Section navigation is SectionBand, never a control: An app's sections are a `SectionBand`, and each section is a route. A `Select`, a `SegmentedControl` or `ToggleChips` is never navigation. A view kept only in component state is a bug, because it cannot be linked or reloaded.
- T-23 One choice control per job: Pick the control by the job (see TASTE.md).
- T-27 Settings groups follow their content: On a settings page (see TASTE.md).
- T-37 Never ask for a raw id: Every entity reference (a principal, secret, product, cluster, org or resource) is picked with `SearchSelect`, fed by the list or search API. Show the mono id as the sublabel, and use `allowCustom` as the escape hatch.

## Example

The code the site runs on its RadioGroup page (`#/radio-group`).

```tsx
import { useState } from 'react';
import { Radio, RadioGroup, Section } from '@iluisa/strata/kit';

// RadioGroup: inside a section whose heading is already louder than a legend,
// the choice is named like a field label, and its radios share one group.
export default function UnderAFieldLabel() {
  const [mode, setMode] = useState('recent');
  return (
    <Section title="Scan policy" weight="group">
      <RadioGroup label="Recall mode" help="How far back a scan looks." className="page-content-read">
        <Radio checked={mode === 'recent'} onChange={() => setMode('recent')} label="Recent pushes" />
        <Radio checked={mode === 'full'} onChange={() => setMode('full')} label="Full history" />
      </RadioGroup>
    </Section>
  );
}
```
