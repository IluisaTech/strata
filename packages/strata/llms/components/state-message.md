# StateMessage

> The one message for a region with nothing to show: empty, nothing matches, failed, refused, not set up, or off. What, why, who can fix it, one action.

Import: `import { StateMessage } from '@iluisa/strata/kit';` · Core component. · Category: Feedback and states.

## When to use it
- Inside a kit component you rarely write it: its state draws it in the frame.
- On its own for a region the kit does not draw: a canvas, a custom panel.
- compact in a table body, a list or a section of a longer page.

## Use something else when
- For a page-level note about the page. → `Callout` ([card](callout.md))
- For a field's own failure. → `InlineError` ([card](inline-error.md))

## It replaces
- `EmptyState`: folded in 0.2.0: kind="empty" (or "empty-filtered" with onClear).
- `NotAvailable`: folded in 0.2.0: kind="unconfigured" gate={…}.
- `UnconfiguredState`: folded in 0.2.0: kind="unconfigured".
- A local access-denied state: kind="denied".

## Variants
- `kind="empty"`: A read that succeeded with nothing in it.
- `kind="empty-filtered"`: Filters hide everything; `onClear` adds "Clear filters".
- `kind="error"`: A failed read; the sentence and trace come from the thrown value (`error`), with Retry (`onRetry`).
- `kind="denied"`: The reader may not see this; `who` names whom to ask.
- `kind="unconfigured"`: Not set up yet; with `gate` the gate's needs become the who-line, under `what` (default: the gate's reason, else the `feature` sentence, "Health is not set up yet.") and `why` (folds NotAvailable).
- `kind="off"`: Set up but switched off.
- `compact`: One line, for a table body, a list or a section of a longer page.

## States
- each kind, full and compact
- with and without an action
- error with Retry and with a refusal (no Retry)

## Do
- Say what the region would show and why it does not, in one sentence.
- Name who can fix it as a role ("an org admin"), not a person.
- Give at most one action. It is `secondary` (or a `link`) when the page already has its primary, as a list page's heading does (T-34); `primary` only when the empty state is the whole page.

## Don't
- Draw it beside the data component; pass the component `state` and it draws this inside its frame.
- Use it for a page-level message about the page; that is a `Callout`.
- Catch a failed read into `kind="empty"`.

## Accessibility
- Plain paragraphs, read in order: what, why, who, action.
- `kind="error"` is an `ErrorState` (role alert) or, compact, an `InlineError`.
- The icon is decorative (`aria-hidden`).

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| StateMessage | `kind` (required) | `'empty' \| 'error' \| 'denied' \| 'off' \| 'empty-filtered' \| 'unconfigured'` |  | Which message: `empty` (nothing yet), `empty-filtered` (nothing matches the filters), `error` (the read failed), `denied` (no access), `unconfigured` (not set up yet) or `off` (turned off). Each kind has its own default sentence and icon. |
| StateMessage | `what` | `ReactNode` |  | The first sentence. Each kind has a default. |
| StateMessage | `why` | `ReactNode` |  | Why, when `what` does not say it. |
| StateMessage | `who` | `ReactNode` |  | Who can fix it, as a noun phrase ("an org admin"); the kind writes the sentence around it ("Ask an org admin for access."). A ReactNode that is not a string is drawn as given. `false` drops the line. |
| StateMessage | `action` | `ReactNode` |  | The one action (a kit `Button size="sm"`, a `LinkButton`). |
| StateMessage | `compact` | `boolean` | `false` | One line, for a table body, a list, a section of a longer page. |
| StateMessage | `page` | `boolean` | `false` | The message is the whole page (no access, not found, turned off, the page failed to load): centred both ways, icon above, the action centred below. Inside a list, table or section leave it off: the message keeps the left edge. |
| StateMessage | `error` | `unknown` |  | `kind="error"`: the thrown value (its sentence and trace come from `useKit().errorFacts`). |
| StateMessage | `onRetry` | `(() => void)` |  | `kind="error"`: Retry. |
| StateMessage | `onClear` | `(() => void)` |  | `kind="empty-filtered"`: clears the filters (drawn as the action when no `action` is given). |
| StateMessage | `gate` | `Availability` |  | `kind="unconfigured"`: the feature's availability gate. Its unmet needs are written as the who-line; `what` (default: the gate's `reason`, else the `feature` sentence) and `why` are drawn above them. Use it instead of the folded `NotAvailable`. |
| StateMessage | `canAct` | `boolean \| ((need: AvailabilityNeed) => boolean)` |  | `kind="unconfigured"` with a gate: whether this reader can act on a need. |
| StateMessage | `feature` | `string` |  | The feature, for the default sentence: `feature="Health"` reads "Health is not set up yet." (or "Health is turned off."); `what` replaces it. |
| StateMessage | `className` | `string` | `''` |  |

## Taste rules that name it
- T-16 Folded names are deprecated: The 30 names folded in 0.2.0 still render, but new code uses their replacement. `DEPRECATIONS` in `@iluisa/strata/kit` lists every one. Some examples (see TASTE.md).
- T-18 Errors show the thrown value; no browser dialogs: Pass the caught value to `ErrorState` / `StateMessage kind="error"`. The trace id is on the error. A message literal is never the error. Never call `alert()`, `confirm()` or `prompt()` (see TASTE.md).
- T-38 Empty states teach the next step: An empty region renders `StateMessage` (or the component's `state="empty"`) inside its frame. It says what is missing, why, who can fix it, and offers one action. A filtered empty offers "Clear filters". A can't-use-this-here state is `kind="denied" | "unconfigured" | "off"`, never a `Callout`.

## Example

The code the site runs on its StateMessage page (`#/state-message`), which has 1 more.

```tsx
import { Button, StateMessage } from '@iluisa/strata/kit';

export default function Kinds() {
  return (
    <div className="grid grid-cols-2 gap-x-10 gap-y-8">
      <StateMessage
        kind="empty"
        what="No buckets yet."
        why="Buckets hold the objects this organization stores."
        action={
          <Button size="sm" variant="secondary">
            Create bucket
          </Button>
        }
      />
      <StateMessage kind="empty-filtered" what="No runs match these filters." onClear={() => {}} />
      <StateMessage
        kind="error"
        error={new Error('The runs could not be read.')}
        onRetry={() => {}}
      />
      <StateMessage
        kind="denied"
        what="You cannot see this project's secrets."
        why="Secrets are visible to project admins."
      />
      <StateMessage
        kind="unconfigured"
        what="Object storage is not set up."
        why="Connect an S3-compatible store to keep artifacts."
      />
      <StateMessage kind="off" what="Secret scanning is off." who="an org admin" />
    </div>
  );
}
```
