# Drawer

> A side panel over a readable page, for a form or a record beside the list it came from.

Import: `import { Drawer } from '@iluisa/strata/kit';` · Core component. · Category: Overlays.

## When to use it
- Editing a thing without leaving its list; a record too long for a ReadoutSplit.
- Put the submit in footer; pinFooter when the body scrolls.
- side="left" for a filter set or navigation.

## Use something else when
- For a short confirm or a two-field form. → `Dialog` ([card](dialog.md))
- For a row's facts beside its list. → `ReadoutSplit` ([card](readout-split.md))

## It replaces
- `SidePanel`: folded in 0.2.0: width → size.
- Flyout as a sheet: a `Flyout` turns into a sheet on a phone by itself; a sheet you open on purpose is a `Drawer`.

## Variants
- `side="right"`: The default: a create or edit form, a record.
- `side="left"`: Navigation or a filter set that belongs to the left edge.
- `size`: `md` for a form, `lg` for a record, `xl` for a form with a side column.
- `footer / pinFooter`: The buttons, on the bottom edge when the body scrolls.

## States
- open
- closed
- scrolling body with pinned footer

## Do
- Keep the page behind it readable; that is why it is a drawer and not a dialog.
- Put the submit in the footer.

## Don't
- Open a drawer from a drawer.
- Use it for a yes/no question; that is `Dialog kind="confirm"`.

## Accessibility
- The dialog focus contract: focus in, Tab inside, Escape and the scrim close, focus back to the opener.
- Close is the last control in the tab order.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Drawer | `open` (required) | `boolean` |  | Whether the drawer is shown. The caller holds this and sets it false in `onClose`. |
| Drawer | `title` (required) | `string` |  | The drawer's heading and accessible name. |
| Drawer | `onClose` (required) | `() => void` |  | Called on Escape, a press on the scrim or the close button. Focus then returns to the control that opened it. |
| Drawer | `children` (required) | `ReactNode` |  | The drawer's body: a form or a record. It scrolls when it is taller than the panel. |
| Drawer | `side` | `'left' \| 'right'` | `'right'` | The edge it comes in from. |
| Drawer | `size` | `'md' \| 'lg' \| 'xl'` | `'md'` | `md` (28rem) for a form, `lg` (42rem) for a record, `xl` for a form with a side column. |
| Drawer | `description` | `ReactNode` |  | One line under the title; behind the "?" unless it is a fact or a consequence. |
| Drawer | `explain` | `'toggle' \| 'inline'` |  | Overrides where `description` goes: `inline` always shows it under the title, `toggle` always puts it behind the "?". By default a short line or a consequence is inline and anything else is behind the "?". |
| Drawer | `footer` | `ReactNode` |  | The buttons, pinned to the bottom edge when the body scrolls. |
| Drawer | `pinFooter` | `boolean` |  | The footer stays on the bottom edge whatever the body holds. |
| Drawer | `lockScroll` | `boolean` |  | Stops the page behind from scrolling while the drawer is open. Off by default, so the page stays scrollable; set it when the drawer is truly modal over a long document. |
| Drawer | `focusTitle` | `boolean` |  | Focus the title on open instead of the first field. |

## Taste rules that name it
- T-16 Folded names are deprecated: The 30 names folded in 0.2.0 still render, but new code uses their replacement. `DEPRECATIONS` in `@iluisa/strata/kit` lists every one. Some examples (see TASTE.md).

## Example

The code the site runs on its Drawer page (`#/drawer`), which has 2 more.

```tsx
import { useState } from 'react';
import { Button, Drawer, Field, Input } from '@iluisa/strata/kit';

export default function AForm() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Edit variables</Button>
      <Drawer
        open={open}
        title="Environment variables"
        description="Changes apply on the next deploy."
        onClose={() => setOpen(false)}
        footer={(
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => setOpen(false)}>Save</Button>
          </>
        )}
      >
        <div className="space-y-4">
          <Field label="LOG_LEVEL"><Input defaultValue="info" /></Field>
          <Field label="REGION"><Input defaultValue="us-east" /></Field>
        </div>
      </Drawer>
    </>
  );
}
```
