# Dialog

> A modal form, or a confirm that asks one question and can make the reader type the name first. Open one from code with confirmDialog.

Import: `import { Dialog, confirmDialog, noticeDialog, DialogHost } from '@iluisa/strata/kit';` · Core component. · Category: Overlays.

## When to use it
- A short task that must finish before the page goes on, or a question before an action.
- Write the title as the question and the button as the verb.
- Use requireText for an action that destroys data.

## Use something else when
- For a long form or a record beside its list. → `Drawer` ([card](drawer.md))
- For a small control surface on a button. → `Popover` ([card](popover.md))
- For something that already happened. → `Toast` ([card](toast.md))

## It replaces
- `Modal`: folded in 0.2.0: kind="form".
- `TypedConfirm`: folded in 0.2.0: kind="confirm" requireText.
- A local confirm dialog: the kit has it: mount one DialogHost.
- `window.confirm`: ESLint routes it here.

## Variants
- `kind="form"`: A short form that blocks the page until it is done.
- `kind="confirm"`: A question before an action ("Delete rack-07?").
- `tone="danger"`: The action destroys or cannot be undone: the danger rule and fill.
- `requireText`: The name to type before a destructive action is enabled.
- `confirmDialog() / noticeDialog()`: From an event handler, without state; mount one `DialogHost`.

## States
- form
- confirm
- danger
- require text (disabled until it matches)
- busy
- error
- notice (one button)

## Do
- Write the title as the question and the button as the verb.
- Say in the body what will happen and what cannot be undone.
- Use `requireText` for an action that destroys data.

## Don't
- Use a dialog for a long form or a record; that is a `Drawer`.
- Close it while the action runs; it stays open while `busy`.

