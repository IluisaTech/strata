# Stepper

> The steps of a flow in order, where the person is, and what they answered so far.

Import: `import { Stepper } from '@iluisa/strata/kit';` · Core component. · Category: Navigation.

## When to use it
- A create flow of three to six steps that happen in order.
- Use rail beside the form when answers so far help the next step; row above it otherwise.
- Let canSelect allow jumping back to a finished step, never ahead.

## Use something else when
- For sections a person moves between freely. → `Tabs` ([card](tabs.md))
- For progress of a running job. → `Progress` ([card](progress.md))

## Variants
- `Stepper showSummary`: `segments`: each box shows its step's answer so far as a second line, for a long flow such as setting up a connection.
- `Stepper bar={false}`: `segments` with `phoneLine`: no progress bar under the phone line. The boxes never draw one; their top rules are the progress.
- `Stepper numbers={false}`: `segments`: no number badge; the number stays for screen readers.
- `Stepper phoneLine`: `segments`: below `sm` the strip becomes one line, "Step 2 of 5 · Location", for a flow whose page has its own Back.
- `Stepper variant="segments"`: Numbered segments under top rules (the rules are the progress), four to a line on a phone; every step is a button with `onSelect`, and the arrow keys move between them.
- `Stepper variant="row"`: A numbered line across the top of a short wizard.
- `Stepper variant="rail"`: A column where each step shows the answer given to it (`summary`).
- `Stepper onSelect / canSelect`: Makes reachable steps buttons; by default only completed steps are reachable.

## States
- step done (check)
- step current (accent)
- step ahead
- step selectable (button)
- compact (below md, one line)

## Do
- Pass the submit as a primary `Button` in `primary`, and Cancel in `cancel`.
- Give the stepper a name for the flow: "Setup progress".

## Don't
- Put the primary left of Cancel.
- Draw your own step indicator.
- Let a person jump ahead past an unanswered step unless `canSelect` says it is safe.

## Accessibility
- `Stepper` is a `<nav>` named by `label` ("Progress" by default) holding an `<ol>`; the current step's item has `aria-current="step"`.
- Step numbers and checks are `aria-hidden`; a selectable step is a native button with an accent focus ring.
- Below md the ordered list is hidden and the one-line "Step n of m" text is what is read.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Stepper | `steps` (required) | `StepItem[]` |  | The steps, in order. |
| Stepper | `current` (required) | `string` |  | The current step's `id`. An id not in `steps` falls back to the first step. |
| Stepper | `variant` | `'row' \| 'rail' \| 'segments'` | `'row'` | `row` (the default) is a numbered line across the top of a short wizard; `rail` is a column where each step shows its `summary`; `segments` is a row of numbered boxes under top rules. Below `md`, `row` and `rail` become one line, "Step 2 of 5 · Location". |
| Stepper | `onSelect` | `((id: string) => void)` |  | Makes reachable steps buttons. |
| Stepper | `canSelect` | `((id: string) => boolean)` |  | Which steps `onSelect` can reach. Default: in `row` and `rail`, the completed steps (never the current one); in `segments`, every step. |
| Stepper | `label` | `string` | `'Progress'` | The list's accessible name ("Setup progress"). |
| Stepper | `className` | `string` | `''` |  |
| Stepper | `phoneColumns` | `2 \| 4` | `4` | `segments` only: steps per line below `md` (default four). |
| Stepper | `showSummary` | `boolean` | `false` | `segments` only: each box shows its step's `summary` as a second line (the answer so far, "Now", "—") — a question-by-question flow's strip. |
| Stepper | `bar` | `boolean` | `true` | `segments` only: with `phoneLine`, a progress bar under the phone's "Step 2 of 5" line (default on). The boxes' top rules carry progress everywhere else, so no bar is drawn under them. |
| Stepper | `numbers` | `boolean` | `true` | `segments` only: the number badge in each box (default on). Off for a strip that is label + answer only; the number stays for screen readers. |
| Stepper | `phoneLine` | `boolean` | `false` | `segments` only: below `sm` the strip becomes one line, "Step 2 of 5 · Location" (with the bar under it when `bar`), instead of boxes in `phoneColumns` columns. For a flow whose page has its own Back. |

## Taste rules that name it
- T-34 Buttons name the action; one primary per page: A button label is the verb and the object ("Create bucket", "Delete 3 files"). A page has one primary action, in its `PageHeading`. Every other action is secondary. A dialog's confirm comes from `Dialog`. In a row of buttons the primary is last, at the trailing end: `FormActions`, a dialog's footer and `Toolbar` all draw it there.
- T-42 Aim for the instrument look: Aim for dense but calm instrument panels: a run header with a status pill and elapsed time, fact rows, node grids, a step rail, cost tables, and curves with bands and markers. Keep the copy discipline (T-33) and the neutral accent (T-02).

## Example

The code the site runs on its Stepper page (`#/stepper`), which has 2 more.

```tsx
import { Stepper } from '@iluisa/strata/kit';

export default function Row() {
  return (
    <Stepper
      label="New environment"
      current="details"
      steps={[
        { id: 'source', label: 'Source' },
        { id: 'details', label: 'Details' },
        { id: 'review', label: 'Review' },
      ]}
    />
  );
}
```
