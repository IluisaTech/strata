# Field

> A label, its control, help and an error, in one block; Input, Textarea and FileInput are the controls, TextField the common pair in one call.

Import: `import { Field, Input, TextField, Textarea, FileInput, FormSection } from '@iluisa/strata/kit';` · Core component. · Category: Forms.

## When to use it
- Every form control sits in a Field, so its label, help and error line up and are wired to it.
- Help says a constraint or a consequence ("Lowercase, 3–63 characters"); concepts go to docs.
- Show error only after the person has touched the field or pressed submit.
- Use TextField for a plain controlled text input; reach for Field + Input when you need prefix, suffix or native attributes.
- Group related fields under a FormSection heading.

## Use something else when
- For picking one value from a fixed list. → `Select` ([card](select.md))
- For picking from a long or searchable list. → `SearchSelect` ([card](search-select.md))
- For an on/off setting that takes effect at once. → `Switch` ([card](switch.md))
- For the form's submit and cancel buttons. → `FormActions` ([card](form-actions.md))

## It replaces
- `<input className="…">`: a hand-spelled input with its own label markup; Field wires label, help and error (aria-describedby) for you.

## Variants
- `Field help / error`: One line of help, or the field's own failure sentence, which replaces the help while set.
- `Field hideLabel / TextField hideLabel`: A search box or message box whose placeholder and surroundings name it: the label stays a real label, visually hidden.
- `Field htmlFor`: Only for a composite picker that cannot take the generated id.
- `Input prefix / suffix`: A leading glyph; a trailing glyph or control (a ghost `Button size="icon-sm"`), with the input padded to make room.
- `Textarea autosize`: Grows with its text up to `maxRows`, then scrolls (chat composers, comments).
- `Input compact`: A 28px field with small text in an inline row of small actions, beside a `Select compact`.
- `Radio`: One of a set inside a `FormSection` whose title names the group; the section gives its radios one group name, unique on the page. Pass `name` only to split a section into several groups.
- `RadioGroup`: Radios under one field label outside a `FormSection` (a choice inside a section whose heading is already louder than a legend): a `fieldset` whose legend is drawn as a `Field` label, naming its radios as one group, with one line of help or one error.
- `FormSection`: A titled group of fields in a long form: a 14px semibold legend over 13px labels, with a rule between consecutive sections.
- `FileInput`: A file handed to the product, with a preview of what was chosen and an optional remove control.

## States
- default
- disabled (neutral fill, faint ink)
- invalid (danger border, error sentence)
- required (asterisk and the required attribute)
- checked
- indeterminate
- disabled and checked (60% fill, tick kept)
- FileInput empty / previewing / focus-within

## Do
- Wrap every control in a `Field` (or use `TextField`) so the label is a real label.
- Pass the failure sentence to `error`; it is said once, under the field.
- Write labels in sentence case: "Display name", "Allowed origins".

## Don't
- Put the help text inside the label; it would be read on every focus.
- Draw your own line of red text under a field.