## Accessibility
- `role="dialog"`, `aria-modal`, named by its title and described by a confirm's body; focus moves in, Tab stays inside, Escape closes, focus returns.
- Focus opens on a Tab stop (a SegmentedControl's selected segment, a Toolbar's current item, a radio group's checked radio), and Tab steps over the stops a browser would use, so a roving widget or a radio group at either edge cannot let focus out. The page outside the dialog is `inert` while it is open, as `<dialog>.showModal()` makes it, live regions included; what they say meanwhile is said through the kit's announcer. A dialog opened from a Popover or a Menu item keeps Tab to itself, and the popover stays open under it. With nothing to focus, the panel holds focus and draws the focus ring.
- A `tone="danger"` confirm starts on Cancel, the least destructive action (the WAI-ARIA alert dialog pattern); any other confirm starts on the action. `focusCancel` sets either way.
- A `requireText` confirm starts in its field, and its action stays disabled until the name matches.

## Functions
- `confirmDialog(options: ConfirmOptions): Promise<boolean>`: Opens a confirm. Resolves `true` when the person confirms, `false` on Cancel, Escape or a click on the scrim. Needs a `DialogHost` mounted once. For a one-button notice use `noticeDialog`; for your own type-the-name label (`requireLabel`), render `<Dialog kind="confirm">`.
- `noticeDialog(options: NoticeOptions): Promise<boolean>`: Opens a one-button notice ("OK"): something the person must read before going on. Resolves `true` when acknowledged, `false` on Escape or a click on the scrim. Needs a `DialogHost` mounted once. A notice that need not stop the work is a toast (`pushToast`).

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Dialog | `open` (required) | `boolean` |  | Whether the dialog is shown. The caller holds this and sets it false in `onClose`. |
| Dialog | `title` (required) | `string` |  | The dialog's name; for a confirm, the question ("Delete rack-07?"). |
| Dialog | `onClose` (required) | `() => void` |  | Closes it (Escape, the scrim, Cancel). Ignored while `busy`. |
| Dialog | `kind` | `'form' \| 'confirm'` | `'form'` | `form` (default): the title, `children` and an optional `footer`. `confirm`: the question, `body` and a Cancel and confirm button pair. |
| Dialog | `tone` | `'default' \| 'danger'` |  | `danger`: an action that destroys or cannot be undone. |
| Dialog | `size` | `'md' \| 'lg' \| 'xl' \| 'full'` | `'md'` | `kind="form"`: the width. |
| Dialog | `children` | `ReactNode` |  | `kind="form"`: the content. `kind="confirm"`: drawn under the body. |
| Dialog | `footer` | `ReactNode` |  | `kind="form"`: the buttons row, pinned under the content: it never scrolls away in a tall form. |
| Dialog | `dirty` | `boolean` |  | `kind="form"`: the form holds input that closing would lose, so a click on the scrim does nothing (Escape and Cancel still close). By default the dialog notices typing in its own fields (any `input` event inside it) and resets when it closes; pass it when your form knows better (a picker that fires no `input` event, or a draft that was saved). |
| Dialog | `closeOnScrim` | `boolean \| (() => boolean)` |  | `kind="form"`: whether a click on the scrim closes the dialog, asked at the click when it is a function (`() => !picked.length`). Given, it decides alone and `dirty` is not consulted; absent, the scrim closes unless the form is dirty. Escape and Cancel still close. |
| Dialog | `describedBy` | `string` |  | `kind="form"`: the id of the text that says what the dialog is about, read with its name. |
| Dialog | `body` | `ReactNode` |  | `kind="confirm"`: what will happen, and what cannot be undone. |
| Dialog | `confirmLabel` | `string` | `"Confirm"` | `kind="confirm"`: the verb ("Delete cluster"). With `acknowledgeOnly`, "OK" unless set. |
| Dialog | `cancelLabel` | `string` | `"Cancel"` | `kind="confirm"`: the Cancel button's label. |
| Dialog | `onConfirm` | `(() => void)` |  | `kind="confirm"`: runs the action. The dialog stays open while `busy`; the caller closes it. |
| Dialog | `busy` | `boolean` | `false` | The action is running. The confirm button shows a spinner, Cancel is disabled, and Escape and the scrim do not close the dialog. |
| Dialog | `error` | `ReactNode` |  | The last attempt failed: one sentence (under the field, under the body, or with a form's `footer`, just above its buttons). |
| Dialog | `requireText` | `string` |  | `kind="confirm"`: the exact text to type before the action is enabled (folds `TypedConfirm`). |
| Dialog | `requireLabel` | `ReactNode` | `"Type <name> to confirm"` | `kind="confirm"` with `requireText`: the field's label, in your own words. |
| Dialog | `focusCancel` | `boolean` | `true with tone="danger", else false` | `kind="confirm"`: where focus starts. `true`: Cancel, the least destructive action; `false`: the action. A typed confirm starts in its field either way. |
| Dialog | `acknowledgeOnly` | `boolean` |  | `kind="confirm"`: one button only ("OK"), for a notice. |
| confirmDialog() | `title` (required) | `string` |  | The question, naming the thing: "Delete payments?". |
| confirmDialog() | `body` | `ReactNode` |  | What happens, in a sentence or two: the consequence, not a restatement of the title. |
| confirmDialog() | `confirmLabel` | `string` | `"Confirm"` | The confirm button's label, a verb: "Delete". |
| confirmDialog() | `cancelLabel` | `string` | `"Cancel"` | The cancel button's label. |
| confirmDialog() | `tone` | `'default' \| 'danger'` |  | `'danger'` for a destructive action: the confirm button takes the danger tone. |
| confirmDialog() | `requireText` | `string` |  | A name the person types to enable confirm (for a delete that cannot be undone). |
| confirmDialog() | `focusCancel` | `boolean` | `true with tone: 'danger'` | Where focus starts: `true` Cancel, `false` the action. A typed confirm starts in its field. |
| noticeDialog() | `title` (required) | `string` |  | What the person needs to know, naming the thing: "Export finished". |
| noticeDialog() | `body` | `ReactNode` |  | The detail, in a sentence or two. |
| noticeDialog() | `confirmLabel` | `string` | `"OK"` | The one button's label. |
| noticeDialog() | `dismissLabel` | `string` |  | The same as `confirmLabel` (the name some products already use); `confirmLabel` wins when both are set. |
| noticeDialog() | `tone` | `'default' \| 'danger'` |  | `'danger'` when the news is bad: the button takes the danger tone. |

## Taste rules that name it
- T-14 Use the kit component when one covers the job: Never hand-roll markup the kit already covers. Pick from the 58-component core first (`llms.txt`); a specialist only when the core has nothing. These raw elements have kit components (see TASTE.md).
- T-16 Folded names are deprecated: The 30 names folded in 0.2.0 still render, but new code uses their replacement. `DEPRECATIONS` in `@iluisa/strata/kit` lists every one. Some examples (see TASTE.md).
- T-18 Errors show the thrown value; no browser dialogs: Pass the caught value to `ErrorState` / `StateMessage kind="error"`. The trace id is on the error. A message literal is never the error. Never call `alert()`, `confirm()` or `prompt()` (see TASTE.md).
- T-34 Buttons name the action; one primary per page: A button label is the verb and the object ("Create bucket", "Delete 3 files"). A page has one primary action, in its `PageHeading`. Every other action is secondary. A dialog's confirm comes from `Dialog`. In a row of buttons the primary is last, at the trailing end: `FormActions`, a dialog's footer and `Toolbar` all draw it there.
- T-35 Destructive actions look and confirm alike: Revoke, Delete and Detach are `variant="danger"`, at the weight of the secondary buttons beside them. They confirm through `Dialog kind="confirm" tone="danger"` or `confirmDialog()`, whose confirm is the one filled danger button: the last step, so it carries the weight the page button does not. An irreversible delete of a named thing uses `requireText`. A dialog with fields is `Dialog kind="form"`, not a confirm.

## Example

The code the site runs on its Dialog page (`#/dialog`), which has 7 more.

```tsx
import { useState } from 'react';
import { Button, Dialog } from '@iluisa/strata/kit';

export default function Confirm() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Restart service</Button>
      <Dialog
        open={open}
        kind="confirm"
        title="Restart payments?"
        body="Each replica restarts in turn; requests keep being served."
        confirmLabel="Restart"
        onConfirm={() => setOpen(false)}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
```
