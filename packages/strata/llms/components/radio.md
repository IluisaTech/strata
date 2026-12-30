# Radio

> One choice out of two to five, all visible, each with room for a line of help.

Import: `import { Radio } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Forms.

## When to use it
- The options need a sentence each to be told apart.
- Give every Radio in a group the same name and wrap the group in a FormSection, whose title is its legend.
- Order the options by how often they are picked, the default first.

## Use something else when
- For a short list where the labels say enough. → `Select` ([card](select.md))
- For switching the view of what is on screen. → `SegmentedControl` ([card](segmented-control.md))

## Variants
- `Radio`: One of a set inside a `FormSection` whose title names the group; the section gives its radios one group name, unique on the page. Pass `name` only to split a section into several groups.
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
- `Checkbox` and `Radio` keep the native input (visually restyled, not `sr-only`), so keyboard and screen-reader behaviour are the platform's; a `Checkbox` without a visible label requires `aria-label` at the type level.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Radio | `checked` (required) | `boolean` |  | Whether this option is the chosen one. Controlled: set it from your state for each radio in the group. |
| Radio | `onChange` (required) | `() => void` |  | Called when the person picks this option. It takes no argument; set your state to this radio's value. |
| Radio | `label` (required) | `ReactNode` |  | The option's visible label, bound to the radio so a click on it picks the option. |
| Radio | `name` | `string` |  | The group, shared by its radios and unique in the document: two groups with one name are one group to the browser. Inside a `FormSection`, leave it unset and the section names its radios as one group; set it only to split one section into several groups. |
| Radio | `help` | `ReactNode` |  | One line of guidance under the label. |
| Radio | `disabled` | `boolean` |  | Greys the label and stops the option from being picked. |
| Radio | `className` | `string` | `''` |  |

## Taste rules that name it
- T-14 Use the kit component when one covers the job: Never hand-roll markup the kit already covers. Pick from the 58-component core first (`llms.txt`); a specialist only when the core has nothing. These raw elements have kit components (see TASTE.md).
- T-22 Section navigation is SectionBand, never a control: An app's sections are a `SectionBand`, and each section is a route. A `Select`, a `SegmentedControl` or `ToggleChips` is never navigation. A view kept only in component state is a bug, because it cannot be linked or reloaded.
- T-23 One choice control per job: Pick the control by the job (see TASTE.md).
- T-27 Settings groups follow their content: On a settings page (see TASTE.md).
- T-37 Never ask for a raw id: Every entity reference (a principal, secret, product, cluster, org or resource) is picked with `SearchSelect`, fed by the list or search API. Show the mono id as the sublabel, and use `allowCustom` as the escape hatch.

## Example

The code the site runs on its Radio page (`#/radio`), which has 1 more.

```tsx
import { useState } from 'react';
import { FormSection, Radio } from '@iluisa/strata/kit';

// FormSection is the group: a fieldset whose legend names the choice, and it
// gives its radios one group name, so the radios need none of their own.
export default function Group() {
  const [visibility, setVisibility] = useState('private');
  return (
    <FormSection title="Visibility" className="page-content-read">
      <div className="space-y-3">
        <Radio
          checked={visibility === 'private'}
          onChange={() => setVisibility('private')}
          label="Private"
          help="Only people you add."
        />
        <Radio
          checked={visibility === 'internal'}
          onChange={() => setVisibility('internal')}
          label="Internal"
          help="Everyone in the organization."
        />
        <Radio
          checked={visibility === 'public'}
          onChange={() => setVisibility('public')}
          label="Public"
          disabled
          help="Turned off by your organization."
        />
      </div>
    </FormSection>
  );
}
```
