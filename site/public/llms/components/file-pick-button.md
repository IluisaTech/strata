# FilePickButton

> A button that opens the file chooser and hands over the picked files, nothing else: a paperclip in a message box, "Upload" in a toolbar.

Import: `import { FilePickButton } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Actions.

## When to use it
- An attach or upload action whose files show elsewhere (chips under a message box, a list).
- Name an icon-only button with label: "Attach files".

## Use something else when
- For a labelled form field with a preview of the file; that is a file input. → `FileInput` ([card](file-input.md))

## It replaces
- a hidden `<input type="file">` clicked from a div: two tab stops or none, and picking the same file twice fires once; FilePickButton is one named button that clears.

## Variants
- `FilePickButton size="icon-sm"`: The paperclip in a message box; `label` names it ("Attach files").
- `FilePickButton`: A text button ("Upload files") in a toolbar.
- `FilePickButton multiple / accept`: Several files at once; limit the chooser to types.
- `FilePickButton disabledReason`: Why picking is off now ("Join the channel to attach files").

## States
- Default
- Disabled with a reason

## Do
- Show what was picked next to it (chips with a remove control) and upload from there.
- Accept a drop on the surrounding area too, with the same handler.
- Name an icon-only button with what it does: "Attach files".

## Don't
- Use it where a labelled field with a preview fits; that is `FileInput`.
- Build your own hidden input and click it from a div.
- Disable it without saying why.

## Accessibility
- It is one `Button`; the input is hidden and out of the tab order, so the button is the only stop.
- An icon size takes `label` as its accessible name; a disabled button reads its reason.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| FilePickButton | `onFiles` (required) | `(files: File[]) => void` |  | Called with the files picked (one or more). Never called with none. |
| FilePickButton | `label` (required) | `string` |  | The button's text. With an icon size, its accessible name instead (required then). |
| FilePickButton | `icon` | `ReactNode` |  | The button's glyph (a paperclip). Decorative. |
| FilePickButton | `multiple` | `boolean` | `false` | Lets the chooser take several files. Defaults to `false`. |
| FilePickButton | `accept` | `string` |  | MIME types and extensions, as the `accept` attribute takes them. |
| FilePickButton | `variant` | `ButtonVariant` | `'ghost'` | Defaults to `ghost`. |
| FilePickButton | `size` | `'icon' \| 'sm' \| 'md' \| 'icon-sm'` | `'sm'` | Defaults to `sm`. An icon size draws the glyph alone and names the button with `label`. |
| FilePickButton | `disabled` | `boolean` | `false` |  |
| FilePickButton | `disabledReason` | `string` |  | Why it is disabled, read with the button and shown as its tip. |
| FilePickButton | `className` | `string` | `''` |  |

## Example

The code the site runs on its FilePickButton page (`#/file-pick-button`).

```tsx
import { FilePickButton } from '@iluisa/strata/kit';
import { Paperclip, Upload } from 'lucide-react';
import { useState } from 'react';

export default function AttachAndUpload() {
  const [picked, setPicked] = useState<string[]>([]);
  const add = (files: File[]) => setPicked((p) => [...p, ...files.map((f) => f.name)]);
  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-2">
        <FilePickButton size="icon-sm" label="Attach files" multiple icon={<Paperclip aria-hidden className="h-4 w-4" />} onFiles={add} />
        <FilePickButton variant="secondary" label="Upload files" multiple icon={<Upload aria-hidden className="h-4 w-4" />} onFiles={add} />
        <FilePickButton size="icon-sm" label="Attach an image" accept="image/*" icon={<Paperclip aria-hidden className="h-4 w-4" />} disabled disabledReason="Join the channel to attach files" onFiles={add} />
      </div>
      <p className="text-small text-ink-muted">{picked.length ? picked.join(', ') : 'Nothing picked yet.'}</p>
    </div>
  );
}
```
