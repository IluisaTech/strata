# FormActions

> The one footer of a form or dialog: a destructive action on the left, Cancel then the primary on the right.

Import: `import { FormActions } from '@iluisa/strata/kit';` · Core component. · Category: Actions.

## When to use it
- At the end of every form, dialog and side panel that saves something.
- Repeat a disabled primary's reason in note.

## Use something else when
- For a page's own actions, put them in the heading. → `PageHeading` ([card](page-heading.md))
- For a yes/no confirm with no fields. → `Dialog` ([card](dialog.md))

## It replaces
- A hand-laid flex row of buttons: the order (Cancel, then the primary, last) and the sticky footer come with FormActions.

## Variants
- `FormActions sticky`: Pins the footer to the bottom of a long scrolling page form.
- `FormActions note`: One line on the left: why the primary is disabled, or what happens next.
- `FormActions secondary`: Anything else (Test, Save draft), between Cancel and the primary.

## States
- FormActions plain
- FormActions sticky
- step done (check)
- step current (accent)
- step ahead
- step selectable (button)
- compact (below md, one line)

## Do
- Pass the submit as a primary `Button` in `primary`, and Cancel in `cancel`.
- Use `FormActions` without `sticky` inside a `Drawer` footer.
- Give the stepper a name for the flow: "Setup progress".

## Don't
- Put the primary left of Cancel.
- Draw your own step indicator.
- Let a person jump ahead past an unanswered step unless `canSelect` says it is safe.

## Accessibility
- `FormActions` renders its buttons in DOM order Cancel, secondary, primary, so Tab reaches the primary last.
- Step numbers and checks are `aria-hidden`; a selectable step is a native button with an accent focus ring.
- Below md the ordered list is hidden and the one-line "Step n of m" text is what is read.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| FormActions | `primary` (required) | `ReactNode` |  | The submit, as a `Button` (variant primary). Rendered last. |
| FormActions | `cancel` | `ReactNode` |  | Usually `<Button onClick={onCancel}>Cancel</Button>`. Rendered before the primary. |
| FormActions | `secondary` | `ReactNode` |  | Anything else (Test, Save draft). Between Cancel and the primary. |
| FormActions | `destructive` | `ReactNode` |  | A destructive action (Delete …), as an outlined `variant="danger"` button. It sits on the far left, away from the primary, so the two are never reached by the same reflex. |
| FormActions | `note` | `ReactNode` |  | One line on the left: why the primary is disabled, or what happens next. |
| FormActions | `sticky` | `boolean` | `false` | Pins the footer to the bottom of a scrolling page, with a top rule and a translucent backdrop. Off by default. |
| FormActions | `className` | `string` | `''` |  |

## Taste rules that name it
- T-34 Buttons name the action; one primary per page: A button label is the verb and the object ("Create bucket", "Delete 3 files"). A page has one primary action, in its `PageHeading`. Every other action is secondary. A dialog's confirm comes from `Dialog`. In a row of buttons the primary is last, at the trailing end: `FormActions`, a dialog's footer and `Toolbar` all draw it there.
- T-42 Aim for the instrument look: Aim for dense but calm instrument panels: a run header with a status pill and elapsed time, fact rows, node grids, a step rail, cost tables, and curves with bands and markers. Keep the copy discipline (T-33) and the neutral accent (T-02).

## Example

The code the site runs on its FormActions page (`#/form-actions`), which has 2 more.

```tsx
import { Button, FormActions } from '@iluisa/strata/kit';

export default function Footer() {
  return (
    <FormActions
      note="Nothing is created until you press Create."
      cancel={<Button>Cancel</Button>}
      primary={<Button variant="primary">Create</Button>}
    />
  );
}
```