## Accessibility
- `Field` renders a `<label for>` bound to the control by a generated id, and points the control's `aria-describedby` at the help or error line.
- With `error`, the control gets `aria-invalid` and the sentence is `role="alert"`, so it is announced; `required` sets the native attribute and the asterisk is `aria-hidden`.
- `FileInput` is one real `<input type="file">` stretched over the well: one tab stop, named by the field label; the preview is `aria-hidden`.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Field | `label` (required) | `ReactNode` |  | The field's name, drawn as a real `<label>` bound to the control. |
| Field | `children` (required) | `ReactNode` |  | The control: an `Input`, `Select` or `Textarea` picks up the field's id, description and invalid state on its own. |
| Field | `hideLabel` | `boolean` | `false` | Keeps the label for screen readers and hides it from the eye. Only where the place already says what the field is (a search box in a panel headed "Search"); the placeholder never stands in for a label. Defaults to `false`. |
| Field | `help` | `ReactNode` |  | One line of guidance under the control, outside the label so it is not read as part of the name. Hidden while `error` is set. |
| Field | `error` | `ReactNode` |  | The field's own failure sentence. Replaces `help` while it is set. |
| Field | `required` | `boolean` | `false` | Marks the label with an asterisk and sets `required` on the control inside. Defaults to `false`. |
| Field | `htmlFor` | `string` |  | Only when the control cannot take the generated id (a composite picker). |
| Field | `className` | `string` | `''` |  |
| Input | `prefix` | `ReactNode` |  | A glyph inside the field's left edge, such as a search icon. Decorative: hidden from assistive technology. The input is padded to clear it. |
| Input | `suffix` | `ReactNode` |  | A glyph or a small control inside the field's right edge, such as a clear button (`Button size="icon-sm" variant="ghost"`). The input is padded to clear it, and a search field's native clear control is hidden. |
| Input | `containerClassName` | `string` | `'w-full'` | Layout of the wrapper when an adornment is present. |
| Input | `compact` | `boolean` | `false` | A 28px field with small text, for an inline row of small actions (as `Select compact`). Default `false`. |
| TextField | `label` (required) | `string` |  | The field's label. Visible unless `hideLabel`. |
| TextField | `value` (required) | `string` |  | The current text. Controlled: pass the new text back on `onChange`. |
| TextField | `onChange` (required) | `(v: string) => void` |  | Called with the new text on every keystroke. |
| TextField | `hideLabel` | `boolean` | `false` | Keeps the label for screen readers only, where the place already names the field (a search box under a "Search" heading). Defaults to `false`. |
| TextField | `type` | `string` | `'text'` | The input's `type` (`text`, `email`, `password`, `url` …). Defaults to `text`. |
| TextField | `required` | `boolean` |  | Marks the label with an asterisk and sets `required` on the input. |
| TextField | `placeholder` | `string` |  | Example text shown while the field is empty. Not a substitute for `label` or `help`. |
| TextField | `autoFocus` | `boolean` |  | Focuses the input when it mounts. Use it only for the first field of a dialog or a page whose one job is this field. |
| TextField | `help` | `ReactNode` |  | One line of guidance under the input. Hidden while `error` is set. |
| TextField | `error` | `ReactNode` |  | The field's own failure sentence, announced. Replaces `help` while it is set. |
| Textarea | `autosize` | `boolean` | `false` | Grows with its text from `minRows` to `maxRows` lines, then scrolls. No resize handle. Default `false`. |
| Textarea | `minRows` | `number` |  | With `autosize`: the fewest lines it shows. Default `rows` (4). |
| Textarea | `maxRows` | `number` | `12` | With `autosize`: the most lines it grows to before it scrolls. Default 12. |
| FileInput | `label` (required) | `ReactNode` |  | The field's visible label, bound to the file input. |
| FileInput | `onSelect` (required) | `(file: File) => void` |  | Called with the file the person picked or dropped. Only the first file is passed, and picking the same file again fires it again. |
| FileInput | `help` | `ReactNode` |  | One line of guidance under the well, such as the accepted types and size. Hidden while `error` is set. |
| FileInput | `error` | `ReactNode` |  | The field's own sentence — a pre-check's answer, or a failed upload's. |
| FileInput | `required` | `boolean` | `false` | Marks the label with an asterisk and sets `required` on the input. Defaults to `false`. |
| FileInput | `disabled` | `boolean` | `false` | Stops the picker from opening and disables the remove control. Defaults to `false`. |
| FileInput | `accept` | `string` |  | MIME types and extensions, as the `accept` attribute takes them. |
| FileInput | `previewSrc` | `string` |  | What to draw in the well: a data URI for a chosen file, or a served URL. |
| FileInput | `fileName` | `string` |  | The name beside the preview — the chosen file, or what is already held. |
| FileInput | `placeholder` | `string` | `'Choose a file, or drop one here'` | The text in the well while no `fileName` is set. Defaults to "Choose a file, or drop one here". |
| FileInput | `onClear` | `(() => void)` |  | Present ⇒ a Remove control is drawn beside the preview while there is a file (`fileName` or `previewSrc`). |
| FileInput | `clearLabel` | `string` | `'Remove'` | The remove control's text. Defaults to "Remove". |
| FileInput | `className` | `string` | `''` |  |
| FormSection | `title` (required) | `ReactNode` |  | The group's legend, drawn above its fields. |
| FormSection | `children` (required) | `ReactNode` |  | The group's fields. |
| FormSection | `description` | `ReactNode` |  | One sentence under the legend: what this group decides. Behind the "?" unless it is a fact, a status or a consequence. |
| FormSection | `className` | `string` | `''` |  |
| FormSection | `explain` | `'toggle' \| 'inline'` |  | Where `description` goes: `inline` always shows it under the legend, `toggle` always puts it behind the "?". Unset, the kit decides from the text. |

## Taste rules that name it
- T-14 Use the kit component when one covers the job: Never hand-roll markup the kit already covers. Pick from the 58-component core first (`llms.txt`); a specialist only when the core has nothing. These raw elements have kit components (see TASTE.md).
- T-22 Section navigation is SectionBand, never a control: An app's sections are a `SectionBand`, and each section is a route. A `Select`, a `SegmentedControl` or `ToggleChips` is never navigation. A view kept only in component state is a bug, because it cannot be linked or reloaded.
- T-23 One choice control per job: Pick the control by the job (see TASTE.md).
- T-27 Settings groups follow their content: On a settings page (see TASTE.md).
- T-37 Never ask for a raw id: Every entity reference (a principal, secret, product, cluster, org or resource) is picked with `SearchSelect`, fed by the list or search API. Show the mono id as the sublabel, and use `allowCustom` as the escape hatch.

## Example

The code the site runs on its Field page (`#/field`), which has 5 more.

```tsx
import { useState } from 'react';
import { TextField } from '@iluisa/strata/kit';

export default function TextFieldExample() {
  const [name, setName] = useState('');
  return (
    <div className="page-content-read">
      <TextField
        label="Bucket name"
        value={name}
        onChange={setName}
        required
        placeholder="assets-prod"
        help="Lowercase letters, numbers and dashes."
        error={
          /[^a-z0-9-]/.test(name) ? 'Use lowercase letters, numbers and dashes only.' : undefined
        }
      />
    </div>
  );
}
```
