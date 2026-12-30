# Input

> A one-line text or search box in the house style, inside a Field for its label, help and error.

Import: `import { Input } from '@iluisa/strata/kit';` · Core component. · Category: Forms.

## When to use it
- Any single line of text: a name, a URL, a search.
- Put it in a Field; the Field gives it its label, help and error and wires them to it.
- Use prefix for a leading glyph (search) and suffix for a small trailing control (clear).

## Use something else when
- For a label, help and error around it; that is the Field. → `Field` ([card](field.md))
- For one value from a short fixed list. → `Select` ([card](select.md))
- For a value from a long or loaded list. → `SearchSelect` ([card](search-select.md))
- For a number chosen by feel inside a range. → `Slider` ([card](slider.md))
- For a number, with its unit and limits. → `NumberInput` ([card](number-input.md))
- For a date, or a date and time. → `DateInput` ([card](date-input.md))
- For a period from one date to another. → `DateRangeInput` ([card](date-range-input.md))
- For a time of day. → `TimeInput` ([card](time-input.md))
- For a time zone. → `TimeZoneSelect` ([card](time-zone-select.md))

## It replaces
- `<input className="…">`: a raw input with its own classes; Input carries the house height, focus, invalid look and adornments.

## Variants
- `Input prefix / suffix`: A leading glyph; a trailing glyph or control (a ghost `Button size="icon-sm"`), with the input padded to make room.
- `Input compact`: A 28px field with small text in an inline row of small actions, beside a `Select compact`.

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
| Input | `prefix` | `ReactNode` |  | A glyph inside the field's left edge, such as a search icon. Decorative: hidden from assistive technology. The input is padded to clear it. |
| Input | `suffix` | `ReactNode` |  | A glyph or a small control inside the field's right edge, such as a clear button (`Button size="icon-sm" variant="ghost"`). The input is padded to clear it, and a search field's native clear control is hidden. |
| Input | `containerClassName` | `string` | `'w-full'` | Layout of the wrapper when an adornment is present. |
| Input | `compact` | `boolean` | `false` | A 28px field with small text, for an inline row of small actions (as `Select compact`). Default `false`. |

## Taste rules that name it
- T-14 Use the kit component when one covers the job: Never hand-roll markup the kit already covers. Pick from the 58-component core first (`llms.txt`); a specialist only when the core has nothing. These raw elements have kit components (see TASTE.md).
- T-22 Section navigation is SectionBand, never a control: An app's sections are a `SectionBand`, and each section is a route. A `Select`, a `SegmentedControl` or `ToggleChips` is never navigation. A view kept only in component state is a bug, because it cannot be linked or reloaded.
- T-23 One choice control per job: Pick the control by the job (see TASTE.md).
- T-27 Settings groups follow their content: On a settings page (see TASTE.md).
- T-37 Never ask for a raw id: Every entity reference (a principal, secret, product, cluster, org or resource) is picked with `SearchSelect`, fed by the list or search API. Show the mono id as the sublabel, and use `allowCustom` as the escape hatch.

## Example

The code the site runs on its Input page (`#/input`), which has 1 more.

```tsx
import { Field, Input } from '@iluisa/strata/kit';

export default function InAField() {
  return (
    <div className="page-content-read grid grid-cols-2 gap-4">
      <Field label="Name" help="Lowercase, 3–63 characters.">
        <Input placeholder="payments" />
      </Field>
      <Field label="Name" error="A name must start with a letter.">
        <Input defaultValue="9payments" />
      </Field>
    </div>
  );
}
```
