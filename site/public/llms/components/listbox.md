# Listbox

> A button that opens a list of options that are more than their labels: a hint, an icon, a disabled reason.

Import: `import { Listbox } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Forms.

## When to use it
- An option needs more than its label: a hint that tells options apart (roles, region latency, size), an icon, or a disabled option kept in view.
- In a form, inside a Field like any control; the trigger takes the Field's label, so no ariaLabel is needed there.
- Use compact and quiet in a toolbar or a side panel (a time range, a branch).

## Use something else when
- For a value whose options are only labels, in a form or anywhere: Select. → `Select` ([card](select.md))
- For a long list the person searches. → `SearchSelect` ([card](search-select.md))
- For actions rather than values. → `Menu` ([card](menu.md))

## Variants
- `Listbox option.hint / disabled`: Muted secondary text to the right of a label; an option kept visible but not choosable.
- `Listbox option.group`: Consecutive options under one header, drawn as a named group.
- `Listbox compact`: An inline picker in a toolbar, such as a branch picker.
- `Listbox triggerLabel`: A trigger that shows something other than the selected option's label.
- `PickerOption.sublabel`: A second line, usually the id, so the raw value stays visible beside the name.
- `PickerOption.chosenLabel`: Shorter text for the closed control once chosen ("Madrid (GMT+1)"), so a narrow form column shows the choice whole; the list row keeps its label and sublabel.

## States
- closed
- open
- highlighted option
- selected option (check, or tint)
- disabled option
- no options / no matches
- loading (spinner, "Searching…")
- disabled control

## Do
- Prefer `Select` in a form (it submits, resets and validates like a `<select>`); use `Listbox` when an option is more than its label.
- Put the control in a `Field`: the trigger takes the field's label and help, as an input does. Pass `ariaLabel` only when there is no visible label (a toolbar picker), and never beside a `Field` label.

## Don't
- Use `Listbox` as section navigation.
- Use `allowCustom` where a typo would point at the wrong thing silently.

## Accessibility

### Listbox
- Both triggers are named by their label followed by the value they show ("Region us-east-1"), through `aria-labelledby`, so the name begins with the words on screen. The label is the enclosing `Field`'s, or `ariaLabel` (kept for assistive technology), or `ariaLabelledBy`.
- `Listbox` is the select-only combobox: the trigger is `role="combobox"` with `aria-expanded`, `aria-controls` and `aria-activedescendant`, and focus stays on it. Enter, Space, Up or Down open it with the selected option active; Up and Down move over enabled options, Home and End jump, PageUp and PageDown move a page, typing jumps to the next option starting with those letters, Enter or Space selects, Tab selects and moves on, and Escape closes and keeps focus on the trigger. Options are `role="option"` with `aria-selected`.

### MultiSearchSelect
- `MultiSearchSelect` chips are a list named by the label; each has a 24 by 24 remove button named "Remove <label>". After a removal focus moves to the next chip, else the previous one, else the picker. The picker's name says what is chosen ("Reviewers 2 chosen: Lee Wong, Ana Ruiz. Add a reviewer…"), and each add or removal is said in a polite status.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Listbox | `value` (required) | `T` |  | The chosen option's `value`. Controlled: pass the new value back on `onChange`. |
| Listbox | `onChange` (required) | `(value: T) => void` |  | Called with the option the person picks. Disabled options cannot be picked. |
| Listbox | `options` (required) | `ListboxOption<T>[]` |  | The choices, in display order. Each may carry a `hint` and be `disabled`. |
| Listbox | `placeholder` | `string` |  | The trigger's text while `value` matches no option. |
| Listbox | `compact` | `boolean` |  | When true, renders compact (smaller height and padding), for an inline selector such as a branch picker. |
| Listbox | `disabled` | `boolean` |  | Stops the list from opening. |
| Listbox | `className` | `string` |  |  |
| Listbox | `triggerLabel` | `ReactNode` |  | Override the rendered trigger label. By default the selected option's `label` is shown. Use this when the trigger should show an icon or custom layout that the listbox row doesn't. |
| Listbox | `ariaLabel` | `string` |  | The control's name when no visible label names it (a toolbar picker). Read before the chosen value ("Time range, Last 24 hours"). Inside a `Field` the field's label names it and this is not needed. |
| Listbox | `ariaLabelledBy` | `string` |  | The id of a visible label elsewhere on the page that names the control, when it is not inside a `Field`. |
| Listbox | `quiet` | `boolean` |  | Inline text with a chevron, no box: a selector inside a sentence or a section heading's row ("invoices ▾"). |

## Taste rules that name it
- T-23 One choice control per job: Pick the control by the job (see TASTE.md).
- T-37 Never ask for a raw id: Every entity reference (a principal, secret, product, cluster, org or resource) is picked with `SearchSelect`, fed by the list or search API. Show the mono id as the sublabel, and use `allowCustom` as the escape hatch.

## Example

The code the site runs on its Listbox page (`#/listbox`), which has 1 more.

```tsx
import { useState } from 'react';
import { Field, Listbox } from '@iluisa/strata/kit';

export default function WithHints() {
  const [roleset, setRoleset] = useState('owner');
  return (
    <div className="page-content-read">
      <Field label="Roleset">
        <Listbox
          value={roleset}
          onChange={setRoleset}
          options={[
            { value: 'owner', label: 'Owner', hint: '4 roles' },
            { value: 'editor', label: 'Editor', hint: '3 roles' },
            { value: 'viewer', label: 'Viewer', hint: '1 role' },
            { value: 'billing', label: 'Billing', hint: 'Needs an owner', disabled: true },
          ]}
        />
      </Field>
    </div>
  );
}
```
