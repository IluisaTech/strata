# CopyButton

> Copies a value to the clipboard and says so; a glyph beside a value, or "Copy" on a control row.

Import: `import { CopyButton } from '@iluisa/strata/kit';` · Core component. · Category: Actions.

## When to use it
- Beside an id, a URL or a token the reader will paste elsewhere.
- Say what is copied with what ("the cluster id").

## Use something else when
- For an id with its own truncation and mono. → `IdMeta` ([card](id-meta.md))
- For a shell command. → `CommandBlock` ([card](command-block.md))

## It replaces
- `CopyCommandButton`: folded in 0.2.0; text → value.
- Local copy buttons: the clipboard fallback and the "Copied" status are done once here.

## Variants
- `variant="icon"`: A glyph beside a value: an id, a URL.
- `variant="text"`: The glyph and "Copy", on a control row.

## States
- idle
- copied (two seconds)
- refused (how to copy by hand)

## Do
- Say what is copied with `what` ("the cluster id").

## Don't
- Copy something the reader cannot see.

## Accessibility
- Named "Copy <what>"; "Copied" is said once through a status.
- A refused copy is shown and said.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| CopyButton | `value` (required) | `string` |  | What goes on the clipboard. |
| CopyButton | `label` | `string` | `'Copy'` | The button's words (`text`) and the start of its name: "Copy". |
| CopyButton | `what` | `string` |  | What is copied, for the name: "Copy the cluster id". |
| CopyButton | `variant` | `'icon' \| 'text'` | `'icon'` | `icon` (default): a square ghost glyph button, for beside a value. `text`: the glyph and the label, for a control row. |
| CopyButton | `size` | `'sm' \| 'md'` | `'sm'` | `sm` (default) or `md`, as `Button`'s sizes. |
| CopyButton | `onCopied` | `(() => void)` |  | Called once the value is on the clipboard (a show-once secret the page tracks). |
| CopyButton | `className` | `string` | `''` |  |

## Example

The code the site runs on its CopyButton page (`#/copy-button`).

```tsx
import { CopyButton } from '@iluisa/strata/kit';

export default function IconAndText() {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm">
        <span className="font-mono text-ink">cl_7f3a92c1</span>
        <CopyButton value="cl_7f3a92c1" what="the cluster id" />
      </div>
      <CopyButton value="https://payments.example.com" variant="text" label="Copy URL" />
    </div>
  );
}
```
