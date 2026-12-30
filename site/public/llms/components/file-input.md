# FileInput

> A file handed to the product: one drop well that is the native file input, with a preview of what was chosen.

Import: `import { FileInput } from '@iluisa/strata/kit';` · Core component. · Category: Forms.

## When to use it
- An upload of one file: a logo, a certificate, a key file.
- Say the accepted types and size in help ("PNG or SVG, 64 KB or smaller") and pass accept to match.
- Pass onClear so the person can remove what they chose.
- Pass previewSrc for an image, so the choice is shown, not just named.

## Use something else when
- For pasted text such as a JSON document; use a Textarea in a Field. → `Field` ([card](field.md))

## It replaces
- `<input type="file" hidden>` + `<button>`: two controls for one action; FileInput is one tab stop, a real file input named by its label.

## Variants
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
- Pass the failure sentence to `error`; it is said once, under the field.
- Write labels in sentence case: "Display name", "Allowed origins".

## Don't
- Put the help text inside the label; it would be read on every focus.
- Draw your own line of red text under a field.

## Accessibility
- With `error`, the control gets `aria-invalid` and the sentence is `role="alert"`, so it is announced; `required` sets the native attribute and the asterisk is `aria-hidden`.
- `FileInput` is one real `<input type="file">` stretched over the well: one tab stop, named by the field label; the preview is `aria-hidden`.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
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

## Taste rules that name it
- T-14 Use the kit component when one covers the job: Never hand-roll markup the kit already covers. Pick from the 58-component core first (`llms.txt`); a specialist only when the core has nothing. These raw elements have kit components (see TASTE.md).
- T-22 Section navigation is SectionBand, never a control: An app's sections are a `SectionBand`, and each section is a route. A `Select`, a `SegmentedControl` or `ToggleChips` is never navigation. A view kept only in component state is a bug, because it cannot be linked or reloaded.
- T-23 One choice control per job: Pick the control by the job (see TASTE.md).
- T-27 Settings groups follow their content: On a settings page (see TASTE.md).
- T-37 Never ask for a raw id: Every entity reference (a principal, secret, product, cluster, org or resource) is picked with `SearchSelect`, fed by the list or search API. Show the mono id as the sublabel, and use `allowCustom` as the escape hatch.

## Example

The code the site runs on its FileInput page (`#/file-input`), which has 1 more.

```tsx
import { useState } from 'react';
import { FileInput } from '@iluisa/strata/kit';

const TYPES = ['image/svg+xml', 'image/png'];

export default function FileInputExample() {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string>();
  return (
    <div className="page-content-read grid grid-cols-2 gap-4">
      <FileInput
        label="Logo"
        help="PNG or SVG, 64 KB or smaller."
        error={error}
        accept={TYPES.join(',')}
        fileName={file?.name}
        onSelect={(f) => {
          // `accept` only filters the picker; a drop or "All files" still needs the check.
          if (!TYPES.includes(f.type)) { setFile(null); setError('A logo must be a PNG or an SVG.'); return; }
          if (f.size > 64 * 1024) { setFile(null); setError('A logo must be 64 KB or smaller.'); return; }
          setError(undefined);
          setFile(f);
        }}
        onClear={() => setFile(null)}
      />
      <FileInput label="Favicon" error="A favicon must be a PNG or an SVG." onSelect={() => {}} />
    </div>
  );
}
```
