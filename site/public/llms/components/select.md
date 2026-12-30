# Select

> One value from a short, fixed list: the kit's own button and list, never the operating system's popup, over a real select that submits, resets and validates with the form.

Import: `import { Select } from '@iluisa/strata/kit';` · Core component. · Category: Forms.

## When to use it
- Up to about a dozen options that need no search or description.
- Put it in a Field for its label; give it aria-label when it stands alone in a toolbar.
- Use compact in a toolbar or a table header.
- Group options with optgroup; give a placeholder when nothing is chosen yet, and required to ask for a choice.

## Use something else when
- For a long list, or options that need searching. → `SearchSelect` ([card](search-select.md))
- For two to four views of the same thing, all visible. → `SegmentedControl` ([card](segmented-control.md))
- For a choice among options that each carry a hint, shown inline. → `Listbox` ([card](listbox.md))

## It replaces
- `<select className="…">`: a raw select opens the operating system's popup; Select opens the kit's list, with the house chevron, focus and compact size (native keeps the platform picker on purpose).

## Variants
- `Input compact`: A 28px field with small text in an inline row of small actions, beside a `Select compact`.
- `Select compact`: A 28px select in a row of small actions; `containerClassName="w-auto"` sizes it to its longest option.
- `Select placeholder`: Faint text while nothing is chosen; with `required`, submitting without a choice shows the field's error.
- `Select <optgroup>`: Options under headers (regions by continent); a disabled `<option>` stays listed but cannot be chosen.
- `Select native`: The platform's own picker, for an app that wants it; `multiple` and `size` always draw it.

## States
- default
- Select open (the list grows from the trigger at the float elevation)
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
- Use a native `<select>` or checkbox in a screen; `Select native` is the opt-in for the platform picker.
- Put the help text inside the label; it would be read on every focus.
- Use `Select` for an entity out of many; that is `SearchSelect`.
- Draw your own line of red text under a field.

## Accessibility
- With `error`, the control gets `aria-invalid` and the sentence is `role="alert"`, so it is announced; `required` sets the native attribute and the asterisk is `aria-hidden`.
- `Select` is the WAI-ARIA select-only combobox: a `role="combobox"` button named by the field label, showing its value, with focus kept on it while the list is open (`aria-activedescendant`). Enter, Space, Up or Down open it at the chosen option, which is scrolled into view; Up and Down move over enabled options, Home and End jump, PageUp and PageDown move a page, typing jumps to the next option starting with those letters, Enter or Space picks, Tab picks and moves on, and Escape closes. `<optgroup>`s are `role="group"`s named by their headers. A press on the label focuses it without opening it.
- `Select` keeps a real `<select>` underneath, hidden from people and assistive technology: it carries `name` into a form submit, follows `form.reset()`, and its `required` check shows as the field's error (focus moves to the trigger) instead of the browser's bubble. `onChange` gets a real `change` event, and `ref` is that element.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Select | `containerClassName` | `string` |  | Width of the control's wrapper. The chevron is positioned against this, so a select that is narrower than its wrapper draws the chevron away from — or on top of — its own text. Pass `w-auto` here, not on the select, when the control should size to its longest option. |
| Select | `compact` | `boolean` |  | A 28 px control with smaller text, for a row of small actions such as a card's status menu. Not `size`, which is the native list-box row count. |
| Select | `placeholder` | `string` |  | The faint text shown while nothing is chosen (the value is `''`). Adds a hidden empty option, so `required` asks for a choice. |
| Select | `native` | `boolean` |  | The platform's own popup instead of the kit's list: the operating system's picker, for an app that wants it. `multiple` and `size` always draw the platform control. |

## Taste rules that name it
- T-14 Use the kit component when one covers the job: Never hand-roll markup the kit already covers. Pick from the 58-component core first (`llms.txt`); a specialist only when the core has nothing. These raw elements have kit components (see TASTE.md).
- T-22 Section navigation is SectionBand, never a control: An app's sections are a `SectionBand`, and each section is a route. A `Select`, a `SegmentedControl` or `ToggleChips` is never navigation. A view kept only in component state is a bug, because it cannot be linked or reloaded.
- T-23 One choice control per job: Pick the control by the job (see TASTE.md).
- T-27 Settings groups follow their content: On a settings page (see TASTE.md).
- T-37 Never ask for a raw id: Every entity reference (a principal, secret, product, cluster, org or resource) is picked with `SearchSelect`, fed by the list or search API. Show the mono id as the sublabel, and use `allowCustom` as the escape hatch.

## Example

The code the site runs on its Select page (`#/select`), which has 3 more.

```tsx
import { useState } from 'react';
import { Field, Select } from '@iluisa/strata/kit';

export default function InAField() {
  const [visibility, setVisibility] = useState('private');
  return (
    <div className="page-content-read">
      <Field label="Visibility" htmlFor="visibility" help="Who can find this repository.">
        <Select id="visibility" value={visibility} onChange={(e) => setVisibility(e.target.value)}>
          <option value="private">Private</option>
          <option value="internal">Internal</option>
          <option value="public">Public</option>
        </Select>
      </Field>
    </div>
  );
}
```
