# ErrorState

> A region that failed to load, drawn where the content would have been, with Retry and the details behind a disclosure.

Import: `import { ErrorState } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Feedback and states.

## When to use it
- A page or a region's read failed: pass the thrown value, not its message.
- Offer onRetry whenever reading again could help; add secondary when Retry cannot fix it.
- Use framed for a failure in a table's or a panel's place.

## Use something else when
- Inside a form, a card footer or a small panel. → `InlineError` ([card](inline-error.md))
- For a feature that is off or not set up: that is a known state, not a failure. → `StateMessage` ([card](state-message.md))
- For a read that succeeded with nothing in it. → `StateMessage` ([card](state-message.md))

## It replaces
- A hand-drawn line of red text: the status, code and trace id live in ErrorState's Details.

## Variants
- `ErrorState lead`: The page's own first sentence before the mapped message ("The events could not be read."); the message follows in muted ink.
- `ErrorState framed`: A bordered note on the panel instead of the bare rule, for a failure in a table's or a panel's place.
- `ErrorState onRetry / retryLabel`: A Retry button as the region's action; most callers have a `reload` to hand.
- `ErrorState secondary`: A second way out after Retry, for a failure Retry cannot fix (a board that moved: "All boards"). A ghost `Button size="sm"`.
- `ErrorState traceId / requestId`: Overrides, when the caller already read the ids off the response.

## States
- message (mapped from the thrown value)
- with Retry
- Details closed
- Details open (status, code, trace id, request id, route, time, one Copy details button)

## Do
- Pass the thrown value: `setError(err)`, not `setError(err.message)`.
- Use `ErrorState` for a failed load and `InlineError` inside a form or a tight panel.
- Offer `onRetry` whenever reading again could help.

## Don't
- Draw your own line of red text.
- Put a status, a code or a trace id beside the sentence; they live in Details.
- Render an empty `StateMessage` beside an `ErrorState`, or toast a failed load as well.

## Accessibility
- Both render `role="alert"`, so the sentence is announced when it appears.
- Details is a native `<details>` whose summary is named "Details of this failure"; the copy buttons inside are kit buttons with their own names.
- Retry in `ErrorState` is a kit button; in `InlineError` it is a native button with an accent focus ring. Glyphs are `aria-hidden`.
- Each surface claims its thrown value, so the same failure is not also read out from a toast.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| ErrorState | `error` (required) | `unknown` |  | The failure to explain, usually a caught error or a failed response. The kit maps it to a sentence, a next step and the Details facts. |
| ErrorState | `traceId` | `string` |  | Override, when the caller already read the ids off the response. |
| ErrorState | `requestId` | `string` |  | The request id, when the caller already read it off the response; otherwise it is read from `error`. |
| ErrorState | `onRetry` | `(() => void)` |  | What to do about it. Rendered as the primary action when given — a failed load whose only affordance is the browser's reload button is a dead end. |
| ErrorState | `retryLabel` | `string` |  | The retry button's label. Defaults to the kit's `strings.retry`. |
| ErrorState | `lead` | `ReactNode` |  | The page's own first sentence, before the service's ("The events could not be read."). The mapped message follows it in muted ink. |
| ErrorState | `secondary` | `ReactNode` |  | A second way out, after Retry, for a failure Retry cannot fix (a thing that moved or is gone): the way back ("All boards"). Pass a kit `Button size="sm"` (ghost); it is drawn in the same row as Retry. |
| ErrorState | `framed` | `boolean` | `false` | A framed note (a bordered box on the panel) instead of the bare rule — for a failure inside a panel or a table's place, where the rule alone floats. |
| ErrorState | `traceRead` | `boolean` | `false` | The failed read was a trace read. When it was refused, Details hides "Look up", which would be refused the same way. |
| ErrorState | `messageId` | `string` |  | An id for the error sentence itself, so a control it describes can point at it with `aria-describedby`. |

## Taste rules that name it
- T-18 Errors show the thrown value; no browser dialogs: Pass the caught value to `ErrorState` / `StateMessage kind="error"`. The trace id is on the error. A message literal is never the error. Never call `alert()`, `confirm()` or `prompt()` (see TASTE.md).

## Example

The code the site runs on its ErrorState page (`#/error-state`), which has 2 more.

```tsx
import { ErrorState } from '@iluisa/strata/kit';

export default function WithRetry() {
  return (
    <ErrorState
      error={new Error('The bucket could not be read: permission denied.')}
      onRetry={() => {}}
    />
  );
}
```
